import React from 'react';
import { Settings, Bell, BellOff, Smartphone, Monitor } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { requestNotificationPermission, isNotificationSupported } from '../../utils/notifications';
import { useSettings } from '../../hooks/useSettings';
import { ViewMode } from '../../types';
import { NavTab } from './BottomNav';

interface HeaderProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenSettings: () => void;
  urgentCount: number;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
}

const DESKTOP_TABS: { id: NavTab; label: string }[] = [
  { id: 'pantry', label: 'Ice Creams' },
  { id: 'audit', label: 'Batch Audit' },
  { id: 'add', label: 'Add Ice Cream' },
  { id: 'recipes', label: 'Sundaes & Shakes' },
  { id: 'assistant', label: 'Parlour AI' },
  { id: 'impact', label: 'Savings' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenSettings,
  urgentCount,
  viewMode,
  onChangeViewMode,
}) => {
  const { settings, updateSetting } = useSettings();

  const handleToggleNotification = async () => {
    if (!isNotificationSupported()) {
      return;
    }
    try {
      if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
        const res = await requestNotificationPermission();
        await updateSetting({ notificationsEnabled: res === 'granted' });
      } else {
        await updateSetting({ notificationsEnabled: !settings.notificationsEnabled });
      }
    } catch (err) {
      console.warn('Error toggling notifications:', err);
    }
  };

  const isDesktop = viewMode === 'desktop';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] px-4 py-2.5">
      <div
        className={`${
          isDesktop ? 'max-w-6xl' : 'max-w-md'
        } mx-auto flex items-center justify-between gap-4 transition-all`}
      >
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('pantry')}
          className="flex items-center gap-2.5 min-w-0 text-left shrink-0"
        >
          <div className="w-8 h-8 rounded-lg bg-[#D32F2F] flex items-center justify-center text-white font-bold text-sm shrink-0">
            A
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
            Amul Parlour
          </span>
        </button>

        {/* Zone 2: Desktop Horizontal Navigation */}
        {isDesktop && (
          <nav
            className="hidden md:flex items-center gap-5 text-xs font-medium text-[#64748B]"
            aria-label="Primary Navigation"
          >
            {DESKTOP_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    active
                      ? 'border-[#1E293B] text-[#0F172A] font-semibold'
                      : 'border-transparent hover:text-[#0F172A]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.id === 'pantry' && urgentCount > 0 && (
                    <span className="text-[11px] font-semibold text-rose-700 tabular-nums">
                      ({urgentCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Mobile/Desktop Switch & Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Mobile / Desktop View Switch */}
          <div
            className="inline-flex items-center rounded-xl bg-slate-100 border border-[#E2E8F0] p-0.5"
            role="group"
            aria-label="Layout mode switch"
          >
            <button
              type="button"
              onClick={() => onChangeViewMode('mobile')}
              title="Switch to Mobile view"
              aria-label="Mobile mode"
              aria-pressed={viewMode === 'mobile'}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap ${
                viewMode === 'mobile'
                  ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className={isDesktop ? 'inline' : 'hidden sm:inline'}>Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('desktop')}
              title="Switch to Desktop view"
              aria-label="Desktop mode"
              aria-pressed={viewMode === 'desktop'}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap ${
                viewMode === 'desktop'
                  ? 'bg-white text-[#0F172A] shadow-2xs border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className={isDesktop ? 'inline' : 'hidden sm:inline'}>Desktop</span>
            </button>
          </div>

          <PWAInstallButton compact />

          {/* Notification quick toggle */}
          <button
            onClick={handleToggleNotification}
            title={settings.notificationsEnabled ? 'Expiry notifications on' : 'Enable expiry reminders'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 active:scale-95 transition relative"
            aria-label="Notification settings"
          >
            {settings.notificationsEnabled ? (
              <Bell className="w-4 h-4 text-[#1E293B]" />
            ) : (
              <BellOff className="w-4 h-4 text-slate-400" />
            )}
            {urgentCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white" />
            )}
          </button>

          {/* Settings gear */}
          <button
            onClick={onOpenSettings}
            title="Settings & Data Management"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 active:scale-95 transition"
            aria-label="Open settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
