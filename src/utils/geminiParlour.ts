import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { PantryItem } from '../types';
import { calculateDaysRemaining } from './dateUtils';

export interface ChatTurnMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'text' | 'voice';
  timestamp: number;
}

export type LiveVoiceName = 'Zephyr' | 'Kore' | 'Puck' | 'Fenrir';

const CUSTOM_GEMINI_KEY_STORAGE = 'scan2save_custom_gemini_api_key_v1';
export const GEMINI_KEY_CHANGED_EVENT = 'scan2save-gemini-key-changed';

export function getCustomGeminiApiKey(): string {
  try {
    return (localStorage.getItem(CUSTOM_GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setCustomGeminiApiKey(key: string): void {
  const trimmed = key.trim();
  try {
    if (trimmed) {
      localStorage.setItem(CUSTOM_GEMINI_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(CUSTOM_GEMINI_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
  cachedTextAi = null;
  cachedTextKey = '';
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(GEMINI_KEY_CHANGED_EVENT));
  }
}

export function hasBuildGeminiApiKey(): boolean {
  return (import.meta.env.VITE_GEMINI_API_KEY || '').trim().length > 0;
}

export function getGeminiApiKey(): string {
  return getCustomGeminiApiKey() || (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKey().length > 0;
}

export function buildParlourSystemInstruction(
  activeItems: PantryItem[],
  currency: string,
  voiceFriendly = false
): string {
  const sorted = [...activeItems].sort(
    (a, b) => calculateDaysRemaining(a.expiryDate) - calculateDaysRemaining(b.expiryDate)
  );

  const urgent = sorted.filter((i) => calculateDaysRemaining(i.expiryDate) <= 2);
  const soon = sorted.filter((i) => {
    const d = calculateDaysRemaining(i.expiryDate);
    return d > 2 && d <= 7;
  });

  const needMoreCount = sorted.filter((i) => i.restockFlag === 'need_more').length;
  const needToAddCount = sorted.filter((i) => i.restockFlag === 'need_to_add').length;

  const stockLines =
    sorted.length === 0
      ? 'No active ice creams currently recorded.'
      : sorted
          .slice(0, 40)
          .map((item) => {
            const days = calculateDaysRemaining(item.expiryDate);
            const openedTag = item.opened ? 'opened' : 'sealed';
            const priceTag = item.price ? `, value ${currency}${item.price}` : '';
            const restockTag =
              item.restockFlag === 'need_to_add'
                ? ', NEED TO ADD'
                : item.restockFlag === 'need_more'
                  ? ', NEED MORE'
                  : '';
            const statusLabel =
              days < 0
                ? `EXPIRED ${Math.abs(days)}d ago`
                : days === 0
                  ? 'expires TODAY'
                  : `expires in ${days}d`;
            return `- ${item.name} (${item.quantity} ${item.unit}, ${item.zone}, ${openedTag}, ${statusLabel}${priceTag}${restockTag})`;
          })
          .join('\n');

  const voiceNote = voiceFriendly
    ? 'Keep responses concise, natural, and conversational (2 to 4 short sentences) since they are spoken aloud via voice chat. Avoid markdown symbols, bullet lists, or asterisks when speaking.'
    : 'Be concise, practical, and structured so parlour staff can act immediately at the counter.';

  return [
    'You are the Amul Ice Cream Parlour AI Assistant inside Scan2Save.',
    'You help parlour owners and counter staff manage Amul ice cream tubs, cones, bars, kulfis, milk, cream, toppings, morning & evening batch audits, sold counts, items flagged Need More or Need to Add, deep freezer temperatures (-18°C to -22°C), scooping cabinet hygiene (-12°C to -14°C), FIFO rotation, sundae/shake specials to move expiring ice creams, and customer flavour pairings.',
    'Always refer to products as ice creams / parlour stock (never call it a home pantry). Use parlour terms like Sold, Need More, and Need to Add.',
    voiceNote,
    '',
    `Current Parlour Inventory Summary (${sorted.length} active ice creams | ${urgent.length} urgent <=2d | ${soon.length} soon 3-7d | ${needMoreCount} need more | ${needToAddCount} need to add):`,
    stockLines,
  ].join('\n');
}

let cachedTextAi: GoogleGenAI | null = null;
let cachedTextKey = '';

function getTextAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing Gemini API key. Add a Custom API Key in Parlour Settings or set VITE_GEMINI_API_KEY.'
    );
  }
  if (!cachedTextAi || cachedTextKey !== apiKey) {
    cachedTextAi = new GoogleGenAI({ apiKey });
    cachedTextKey = apiKey;
  }
  return cachedTextAi;
}

export async function sendParlourChatStream(params: {
  history: ChatTurnMessage[];
  userText: string;
  activeItems: PantryItem[];
  currency: string;
  previousInteractionId?: string;
  onDelta: (chunk: string) => void;
}): Promise<{ text: string; interactionId?: string }> {
  const ai = getTextAiClient();
  const systemInstruction = buildParlourSystemInstruction(params.activeItems, params.currency, false);

  // Build stateless context prompt when starting fresh or falling back from an expired interaction ID
  const buildFallbackInput = () => {
    const recentTurns = params.history
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'Staff' : 'Assistant'}: ${m.text}`)
      .join('\n');
    return recentTurns
      ? `Recent conversation:\n${recentTurns}\n\nStaff: ${params.userText}`
      : params.userText;
  };

  const runStream = async (usePreviousId?: string) => {
    const stream = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: usePreviousId ? params.userText : buildFallbackInput(),
      ...(usePreviousId ? { previous_interaction_id: usePreviousId } : {}),
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      stream: true,
    });

    let fullText = '';
    let nextInteractionId = '';

    for await (const event of stream) {
      if (
        (event.event_type === 'interaction.created' ||
          event.event_type === 'interaction.completed') &&
        'interaction' in event &&
        event.interaction?.id
      ) {
        nextInteractionId = event.interaction.id;
      } else if (
        event.event_type === 'step.delta' &&
        'delta' in event &&
        event.delta.type === 'text' &&
        event.delta.text
      ) {
        fullText += event.delta.text;
        params.onDelta(event.delta.text);
      }
    }

    return { text: fullText.trim(), interactionId: nextInteractionId || undefined };
  };

  try {
    return await runStream(params.previousInteractionId);
  } catch (err) {
    // If server-side previous_interaction_id expired, retry once with full local history
    if (params.previousInteractionId) {
      return await runStream(undefined);
    }
    throw err;
  }
}

export type LiveSession = Awaited<ReturnType<InstanceType<typeof GoogleGenAI>['live']['connect']>>;

export async function connectParlourLiveSession(params: {
  activeItems: PantryItem[];
  currency: string;
  voiceName?: LiveVoiceName;
  onOpen?: () => void;
  onMessage: (message: LiveServerMessage) => void;
  onError?: (err: unknown) => void;
  onClose?: (event?: CloseEvent) => void;
}): Promise<LiveSession> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing Gemini API key. Add a Custom API Key in Parlour Settings or set VITE_GEMINI_API_KEY.'
    );
  }

  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
  });

  const systemInstruction = buildParlourSystemInstruction(params.activeItems, params.currency, true);

  return liveAi.live.connect({
    model: 'gemini-4-live',
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: params.voiceName || 'Zephyr',
          },
        },
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      systemInstruction,
    },
    callbacks: {
      onopen: () => {
        params.onOpen?.();
      },
      onmessage: (message: LiveServerMessage) => {
        params.onMessage(message);
      },
      onerror: (e: unknown) => {
        params.onError?.(e);
      },
      onclose: (e: CloseEvent) => {
        params.onClose?.(e);
      },
    },
  });
}

// --- PCM Audio Encoding / Decoding Utilities for 16kHz In / 24kHz Out ---

export function downsampleFloat32(
  buffer: Float32Array,
  inputSampleRate: number,
  outputSampleRate = 16000
): Float32Array {
  if (inputSampleRate === outputSampleRate) {
    return buffer;
  }
  const ratio = inputSampleRate / outputSampleRate;
  const newLength = Math.max(1, Math.round(buffer.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.min(
      buffer.length,
      Math.round((offsetResult + 1) * ratio)
    );
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

export function float32ToInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64Pcm24kToAudioBuffer(
  base64: string,
  audioCtx: AudioContext
): AudioBuffer {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const dataView = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = dataView.getInt16(i * 2, true) / 32768;
  }
  const audioBuffer = audioCtx.createBuffer(1, sampleCount, 24000);
  audioBuffer.copyToChannel(float32, 0);
  return audioBuffer;
}
