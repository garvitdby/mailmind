// Finds a date and time in text, and turns an event into a Google Calendar link or .ics file.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const pad = (n) => String(n).padStart(2, '0');

export const toDateString = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function validDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return false;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
}
export const validTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value || '');

export function findDate(text, ref = new Date(), dayFirst = true) {
  const build = (y, m, d) => {
    const s = `${y}-${pad(m)}-${pad(d)}`;
    return validDate(s) ? s : '';
  };
  // Without a year, use the next time that date comes around.
  const upcoming = (m, d) => {
    const thisYear = build(ref.getFullYear(), m, d);
    return thisYear && thisYear < toDateString(ref) ? build(ref.getFullYear() + 1, m, d) : thisYear;
  };
  const month = (name) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
  const offset = (days) => toDateString(new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + days));
  let m;
  if ((m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/))) return build(m[1], m[2], m[3]);
  if ((m = text.match(new RegExp(`\\b${MONTH}\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)(?:,? (\\d{4}))?`, 'i')))) return m[3] ? build(m[3], month(m[1]), m[2]) : upcoming(month(m[1]), m[2]);
  if ((m = text.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b\\.?(?:,? (\\d{4}))?`, 'i')))) return m[3] ? build(m[3], month(m[2]), m[1]) : upcoming(month(m[2]), m[1]);
  if ((m = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/))) {
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const [d, mo] = dayFirst ? [m[1], m[2]] : [m[2], m[1]];
    return build(year, mo, d) || build(year, d, mo);
  }
  if (/\bday after tomorrow\b/i.test(text)) return offset(2);
  if (/\btomorrow\b/i.test(text)) return offset(1);
  if (/\b(today|tonight)\b/i.test(text)) return offset(0);
  if ((m = text.match(new RegExp(`\\b(${DAYS.join('|')})\\b`, 'i')))) return offset((DAYS.indexOf(m[1].toLowerCase()) - ref.getDay() + 7) % 7 || 7);
  return '';
}

export function findTime(text) {
  let m = text.match(/\b(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s?([ap])\.?m\b/i);
  if (m) return `${pad((+m[1] % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0))}:${m[2] || '00'}`;
  m = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  return m ? `${pad(m[1])}:${m[2]}` : '';
}

// Works without AI. Prefers lines that talk about a meeting.
export function findEvent(text, subject = '', ref = new Date(), dayFirst = true) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const topic = lines.filter((l) => /\b(meet(ing)?|call|discussion|appointment|interview|webinar|event|demo)\b/i.test(l));
  const pick = (fn) => topic.map(fn).find(Boolean) || fn(text);
  return {
    title: subject.replace(/^((re|fwd?):\s*)+/i, '') || topic[0]?.slice(0, 100) || 'Meeting',
    date: pick((t) => findDate(t, ref, dayFirst)),
    time: pick(findTime),
    minutes: 60,
    location: text.match(/https:\/\/(?:meet\.google\.com|[\w.-]*zoom\.us|teams\.(?:microsoft|live)\.com)\/[^\s<>"]+/)?.[0] || '',
  };
}

const compact = (d) => `${toDateString(d).replace(/-/g, '')}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

function range(event) {
  if (!validDate(event.date)) throw new Error('Enter a valid date.');
  if (event.time && !validTime(event.time)) throw new Error('Enter a valid time.');
  const start = new Date(`${event.date}T${event.time || '00:00'}:00`);
  const end = event.time
    ? new Date(start.getTime() + (event.minutes || 60) * 60000)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  return { start, end, allDay: !event.time };
}

export function calendarUrl(event, timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const { start, end, allDay } = range(event);
  const format = allDay ? (d) => toDateString(d).replace(/-/g, '') : compact;
  const params = new URLSearchParams({ action: 'TEMPLATE', text: event.title || 'Meeting', dates: `${format(start)}/${format(end)}`, ctz: timeZone });
  if (event.location) params.set('location', event.location);
  return `https://calendar.google.com/calendar/render?${params}`;
}

const escapeIcs = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

// iCalendar lines may be at most 75 bytes.
function fold(line) {
  const out = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (bytes + size > 74) {
      out.push(current);
      current = ' ';
      bytes = 1;
    }
    current += char;
    bytes += size;
  }
  return [...out, current].join('\r\n');
}

export function toIcs(event, uid = crypto.randomUUID(), now = new Date()) {
  const { start, end, allDay } = range(event);
  const utc = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');
  const day = (d) => toDateString(d).replace(/-/g, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Inbox Lens//EN', 'BEGIN:VEVENT',
    `UID:${uid}@inbox-lens`, `DTSTAMP:${utc(now)}`,
    allDay ? `DTSTART;VALUE=DATE:${day(start)}` : `DTSTART:${utc(start)}`,
    allDay ? `DTEND;VALUE=DATE:${day(end)}` : `DTEND:${utc(end)}`,
    `SUMMARY:${escapeIcs(event.title || 'Meeting')}`,
    ...(event.location ? [`LOCATION:${escapeIcs(event.location)}`] : []),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}
