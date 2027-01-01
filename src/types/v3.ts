export const MAX_TRACK_RESUMES = 4;
export const MAX_RECIPIENTS_PER_SEND = 5;

export interface StoredResume {
  id: string;
  filename: string;
  trackLabel: string;
  mimeType: string;
  size: number;
  extractedText: string;
  extractionMethod: 'pdfjs' | 'mammoth' | 'text' | 'gemini_ocr';
  pageCount?: number;
  updatedAt: string;
  bytes: ArrayBuffer;
}

export interface RecipientEmailCandidate {
  email: string;
  sourceTag: 'Found in post' | 'Unverified guess — check before sending';
}

export interface RecipientEntry {
  id: string;
  email: string;
  firstName: string;
  sourceTag?: 'Found in post' | 'Unverified guess — check before sending';
}

export interface SentRecipientLog {
  email: string;
  sentAt: string;
  method: 'gmail_api' | 'gmail_compose';
}

export type DraftTonePreset = 'standard' | 'academic';

export interface DraftApplicationResult {
  companyName: string;
  companyDomain: string;
  targetRole: string;
  companySummary: string;
  recipientEmails: RecipientEmailCandidate[];
  recruiterNames: string[];
  linkedinSearchUrl: string;
  emailSubject: string;
  emailBody: string;
  linkedinDm: string;
  topMatches: string[];
  recommendedResumeId?: string;
  resumePickReason?: string;
  urlWarning?: string;
}

export type ApplicationV3Status =
  | 'Drafted'
  | 'Sent'
  | 'Replied'
  | 'Interview'
  | 'Rejected';

export const APPLICATION_V3_STATUSES: ApplicationV3Status[] = [
  'Drafted',
  'Sent',
  'Replied',
  'Interview',
  'Rejected',
];

export interface SentHistoryRecord {
  id: string;
  companyName: string;
  companyUrl: string;
  roleTitle: string;
  recipientEmail: string;
  emailSubject: string;
  emailBody?: string;
  resumeId?: string;
  resumeFilename: string;
  recipientsSent?: SentRecipientLog[];
  status: ApplicationV3Status;
  notes: string;
  createdAt: string;
  sentVia?: 'gmail_api' | 'gmail_compose' | 'draft';
}

export interface CsvQueueContact {
  id: string;
  name: string;
  email: string;
  organization: string;
  note: string;
}

export type FakeDoorPriceChoice =
  | 'Yes — ₹99'
  | 'Maybe — ₹49'
  | 'Only want free';

export interface FakeDoorEvent {
  id: string;
  type: 'fake_door_opened' | 'fake_door_submitted';
  company: string;
  role: string;
  source: 'attachment_chip';
  priceChoice?: FakeDoorPriceChoice;
  contact?: string;
  timestamp: string;
}

export function makeTrackResumeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `res_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `res_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function inferDefaultTrackLabel(filename: string): string {
  const base = filename
    .replace(/\.(pdf|docx|txt|md)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/cv|vision|ml|ai|deep\s*learning/i.test(base)) return 'Computer Vision / ML';
  if (/data\s*sci|ds\b/i.test(base)) return 'Data Science';
  if (/analy|sql|bi\b/i.test(base)) return 'Data Analytics';
  if (/prod|pm\b|gtm|busi/i.test(base)) return 'Product / Business';
  if (/sde|swe|full\s*stack|front|back|eng/i.test(base)) return 'Software Engineering';
  return base.slice(0, 28) || 'General Resume';
}

export function personalizeEmailGreeting(
  body: string,
  firstName?: string,
): string {
  const cleanName = (firstName || '').trim().split(/\s+/)[0] || '';
  if (!cleanName) return body;

  const greetingRegex = /^(hi|hello|dear|hey)(\s+(there|team|hiring\s+team|recruiter|sir\/ma'am|[a-zA-Z.-]+))?\s*([,:])/i;
  if (greetingRegex.test(body.trimStart())) {
    return body.replace(greetingRegex, `$1 ${cleanName}$4`);
  }
  return `Hi ${cleanName},\n\n${body}`;
}

export function buildV3LinkedinSearchUrl(companyName: string): string {
  const clean = companyName.trim() || 'company';
  const query = `site:linkedin.com/in "${clean}" (recruiter OR founder OR "talent acquisition")`;
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function buildV3GmailComposeUrl(params: {
  to: string;
  subject: string;
  body: string;
}): string {
  const trimmedBody =
    params.body.length > 1400
      ? `${params.body.slice(0, 1380).replace(/\s+\S*$/, '')}...`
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

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function buildTrackSummary(extractedText: string): string {
  return extractedText.replace(/\s+/g, ' ').trim().slice(0, 320);
}
