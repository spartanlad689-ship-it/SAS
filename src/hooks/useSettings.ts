import { useLiveQuery } from 'dexie-react-hooks';
import { db, DEFAULT_SETTINGS, updateSettings } from '../db/database';
import { AppSettings } from '../types';

export function useSettings(): {
  settings: AppSettings;
  updateSetting: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  isLoading: boolean;
} {
  const settings = useLiveQuery(
    async () => {
      try {
        const s = await db.settings.get('current');
        return s || DEFAULT_SETTINGS;
      } catch (err) {
        console.warn('useSettings query error:', err);
        return DEFAULT_SETTINGS;
      }
    },
    [],
    DEFAULT_SETTINGS
  );

  return {
    settings: settings || DEFAULT_SETTINGS,
    updateSetting: updateSettings,
    isLoading: settings === undefined,
  };
}
