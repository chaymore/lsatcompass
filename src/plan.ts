// The weekly study plan. It follows fixed rules, so it is built here in code, not by the AI.
//
// - Students below 155 first learn each question type, one type per study day.
// - Then each study day is one timed section, alternating LR and RC,
//   followed by a review and the wrong answer journal.
// - In the last 2 months before the test, the last study day of each week is a full practice test.
//
// Task text becomes a calendar event title, so it stays short.

import type { Profile, StudyWeek } from './types.ts';

export const FOUNDATION_BELOW = 155;
export const FULL_TEST_WEEKS = 8; // about 2 months

export const QUESTION_TYPES = [
  'LR main point and role questions',
  'LR necessary assumption questions',
  'LR sufficient assumption questions',
  'LR strengthen questions',
  'LR weaken questions',
  'LR flaw questions',
  'LR must be true questions',
  'LR most strongly supported questions',
  'LR method of reasoning questions',
  'LR parallel reasoning questions',
  'LR principle questions',
  'LR resolve the paradox questions',
  'LR point at issue questions',
  'RC main point and purpose questions',
  'RC detail questions',
  'RC inference questions',
  "RC author's attitude questions",
  'RC structure and function questions',
  'RC comparative passages',
];

// The plan runs until the test: about 4 weeks for each month.
export function planWeeks(profile: Pick<Profile, 'timeline'>): number {
  return Math.max(4, profile.timeline * 4);
}

export function buildWeeks(profile: Pick<Profile, 'scaledScore' | 'timeline' | 'days'>): StudyWeek[] {
  const total = planWeeks(profile);
  const days = profile.days;
  const lastDay = days[days.length - 1];
  const types = profile.scaledScore < FOUNDATION_BELOW ? [...QUESTION_TYPES] : [];
  let sections = 0;
  const weeks: StudyWeek[] = [];
  for (let w = 1; w <= total; w++) {
    const fullTestWeek = w > total - FULL_TEST_WEEKS;
    let learning = false;
    const tasks = days.map((day) => {
      if (fullTestWeek && day === lastDay) return { day, task: 'Full timed practice test, then review and journal' };
      const type = types.shift();
      if (type) { learning = true; return { day, task: `Learn and drill ${type}` }; }
      const section = sections++ % 2 === 0 ? 'LR' : 'RC';
      return { day, task: `Timed ${section} section, then review and journal` };
    });
    const title = learning ? 'Learn the question types' : fullTestWeek ? 'Sections and a full practice test' : 'Timed sections';
    const focus = [learning ? 'One question type a day' : 'Alternate LR and RC', fullTestWeek ? `full test on ${lastDay}` : '']
      .filter(Boolean).join(', ');
    weeks.push({ week: w, title, focus, tasks });
  }
  return weeks;
}
