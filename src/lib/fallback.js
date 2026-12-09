import {
  EXAMPLE_EVENT_INPUT,
  TODAY_ISO,
  daysUntil,
  formatINR,
  getResolvedEventLabel,
} from './constants.js';
import { computeRiskScore, validatePlan } from './validators.js';

const EVENT_TEMPLATES = {
  Wedding: {
    budgetSplit: [
      { category: 'Catering & Mithai', percent: 34, reason: 'Multi-course plated dinner, live chaat counters & welcome drinks' },
      { category: 'Venue & Mandap', percent: 24, reason: 'Banquet lawn/hall rental, mandap setup & bridal green room' },
      { category: 'Decor & Floral', percent: 15, reason: 'Marigold & floral stage, fairy-light canopy & entrance arch' },
      { category: 'Photography & Video', percent: 10, reason: 'Candid photography, cinematic reel & drone coverage' },
      { category: 'DJ, Sangeet & Sound', percent: 9, reason: 'PA audio system, dhol welcome & sangeet lighting' },
      { category: 'Contingency Reserve', percent: 8, reason: 'Buffer for extra guest plates, generator fuel & weather tenting' },
    ],
    schedule: [
      { start: '10:00', end: '11:30', activity: 'Vendor load-in, mandap floral check & AV soundcheck', owner: 'Operations Lead' },
      { start: '11:30', end: '12:30', activity: 'Baraat arrival, dhol welcome & hydration station', owner: 'Hospitality Lead' },
      { start: '12:30', end: '14:30', activity: 'Wedding ceremony, pheras & family portraits', owner: 'Ceremony Coordinator' },
      { start: '14:30', end: '16:30', activity: 'Grand lunch service & live chaat counters', owner: 'Catering Lead' },
      { start: '17:00', end: '19:30', activity: 'Evening reception, couple entry & sangeet performances', owner: 'Stage & DJ Lead' },
      { start: '19:30', end: '21:30', activity: 'Dinner service, photo booth & guest send-off favours', owner: 'Hospitality Lead' },
    ],
    checklist: [
      { task: 'Lock venue contract, backup power & rain cover clause', category: 'Venue', ratio: 0.9, priority: 'high', owner: 'Operations Lead' },
      { task: 'Finalize veg/non-veg menu & tasting with head caterer', category: 'Catering', ratio: 0.72, priority: 'high', owner: 'Catering Lead' },
      { task: 'Book photographer, videographer & confirm shot list', category: 'Media', ratio: 0.65, priority: 'high', owner: 'Creative Lead' },
      { task: 'Approve mandap floral palette & stage lighting layout', category: 'Decor', ratio: 0.5, priority: 'medium', owner: 'Decor Lead' },
      { task: 'Send digital invites & collect RSVP headcount + dietary notes', category: 'Guests', ratio: 0.4, priority: 'high', owner: 'Hospitality Lead' },
      { task: 'Confirm DJ playlist, priest timings & baraat route permit', category: 'Operations', ratio: 0.2, priority: 'medium', owner: 'Ceremony Coordinator' },
      { task: 'Print seating chart, welcome kits & vendor payout envelopes', category: 'Logistics', ratio: 0.08, priority: 'high', owner: 'Finance Lead' },
      { task: 'On-site vendor briefing & walk-through 3 hours before baraat', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Operations Lead' },
    ],
  },
  Birthday: {
    budgetSplit: [
      { category: 'Catering & Custom Cake', percent: 36, reason: 'Buffet dinner, mocktail bar & custom themed celebration cake' },
      { category: 'Venue & Seating', percent: 22, reason: 'Private party hall / terrace lounge reservation' },
      { category: 'Decor & Photo Backdrop', percent: 16, reason: 'Balloon arch, neon sign, table centerpieces & welcome board' },
      { category: 'Entertainment & Music', percent: 12, reason: 'DJ / acoustic duo, emcee games & sound setup' },
      { category: 'Return Gifts & Invites', percent: 7, reason: 'Curated guest hampers & digital invitation cards' },
      { category: 'Contingency Reserve', percent: 7, reason: 'Last-minute guest add-ons & overtime charges' },
    ],
    schedule: [
      { start: '16:30', end: '17:30', activity: 'Decor install, cake delivery & playlist test', owner: 'Decor Lead' },
      { start: '18:00', end: '18:45', activity: 'Guest arrival, welcome mocktails & Polaroid wall', owner: 'Host Team' },
      { start: '18:45', end: '19:45', activity: 'Interactive party games, trivia & tribute video', owner: 'Emcee' },
      { start: '19:45', end: '20:15', activity: 'Cake cutting ceremony & group photographs', owner: 'Host Team' },
      { start: '20:15', end: '21:45', activity: 'Dinner buffet, dance floor & return gift distribution', owner: 'Catering Lead' },
    ],
    checklist: [
      { task: 'Reserve party venue & confirm curfew / sound limits', category: 'Venue', ratio: 0.85, priority: 'high', owner: 'Host Team' },
      { task: 'Order custom celebration cake & finalize buffet menu', category: 'Catering', ratio: 0.65, priority: 'high', owner: 'Catering Lead' },
      { task: 'Send WhatsApp/digital invites & track final RSVP count', category: 'Guests', ratio: 0.5, priority: 'high', owner: 'Host Team' },
      { task: 'Confirm balloon/floral decor & photo backdrop', category: 'Decor', ratio: 0.35, priority: 'medium', owner: 'Decor Lead' },
      { task: 'Compile throwback photo reel & curate party playlist', category: 'Entertainment', ratio: 0.18, priority: 'medium', owner: 'Emcee' },
      { task: 'Assemble return gift bags & pack candles/cake knife', category: 'Logistics', ratio: 0.05, priority: 'high', owner: 'Host Team' },
      { task: 'Receive cake & test Bluetooth/PA mic before guests arrive', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Operations Lead' },
    ],
  },
  'Corporate Conference': {
    budgetSplit: [
      { category: 'Venue & Conference Hall', percent: 28, reason: 'Main auditorium, breakout rooms & registration foyer' },
      { category: 'Catering & Coffee Breaks', percent: 26, reason: 'Working lunch, two tea/coffee networking breaks & speaker lounge' },
      { category: 'AV, Stage & Livestream', percent: 20, reason: 'LED wall, lapel mics, clickers, recording & backup internet' },
      { category: 'Badges, Print & Swag', percent: 11, reason: 'Lanyards, agenda cards, standees & delegate kits' },
      { category: 'Speaker & Guest Ops', percent: 8, reason: 'Speaker hospitality, local transfers & mementos' },
      { category: 'Contingency Reserve', percent: 7, reason: 'Backup AV gear, extra lunch plates & power redundancy' },
    ],
    schedule: [
      { start: '08:00', end: '09:00', activity: 'Registration desk open, badge pickup & welcome tea', owner: 'Registration Lead' },
      { start: '09:00', end: '09:30', activity: 'Opening remarks & keynote address', owner: 'Program Director' },
      { start: '09:30', end: '11:00', activity: 'Panel 1: Industry trends & live Q&A', owner: 'Stage Manager' },
      { start: '11:00', end: '11:30', activity: 'Networking coffee break & expo booth walkthrough', owner: 'Hospitality Lead' },
      { start: '11:30', end: '13:00', activity: 'Parallel breakout tracks & product demos', owner: 'Track Leads' },
      { start: '13:00', end: '14:15', activity: 'Networking lunch buffet', owner: 'Catering Lead' },
      { start: '14:15', end: '16:15', activity: 'Fireside chat, workshops & closing awards', owner: 'Program Director' },
    ],
    checklist: [
      { task: 'Lock auditorium, breakout rooms & dedicated fiber internet SLA', category: 'Venue', ratio: 0.9, priority: 'high', owner: 'Operations Lead' },
      { task: 'Confirm keynote speakers, panel moderators & slide deadlines', category: 'Program', ratio: 0.75, priority: 'high', owner: 'Program Director' },
      { task: 'Book AV vendor with dual lapel mics, confidence monitor & backup deck', category: 'AV & Tech', ratio: 0.6, priority: 'high', owner: 'AV Lead' },
      { task: 'Finalize corporate lunch & allergen-tagged coffee break menu', category: 'Catering', ratio: 0.45, priority: 'medium', owner: 'Catering Lead' },
      { task: 'Print QR badges, stage standees & delegate welcome kits', category: 'Print & Swag', ratio: 0.2, priority: 'medium', owner: 'Registration Lead' },
      { task: 'Run full slide deck & mic tech rehearsal with speakers', category: 'AV & Tech', ratio: 0.05, priority: 'high', owner: 'Stage Manager' },
      { task: 'Open check-in tablets & verify Wi-Fi SSID signage at 07:30', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Registration Lead' },
    ],
  },
  Hackathon: {
    budgetSplit: [
      { category: 'Catering & Midnight Fuel', percent: 30, reason: 'Lunch, dinner, midnight chai/coffee, energy snacks & breakfast' },
      { category: 'Venue, Power & High-Speed Wi-Fi', percent: 22, reason: '24h hacking hall, power strips per table & redundant Wi-Fi APs' },
      { category: 'Prizes & Judge Grants', percent: 24, reason: 'Track winner cash/cloud credits, best UI & hardware awards' },
      { category: 'Swag, Badges & Signage', percent: 10, reason: 'Participant tees/stickers, lanyards, table numbers & standees' },
      { category: 'AV, Stage & Mentor Ops', percent: 7, reason: 'Opening/pitch projector, mics & mentor hospitality' },
      { category: 'Contingency Reserve', percent: 7, reason: 'Backup 4G/5G hotspot routers, extension cords & extra meals' },
    ],
    schedule: [
      { start: 'Day 1 08:30', end: 'Day 1 09:45', activity: 'Check-in, Wi-Fi onboarding, team formation & breakfast', owner: 'Registration Lead' },
      { start: 'Day 1 09:45', end: 'Day 1 10:30', activity: 'Opening ceremony, problem tracks & judging rubric reveal', owner: 'Lead Organizer' },
      { start: 'Day 1 10:30', end: 'Day 1 13:30', activity: 'Hacking Sprint 1 + mentor office hours', owner: 'Mentor Coordinator' },
      { start: 'Day 1 13:30', end: 'Day 1 14:30', activity: 'Working lunch service & API booth demos', owner: 'Catering Lead' },
      { start: 'Day 1 14:30', end: 'Day 1 20:30', activity: 'Hacking Sprint 2 + midpoint architecture check-ins', owner: 'Tech Ops' },
      { start: 'Day 1 20:30', end: 'Day 1 21:30', activity: 'Dinner service', owner: 'Catering Lead' },
      { start: 'Day 1 23:30', end: 'Day 2 00:30', activity: 'Midnight chai/snacks & mini-game energy break', owner: 'Community Lead' },
      { start: 'Day 2 08:00', end: 'Day 2 09:30', activity: 'Breakfast & code freeze / Devpost submission check', owner: 'Tech Ops' },
      { start: 'Day 2 09:30', end: 'Day 2 12:00', activity: 'Top team live pitches, judging & prize distribution', owner: 'Lead Organizer' },
    ],
    checklist: [
      { task: 'Secure 24-hour venue access, overnight security & redundant fiber Wi-Fi', category: 'Venue & Infra', ratio: 0.9, priority: 'high', owner: 'Tech Ops' },
      { task: 'Confirm problem statements, judging rubric & 6+ industry mentors', category: 'Program', ratio: 0.75, priority: 'high', owner: 'Lead Organizer' },
      { task: 'Lock 4-meal catering + midnight chai/snack vendor SLA', category: 'Catering', ratio: 0.6, priority: 'high', owner: 'Catering Lead' },
      { task: 'Procure power strips (1 per 4 hackers) & test 4G/5G failover routers', category: 'Tech Infra', ratio: 0.4, priority: 'high', owner: 'Tech Ops' },
      { task: 'Order participant badges, stickers & sponsor stage banners', category: 'Swag & Print', ratio: 0.25, priority: 'medium', owner: 'Community Lead' },
      { task: 'Publish submission rules, Discord/Slack channels & table map', category: 'Comms', ratio: 0.1, priority: 'medium', owner: 'Registration Lead' },
      { task: 'Load-test Wi-Fi & HDMI adapters on main pitch stage', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Tech Ops' },
    ],
  },
  'College Fest': {
    budgetSplit: [
      { category: 'Stage, Sound & Pro-Night Lighting', percent: 28, reason: 'Mainstage truss, line-array PA, LED backdrop & generator' },
      { category: 'Catering & Artist Hospitality', percent: 24, reason: 'Volunteer meal boxes, judge hospitality & food-stall subsidies' },
      { category: 'Prizes & Competition Grants', percent: 18, reason: 'Cultural, coding & battle-of-bands winner awards' },
      { category: 'Decor, Stalls & Campus Signage', percent: 13, reason: 'Photo zones, sponsor canopies & directional wayfinding' },
      { category: 'Security, Wristbands & First Aid', percent: 9, reason: 'Entry barricades, QR wristbands & campus medical desk' },
      { category: 'Contingency Reserve', percent: 8, reason: 'Diesel generator backup, rain tarps & extra security' },
    ],
    schedule: [
      { start: '08:30', end: '09:30', activity: 'Campus gate setup, wristband check-in & stall opening', owner: 'Security & Ops' },
      { start: '09:30', end: '10:30', activity: 'Inauguration & opening flashmob on main quad', owner: 'Cultural Lead' },
      { start: '10:30', end: '13:30', activity: 'Flagship competitions (tech, debate, dance prelims)', owner: 'Event Heads' },
      { start: '13:30', end: '14:30', activity: 'Lunch break & food court rush management', owner: 'Hospitality Lead' },
      { start: '14:30', end: '17:30', activity: 'Finals showcase & sponsor engagement games', owner: 'Cultural Lead' },
      { start: '18:00', end: '21:00', activity: 'Pro-Night live concert, DJ set & prize ceremony', owner: 'Stage Lead' },
    ],
    checklist: [
      { task: 'Obtain campus admin permissions, sound curfew & crowd safety sign-off', category: 'Permits', ratio: 0.9, priority: 'high', owner: 'General Secretary' },
      { task: 'Book mainstage sound, lighting rig & backup DG set', category: 'Production', ratio: 0.75, priority: 'high', owner: 'Stage Lead' },
      { task: 'Finalize volunteer meal boxes & judge/artist hospitality vendor', category: 'Catering', ratio: 0.55, priority: 'high', owner: 'Hospitality Lead' },
      { task: 'Print entry wristbands, stage passes & sponsor stall banners', category: 'Logistics', ratio: 0.35, priority: 'medium', owner: 'Marketing Lead' },
      { task: 'Brief volunteer marshals on gate queues & emergency exits', category: 'Safety', ratio: 0.12, priority: 'high', owner: 'Security & Ops' },
      { task: 'Verify medical first-aid tent & water stations before gates open', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Security & Ops' },
    ],
  },
  'Product Launch': {
    budgetSplit: [
      { category: 'Catering & Cocktail Reception', percent: 26, reason: 'Artisanal canapés, mocktails/beverages & press hospitality' },
      { category: 'Venue & Demo Zones', percent: 25, reason: 'Modern gallery/hotel ballroom with hands-on product pods' },
      { category: 'AV, Stage & Reveal Production', percent: 24, reason: '4K LED backdrop, dramatic reveal lighting & livestream' },
      { category: 'Media Kits, Press & Swag', percent: 17, reason: 'Press kits, creator gift boxes & branded display plinths' },
      { category: 'Contingency Reserve', percent: 8, reason: 'Backup demo units, spare cables & VIP buffer' },
    ],
    schedule: [
      { start: '16:30', end: '17:30', activity: 'Demo pod QA, lighting cue rehearsal & press check-in setup', owner: 'Production Lead' },
      { start: '18:00', end: '18:45', activity: 'Media & VIP guest arrival, welcome refreshments', owner: 'PR Lead' },
      { start: '18:45', end: '19:30', activity: 'Founder keynote, live product reveal & Q&A', owner: 'Stage Director' },
      { start: '19:30', end: '20:45', activity: 'Hands-on demo pods, creator interviews & canapés', owner: 'Product Team' },
      { start: '20:45', end: '21:30', activity: 'Networking reception & press kit handover', owner: 'PR Lead' },
    ],
    checklist: [
      { task: 'Book launch venue with rigging/AV capacity & dedicated fiber line', category: 'Venue', ratio: 0.9, priority: 'high', owner: 'Production Lead' },
      { task: 'Prepare 2x redundant live demo units + pre-recorded fallback video', category: 'Product', ratio: 0.65, priority: 'high', owner: 'Product Team' },
      { task: 'Send embargoed media invites & confirm creator attendance', category: 'PR', ratio: 0.55, priority: 'high', owner: 'PR Lead' },
      { task: 'Finalize pass-around catering menu & VIP dietary requirements', category: 'Catering', ratio: 0.4, priority: 'medium', owner: 'Hospitality Lead' },
      { task: 'Run full keynote + lighting cue dress rehearsal', category: 'Production', ratio: 0.08, priority: 'high', owner: 'Stage Director' },
      { task: 'Charge all demo hardware & verify QR press-kit links on site', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Product Team' },
    ],
  },
  'Baby Shower': {
    budgetSplit: [
      { category: 'Catering & High Tea / Lunch', percent: 35, reason: 'Comfort buffet, live dessert counter & non-alcoholic mocktails' },
      { category: 'Venue & Lounge Seating', percent: 24, reason: 'Garden pavilion / cozy banquet with comfortable seating for elders' },
      { category: 'Decor, Floral & Keepsakes', percent: 20, reason: 'Pastel arch, welcome easel, photo corner & wish-tree' },
      { category: 'Photography & Games Host', percent: 13, reason: 'Portrait photographer & curated baby shower games props' },
      { category: 'Contingency Reserve', percent: 8, reason: 'Extra guest favours & comfort/shade arrangements' },
    ],
    schedule: [
      { start: '10:30', end: '11:30', activity: 'Pastel decor setup, seating comfort check & cake staging', owner: 'Decor Lead' },
      { start: '11:30', end: '12:15', activity: 'Guest welcome, Polaroid wish-tree & welcome drinks', owner: 'Host Family' },
      { start: '12:15', end: '13:15', activity: 'Blessings ceremony, family portraits & fun trivia games', owner: 'Games Host' },
      { start: '13:15', end: '14:30', activity: 'Celebration lunch & cake cutting', owner: 'Catering Lead' },
      { start: '14:30', end: '15:15', activity: 'Return favour hampers & farewells', owner: 'Host Family' },
    ],
    checklist: [
      { task: 'Reserve accessible, shaded/air-conditioned venue with cushioned seating', category: 'Venue', ratio: 0.85, priority: 'high', owner: 'Host Family' },
      { task: 'Confirm satvik/custom lunch menu & themed cake', category: 'Catering', ratio: 0.65, priority: 'high', owner: 'Catering Lead' },
      { task: 'Send digital invites & track headcount', category: 'Guests', ratio: 0.5, priority: 'high', owner: 'Host Family' },
      { task: 'Book portrait photographer & prepare game cards/prizes', category: 'Activities', ratio: 0.3, priority: 'medium', owner: 'Games Host' },
      { task: 'Pack return favour boxes & wish-tree Polaroid film', category: 'Logistics', ratio: 0.08, priority: 'medium', owner: 'Decor Lead' },
      { task: 'Confirm bouquet, cake arrival & AC/music levels 1 hour early', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Host Family' },
    ],
  },
  Custom: {
    budgetSplit: [
      { category: 'Catering & Refreshments', percent: 32, reason: 'Main meal service, welcome beverages & dietary-safe options' },
      { category: 'Venue & Logistics', percent: 26, reason: 'Space rental, seating layout, power & housekeeping' },
      { category: 'Program, AV & Production', percent: 18, reason: 'Sound system, lighting, stage/focal setup & host support' },
      { category: 'Decor, Print & Guest Experience', percent: 16, reason: 'Themed styling, signage & guest welcome materials' },
      { category: 'Contingency Reserve', percent: 8, reason: 'Unplanned vendor overages, extra plates & emergency buffer' },
    ],
    schedule: [
      { start: '09:00', end: '10:00', activity: 'Venue readiness check, vendor load-in & AV test', owner: 'Operations Lead' },
      { start: '10:00', end: '10:45', activity: 'Guest check-in & welcome refreshments', owner: 'Hospitality Lead' },
      { start: '10:45', end: '12:30', activity: 'Core event program & featured sessions', owner: 'Program Lead' },
      { start: '12:30', end: '13:45', activity: 'Lunch / dining service & networking', owner: 'Catering Lead' },
      { start: '13:45', end: '15:30', activity: 'Interactive showcase, wrap-up & guest departure', owner: 'Operations Lead' },
    ],
    checklist: [
      { task: 'Confirm venue booking, capacity & backup power', category: 'Venue', ratio: 0.9, priority: 'high', owner: 'Operations Lead' },
      { task: 'Finalize catering headcount & dietary breakdown', category: 'Catering', ratio: 0.65, priority: 'high', owner: 'Catering Lead' },
      { task: 'Lock AV, lighting & theme decor vendors', category: 'Production', ratio: 0.45, priority: 'medium', owner: 'Program Lead' },
      { task: 'Send invitations, venue pin & schedule to guests', category: 'Guests', ratio: 0.3, priority: 'high', owner: 'Hospitality Lead' },
      { task: 'Run final vendor confirmation call & payout checklist', category: 'Logistics', ratio: 0.08, priority: 'high', owner: 'Operations Lead' },
      { task: 'On-site soundcheck & signage check before doors open', category: 'Day-Of', ratio: 0, priority: 'high', owner: 'Operations Lead' },
    ],
  },
};

/**
 * Reconciles budget percentages to 100 and INR amounts to exact totalBudget.
 */
export function reconcileBudgetAmounts(split, totalBudget) {
  const cleanBudget = Math.max(5000, Math.round(Number(totalBudget) || 0));
  const rawPercents = split.map((item) => Math.max(1, Math.round(Number(item.percent) || 0)));
  const pctDiff = 100 - rawPercents.reduce((a, b) => a + b, 0);
  if (pctDiff !== 0 && rawPercents.length > 0) {
    rawPercents[0] += pctDiff;
  }

  const rows = split.map((item, idx) => {
    const percent = rawPercents[idx];
    const amountINR = Math.round((cleanBudget * percent) / 100);
    return {
      category: item.category,
      percent,
      amountINR,
      reason: item.reason,
    };
  });

  const currentSum = rows.reduce((a, b) => a + b.amountINR, 0);
  const rupeeDiff = cleanBudget - currentSum;
  if (rupeeDiff !== 0 && rows.length > 0) {
    rows[0].amountINR += rupeeDiff;
  }
  return rows;
}

export function buildFallbackMastermind(eventInput) {
  const label = getResolvedEventLabel(eventInput);
  const guests = Number(eventInput?.guests) || 100;
  const leadDays = Math.max(1, daysUntil(eventInput?.date, TODAY_ISO));
  return {
    summary: `Decomposed ${label} (${guests} guests, ${formatINR(eventInput.budgetINR)}, ${leadDays} days out) into parallel schedule, budget, and T-minus workstreams.`,
    tasks: [
      { id: 'SCH-1', group: 'schedule', title: 'Build non-overlapping run-of-show timeline', owner: 'Operations Lead', priority: 'high', dependencies: [] },
      { id: 'BUD-1', group: 'budget', title: `Allocate ${formatINR(eventInput.budgetINR)} across categories with >=5% contingency`, owner: 'Finance Lead', priority: 'high', dependencies: [] },
      { id: 'CHK-1', group: 'checklist', title: `Generate T-minus prep tasks within ${leadDays}-day window`, owner: 'Program Lead', priority: 'high', dependencies: ['SCH-1', 'BUD-1'] },
      { id: 'CHK-2', group: 'checklist', title: 'Embed city, theme & must-have requirements into deliverables', owner: 'Hospitality Lead', priority: 'medium', dependencies: ['CHK-1'] },
    ],
  };
}

export function buildFallbackPlan(eventInput) {
  const template = EVENT_TEMPLATES[eventInput?.eventType] || EVENT_TEMPLATES.Custom;
  const leadDays = Math.max(1, daysUntil(eventInput?.date, TODAY_ISO));
  const city = eventInput?.city?.trim();
  const theme = eventInput?.theme?.trim();
  const mustHaves = eventInput?.mustHaves?.trim();

  const budget = reconcileBudgetAmounts(template.budgetSplit, eventInput?.budgetINR);
  const schedule = template.schedule.map((slot) => ({ ...slot }));
  const checklist = template.checklist.map((item) => ({
    task: item.task,
    category: item.category,
    daysBeforeEvent: Math.max(0, Math.min(leadDays, Math.round(leadDays * item.ratio))),
    priority: item.priority,
    owner: item.owner,
  }));

  if (mustHaves) {
    checklist.push({
      task: `Verify custom must-haves: ${mustHaves}`,
      category: 'Must-Haves',
      daysBeforeEvent: Math.max(0, Math.min(leadDays, Math.round(leadDays * 0.35))),
      priority: 'high',
      owner: 'Operations Lead',
    });
  }

  if (theme) {
    checklist.push({
      task: `Confirm "${theme}" theme styling & signage proof`,
      category: 'Decor',
      daysBeforeEvent: Math.max(0, Math.min(leadDays, Math.round(leadDays * 0.25))),
      priority: 'medium',
      owner: 'Decor Lead',
    });
  }

  if (city) {
    schedule[0] = {
      ...schedule[0],
      activity: `${schedule[0].activity} (${city} venue)`,
    };
  }

  return {
    schedule,
    budget,
    checklist,
  };
}

export function buildFallbackDevilReview(plan, eventInput) {
  const det = validatePlan(plan, eventInput);
  const aiIssues = [];

  if (!eventInput?.city?.trim()) {
    aiIssues.push({
      id: 'ai-no-city',
      source: 'devil-ai',
      severity: 'info',
      area: 'logistics',
      title: 'No city specified — local vendor travel & taxes assumed standard',
      detail: 'Adding a city lets you tighten venue deposits and monsoon/heat contingency planning.',
      fixHint: 'Confirm local municipal noise curfews and GST invoicing with shortlisted venues.',
    });
  }

  const allIssues = [...det.issues, ...aiIssues];
  const criticalIssues = allIssues.filter((i) => i.severity === 'critical');

  return {
    approved: criticalIssues.length === 0,
    verdict:
      criticalIssues.length === 0
        ? 'Plan passed all 7 deterministic checks and event-specific risk audit.'
        : `Rejected with ${criticalIssues.length} critical issue(s) requiring Workhorse revision.`,
    deterministic: det,
    issues: allIssues,
    riskScore: computeRiskScore(allIssues),
  };
}

/**
 * Instant pre-computed sample plan for "Try example" (Bengaluru Hackathon).
 * Includes a realistic 2-round log showing Devil's Advocate catching a round-1 mistake and Workhorse fixing it.
 */
export function getPrecomputedExamplePlan() {
  const input = { ...EXAMPLE_EVENT_INPUT };
  const mastermind = buildFallbackMastermind(input);
  const finalPlan = buildFallbackPlan(input);
  const devilFinal = buildFallbackDevilReview(finalPlan, input);

  const round1Issues = [
    {
      id: 'ex-r1-contingency',
      source: 'validator',
      severity: 'critical',
      area: 'budget',
      title: 'Round 1 Contingency Reserve was 3% (below 5% minimum)',
      detail: 'Initial split left only ₹13,500 for overnight power/Wi-Fi failover, risking outage during 24h sprint.',
      fixHint: 'Increase Contingency Reserve to >=5% and adjust Swag/Venue lines.',
    },
    {
      id: 'ex-r1-wifi',
      source: 'devil-ai',
      severity: 'warning',
      area: 'tech',
      title: '180 hackers require dual-ISP / 4G failover',
      detail: 'Single venue Wi-Fi often saturates at 150+ concurrent connections.',
      fixHint: 'Add 4G/5G failover routers and power strips per 4 seats.',
    },
  ];

  const resolvedIssues = round1Issues.map((issue) => ({
    ...issue,
    resolvedInRound: 2,
  }));

  return {
    input,
    mode: 'example',
    rounds: 2,
    mastermind,
    plan: finalPlan,
    devil: devilFinal,
    riskScore: devilFinal.riskScore,
    resolvedIssues,
    unresolvedIssues: devilFinal.issues,
    roundDiffs: [
      {
        round: 2,
        summary: 'Workhorse raised Contingency Reserve from 3% to 7% (₹31,500), added 4G/5G failover routers & power strips to checklist, and reconciled budget to 100% (₹4,50,000).',
      },
    ],
    agentLog: [
      {
        id: 'log-1',
        agent: 'mastermind',
        round: 1,
        timestamp: '00:01',
        text: `Analyzed Bengaluru Hackathon (180 guests, ₹4,50,000, 67 days out). Split into 4 tasks across Schedule, Budget, and T-minus Checklist.`,
      },
      {
        id: 'log-2',
        agent: 'workhorse',
        round: 1,
        timestamp: '00:03',
        text: `Drafted 9-slot 24h schedule, 6-category INR budget split, and 9-item T-minus checklist including midnight chai and mentor booths.`,
      },
      {
        id: 'log-3',
        agent: 'devil',
        round: 1,
        timestamp: '00:04',
        isRejection: true,
        text: `REJECTED Round 1: Contingency Reserve was 3% (below mandatory 5% floor) for a 24h 180-guest hackathon. Sent back to Workhorse.`,
      },
      {
        id: 'log-4',
        agent: 'workhorse',
        round: 2,
        timestamp: '00:06',
        text: `Revised budget: bumped Contingency Reserve to 7% (₹31,500), added 4G/5G failover router task, and verified 100% reconciliation.`,
      },
      {
        id: 'log-5',
        agent: 'devil',
        round: 2,
        timestamp: '00:07',
        text: `APPROVED Round 2: All 7 deterministic validators passed. Residual risk score: ${devilFinal.riskScore}/100.`,
      },
    ],
  };
}
