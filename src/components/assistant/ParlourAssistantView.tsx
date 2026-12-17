import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Sparkles,
  Trash2,
  Volume2,
  Loader2,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import { LiveServerMessage } from '@google/genai';
import { PantryItem, ViewMode } from '../../types';
import { calculateDaysRemaining } from '../../utils/dateUtils';
import { useSettings } from '../../hooks/useSettings';
import {
  ChatTurnMessage,
  GEMINI_KEY_CHANGED_EVENT,
  LiveSession,
  LiveVoiceName,
  base64Pcm24kToAudioBuffer,
  connectParlourLiveSession,
  downsampleFloat32,
  float32ToInt16Base64,
  isGeminiConfigured,
  sendParlourChatStream,
} from '../../utils/geminiParlour';

interface ParlourAssistantViewProps {
  items: PantryItem[];
  viewMode: ViewMode;
  onOpenSettings?: () => void;
}

const QUICK_PROMPTS = [
  'Which ice creams expire soonest?',
  'Which tubs or bars need to add / need more?',
  'Morning & evening freezer audit checklist',
  'Suggest sundae specials for urgent tubs',
];

const VOICE_OPTIONS: { id: LiveVoiceName; label: string }[] = [
  { id: 'Zephyr', label: 'Zephyr' },
  { id: 'Kore', label: 'Kore' },
  { id: 'Puck', label: 'Puck' },
  { id: 'Fenrir', label: 'Fenrir' },
];

