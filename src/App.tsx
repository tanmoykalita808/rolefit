import { ArrowRight, Check, HelpCircle, Settings, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import rolefitIcon from './assets/images/rolefit_app_icon_1798686058582.jpg';
import { TopBarGmailPill } from './components/GmailConnectButton';
import { ProFakeDoorModal } from './components/ProFakeDoorModal';
import { SpotlightTour, type TourStep } from './components/SpotlightTour';
import {
  type ComposerScreenshot,
  V3ComposerView,
} from './components/V3ComposerView';
import {
  type LiveJobItem,
  V3FindJobsPanel,
} from './components/V3FindJobsPanel';
import { V3HistoryView } from './components/V3HistoryView';
import { V3ReviewView } from './components/V3ReviewView';
import { V3SettingsModal } from './components/V3SettingsModal';
import {
  type ByokSettings,
  DEFAULT_FREE_MODEL,
  clearByokSettings,
  getGeminiRequestHeaders,
  loadByokSettings,
} from './lib/byok';
import { parseAndPrepareResume } from './lib/clientParser';
import {
  FAKE_DOOR_KEY,
  V3_HISTORY_KEY,
  createHistoryRecord,
  downloadHistoryCsv,
  downloadV3BackupJson,
  loadFakeDoorEvents,
  loadV3History,
  logFakeDoorOpened,
  logFakeDoorSubmitted,
  saveV3History,
} from './lib/fakeDoor';
import {
  clearGmailAccessToken,
  connectGmailWithGoogle,
  disconnectGmail,
  getGmailAccessToken,
  initGmailAuth,
} from './lib/gmailAuth';
import {
  clearAllResumes,
  deleteResumeTrack,
  loadAllResumes,
  saveResumeTrack,
  updateResumeTrackLabel,
} from './lib/resumeDb';
import {
  SAMPLE_FALLBACK_DRAFT,
  SAMPLE_JOB_TEXT,
  SAMPLE_RESUME_TEXT,
  TOUR_HISTORY_KEY,
  TOUR_HOME_KEY,
  TOUR_REVIEW_KEY,
  isTourDone,
  markTourDone,
  resetAllTours,
} from './lib/tour';
import {
  type ApplicationV3Status,
  type CsvQueueContact,
  type DraftApplicationResult,
  type DraftTonePreset,
  type FakeDoorEvent,
  type FakeDoorPriceChoice,
  MAX_TRACK_RESUMES,
  type RecipientEntry,
  type SentHistoryRecord,
  type SentRecipientLog,
  type StoredResume,
  arrayBufferToBase64,
  buildTrackSummary,
  buildV3GmailComposeUrl,
  personalizeEmailGreeting,
} from './types/v3';

type ActiveView = 'composer' | 'review' | 'history';

interface ToastState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const URL_EXTRACT_REGEX = /https?:\/\/[^\s<>"')]+/i;
const MULTI_SEND_DELAY_MS = 2000;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read screenshot file.'));
    reader.readAsDataURL(file);
  });
}

