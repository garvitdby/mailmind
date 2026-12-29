import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarUrl, findDate, findEvent, findTime, toIcs, validDate } from '../src/lib/events.js';

const ref = new Date(2027, 3, 14); // Wednesday 14 April 2027

test('finds dates', () => {
  const cases = {
    'on 15/04/2027': '2027-04-15', 'on 2027-04-20': '2027-04-20', 'April 15, 2027': '2027-04-15', '15th of April': '2027-04-15',
    'March 3': '2028-03-03', tomorrow: '2027-04-15', 'this Friday': '2027-04-16', Wednesday: '2027-04-21', '31/02/2027': '', 'nothing here': '',
  };
  for (const [text, expected] of Object.entries(cases)) assert.equal(findDate(text, ref), expected, text);
  assert.equal(findDate('05/04/2027', ref, false), '2027-05-04');
  assert.equal(findDate('04/25/2027', ref, true), '2027-04-25');
});

test('finds times', () => {
  for (const [text, expected] of Object.entries({ 'at 3 PM': '15:00', '3:30pm': '15:30', '12 am': '00:00', '12:15 PM': '12:15', '17:45': '17:45', 'room 7': '' })) assert.equal(findTime(text), expected, text);
});

test('finds a whole event without AI', () => {
  const e = findEvent('Hi,\nCan we have a call tomorrow at 4 pm?\nhttps://meet.google.com/abc-defg-hij', 'Re: Budget', ref);
  assert.deepEqual(e, { title: 'Budget', date: '2027-04-15', time: '16:00', minutes: 60, location: 'https://meet.google.com/abc-defg-hij' });
});

test('builds calendar links', () => {
  const p = (e) => new URL(calendarUrl(e, 'Asia/Kolkata')).searchParams;
  assert.equal(p({ title: 'A & B', date: '2027-04-15', time: '23:30', minutes: 60 }).get('dates'), '20270415T233000/20270416T003000');
  assert.equal(p({ title: 'A & B', date: '2027-04-15' }).get('text'), 'A & B');
  assert.equal(p({ date: '2027-12-31' }).get('dates'), '20271231/20280101');
  assert.throws(() => calendarUrl({ date: '' }), /valid date/);
});

test('builds .ics files that cannot be injected into', () => {
  const ics = toIcs({ title: `Plan, now;\nATTENDEE:evil ${'é'.repeat(80)}`, date: '2027-04-15', time: '10:00' }, 'id', ref);
  assert.match(ics, /SUMMARY:Plan\\, now\\;\\nATTENDEE/);
  assert.doesNotMatch(ics, /^ATTENDEE/m);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
  assert.match(toIcs({ title: 'Day', date: '2027-04-15' }), /DTSTART;VALUE=DATE:20270415\r\nDTEND;VALUE=DATE:20270416/);
});

test('validates dates', () => {
  assert.equal(validDate('2028-02-29'), true);
  assert.equal(validDate('2027-02-29'), false);
});
