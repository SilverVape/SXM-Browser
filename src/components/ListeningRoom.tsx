import React, { useMemo, useState } from 'react';
import {
  Headphones,
  Heart,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ExternalLink,
  MessageSquarePlus,
  MessageSquare,
  CheckSquare,
  Trash2,
  Loader2,
  Disc3,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePlayerTimeStore } from '../store';
import type { Project, DbData, AudioState, AudioMarker } from '../App';
import {
  PRODUCTION_STAGES,
  STAGE_META,
  normalizeStage,
  type ProductionStage,
} from '../types/production';

interface ListeningRoomProps {
  projects: Project[];
  dbData: DbData;
  currentAudio: AudioState | null;
  isPlaying: boolean;
  isAudioLoading: boolean;
  privacyMode: boolean;
  getProjectBounces: (project: Project) => { name: string; path: string; created: number }[];
  onTogglePlay: (audioPath: string, audioName: string, projectId: string) => void;
  onSelectProject: (project: Project) => void;
  onToggleHeart: (projectId: string) => void;
  onChangeStage: (projectId: string, stage: ProductionStage) => void;
  onOpenInDaw: (project: Project) => void;
  onSeekTo: (timeSeconds: number) => void;
  onAddWaveformComment: (projectId: string, audioPath: string, time: number, text: string, alsoAddTask: boolean) => void;
  onDeleteWaveformComment: (projectId: string, audioPath: string, markerIndex: number) => void;
  onConvertCommentToTask: (projectId: string, marker: AudioMarker) => void;
}

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

type RoomFilter = 'loved' | 'focus' | 'all';

