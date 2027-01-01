import { useLayoutEffect, useRef } from 'react';
import { type MasterProfile, sanitizeExternalUrl } from '../types/profile';
import {
  ACCENT_COLORS,
  type AccentColorId,
  DENSITY_PRESETS,
  type DensityMode,
  type PageMeasurement,
  type TailoredResumeData,
  type TemplateId,
} from '../types/tailor';
import { FormattedText } from './FormattedText';

export const A4_WIDTH_PX = 794;
export const A4_HEIGHT_PX = 1122;

interface ResumeSheetProps {
  profile: MasterProfile;
  resume: TailoredResumeData;
  templateId: TemplateId;
  accentColor: AccentColorId;
  density: DensityMode;
  onMeasure?: (measurement: PageMeasurement) => void;
}

function shortLinkLabel(url: string, fallback: string): string {
  const cleaned = url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
  return cleaned || fallback;
}

function projectLinkLabel(url: string): string {
  if (/github\.com/i.test(url)) return '[GitHub]';
  return '[Link]';
}

export function ResumeSheet({
  profile,
  resume,
  templateId,
  accentColor,
  density,
  onMeasure,
}: ResumeSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  const preset = DENSITY_PRESETS[density];
  const accent = ACCENT_COLORS[accentColor];

  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el || !onMeasure) return;

    const report = () => {
      const naturalHeight = Math.ceil(el.getBoundingClientRect().height);
      const fillPct = Math.round((naturalHeight / A4_HEIGHT_PX) * 100);
      const overflowPx = Math.max(0, naturalHeight - A4_HEIGHT_PX);
      const status: PageMeasurement['status'] =
        naturalHeight > A4_HEIGHT_PX
          ? 'overflow'
          : fillPct < 82
            ? 'underfilled'
            : 'optimal';

      onMeasure({
        contentHeight: naturalHeight,
        pageHeight: A4_HEIGHT_PX,
        fillPct,
        overflowPx,
        status,
      });
    };

    report();

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => report())
        : null;
    observer?.observe(el);

    if (document.fonts?.ready) {
      document.fonts.ready.then(report).catch(() => {});
    }

    return () => {
      observer?.disconnect();
    };
  }, [profile, resume, templateId, accentColor, density, onMeasure]);

  const personal = profile.personal;
  const linkedinHref = sanitizeExternalUrl(personal.linkedin);
  const githubHref = sanitizeExternalUrl(personal.github);
  const portfolioHref = sanitizeExternalUrl(personal.portfolio);

  const contactItems: Array<{ label: string; href?: string | null }> = [
    personal.phone ? { label: personal.phone } : null,
    personal.email ? { label: personal.email, href: `mailto:${personal.email}` } : null,
    personal.location ? { label: personal.location } : null,
    personal.linkedin
      ? { label: shortLinkLabel(personal.linkedin, 'LinkedIn'), href: linkedinHref }
      : null,
    personal.github
      ? { label: shortLinkLabel(personal.github, 'GitHub'), href: githubHref }
      : null,
    personal.portfolio
      ? { label: shortLinkLabel(personal.portfolio, 'Portfolio'), href: portfolioHref }
      : null,
  ].filter(Boolean) as Array<{ label: string; href?: string | null }>;

  return (
    <div
      ref={sheetRef}
      className="rolefit-print-sheet relative bg-white text-[#18181B] border border-[#E4E4E7] shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_36px_rgba(0,0,0,0.05)] mx-auto box-border"
      style={{
        width: `${A4_WIDTH_PX}px`,
        minHeight: `${A4_HEIGHT_PX}px`,
        fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
        fontSize: `${preset.bodyPt}pt`,
        lineHeight: preset.lineHeight,
        color: '#18181b',
        hyphens: 'none',
      }}
    >
      {/* Subtle 1-page boundary guide (screen only) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 border-b border-dashed border-rose-300/80 print:hidden"
        style={{ top: `${A4_HEIGHT_PX}px` }}
      />

      <div ref={measureRef} className="w-full box-border">
        {templateId === 'classic-two-column' ? (
          /* ---------------- TEMPLATE 1: CLASSIC 2-COLUMN (65% / 35%) ---------------- */
          <div
            className="grid w-full box-border"
            style={{
              gridTemplateColumns: 'minmax(0, 65fr) minmax(0, 35fr)',
              columnGap: '18px',
              padding: `${preset.paddingY}px ${preset.paddingX}px`,
            }}
          >
            {/* LEFT COLUMN (65%) */}
            <div
              className="min-w-0"
              style={{
                overflowWrap: 'break-word',
                wordBreak: 'normal',
                hyphens: 'none',
              }}
            >
              {/* Name & Role Subtitle */}
              <header style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <h1
                  className="font-bold tracking-tight leading-tight text-neutral-950"
                  style={{
                    fontFamily: '"Inter", ui-sans-serif, sans-serif',
                    fontSize: `${preset.namePt}pt`,
                    color: accentColor === 'black' ? '#18181b' : accent.hex,
                  }}
                >
                  {personal.fullName || 'Your Name'}
                </h1>
                {(resume.headline || personal.roleSubtitle) && (
                  <p
                    className="font-medium mt-1"
                    style={{
                      fontSize: `${preset.bodyPt + 1}pt`,
                      color: '#374151',
                    }}
                  >
                    {resume.headline || personal.roleSubtitle}
                  </p>
                )}
              </header>

              {/* Summary */}
              {resume.summary && (
                <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                  <SectionHeading
                    title="Summary"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <p className="text-neutral-800 leading-snug">
                    <FormattedText text={resume.summary} />
                  </p>
                </section>
              )}

              {/* Experience */}
              {resume.experience.length > 0 && (
                <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                  <SectionHeading
                    title="Experience"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <div
                    className="flex flex-col"
                    style={{ gap: `${preset.itemGapPx}px` }}
                  >
                    {resume.experience.map((exp) => (
                      <article key={exp.id} className="min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="font-semibold text-neutral-950 min-w-0">
                            {exp.title}
                          </h3>
                          {exp.dates && (
                            <span
                              className="text-neutral-600 whitespace-nowrap shrink-0 tabular-nums"
                              style={{ fontSize: `${preset.smallPt}pt` }}
                            >
                              {exp.dates}
                            </span>
                          )}
                        </div>
                        <p
                          className="text-neutral-700 font-medium"
                          style={{ fontSize: `${preset.smallPt + 0.3}pt` }}
                        >
                          {exp.organization}
                        </p>
                        {exp.bullets.length > 0 && (
                          <ul
                            className="list-disc pl-4 mt-1 flex flex-col text-neutral-800"
                            style={{ gap: `${preset.bulletGapPx}px` }}
                          >
                            {exp.bullets.map((bullet, i) => (
                              <li key={i} className="min-w-0">
                                <FormattedText text={bullet} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* Projects */}
              {resume.projects.length > 0 && (
                <section>
                  <SectionHeading
                    title="Projects"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <div
                    className="flex flex-col"
                    style={{ gap: `${preset.itemGapPx}px` }}
                  >
                    {resume.projects.map((proj) => {
                      const href = sanitizeExternalUrl(proj.url);
                      return (
                        <article key={proj.id} className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <h3 className="font-semibold text-neutral-950">
                              {proj.name}
                            </h3>
                            {href && (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium underline decoration-neutral-400 underline-offset-2"
                                style={{
                                  fontSize: `${preset.smallPt}pt`,
                                  color: accent.hex,
                                }}
                              >
                                {projectLinkLabel(proj.url)}
                              </a>
                            )}
                          </div>
                          {proj.techStack.length > 0 && (
                            <p
                              className="text-neutral-600 mt-0.5"
                              style={{ fontSize: `${preset.smallPt}pt` }}
                            >
                              {proj.techStack.join(' · ')}
                            </p>
                          )}
                          {proj.bullets.length > 0 && (
                            <ul
                              className="list-disc pl-4 mt-1 flex flex-col text-neutral-800"
                              style={{ gap: `${preset.bulletGapPx}px` }}
                            >
                              {proj.bullets.map((bullet, i) => (
                                <li key={i} className="min-w-0">
                                  <FormattedText text={bullet} />
                                </li>
                              ))}
                            </ul>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* RIGHT COLUMN (35%) */}
            <aside
              className="min-w-0"
              style={{
                overflowWrap: 'break-word',
                wordBreak: 'normal',
                hyphens: 'none',
                borderLeft: '1px solid #e5e7eb',
                paddingLeft: '14px',
              }}
            >
              {/* Contact */}
              {contactItems.length > 0 && (
                <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                  <SectionHeading
                    title="Contact"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <ul
                    className="flex flex-col text-neutral-800"
                    style={{
                      fontSize: `${preset.smallPt}pt`,
                      gap: '3px',
                    }}
                  >
                    {contactItems.map((item, idx) => (
                      <li key={idx} className="min-w-0 break-all">
                        {item.href ? (
                          <a
                            href={item.href}
                            target={item.href.startsWith('mailto:') ? undefined : '_blank'}
                            rel={item.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                            className="hover:underline text-neutral-800"
                          >
                            {item.label}
                          </a>
                        ) : (
                          item.label
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Education */}
              {resume.education.length > 0 && (
                <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                  <SectionHeading
                    title="Education"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <div
                    className="flex flex-col"
                    style={{ gap: `${preset.itemGapPx + 1}px` }}
                  >
                    {resume.education.map((edu) => (
                      <div key={edu.id} className="min-w-0">
                        <p className="font-semibold text-neutral-950 leading-snug">
                          {edu.degree}
                        </p>
                        <p
                          className="text-neutral-700 leading-snug"
                          style={{ fontSize: `${preset.smallPt}pt` }}
                        >
                          {edu.institution}
                        </p>
                        {(edu.dates || edu.score) && (
                          <p
                            className="text-neutral-600 mt-0.5 tabular-nums"
                            style={{ fontSize: `${preset.smallPt - 0.2}pt` }}
                          >
                            {[edu.dates, edu.score].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {edu.details && (
                          <p
                            className="text-neutral-700 mt-0.5 leading-snug"
                            style={{ fontSize: `${preset.smallPt - 0.3}pt` }}
                          >
                            {edu.details}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Skills */}
              {resume.skills.length > 0 && (
                <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                  <SectionHeading
                    title="Skills"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <div
                    className="flex flex-col"
                    style={{
                      gap: '6px',
                      fontSize: `${preset.smallPt}pt`,
                    }}
                  >
                    {resume.skills.map((group, idx) => (
                      <div key={`${group.category}-${idx}`} className="min-w-0">
                        <p className="font-semibold text-neutral-950">
                          {group.category}
                        </p>
                        <p className="text-neutral-700 leading-snug">
                          {group.items.join(', ')}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Leadership */}
              {resume.leadership.length > 0 && (
                <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                  <SectionHeading
                    title="Leadership"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <ul
                    className="list-disc pl-3.5 flex flex-col text-neutral-800"
                    style={{
                      fontSize: `${preset.smallPt}pt`,
                      gap: `${preset.bulletGapPx}px`,
                    }}
                  >
                    {resume.leadership.map((item, idx) => (
                      <li key={idx} className="min-w-0 leading-snug">
                        <FormattedText text={item} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Achievements */}
              {resume.achievements.length > 0 && (
                <section>
                  <SectionHeading
                    title="Achievements"
                    fontPt={preset.headingPt}
                    accentHex={accent.hex}
                    ruleHex={accent.ruleHex}
                  />
                  <ul
                    className="list-disc pl-3.5 flex flex-col text-neutral-800"
                    style={{
                      fontSize: `${preset.smallPt}pt`,
                      gap: `${preset.bulletGapPx}px`,
                    }}
                  >
                    {resume.achievements.map((item, idx) => (
                      <li key={idx} className="min-w-0 leading-snug">
                        <FormattedText text={item} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>
          </div>
        ) : (
          /* ---------------- TEMPLATE 2: ATS SINGLE-COLUMN (JAKE'S RESUME STYLE) ---------------- */
          <div
            className="w-full box-border"
            style={{
              padding: `${preset.paddingY}px ${preset.paddingX}px`,
              overflowWrap: 'break-word',
              hyphens: 'none',
            }}
          >
            {/* Header */}
            <header
              className="text-center pb-2"
              style={{
                marginBottom: `${preset.sectionGapPx - 2}px`,
                borderBottom: `1.5px solid ${accent.ruleHex}`,
              }}
            >
              <h1
                className="font-bold tracking-tight"
                style={{
                  fontFamily: '"Inter", ui-sans-serif, sans-serif',
                  fontSize: `${preset.namePt}pt`,
                  color: accentColor === 'black' ? '#18181b' : accent.hex,
                }}
              >
                {personal.fullName || 'Your Name'}
              </h1>
              {(resume.headline || personal.roleSubtitle) && (
                <p
                  className="font-medium text-neutral-700 mt-0.5"
                  style={{ fontSize: `${preset.bodyPt + 0.5}pt` }}
                >
                  {resume.headline || personal.roleSubtitle}
                </p>
              )}
              {contactItems.length > 0 && (
                <p
                  className="mt-1.5 text-neutral-700 flex flex-wrap justify-center gap-x-2 gap-y-0.5"
                  style={{ fontSize: `${preset.smallPt}pt` }}
                >
                  {contactItems.map((item, idx) => (
                    <span key={idx} className="inline-flex items-center gap-2">
                      {idx > 0 && <span aria-hidden="true">|</span>}
                      {item.href ? (
                        <a
                          href={item.href}
                          target={item.href.startsWith('mailto:') ? undefined : '_blank'}
                          rel={item.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                          className="hover:underline text-neutral-800"
                        >
                          {item.label}
                        </a>
                      ) : (
                        item.label
                      )}
                    </span>
                  ))}
                </p>
              )}
            </header>

            {/* Summary */}
            {resume.summary && (
              <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <SectionHeading
                  title="Summary"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <p className="text-neutral-800 leading-snug">
                  <FormattedText text={resume.summary} />
                </p>
              </section>
            )}

            {/* Experience */}
            {resume.experience.length > 0 && (
              <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <SectionHeading
                  title="Experience"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <div
                  className="flex flex-col"
                  style={{ gap: `${preset.itemGapPx}px` }}
                >
                  {resume.experience.map((exp) => (
                    <article key={exp.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-semibold text-neutral-950">
                          {exp.title}{' '}
                          <span className="font-normal text-neutral-700">
                            · {exp.organization}
                          </span>
                        </h3>
                        {exp.dates && (
                          <span
                            className="text-neutral-700 tabular-nums shrink-0"
                            style={{ fontSize: `${preset.smallPt}pt` }}
                          >
                            {exp.dates}
                          </span>
                        )}
                      </div>
                      {exp.bullets.length > 0 && (
                        <ul
                          className="list-disc pl-4 mt-1 flex flex-col text-neutral-800"
                          style={{ gap: `${preset.bulletGapPx}px` }}
                        >
                          {exp.bullets.map((b, i) => (
                            <li key={i}>
                              <FormattedText text={b} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Projects */}
            {resume.projects.length > 0 && (
              <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <SectionHeading
                  title="Projects"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <div
                  className="flex flex-col"
                  style={{ gap: `${preset.itemGapPx}px` }}
                >
                  {resume.projects.map((proj) => {
                    const href = sanitizeExternalUrl(proj.url);
                    return (
                      <article key={proj.id}>
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <h3 className="font-semibold text-neutral-950">
                              {proj.name}
                            </h3>
                            {proj.techStack.length > 0 && (
                              <span
                                className="text-neutral-600"
                                style={{ fontSize: `${preset.smallPt}pt` }}
                              >
                                | {proj.techStack.join(', ')}
                              </span>
                            )}
                          </div>
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline decoration-neutral-400 underline-offset-2 shrink-0"
                              style={{
                                fontSize: `${preset.smallPt}pt`,
                                color: accent.hex,
                              }}
                            >
                              {projectLinkLabel(proj.url)}
                            </a>
                          )}
                        </div>
                        {proj.bullets.length > 0 && (
                          <ul
                            className="list-disc pl-4 mt-1 flex flex-col text-neutral-800"
                            style={{ gap: `${preset.bulletGapPx}px` }}
                          >
                            {proj.bullets.map((b, i) => (
                              <li key={i}>
                                <FormattedText text={b} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Skills */}
            {resume.skills.length > 0 && (
              <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <SectionHeading
                  title="Technical & Business Skills"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <ul
                  className="flex flex-col text-neutral-800"
                  style={{ gap: '2.5px' }}
                >
                  {resume.skills.map((group, idx) => (
                    <li key={`${group.category}-${idx}`}>
                      <strong className="font-semibold text-neutral-950">
                        {group.category}:
                      </strong>{' '}
                      {group.items.join(', ')}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Education */}
            {resume.education.length > 0 && (
              <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <SectionHeading
                  title="Education"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <div
                  className="flex flex-col"
                  style={{ gap: `${preset.bulletGapPx + 3}px` }}
                >
                  {resume.education.map((edu) => (
                    <div key={edu.id}>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold text-neutral-950">
                          {edu.degree}{' '}
                          <span className="font-normal text-neutral-700">
                            · {edu.institution}
                          </span>
                        </p>
                        <span
                          className="text-neutral-700 tabular-nums shrink-0"
                          style={{ fontSize: `${preset.smallPt}pt` }}
                        >
                          {[edu.dates, edu.score].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                      {edu.details && (
                        <p
                          className="text-neutral-700 mt-0.5"
                          style={{ fontSize: `${preset.smallPt}pt` }}
                        >
                          {edu.details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Leadership */}
            {resume.leadership.length > 0 && (
              <section style={{ marginBottom: `${preset.sectionGapPx}px` }}>
                <SectionHeading
                  title="Leadership"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <ul
                  className="list-disc pl-4 flex flex-col text-neutral-800"
                  style={{ gap: `${preset.bulletGapPx}px` }}
                >
                  {resume.leadership.map((item, idx) => (
                    <li key={idx}>
                      <FormattedText text={item} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Achievements */}
            {resume.achievements.length > 0 && (
              <section>
                <SectionHeading
                  title="Achievements"
                  fontPt={preset.headingPt}
                  accentHex={accent.hex}
                  ruleHex={accent.ruleHex}
                />
                <ul
                  className="list-disc pl-4 flex flex-col text-neutral-800"
                  style={{ gap: `${preset.bulletGapPx}px` }}
                >
                  {resume.achievements.map((item, idx) => (
                    <li key={idx}>
                      <FormattedText text={item} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SectionHeading({
  title,
  fontPt,
  accentHex,
  ruleHex,
}: {
  title: string;
  fontPt: number;
  accentHex: string;
  ruleHex: string;
}) {
  return (
    <h2
      className="font-bold uppercase tracking-[0.06em] pb-0.5 mb-1.5"
      style={{
        fontFamily: '"Inter", ui-sans-serif, sans-serif',
        fontSize: `${fontPt}pt`,
        color: accentHex,
        borderBottom: `1px solid ${ruleHex}`,
      }}
    >
      {title}
    </h2>
  );
}
