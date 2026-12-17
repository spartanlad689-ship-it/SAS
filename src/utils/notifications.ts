import { PantryItem } from '../types';
import { calculateDaysRemaining } from './dateUtils';

/**
 * Checks if browser supports Web Notifications API.
 */
export function isNotificationSupported(): boolean {
  try {
    return typeof window !== 'undefined' && 'Notification' in window && Boolean(window.Notification);
  } catch {
    return false;
  }
}

/**
 * Safely reads notification permission.
 */
export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

/**
 * Requests browser permission for notifications.
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!isNotificationSupported()) return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

/**
 * Checks active items and sends system notification for items expiring within reminder window.
 */
export async function checkAndSendExpiryNotifications(
  items: PantryItem[],
  reminderDays: number
): Promise<number> {
  try {
    if (!isNotificationSupported() || Notification.permission !== 'granted') {
      return 0;
    }
  } catch {
    return 0;
  }

  const expiringItems = items.filter((item) => {
    if (item.status !== 'active') return false;
    const days = calculateDaysRemaining(item.expiryDate);
    return days >= 0 && days <= reminderDays;
  });

  if (expiringItems.length === 0) return 0;

  try {
    const title =
      expiringItems.length === 1
        ? `⚠️ ${expiringItems[0].name} expires soon!`
        : `⚠️ ${expiringItems.length} ice creams in your parlour expire soon!`;

    const body =
      expiringItems.length === 1
        ? `Scoop or sell "${expiringItems[0].name}" in ${expiringItems[0].zone} before it spoils.`
        : `${expiringItems.slice(0, 3).map((i) => i.name).join(', ')}${expiringItems.length > 3 ? '...' : ''} need to be sold soon!`;

    new Notification(title, {
      body,
      icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
      badge: `${import.meta.env.BASE_URL}icon.svg`,
      tag: 'scan2save-expiry-reminder',
    });

    return expiringItems.length;
  } catch {
    return 0;
  }
}
