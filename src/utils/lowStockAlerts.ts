import {
  AlertRecipient,
  AppSettings,
  AutoTextLogEntry,
  PantryItem,
} from '../types';
import { db, DEFAULT_ALERT_RECIPIENTS } from '../db/database';
import { isNotificationSupported } from './notifications';

export interface LowStockMatch {
  item: PantryItem;
  threshold: number;
  reason: 'out_of_stock' | 'low_qty' | 'flagged';
}

export interface AutoTextDispatchResult {
  dispatchedCount: number;
  failedCount: number;
  channelsUsed: string[];
  recipientLabels: string[];
  promptNeeded: boolean;
  message: string;
  errors: string[];
}

const LAST_ALERT_SIGNATURE_KEY = 'scan2save_last_auto_text_sig_v2';

export function getEffectiveThreshold(item: PantryItem, globalThreshold: number): number {
  if (typeof item.lowStockThreshold === 'number' && Number.isFinite(item.lowStockThreshold)) {
    return Math.max(0, item.lowStockThreshold);
  }
  return Math.max(0, globalThreshold);
}

export function getNormalizedRecipients(settings: AppSettings): AlertRecipient[] {
  if (Array.isArray(settings.alertRecipients) && settings.alertRecipients.length > 0) {
    return settings.alertRecipients;
  }
  return DEFAULT_ALERT_RECIPIENTS.map((r) =>
    r.role === 'owner' && settings.alertPhoneNumber
      ? { ...r, phone: settings.alertPhoneNumber }
      : { ...r }
  );
}

export function getEnabledRecipients(settings: AppSettings): AlertRecipient[] {
  return getNormalizedRecipients(settings).filter(
    (r) => r.enabled && (r.phone.trim().length > 0 || (r.webhookUrl?.trim().length ?? 0) > 0)
  );
}

/**
 * Finds all active ice creams that are at or below the low-stock threshold,
 * flagged as Need More / Need to Add, plus sold-out items still flagged Need to Add.
 */
export function getLowStockItems(
  items: PantryItem[],
  globalThreshold = 1
): LowStockMatch[] {
  const matches: LowStockMatch[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (seen.has(item.id)) continue;

    const threshold = getEffectiveThreshold(item, globalThreshold);
    const isSoldOutFlagged =
      item.status === 'consumed' && item.restockFlag === 'need_to_add' && item.quantity <= 0;

    if (item.status !== 'active' && !isSoldOutFlagged) continue;

    const flag = item.restockFlag || 'ok';
    const isZero = item.quantity <= 0 || flag === 'need_to_add';
    const isBelowThreshold = item.quantity <= threshold;
    const isFlagged = flag === 'need_more' || flag === 'need_to_add';

    if (isZero) {
      seen.add(item.id);
      matches.push({ item, threshold, reason: 'out_of_stock' });
    } else if (isBelowThreshold) {
      seen.add(item.id);
      matches.push({ item, threshold, reason: 'low_qty' });
    } else if (isFlagged) {
      seen.add(item.id);
      matches.push({ item, threshold, reason: 'flagged' });
    }
  }

  return matches.sort((a, b) => {
    const rank = (r: LowStockMatch['reason']) =>
      r === 'out_of_stock' ? 0 : r === 'low_qty' ? 1 : 2;
    const diff = rank(a.reason) - rank(b.reason);
    if (diff !== 0) return diff;
    if (a.item.quantity !== b.item.quantity) return a.item.quantity - b.item.quantity;
    return a.item.name.localeCompare(b.item.name);
  });
}

