/**
 * Diary days as local calendar dates ("yyyy-MM-dd"), the format GET/POST nutrition/diary use.
 *
 * Never use `toISOString()` for this: it converts to UTC first, so at 00:30 in Romania (UTC+2)
 * it still returns yesterday's date. Never use `new Date('2026-12-06')` either: a date-only
 * string is read as UTC midnight, which is the evening before in the Americas. Everything here
 * works on the local calendar fields (getFullYear/getMonth/getDate).
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/** The local calendar date of `date` as yyyy-MM-dd. */
export function toIsoDate(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Today's local date as yyyy-MM-dd. */
export function todayIsoDate(now: Date = new Date()): string {
  return toIsoDate(now)
}

/** Local midnight of a yyyy-MM-dd string, or null if it is not a real calendar date. */
export function parseIsoDate(value: string | null | undefined): Date | null {
  const match = ISO_DATE.exec(value ?? '')
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  // new Date(2026, 1, 31) rolls over to 3 March: reject dates that do not exist.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

/**
 * Moves a yyyy-MM-dd date by whole calendar days. Uses the calendar (day + n), not
 * n x 24 hours: days around a daylight-saving change last 23 or 25 hours.
 */
export function addDays(isoDate: string, days: number): string {
  const date = parseIsoDate(isoDate)
  if (!date) throw new Error(`Invalid date: ${isoDate}`)
  return toIsoDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days))
}

/**
 * Removes diacritics (the breve, circumflex and comma or cedilla marks of Romanian letters):
 * the UI is Romanian without them. NFD splits each such letter into a base letter plus a
 * combining mark (U+0300 to U+036F), and the regex drops the marks.
 */
export function stripDiacritics(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

const WEEKDAY_DAY_MONTH = new Intl.DateTimeFormat('ro-RO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const WEEKDAY_DAY_MONTH_YEAR = new Intl.DateTimeFormat('ro-RO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export interface DayLabel {
  /** "Azi", "Ieri" or "Maine"; null for any other day. */
  relative: string | null
  /** e.g. "sambata, 6 decembrie" (the year only when it is not the current one). */
  date: string
}

/** How the diary names a day, relative to `today` (both yyyy-MM-dd). */
export function dayLabel(isoDate: string, today: string): DayLabel {
  const date = parseIsoDate(isoDate)
  if (!date) throw new Error(`Invalid date: ${isoDate}`)
  const sameYear = isoDate.slice(0, 4) === today.slice(0, 4)
  const format = sameYear ? WEEKDAY_DAY_MONTH : WEEKDAY_DAY_MONTH_YEAR
  return { relative: relativeName(isoDate, today), date: stripDiacritics(format.format(date)) }
}

function relativeName(isoDate: string, today: string): string | null {
  if (isoDate === today) return 'Azi'
  if (isoDate === addDays(today, -1)) return 'Ieri'
  if (isoDate === addDays(today, 1)) return 'Maine'
  return null
}
