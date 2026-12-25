import { t } from '@/i18n';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 754 -> "12:34", 3723 -> "1:02:03" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  if (hours > 0) return `${hours}:${pad2(minutes)}:${pad2(seconds)}`;
  return `${minutes}:${pad2(seconds)}`;
}

/** 5234 -> "5,23" (km, German decimal comma) */
export function formatKm(meters: number): string {
  const km = Math.max(0, meters) / 1000;
  return km.toFixed(2).replace('.', ',');
}

/** 1250 -> "1.250" (whole meters, German thousands dot). */
export function formatMeters(meters: number): string {
  return String(Math.max(0, Math.round(meters))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Swimming pace: seconds per 100 m -> "2:05". "–" without distance. */
export function formatPacePer100m(meters: number, seconds: number): string {
  if (meters <= 0 || seconds <= 0) return '–';
  return formatPace((seconds / meters) * 100);
}

/** Seconds per km -> "5:12". Returns "–" for missing or absurd values. */
export function formatPace(secondsPerKm: number | null): string {
  if (secondsPerKm === null || !Number.isFinite(secondsPerKm) || secondsPerKm <= 0) return '–';
  if (secondsPerKm >= 60 * 60) return '–';
  const rounded = Math.round(secondsPerKm);
  return `${Math.floor(rounded / 60)}:${pad2(rounded % 60)}`;
}

/** Average speed in km/h with one decimal: "24,8". "–" without distance. */
export function formatSpeedKmh(meters: number, seconds: number): string {
  if (meters <= 0 || seconds <= 0) return '–';
  return ((meters / seconds) * 3.6).toFixed(1).replace('.', ',');
}

/** Local wall-clock time "18:42". */
export function formatClock(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** Relative time in German, e.g. "vor 5 Min.", "gestern". */
export function formatTimeAgo(iso: string, now: Date): string {
  const diffS = Math.max(0, (now.getTime() - new Date(iso).getTime()) / 1000);
  if (diffS < 60) return t.time.justNow;
  const minutes = Math.floor(diffS / 60);
  if (minutes < 60) return t.time.minutesAgo(minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t.time.hoursAgo(hours);
  const days = Math.floor(hours / 24);
  if (days === 1) return t.time.yesterday;
  return t.time.daysAgo(days);
}

/** Time left as "5 Std. 12 Min.", "12 Min." or "unter 1 Min." (rounded down). */
export function formatCountdown(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  if (minutes < 1) return t.time.underMinute;
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? t.time.hoursMinutes(hours, minutes % 60) : t.time.minutes(minutes);
}

/** "2026-12-07" -> "07.12." */
export function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  return `${d}.${m}.`;
}

/** "07.12. – 13.12." */
export function formatWeekRange(weekStart: string, weekEnd: string): string {
  return `${formatDayMonth(weekStart)} – ${formatDayMonth(weekEnd)}`;
}

/** "2026-12-25" -> "Freitag, 25. Dezember", short: "Fr., 25. Dezember" (screen titles). */
export function formatLongDate(isoDate: string, short = false): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 0 = Monday
  const name = short ? `${t.calendar.weekdays[weekday]}.` : t.calendar.weekdaysLong[weekday];
  return `${name}, ${d}. ${t.calendar.months[m - 1]}`;
}