export const ParlourAssistantView: React.FC<ParlourAssistantViewProps> = ({
  items,
  viewMode,
  onOpenSettings,
}) => {
  const { settings } = useSettings();
  const [configured, setConfigured] = useState(() => isGeminiConfigured());

  useEffect(() => {
    const syncKeyState = () => setConfigured(isGeminiConfigured());
    window.addEventListener(GEMINI_KEY_CHANGED_EVENT, syncKeyState);
    return () => window.removeEventListener(GEMINI_KEY_CHANGED_EVENT, syncKeyState);
  }, []);

  const [messages, setMessages] = useState<ChatTurnMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSendingText, setIsSendingText] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<LiveVoiceName>('Zephyr');

  // Voice Live session state
  const [liveState, setLiveState] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [liveInputDraft, setLiveInputDraft] = useState('');
  const [liveOutputDraft, setLiveOutputDraft] = useState('');

  // Refs to avoid stale closures in audio callbacks
  const previousInteractionIdRef = useRef<string | undefined>(undefined);
  const liveSessionRef = useRef<LiveSession | null>(null);
  const isMutedRef = useRef(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const liveInputAccRef = useRef('');
  const liveOutputAccRef = useRef('');
  const scrollAnchorRef = useRef<HTMLDivElement | null>(null);

  const urgentItems = useMemo(
    () => items.filter((i) => calculateDaysRemaining(i.expiryDate) <= 2),
    [items]
  );

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    scrollAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveInputDraft, liveOutputDraft, isSendingText]);

  const stopPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    activeSourcesRef.current = [];
    nextStartTimeRef.current = 0;
    setIsModelSpeaking(false);
  };

  const cleanupLiveResources = () => {
    stopPlaybackQueue();

    if (processorNodeRef.current) {
      try {
        processorNodeRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorNodeRef.current.onaudioprocess = null;
      processorNodeRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
    }

    if (liveSessionRef.current) {
      try {
        liveSessionRef.current.close();
      } catch {
        // Ignore
      }
      liveSessionRef.current = null;
    }

    // Flush any pending partial transcriptions
    const pendingUser = liveInputAccRef.current.trim();
    const pendingModel = liveOutputAccRef.current.trim();
    if (pendingUser || pendingModel) {
      setMessages((prev) => {
        const next = [...prev];
        if (pendingUser) {
          next.push({
            id: `voice_u_${Date.now()}`,
            role: 'user',
            text: pendingUser,
            source: 'voice',
            timestamp: Date.now(),
          });
        }
        if (pendingModel) {
          next.push({
            id: `voice_a_${Date.now() + 1}`,
            role: 'assistant',
            text: pendingModel,
            source: 'voice',
            timestamp: Date.now(),
          });
        }
        return next;
      });
    }

    liveInputAccRef.current = '';
    liveOutputAccRef.current = '';
    setLiveInputDraft('');
    setLiveOutputDraft('');
    setMicLevel(0);
    setLiveState('idle');
    setIsMuted(false);
  };

  useEffect(() => {
    return () => {
      cleanupLiveResources();
    };
  }, []);

  const handleLiveMessage = (message: LiveServerMessage) => {
    const content = message.serverContent;
    if (!content) return;

    if (content.interrupted) {
      stopPlaybackQueue();
    }

    if (content.inputTranscription?.text) {
      liveInputAccRef.current += content.inputTranscription.text;
      setLiveInputDraft(liveInputAccRef.current);
    }

    if (content.outputTranscription?.text) {
      liveOutputAccRef.current += content.outputTranscription.text;
      setLiveOutputDraft(liveOutputAccRef.current);
    }

    const parts = content.modelTurn?.parts ?? [];
    for (const part of parts) {
      if (part.inlineData?.data && outputAudioCtxRef.current) {
        const ctx = outputAudioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const buffer = base64Pcm24kToAudioBuffer(part.inlineData.data, ctx);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);

        const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
        nextStartTimeRef.current = startAt + buffer.duration;
        activeSourcesRef.current.push(source);
        setIsModelSpeaking(true);

        source.onended = () => {
          activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
          if (activeSourcesRef.current.length === 0) {
            setIsModelSpeaking(false);
          }
        };

        source.start(startAt);
      }
    }

    if (content.turnComplete) {
      const userChunk = liveInputAccRef.current.trim();
      const modelChunk = liveOutputAccRef.current.trim();

      if (userChunk || modelChunk) {
        setMessages((prev) => {
          const next = [...prev];
          if (userChunk) {
            next.push({
              id: `voice_u_${Date.now()}`,
              role: 'user',
              text: userChunk,
              source: 'voice',
              timestamp: Date.now(),
            });
          }
          if (modelChunk) {
            next.push({
              id: `voice_a_${Date.now() + 1}`,
              role: 'assistant',
              text: modelChunk,
              source: 'voice',
              timestamp: Date.now(),
            });
          }
          return next;
        });
      }

      liveInputAccRef.current = '';
      liveOutputAccRef.current = '';
      setLiveInputDraft('');
      setLiveOutputDraft('');
    }
  };

  const startVoiceChat = async () => {
    if (!configured) {
      setChatError(
        'Gemini API key is not configured. Set GEMINI_API_KEY in GitHub Secrets or VITE_GEMINI_API_KEY in .env.'
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setChatError('Microphone access is not supported in this browser.');
      return;
    }

    setChatError(null);
    setLiveState('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;

      if (inputCtx.state === 'suspended') await inputCtx.resume();
      if (outputCtx.state === 'suspended') await outputCtx.resume();

      const session = await connectParlourLiveSession({
        activeItems: items,
        currency: settings.currency,
        voiceName: selectedVoice,
        onMessage: handleLiveMessage,
        onError: (err) => {
          console.error('Gemini Live error:', err);
          setChatError('Voice session disconnected due to a connection or API key error.');
          cleanupLiveResources();
        },
        onClose: () => {
          cleanupLiveResources();
        },
      });

      liveSessionRef.current = session;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorNodeRef.current = processor;

      processor.onaudioprocess = (event) => {
        if (!liveSessionRef.current || isMutedRef.current) {
          setMicLevel(0);
          return;
        }

        const raw = event.inputBuffer.getChannelData(0);
        // Compute lightweight RMS for visual level
        let sum = 0;
        for (let i = 0; i < raw.length; i += 8) {
          sum += raw[i] * raw[i];
        }
        const rms = Math.sqrt(sum / Math.max(1, raw.length / 8));
        setMicLevel(Math.min(1, rms * 6));

        const resampled = downsampleFloat32(raw, inputCtx.sampleRate, 16000);
        const base64Audio = float32ToInt16Base64(resampled);
        try {
          liveSessionRef.current.sendRealtimeInput({
            audio: { data: base64Audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // Ignore transient closed-socket send attempts
        }
      };

      source.connect(processor);
      processor.connect(inputCtx.destination);
      setLiveState('connected');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Could not start microphone or Gemini voice session.';
      setChatError(msg);
      cleanupLiveResources();
    }
  };

  const handleSendText = async (overrideText?: string) => {
    const trimmed = (overrideText ?? inputText).trim();
    if (!trimmed || isSendingText) return;

    if (!configured) {
      setChatError(
        'Gemini API key is not configured. Set GEMINI_API_KEY in GitHub Secrets or VITE_GEMINI_API_KEY in .env.'
      );
      return;
    }

    setChatError(null);
    if (!overrideText) setInputText('');

    const userMsg: ChatTurnMessage = {
      id: `txt_u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      source: 'text',
      timestamp: Date.now(),
    };

    // If a Gemini Live voice session is currently active, send directly into Live session!
    if (liveState === 'connected' && liveSessionRef.current) {
      setMessages((prev) => [...prev, userMsg]);
      try {
        liveSessionRef.current.sendRealtimeInput({ text: trimmed });
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : 'Failed to send message to live voice session.'
        );
      }
      return;
    }

    const assistantMsgId = `txt_a_${Date.now() + 1}`;
    const placeholderAssistant: ChatTurnMessage = {
      id: assistantMsgId,
      role: 'assistant',
      text: '',
      source: 'text',
      timestamp: Date.now(),
    };

    const priorHistory = [...messages];
    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setIsSendingText(true);

    try {
      const result = await sendParlourChatStream({
        history: priorHistory,
        userText: trimmed,
        activeItems: items,
        currency: settings.currency,
        previousInteractionId: previousInteractionIdRef.current,
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, text: m.text + chunk } : m))
          );
        },
      });

      if (result.interactionId) {
        previousInteractionIdRef.current = result.interactionId;
      }

      if (!result.text) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, text: 'No response received. Please try asking again.' }
              : m
          )
        );
      }
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error ? err.message : 'Unable to reach Gemini right now. Please try again.';
      setChatError(errMsg);
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
    } finally {
      setIsSendingText(false);
    }
  };

  const handleClearChat = () => {
    setMessages([]);
    previousInteractionIdRef.current = undefined;
    setChatError(null);
  };

  const isDesktop = viewMode === 'desktop';

  const voicePanel = (
    <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A]">Amul Parlour AI</h2>
          <p className="text-xs text-[#64748B] tabular-nums">
            {items.length} ice creams &middot; {urgentItems.length} expiring soon &middot;{' '}
            {items.filter((i) => i.restockFlag === 'need_more' || i.restockFlag === 'need_to_add').length}{' '}
            need restock
          </p>
        </div>

        <select
          value={selectedVoice}
          onChange={(e) => setSelectedVoice(e.target.value as LiveVoiceName)}
          disabled={liveState !== 'idle'}
          aria-label="Voice preset"
          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-50 border border-[#E2E8F0] text-xs font-medium text-[#0F172A] disabled:opacity-60"
        >
          {VOICE_OPTIONS.map((v) => (
            <option key={v.id} value={v.id}>
              Voice: {v.label}
            </option>
          ))}
        </select>
      </div>

      {/* Gemini Live Voice Call Bar */}
      <div className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border transition-transform ${
                liveState === 'connected'
                  ? isModelSpeaking
                    ? 'bg-[#1E293B] text-white border-[#1E293B] scale-105'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-[#334155] border-[#E2E8F0]'
              }`}
            >
              {liveState === 'connecting' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isModelSpeaking ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0F172A]">
                {liveState === 'idle' && 'Gemini Live Voice Chat'}
                {liveState === 'connecting' && 'Connecting voice session...'}
                {liveState === 'connected' &&
                  (isModelSpeaking
                    ? 'Assistant speaking...'
                    : isMuted
                      ? 'Microphone muted'
                      : 'Listening — speak naturally')}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">
                {liveState === 'idle'
                  ? 'Hands-free voice or type below anytime'
                  : 'Real-time 2-way voice conversation'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {liveState === 'connected' && (
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                className={`min-w-[40px] min-h-[40px] rounded-xl border flex items-center justify-center transition active:scale-95 ${
                  isMuted
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-slate-100'
                }`}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            {liveState === 'idle' ? (
              <button
                type="button"
                onClick={startVoiceChat}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 whitespace-nowrap"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Start Voice</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={cleanupLiveResources}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 whitespace-nowrap"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>End</span>
              </button>
            )}
          </div>
        </div>

        {/* Live audio level visualizer bar */}
        {liveState === 'connected' && (
          <div className="flex items-center gap-1 h-2 px-1">
            {[0.25, 0.5, 0.8, 1, 0.8, 0.5, 0.25].map((weight, idx) => {
              const activeLevel = isModelSpeaking ? 0.65 : isMuted ? 0.05 : Math.max(0.1, micLevel);
              const scale = Math.min(1, activeLevel * weight + 0.12);
              return (
                <div
                  key={idx}
                  className={`flex-1 rounded-full transition-transform duration-100 h-full ${
                    isModelSpeaking ? 'bg-[#1E293B]' : 'bg-emerald-600'
                  }`}
                  style={{ transform: `scaleY(${scale})` }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Prompt Buttons */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-[#64748B] block">
          Parlour quick questions
        </span>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSendText(prompt)}
              disabled={isSendingText}
              className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[11px] font-medium text-[#0F172A] text-left transition active:scale-95 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {isDesktop && urgentItems.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <span className="text-[11px] font-semibold text-[#0F172A] block">
            Urgent stock context ({urgentItems.length})
          </span>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {urgentItems.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs text-[#64748B] py-1 border-b border-slate-100 last:border-b-0"
              >
                <span className="truncate text-[#0F172A] font-medium">{item.name}</span>
                <span className="shrink-0 tabular-nums text-rose-700 font-medium ml-2">
                  {calculateDaysRemaining(item.expiryDate)}d
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const chatThreadPanel = (
    <div
      className={`rounded-2xl bg-white border border-[#E2E8F0] flex flex-col overflow-hidden ${
        isDesktop ? 'h-[calc(100vh-140px)] min-h-[520px]' : 'min-h-[420px]'
      }`}
    >
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#334155]" />
          <span className="text-xs font-semibold text-[#0F172A]">
            Conversation (Voice &amp; Typing)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 flex items-center gap-1 transition whitespace-nowrap"
            >
              <KeyRound className="w-3 h-3" />
              <span>API Key</span>
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 flex items-center gap-1 transition whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Missing Key / Error Alert */}
      {!configured && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <p className="font-semibold">Gemini API key not configured</p>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Add a Custom API Key in Settings or set <code className="font-mono">VITE_GEMINI_API_KEY</code> to enable live typing and voice chat.
              </p>
            </div>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-[11px] font-semibold shrink-0 whitespace-nowrap"
            >
              Add Key
            </button>
          )}
        </div>
      )}

      {chatError && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2">
          <span>{chatError}</span>
          <button
            type="button"
            onClick={() => setChatError(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && !liveInputDraft && !liveOutputDraft ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4 space-y-2">
            <div className="w-11 h-11 rounded-xl bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-xl">
              🍨
            </div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Ask about parlour stock, sundaes, or storage
            </h3>
            <p className="text-xs text-[#64748B] max-w-sm leading-relaxed">
              Type a question below or tap <strong>Start Voice</strong> for hands-free Gemini voice
              chat synced to your live Amul inventory.
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#1E293B] text-white'
                      : 'bg-slate-50 border border-[#E2E8F0] text-[#0F172A]'
                  }`}
                >
                  {msg.text ? (
                    msg.text
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Thinking...</span>
                    </span>
                  )}
                  {msg.source === 'voice' && (
                    <span
                      className={`block mt-1 text-[10px] ${
                        msg.role === 'user' ? 'text-slate-300' : 'text-[#64748B]'
                      }`}
                    >
                      Voice
                    </span>
                  )}
                </div>
              </div>
            ))}

            {liveInputDraft && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs bg-[#1E293B]/80 text-white italic">
                  {liveInputDraft}
                </div>
              </div>
            )}

            {liveOutputDraft && (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs bg-slate-50 border border-[#E2E8F0] text-[#0F172A]">
                  {liveOutputDraft}
                </div>
              </div>
            )}
          </>
        )}
        <div ref={scrollAnchorRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendText();
        }}
        className="p-3 border-t border-[#E2E8F0] bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            liveState === 'connected'
              ? 'Speak anytime or type into live session...'
              : 'Ask about Amul flavours, expiring tubs, shakes...'
          }
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-400"
        />

        <button
          type="button"
          onClick={() => (liveState === 'idle' ? startVoiceChat() : cleanupLiveResources())}
          className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition active:scale-95 ${
            liveState === 'connected'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-slate-50 hover:bg-slate-100 border-[#E2E8F0] text-[#334155]'
          }`}
          aria-label={liveState === 'idle' ? 'Start voice chat' : 'Stop voice chat'}
          title={liveState === 'idle' ? 'Start voice chat' : 'Stop voice chat'}
        >
          {liveState === 'connected' ? <PhoneOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <button
          type="submit"
          disabled={!inputText.trim() || isSendingText}
          className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] disabled:opacity-40 text-white flex items-center justify-center gap-1.5 text-xs font-semibold transition active:scale-95"
          aria-label="Send message"
        >
          {isSendingText ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </form>
    </div>
  );

  if (isDesktop) {
    return (
      <div className="px-6 py-6 grid grid-cols-12 gap-5 items-start">
        <div className="col-span-4 space-y-4">{voicePanel}</div>
        <div className="col-span-8">{chatThreadPanel}</div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 pb-28 space-y-3.5">
      {voicePanel}
      {chatThreadPanel}
    </div>
  );
};
