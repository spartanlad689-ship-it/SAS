import React, { useEffect } from 'react';
import { MessageSquare, Send, CheckCircle2, X } from 'lucide-react';
import { AlertRecipient } from '../../types';
import { buildMultiSmsHref, buildSmsHref } from '../../utils/lowStockAlerts';

export interface AutoTextBannerState {
  id: string;
  mode: 'dispatched' | 'prompt';
  title: string;
  subtitle: string;
  message: string;
  recipients: AlertRecipient[];
}

interface AutoTextToastProps {
  alert: AutoTextBannerState | null;
  onOpenComposer: () => void;
  onDismiss: () => void;
}

export const AutoTextToast: React.FC<AutoTextToastProps> = ({
  alert,
  onOpenComposer,
  onDismiss,
}) => {
  useEffect(() => {
    if (!alert) return;
    const timeoutMs = alert.mode === 'dispatched' ? 6500 : 12000;
    const timer = window.setTimeout(onDismiss, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [alert, onDismiss]);

  if (!alert) return null;

  const owner = alert.recipients.find((r) => r.role === 'owner' && r.enabled && r.phone.trim());
  const manager = alert.recipients.find(
    (r) => r.role === 'manager' && r.enabled && r.phone.trim()
  );
  const allPhones = alert.recipients
    .filter((r) => r.enabled && r.phone.trim())
    .map((r) => r.phone.trim());

  return (
    <div className="fixed top-16 left-4 right-4 max-w-md mx-auto z-50">
      <div className="rounded-2xl bg-[#0F172A] text-white shadow-xl border border-slate-700 p-3.5 space-y-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                alert.mode === 'dispatched'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {alert.mode === 'dispatched' ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <MessageSquare className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{alert.title}</p>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5">{alert.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white shrink-0"
            aria-label="Dismiss auto-text alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {allPhones.length > 1 && (
            <a
              href={buildMultiSmsHref(allPhones, alert.message)}
              onClick={onDismiss}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white text-[#0F172A] hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Send className="w-3 h-3" />
              <span>SMS Owner &amp; Manager</span>
            </a>
          )}
          {allPhones.length <= 1 && owner && (
            <a
              href={buildSmsHref(owner.phone, alert.message)}
              onClick={onDismiss}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white text-[#0F172A] hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Send className="w-3 h-3" />
              <span>SMS Owner</span>
            </a>
          )}
          {allPhones.length <= 1 && manager && (
            <a
              href={buildSmsHref(manager.phone, alert.message)}
              onClick={onDismiss}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-white text-[#0F172A] hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <Send className="w-3 h-3" />
              <span>SMS Manager</span>
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onOpenComposer();
            }}
            className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>{alert.mode === 'dispatched' ? 'View Log' : 'Text Options'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
