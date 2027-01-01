import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  EXTRACTION_RESPONSE_SCHEMA,
  EXTRACTION_SYSTEM_INSTRUCTION,
  formatGeminiError,
  resolveGeminiContext,
} from './server/gemini.ts';
import {
  runFitToOnePage,
  runRefinePipeline,
  runTailorPipeline,
} from './server/tailorAgent.ts';
import { parseOpportunity } from './server/parseOpportunity.ts';
import {
  autoLabelResumeTrack,
  draftApplication,
  extractScannedPdfText,
} from './server/draftApplication.ts';
import { sendViaGmailApi } from './server/gmailSend.ts';
import { searchLiveJobs } from './server/liveJobs.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB total
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'application/octet-stream',
]);

function cleanSourceName(originalName: string): string {
  const base = path.basename(originalName || 'file');
  return base.replace(/[\r\n\0\t]+/g, ' ').trim().slice(0, 120) || 'uploaded-file';
}

function getFileExtension(filename: string): string {
  return path.extname(filename || '').toLowerCase();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: MAX_FILES,
    fileSize: MAX_TOTAL_BYTES,
    fields: 10,
    fieldSize: 2 * 1024 * 1024, // 2 MB pasted text cap
  },
  fileFilter: (_req, file, cb) => {
    const ext = getFileExtension(file.originalname);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new Error(
          `Unsupported file type for "${cleanSourceName(file.originalname)}". Allowed formats: .pdf, .docx, .txt, .md.`,
        ),
      );
      return;
    }
    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new Error(
          `Unsupported MIME type (${file.mimetype}) for "${cleanSourceName(file.originalname)}".`,
        ),
      );
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const uploadScreenshot = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: 8 * 1024 * 1024, // 8 MB screenshot cap
    fields: 10,
    fieldSize: 2 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new Error(
          'Unsupported screenshot format. Please paste or upload a PNG, JPG, WebP, or GIF image.',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

const uploadPdfFallback = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: 10 * 1024 * 1024, // 10 MB PDF cap
  },
  fileFilter: (_req, file, cb) => {
    const ext = getFileExtension(file.originalname);
    if (ext !== '.pdf' && file.mimetype !== 'application/pdf') {
      cb(new Error('Only PDF files are supported for scanned OCR fallback.'));
      return;
    }
    cb(null, true);
  },
});

interface SkillGroupPayload {
  category?: unknown;
  items?: unknown;
}

function convertExtractedToProfile(raw: unknown) {
  const obj =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const skills: Record<string, string[]> = {};
  if (Array.isArray(obj.skillGroups)) {
    for (const group of obj.skillGroups as SkillGroupPayload[]) {
      if (typeof group !== 'object' || group === null) continue;
      const category = typeof group.category === 'string' ? group.category.trim() : '';
      if (!category || !Array.isArray(group.items)) continue;
      const cleanItems = group.items
        .filter((i): i is string => typeof i === 'string')
        .map((i) => i.trim())
        .filter(Boolean);
      if (cleanItems.length > 0) {
        skills[category] = cleanItems;
      }
    }
  } else if (
    typeof obj.skills === 'object' &&
    obj.skills !== null &&
    !Array.isArray(obj.skills)
  ) {
    for (const [category, values] of Object.entries(obj.skills as Record<string, unknown>)) {
      if (!Array.isArray(values)) continue;
      const cleanItems = values
        .filter((i): i is string => typeof i === 'string')
        .map((i) => i.trim())
        .filter(Boolean);
      if (category.trim() && cleanItems.length > 0) {
        skills[category.trim()] = cleanItems;
      }
    }
  }

  return {
    personal: obj.personal ?? {},
    education: Array.isArray(obj.education) ? obj.education : [],
    experience: Array.isArray(obj.experience) ? obj.experience : [],
    projects: Array.isArray(obj.projects) ? obj.projects : [],
    skills,
    leadership: Array.isArray(obj.leadership) ? obj.leadership : [],
    achievements: Array.isArray(obj.achievements) ? obj.achievements : [],
  };
}

