import { getResolvedEventLabel, parseIsoDateUTC } from './constants.js';
import { parseScheduleTimeToMinutes } from './validators.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatIcsDateTime(baseIso, minutesFromDay1Start) {
  const baseDate = parseIsoDateUTC(baseIso);
  if (!baseDate) return '20270101T090000';
  const totalMinutes = Math.max(0, Number(minutesFromDay1Start) || 540);
  const dt = new Date(baseDate.getTime() + totalMinutes * 60000);
  return (
    `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}` +
    `T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}00`
  );
}

function escapeIcsText(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildIcsContent(eventInput, schedule = []) {
  const eventTitle = getResolvedEventLabel(eventInput);
  const location = eventInput?.city ? escapeIcsText(eventInput.city) : 'TBD';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Event Manager AI//Hackathon//EN',
    'CALSCALE:GREGORIAN',
  ];

  const slots = schedule.length
    ? schedule
    : [{ start: '09:00', end: '18:00', activity: `${eventTitle} Main Event`, owner: 'Organizer' }];

  slots.forEach((slot, idx) => {
    const startMin = parseScheduleTimeToMinutes(slot.start) ?? 540;
    let endMin = parseScheduleTimeToMinutes(slot.end) ?? startMin + 60;
    if (endMin <= startMin) endMin += 1440;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:ema-${eventInput.date}-${idx}@eventmanager.ai`);
    lines.push(`DTSTART:${formatIcsDateTime(eventInput.date, startMin)}`);
    lines.push(`DTEND:${formatIcsDateTime(eventInput.date, endMin)}`);
    lines.push(`SUMMARY:${escapeIcsText(`${eventTitle}: ${slot.activity}`)}`);
    lines.push(`DESCRIPTION:${escapeIcsText(`Owner: ${slot.owner || 'Team'}`)}`);
    lines.push(`LOCATION:${location}`);
    lines.push('END:VEVENT');
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(eventInput, schedule) {
  const content = buildIcsContent(eventInput, schedule);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = getResolvedEventLabel(eventInput)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `${slug}-${eventInput.date}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