export function formatLowStockTextMessage(
  matches: LowStockMatch[],
  parlourTitle = 'Amul Ice Cream Parlour'
): string {
  if (matches.length === 0) {
    return `${parlourTitle}: All freezer tubs, bars, and cones are currently well stocked.`;
  }

  const timeLabel = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateLabel = new Date().toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  });

  const outCount = matches.filter((m) => m.reason === 'out_of_stock').length;
  const lowCount = matches.length - outCount;

  const lines = [
    `[${parlourTitle} — Low Stock Alert | ${dateLabel}, ${timeLabel}]`,
    `${outCount > 0 ? `${outCount} need to add (out)` : ''}${
      outCount > 0 && lowCount > 0 ? ' · ' : ''
    }${lowCount > 0 ? `${lowCount} low / need more` : ''}`,
    '',
    ...matches.map(({ item, reason }) => {
      const tag = reason === 'out_of_stock' ? 'NEED TO ADD' : 'LOW STOCK';
      return `• ${item.name}: ${item.quantity} ${item.unit} left (${item.zone}) [${tag}]`;
    }),
    '',
    'Please arrange Amul restock for the parlour freezer.',
  ];

  return lines.join('\n');
}

export function sanitizePhoneForSms(phone: string): string {
  return phone.replace(/[^\d+]/g, '');
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function buildSmsHref(phone: string, message: string): string {
  const clean = sanitizePhoneForSms(phone);
  const encoded = encodeURIComponent(message);
  return clean ? `sms:${clean}?body=${encoded}` : `sms:?body=${encoded}`;
}

export function buildMultiSmsHref(phones: string[], message: string): string {
  const cleaned = phones.map(sanitizePhoneForSms).filter(Boolean);
  const encoded = encodeURIComponent(message);
  if (cleaned.length === 0) return `sms:?body=${encoded}`;
  return `sms:${cleaned.join(',')}?body=${encoded}`;
}

export function buildWhatsAppHref(phone: string, message: string): string {
  const clean = sanitizePhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return clean
    ? `https://wa.me/${clean}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

function getPreviousStateMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LAST_ALERT_SIGNATURE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveCurrentStateMap(matches: LowStockMatch[]): void {
  try {
    if (matches.length === 0) {
      localStorage.removeItem(LAST_ALERT_SIGNATURE_KEY);
      return;
    }
    const map: Record<string, number> = {};
    for (const m of matches) {
      map[m.item.id] = m.item.quantity;
    }
    localStorage.setItem(LAST_ALERT_SIGNATURE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Returns newly triggered or worsened low-stock items compared to the last persisted snapshot.
 * Only triggers when an item newly drops below threshold or its quantity drops further.
 */
export function detectNewlyLowStock(matches: LowStockMatch[]): {
  shouldTrigger: boolean;
  newlyLow: LowStockMatch[];
} {
  if (matches.length === 0) {
    saveCurrentStateMap([]);
    return { shouldTrigger: false, newlyLow: [] };
  }

  const prevMap = getPreviousStateMap();
  const newlyLow = matches.filter((m) => {
    const prevQty = prevMap[m.item.id];
    return prevQty === undefined || m.item.quantity < prevQty;
  });

  saveCurrentStateMap(matches);
  return {
    shouldTrigger: newlyLow.length > 0,
    newlyLow,
  };
}

export function sendLowStockBrowserNotification(
  matches: LowStockMatch[],
  recipientLabels: string[] = []
): boolean {
  if (matches.length === 0) return false;
  try {
    if (!isNotificationSupported() || Notification.permission !== 'granted') {
      return false;
    }

    const title =
      matches.length === 1
        ? `Low Stock: ${matches[0].item.name} (${matches[0].item.quantity} ${matches[0].item.unit})`
        : `Low Stock Alert: ${matches.length} ice creams need restock`;

    const prefix =
      recipientLabels.length > 0 ? `Alert for ${recipientLabels.join(' & ')}: ` : '';
    const body =
      prefix +
      matches
        .slice(0, 3)
        .map((m) => `${m.item.name} (${m.item.quantity} ${m.item.unit})`)
        .join(', ')
        .concat(matches.length > 3 ? ` +${matches.length - 3} more` : '');

    new Notification(title, {
      body,
      icon: `${import.meta.env.BASE_URL}pwa-192x192.png`,
      badge: `${import.meta.env.BASE_URL}icon.svg`,
      tag: 'scan2save-low-stock-alert',
    });

    return true;
  } catch {
    return false;
  }
}

export async function triggerLowStockWebhook(
  webhookUrl: string,
  matches: LowStockMatch[],
  customMessage?: string,
  recipients: AlertRecipient[] = []
): Promise<{ ok: boolean; channel: string; error?: string }> {
  const url = webhookUrl.trim();
  if (!url) {
    return { ok: false, channel: 'Webhook', error: 'No webhook URL configured.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, channel: 'Webhook', error: 'Webhook URL must start with https:// or http://' };
    }
  } catch {
    return { ok: false, channel: 'Webhook', error: 'Invalid webhook URL.' };
  }

  const textBody = customMessage || formatLowStockTextMessage(matches);
  const isNtfy = parsed.hostname === 'ntfy.sh' || parsed.hostname.endsWith('.ntfy.sh');
  const owner = recipients.find((r) => r.role === 'owner');
  const manager = recipients.find((r) => r.role === 'manager');

  try {
    const response = isNtfy
      ? await fetch(parsed.toString(), {
          method: 'POST',
          headers: {
            Title:
              matches.length === 1
                ? `Amul Parlour Low Stock: ${matches[0].item.name}`
                : `Amul Parlour Low Stock (${matches.length} items)`,
            Priority: matches.some((m) => m.reason === 'out_of_stock') ? 'high' : 'default',
            Tags: 'icecream,warning',
          },
          body: textBody,
        })
      : await fetch(parsed.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            source: 'Scan2Save Amul Ice Cream Parlour',
            timestamp: new Date().toISOString(),
            lowStockCount: matches.length,
            ownerPhone: owner?.phone || '',
            managerPhone: manager?.phone || '',
            recipients: recipients.map((r) => ({
              role: r.role,
              name: r.name,
              phone: r.phone,
            })),
            message: textBody,
            items: matches.map((m) => ({
              id: m.item.id,
              name: m.item.name,
              quantity: m.item.quantity,
              unit: m.item.unit,
              zone: m.item.zone,
              threshold: m.threshold,
              status: m.reason,
            })),
          }),
        });

    if (!response.ok) {
      return {
        ok: false,
        channel: isNtfy ? 'ntfy.sh' : 'Webhook',
        error: `HTTP ${response.status}`,
      };
    }

    return { ok: true, channel: isNtfy ? 'ntfy.sh' : 'Webhook' };
  } catch (err: unknown) {
    return {
      ok: false,
      channel: isNtfy ? 'ntfy.sh' : 'Webhook',
      error:
        err instanceof Error
          ? err.message
          : 'Failed to reach webhook endpoint (check CORS or URL).',
    };
  }
}

async function sendTextBeltSms(
  phone: string,
  message: string,
  apiKey: string
): Promise<{ ok: boolean; error?: string }> {
  const clean = sanitizePhoneForSms(phone);
  if (!clean) {
    return { ok: false, error: 'Missing recipient phone number.' };
  }

  try {
    const res = await fetch('https://textbelt.com/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: clean,
        message,
        key: apiKey.trim(),
      }),
    });
    const data = (await res.json()) as { success?: boolean; error?: string };
    if (!res.ok || !data.success) {
      return { ok: false, error: data.error || `SMS gateway HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Direct SMS request blocked; use Webhook/ntfy or 1-tap SMS.',
    };
  }
}