async function createServer() {
  const app = express();

  // Route-scoped higher limits registered BEFORE global 2mb JSON parser
  app.post(
    '/api/gmail/send',
    express.json({ limit: '16mb' }),
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
          res.status(401).json({
            error: 'Connect your Gmail account first to send directly.',
          });
          return;
        }
        const accessToken = authHeader.slice('Bearer '.length).trim();
        if (!accessToken) {
          res.status(401).json({
            error: 'Connect your Gmail account first to send directly.',
          });
          return;
        }

        const body = (req.body ?? {}) as Record<string, unknown>;
        const rawAttachment =
          body.attachment &&
          typeof body.attachment === 'object' &&
          !Array.isArray(body.attachment)
            ? (body.attachment as Record<string, unknown>)
            : undefined;

        const result = await sendViaGmailApi({
          accessToken,
          to: typeof body.to === 'string' ? body.to : '',
          subject: typeof body.subject === 'string' ? body.subject : '',
          body: typeof body.body === 'string' ? body.body : '',
          attachment:
            rawAttachment &&
            typeof rawAttachment.base64 === 'string' &&
            rawAttachment.base64.trim()
              ? {
                  filename:
                    typeof rawAttachment.filename === 'string'
                      ? rawAttachment.filename
                      : 'resume.pdf',
                  mimeType:
                    typeof rawAttachment.mimeType === 'string'
                      ? rawAttachment.mimeType
                      : 'application/pdf',
                  base64: rawAttachment.base64,
                }
              : undefined,
        });

        res.json({ ok: true, id: result.id, threadId: result.threadId });
      } catch (error: unknown) {
        const statusCode =
          typeof error === 'object' &&
          error !== null &&
          'statusCode' in error &&
          typeof (error as { statusCode?: unknown }).statusCode === 'number'
            ? (error as { statusCode: number }).statusCode
            : 500;
        const message =
          error instanceof Error
            ? error.message
            : 'Could not send email via Gmail.';
        res.status(statusCode).json({ error: message });
      }
    },
  );

  app.post(
    '/api/draft-application',
    express.json({ limit: '10mb' }),
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        if (!body || typeof body !== 'object') {
          res.status(400).json({ error: 'Invalid request body.' });
          return;
        }
        const prev =
          body.previousDraft &&
          typeof body.previousDraft === 'object' &&
          !Array.isArray(body.previousDraft)
            ? (body.previousDraft as Record<string, unknown>)
            : undefined;

        const resumeTracks = Array.isArray(body.resumeTracks)
          ? body.resumeTracks
              .filter(
                (item): item is Record<string, unknown> =>
                  typeof item === 'object' && item !== null && !Array.isArray(item),
              )
              .slice(0, 4)
              .map((item) => ({
                id: typeof item.id === 'string' ? item.id : '',
                trackLabel:
                  typeof item.trackLabel === 'string' ? item.trackLabel : '',
                filename:
                  typeof item.filename === 'string' ? item.filename : '',
                summary: typeof item.summary === 'string' ? item.summary : '',
              }))
          : undefined;

        const tonePreset =
          body.tonePreset === 'academic' ? 'academic' : 'standard';

        const gemini = resolveGeminiContext(req);
        const result = await draftApplication(
          {
            resumeText:
              typeof body.resumeText === 'string' ? body.resumeText : '',
            jobText: typeof body.jobText === 'string' ? body.jobText : '',
            jobUrl:
              typeof body.jobUrl === 'string' ? body.jobUrl : undefined,
            imageBase64:
              typeof body.imageBase64 === 'string'
                ? body.imageBase64
                : undefined,
            imageMimeType:
              typeof body.imageMimeType === 'string'
                ? body.imageMimeType
                : undefined,
            manualRecipientEmail:
              typeof body.manualRecipientEmail === 'string'
                ? body.manualRecipientEmail
                : undefined,
            tonePreset,
            resumeTracks,
            tweakInstruction:
              typeof body.tweakInstruction === 'string'
                ? body.tweakInstruction
                : undefined,
            previousDraft: prev
              ? {
                  emailSubject:
                    typeof prev.emailSubject === 'string'
                      ? prev.emailSubject
                      : '',
                  emailBody:
                    typeof prev.emailBody === 'string' ? prev.emailBody : '',
                  linkedinDm:
                    typeof prev.linkedinDm === 'string' ? prev.linkedinDm : '',
                }
              : undefined,
          },
          gemini,
        );

        res.json(result);
      } catch (error: unknown) {
        const { status, message } = formatGeminiError(error);
        res.status(status).json({ error: message });
      }
    },
  );

  app.post(
    '/api/resume/scan-fallback',
    (req: Request, res: Response, next: NextFunction) => {
      uploadPdfFallback.single('resume')(req, res, (err: unknown) => {
        if (!err) {
          next();
          return;
        }
        if (err instanceof multer.MulterError) {
          res.status(400).json({
            error:
              err.code === 'LIMIT_FILE_SIZE'
                ? 'PDF file cannot exceed 10 MB.'
                : err.message,
          });
          return;
        }
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Invalid PDF upload.',
        });
      });
    },
    async (req: Request, res: Response) => {
      try {
        const file = req.file as Express.Multer.File | undefined;
        if (!file || !file.buffer?.length) {
          res.status(400).json({ error: 'Please attach a PDF file to scan.' });
          return;
        }
        const gemini = resolveGeminiContext(req);
        const extractedText = await extractScannedPdfText(
          file.buffer.toString('base64'),
          gemini,
        );
        if (!extractedText) {
          res.status(422).json({
            error:
              'Could not extract readable text from this scanned PDF. Try a clearer copy.',
          });
          return;
        }
        res.json({ extractedText });
      } catch (error: unknown) {
        const { status, message } = formatGeminiError(error);
        res.status(status).json({ error: message });
      }
    },
  );

  app.use(express.json({ limit: '2mb' }));

  app.post('/api/resume/auto-label', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const resumeText =
        typeof body.resumeText === 'string' ? body.resumeText : '';
      const filename =
        typeof body.filename === 'string' ? body.filename : 'resume.pdf';
      const gemini = resolveGeminiContext(req);
      const trackLabel = await autoLabelResumeTrack(
        resumeText,
        filename,
        gemini,
      );
      res.json({ trackLabel });
    } catch (error: unknown) {
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/jobs/live', async (req: Request, res: Response) => {
    try {
      const role =
        typeof req.query.role === 'string' ? req.query.role.trim().slice(0, 80) : '';
      const location =
        typeof req.query.location === 'string'
          ? req.query.location.trim().slice(0, 60)
          : '';
      const includeRemote =
        req.query.remote === '1' || req.query.remote === 'true';

      const payload = await searchLiveJobs({
        role,
        location,
        includeRemote,
      });
      res.json(payload);
    } catch {
      res.status(502).json({
        error: 'Could not load live startup boards right now. Try Email Posts instead.',
      });
    }
  });

  app.post(
    '/api/parse-opportunity',
    (req: Request, res: Response, next: NextFunction) => {
      if (req.is('multipart/form-data')) {
        uploadScreenshot.single('screenshot')(req, res, (err: unknown) => {
          if (!err) {
            next();
            return;
          }
          if (err instanceof multer.MulterError) {
            res.status(400).json({
              error:
                err.code === 'LIMIT_FILE_SIZE'
                  ? 'Screenshot cannot exceed 8 MB.'
                  : err.message,
            });
            return;
          }
          res.status(400).json({
            error: err instanceof Error ? err.message : 'Invalid image upload.',
          });
        });
        return;
      }
      next();
    },
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as Record<string, unknown>;
        const file = req.file as Express.Multer.File | undefined;
        const gemini = resolveGeminiContext(req);

        const parsed = await parseOpportunity(
          {
            inputText:
              typeof body.inputText === 'string' ? body.inputText : '',
            roleOverride:
              typeof body.roleOverride === 'string'
                ? body.roleOverride
                : undefined,
            customNote:
              typeof body.customNote === 'string' ? body.customNote : undefined,
            image: file
              ? {
                  mimeType: file.mimetype,
                  base64: file.buffer.toString('base64'),
                }
              : undefined,
          },
          gemini,
        );

        res.json(parsed);
      } catch (error: unknown) {
        const { status, message } = formatGeminiError(error);
        res.status(status).json({ error: message });
      }
    },
  );

  app.post('/api/tailor', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid request body.' });
        return;
      }

      const gemini = resolveGeminiContext(req);
      const result = await runTailorPipeline(
        {
          masterProfile: body.masterProfile as Parameters<
            typeof runTailorPipeline
          >[0]['masterProfile'],
          companyUrl:
            typeof body.companyUrl === 'string' ? body.companyUrl : undefined,
          companyNotesFallback:
            typeof body.companyNotesFallback === 'string'
              ? body.companyNotesFallback
              : undefined,
          targetRole: typeof body.targetRole === 'string' ? body.targetRole : '',
          optionalHook:
            typeof body.optionalHook === 'string' ? body.optionalHook : undefined,
        },
        gemini,
      );

      res.json(result);
    } catch (error: unknown) {
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tailor/fit', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object' || !body.resume || !body.masterProfile) {
        res.status(400).json({
          error: 'Missing resume or masterProfile payload.',
        });
        return;
      }
      const mode = body.mode === 'balance' ? 'balance' : 'trim';
      const gemini = resolveGeminiContext(req);

      const result = await runFitToOnePage(
        {
          mode,
          masterProfile: body.masterProfile as Parameters<
            typeof runFitToOnePage
          >[0]['masterProfile'],
          resume: body.resume as Parameters<typeof runFitToOnePage>[0]['resume'],
          atsKeywords: Array.isArray(body.atsKeywords)
            ? body.atsKeywords.filter((k): k is string => typeof k === 'string')
            : [],
          targetRole: typeof body.targetRole === 'string' ? body.targetRole : '',
          overflowPx:
            typeof body.overflowPx === 'number' ? body.overflowPx : undefined,
          fillPct: typeof body.fillPct === 'number' ? body.fillPct : undefined,
        },
        gemini,
      );

      res.json(result);
    } catch (error: unknown) {
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tailor/refine', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (
        !body ||
        typeof body !== 'object' ||
        !body.masterProfile ||
        !body.tailoredResume
      ) {
        res.status(400).json({
          error: 'Missing masterProfile or tailoredResume payload.',
        });
        return;
      }
      const gemini = resolveGeminiContext(req);

      const result = await runRefinePipeline(
        {
          masterProfile: body.masterProfile as Parameters<
            typeof runRefinePipeline
          >[0]['masterProfile'],
          tailoredResume: body.tailoredResume as Parameters<
            typeof runRefinePipeline
          >[0]['tailoredResume'],
          userInstruction:
            typeof body.userInstruction === 'string' ? body.userInstruction : '',
          atsKeywords: Array.isArray(body.atsKeywords)
            ? body.atsKeywords.filter((k): k is string => typeof k === 'string')
            : [],
          targetRole: typeof body.targetRole === 'string' ? body.targetRole : '',
        },
        gemini,
      );

      res.json(result);
    } catch (error: unknown) {
      const { status, message } = formatGeminiError(error);
      res.status(status).json({ error: message });
    }
  });

  app.post(
    '/api/import/extract',
    (req: Request, res: Response, next: NextFunction) => {
      upload.array('files', MAX_FILES)(req, res, (err: unknown) => {
        if (!err) {
          next();
          return;
        }
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_COUNT') {
            res.status(400).json({
              error: `You can upload at most ${MAX_FILES} files per import.`,
            });
            return;
          }
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
              error: 'Total upload size cannot exceed 10 MB.',
            });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Invalid file upload.';
        res.status(400).json({ error: message });
      });
    },
    async (req: Request, res: Response) => {
      try {
        const files = (req.files as Express.Multer.File[] | undefined) ?? [];
        const pastedText =
          typeof req.body?.pastedText === 'string'
            ? req.body.pastedText.trim()
            : '';

        if (files.length === 0 && !pastedText) {
          res.status(400).json({
            error: 'Please upload at least one file or paste some text to extract.',
          });
          return;
        }

        const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
        if (totalBytes > MAX_TOTAL_BYTES) {
          res.status(400).json({
            error: `Total file size is ${(totalBytes / (1024 * 1024)).toFixed(2)} MB, which exceeds the 10 MB limit.`,
          });
          return;
        }

        const textSections: string[] = [];
        const pdfBlocks: Array<{
          type: 'document';
          mime_type: 'application/pdf';
          data: string;
        }> = [];
        const sourcesProcessed: string[] = [];

        for (const file of files) {
          const sourceName = cleanSourceName(file.originalname);
          const ext = getFileExtension(sourceName);
          sourcesProcessed.push(sourceName);

          if (ext === '.pdf') {
            pdfBlocks.push({
              type: 'document',
              mime_type: 'application/pdf',
              data: file.buffer.toString('base64'),
            });
            textSections.push(
              `--- SOURCE: ${sourceName} (attached PDF document) ---`,
            );
          } else if (ext === '.docx') {
            const parsed = await mammoth.extractRawText({ buffer: file.buffer });
            const text = parsed.value.trim();
            if (text) {
              textSections.push(`--- SOURCE: ${sourceName} ---\n${text}`);
            } else {
              textSections.push(
                `--- SOURCE: ${sourceName} ---\n(No extractable text found in document.)`,
              );
            }
          } else {
            // .txt or .md
            const text = file.buffer.toString('utf8').trim();
            if (text) {
              textSections.push(`--- SOURCE: ${sourceName} ---\n${text}`);
            }
          }
        }

        if (pastedText) {
          sourcesProcessed.push('Pasted Text');
          textSections.push(`--- SOURCE: Pasted Text ---\n${pastedText}`);
        }

        const combinedText = [
          'Extract all factual career information from the attached PDF(s) and source text sections below into the structured JSON schema.',
          '',
          textSections.join('\n\n'),
        ].join('\n');

        const { client: ai, model } = resolveGeminiContext(req);

        const inputBlocks: Array<
          | { type: 'document'; mime_type: 'application/pdf'; data: string }
          | { type: 'text'; text: string }
        > = [...pdfBlocks, { type: 'text', text: combinedText }];

        const interaction = await ai.interactions.create({
          model,
          system_instruction: EXTRACTION_SYSTEM_INSTRUCTION,
          input: inputBlocks,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: EXTRACTION_RESPONSE_SCHEMA,
          },
        });

        const outputText = interaction.output_text?.trim();
        if (!outputText) {
          res.status(502).json({
            error: 'Gemini returned an empty response. Please try again with clearer text or documents.',
          });
          return;
        }

        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(outputText);
        } catch {
          res.status(502).json({
            error: 'Could not parse structured data from the extraction response. Please retry.',
          });
          return;
        }

        res.json({
          profile: convertExtractedToProfile(parsedJson),
          sources: sourcesProcessed,
          model,
        });
      } catch (error: unknown) {
        const { status, message } = formatGeminiError(error);
        res.status(status).json({ error: message });
      }
    },
  );

  // Vite dev middleware vs production static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`RoleFit server running on http://localhost:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start RoleFit server:', err);
  process.exit(1);
});
