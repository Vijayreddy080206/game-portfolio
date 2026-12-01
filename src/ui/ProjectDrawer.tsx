import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import { GitHubIcon, LinkedInIcon } from './BrandIcons';
import { LANDMARKS, OWNER_PROFILE } from '../data/journeyData';
import { useWorldStore } from '../store/useWorldStore';
import { clearDriveInput } from '../engine/inputState';

export function ProjectDrawer() {
  const openDrawerId = useWorldStore((s) => s.openDrawerId);
  const closeDrawer = useWorldStore((s) => s.closeDrawer);
  const setViewMode = useWorldStore((s) => s.setViewMode);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const landmark = openDrawerId
    ? LANDMARKS.find((l) => l.id === openDrawerId)
    : null;

  useEffect(() => {
    setCopiedEmail(false);
  }, [openDrawerId]);

  if (!landmark) return null;

  const handleClose = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    clearDriveInput();
    closeDrawer();
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(OWNER_PROFILE.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex justify-end pointer-events-auto">
      {/* Subtle click-away backdrop */}
      <div
        className="flex-1 bg-slate-950/35 backdrop-blur-[2px]"
        onClick={handleClose}
      />

      {/* Frosted-Glass Slide-Over Drawer */}
      <aside className="relative w-full max-w-md h-full bg-slate-950/88 backdrop-blur-xl border-l border-white/15 shadow-2xl flex flex-col overflow-hidden">
        {/* Accent top bar */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: landmark.accentColor }}
        />

        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/10 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-wider text-slate-400">
              <MapPin className="w-3.5 h-3.5" style={{ color: landmark.accentColor }} />
              <span>{landmark.zone}</span>
            </div>
            <h2 className="mt-1.5 text-xl font-display font-bold text-white leading-tight">
              {landmark.title}
            </h2>
            <p className="mt-1 text-sm text-slate-300">{landmark.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {landmark.metrics.map((m) => (
              <div
                key={m}
                className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-center"
              >
                <span className="text-[11px] font-mono-tech font-semibold text-slate-100 leading-tight block">
                  {m}
                </span>
              </div>
            ))}
          </div>

          {/* Summary */}
          <div>
            <h3 className="text-xs font-mono-tech uppercase tracking-wider text-slate-400 mb-2">
              Overview
            </h3>
            <p className="text-sm text-slate-200 leading-relaxed">{landmark.summary}</p>
          </div>

          {/* Key Highlights */}
          <div>
            <h3 className="text-xs font-mono-tech uppercase tracking-wider text-slate-400 mb-2.5">
              Highlights & Engineering Impact
            </h3>
            <ul className="space-y-2.5">
              {landmark.highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200">
                  <Sparkles
                    className="w-4 h-4 mt-0.5 shrink-0"
                    style={{ color: landmark.accentColor }}
                  />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tech Stack */}
          <div>
            <h3 className="text-xs font-mono-tech uppercase tracking-wider text-slate-400 mb-2.5">
              Stack & Credentials
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {landmark.techStack.map((tech) => (
                <span
                  key={tech}
                  className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12 text-xs font-mono-tech text-slate-100"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>

          {/* Finale Contact Actions */}
          {landmark.category === 'finale' && (
            <div className="rounded-2xl bg-emerald-950/35 border border-emerald-500/30 p-4 space-y-3">
              <div className="text-xs font-mono-tech uppercase tracking-wider text-emerald-300 font-bold">
                Direct Contact · {OWNER_PROFILE.fullName}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-2 text-xs font-mono-tech text-white cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied Email!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Email</span>
                    </>
                  )}
                </button>
                <a
                  href={OWNER_PROFILE.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-sky-600/80 hover:bg-sky-500 px-3 py-2 text-xs font-mono-tech text-white"
                >
                  <LinkedInIcon className="w-3.5 h-3.5" />
                  <span>LinkedIn</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    setViewMode('2d');
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-mono-tech font-bold text-white cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Open 2D CV / PDF</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-white/10 bg-slate-950/90 flex items-center justify-between gap-3">
          <a
            href={landmark.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2.5 text-xs font-mono-tech font-semibold text-white transition-colors"
          >
            <GitHubIcon className="w-4 h-4" />
            <span>GitHub Profile</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>

          <button
            type="button"
            onClick={handleClose}
            className="flex-1 rounded-xl bg-red-600 hover:bg-red-500 text-white px-4 py-2.5 text-xs font-display font-bold tracking-wide transition-colors cursor-pointer"
          >
            Keep Driving [ESC]
          </button>
        </div>
      </aside>
    </div>
  );
}
