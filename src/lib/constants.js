/**
 * Reference date specified by hackathon context: 9 Dec 2026.
 */
export const TODAY_ISO = '2026-12-09';
export const MIN_FUTURE_DATE_ISO = '2026-12-10';

export const EVENT_TYPES = [
  { id: 'Wedding', label: 'Wedding', icon: 'rings', minPerGuestINR: 1200, hint: 'Sangeet, ceremony & banquet' },
  { id: 'Birthday', label: 'Birthday', icon: 'cake', minPerGuestINR: 450, hint: 'Milestone celebration & dinner' },
  { id: 'Corporate Conference', label: 'Corporate Conference', icon: 'briefcase', minPerGuestINR: 900, hint: 'Keynotes, AV & networking' },
  { id: 'Hackathon', label: 'Hackathon', icon: 'code', minPerGuestINR: 350, hint: '24h sprint, Wi-Fi, meals & prizes' },
  { id: 'College Fest', label: 'College Fest', icon: 'sparkles', minPerGuestINR: 250, hint: 'Mainstage, stalls & pro-night' },
  { id: 'Product Launch', label: 'Product Launch', icon: 'rocket', minPerGuestINR: 1000, hint: 'Press, demo booths & reveal' },
  { id: 'Baby Shower', label: 'Baby Shower', icon: 'heart', minPerGuestINR: 500, hint: 'Decor, games & high tea' },
  { id: 'Custom', label: 'Custom', icon: 'wand', minPerGuestINR: 300, hint: 'Tailored to your occasion' },
];

export const BUDGET_PRESETS_INR = [
  { label: '₹1L', value: 100000 },
  { label: '₹3L', value: 300000 },
  { label: '₹5L', value: 500000 },
  { label: '₹12L', value: 1200000 },
  { label: '₹25L', value: 2500000 },
];

export const EXAMPLE_EVENT_INPUT = {
  eventType: 'Hackathon',
  customEventType: '',
  date: '2027-02-14',
  budgetINR: 450000,
  guests: 180,
  city: 'Bengaluru',
  theme: 'Neon AI Builders Sprint',
  mustHaves: '24-hour high-speed Wi-Fi, midnight chai & snacks, mentor booths, hardware demo tables',
};

/**
 * Formats an integer/number into Indian Rupee style: ₹12,34,567
 */
export function formatINR(amount) {
  const num = Math.round(Number(amount) || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

/**
 * Formats large INR values compactly (e.g., ₹4.5L, ₹1.2Cr).
 */
export function formatCompactINR(amount) {
  const num = Number(amount) || 0;
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} L`;
  }
  return formatINR(num);
}

/**
 * Parses YYYY-MM-DD as UTC midnight to prevent timezone off-by-one errors.
 */
export function parseIsoDateUTC(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Returns whole days from referenceDate (defaults to TODAY_ISO) to eventDate.
 */
export function daysUntil(eventIso, referenceIso = TODAY_ISO) {
  const target = parseIsoDateUTC(eventIso);
  const ref = parseIsoDateUTC(referenceIso);
  if (!target || !ref) return 0;
  return Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Subtracts `daysBefore` from eventIso and returns YYYY-MM-DD.
 */
export function getDeadlineIso(eventIso, daysBefore) {
  const target = parseIsoDateUTC(eventIso);
  if (!target) return TODAY_ISO;
  const ms = target.getTime() - (Number(daysBefore) || 0) * 86400000;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate) {
  const dt = parseIsoDateUTC(isoDate);
  if (!dt) return isoDate || '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function validateEventInput(form) {
  const errors = {};
  if (!form.eventType) {
    errors.eventType = 'Select an event type.';
  }
  if (form.eventType === 'Custom' && !form.customEventType?.trim()) {
    errors.customEventType = 'Please name your custom event type.';
  }

  const parsedDate = parseIsoDateUTC(form.date);
  if (!parsedDate) {
    errors.date = 'Choose a valid event date.';
  } else if (daysUntil(form.date, TODAY_ISO) <= 0) {
    errors.date = 'Event date must be after today (9 Dec 2026).';
  }

  const budget = Number(form.budgetINR);
  if (!Number.isFinite(budget) || budget < 5000) {
    errors.budgetINR = 'Enter a budget of at least ₹5,000.';
  } else if (budget > 500000000) {
    errors.budgetINR = 'Budget must be ₹50 Cr or below.';
  }

  const guests = Number(form.guests);
  if (!Number.isInteger(guests) || guests < 5) {
    errors.guests = 'Guest count must be a whole number (minimum 5).';
  } else if (guests > 50000) {
    errors.guests = 'Guest count cannot exceed 50,000.';
  }

  return errors;
}

export function getResolvedEventLabel(form) {
  if (form.eventType === 'Custom' && form.customEventType?.trim()) {
    return form.customEventType.trim();
  }
  return form.eventType;
}
