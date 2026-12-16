import { DateFormat, ExpiryStatus, UrgencyLevel } from '../types';

/**
 * Calculates days remaining from today until expiry date.
 * Expiry date string is expected to be in ISO 'YYYY-MM-DD' format.
 */
export function calculateDaysRemaining(expiryDateStr: string): number {
  if (!expiryDateStr) return 0;
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const [year, month, day] = expiryDateStr.split('-').map(Number);
  const expiry = new Date(year, month - 1, day);
  expiry.setHours(0, 0, 0, 0);

  const diffTime = expiry.getTime() - now.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates urgency status and styling according to the exact rules:
 * - RED = expired or under 48 hours (daysRemaining <= 2)
 * - YELLOW = 3-7 days, including 48h-3 days so there is no gap (daysRemaining > 2 && daysRemaining <= 7)
 * - GREEN = more than 7 days (daysRemaining > 7)
 */
export function getExpiryStatus(expiryDateStr: string): ExpiryStatus {
  const days = calculateDaysRemaining(expiryDateStr);

  let urgency: UrgencyLevel;
  let label = '';
  let colorClass = {
    bg: '',
    text: '',
    border: '',
    badge: '',
    ring: '',
    progress: '',
  };

  if (days < 0) {
    urgency = 'urgent';
    label = `Expired ${Math.abs(days)}d ago`;
    colorClass = {
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      ring: 'ring-rose-300',
      progress: 'bg-rose-600',
    };
  } else if (days === 0) {
    urgency = 'urgent';
    label = 'Expires today';
    colorClass = {
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      ring: 'ring-rose-300',
      progress: 'bg-rose-600',
    };
  } else if (days === 1) {
    urgency = 'urgent';
    label = 'Expires tomorrow';
    colorClass = {
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      ring: 'ring-rose-300',
      progress: 'bg-rose-600',
    };
  } else if (days <= 2) {
    urgency = 'urgent';
    label = `${days}d left`;
    colorClass = {
      bg: 'bg-rose-50',
      text: 'text-rose-700',
      border: 'border-rose-200',
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      ring: 'ring-rose-300',
      progress: 'bg-rose-600',
    };
  } else if (days <= 7) {
    urgency = 'soon';
    label = `${days}d left`;
    colorClass = {
      bg: 'bg-amber-50',
      text: 'text-amber-700',
      border: 'border-amber-200',
      badge: 'bg-amber-50 text-amber-700 border-amber-200',
      ring: 'ring-amber-300',
      progress: 'bg-amber-600',
    };
  } else {
    urgency = 'fresh';
    label = `${days}d left`;
    colorClass = {
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      border: 'border-emerald-200',
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      ring: 'ring-emerald-300',
      progress: 'bg-emerald-600',
    };
  }

  return {
    daysRemaining: days,
    urgency,
    label,
    colorClass,
  };
}

/**
 * Formats a YYYY-MM-DD date string to user-preferred display format.
 */
export function formatDateDisplay(isoDateStr: string, format: DateFormat = 'DD/MM/YYYY'): string {
  if (!isoDateStr) return '';
  const parts = isoDateStr.split('-');
  if (parts.length !== 3) return isoDateStr;
  const [year, month, day] = parts;

  switch (format) {
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`;
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`;
    case 'YYYY-MM-DD':
    default:
      return `${year}-${month}-${day}`;
  }
}

/**
 * Returns today's date formatted as YYYY-MM-DD.
 */
export function getTodayIso(): string {
  const d = new Date();
  return toIsoDateString(d);
}

/**
 * Converts a JS Date to YYYY-MM-DD string.
 */
export function toIsoDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds days to a base ISO date string and returns the new ISO date string.
 */
export function addDaysToDate(isoDateStr: string, daysToAdd: number): string {
  const parts = isoDateStr ? isoDateStr.split('-').map(Number) : [];
  const base = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date();
  base.setDate(base.getDate() + daysToAdd);
  return toIsoDateString(base);
}

/**
 * Recalculates expiry when an item is opened:
 * Takes the opened shelf life in days from today, but NEVER extends beyond the original printed date.
 */
export function calculateOpenedExpiry(
  originalExpiryDateStr: string,
  openedShelfLifeDays: number
): { expiryDate: string; originalExpiryDate: string } {
  const today = new Date();
  const openedExpiry = new Date(today);
  openedExpiry.setDate(today.getDate() + openedShelfLifeDays);
  const openedExpiryStr = toIsoDateString(openedExpiry);

  // If opened expiry is earlier than printed expiry, use opened expiry.
  // Never extend beyond original printed date:
  const finalExpiryStr =
    openedExpiryStr < originalExpiryDateStr ? openedExpiryStr : originalExpiryDateStr;

  return {
    expiryDate: finalExpiryStr,
    originalExpiryDate: originalExpiryDateStr,
  };
}

/**
 * Helper to parse user entered date string in user format into YYYY-MM-DD.
 */
export function parseUserDate(input: string, format: DateFormat): string | null {
  const clean = input.trim().replace(/[./]/g, '-');
  const parts = clean.split('-');
  if (parts.length !== 3) return null;

  let y = 0, m = 0, d = 0;
  if (format === 'DD/MM/YYYY') {
    d = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
    y = parseInt(parts[2], 10);
  } else if (format === 'MM/DD/YYYY') {
    m = parseInt(parts[0], 10);
    d = parseInt(parts[1], 10);
    y = parseInt(parts[2], 10);
  } else {
    y = parseInt(parts[0], 10);
    m = parseInt(parts[1], 10);
    d = parseInt(parts[2], 10);
  }

  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;

  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
