import type { DraftApplicationResult } from '../types/v3';

export const TOUR_HOME_KEY = 'rolefit_tour_home_done';
export const TOUR_REVIEW_KEY = 'rolefit_tour_review_done';
export const TOUR_HISTORY_KEY = 'rolefit_tour_history_done';

export function isTourDone(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return true;
  }
}

export function markTourDone(key: string): void {
  try {
    localStorage.setItem(key, 'true');
  } catch {
    // Ignore storage errors
  }
}

export function resetAllTours(): void {
  try {
    localStorage.removeItem(TOUR_HOME_KEY);
    localStorage.removeItem(TOUR_REVIEW_KEY);
    localStorage.removeItem(TOUR_HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const SAMPLE_JOB_TEXT = `Northstar Labs is hiring a Product & Data Analytics Intern (Remote, India · 3 months, stipend ₹30,000/month).

We build lightweight observability tools for fast-growing fintech teams. You'll work directly with the founders to analyze activation funnels in SQL/Python, ship cohort dashboards, and test onboarding experiments.

Interested? Email your resume directly to hiring@northstar-labs.example with 1–2 projects you've built.`;

export const SAMPLE_RESUME_TEXT = `Riya Sharma
Email: riya.sample@example.com | Bengaluru, India
B.Tech Computer Science (2026) · CGPA 8.7/10

Skills: SQL, Python, Pandas, Power BI, Product Analytics, A/B Testing, Excel

Projects:
- Checkout Funnel Analyzer: Analyzed 45,000 simulated e-commerce sessions using SQL and Python, identifying a 19% drop-off at payment retry and proposing UX fixes.
- Campus Transit Dashboard: Built a live usage tracker for 1,200+ daily student rides, reducing peak wait estimation error by 24%.

Experience:
- Growth Analytics Intern, FinSpark (Summer 2025): Automated weekly cohort retention reports in SQL, saving 6 hours/week for the product team.`;

export const SAMPLE_FALLBACK_DRAFT: DraftApplicationResult = {
  companyName: 'Northstar Labs',
  companyDomain: 'northstar-labs.example',
  targetRole: 'Product & Data Analytics Intern',
  companySummary:
    'Northstar Labs builds lightweight observability tools for fintech teams and hires interns directly with the founders.',
  recipientEmails: [
    { email: 'hiring@northstar-labs.example', sourceTag: 'Found in post' },
  ],
  recruiterNames: [],
  linkedinSearchUrl:
    'https://www.google.com/search?q=site%3Alinkedin.com%2Fin%20%22Northstar%20Labs%22%20(recruiter%20OR%20founder)',
  emailSubject: 'Product & Data Analytics Intern — Riya Sharma',
  emailBody: `Hi Northstar Labs team,

Saw your note looking for a Product & Data Analytics Intern to work on activation funnels and cohort dashboards for fintech teams.

Two projects I've built line up closely: I analyzed 45,000 checkout sessions in SQL and Python to pinpoint a 19% payment-retry drop-off, and during my internship at FinSpark I automated weekly cohort retention reporting in SQL (saving 6 hours/week).

I'd love to help test onboarding experiments directly with the founders. My resume is attached—happy to share a quick walkthrough of either project if helpful.

Best,
Riya Sharma`,
  linkedinDm:
    'Hi! Just applied for the Product & Data Analytics Intern role at Northstar Labs—recently automated SQL cohort reporting at FinSpark (saving 6 hrs/week) and analyzed 45k funnel sessions. Resume sent to hiring@northstar-labs.example!',
  topMatches: [
    'SQL & Python funnel analysis (45,000 sessions, 19% drop-off insight)',
    'Automated weekly cohort retention reporting at FinSpark (saved 6 hrs/week)',
    'Dashboarding experience tracking 1,200+ daily users',
  ],
  urlWarning: undefined,
};
