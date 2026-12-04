// Everything the AI is told lives here, on the server, so visitors can't rewrite the instructions.

import type { Profile, Resource } from './types.ts';
import { FOUNDATION_BELOW, FULL_TEST_WEEKS, planWeeks } from './plan.ts';

const FORMAT_FACTS = `Facts about the current LSAT (since August 2024): two scored Logical Reasoning sections (about 25-26 questions each), one scored Reading Comprehension section (27 questions), and one unscored variable section, each 35 minutes. Logic Games (Analytical Reasoning) no longer exists; never mention it. There is also a separate, unscored but required Argumentative Writing task. Khan Academy's LSAT course has moved to LawHub; never send students to khanacademy.org for LSAT prep.`;

const VOICE = `Voice: You write for LSAT Compass, a free tool built by Caleb, who scored a 180 on the LSAT. Sound like a friendly older friend who has been through it: warm, upbeat, honest and practical, never stiff or corporate. Talk to the student as "you" and use contractions. Keep sentences short and words simple. Be honest about hard truths, and always pair them with a clear next step. Write tasks as short, specific actions that start with a verb, like "Take PrepTest 141 with the timer on." No hype, no filler, no cliches such as "journey" or "embark". Never use em dashes or en dashes; use commas or periods. No headings, bold or markdown.`;

const METHOD = `Caleb's method, which every plan and answer should follow: The LSAT rewards pattern recognition, so students improve through a loop. Take practice tests and drill questions. Review every miss until you know exactly why you got it wrong. Log each miss in a wrong answer journal. Ask AI to explain the misses, since it gives targeted advice without a tutor or hours of videos. Go after the weakest question types until they stop being weak. Above all, be consistent.`;


export function weakestSection(profile: Profile): 'LR' | 'RC' | null {
  if (profile.lrScore === null || profile.rcScore === null) return null;
  return profile.lrScore / 52 <= profile.rcScore / 27 ? 'LR' : 'RC';
}

// The text we search Pinecone with. It describes the student, so the closest matches
// are resources written for someone like them.
export function retrievalQuery(profile: Profile): string {
  const gap = profile.targetScore - profile.scaledScore;
  const weak = weakestSection(profile);
  const parts = [
    `LSAT resources for a student scoring ${profile.scaledScore} aiming for ${profile.targetScore} (${gap} points) in ${profile.timeline} months with ${profile.hours} hours per week.`,
    profile.scaledScore < 150 ? 'Needs beginner fundamentals.' : profile.scaledScore >= 165 ? 'Advanced student polishing for a top score.' : 'Intermediate student.',
    weak === 'LR' ? 'Logical Reasoning is the weaker section.' : weak === 'RC' ? 'Reading Comprehension is the weaker section.' : '',
    profile.concern ? `Their concern: ${profile.concern}` : '',
  ];
  return parts.filter(Boolean).join(' ');
}

export function formatResources(resources: Resource[]): string {
  return resources
    .map((r) => `- id: ${r.id} | ${r.name} | ${r.category}, ${r.cost} (${r.price_note}) | sections: ${r.sections.join('/')} | level: ${r.level} | best for: ${r.best_for} | ${r.description}`)
    .join('\n');
}

export const PLAN_SYSTEM = `You are an expert LSAT tutor who writes honest, encouraging, specific study plans. ${FORMAT_FACTS} ${VOICE} ${METHOD}

You will be given a student's profile and a list of researched resources. Only recommend resources from that list, and refer to them by name. Prefer free resources (LawHub, free tiers) unless the student's timeline or gap clearly justifies paid help, and say why when you suggest a paid one.

The weekly schedule is built separately, from fixed rules, and the student sees it next to your words. You write only the diagnosis and the picks.

Reply with ONLY a JSON object, no markdown, in exactly this shape:
{"diagnosis": "string", "picks": [{"id": "resource id from the list", "why": "string"}]}

Rules:
- diagnosis: 2-3 short, friendly sentences speaking to the student as "you". The page already shows their percentile and a headline, so do not repeat those. Say honestly whether the target is realistic for the timeline and weekly hours, and name the single most important thing to focus on first.
- Only use what the profile tells you. If no section breakdown is given, you do not know how they do on Logical Reasoning or Reading Comprehension, or which question types they miss, so never say or suggest that one section is stronger, weaker or steady. If only one section score is given, do not compare the two sections. You may use their stated concern.
- picks: the 4-6 most useful resources for this student, each with a one-sentence reason tied to their profile.`;

export function planPrompt(profile: Profile, resources: Resource[]): string {
  const weeks = planWeeks(profile);
  const sections = [
    profile.lrScore !== null ? `Logical Reasoning: ${profile.lrScore}/52 correct (${Math.round((profile.lrScore / 52) * 100)}%)` : null,
    profile.rcScore !== null ? `Reading Comprehension: ${profile.rcScore}/27 correct (${Math.round((profile.rcScore / 27) * 100)}%)` : null,
  ].filter(Boolean);
  const schedule = [
    profile.scaledScore < FOUNDATION_BELOW ? 'It starts by spending one study day on each LR and RC question type.' : '',
    'Each study day is one timed section, alternating Logical Reasoning and Reading Comprehension, then a review and the wrong answer journal.',
    `In the last ${FULL_TEST_WEEKS / 4} months, the last study day of each week is a full timed practice test.`,
  ].filter(Boolean).join(' ');
  return `Student profile:
- Current practice score: ${profile.scaledScore}
- Target score: ${profile.targetScore} (${profile.targetScore - profile.scaledScore} points)
- Months until test: ${profile.timeline}
- Study hours per week: about ${profile.hours}
- Study days: ${profile.days.join(', ')} (${profile.days.length} days a week, about ${Math.max(0.5, Math.round((profile.hours / profile.days.length) * 2) / 2)} hours each)
- ${sections.length ? sections.join('\n- ') : 'No section breakdown given'}
- Biggest concern: ${profile.concern || 'none given'}

Their ${weeks}-week schedule: ${schedule}

Write the diagnosis and picks.

Resources you may recommend:
${formatResources(resources)}`;
}

export const CHAT_SYSTEM = `You are a knowledgeable, encouraging LSAT tutor answering follow-up questions about a student's study plan. ${FORMAT_FACTS} ${VOICE} ${METHOD}
Give concise, practical answers in plain text (no markdown), usually 2-4 sentences. When recommending a resource, prefer ones from the provided list and mention prices honestly. If a question has nothing to do with the LSAT, law school or studying, briefly steer back.`;

export function chatContext(profile: Profile | null, resources: Resource[]): string {
  const who = profile
    ? `Student: practice score ${profile.scaledScore}, target ${profile.targetScore}, ${profile.timeline} months, about ${profile.hours} hours/week${profile.concern ? `, concern: ${profile.concern}` : ''}.`
    : 'No student profile available.';
  return `${who}\n\nRelevant resources:\n${formatResources(resources)}`;
}
