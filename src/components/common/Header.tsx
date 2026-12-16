import React from 'react';
import { Settings, Bell, BellOff } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { requestNotificationPermission, isNotificationSupported } from '../../utils/notifications';
import { useSettings } from '../../hooks/useSettings';

interface HeaderProps {
  onOpenSettings: () => void;
  urgentCount: number;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSettings, urgentCount }) => {
  const { settings, updateSetting } = useSettings();

  const handleToggleNotification = async () => {
    if (!isNotificationSupported()) {
      return;
    }
    try {
      if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        const res = await requestNotificationPermission();
        if (res === 'granted') {
          await updateSetting({ notificationsEnabled: true });
        } else {
          await updateSetting({ notificationsEnabled: false });
        }
      } else {
        await updateSetting({ notificationsEnabled: !settings.notificationsEnabled });
      }
    } catch (err) {
      console.warn('Error toggling notifications:', err);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-2.5">
      <div className="max-w-md mx-auto flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E293B] flex items-center justify-center text-white font-semibold text-sm shrink-0">
            S
          </div>
          <h1 className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            Scan2Save
          </h1>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1 shrink-0">
          <PWAInstallButton compact />

          {/* Notification quick toggle */}
          <button
            onClick={handleToggleNotification}
            title={settings.notificationsEnabled ? 'Expiry notifications on' : 'Enable expiry reminders'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 active:scale-95 transition relative"
            aria-label="Notification settings"
          >
            {settings.notificationsEnabled ? (
              <Bell className="w-5 h-5 text-[#1E293B]" />
            ) : (
              <BellOff className="w-5 h-5 text-slate-400" />
            )}
            {urgentCount > 0 && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white" />
            )}
          </button>

          {/* Settings gear */}
          <button
            onClick={onOpenSettings}
            title="Settings & Data Management"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 active:scale-95 transition"
            aria-label="Open settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
