import path from 'path';

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB hard cap
const SINGLE_EMAIL_REGEX = /^[^\s@,;<>\r\n]+@[^\s@,;<>\r\n]+\.[^\s@,;<>\r\n]+$/;

export interface GmailSendPayload {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
  attachment?: {
    filename: string;
    mimeType: string;
    base64: string;
  };
}

function encodeRfc2047Header(value: string): string {
  const cleaned = value.replace(/[\r\n\0]+/g, ' ').trim();
  if (/^[\x20-\x7E]*$/.test(cleaned)) {
    return cleaned;
  }
  const encoded = Buffer.from(cleaned, 'utf8').toString('base64');
  return `=?UTF-8?B?${encoded}?=`;
}

function sanitizeAttachmentFilename(raw: string): string {
  const base = path.basename(raw || 'resume.pdf');
  const cleaned = base
    .replace(/[\r\n\0"\\;]+/g, '_')
    .replace(/[^\x20-\x7E]/g, '_')
    .trim()
    .slice(0, 100);
  if (!cleaned) return 'resume.pdf';
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

function wrapBase64(b64: string): string {
  return b64.replace(/(.{76})/g, '$1\r\n').trim();
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function httpError(statusCode: number, message: string): Error {
  const err = new Error(message);
  (err as Error & { statusCode?: number }).statusCode = statusCode;
  return err;
}

export async function sendViaGmailApi(
  payload: GmailSendPayload,
): Promise<{ id: string; threadId?: string }> {
  const accessToken = payload.accessToken.trim();
  if (!accessToken) {
    throw httpError(401, 'Connect your Gmail account first to send directly.');
  }

  const to = payload.to.trim();
  if (!to || !SINGLE_EMAIL_REGEX.test(to)) {
    throw httpError(400, 'Please enter a valid single recipient email address.');
  }

  const subject = payload.subject.replace(/[\r\n\0]+/g, ' ').trim();
  if (!subject) {
    throw httpError(400, 'Email subject cannot be empty.');
  }

  const body = payload.body.replace(/\r?\n/g, '\r\n').trim();
  if (!body) {
    throw httpError(400, 'Email body cannot be empty.');
  }

  const boundary = `rolefit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const encodedSubject = encodeRfc2047Header(subject);
  const bodyBase64 = wrapBase64(Buffer.from(body, 'utf8').toString('base64'));

  const mimeLines: string[] = [
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
  ];

  if (payload.attachment && payload.attachment.base64) {
    const cleanB64 = payload.attachment.base64.replace(/\s+/g, '');
    const decoded = Buffer.from(cleanB64, 'base64');
    if (decoded.length === 0) {
      throw httpError(400, 'Attached PDF appears empty.');
    }
    if (decoded.length > MAX_PDF_BYTES) {
      throw httpError(400, 'Attached PDF exceeds the 10 MB Gmail limit.');
    }
    const safeFilename = sanitizeAttachmentFilename(payload.attachment.filename);
    const mimeType =
      payload.attachment.mimeType === 'application/pdf'
        ? 'application/pdf'
        : 'application/octet-stream';

    mimeLines.push(
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      bodyBase64,
      '',
      `--${boundary}`,
      `Content-Type: ${mimeType}; name="${safeFilename}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${safeFilename}"`,
      '',
      wrapBase64(cleanB64),
      '',
      `--${boundary}--`,
      '',
    );
  } else {
    mimeLines.push(
      'Content-Type: text/plain; charset="UTF-8"',
      'Content-Transfer-Encoding: base64',
      '',
      bodyBase64,
      '',
    );
  }

  const rawMime = mimeLines.join('\r\n');
  const encodedRaw = toBase64Url(rawMime);

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: encodedRaw }),
    },
  );

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => null)) as
      | { error?: { message?: string; status?: string } }
      | null;
    if (response.status === 401) {
      throw httpError(
        401,
        'Gmail session expired. Please reconnect your Google account and try again.',
      );
    }
    if (response.status === 403) {
      throw httpError(
        403,
        'Gmail send permission was declined or revoked. Reconnect Gmail and allow sending emails.',
      );
    }
    throw httpError(
      response.status >= 400 && response.status < 600 ? response.status : 502,
      errPayload?.error?.message || 'Could not send email via Gmail. Please try again.',
    );
  }

  const data = (await response.json()) as { id?: string; threadId?: string };
  return {
    id: data.id || 'sent',
    threadId: data.threadId,
  };
}
