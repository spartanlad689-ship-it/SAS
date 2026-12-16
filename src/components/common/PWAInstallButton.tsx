import React, { useState } from 'react';
import { Download, Share2, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (compact) {
      return (
        <button
          onClick={install}
          title="Install Scan2Save App"
          aria-label="Install App"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition active:scale-95"
        >
          <Download className="w-5 h-5" />
        </button>
      );
    }
    return (
      <button
        onClick={install}
        className="flex items-center gap-2 rounded-xl bg-[#1E293B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F172A] active:scale-95 transition"
      >
        <Download className="w-4 h-4" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {compact ? (
          <button
            onClick={() => setShowIOSGuide(true)}
            title="Install on iOS"
            aria-label="Install on iOS"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition active:scale-95"
          >
            <Download className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => setShowIOSGuide(true)}
            className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-slate-50 active:scale-95 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install on iOS</span>
          </button>
        )}

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 border border-[#E2E8F0] shadow-lg">
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#1E293B] flex items-center justify-center text-white font-bold text-base">
                    S
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#0F172A]">Install Scan2Save</h3>
                    <p className="text-xs text-[#64748B]">For offline access &amp; reminders</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="py-4 space-y-3.5 text-xs text-[#0F172A]">
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-slate-100 text-[#1E293B] border border-[#E2E8F0] flex items-center justify-center font-semibold shrink-0 mt-0.5">
                    1
                  </div>
                  <p>
                    Tap the <strong className="font-semibold inline-flex items-center gap-1">Share <Share2 className="w-3.5 h-3.5 inline text-[#334155]" /></strong> button in your Safari bottom bar.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-slate-100 text-[#1E293B] border border-[#E2E8F0] flex items-center justify-center font-semibold shrink-0 mt-0.5">
                    2
                  </div>
                  <p>
                    Scroll down and tap <strong className="font-semibold inline-flex items-center gap-1">Add to Home Screen <PlusSquare className="w-3.5 h-3.5 inline text-[#334155]" /></strong>.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-6 h-6 rounded-full bg-slate-100 text-[#1E293B] border border-[#E2E8F0] flex items-center justify-center font-semibold shrink-0 mt-0.5">
                    3
                  </div>
                  <p>
                    Tap <strong className="font-semibold">Add</strong> at top right. Scan2Save will launch in standalone mode.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1E293B] text-white font-semibold text-xs hover:bg-[#0F172A] transition"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
