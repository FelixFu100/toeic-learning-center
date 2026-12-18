export const TAIPEI_TIMEZONE = 'Asia/Taipei';

/**
 * Returns YYYY-MM-DD in Asia/Taipei timezone (UTC+8).
 */
export function getTaipeiDateString(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TAIPEI_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

/**
 * Returns formatted header date like "THURSDAY, DEC 17" in Asia/Taipei.
 */
export function formatHeaderDateEn(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: TAIPEI_TIMEZONE,
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  return formatter.format(date).toUpperCase();
}

/**
 * Returns formatted Traditional Chinese date like "2026年12月17日 星期四".
 */
export function formatHeaderDateZh(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('zh-TW', {
    timeZone: TAIPEI_TIMEZONE,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  return formatter.format(date);
}

/**
 * Days remaining until examDate (YYYY-MM-DD) relative to today in Asia/Taipei.
 */
export function getExamCountdownDays(examDateStr: string, now: Date = new Date()): number {
  const todayStr = getTaipeiDateString(now);
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const [ey, em, ed] = examDateStr.split('-').map(Number);
  if (!ey || !em || !ed) return 0;
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const examUtc = Date.UTC(ey, em - 1, ed);
  const diffDays = Math.ceil((examUtc - todayUtc) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Returns last N dates (oldest -> newest) in YYYY-MM-DD plus short Chinese weekday labels.
 */
export function getLastNDatesTaipei(days: number, now: Date = new Date()): Array<{ date: string; weekdayZh: string }> {
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const todayStr = getTaipeiDateString(now);
  const [y, m, d] = todayStr.split('-').map(Number);
  const baseUtc = Date.UTC(y, m - 1, d);
  const out: Array<{ date: string; weekdayZh: string }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(baseUtc - i * 86400000);
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    out.push({
      date: `${yy}-${mm}-${dd}`,
      weekdayZh: weekdays[dt.getUTCDay()],
    });
  }
  return out;
}

/**
 * Formats an FSRS due interval into concise Traditional Chinese.
 */
export function formatIntervalZh(dueDate: Date, now: Date = new Date()): string {
  const diffMs = Math.max(0, dueDate.getTime() - now.getTime());
  const diffMinutes = Math.round(diffMs / 60000);
  if (diffMinutes < 1) return '< 1 分鐘';
  if (diffMinutes < 60) return `${diffMinutes} 分鐘`;
  const diffHours = Math.round(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} 小時`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays < 30) return `${diffDays} 天`;
  const diffMonths = Math.round(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths} 個月`;
  const diffYears = (diffDays / 365).toFixed(1);
  return `${diffYears} 年`;
}

/**
 * Normalizes a word or phrase for reliable deduplication.
 */
export function normalizeWord(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, ' ');
}