function makeRecipientId(): string {
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function App() {
  const [view, setView] = useState<ActiveView>('composer');

  // Track Resume Library (IndexedDB, 1–4 PDFs)
  const [resumes, setResumes] = useState<StoredResume[]>([]);
  const [parsingResume, setParsingResume] = useState(false);

  // Composer inputs
  const [jobInput, setJobInput] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualFirstName, setManualFirstName] = useState('');
  const [tonePreset, setTonePreset] = useState<DraftTonePreset>('standard');
  const [screenshot, setScreenshot] = useState<ComposerScreenshot | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);

  // Private client-side CSV queue (memory only)
  const [csvQueue, setCsvQueue] = useState<CsvQueueContact[]>([]);

  // Active draft & editable review state
  const [draft, setDraft] = useState<DraftApplicationResult | null>(null);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [recipients, setRecipients] = useState<RecipientEntry[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [activeJobUrl, setActiveJobUrl] = useState('');
  const [sendingGmail, setSendingGmail] = useState(false);
  const [sendProgress, setSendProgress] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  // History & fake-door events (localStorage)
  const [history, setHistory] = useState<SentHistoryRecord[]>(() =>
    loadV3History(),
  );
  const [fakeDoorEvents, setFakeDoorEvents] = useState<FakeDoorEvent[]>(() =>
    loadFakeDoorEvents(),
  );

  // BYOK Settings & Modals
  const [byokSettings, setByokSettings] = useState<ByokSettings>(() =>
    loadByokSettings(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [findJobsOpen, setFindJobsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [composerFocusTrigger, setComposerFocusTrigger] = useState(0);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  // Guided Tour & Sample Mode
  const [activeTour, setActiveTour] = useState<'home' | 'review' | 'history' | null>(null);
  const [sampleMode, setSampleMode] = useState(false);
  const [helpMenuOpen, setHelpMenuOpen] = useState(false);
  const helpMenuRef = useRef<HTMLDivElement | null>(null);

  // Gmail OAuth (in-memory access token only)
  const [gmailUserEmail, setGmailUserEmail] = useState<string | null>(null);
  const [connectingGmail, setConnectingGmail] = useState(false);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(
        () => setToast(null),
        actionLabel ? 6500 : 3200,
      );
    },
    [],
  );

  // Load saved resume tracks from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadAllResumes()
      .then((stored) => {
        if (active) setResumes(stored);
      })
      .catch(() => {
        // Ignore IndexedDB load errors
      });
    return () => {
      active = false;
    };
  }, []);

  // Sync Firebase Auth state (access token remains in memory only)
  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (user) => {
        setGmailUserEmail(user.email || 'Connected');
      },
      () => {
        setGmailUserEmail(null);
      },
    );
    return () => unsubscribe();
  }, []);

  // Cleanup screenshot preview URL
  useEffect(() => {
    return () => {
      if (screenshot?.previewUrl) {
        URL.revokeObjectURL(screenshot.previewUrl);
      }
    };
  }, [screenshot]);

  // Progressive Guided Tour: auto-show Home tour once after 400ms on first visit
  useEffect(() => {
    if (view !== 'composer' || isTourDone(TOUR_HOME_KEY)) return;
    const timer = window.setTimeout(() => {
      setActiveTour((prev) => prev ?? 'home');
    }, 400);
    return () => window.clearTimeout(timer);
  }, [view]);

  // Review & History single-popover tips on first visit
  useEffect(() => {
    if (view === 'review' && !isTourDone(TOUR_REVIEW_KEY)) {
      const timer = window.setTimeout(() => {
        setActiveTour('review');
      }, 250);
      return () => window.clearTimeout(timer);
    }
    if (view === 'history' && !isTourDone(TOUR_HISTORY_KEY)) {
      const timer = window.setTimeout(() => {
        setActiveTour('history');
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [view]);

  // Close top-bar ? help menu on outside click or Escape
  useEffect(() => {
    if (!helpMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        helpMenuRef.current &&
        !helpMenuRef.current.contains(event.target as Node)
      ) {
        setHelpMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHelpMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [helpMenuOpen]);

  const handleUploadResume = async (file: File, replaceId?: string) => {
    setComposerError(null);
    if (!replaceId && resumes.length >= MAX_TRACK_RESUMES) {
      showToast(`Track library holds up to ${MAX_TRACK_RESUMES} resumes. Delete or replace one.`);
      return;
    }

    setParsingResume(true);
    try {
      const existing = replaceId
        ? resumes.find((r) => r.id === replaceId)
        : undefined;
      const { resume: parsed, usedOcrFallback } = await parseAndPrepareResume(
        file,
        {
          replaceId,
          trackLabel: existing?.trackLabel,
        },
      );
      await saveResumeTrack(parsed);
      setResumes((prev) => {
        if (replaceId) {
          return prev.map((item) => (item.id === replaceId ? parsed : item));
        }
        return [...prev, parsed];
      });
      if (replaceId && selectedResumeId === replaceId) {
        setSelectedResumeId(parsed.id);
      }
      showToast(
        usedOcrFallback
          ? `Saved ${parsed.trackLabel} (scanned OCR)`
          : existing
            ? `Replaced ${parsed.trackLabel}`
            : `Added track: ${parsed.trackLabel}`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Could not read that file.';
      setComposerError(message);
      showToast(message);
    } finally {
      setParsingResume(false);
    }
  };

  const handleRenameTrack = async (id: string, label: string) => {
    try {
      const updated = await updateResumeTrackLabel(id, label);
      if (updated) {
        setResumes((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        );
        showToast(`Renamed to ${updated.trackLabel}`);
      }
    } catch {
      showToast('Could not rename track.');
    }
  };

  const handleAutoLabelTrack = async (resume: StoredResume) => {
    try {
      const response = await fetch('/api/resume/auto-label', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getGeminiRequestHeaders(byokSettings),
        },
        body: JSON.stringify({
          resumeText: resume.extractedText,
          filename: resume.filename,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        trackLabel?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.trackLabel) {
        throw new Error(data?.error || 'Could not auto-label resume.');
      }
      const updated = await updateResumeTrackLabel(resume.id, data.trackLabel);
      if (updated) {
        setResumes((prev) =>
          prev.map((item) => (item.id === resume.id ? updated : item)),
        );
        showToast(`Labeled as ${updated.trackLabel}`);
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Auto-label failed.',
      );
    }
  };

  const handleDeleteTrack = async (id: string) => {
    try {
      await deleteResumeTrack(id);
      setResumes((prev) => prev.filter((item) => item.id !== id));
      if (selectedResumeId === id) {
        const remaining = resumes.filter((item) => item.id !== id);
        setSelectedResumeId(remaining[0]?.id || '');
      }
      showToast('Removed resume track');
    } catch {
      showToast('Could not delete resume track.');
    }
  };

  const handleSelectScreenshotFile = async (file: File) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      showToast('Use a PNG, JPG, WebP, or GIF screenshot.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      showToast('Screenshot cannot exceed 6 MB.');
      return;
    }
    try {
      const base64 = await readFileAsBase64(file);
      if (screenshot?.previewUrl) {
        URL.revokeObjectURL(screenshot.previewUrl);
      }
      setScreenshot({
        base64,
        mimeType: file.type,
        previewUrl: URL.createObjectURL(file),
        name: file.name || 'screenshot.png',
      });
    } catch {
      showToast('Could not attach that screenshot.');
    }
  };

  const handleClearScreenshot = () => {
    if (screenshot?.previewUrl) {
      URL.revokeObjectURL(screenshot.previewUrl);
    }
    setScreenshot(null);
  };

  const handleConnectGmail = async (): Promise<boolean> => {
    setConnectingGmail(true);
    try {
      const { user } = await connectGmailWithGoogle();
      setGmailUserEmail(user.email || 'Connected');
      showToast(`Connected ${user.email || 'Gmail'} (send-only)`);
      return true;
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Could not connect Gmail. Try again.';
      if (!msg.toLowerCase().includes('popup-closed')) {
        showToast('Gmail sign-in cancelled or blocked.');
      }
      return false;
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleDisconnectGmail = async () => {
    await disconnectGmail();
    setGmailUserEmail(null);
    showToast('Disconnected Gmail');
  };

  const callDraftApi = async (options?: {
    tweakInstruction?: string;
    previousDraft?: {
      emailSubject: string;
      emailBody: string;
      linkedinDm: string;
    };
  }): Promise<DraftApplicationResult> => {
    if (resumes.length === 0 && !sampleMode) {
      throw new Error('Upload a resume PDF first.');
    }
    const useSampleResume = sampleMode && resumes.length === 0;
    const primaryResume = useSampleResume
      ? null
      : (resumes.find((r) => r.id === selectedResumeId) ?? resumes[0]);
    const urlMatch = jobInput.match(URL_EXTRACT_REGEX);
    const detectedUrl = urlMatch ? urlMatch[0].replace(/[.,;!?]+$/, '') : '';

    const resumeTracks = useSampleResume
      ? undefined
      : resumes.map((r) => ({
          id: r.id,
          trackLabel: r.trackLabel,
          filename: r.filename,
          summary: buildTrackSummary(r.extractedText),
        }));

    const response = await fetch('/api/draft-application', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getGeminiRequestHeaders(byokSettings),
      },
      body: JSON.stringify({
        resumeText: useSampleResume
          ? SAMPLE_RESUME_TEXT
          : (primaryResume?.extractedText ?? ''),
        jobText: jobInput.trim(),
        jobUrl: detectedUrl || undefined,
        imageBase64: screenshot?.base64,
        imageMimeType: screenshot?.mimeType,
        manualRecipientEmail: manualEmail.trim() || undefined,
        tonePreset,
        resumeTracks,
        tweakInstruction: options?.tweakInstruction,
        previousDraft: options?.previousDraft,
      }),
    });

    const data = (await response.json().catch(() => null)) as
      | (DraftApplicationResult & { error?: string })
      | null;

    if (!response.ok || !data || data.error) {
      throw new Error(
        data?.error || 'Could not draft the email right now. Please retry.',
      );
    }
    setActiveJobUrl(detectedUrl);
    return data;
  };

  const applyDraftToReview = (result: DraftApplicationResult) => {
    setDraft(result);

    const recommended =
      resumes.find((r) => r.id === result.recommendedResumeId) ?? resumes[0];
    setSelectedResumeId(recommended?.id || '');

    const primaryEmail =
      manualEmail.trim() || result.recipientEmails[0]?.email || '';
    const matchedCandidate = result.recipientEmails.find(
      (c) => c.email.toLowerCase() === primaryEmail.toLowerCase(),
    );

    setRecipients([
      {
        id: makeRecipientId(),
        email: primaryEmail,
        firstName: manualFirstName.trim(),
        sourceTag: matchedCandidate?.sourceTag,
      },
    ]);
    setSubject(result.emailSubject);
    setBody(result.emailBody);
    setView('review');
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setFindJobsOpen(false);
    }
  };

  const handleDraft = async () => {
    setComposerError(null);
    if (resumes.length === 0 && !sampleMode) {
      setComposerError('Upload a resume PDF first.');
      return;
    }
    if (!jobInput.trim() && !screenshot) {
      setComposerError('Paste a job link, post, or screenshot first.');
      return;
    }

    setDrafting(true);
    try {
      const result = await callDraftApi();
      applyDraftToReview(result);
    } catch (error) {
      if (sampleMode) {
        setActiveJobUrl('');
        applyDraftToReview(SAMPLE_FALLBACK_DRAFT);
      } else {
        setComposerError(
          error instanceof Error ? error.message : 'Draft failed. Please retry.',
        );
      }
    } finally {
      setDrafting(false);
    }
  };

  const handleRegenerate = async (tweakInstruction: string) => {
    if (!draft) return;
    setRegenerating(true);
    try {
      const result = await callDraftApi({
        tweakInstruction,
        previousDraft: {
          emailSubject: subject,
          emailBody: body,
          linkedinDm: draft.linkedinDm,
        },
      });
      setDraft(result);
      setSubject(result.emailSubject);
      setBody(result.emailBody);
      if (result.recommendedResumeId) {
        const exists = resumes.some((r) => r.id === result.recommendedResumeId);
        if (exists) setSelectedResumeId(result.recommendedResumeId);
      }
      showToast('Updated draft');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Could not regenerate draft.',
      );
    } finally {
      setRegenerating(false);
    }
  };

  const resetForNextApplication = () => {
    setSampleMode(false);
    setJobInput('');
    setManualEmail('');
    setManualFirstName('');
    setTonePreset('standard');
    handleClearScreenshot();
    setDraft(null);
    setRecipients([]);
    setSubject('');
    setBody('');
    setActiveJobUrl('');
    setComposerError(null);
    setToast(null);
    setView('composer');
  };

  const handleCompleteOrSkipTour = useCallback(() => {
    if (activeTour === 'home') markTourDone(TOUR_HOME_KEY);
    if (activeTour === 'review') markTourDone(TOUR_REVIEW_KEY);
    if (activeTour === 'history') markTourDone(TOUR_HISTORY_KEY);
    setActiveTour(null);
  }, [activeTour]);

  const handleComposerInteract = useCallback(() => {
    if (activeTour === 'home') {
      markTourDone(TOUR_HOME_KEY);
      setActiveTour(null);
    }
  }, [activeTour]);

  const handleTrySampleJob = useCallback(() => {
    if (activeTour === 'home') markTourDone(TOUR_HOME_KEY);
    setActiveTour(null);
    setHelpMenuOpen(false);
    setSettingsOpen(false);
    setSampleMode(true);
    setJobInput(SAMPLE_JOB_TEXT);
    setManualEmail('');
    setManualFirstName('');
    setTonePreset('standard');
    setComposerError(null);
    if (screenshot?.previewUrl) {
      URL.revokeObjectURL(screenshot.previewUrl);
    }
    setScreenshot(null);
    setView('composer');
    setComposerFocusTrigger((n) => n + 1);
  }, [activeTour, screenshot]);

  const handleFinishSample = () => {
    resetForNextApplication();
  };

  const handleReplayTour = () => {
    setHelpMenuOpen(false);
    setSettingsOpen(false);
    resetAllTours();
    setView('composer');
    setActiveTour('home');
  };

  const sendSingleEmailRequest = async (params: {
    token: string;
    to: string;
    subject: string;
    body: string;
    resume: StoredResume | null;
  }) => {
    const attachment = params.resume
      ? {
          filename: params.resume.filename,
          mimeType: params.resume.mimeType,
          base64: arrayBufferToBase64(params.resume.bytes),
        }
      : undefined;

    const response = await fetch('/api/gmail/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.token}`,
      },
      body: JSON.stringify({
        to: params.to,
        subject: params.subject,
        body: params.body,
        attachment,
      }),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
    } | null;

    if (response.status === 401) {
      clearGmailAccessToken();
      setGmailUserEmail(null);
      throw new Error(
        data?.error || 'Gmail session expired. Please reconnect and retry.',
      );
    }
    if (!response.ok || !data?.ok) {
      throw new Error(data?.error || 'Could not send email via Gmail.');
    }
  };

  const handleSendViaGmail = async () => {
    if (sampleMode || !draft) return;
    const token = getGmailAccessToken();
    if (!token) {
      showToast('Connect Gmail first to send directly.');
      return;
    }

    const targets = recipients.filter((r) => r.email.trim());
    if (targets.length === 0) return;

    const activeResume =
      resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;

    setSendingGmail(true);
    const sentLogs: SentRecipientLog[] = [];

    try {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        setSendProgress(
          targets.length > 1 ? `Sending ${i + 1} of ${targets.length}…` : 'Sending…',
        );

        const personalizedBody = personalizeEmailGreeting(
          body.trim(),
          target.firstName,
        );

        await sendSingleEmailRequest({
          token,
          to: target.email.trim(),
          subject: subject.trim(),
          body: personalizedBody,
          resume: activeResume,
        });

        sentLogs.push({
          email: target.email.trim(),
          sentAt: new Date().toISOString(),
          method: 'gmail_api',
        });

        if (i < targets.length - 1) {
          await wait(MULTI_SEND_DELAY_MS);
        }
      }

      const entry = createHistoryRecord({
        companyName: draft.companyName,
        companyUrl: activeJobUrl,
        roleTitle: draft.targetRole,
        recipientEmail: sentLogs[0]?.email || '',
        emailSubject: subject.trim(),
        emailBody: body.trim(),
        resumeId: activeResume?.id,
        resumeFilename: activeResume?.filename || 'resume.pdf',
        recipientsSent: sentLogs,
        status: 'Sent',
        notes: '',
        sentVia: 'gmail_api',
      });
      const next = [entry, ...history];
      setHistory(next);
      saveV3History(next);

      showToast(
        sentLogs.length > 1
          ? `Sent ${sentLogs.length} separate emails from your Gmail`
          : 'Sent from your Gmail · Check your Sent folder',
        'Send another',
        resetForNextApplication,
      );
    } catch (error) {
      if (sentLogs.length > 0) {
        const entry = createHistoryRecord({
          companyName: draft.companyName,
          companyUrl: activeJobUrl,
          roleTitle: draft.targetRole,
          recipientEmail: sentLogs[0].email,
          emailSubject: subject.trim(),
          emailBody: body.trim(),
          resumeId: activeResume?.id,
          resumeFilename: activeResume?.filename || 'resume.pdf',
          recipientsSent: sentLogs,
          status: 'Sent',
          notes: `Stopped after ${sentLogs.length}/${targets.length} sent.`,
          sentVia: 'gmail_api',
        });
        const next = [entry, ...history];
        setHistory(next);
        saveV3History(next);
      }
      showToast(
        error instanceof Error ? error.message : 'Failed to send via Gmail.',
      );
    } finally {
      setSendingGmail(false);
      setSendProgress(null);
    }
  };

  const handleOpenInGmail = () => {
    if (sampleMode || !draft) return;
    const target = recipients.find((r) => r.email.trim()) ?? recipients[0];
    const targetEmail = target?.email.trim() || '';
    const personalizedBody = personalizeEmailGreeting(
      body.trim(),
      target?.firstName,
    );
    const activeResume =
      resumes.find((r) => r.id === selectedResumeId) ?? resumes[0] ?? null;

    const url = buildV3GmailComposeUrl({
      to: targetEmail,
      subject,
      body: personalizedBody,
    });
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    const sentLogs: SentRecipientLog[] = targetEmail
      ? [
          {
            email: targetEmail,
            sentAt: new Date().toISOString(),
            method: 'gmail_compose',
          },
        ]
      : [];

    const entry = createHistoryRecord({
      companyName: draft.companyName,
      companyUrl: activeJobUrl,
      roleTitle: draft.targetRole,
      recipientEmail: targetEmail,
      emailSubject: subject.trim(),
      emailBody: body.trim(),
      resumeId: activeResume?.id,
      resumeFilename: activeResume?.filename || 'resume.pdf',
      recipientsSent: sentLogs,
      status: 'Drafted',
      notes: '',
      sentVia: 'gmail_compose',
    });
    const next = [entry, ...history];
    setHistory(next);
    saveV3History(next);

    showToast(
      `Opened Gmail draft — attach ${activeResume?.filename || 'your PDF'} before sending`,
    );
  };

  const handleResendFromHistory = async (params: {
    record: SentHistoryRecord;
    email: string;
    firstName: string;
    subject: string;
    body: string;
    resume: StoredResume | null;
    method: 'gmail_api' | 'gmail_compose';
  }): Promise<boolean> => {
    const cleanEmail = params.email.trim();
    const personalizedBody = personalizeEmailGreeting(
      params.body,
      params.firstName,
    );

    if (params.method === 'gmail_api') {
      const token = getGmailAccessToken();
      if (!token) {
        showToast('Connect Gmail first to send directly.');
        return false;
      }
      try {
        await sendSingleEmailRequest({
          token,
          to: cleanEmail,
          subject: params.subject,
          body: personalizedBody,
          resume: params.resume,
        });
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : 'Failed to send email.',
        );
        return false;
      }
    }

    const newLog: SentRecipientLog = {
      email: cleanEmail,
      sentAt: new Date().toISOString(),
      method: params.method,
    };

    const next = history.map((item) => {
      if (item.id !== params.record.id) return item;
      const existingLogs: SentRecipientLog[] =
        item.recipientsSent && item.recipientsSent.length > 0
          ? item.recipientsSent
          : item.recipientEmail
            ? [
                {
                  email: item.recipientEmail,
                  sentAt: item.createdAt,
                  method:
                    item.sentVia === 'gmail_compose'
                      ? 'gmail_compose'
                      : 'gmail_api',
                },
              ]
            : [];
      return {
        ...item,
        emailSubject: params.subject,
        emailBody: params.body,
        resumeId: params.resume?.id ?? item.resumeId,
        resumeFilename: params.resume?.filename ?? item.resumeFilename,
        status: params.method === 'gmail_api' ? 'Sent' : item.status,
        recipientsSent: [...existingLogs, newLog],
      };
    });
    setHistory(next);
    saveV3History(next);

    showToast(
      params.method === 'gmail_api'
        ? `Sent to ${cleanEmail}`
        : `Opened Gmail draft for ${cleanEmail}`,
    );
    return true;
  };

  const handleCopyDm = async () => {
    if (!draft?.linkedinDm) return;
    try {
      await navigator.clipboard.writeText(draft.linkedinDm);
    } catch {
      const temp = document.createElement('textarea');
      temp.value = draft.linkedinDm;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
    }
  };

  const handleOpenProModal = () => {
    const events = logFakeDoorOpened(
      draft?.companyName || 'Target Company',
      draft?.targetRole || 'Open Role',
    );
    setFakeDoorEvents(events);
    setProModalOpen(true);
  };

  const handleSubmitProSurvey = (
    priceChoice: FakeDoorPriceChoice,
    contact: string,
  ) => {
    const events = logFakeDoorSubmitted({
      company: draft?.companyName || 'Target Company',
      role: draft?.targetRole || 'Open Role',
      priceChoice,
      contact,
    });
    setFakeDoorEvents(events);
  };

  const handleUpdateStatus = (id: string, status: ApplicationV3Status) => {
    const next = history.map((item) =>
      item.id === id ? { ...item, status } : item,
    );
    setHistory(next);
    saveV3History(next);
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    const next = history.map((item) =>
      item.id === id ? { ...item, notes } : item,
    );
    setHistory(next);
    saveV3History(next);
  };

  const handleDeleteRecord = (id: string) => {
    const next = history.filter((item) => item.id !== id);
    setHistory(next);
    saveV3History(next);
  };

  const handleDraftLiveJob = (job: LiveJobItem) => {
    setSampleMode(false);
    setTonePreset('standard');
    setManualEmail('');
    setManualFirstName('');
    setJobInput(`${job.company} — ${job.title}\n${job.url}`);
    setComposerError(null);
    setView('composer');
    setComposerFocusTrigger((n) => n + 1);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setFindJobsOpen(false);
    }
  };

  const handleDraftCsvContact = (
    contact: CsvQueueContact,
    selectedTone: DraftTonePreset,
  ) => {
    setSampleMode(false);
    setTonePreset(selectedTone);
    setManualEmail(contact.email);
    setManualFirstName(contact.name.split(/\s+/)[0] || '');
    const contextLines = [
      `${contact.name} — ${contact.organization}`,
      contact.email ? `Email: ${contact.email}` : '',
      contact.note ? `Focus / Research / Role note: ${contact.note}` : '',
    ].filter(Boolean);
    setJobInput(contextLines.join('\n'));
    setComposerError(null);
    setView('composer');
    setComposerFocusTrigger((n) => n + 1);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setFindJobsOpen(false);
    }
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        history?: unknown;
        fakeDoorEvents?: unknown;
      };
      if (Array.isArray(parsed.history)) {
        const importedHistory = parsed.history as SentHistoryRecord[];
        setHistory(importedHistory);
        saveV3History(importedHistory);
      }
      if (Array.isArray(parsed.fakeDoorEvents)) {
        const importedEvents = parsed.fakeDoorEvents as FakeDoorEvent[];
        setFakeDoorEvents(importedEvents);
        localStorage.setItem(FAKE_DOOR_KEY, JSON.stringify(importedEvents));
      }
      showToast('Imported backup data');
    } catch {
      showToast('Could not read that JSON backup file.');
    }
  };

  const handleClearAllData = async () => {
    await clearAllResumes().catch(() => {});
    localStorage.removeItem(V3_HISTORY_KEY);
    localStorage.removeItem(FAKE_DOOR_KEY);
    clearByokSettings();
    setResumes([]);
    setCsvQueue([]);
    setHistory([]);
    setFakeDoorEvents([]);
    setByokSettings({ apiKey: '', model: DEFAULT_FREE_MODEL });
    resetForNextApplication();
    setConfirmClearOpen(false);
    showToast('Cleared local resumes, history, and settings');
  };

  const homeSteps = useMemo<TourStep[]>(
    () => [
      {
        id: 'resumes',
        targetSelector: '[data-tour="resumes-chip"]',
        title: 'Save your resumes once',
        body: 'Add PDFs for different domains (e.g., Data, ML, Product). They stay in your browser, and RoleFit picks the best match per post.',
      },
      {
        id: 'find-jobs',
        targetSelector: '[data-tour="find-jobs-panel"]',
        fallbackSelector: '[data-tour="find-jobs-toggle"]',
        title: 'Find a post fast',
        body: 'Browse hiring posts with emails or live startup roles, then click Use → to drop one straight into the box.',
      },
      {
        id: 'composer',
        targetSelector: '[data-tour="composer-card"]',
        title: 'Paste anything & draft',
        body: 'Drop a job link, LinkedIn/WhatsApp text, or Ctrl+V screenshot. No login needed to draft.',
        inlineActionLabel: 'Try a sample post',
        onInlineAction: handleTrySampleJob,
        primaryLabel: 'Got it',
      },
    ],
    [handleTrySampleJob],
  );

  const reviewSteps = useMemo<TourStep[]>(
    () => [
      {
        id: 'review-tip',
        targetSelector: '[data-tour="review-tip-target"]',
        title: 'Verify recipient & send',
        body: 'Check To: (green = from post, amber = guess). Send directly via send-only Gmail, or use Open in Gmail anytime.',
        primaryLabel: 'Got it',
      },
    ],
    [],
  );

  const historySteps = useMemo<TourStep[]>(
    () => [
      {
        id: 'history-tip',
        targetSelector: '[data-tour="history-tip-target"]',
        title: 'Track replies & re-send',
        body: 'Update statuses to track replies—and click Send to another email if you find a real recruiter address later.',
        primaryLabel: 'Got it',
      },
    ],
    [],
  );

  const activeTourSteps =
    activeTour === 'home'
      ? homeSteps
      : activeTour === 'review'
        ? reviewSteps
        : activeTour === 'history'
          ? historySteps
          : [];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#18181B] flex flex-col">
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) handleImportJsonFile(file);
          event.target.value = '';
        }}
      />

      {/* Minimal Borderless Top Bar (52px): RoleFit left | Find Jobs, History, Gmail, Settings right */}
      <header className="sticky top-0 z-30 h-[52px] w-full shrink-0 border-b border-[#E4E4E7]/70 bg-[#FAFAFA]/90 backdrop-blur-md px-5 sm:px-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView('composer')}
          className="inline-flex items-center gap-2 text-[15px] font-semibold tracking-[-0.025em] text-[#18181B] hover:opacity-80 transition-opacity"
        >
          <img
            src={rolefitIcon}
            alt="RoleFit"
            referrerPolicy="no-referrer"
            className="h-6 w-6 rounded-md object-cover shrink-0"
          />
          <span>RoleFit</span>
        </button>

        <nav className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            data-tour="find-jobs-toggle"
            onClick={() => {
              if (view === 'history') {
                setView(draft ? 'review' : 'composer');
                setFindJobsOpen(true);
                return;
              }
              setFindJobsOpen((prev) => !prev);
            }}
            aria-pressed={view !== 'history' && findJobsOpen}
            className={`rounded-full px-2.5 py-1 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              view !== 'history' && findJobsOpen
                ? 'bg-[#18181B] text-white'
                : 'text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]'
            }`}
          >
            Find Jobs
          </button>

          <button
            type="button"
            onClick={() =>
              setView((prev) => (prev === 'history' ? 'composer' : 'history'))
            }
            className={`rounded-full px-2.5 py-1 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
              view === 'history'
                ? 'bg-[#18181B] text-white'
                : 'text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B]'
            }`}
          >
            History
          </button>

          <TopBarGmailPill
            userEmail={gmailUserEmail}
            connecting={connectingGmail}
            onConnect={handleConnectGmail}
            onDisconnect={handleDisconnectGmail}
          />

          <div ref={helpMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setHelpMenuOpen((prev) => !prev)}
              aria-label="Help and guided tour"
              aria-expanded={helpMenuOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            {helpMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-44 rounded-xl border border-[#27272A] bg-[#18181B] p-1 text-white shadow-[0_12px_32px_rgba(0,0,0,0.28)] z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleReplayTour}
                  className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12.5px] text-[#E4E4E7] hover:bg-[#27272A] hover:text-white transition-colors"
                >
                  Replay tour
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleTrySampleJob}
                  className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-[12.5px] text-[#E4E4E7] hover:bg-[#27272A] hover:text-white transition-colors"
                >
                  Try a sample job
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#71717A] hover:bg-[#F4F4F5] hover:text-[#18181B] transition-colors"
          >
            <Settings className="h-4 w-4" />
          </button>
        </nav>
      </header>

      {/* Main Content: Split Layout for Composer/Review + Docked Right Find Jobs Panel */}
      <main className="flex min-h-[calc(100vh-52px)] flex-1">
        {view === 'history' ? (
          <div className="flex flex-1 flex-col min-w-0">
            <V3HistoryView
              history={history}
              fakeDoorEvents={fakeDoorEvents}
              resumes={resumes}
              gmailConnected={Boolean(gmailUserEmail)}
              connectingGmail={connectingGmail}
              onConnectGmail={handleConnectGmail}
              onBack={() => setView(draft ? 'review' : 'composer')}
              onUpdateStatus={handleUpdateStatus}
              onUpdateNotes={handleUpdateNotes}
              onDeleteRecord={handleDeleteRecord}
              onResendToEmail={handleResendFromHistory}
              onExportCsv={() => downloadHistoryCsv(history)}
            />
          </div>
        ) : (
          <>
            <div className="flex flex-1 flex-col min-w-0">
              {view === 'composer' && (
                <V3ComposerView
                  resumes={resumes}
                  parsingResume={parsingResume}
                  drafting={drafting}
                  errorMessage={composerError}
                  jobInput={jobInput}
                  manualEmail={manualEmail}
                  tonePreset={tonePreset}
                  screenshot={screenshot}
                  focusTrigger={composerFocusTrigger}
                  sampleMode={sampleMode}
                  onExitSampleMode={handleFinishSample}
                  onComposerInteract={handleComposerInteract}
                  onJobInputChange={setJobInput}
                  onManualEmailChange={setManualEmail}
                  onTonePresetChange={setTonePreset}
                  onUploadResume={handleUploadResume}
                  onRenameTrack={handleRenameTrack}
                  onAutoLabelTrack={handleAutoLabelTrack}
                  onDeleteTrack={handleDeleteTrack}
                  onSelectScreenshotFile={handleSelectScreenshotFile}
                  onClearScreenshot={handleClearScreenshot}
                  onDraft={handleDraft}
                />
              )}

              {view === 'review' && draft && (
                <V3ReviewView
                  draft={draft}
                  resumes={resumes}
                  selectedResumeId={selectedResumeId}
                  recipients={recipients}
                  subject={subject}
                  body={body}
                  sendingGmail={sendingGmail}
                  sendProgress={sendProgress}
                  regenerating={regenerating}
                  gmailConnected={Boolean(gmailUserEmail)}
                  connectingGmail={connectingGmail}
                  sampleMode={sampleMode}
                  onFinishSample={handleFinishSample}
                  onBack={() => setView('composer')}
                  onSelectedResumeChange={setSelectedResumeId}
                  onRecipientsChange={setRecipients}
                  onSubjectChange={setSubject}
                  onBodyChange={setBody}
                  onReplaceResumeFile={handleUploadResume}
                  onOpenProModal={handleOpenProModal}
                  onSendViaGmail={handleSendViaGmail}
                  onOpenInGmail={handleOpenInGmail}
                  onCopyDm={handleCopyDm}
                  onRegenerate={handleRegenerate}
                  onConnectGmail={handleConnectGmail}
                />
              )}
            </div>

            <V3FindJobsPanel
              open={findJobsOpen}
              primaryResumeText={resumes[0]?.extractedText || ''}
              csvQueue={csvQueue}
              onCsvQueueChange={setCsvQueue}
              onUseLiveJob={handleDraftLiveJob}
              onUseCsvContact={handleDraftCsvContact}
              onClose={() => setFindJobsOpen(false)}
            />
          </>
        )}
      </main>

      {/* Pro Fake-Door Modal */}
      {proModalOpen && (
        <ProFakeDoorModal
          companyName={draft?.companyName || 'this company'}
          targetRole={draft?.targetRole || 'this role'}
          topMatches={draft?.topMatches || []}
          onSubmit={handleSubmitProSurvey}
          onClose={() => setProModalOpen(false)}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <V3SettingsModal
          byokSettings={byokSettings}
          onChangeByok={setByokSettings}
          onExportJson={() => downloadV3BackupJson(history, fakeDoorEvents)}
          onExportCsv={() => downloadHistoryCsv(history)}
          onImportJsonClick={() => importInputRef.current?.click()}
          onClearAllClick={() => setConfirmClearOpen(true)}
          onReplayTour={handleReplayTour}
          onTrySample={handleTrySampleJob}
          onClose={() => setSettingsOpen(false)}
          onNotify={(msg) => showToast(msg)}
        />
      )}

      {/* Clear All Data Confirmation */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) setConfirmClearOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 backdrop-blur-[2px] p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E4E4E7] bg-white p-6 shadow-[0_20px_50px_rgba(0,0,0,0.12)] space-y-4">
            <h2 className="text-[15px] font-semibold text-[#18181B]">
              Clear all local data?
            </h2>
            <p className="text-[13px] text-[#71717A] leading-relaxed">
              This removes your saved resume tracks, application history, Pro
              interest logs, and optional API key from this browser.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-full border border-[#E4E4E7] px-3.5 py-1.5 text-[12.5px] font-medium text-[#18181B] hover:bg-[#F4F4F5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAllData}
                className="rounded-full bg-red-600 px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-red-700"
              >
                Clear data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-14 left-1/2 z-50 -translate-x-1/2 flex items-center gap-2.5 rounded-full border border-[#E4E4E7] bg-white px-4 py-2 text-[12.5px] font-medium text-[#18181B] shadow-[0_10px_30px_rgba(0,0,0,0.09)] max-w-[calc(100vw-2rem)]"
        >
          <Check className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
          <span className="truncate">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={toast.onAction}
              className="inline-flex items-center gap-1 rounded-full bg-[#18181B] px-2.5 py-0.5 text-[11.5px] font-medium text-white hover:bg-[#27272A] shrink-0"
            >
              <span>{toast.actionLabel}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="rounded-full p-0.5 text-[#A1A1AA] hover:text-[#18181B]"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
      {/* Guided Spotlight Tour */}
      <SpotlightTour
        steps={activeTourSteps}
        active={activeTour !== null && activeTourSteps.length > 0 && !settingsOpen && !proModalOpen && !confirmClearOpen}
        onComplete={handleCompleteOrSkipTour}
        onSkip={handleCompleteOrSkipTour}
      />
    </div>
  );
}

export default App;