export const ListeningRoom: React.FC<ListeningRoomProps> = ({
  projects,
  dbData,
  currentAudio,
  isPlaying,
  isAudioLoading,
  privacyMode,
  getProjectBounces,
  onTogglePlay,
  onSelectProject,
  onToggleHeart,
  onChangeStage,
  onOpenInDaw,
  onSeekTo,
  onAddWaveformComment,
  onDeleteWaveformComment,
  onConvertCommentToTask,
}) => {
  const audioTime = usePlayerTimeStore((s) => s.audioTime);

  // Default to 'loved' if the user has hearted playable tracks, else 'focus' if any, else 'all'
  const playableProjects = useMemo(
    () => projects.filter((p) => getProjectBounces(p).length > 0),
    [projects, dbData.projects]
  );

  const lovedCount = useMemo(
    () => playableProjects.filter((p) => dbData.projects[p.id]?.heart).length,
    [playableProjects, dbData.projects]
  );

  const focusCount = useMemo(
    () =>
      playableProjects.filter((p) =>
        ['Arrangement', 'Mixing', 'Mastering'].includes(normalizeStage(dbData.projects[p.id]?.status))
      ).length,
    [playableProjects, dbData.projects]
  );

  const [filter, setFilter] = useState<RoomFilter>(() => {
    if (lovedCount > 0) return 'loved';
    if (focusCount > 0) return 'focus';
    return 'all';
  });

  const [quickComment, setQuickComment] = useState('');
  const [alsoCreateTask, setAlsoCreateTask] = useState(true);

  const queue = useMemo(() => {
    if (filter === 'loved') return playableProjects.filter((p) => dbData.projects[p.id]?.heart);
    if (filter === 'focus') {
      return playableProjects.filter((p) =>
        ['Arrangement', 'Mixing', 'Mastering'].includes(normalizeStage(dbData.projects[p.id]?.status))
      );
    }
    return playableProjects;
  }, [playableProjects, filter, dbData.projects]);

  const activeProject = useMemo(() => {
    if (currentAudio?.projectId) {
      const byId = queue.find((p) => p.id === currentAudio.projectId) || projects.find((p) => p.id === currentAudio.projectId);
      if (byId) return byId;
    }
    if (currentAudio?.path) {
      const byPath = queue.find((p) => getProjectBounces(p).some((b) => b.path === currentAudio.path));
      if (byPath) return byPath;
    }
    return queue[0] || null;
  }, [currentAudio, queue, projects, dbData.projects]);

  const activeBounce = activeProject ? getProjectBounces(activeProject)[0] : null;
  const activeAudioPath =
    activeProject && currentAudio?.projectId === activeProject.id
      ? currentAudio.path
      : activeBounce?.path || null;

  const isActivePlaying =
    !!activeProject &&
    !!activeAudioPath &&
    currentAudio?.path === activeAudioPath &&
    isPlaying;

  const isActiveLoading =
    !!activeProject &&
    !!activeAudioPath &&
    currentAudio?.path === activeAudioPath &&
    isAudioLoading;

  const activeDbInfo = activeProject ? dbData.projects[activeProject.id] : undefined;
  const activeStage = normalizeStage(activeDbInfo?.status);
  const activeStageMeta = STAGE_META[activeStage];

  const activeMarkers: AudioMarker[] = useMemo(() => {
    if (!activeProject || !activeAudioPath) return [];
    const list = activeDbInfo?.markers?.[activeAudioPath] || [];
    return [...list].sort((a, b) => a.time - b.time);
  }, [activeProject, activeAudioPath, activeDbInfo?.markers]);

  const playOffset = (delta: number) => {
    if (queue.length === 0) return;
    const idx = activeProject ? queue.findIndex((p) => p.id === activeProject.id) : -1;
    const nextIdx = idx === -1 ? 0 : (idx + delta + queue.length) % queue.length;
    const nextProj = queue[nextIdx];
    const bounce = getProjectBounces(nextProj)[0];
    if (bounce) {
      onTogglePlay(bounce.path, bounce.name, nextProj.id);
    }
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !activeAudioPath || !quickComment.trim()) return;
    const stamp = currentAudio?.path === activeAudioPath ? audioTime : 0;
    onAddWaveformComment(activeProject.id, activeAudioPath, stamp, quickComment.trim(), alsoCreateTask);
    setQuickComment('');
  };

  return (
    <div
      className="listening-room"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        height: '100%',
        overflowY: 'auto',
        padding: '4px 4px 20px',
      }}
    >
      {/* Header & Filter Pills */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '10px',
              background: 'color-mix(in srgb, var(--accent) 16%, transparent)',
              border: '1px solid color-mix(in srgb, var(--accent) 40%, transparent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent)',
            }}
          >
            <Headphones size={18} />
          </div>
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-main)' }}>
              Listening Room
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Distraction-free playback for the tracks you love and want to finish. Right-click the waveform below to pin comments.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'loved', label: `Loved (${lovedCount})` },
              { id: 'focus', label: `Focus Pipeline (${focusCount})` },
              { id: 'all', label: `All Bounces (${playableProjects.length})` },
            ] as const
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-label={`Filter ${pill.id}`}
                aria-pressed={active}
                onClick={() => setFilter(pill.id)}
                className="sx-pill"
                style={{
                  height: '28px',
                  padding: '0 12px',
                  fontSize: '12px',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--panel-border)'}`,
                  background: active ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'var(--overlay-1)',
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Now-Playing Stage */}
      {activeProject ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(260px, 1.35fr) minmax(260px, 1fr)',
            gap: '16px',
            alignItems: 'stretch',
          }}
        >
          {/* Left: Cover + Controls */}
          <div
            className="sx-surface"
            style={{
              position: 'relative',
              borderRadius: '18px',
              overflow: 'hidden',
              background:
                'radial-gradient(circle at 18% 20%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 60%), var(--overlay-1)',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              {/* Cover Art / Vinyl Placeholder */}
              <div
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: '10px',
                  overflow: 'hidden',
                  flexShrink: 0,
                  background: 'var(--overlay-2)',
                  boxShadow: '0 8px 22px rgba(0, 0, 0, 0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                {activeProject.moodboardImages && activeProject.moodboardImages.length > 0 ? (
                  <img
                    src={`file://${activeProject.moodboardImages[0]}`}
                    alt={activeProject.name}
                    className="sx-img-outline"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '10px' }}
                  />
                ) : (
                  <Disc3
                    size={42}
                    color="var(--accent)"
                    className={isActivePlaying ? 'animate-spin' : ''}
                    style={{ opacity: 0.85, animationDuration: '6s' }}
                  />
                )}
              </div>

              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  <select
                    aria-label="Listening Room track stage"
                    value={activeStage}
                    onChange={(e) => onChangeStage(activeProject.id, e.target.value as ProductionStage)}
                    style={{
                      height: '22px',
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '0 8px',
                      borderRadius: '999px',
                      border: `1px solid ${activeStageMeta.color}`,
                      background: activeStageMeta.bg,
                      color: activeStageMeta.color,
                      cursor: 'pointer',
                    }}
                  >
                    {PRODUCTION_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {activeProject.bpm && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', height: '22px', fontSize: '11px', color: 'var(--text-muted)', background: 'var(--overlay-2)', padding: '0 8px', borderRadius: '999px', fontVariantNumeric: 'tabular-nums' }}>
                      {activeProject.bpm} BPM
                    </span>
                  )}
                  {(activeDbInfo?.key || activeProject.detectedKey) && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', height: '22px', fontSize: '11px', color: 'var(--text-muted)', background: 'var(--overlay-2)', padding: '0 8px', borderRadius: '999px' }}>
                      {activeDbInfo?.key || activeProject.detectedKey}
                    </span>
                  )}
                  {typeof activeProject.detectedLufs === 'number' && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', height: '22px', fontSize: '11px', color: 'var(--text-muted)', background: 'var(--overlay-2)', padding: '0 8px', borderRadius: '999px', fontVariantNumeric: 'tabular-nums' }}>
                      {activeProject.detectedLufs.toFixed(1)} LUFS
                    </span>
                  )}
                </div>

                <div
                  className={privacyMode ? 'privacy-blur' : ''}
                  style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    lineHeight: 1.25,
                    color: 'var(--text-main)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeProject.name}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeProject.topFolder || 'Root'} • {activeBounce?.name || 'No bounce'}
                </div>
              </div>
            </div>

            {/* Playback & Action Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button variant="secondary" size="icon" aria-label="Previous song" onClick={() => playOffset(-1)} style={{ width: 34, height: 34 }}>
                  <SkipBack size={15} />
                </Button>
                <Button
                  className="button primary"
                  aria-label={isActivePlaying ? 'Pause active track' : 'Play active track'}
                  onClick={() => {
                    if (activeBounce) onTogglePlay(activeBounce.path, activeBounce.name, activeProject.id);
                  }}
                  style={{ height: '34px', padding: '0 18px 0 15px', gap: '7px' }}
                >
                  {isActiveLoading ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : isActivePlaying ? (
                    <Pause size={15} fill="currentColor" />
                  ) : (
                    <Play size={15} fill="currentColor" style={{ transform: 'translateX(1px)' }} />
                  )}
                  {isActivePlaying ? 'Pause' : 'Play'}
                </Button>
                <Button variant="secondary" size="icon" aria-label="Next song" onClick={() => playOffset(1)} style={{ width: 34, height: 34 }}>
                  <SkipForward size={15} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Toggle Love"
                  onClick={() => onToggleHeart(activeProject.id)}
                  title={activeDbInfo?.heart ? 'Remove from Loved' : 'Add to Loved'}
                  style={{ width: 34, height: 34 }}
                >
                  <Heart
                    size={17}
                    fill={activeDbInfo?.heart ? '#ef4444' : 'none'}
                    color={activeDbInfo?.heart ? '#ef4444' : 'var(--text-muted)'}
                  />
                </Button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                  variant="secondary"
                  onClick={() => onSelectProject(activeProject)}
                  style={{ fontSize: '12px', height: '32px', padding: '0 12px' }}
                >
                  Inspect Track
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => onOpenInDaw(activeProject)}
                  style={{ fontSize: '12px', height: '32px', padding: '0 12px 0 10px', gap: '6px' }}
                >
                  <ExternalLink size={13} /> Open in DAW
                </Button>
              </div>
            </div>
          </div>

          {/* Right: SoundCloud-Style Comment Stream */}
          <div
            className="sx-surface"
            style={{
              borderRadius: '18px',
              background: 'var(--overlay-1)',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              minHeight: '210px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
                <MessageSquarePlus size={14} color="var(--accent)" />
                Waveform Comments ({activeMarkers.length})
              </div>
              <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                <Clock size={11} /> @ {formatTime(currentAudio?.path === activeAudioPath ? audioTime : 0)}
              </span>
            </div>

            <form onSubmit={handleSubmitComment} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  aria-label="Add waveform comment"
                  placeholder={`Drop comment at ${formatTime(currentAudio?.path === activeAudioPath ? audioTime : 0)}...`}
                  value={quickComment}
                  onChange={(e) => setQuickComment(e.target.value)}
                  className="input"
                  style={{
                    flex: 1,
                    height: '32px',
                    background: 'var(--bg-panel)',
                    borderRadius: '8px',
                    padding: '0 10px',
                    fontSize: '12px',
                  }}
                />
                <Button type="submit" className="button primary" style={{ fontSize: '12px', height: '32px', padding: '0 14px', justifyContent: 'center' }}>
                  Post
                </Button>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)', cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={alsoCreateTask}
                  onChange={(e) => setAlsoCreateTask(e.target.checked)}
                  style={{ accentColor: 'var(--accent)', width: 13, height: 13 }}
                />
                Also add as a timestamped Track Task
              </label>
            </form>

            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', paddingRight: '2px' }}>
              {activeMarkers.length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '16px 8px', textAlign: 'center' }}>
                  No waveform comments yet. Right-click anywhere on the waveform bar below or post here!
                </div>
              ) : (
                activeMarkers.map((marker, idx) => (
                  <div
                    key={`${marker.time}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '6px 8px',
                      borderRadius: '8px',
                      background: 'var(--bg-panel)',
                      boxShadow: 'var(--shadow-border)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onSeekTo(marker.time)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left',
                        flex: 1,
                        minWidth: 0,
                        color: 'var(--text-main)',
                        fontSize: '12px',
                        padding: '2px 0',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          height: '20px',
                          fontSize: '10px',
                          fontWeight: 700,
                          lineHeight: 1,
                          color: 'var(--accent)',
                          background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                          padding: '0 7px',
                          borderRadius: '999px',
                          fontVariantNumeric: 'tabular-nums',
                          flexShrink: 0,
                        }}
                      >
                        @{formatTime(marker.time)}
                      </span>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {marker.text}
                      </span>
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                      <button
                        type="button"
                        title="Convert comment to Track Task"
                        aria-label="Convert comment to task"
                        onClick={() => onConvertCommentToTask(activeProject.id, marker)}
                        style={{
                          height: '24px',
                          background: 'var(--overlay-1)',
                          border: '1px solid var(--panel-border)',
                          borderRadius: '6px',
                          padding: '0 7px',
                          fontSize: '10px',
                          fontWeight: 600,
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <CheckSquare size={10} /> Task
                      </button>
                      <button
                        type="button"
                        title="Delete comment"
                        aria-label="Delete comment"
                        onClick={() => activeAudioPath && onDeleteWaveformComment(activeProject.id, activeAudioPath, idx)}
                        className="sx-icon-btn is-danger"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            padding: '48px 24px',
            borderRadius: '16px',
            border: '1px dashed var(--panel-border)',
            textAlign: 'center',
            color: 'var(--text-muted)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <Sparkles size={28} color="var(--accent)" style={{ opacity: 0.7 }} />
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)' }}>
            No tracks in this filter yet
          </div>
          <div style={{ fontSize: '12px', maxWidth: '380px' }}>
            Heart your favorite songs or switch to <strong>All Bounces</strong> to audition and curate your focus listening queue.
          </div>
          {filter !== 'all' && (
            <Button className="button primary" onClick={() => setFilter('all')} style={{ marginTop: '4px' }}>
              Show All Bounces ({playableProjects.length})
            </Button>
          )}
        </div>
      )}

      {/* Clean Focused Queue */}
      {queue.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontVariantNumeric: 'tabular-nums' }}>
            Up Next ({queue.length})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {queue.map((proj, idx) => {
              const info = dbData.projects[proj.id];
              const bounce = getProjectBounces(proj)[0];
              const stage = normalizeStage(info?.status);
              const meta = STAGE_META[stage];
              const commentCount = bounce ? (info?.markers?.[bounce.path]?.length || 0) : 0;
              const isCurrent = activeProject?.id === proj.id;
              const isRowPlaying = isCurrent && isActivePlaying;

              return (
                <div
                  key={proj.id}
                  onClick={() => bounce && onTogglePlay(bounce.path, bounce.name, proj.id)}
                  className="sx-surface is-hoverable"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    background: isCurrent ? 'color-mix(in srgb, var(--accent) 12%, var(--overlay-1))' : 'var(--overlay-1)',
                    boxShadow: isCurrent
                      ? '0 0 0 1px var(--accent), 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent)'
                      : 'var(--shadow-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                    <span
                      style={{
                        width: '22px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '12px',
                        color: isCurrent ? 'var(--accent)' : 'var(--text-muted)',
                        fontWeight: 700,
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0,
                      }}
                    >
                      {isRowPlaying ? (
                        <Play size={11} fill="currentColor" style={{ transform: 'translateX(1px)' }} />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        className={privacyMode ? 'privacy-blur' : ''}
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: isCurrent ? 'var(--accent)' : 'var(--text-main)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {proj.name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <span>{proj.topFolder || 'Root'}</span>
                        {proj.bpm && <span style={{ fontVariantNumeric: 'tabular-nums' }}>• {proj.bpm} BPM</span>}
                        {(info?.key || proj.detectedKey) && <span>• {info?.key || proj.detectedKey}</span>}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {commentCount > 0 && (
                      <span
                        style={{
                          height: '20px',
                          fontSize: '11px',
                          fontWeight: 600,
                          lineHeight: 1,
                          color: 'var(--accent)',
                          background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
                          padding: '0 7px',
                          borderRadius: '999px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        <MessageSquare size={10} /> {commentCount}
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
                        color: meta.color,
                        background: meta.bg,
                        padding: '0 8px',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {stage}
                    </span>
                    <button
                      type="button"
                      aria-label={`Love ${proj.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleHeart(proj.id);
                      }}
                      className="sx-icon-btn size-28"
                    >
                      <Heart
                        size={15}
                        fill={info?.heart ? '#ef4444' : 'none'}
                        color={info?.heart ? '#ef4444' : 'var(--text-muted)'}
                      />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
