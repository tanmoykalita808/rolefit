import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  type StoredResume,
  inferDefaultTrackLabel,
  makeTrackResumeId,
} from '../types/v3';
import { getGeminiRequestHeaders } from './byok';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB cap
const SCANNED_FALLBACK_THRESHOLD = 100;

export interface ParsedResumeFile {
  resume: StoredResume;
  usedOcrFallback: boolean;
}

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
    .slice(0, 12000);
}

async function extractPdfTextClientSide(
  bytes: ArrayBuffer,
): Promise<{ text: string; pageCount: number }> {
  // Pass a copy because pdf.js transfers/detaches the underlying buffer in some workers
  const copy = bytes.slice(0);
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(copy) });
  const doc = await loadingTask.promise;
  const maxPages = Math.min(doc.numPages, 5);
  const chunks: string[] = [];

  for (let i = 1; i <= maxPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    chunks.push(lines);
  }

  await loadingTask.destroy().catch(() => {});
  return {
    text: cleanExtractedText(chunks.join('\n')),
    pageCount: doc.numPages,
  };
}

async function extractDocxTextClientSide(bytes: ArrayBuffer): Promise<string> {
  const mammothModule = (await import('mammoth/mammoth.browser.js')) as unknown as {
    default?: { extractRawText: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
    extractRawText?: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  const extractor = mammothModule.extractRawText ?? mammothModule.default?.extractRawText;
  if (!extractor) {
    throw new Error('Could not initialize DOCX reader.');
  }
  const result = await extractor({ arrayBuffer: bytes.slice(0) });
  return cleanExtractedText(result.value || '');
}

async function runScannedPdfServerFallback(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('resume', file, file.name);
  const response = await fetch('/api/resume/scan-fallback', {
    method: 'POST',
    headers: getGeminiRequestHeaders(),
    body: formData,
  });
  const data = (await response.json().catch(() => null)) as
    | { extractedText?: string; error?: string }
    | null;
  if (!response.ok || !data?.extractedText) {
    throw new Error(
      data?.error ||
        'This PDF appears scanned and could not be read automatically. Try a text-based PDF.',
    );
  }
  return cleanExtractedText(data.extractedText);
}

export async function parseAndPrepareResume(
  file: File,
  options?: { replaceId?: string; trackLabel?: string },
): Promise<ParsedResumeFile> {
  if (!file) {
    throw new Error('Please choose a resume PDF file.');
  }
  if (file.size > MAX_RESUME_BYTES) {
    throw new Error('Resume file cannot exceed 10 MB.');
  }

  const lowerName = file.name.toLowerCase();
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isDocx =
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx');
  const isText =
    file.type.startsWith('text/') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md');

  if (!isPdf && !isDocx && !isText) {
    throw new Error('Unsupported format. Please drop a PDF (preferred), DOCX, or TXT file.');
  }

  const bytes = await file.arrayBuffer();
  let extractedText = '';
  let extractionMethod: StoredResume['extractionMethod'] = 'text';
  let pageCount: number | undefined;
  let usedOcrFallback = false;

  if (isPdf) {
    try {
      const pdfResult = await extractPdfTextClientSide(bytes);
      extractedText = pdfResult.text;
      pageCount = pdfResult.pageCount;
      extractionMethod = 'pdfjs';
    } catch {
      extractedText = '';
    }

    if (extractedText.length < SCANNED_FALLBACK_THRESHOLD) {
      extractedText = await runScannedPdfServerFallback(file);
      extractionMethod = 'gemini_ocr';
      usedOcrFallback = true;
    }
  } else if (isDocx) {
    extractedText = await extractDocxTextClientSide(bytes);
    extractionMethod = 'mammoth';
  } else {
    const decoder = new TextDecoder('utf-8');
    extractedText = cleanExtractedText(decoder.decode(bytes));
    extractionMethod = 'text';
  }

  if (!extractedText) {
    throw new Error('Could not find readable text in that file. Try uploading a clear PDF.');
  }

  return {
    usedOcrFallback,
    resume: {
      id: options?.replaceId || makeTrackResumeId(),
      filename: file.name,
      trackLabel:
        options?.trackLabel?.trim() || inferDefaultTrackLabel(file.name),
      mimeType: isPdf
        ? 'application/pdf'
        : isDocx
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : 'text/plain',
      size: file.size,
      extractedText,
      extractionMethod,
      pageCount,
      updatedAt: new Date().toISOString(),
      bytes,
    },
  };
}
