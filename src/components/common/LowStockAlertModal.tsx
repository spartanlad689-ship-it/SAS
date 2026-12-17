import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  X,
  MessageSquare,
  Send,
  Copy,
  Check,
  Phone,
  Bell,
  Webhook,
  RotateCcw,
  History,
  UserCheck,
} from 'lucide-react';
import { AlertRecipient, PantryItem } from '../../types';
import { db } from '../../db/database';
import { useSettings } from '../../hooks/useSettings';
import {
  buildMultiSmsHref,
  buildSmsHref,
  buildWhatsAppHref,
  dispatchAutoTextAlerts,
  formatLowStockTextMessage,
  getLowStockItems,
  getNormalizedRecipients,
} from '../../utils/lowStockAlerts';
import {
  getNotificationPermission,
  requestNotificationPermission,
} from '../../utils/notifications';

interface LowStockAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: PantryItem[];
  onOpenSettings?: () => void;
}

export const LowStockAlertModal: React.FC<LowStockAlertModalProps> = ({
  isOpen,
  onClose,
  items,
  onOpenSettings,
}) => {
  const { settings, updateSetting } = useSettings();

  const alertLogs = useLiveQuery(
    async () => {
      try {
        return await db.alertLogs.orderBy('sentAt').reverse().limit(6).toArray();
      } catch {
        return [];
      }
    },
    [],
    []
  );

  const threshold = settings.lowStockThreshold ?? 1;
  const lowMatches = useMemo(() => getLowStockItems(items, threshold), [items, threshold]);
  const recipients = useMemo(() => getNormalizedRecipients(settings), [settings]);

  const [messageText, setMessageText] = useState('');
  const [isCustomEdited, setIsCustomEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [isDispatching, setIsDispatching] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsCustomEdited(false);
      setStatusFeedback(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isCustomEdited) {
      setMessageText(formatLowStockTextMessage(lowMatches));
    }
  }, [lowMatches, isCustomEdited]);

  if (!isOpen) return null;

  const updateRecipient = async (id: string, patch: Partial<AlertRecipient>) => {
    const next = recipients.map((r) => (r.id === id ? { ...r, ...patch } : r));
    const owner = next.find((r) => r.role === 'owner');
    await updateSetting({
      alertRecipients: next,
      ...(owner ? { alertPhoneNumber: owner.phone } : {}),
    });
  };

  const enabledPhoneTargets = recipients.filter((r) => r.enabled && r.phone.trim().length > 0);
  const multiSmsHref = buildMultiSmsHref(
    enabledPhoneTargets.map((r) => r.phone),
    messageText
  );
  const hasAutoRelayConfigured = Boolean(
    settings.alertWebhookUrl?.trim() ||
      settings.autoTextSmsApiKey?.trim() ||
      recipients.some((r) => r.enabled && r.webhookUrl?.trim())
  );

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setStatusFeedback({ text: 'Alert text copied to clipboard.', isError: false });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusFeedback({ text: 'Clipboard blocked in this browser.', isError: true });
    }
  };

  const handleTriggerBrowserNotification = async () => {
    const currentPerm = getNotificationPermission();
    let perm = currentPerm;
    if (perm === 'default') {
      perm = await requestNotificationPermission();
    }
    if (perm === 'granted') {
      await updateSetting({ notificationsEnabled: true });
      const res = await dispatchAutoTextAlerts(lowMatches, {
        ...settings,
        notificationsEnabled: true,
        alertWebhookUrl: '',
        autoTextSmsApiKey: '',
      }, messageText);
      setStatusFeedback({
        text:
          res.dispatchedCount > 0
            ? 'Device push alert sent for Owner / Manager.'
            : 'No low-stock ice creams to notify about.',
        isError: false,
      });
    } else {
      setStatusFeedback({
        text: 'Enable browser notifications in site settings to receive push alerts.',
        isError: true,
      });
    }
  };

  const handleAutoDispatchNow = async () => {
    if (isDispatching) return;
    setIsDispatching(true);
    setStatusFeedback(null);
    try {
      const res = await dispatchAutoTextAlerts(lowMatches, settings, messageText);
      if (res.dispatchedCount > 0) {
        setStatusFeedback({
          text: `Sent via ${res.channelsUsed.join(' + ')} to ${
            res.recipientLabels.join(' & ') || 'configured recipients'
          }.`,
          isError: false,
        });
      } else if (res.errors.length > 0) {
        setStatusFeedback({
          text: res.errors.join(' | '),
          isError: true,
        });
      } else {
        setStatusFeedback({
          text: 'No background relay configured yet. Use SMS / WhatsApp below or add a Webhook/ntfy URL in Settings.',
          isError: true,
        });
      }
    } finally {
      setIsDispatching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 border border-[#E2E8F0] shadow-xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-100 text-[#1E293B]">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Auto-Text Owner &amp; Manager
              </h3>
              <p className="text-xs text-[#64748B] tabular-nums">
                {lowMatches.length} ice {lowMatches.length === 1 ? 'cream' : 'creams'} at or below{' '}
                {threshold} {threshold === 1 ? 'unit' : 'units'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Owner & Manager Recipient Contacts */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0F172A]">
              Recipients (Owner &amp; Manager)
            </span>
            <span className="text-[11px] text-[#64748B]">
              Auto-text {settings.autoTextOnLowStock !== false ? 'active' : 'paused'}
            </span>
          </div>

          <div className="space-y-2">
            {recipients.map((rec) => {
              const hasPhone = rec.phone.trim().length > 0;
              return (
                <div
                  key={rec.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateRecipient(rec.id, { enabled: !rec.enabled })}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
                        rec.enabled
                          ? 'bg-[#1E293B] text-white border-[#1E293B]'
                          : 'bg-white text-[#64748B] border-[#E2E8F0]'
                      }`}
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>{rec.name}</span>
                    </button>

                    <div className="relative flex-1 min-w-0">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        placeholder={`${rec.name} phone (+91...)`}
                        value={rec.phone}
                        onChange={(e) => updateRecipient(rec.id, { phone: e.target.value })}
                        className="w-full min-h-[36px] pl-8 pr-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30"
                      />
                    </div>

                    {hasPhone && (
                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={buildSmsHref(rec.phone, messageText)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#0F172A] text-white text-[11px] font-semibold inline-flex items-center whitespace-nowrap"
                          title={`Send SMS to ${rec.name}`}
                        >
                          SMS
                        </a>
                        <a
                          href={buildWhatsAppHref(rec.phone, messageText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold inline-flex items-center whitespace-nowrap"
                          title={`Send WhatsApp to ${rec.name}`}
                        >
                          WA
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Low-Quantity Threshold */}
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-semibold text-[#0F172A] whitespace-nowrap">
            Alert when qty &le;
          </label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 5, 10].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => updateSetting({ lowStockThreshold: val })}
                className={`min-w-[38px] min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border tabular-nums transition ${
                  threshold === val
                    ? 'bg-[#1E293B] text-white border-[#1E293B]'
                    : 'bg-slate-50 text-[#0F172A] border-[#E2E8F0] hover:bg-slate-100'
                }`}
              >
                {val}
              </button>
            ))}
          </div>
        </div>

        {/* Matched Low-Stock Summary List */}
        {lowMatches.length > 0 ? (
          <div className="rounded-xl bg-slate-50 border border-[#E2E8F0] p-3 max-h-32 overflow-y-auto divide-y divide-slate-200/70">
            {lowMatches.map(({ item, reason }) => (
              <div
                key={item.id}
                className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[#0F172A] truncate block">{item.name}</span>
                  <span className="text-[11px] text-[#64748B]">{item.zone}</span>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span
                    className={`font-semibold ${
                      reason === 'out_of_stock' ? 'text-rose-700' : 'text-amber-700'
                    }`}
                  >
                    {item.quantity} {item.unit} left
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-xs text-emerald-800">
            All active ice creams are currently above your low-stock threshold of {threshold}.
          </div>
        )}

        {/* Editable Text Message Body */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-semibold text-[#0F172A]">Text Message Preview</label>
            {isCustomEdited && (
              <button
                type="button"
                onClick={() => {
                  setIsCustomEdited(false);
                  setMessageText(formatLowStockTextMessage(lowMatches));
                }}
                className="text-[11px] font-medium text-[#334155] hover:text-[#0F172A] flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset text</span>
              </button>
            )}
          </div>
          <textarea
            rows={4}
            value={messageText}
            onChange={(e) => {
              setIsCustomEdited(true);
              setMessageText(e.target.value);
            }}
            className="w-full p-3 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-400/30 font-mono"
          />
        </div>

        {/* Primary Delivery Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <a
            href={multiSmsHref}
            className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {enabledPhoneTargets.length > 1
                ? `SMS Both (${enabledPhoneTargets.length})`
                : 'Send SMS Text'}
            </span>
          </a>

          {hasAutoRelayConfigured ? (
            <button
              type="button"
              onClick={handleAutoDispatchNow}
              disabled={isDispatching}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap disabled:opacity-50"
            >
              <Webhook className="w-3.5 h-3.5" />
              <span>{isDispatching ? 'Sending...' : 'Auto-Send Relay'}</span>
            </button>
          ) : (
            <a
              href={buildWhatsAppHref(enabledPhoneTargets[0]?.phone || '', messageText)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          )}

          <button
            type="button"
            onClick={handleCopyText}
            className="min-h-[44px] px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-[#0F172A] font-semibold text-xs flex items-center justify-center gap-1.5 transition active:scale-95 whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-700" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-[#334155]" />
            )}
            <span>{copied ? 'Copied!' : 'Copy Text'}</span>
          </button>
        </div>

        {/* Device Push Notification + Settings Link */}
        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleTriggerBrowserNotification}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-[#E2E8F0] text-[#0F172A] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-[#334155]" />
            <span>Push Device Alert</span>
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] underline underline-offset-2 whitespace-nowrap"
            >
              Configure auto-SMS relay
            </button>
          )}
        </div>

        {statusFeedback && (
          <p
            className={`text-xs font-medium ${
              statusFeedback.isError ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {statusFeedback.text}
          </p>
        )}

        {/* Recent Auto-Text Delivery Log */}
        {alertLogs && alertLogs.length > 0 && (
          <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
              <History className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Recent Auto-Text History</span>
            </div>
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {alertLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded-lg bg-slate-50 border border-[#E2E8F0] text-[11px] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] truncate">
                      {log.recipients.join(' & ') || 'Owner / Manager'} &middot; {log.channel}
                    </p>
                    <p className="text-[#64748B] truncate">{log.summary}</p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span
                      className={`font-semibold capitalize ${
                        log.status === 'sent'
                          ? 'text-emerald-700'
                          : log.status === 'failed'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="block text-[10px] text-[#64748B]">
                      {new Date(log.sentAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
