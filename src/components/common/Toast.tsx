import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { UndoableAction } from '../../hooks/useItems';

interface ToastProps {
  action: UndoableAction | null;
  onUndo: () => void;
  onClose: () => void;
  durationMs?: number;
}

export const Toast: React.FC<ToastProps> = ({
  action,
  onUndo,
  onClose,
  durationMs = 5000,
}) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!action) return;

    setProgress(100);
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - start;
      const remaining = Math.max(0, 100 - (elapsed / durationMs) * 100);
      setProgress(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        onClose();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [action, durationMs, onClose]);

  if (!action) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 max-w-md mx-auto z-50">
      <div className="relative overflow-hidden rounded-xl bg-[#1E293B] text-white shadow-md p-3.5 flex items-center justify-between gap-3 border border-slate-700">
        <div className="flex-1 min-w-0 pr-1">
          <p className="text-sm font-medium truncate text-white">{action.message}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onUndo}
            className="flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-white hover:bg-slate-100 text-[#0F172A] text-xs font-semibold active:scale-95 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white transition"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom progress bar countdown */}
        <div
          className="absolute bottom-0 left-0 h-0.5 bg-slate-400 transition-all duration-75"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};
