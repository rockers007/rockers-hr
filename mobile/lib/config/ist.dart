// Dates and times are shown in India Standard Time (UTC+5:30, no daylight
// saving), whatever zone the phone is set to.
const _offset = Duration(hours: 5, minutes: 30);

/// Server timestamps are parsed as UTC and moved to Indian time.
/// Plain dates ("2026-01-31") are not UTC and are returned unchanged.
DateTime toIst(DateTime moment) => moment.isUtc ? moment.add(_offset) : moment;

/// The current date and time in India, for calendars and date pickers.
DateTime nowIst() {
  final t = DateTime.now().toUtc().add(_offset);
  return DateTime(t.year, t.month, t.day, t.hour, t.minute, t.second);
}
