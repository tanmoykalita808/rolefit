import type {
  FakeDoorEvent,
  FakeDoorPriceChoice,
  SentHistoryRecord,
} from '../types/v3';

export const V3_HISTORY_KEY = 'rolefit_v3_history';
export const FAKE_DOOR_KEY = 'rolefit_fake_door_events';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadV3History(): SentHistoryRecord[] {
  try {
    const raw = localStorage.getItem(V3_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SentHistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveV3History(records: SentHistoryRecord[]): void {
  try {
    localStorage.setItem(V3_HISTORY_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadFakeDoorEvents(): FakeDoorEvent[] {
  try {
    const raw = localStorage.getItem(FAKE_DOOR_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FakeDoorEvent[]) : [];
  } catch {
    return [];
  }
}

function appendFakeDoorEvent(event: FakeDoorEvent): FakeDoorEvent[] {
  const next = [event, ...loadFakeDoorEvents()];
  try {
    localStorage.setItem(FAKE_DOOR_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function logFakeDoorOpened(company: string, role: string): FakeDoorEvent[] {
  return appendFakeDoorEvent({
    id: makeId('fd'),
    type: 'fake_door_opened',
    company: company.trim() || 'Unknown company',
    role: role.trim() || 'Unknown role',
    source: 'attachment_chip',
    timestamp: new Date().toISOString(),
  });
}

export function logFakeDoorSubmitted(params: {
  company: string;
  role: string;
  priceChoice: FakeDoorPriceChoice;
  contact: string;
}): FakeDoorEvent[] {
  return appendFakeDoorEvent({
    id: makeId('fd'),
    type: 'fake_door_submitted',
    company: params.company.trim() || 'Unknown company',
    role: params.role.trim() || 'Unknown role',
    source: 'attachment_chip',
    priceChoice: params.priceChoice,
    contact: params.contact.trim() || undefined,
    timestamp: new Date().toISOString(),
  });
}

export function createHistoryRecord(
  partial: Omit<SentHistoryRecord, 'id' | 'createdAt'>,
): SentHistoryRecord {
  return {
    ...partial,
    id: makeId('app'),
    createdAt: new Date().toISOString(),
  };
}

function csvCell(value: string): string {
  const str = String(value ?? '');
  // Guard against spreadsheet formula injection (=, +, -, @)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function downloadHistoryCsv(records: SentHistoryRecord[]): void {
  const headers = [
    'Company',
    'Role',
    'Recipient',
    'Status',
    'Resume',
    'Channel',
    'Subject',
    'Notes',
    'Date',
    'URL',
  ];
  const rows = records.map((r) => {
    const allRecipients =
      r.recipientsSent && r.recipientsSent.length > 0
        ? r.recipientsSent.map((item) => item.email).join('; ')
        : r.recipientEmail;
    return [
      r.companyName,
      r.roleTitle,
      allRecipients,
      r.status,
      r.resumeFilename,
      r.sentVia || 'draft',
      r.emailSubject,
      r.notes,
      r.createdAt,
      r.companyUrl,
    ]
      .map(csvCell)
      .join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `rolefit-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadV3BackupJson(
  history: SentHistoryRecord[],
  fakeDoorEvents: FakeDoorEvent[],
): void {
  const payload = {
    version: 3,
    exportedAt: new Date().toISOString(),
    history,
    fakeDoorEvents,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `rolefit-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
