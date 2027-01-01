export interface PromptCardItem {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
}

export const AI_EXTRACTION_PROMPTS: PromptCardItem[] = [
  {
    id: 'project-extractor',
    title: 'Project Extractor',
    subtitle: 'Pull a clean project summary out of a build chat.',
    prompt: `Summarize the project we worked on in this chat as plain text using these exact fields:
- Project Name:
- URL / Repo Link (if mentioned, else leave blank):
- Tech Stack (comma-separated):
- Category Tags (choose from: Product, Data Analytics, AI/CV, Full-Stack, Operations/GTM):
- Resume Bullets (3 to 4 bullets following Action + Metric + Impact):

Rules: Use only facts stated in this conversation. Do NOT invent or estimate metrics, percentages, users, or URLs. Keep every bullet under 28 words and start with a strong past-tense verb.`,
  },
  {
    id: 'role-extractor',
    title: 'Internship / Role Extractor',
    subtitle: 'Turn work notes or chats into ATS-ready role bullets.',
    prompt: `Extract my role from this chat into plain text using these exact fields:
- Role / Title:
- Organization / Company:
- Dates (Month Year – Month Year):
- Technologies / Tools (comma-separated):
- Impact Bullets (3 to 4 factual bullets):

Rules: Preserve exact numbers, dates, tools, and scope mentioned here. Do NOT fabricate metrics, outcomes, or responsibilities that were not stated. Keep bullets crisp, factual, and past-tense (present-tense only if ongoing).`,
  },
  {
    id: 'full-resume-cleaner',
    title: 'Full Resume / LinkedIn Cleaner',
    subtitle: 'Normalize a pasted resume or LinkedIn profile dump.',
    prompt: `Reorganize the resume or LinkedIn text I paste below into clean, structured sections with zero fluff:
1. Contact (Full Name, Role Subtitle, Phone, Email, Location, LinkedIn, GitHub, Portfolio)
2. Education (Degree, Institution, Dates, GPA/Score, Details)
3. Experience (Title, Organization, Dates, Technologies, Bullets)
4. Projects (Name, URL, Tech Stack, Category Tags, Bullets)
5. Skills (grouped into: Programming, Data & Analytics, AI & ML, Visualization & Tools, Product & Business)
6. Leadership (Role, Organization, Dates, Impact)
7. Achievements (Title, Context, Metric)

Rules: Preserve ALL exact numbers, percentages, URLs, project names, and dates verbatim. Do NOT summarize away metrics or invent any missing information—leave blank fields empty.`,
  },
];
