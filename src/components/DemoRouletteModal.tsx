import React, { useMemo, useState } from 'react';
import {
  Dices,
  Flame,
  Archive,
  SkipForward,
  Play,
  Pause,
  X,
  Loader2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Project, DbData, AudioState } from '../App';
import { STAGE_META, normalizeStage } from '../types/production';

interface DemoRouletteModalProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  dbData: DbData;
  currentAudio: AudioState | null;
  isPlaying: boolean;
  isAudioLoading: boolean;
  privacyMode: boolean;
  getProjectBounces: (project: Project) => { name: string; path: string; created: number }[];
  onTogglePlay: (audioPath: string, audioName: string, projectId: string) => void;
  onReviveProject: (projectId: string) => void;
  onArchiveProject: (projectId: string) => void;
}

export const DemoRouletteModal: React.FC<DemoRouletteModalProps> = ({
  open,
  onClose,
  projects,
  dbData,
  currentAudio,
  isPlaying,
  isAudioLoading,
  privacyMode,
  getProjectBounces,
  onTogglePlay,
  onReviveProject,
  onArchiveProject,
}) => {
  const [cursor, setCursor] = useState(0);
  const [triagedCount, setTriagedCount] = useState(0);

  // Forgotten candidates: Idea stage or >14d untouched, excluding Released & Archived, prioritizing those with bounces
  const candidates = useMemo(() => {
    const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const pool = projects.filter((p) => {
      const stage = normalizeStage(dbData.projects[p.id]?.status);
      if (stage === 'Released' || stage === 'Archived') return false;
      return stage === 'Idea' || p.lastModified < cutoff;
    });
    // Sort playable ones first, oldest first
    return [...pool].sort((a, b) => {
      const aHas = getProjectBounces(a).length > 0 ? 1 : 0;
      const bHas = getProjectBounces(b).length > 0 ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
      return a.lastModified - b.lastModified;
    });
  }, [projects, dbData.projects]);

  if (!open) return null;

  const current = candidates.length > 0 ? candidates[cursor % candidates.length] : null;
  const bounce = current ? getProjectBounces(current)[0] : null;
  const info = current ? dbData.projects[current.id] : undefined;
  const stage = normalizeStage(info?.status);
  const stageMeta = STAGE_META[stage];

  const isThisPlaying =
    !!current &&
    !!bounce &&
    currentAudio?.path === bounce.path &&
    (currentAudio?.projectId ? currentAudio.projectId === current.id : true) &&
    isPlaying;
  const isThisLoading =
    !!current &&
    !!bounce &&
    currentAudio?.path === bounce.path &&
    (currentAudio?.projectId ? currentAudio.projectId === current.id : true) &&
    isAudioLoading;

  const daysAgo = current ? Math.max(0, Math.floor((Date.now() - current.lastModified) / (1000 * 60 * 60 * 24))) : 0;

  const advance = () => {
    setCursor((c) => c + 1);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 210,
        background: 'rgba(2, 6, 14, 0.72)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        role="dialog"
        aria-label="Demo Roulette"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
        style={{
          width: 'min(520px, 94vw)',
          background: 'var(--bg-panel)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          borderRadius: '18px',
          boxShadow: 'var(--shadow-elevated)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 16px 14px 18px',
            borderBottom: '1px solid var(--panel-border)',
            background: 'var(--overlay-1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <Dices size={18} color="var(--accent)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>Demo Roulette</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
              • {candidates.length} in vault {triagedCount > 0 ? `• ${triagedCount} triaged` : ''}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close Demo Roulette"
            onClick={onClose}
            className="sx-icon-btn size-28"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        {current ? (
          <div style={{ padding: '24px 20px 20px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center', textAlign: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: '22px',
                  fontSize: '11px',
                  fontWeight: 700,
                  lineHeight: 1,
                  color: stageMeta.color,
                  background: stageMeta.bg,
                  padding: '0 9px',
                  borderRadius: '999px',
                }}
              >
                {stage}
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                <Clock size={11} /> Untouched {daysAgo}d
              </span>
              {current.bpm && <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>• {current.bpm} BPM</span>}
              {(info?.key || current.detectedKey) && (
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>• {info?.key || current.detectedKey}</span>
              )}
            </div>

            <div style={{ maxWidth: '100%' }}>
              <div
                className={privacyMode ? 'privacy-blur' : ''}
                style={{ fontSize: '22px', fontWeight: 800, lineHeight: 1.25, color: 'var(--text-main)', letterSpacing: '-0.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {current.name}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {current.topFolder || 'Root'} • {bounce ? bounce.name : 'No bounce exported yet'}
              </div>
            </div>

            {bounce ? (
              <Button
                className="button primary"
                aria-label={isThisPlaying ? 'Pause roulette track' : 'Play roulette track'}
                onClick={() => onTogglePlay(bounce.path, bounce.name, current.id)}
                style={{ height: '42px', padding: '0 24px 0 21px', borderRadius: '999px', gap: '8px', fontSize: '14px', justifyContent: 'center' }}
              >
                {isThisLoading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : isThisPlaying ? (
                  <Pause size={16} fill="currentColor" />
                ) : (
                  <Play size={16} fill="currentColor" style={{ transform: 'translateX(1px)' }} />
                )}
                {isThisPlaying ? 'Pause Preview' : 'Audition Track'}
              </Button>
            ) : (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontStyle: 'italic', padding: '6px 0' }}>
                No bounce found — revive to render or archive to clear clutter.
              </div>
            )}

            {/* Triage Actions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', width: '100%', marginTop: '6px' }}>
              <Button
                variant="secondary"
                aria-label="Archive track"
                onClick={() => {
                  onArchiveProject(current.id);
                  setTriagedCount((n) => n + 1);
                  advance();
                }}
                style={{ height: '36px', borderRadius: '10px', gap: '6px', padding: '0 12px 0 10px', justifyContent: 'center', color: 'var(--text-muted)' }}
              >
                <Archive size={14} /> Archive
              </Button>
              <Button
                variant="secondary"
                aria-label="Skip track"
                onClick={advance}
                style={{ height: '36px', borderRadius: '10px', gap: '6px', padding: '0 12px 0 10px', justifyContent: 'center' }}
              >
                <SkipForward size={14} /> Skip
              </Button>
              <Button
                className="button primary"
                aria-label="Revive to Focus"
                onClick={() => {
                  onReviveProject(current.id);
                  setTriagedCount((n) => n + 1);
                  advance();
                }}
                style={{ height: '36px', borderRadius: '10px', gap: '6px', padding: '0 12px 0 10px', justifyContent: 'center' }}
              >
                <Flame size={14} /> Revive
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
            <Sparkles size={28} color="var(--accent)" />
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)' }}>Vault is clean!</div>
            <div style={{ fontSize: '12px' }}>No forgotten Idea tracks left to triage.</div>
          </div>
        )}
      </div>
    </div>
  );
};
