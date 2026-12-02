import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Play, Pause, Loader2, Folder, CornerDownLeft, Music } from 'lucide-react';
import type { Project, DbData, AudioState } from '../App';
import { STAGE_META, PRIORITY_META, normalizeStage, type TrackPriority } from '../types/production';

interface QuickSearchModalProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  dbData: DbData;
  currentAudio: AudioState | null;
  isPlaying: boolean;
  isAudioLoading: boolean;
  privacyMode: boolean;
  getProjectBounces: (project: Project) => { name: string; path: string; created: number }[];
  onSelectProject: (project: Project) => void;
  onTogglePlay: (audioPath: string, audioName: string, projectId: string) => void;
  onApplyToMainSearch: (query: string) => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  onClose,
  projects,
  dbData,
  currentAudio,
  isPlaying,
  isAudioLoading,
  privacyMode,
  getProjectBounces,
  onSelectProject,
  onTogglePlay,
  onApplyToMainSearch,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (!q) return true;
      const dbInfo = dbData.projects[p.id];
      const stage = normalizeStage(dbInfo?.status).toLowerCase();
      const priority = (dbInfo?.priority || '').toLowerCase();
      const key = (dbInfo?.key || p.detectedKey || '').toLowerCase();
      const bpmStr = p.bpm ? `${p.bpm} bpm ${p.bpm}bpm` : '';
      return (
        p.name.toLowerCase().includes(q) ||
        (p.topFolder || '').toLowerCase().includes(q) ||
        key.includes(q) ||
        bpmStr.includes(q) ||
        stage.includes(q) ||
        priority.includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (p.plugins || []).some((pl) => pl.toLowerCase().includes(q)) ||
        (p.wavFiles || []).some((w) => w.name.toLowerCase().includes(q)) ||
        (dbInfo?.notes || '').toLowerCase().includes(q) ||
        (dbInfo?.tasks || []).some((t) => t.text.toLowerCase().includes(q))
      );
    });
    return list.slice(0, 30);
  }, [projects, dbData.projects, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      onSelectProject(results[activeIndex]);
      onClose();
    }
  };

  return (
    <div
      className="quick-search-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: 'rgba(2, 6, 14, 0.65)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '11vh',
      }}
    >
      <div
        role="dialog"
        aria-label="Quick Song Finder"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{
          width: 'min(620px, 92vw)',
          background: 'var(--bg-panel)',
          backdropFilter: 'blur(24px) saturate(180%)',
          WebkitBackdropFilter: 'blur(24px) saturate(180%)',
          borderRadius: '16px',
          boxShadow: 'var(--shadow-elevated)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '72vh',
        }}
      >
        {/* Search Input Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderBottom: '1px solid var(--panel-border)',
          }}
        >
          <Search size={17} strokeWidth={2} color="var(--accent)" style={{ flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            aria-label="Quick find song"
            placeholder="Find a song by name, folder, BPM, key, tag, plugin, note, or task..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-main)',
              fontSize: '14px',
              lineHeight: 1.4,
            }}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear quick search"
              onClick={() => setQuery('')}
              className="sx-icon-btn"
              style={{ background: 'var(--overlay-1)' }}
            >
              <X size={13} strokeWidth={2} />
            </button>
          )}
          <kbd className="sx-kbd">ESC</kbd>
        </div>

        {/* Results List */}
        <div className="sx-scroll-fade-y" style={{ flex: 1, overflowY: 'auto', padding: '10px 8px 28px' }}>
          {results.length === 0 ? (
            <div
              style={{
                padding: '32px 16px',
                textAlign: 'center',
                color: 'var(--text-muted)',
                fontSize: '13px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Music size={22} style={{ opacity: 0.45 }} />
              <div>No songs matched &ldquo;{query}&rdquo;</div>
            </div>
          ) : (
            results.map((project, idx) => {
              const dbInfo = dbData.projects[project.id];
              const stage = normalizeStage(dbInfo?.status);
              const stageMeta = STAGE_META[stage];
              const priority = (dbInfo?.priority || 'none') as TrackPriority;
              const priorityMeta = PRIORITY_META[priority];
              const bounces = getProjectBounces(project);
              const latestBounce = bounces[0];
              const isThisPlaying =
                !!latestBounce &&
                currentAudio?.path === latestBounce.path &&
                (currentAudio?.projectId ? currentAudio.projectId === project.id : true) &&
                isPlaying;
              const isThisLoading =
                !!latestBounce &&
                currentAudio?.path === latestBounce.path &&
                (currentAudio?.projectId ? currentAudio.projectId === project.id : true) &&
                isAudioLoading;
              const isHighlighted = idx === activeIndex;

              return (
                <div
                  key={project.id}
                  role="button"
                  tabIndex={0}
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectProject(project);
                    onClose();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    background: isHighlighted ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'transparent',
                    border: `1px solid ${isHighlighted ? 'color-mix(in srgb, var(--accent) 45%, transparent)' : 'transparent'}`,
                    transition: 'background-color 120ms ease-out, border-color 120ms ease-out',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                    {latestBounce ? (
                      <button
                        type="button"
                        aria-label={isThisPlaying ? `Pause ${project.name}` : `Play ${project.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onTogglePlay(latestBounce.path, latestBounce.name, project.id);
                        }}
                        className="sx-icon-btn size-28"
                        style={{
                          border: isThisPlaying ? '1px solid var(--accent)' : '1px solid var(--panel-border)',
                          background: isThisPlaying ? 'var(--accent)' : 'var(--overlay-1)',
                          color: isThisPlaying ? 'var(--primary-foreground, #040910)' : 'var(--text-main)',
                        }}
                      >
                        {isThisLoading ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : isThisPlaying ? (
                          <Pause size={12} fill="currentColor" />
                        ) : (
                          <Play size={12} fill="currentColor" style={{ transform: 'translateX(1px)' }} />
                        )}
                      </button>
                    ) : (
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '50%',
                          background: 'var(--overlay-1)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'var(--text-muted)',
                          flexShrink: 0,
                          opacity: 0.45,
                        }}
                      >
                        <Music size={12} />
                      </div>
                    )}

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        className={privacyMode ? 'privacy-blur' : ''}
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: 'var(--text-main)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {project.name}
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          color: 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          marginTop: '2px',
                        }}
                      >
                        {project.topFolder && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <Folder size={10} style={{ flexShrink: 0 }} /> {project.topFolder}
                          </span>
                        )}
                        {project.bpm && <span style={{ fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{project.bpm} BPM</span>}
                        {(dbInfo?.key || project.detectedKey) && (
                          <span style={{ flexShrink: 0 }}>{dbInfo?.key || project.detectedKey}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {priority !== 'none' && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          height: '20px',
                          fontSize: '10px',
                          fontWeight: 600,
                          lineHeight: 1,
                          color: priorityMeta.color,
                          background: `color-mix(in srgb, ${priorityMeta.color} 14%, transparent)`,
                          padding: '0 7px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {priorityMeta.label}
                      </span>
                    )}
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        height: '20px',
                        fontSize: '10px',
                        fontWeight: 600,
                        lineHeight: 1,
                        color: stageMeta.color,
                        background: stageMeta.bg,
                        padding: '0 8px',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {stage}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '9px 14px',
            borderTop: '1px solid var(--panel-border)',
            background: 'var(--overlay-1)',
            fontSize: '11px',
            color: 'var(--text-muted)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <kbd className="sx-kbd"><CornerDownLeft size={10} /></kbd> Select track
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <kbd className="sx-kbd">↑↓</kbd> Navigate
            </span>
          </div>
          {query.trim() && (
            <button
              type="button"
              onClick={() => {
                onApplyToMainSearch(query);
                onClose();
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                cursor: 'pointer',
                fontSize: '11px',
                fontWeight: 600,
              }}
            >
              Filter all tracks by &ldquo;{query.trim()}&rdquo; →
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