export async function recordAutoTextLog(entry: Omit<AutoTextLogEntry, 'id'>): Promise<void> {
  try {
    await db.alertLogs.put({
      ...entry,
      id: `alert_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    });
  } catch {
    // Non-fatal if logging fails
  }
}

/**
 * Automatically dispatches low-stock texts to configured Owner & Manager channels
 * (per-recipient webhook/ntfy, parlour webhook, direct TextBelt SMS, and browser push).
 */
export async function dispatchAutoTextAlerts(
  matches: LowStockMatch[],
  settings: AppSettings,
  customMessage?: string
): Promise<AutoTextDispatchResult> {
  const textBody = customMessage || formatLowStockTextMessage(matches);
  const enabledRecipients = getEnabledRecipients(settings);
  const allRecipients = getNormalizedRecipients(settings).filter((r) => r.enabled);
  const recipientLabels = (enabledRecipients.length > 0 ? enabledRecipients : allRecipients).map(
    (r) => (r.phone.trim() ? `${r.name} (${r.phone.trim()})` : r.name)
  );

  const channelsUsed: string[] = [];
  const errors: string[] = [];
  let dispatchedCount = 0;
  let failedCount = 0;

  // 1. Per-recipient webhook / ntfy.sh URLs (e.g. Owner has own ntfy topic, Manager has own)
  for (const recipient of enabledRecipients) {
    if (recipient.webhookUrl?.trim()) {
      const res = await triggerLowStockWebhook(
        recipient.webhookUrl,
        matches,
        textBody,
        [recipient]
      );
      if (res.ok) {
        dispatchedCount++;
        if (!channelsUsed.includes(res.channel)) channelsUsed.push(res.channel);
      } else {
        failedCount++;
        errors.push(`${recipient.name}: ${res.error || 'failed'}`);
      }
    }
  }

  // 2. Global parlour webhook URL (Zapier / Make / Google Apps Script / Twilio Function / ntfy.sh)
  if (settings.alertWebhookUrl?.trim()) {
    const res = await triggerLowStockWebhook(
      settings.alertWebhookUrl,
      matches,
      textBody,
      enabledRecipients.length > 0 ? enabledRecipients : allRecipients
    );
    if (res.ok) {
      dispatchedCount++;
      if (!channelsUsed.includes(res.channel)) channelsUsed.push(res.channel);
    } else {
      failedCount++;
      errors.push(`Parlour ${res.channel}: ${res.error || 'failed'}`);
    }
  }

  // 3. Direct TextBelt SMS to enabled Owner & Manager phone numbers (if API key configured)
  if (settings.autoTextSmsApiKey?.trim()) {
    const phoneTargets = enabledRecipients.filter((r) => r.phone.trim().length > 0);
    for (const recipient of phoneTargets) {
      const res = await sendTextBeltSms(recipient.phone, textBody, settings.autoTextSmsApiKey);
      if (res.ok) {
        dispatchedCount++;
        if (!channelsUsed.includes('TextBelt SMS')) channelsUsed.push('TextBelt SMS');
      } else {
        failedCount++;
        errors.push(`${recipient.name} SMS: ${res.error || 'failed'}`);
      }
    }
  }

  // 4. Device browser push notification
  if (settings.notificationsEnabled) {
    const pushed = sendLowStockBrowserNotification(matches, recipientLabels);
    if (pushed) {
      dispatchedCount++;
      channelsUsed.push('Device Push');
    }
  }

  const promptNeeded = dispatchedCount === 0;

  if (matches.length > 0) {
    const summaryNames = matches
      .slice(0, 3)
      .map((m) => `${m.item.name} (${m.item.quantity} ${m.item.unit})`)
      .join(', ');

    await recordAutoTextLog({
      sentAt: new Date().toISOString(),
      recipients: recipientLabels,
      channel:
        channelsUsed.length > 0 ? channelsUsed.join(' + ') : 'SMS / WhatsApp Ready',
      status: dispatchedCount > 0 ? 'sent' : failedCount > 0 ? 'failed' : 'prompted',
      itemCount: matches.length,
      summary: `${summaryNames}${matches.length > 3 ? ` +${matches.length - 3} more` : ''}`,
      error: errors.length > 0 ? errors.join('; ') : undefined,
    });
  }

  return {
    dispatchedCount,
    failedCount,
    channelsUsed,
    recipientLabels,
    promptNeeded,
    message: textBody,
    errors,
  };
}
