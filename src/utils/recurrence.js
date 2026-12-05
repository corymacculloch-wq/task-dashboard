/**
 * recurrence.js
 *
 * Recurring tasks, Todoist-style. A task repeats when it has a repeat rule:
 *   inline:      - [ ] Pay health premium [due:: 2027-01-01] [repeat:: every month]
 *   task file:   repeat: "every year"
 *
 * Completing a recurring task does not check it off: its due date moves to the next
 * occurrence and it stays open (Git history and the task file's completion log keep the record).
 *
 * Rules (case-insensitive):
 *   every day | every week | every month | every year
 *   every 2 days | every 3 weeks | every 6 months | every 2 years
 *   daily | weekly | biweekly | monthly | quarterly | yearly | annually
 *   every monday ... every sunday
 *   every! <rule>   -> count from the day it was completed instead of from the due date
 *
 * Dates are YYYY-MM-DD strings handled as calendar dates (no time zones).
 */

import { toLocalDateStr } from './dates';

const UNITS = { day: 'day', days: 'day', week: 'week', weeks: 'week', month: 'month', months: 'month', year: 'year', years: 'year' };
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const ALIASES = {
  daily: '1 day',
  weekly: '1 week',
  biweekly: '2 weeks',
  fortnightly: '2 weeks',
  monthly: '1 month',
  quarterly: '3 months',
  yearly: '1 year',
  annually: '1 year'
};

/** Suggestions for repeat inputs. */
export const REPEAT_PRESETS = [
  'every day',
  'every week',
  'every 2 weeks',
  'every month',
  'every 3 months',
  'every 6 months',
  'every year',
  'every! month',
  'every! 3 months'
];

/**
 * Parses a repeat rule. Returns { interval, unit, weekday, fromCompletion } or null if not understood.
 */
export function parseRepeat(text) {
  if (!text || typeof text !== 'string') return null;
  let s = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return null;

  let fromCompletion = false;
  if (s.startsWith('every!')) {
    fromCompletion = true;
    s = s.replace(/^every!\s*/, 'every ');
  }

  if (ALIASES[s]) s = `every ${ALIASES[s]}`;
  const aliasAfterEvery = s.match(/^every (daily|weekly|biweekly|fortnightly|monthly|quarterly|yearly|annually)$/);
  if (aliasAfterEvery) s = `every ${ALIASES[aliasAfterEvery[1]]}`;

  const weekday = s.match(/^every (sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
  if (weekday) {
    return { interval: 1, unit: 'week', weekday: WEEKDAYS.indexOf(weekday[1]), fromCompletion };
  }

  const m = s.match(/^every (?:(\d+) )?(days?|weeks?|months?|years?)$/);
  if (!m) return null;
  const interval = m[1] ? parseInt(m[1], 10) : 1;
  if (!interval || interval < 1 || interval > 999) return null;
  return { interval, unit: UNITS[m[2]], weekday: null, fromCompletion };
}

/** True if the text is a repeat rule the dashboard understands. */
export function isValidRepeat(text) {
  return parseRepeat(text) !== null;
}

/** A short label for a rule, e.g. "Every year", "Every 2 weeks", "Every Monday", "Every month after done". */
export function describeRepeat(text) {
  const rule = parseRepeat(text);
  if (!rule) return text ? `Repeats: ${text}` : '';
  let label;
  if (rule.weekday !== null) {
    const day = WEEKDAYS[rule.weekday];
    label = `Every ${day[0].toUpperCase()}${day.slice(1)}`;
  } else if (rule.interval === 1) {
    label = `Every ${rule.unit}`;
  } else {
    label = `Every ${rule.interval} ${rule.unit}s`;
  }
  return rule.fromCompletion ? `${label} after done` : label;
}

// ---- calendar date helpers (UTC-based so no time zone shifts) ----

function parseYmd(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

function formatYmd(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(d, n) {
  const out = new Date(d.getTime());
  out.setUTCDate(out.getUTCDate() + n);
  return out;
}

/** Adds months, clamping to the last day of the month (Jan 31 + 1 month = Feb 28/29). */
function addMonths(d, n, anchorDay) {
  const day = anchorDay || d.getUTCDate();
  const y = d.getUTCFullYear();
  const mo = d.getUTCMonth() + n;
  const lastDay = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(day, lastDay)));
}

function step(d, rule, anchorDay) {
  switch (rule.unit) {
    case 'day':
      return addDays(d, rule.interval);
    case 'week':
      return addDays(d, 7 * rule.interval);
    case 'month':
      return addMonths(d, rule.interval, anchorDay);
    case 'year':
      return addMonths(d, 12 * rule.interval, anchorDay);
    default:
      return addDays(d, 1);
  }
}

/**
 * Returns the next due date (YYYY-MM-DD) after completing a recurring task, or null if the rule is invalid.
 *   due:         the task's current due date (may be empty)
 *   completedOn: the completion date, default today (local time)
 *
 * Fixed schedules ("every month") count from the due date and skip ahead past the completion
 * date, so a late completion does not leave a pile of overdue repeats. "every!" counts from the
 * completion date.
 */
export function nextDueDate(repeatText, due, completedOn = toLocalDateStr()) {
  const rule = parseRepeat(repeatText);
  if (!rule) return null;
  const done = parseYmd(completedOn);
  if (!done) return null;
  const dueDate = parseYmd(due);

  if (rule.weekday !== null) {
    const start = rule.fromCompletion || !dueDate ? done : dueDate;
    let next = addDays(start, 1);
    while (next.getUTCDay() !== rule.weekday) next = addDays(next, 1);
    while (next <= done) next = addDays(next, 7 * rule.interval);
    return formatYmd(next);
  }

  if (rule.fromCompletion || !dueDate) {
    return formatYmd(step(done, rule));
  }

  // Keep the original day of month (e.g. the 31st) when stepping through shorter months
  const anchorDay = dueDate.getUTCDate();
  let next = step(dueDate, rule, anchorDay);
  let guard = 0;
  while (next <= done && guard++ < 10000) {
    next = step(next, rule, anchorDay);
  }
  return formatYmd(next);
}

/**
 * For a recurring task being completed, returns the updates that move it to its next
 * occurrence: status back to todo, due date advanced and, for task files, a line in the
 * note's "## Completion log". Returns null if the task does not repeat.
 */
export const buildRecurringCompletion = (task, today = toLocalDateStr()) => {
  if (!task.repeat || !parseRepeat(task.repeat)) return null;
  const nextDue = nextDueDate(task.repeat, task.due, today);
  if (!nextDue) return null;

  const updates = { status: 'todo', due: nextDue };
  if (!task.isInline) {
    const entry = `- ${today}: completed${task.due ? ` (was due ${task.due})` : ''}; next due ${nextDue}`;
    updates.content = appendCompletionLog(task.content ?? task.body ?? '', entry);
  }
  return updates;
};

/** Adds an entry to the "## Completion log" section of a task note, creating the section if needed. */
export const appendCompletionLog = (body, entry) => {
  const text = (body || '').trimEnd();
  const heading = '## Completion log';
  const start = text.indexOf(heading);
  if (start === -1) return `${text}\n\n${heading}\n\n${entry}\n`;
  const nextSection = text.indexOf('\n## ', start + heading.length);
  if (nextSection === -1) return `${text}\n${entry}\n`;
  const before = text.slice(0, nextSection).trimEnd();
  return `${before}\n${entry}\n${text.slice(nextSection)}\n`;
};
