/**
 * The whole product runs on Indian time, whatever zone the server is in.
 * main.ts imports this first so that local Date methods (getHours, getDate,
 * setHours, ...) mean India Standard Time.
 */
export const IST = 'Asia/Kolkata';
process.env.TZ = IST;

const isoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar date in India as yyyy-MM-dd (toISOString() gives the UTC date). */
export function istDate(moment: Date = new Date()): string {
  return isoDate.format(moment);
}
