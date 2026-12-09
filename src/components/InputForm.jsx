import { useMemo, useState } from 'react';
import {
  Briefcase,
  Cake,
  Calendar,
  CheckCircle2,
  Code2,
  Gem,
  Heart,
  IndianRupee,
  MapPin,
  Palette,
  Rocket,
  Sparkles,
  Users,
  Wand2,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import {
  BUDGET_PRESETS_INR,
  EVENT_TYPES,
  MIN_FUTURE_DATE_ISO,
  TODAY_ISO,
  daysUntil,
  formatINR,
  validateEventInput,
} from '../lib/constants';

const ICON_MAP = {
  rings: Gem,
  cake: Cake,
  briefcase: Briefcase,
  code: Code2,
  sparkles: Sparkles,
  rocket: Rocket,
  heart: Heart,
  wand: Wand2,
};

export default function InputForm({ initialForm, onSubmit, onTryExample }) {
  const [form, setForm] = useState(initialForm);
  const [touched, setTouched] = useState({});
  const [showAllErrors, setShowAllErrors] = useState(false);

  const errors = useMemo(() => validateEventInput(form), [form]);
  const selectedTypeMeta = useMemo(
    () => EVENT_TYPES.find((t) => t.id === form.eventType) || EVENT_TYPES[0],
    [form.eventType]
  );

  const perGuestINR = useMemo(() => {
    const budget = Number(form.budgetINR) || 0;
    const guests = Number(form.guests) || 0;
    if (budget <= 0 || guests <= 0) return 0;
    return Math.round(budget / guests);
  }, [form.budgetINR, form.guests]);

  const leadDays = useMemo(() => daysUntil(form.date, TODAY_ISO), [form.date]);

  const perGuestStatus = useMemo(() => {
    if (!perGuestINR) return null;
    if (perGuestINR < selectedTypeMeta.minPerGuestINR) {
      return {
        tone: 'warn',
        text: `Tight for ${selectedTypeMeta.label} (typical floor ~${formatINR(selectedTypeMeta.minPerGuestINR)}/guest)`,
      };
    }
    return {
      tone: 'good',
      text: `Healthy range for ${selectedTypeMeta.label}`,
    };
  }, [perGuestINR, selectedTypeMeta]);

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const markTouched = (name) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
  };

  const getError = (field) => {
    if (!showAllErrors && !touched[field]) return null;
    return errors[field] || null;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setShowAllErrors(true);
    if (Object.keys(errors).length > 0) return;
    onSubmit({
      ...form,
      budgetINR: Number(form.budgetINR),
      guests: Number(form.guests),
      city: form.city.trim(),
      theme: form.theme.trim(),
      mustHaves: form.mustHaves.trim(),
      customEventType: form.customEventType.trim(),
    });
  };

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Hero Banner */}
      <div className="mb-8 text-center animate-fade-up">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3.5 py-1 text-xs font-medium text-violet-200">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
          3 Autonomous Agents &middot; Live Verification Loop
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Plan zero-mistake events with a{' '}
          <span className="gradient-text">Tri-Agent War Room</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300 sm:text-base">
          Mastermind decomposes your event, Workhorse builds the schedule, INR budget split &amp;
          T-minus checklist, and Devil&apos;s Advocate audits every detail and rejects flaws.
        </p>

        {/* Agent Trio Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/35 bg-violet-500/10 px-3 py-1 text-violet-200">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            <strong>1. Mastermind</strong> breaks down tasks
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/10 px-3 py-1 text-cyan-200">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            <strong>2. Workhorse</strong> executes every line
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/35 bg-orange-500/10 px-3 py-1 text-orange-200">
            <span className="h-2 w-2 rounded-full bg-orange-400" />
            <strong>3. Devil&apos;s Advocate</strong> catches mistakes
          </span>
        </div>
      </div>

      {/* Main Form Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="glass-card animate-fade-up rounded-2xl p-5 sm:p-8"
        style={{ animationDelay: '80ms' }}
      >
        <div className="mb-6 flex flex-col gap-3 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-white sm:text-xl">
              Event Blueprint
            </h2>
            <p className="text-xs text-slate-400">
              Today is 9 Dec 2026 &middot; All currency in INR (₹)
            </p>
          </div>
          <button
            type="button"
            onClick={onTryExample}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 hover:border-cyan-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Zap className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
            Try example (Bengaluru Hackathon)
          </button>
        </div>

        {/* Event Type Selector */}
        <fieldset className="mb-6">
          <legend className="mb-2.5 block text-sm font-medium text-slate-200">
            Event Type <span className="text-rose-400">*</span>
          </legend>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {EVENT_TYPES.map((type) => {
              const Icon = ICON_MAP[type.icon] || Sparkles;
              const active = form.eventType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => {
                    updateField('eventType', type.id);
                    markTouched('eventType');
                  }}
                  aria-pressed={active}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                    active
                      ? 'border-violet-400/70 bg-violet-500/15 shadow-md shadow-violet-950/40'
                      : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="mb-1.5 flex w-full items-center justify-between">
                    <Icon
                      className={`h-4 w-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    {active && <span className="h-2 w-2 rounded-full bg-cyan-400" />}
                  </div>
                  <span className="text-xs font-semibold text-white sm:text-sm">{type.label}</span>
                  <span className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">{type.hint}</span>
                </button>
              );
            })}
          </div>

          {form.eventType === 'Custom' && (
            <div className="mt-3">
              <label htmlFor="customEventType" className="mb-1 block text-xs font-medium text-slate-300">
                Custom Event Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="customEventType"
                type="text"
                value={form.customEventType}
                onChange={(e) => updateField('customEventType', e.target.value)}
                onBlur={() => markTouched('customEventType')}
                placeholder="e.g., Robotics Demo Day, Housewarming, Charity Gala"
                className="w-full rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
              {getError('customEventType') && (
                <p className="mt-1 text-xs text-rose-400" role="alert">
                  {getError('customEventType')}
                </p>
              )}
            </div>
          )}
        </fieldset>

        {/* Core Numeric + Date Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {/* Date */}
          <div>
            <label htmlFor="eventDate" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-200">
              <Calendar className="h-4 w-4 text-violet-400" aria-hidden="true" />
              Event Date <span className="text-rose-400">*</span>
            </label>
            <input
              id="eventDate"
              type="date"
              min={MIN_FUTURE_DATE_ISO}
              value={form.date}
              onChange={(e) => updateField('date', e.target.value)}
              onBlur={() => markTouched('date')}
              className={`w-full rounded-xl border bg-slate-900/80 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:ring-2 ${
                getError('date')
                  ? 'border-rose-500/70 focus:ring-rose-500/30'
                  : 'border-slate-700/80 focus:border-violet-400 focus:ring-violet-500/30'
              }`}
            />
            {getError('date') ? (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {getError('date')}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-400">
                {leadDays > 0 ? `${leadDays} days from today (9 Dec 2026)` : 'Must be a future date'}
              </p>
            )}
          </div>

          {/* Budget INR */}
          <div>
            <label htmlFor="budgetINR" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-200">
              <IndianRupee className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Total Budget (₹) <span className="text-rose-400">*</span>
            </label>
            <input
              id="budgetINR"
              type="number"
              min={5000}
              step={1000}
              value={form.budgetINR}
              onChange={(e) => updateField('budgetINR', e.target.value)}
              onBlur={() => markTouched('budgetINR')}
              placeholder="e.g., 300000"
              className={`w-full rounded-xl border bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 ${
                getError('budgetINR')
                  ? 'border-rose-500/70 focus:ring-rose-500/30'
                  : 'border-slate-700/80 focus:border-violet-400 focus:ring-violet-500/30'
              }`}
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BUDGET_PRESETS_INR.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => {
                    updateField('budgetINR', preset.value);
                    markTouched('budgetINR');
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    Number(form.budgetINR) === preset.value
                      ? 'bg-violet-500/30 text-violet-200 border border-violet-400/50'
                      : 'bg-slate-800/80 text-slate-400 border border-slate-700/60 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            {getError('budgetINR') && (
              <p className="mt-1 text-xs text-rose-400" role="alert">
                {getError('budgetINR')}
              </p>
            )}
          </div>

          {/* Guest Count */}
          <div>
            <label htmlFor="guests" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-200">
              <Users className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Guests <span className="text-rose-400">*</span>
            </label>
            <input
              id="guests"
              type="number"
              min={5}
              max={50000}
              step={1}
              value={form.guests}
              onChange={(e) => updateField('guests', e.target.value)}
              onBlur={() => markTouched('guests')}
              placeholder="e.g., 120"
              className={`w-full rounded-xl border bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 ${
                getError('guests')
                  ? 'border-rose-500/70 focus:ring-rose-500/30'
                  : 'border-slate-700/80 focus:border-violet-400 focus:ring-violet-500/30'
              }`}
            />
            {getError('guests') ? (
              <p className="mt-1.5 text-xs text-rose-400" role="alert">
                {getError('guests')}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-400">
                Formatted total: <span className="text-slate-200 font-medium">{formatINR(form.budgetINR)}</span>
              </p>
            )}
          </div>
        </div>

        {/* Live Budget-Per-Guest Hint Banner */}
        <div
          className={`mt-5 flex flex-col gap-2 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between ${
            perGuestStatus?.tone === 'warn'
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              : 'border-cyan-500/25 bg-slate-900/70 text-slate-200'
          }`}
          aria-live="polite"
        >
          <div className="flex items-center gap-2">
            {perGuestStatus?.tone === 'warn' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
            )}
            <span>
              Live Budget per Guest:{' '}
              <strong className="font-display text-sm text-white">
                {perGuestINR > 0 ? formatINR(perGuestINR) : '—'}
              </strong>{' '}
              <span className="text-slate-400">/ guest</span>
            </span>
          </div>
          {perGuestStatus && <span className="text-[11px] opacity-90">{perGuestStatus.text}</span>}
        </div>

        {/* Optional Context Fields */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-5 sm:grid-cols-2">
          <div>
            <label htmlFor="city" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              City / Venue Vibe <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="city"
              type="text"
              value={form.city}
              onChange={(e) => updateField('city', e.target.value)}
              placeholder="e.g., Bengaluru, Mumbai, Jaipur"
              className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>

          <div>
            <label htmlFor="theme" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Palette className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Theme <span className="text-slate-500">(optional)</span>
            </label>
            <input
              id="theme"
              type="text"
              value={form.theme}
              onChange={(e) => updateField('theme', e.target.value)}
              placeholder="e.g., Royal Marigold, Neon Cyber, Minimalist Tech"
              className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="mustHaves" className="mb-1.5 block text-xs font-medium text-slate-300">
              Must-Haves or Constraints <span className="text-slate-500">(optional)</span>
            </label>
            <textarea
              id="mustHaves"
              rows={2}
              value={form.mustHaves}
              onChange={(e) => updateField('mustHaves', e.target.value)}
              placeholder="e.g., Pure veg catering, wheelchair access, live acoustic band, livestream setup"
              className="w-full rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            />
          </div>
        </div>

        {/* Submit CTA */}
        <div className="mt-6 flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            Up to 2 automatic revision rounds if Devil&apos;s Advocate spots critical flaws.
          </p>
          <button
            type="submit"
            className="btn-gradient inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Launch Tri-Agent War Room
          </button>
        </div>
      </form>
    </section>
  );
}
