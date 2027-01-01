export interface RecruiterEmailCandidate {
  email: string;
  tier: 'found' | 'inferred';
  label: string;
}

export interface ParsedOpportunity {
  companyName: string;
  companyDomain: string;
  companyUrl: string;
  targetRole: string;
  companySummary: string;
  jobRequirements: string[];
  emailCandidates: RecruiterEmailCandidate[];
  contactNames: string[];
  linkedinSearchUrl: string;
  sourceTypes: Array<'url' | 'text' | 'image'>;
}

export function buildLinkedinSearchUrl(companyName: string): string {
  const clean = companyName.trim() || 'company';
  const query = `site:linkedin.com/in "${clean}" (recruiter OR founder OR "talent acquisition")`;
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function buildGmailComposeUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string {
  const trimmedBody =
    params.body.length > 980
      ? `${params.body.slice(0, 960).replace(/\s+\S*$/, '')}...`
      : params.body;
  const query = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: params.to.trim(),
    su: params.subject.trim(),
    body: trimmedBody.trim(),
  });
  return `https://mail.google.com/mail/?${query.toString()}`;
}
