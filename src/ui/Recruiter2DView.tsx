import { useState } from 'react';
import {
  Award,
  Car,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  MapPin,
  Printer,
  Users,
} from 'lucide-react';
import { GitHubIcon, LinkedInIcon } from './BrandIcons';
import {
  LANDMARKS,
  OWNER_PROFILE,
  SKILLS_GROUPS,
} from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { soundEngine } from '../engine/SoundEngine';

export function Recruiter2DView() {
  const viewMode = useWorldStore((s) => s.viewMode);
  const setViewMode = useWorldStore((s) => s.setViewMode);
  const [copiedEmail, setCopiedEmail] = useState(false);

  if (viewMode !== '2d') return null;

  const projects = LANDMARKS.filter((l) => l.category === 'project');
  const dhaba = LANDMARKS.find((l) => l.id === 'dhaba-certs');
  const coffee = LANDMARKS.find((l) => l.id === 'coffee-leadership');

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(OWNER_PROFILE.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Ignore clipboard error cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#0B0F17] text-slate-100 print-only-full">
      {/* Top Sticky Action Bar */}
      <header className="no-print sticky top-0 z-10 bg-slate-950/85 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            <span className="font-display font-bold text-sm sm:text-base text-white">
              {OWNER_PROFILE.fullName} · 2D CV
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-xs font-mono-tech text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playUiChime();
                setViewMode('3d');
              }}
              className="flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2 text-xs sm:text-sm font-display font-bold text-white shadow-lg cursor-pointer"
            >
              <Car className="w-4 h-4" />
              <span>Return to 3D World</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Hero Bio */}
        <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-red-600/15 border border-red-500/30 px-3 py-1 text-xs font-mono-tech text-red-400">
                <span>AP 04 → NEEMRANA</span>
                <span>·</span>
                <span>OPEN FOR ROLES</span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-display font-bold text-white">
                {OWNER_PROFILE.fullName}
              </h1>
              <p className="mt-1 text-base text-slate-300 font-medium">
                {OWNER_PROFILE.tagline}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono-tech text-slate-400">
                <span className="flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-emerald-400" />
                  {OWNER_PROFILE.degree} · {OWNER_PROFILE.university}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-amber-400" />
                  Hometown: {OWNER_PROFILE.hometown}
                </span>
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-3.5 py-2 text-xs font-mono-tech text-white cursor-pointer"
              >
                {copiedEmail ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{OWNER_PROFILE.email}</span>
                  </>
                )}
              </button>
              <a
                href={OWNER_PROFILE.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl bg-white text-slate-950 hover:bg-slate-200 px-3.5 py-2 text-xs font-mono-tech font-bold"
              >
                <GitHubIcon className="w-3.5 h-3.5" />
                <span>{OWNER_PROFILE.githubHandle}</span>
              </a>
              <a
                href={OWNER_PROFILE.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 px-3.5 py-2 text-xs font-mono-tech font-bold text-white"
              >
                <LinkedInIcon className="w-3.5 h-3.5" />
                <span>LinkedIn</span>
              </a>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono-tech text-slate-400 mr-1">
              Target Roles:
            </span>
            {OWNER_PROFILE.targetRoles.map((role) => (
              <span
                key={role}
                className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/10 text-xs font-mono-tech text-slate-200"
              >
                {role}
              </span>
            ))}
          </div>
        </section>

        {/* Flagship Projects Grid */}
        <section>
          <h2 className="text-lg font-display font-bold text-white mb-4">
            Flagship Engineering Projects
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((p) => (
              <article
                key={p.id}
                className="rounded-2xl bg-white/[0.03] border border-white/10 p-5 flex flex-col justify-between gap-4 hover:border-white/25 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-mono-tech uppercase tracking-wider font-semibold"
                      style={{ color: p.accentColor }}
                    >
                      {p.zone}
                    </span>
                    <a
                      href={p.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="no-print text-xs font-mono-tech text-slate-400 hover:text-white flex items-center gap-1"
                    >
                      <GitHubIcon className="w-3.5 h-3.5" />
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <h3 className="mt-1.5 text-base font-display font-bold text-white">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{p.subtitle}</p>
                  <p className="mt-2.5 text-sm text-slate-200 leading-relaxed">
                    {p.summary}
                  </p>
                  <ul className="mt-3 space-y-1.5">
                    {p.highlights.map((h, i) => (
                      <li
                        key={i}
                        className="text-xs text-slate-300 leading-relaxed pl-3 border-l border-white/15"
                      >
                        {h}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                  {p.techStack.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded bg-white/8 text-[11px] font-mono-tech text-slate-200"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Technical Stack */}
        <section className="rounded-2xl bg-white/[0.03] border border-white/10 p-6">
          <h2 className="text-lg font-display font-bold text-white mb-4">
            Technical Stack
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {SKILLS_GROUPS.map((group) => (
              <div key={group.label}>
                <h3 className="text-xs font-mono-tech uppercase tracking-wider text-slate-400 mb-2">
                  {group.label}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <span
                      key={item}
                      className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/10 text-xs font-mono-tech text-slate-100"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Research, Certifications & Leadership */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-8">
          {dhaba && (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5">
              <div className="flex items-center gap-2 text-amber-400 text-xs font-mono-tech uppercase tracking-wider mb-2">
                <Award className="w-4 h-4" />
                <span>Research, Certifications & Analytics</span>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-200">
                {dhaba.highlights.map((h, i) => (
                  <li key={i} className="leading-relaxed">
                    • {h}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {coffee && (
            <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono-tech uppercase tracking-wider mb-2">
                <Users className="w-4 h-4" />
                <span>Campus Leadership & Athletics</span>
              </div>
              <ul className="space-y-2.5 text-sm text-slate-200">
                {coffee.highlights.map((h, i) => (
                  <li key={i} className="leading-relaxed">
                    • {h}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
