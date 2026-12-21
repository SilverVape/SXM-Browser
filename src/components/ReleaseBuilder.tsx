import React, { useMemo, useState } from 'react';
import {
  Disc3,
  Play,
  Pause,
  Calendar,
  GripVertical,
  Image as ImageIcon,
  Plus,
  Trash2,
  Loader2,
  Clock,
  Sparkles,
  Check,
  Zap,
  ExternalLink,
  Music2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReadinessRing } from './ReadinessRing';
import type { Project, DbData, Collection, AudioState } from '../App';
import {
  STAGE_META,
  CAMELOT_CODE,
  areKeysHarmonic,
  computeReadinessScore,
  formatDurationHours,
  normalizeStage,
} from '../types/production';

interface ReleaseBuilderProps {
  collection: Collection;
  projects: Project[];
  allProjects: Project[];
  dbData: DbData;
  currentAudio: AudioState | null;
  isPlaying: boolean;
  isAudioLoading: boolean;
  privacyMode: boolean;
  getProjectBounces: (project: Project) => { name: string; path: string; created: number }[];
  onSelectProject: (project: Project) => void;
  onTogglePlay: (audioPath: string, audioName: string, projectId: string) => void;
  onUpdateCollection: (collectionId: string, patch: Partial<Collection>) => void;
  onAddTrackToCollection: (collectionId: string, projectId: string) => void;
  onRemoveTrackFromCollection: (collectionId: string, projectId: string) => void;
  onCreateNewSong: (collectionId: string, songName: string, daw: 'ableton' | 'fl-studio', openNow: boolean) => Promise<void>;
  onOpenInDaw: (project: Project) => void;
}

export const ReleaseBuilder: React.FC<ReleaseBuilderProps> = ({
  collection,
  projects,
  allProjects,
  dbData,
  currentAudio,
  isPlaying,
  isAudioLoading,
  privacyMode,
  getProjectBounces,
  onSelectProject,
  onTogglePlay,
  onUpdateCollection,
  onAddTrackToCollection,
  onRemoveTrackFromCollection,
  onCreateNewSong,
  onOpenInDaw,
}) => {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [showAddTrack, setShowAddTrack] = useState(false);
  const [showNewSong, setShowNewSong] = useState(false);
  const [newSongName, setNewSongName] = useState('');
  const [newSongDaw, setNewSongDaw] = useState<'fl-studio' | 'ableton'>('ableton');
  const [isCreatingSong, setIsCreatingSong] = useState(false);

  // Order projects according to collection.projects array
  const orderedTracks = useMemo(() => {
    const map = new Map(projects.map((p) => [p.id, p]));
    return collection.projects.map((id) => map.get(id)).filter((p): p is Project => !!p);
  }, [collection.projects, projects]);

  const availableToAdd = useMemo(() => {
    const inCol = new Set(collection.projects);
    return allProjects.filter((p) => !inCol.has(p.id));
  }, [allProjects, collection.projects]);

  // Moodboard cover candidates from tracks in this release
  const coverCandidates = useMemo(() => {
    const imgs: string[] = [];
    for (const t of orderedTracks) {
      for (const img of t.moodboardImages || []) {
        if (!imgs.includes(img)) imgs.push(img);
      }
    }
    return imgs;
  }, [orderedTracks]);

  const effectiveCover = collection.coverImage || coverCandidates[0] || null;

  const stats = useMemo(() => {
    let readinessSum = 0;
    let readyCount = 0;
    let totalTimeSec = 0;
    for (const t of orderedTracks) {
      const info = dbData.projects[t.id];
      const stage = normalizeStage(info?.status);
      const score = computeReadinessScore({
        hasBounce: getProjectBounces(t).length > 0,
        bpm: t.bpm,
        key: info?.key || t.detectedKey,
        stage,
        tasks: info?.tasks,
        lufs: t.detectedLufs,
        hasVisualOrNotes: !!(t.moodboardImages?.length || info?.notes?.trim()),
      });
      readinessSum += score;
      if (stage === 'Mastering' || stage === 'Released') readyCount++;
      totalTimeSec += info?.timeSpentSeconds || 0;
    }
    const avgReadiness = orderedTracks.length > 0 ? Math.round(readinessSum / orderedTracks.length) : 0;
    return { avgReadiness, readyCount, totalTimeSec };
  }, [orderedTracks, dbData.projects]);

  const daysUntilRelease = useMemo(() => {
    if (!collection.releaseDate) return null;
    const target = new Date(collection.releaseDate + 'T00:00:00');
    const now = new Date();
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  }, [collection.releaseDate]);

  const handleReorder = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    const next = [...orderedTracks.map((t) => t.id)];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onUpdateCollection(collection.id, { projects: next });
  };

  const cycleCoverArt = () => {
    if (coverCandidates.length === 0) return;
    const currentIdx = collection.coverImage ? coverCandidates.indexOf(collection.coverImage) : 0;
    const nextImg = coverCandidates[(currentIdx + 1) % coverCandidates.length];
    onUpdateCollection(collection.id, { coverImage: nextImg });
  };

  return (
    <div
      className="release-builder sx-scroll-fade-y"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        height: '100%',
        overflowY: 'auto',
        padding: '10px 4px 64px',
      }}
    >
      {/* Visual Album / EP Hero Banner */}
      <div
        className="sx-surface"
        style={{
          display: 'flex',
          gap: '20px',
          alignItems: 'center',
          flexWrap: 'wrap',
          padding: '20px',
          borderRadius: '18px',
          background: 'var(--bg-panel)',
        }}
      >
        {/* Cover Art Box */}
        <div
          onClick={cycleCoverArt}
          title={coverCandidates.length > 0 ? 'Click to cycle cover art from track moodboards' : 'Add moodboard images to tracks to use as cover art'}
          style={{
            width: 132,
            height: 132,
            borderRadius: '10px',
            overflow: 'hidden',
            flexShrink: 0,
            background: 'var(--overlay-2)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: coverCandidates.length > 0 ? 'pointer' : 'default',
            position: 'relative',
            boxShadow: '0 12px 28px rgba(0,0,0,0.35), var(--shadow-border)',
          }}
        >
          {effectiveCover ? (
            <img
              src={`file://${effectiveCover}`}
              alt={collection.name}
              className="sx-img-outline"
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '10px' }}
            />
          ) : (
            <>
              <Disc3 size={48} color="var(--accent)" style={{ opacity: 0.8 }} />
              <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', marginTop: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ImageIcon size={10} /> {collection.type.toUpperCase()}
              </span>
            </>
          )}
        </div>

        {/* Release Metadata & Readiness */}
        <div style={{ flex: 1, minWidth: '240px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                height: '20px',
                fontSize: '10px',
                fontWeight: 700,
                lineHeight: 1,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--accent)',
                background: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                padding: '0 8px',
                borderRadius: '999px',
              }}
            >
              {collection.type}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
              {orderedTracks.length} {orderedTracks.length === 1 ? 'track' : 'tracks'} • {stats.readyCount}/{orderedTracks.length} mastered/released
            </span>
            {stats.totalTimeSec > 0 && (
              <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                <Clock size={12} /> {formatDurationHours(stats.totalTimeSec)} invested
              </span>
            )}
          </div>

          <div style={{ fontSize: '24px', fontWeight: 800, lineHeight: 1.2, color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
            {collection.name}
          </div>

          {/* Target Release Date + Readiness Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-muted)' }}>
              <Calendar size={13} color="var(--accent)" />
              Target Release:
              <input
                type="date"
                aria-label="Target Release Date"
                value={collection.releaseDate || ''}
                onChange={(e) => onUpdateCollection(collection.id, { releaseDate: e.target.value })}
                className="input"
                style={{
                  height: '28px',
                  background: 'var(--bg-panel)',
                  borderRadius: '7px',
                  padding: '0 8px',
                  fontSize: '12px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
            </label>

            {daysUntilRelease !== null && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  height: '22px',
                  fontSize: '11px',
                  fontWeight: 700,
                  lineHeight: 1,
                  padding: '0 9px',
                  borderRadius: '999px',
                  fontVariantNumeric: 'tabular-nums',
                  color:
                    daysUntilRelease < 0
                      ? 'color-mix(in srgb, #ef4444 82%, var(--text-main))'
                      : daysUntilRelease <= 14
                        ? 'color-mix(in srgb, #f97316 82%, var(--text-main))'
                        : 'color-mix(in srgb, #2dd4bf 75%, var(--text-main))',
                  background:
                    daysUntilRelease < 0
                      ? 'color-mix(in srgb, #ef4444 14%, transparent)'
                      : daysUntilRelease <= 14
                        ? 'color-mix(in srgb, #f97316 14%, transparent)'
                        : 'color-mix(in srgb, #2dd4bf 14%, transparent)',
                }}
              >
                {daysUntilRelease < 0
                  ? `${Math.abs(daysUntilRelease)}d overdue`
                  : daysUntilRelease === 0
                    ? 'Release Day!'
                    : `${daysUntilRelease}d until drop`}
              </span>
            )}
          </div>

          {/* EP Readiness Progress */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '420px' }}>
            <div style={{ flex: 1, height: '7px', borderRadius: '999px', background: 'var(--overlay-2)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${stats.avgReadiness}%`,
                  background: 'var(--accent)',
                  borderRadius: '999px',
                  transition: 'width 200ms var(--ease-out)',
                }}
              />
            </div>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {stats.avgReadiness}% Ready
            </span>
          </div>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}>
          <Button
            className="button primary"
            onClick={() => {
              const firstPlayable = orderedTracks.find((t) => getProjectBounces(t).length > 0);
              if (firstPlayable) {
                const b = getProjectBounces(firstPlayable)[0];
                onTogglePlay(b.path, b.name, firstPlayable.id);
              }
            }}
            style={{ height: '34px', padding: '0 16px 0 14px', gap: '7px', justifyContent: 'center' }}
          >
            <Play size={14} fill="currentColor" style={{ transform: 'translateX(1px)' }} /> Play Release
          </Button>
          <Button
            className="button primary"
            onClick={() => {
              setShowNewSong((prev) => !prev);
              setShowAddTrack(false);
            }}
            style={{ height: '32px', padding: '0 14px 0 12px', gap: '6px', fontSize: '12px', justifyContent: 'center' }}
          >
            <Music2 size={14} /> New Song
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setShowAddTrack((prev) => !prev);
              setShowNewSong(false);
            }}
            style={{ height: '32px', padding: '0 14px 0 12px', gap: '6px', fontSize: '12px', justifyContent: 'center' }}
          >
            <Plus size={14} /> Add Existing
          </Button>
        </div>
      </div>

      {/* Create New Song in Ableton / FL Studio */}
      {showNewSong && (
        <div
          style={{
            padding: '14px',
            borderRadius: '14px',
            border: '1px solid var(--accent)',
            background: 'var(--bg-panel)',
            boxShadow: 'var(--shadow-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)' }}>
              Create new song in &ldquo;{collection.name}&rdquo;
            </div>
            <div style={{ display: 'inline-flex', gap: '4px', padding: '2px', borderRadius: '8px', background: 'var(--overlay-1)', boxShadow: 'var(--shadow-border)' }}>
              {([
                { id: 'ableton', label: 'Ableton (.als)' },
                { id: 'fl-studio', label: 'FL Studio (.flp)' },
              ] as const).map((opt) => {
                const active = newSongDaw === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewSongDaw(opt.id)}
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      background: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--primary-foreground)' : 'var(--text-muted)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="text"
              autoFocus
              aria-label="New song title"
              placeholder="Song name (e.g. First Frost, Winter Fog)..."
              value={newSongName}
              onChange={(e) => setNewSongName(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === 'Enter' && newSongName.trim() && !isCreatingSong) {
                  setIsCreatingSong(true);
                  await onCreateNewSong(collection.id, newSongName.trim(), newSongDaw, true);
                  setNewSongName('');
                  setIsCreatingSong(false);
                } else if (e.key === 'Escape') {
                  setShowNewSong(false);
                }
              }}
              style={{
                flex: '1 1 220px',
                height: '34px',
                padding: '0 12px',
                borderRadius: '8px',
                background: 'var(--overlay-1)',
                border: '1px solid var(--panel-border)',
                color: 'var(--text-main)',
                fontSize: '13px',
                outline: 'none',
              }}
            />
            <Button
              type="button"
              className="button primary"
              disabled={!newSongName.trim() || isCreatingSong}
              onClick={async () => {
                if (!newSongName.trim()) return;
                setIsCreatingSong(true);
                await onCreateNewSong(collection.id, newSongName.trim(), newSongDaw, true);
                setNewSongName('');
                setIsCreatingSong(false);
              }}
              style={{ height: '34px', fontSize: '12px', padding: '0 14px', gap: '6px' }}
            >
              {isCreatingSong ? <Loader2 size={13} className="animate-spin" /> : <ExternalLink size={13} />}
              Create &amp; Open
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!newSongName.trim() || isCreatingSong}
              onClick={async () => {
                if (!newSongName.trim()) return;
                setIsCreatingSong(true);
                await onCreateNewSong(collection.id, newSongName.trim(), newSongDaw, false);
                setNewSongName('');
                setIsCreatingSong(false);
              }}
              style={{ height: '34px', fontSize: '12px', padding: '0 12px' }}
            >
              Plan Only
            </Button>
          </div>
        </div>
      )}

      {/* Add Track Picker */}
      {showAddTrack && (
        <div
          style={{
            padding: '12px',
            borderRadius: '14px',
            border: '1px solid var(--accent)',
            background: 'var(--overlay-1)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)' }}>
            Add a track to &ldquo;{collection.name}&rdquo;
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
            {availableToAdd.slice(0, 40).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onAddTrackToCollection(collection.id, p.id);
                  setShowAddTrack(false);
                }}
                className="sx-pill"
                style={{
                  border: '1px solid var(--panel-border)',
                  background: 'var(--bg-panel)',
                  color: 'var(--text-main)',
                }}
              >
                + {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Drag-to-Order Tracklist with BPM & Camelot Key Flow */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Tracklist (Drag to reorder • Harmonic Flow)
          </span>
        </div>

        {orderedTracks.length === 0 ? (
          <div
            style={{
              padding: '36px 20px',
              borderRadius: '14px',
              border: '1px dashed var(--panel-border)',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '13px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <Sparkles size={22} color="var(--accent)" />
            <div>This {collection.type} has no tracks yet. Click &ldquo;Add Track&rdquo; above to sequence your release!</div>
          </div>
        ) : (
          orderedTracks.map((track, idx) => {
            const info = dbData.projects[track.id];
            const stage = normalizeStage(info?.status);
            const stageMeta = STAGE_META[stage];
            const bounces = getProjectBounces(track);
            const primaryBounce = bounces[0];
            const key = info?.key || track.detectedKey;
            const camelot = key ? CAMELOT_CODE[key]?.label : undefined;
            const readiness = computeReadinessScore({
              hasBounce: bounces.length > 0,
              bpm: track.bpm,
              key,
              stage,
              tasks: info?.tasks,
              lufs: track.detectedLufs,
              hasVisualOrNotes: !!(track.moodboardImages?.length || info?.notes?.trim()),
            });

            const isThisPlaying =
              !!primaryBounce &&
              currentAudio?.path === primaryBounce.path &&
              (currentAudio?.projectId ? currentAudio.projectId === track.id : true) &&
              isPlaying;
            const isThisLoading =
              !!primaryBounce &&
              currentAudio?.path === primaryBounce.path &&
              (currentAudio?.projectId ? currentAudio.projectId === track.id : true) &&
              isAudioLoading;

            // Transition flow indicator to next track
            const nextTrack = orderedTracks[idx + 1];
            const nextKey = nextTrack ? dbData.projects[nextTrack.id]?.key || nextTrack.detectedKey : undefined;
            const harmonic = nextTrack ? areKeysHarmonic(key, nextKey) : 'unknown';
            const bpmDiff =
              nextTrack && track.bpm && nextTrack.bpm ? Math.round(nextTrack.bpm - track.bpm) : null;

            return (
              <React.Fragment key={track.id}>
                <div
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIdx(idx);
                  }}
                  onDragLeave={() => setDragOverIdx(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIdx !== null) handleReorder(dragIdx, idx);
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => onSelectProject(track)}
                  className="sx-surface is-hoverable"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    background: 'var(--overlay-1)',
                    boxShadow:
                      dragOverIdx === idx
                        ? '0 0 0 1.5px var(--accent), 0 0 0 4px color-mix(in srgb, var(--accent) 14%, transparent)'
                        : 'var(--shadow-border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
                    <GripVertical size={14} color="var(--text-muted)" style={{ cursor: 'grab', flexShrink: 0, opacity: 0.7 }} />
                    <span style={{ width: '20px', fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textAlign: 'center', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={!primaryBounce}
                      aria-label={isThisPlaying ? `Pause ${track.name}` : `Play ${track.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (primaryBounce) onTogglePlay(primaryBounce.path, primaryBounce.name, track.id);
                      }}
                      className="sx-icon-btn size-28"
                      style={{
                        border: isThisPlaying ? '1px solid var(--accent)' : '1px solid var(--panel-border)',
                        background: isThisPlaying ? 'var(--accent)' : 'var(--bg-panel)',
                        color: isThisPlaying ? 'var(--primary-foreground, #040910)' : 'var(--text-main)',
                        cursor: primaryBounce ? 'pointer' : 'not-allowed',
                        opacity: primaryBounce ? 1 : 0.4,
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
                        {track.name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '2px' }}>
                        {track.bpm && <span style={{ fontVariantNumeric: 'tabular-nums' }}>{track.bpm} BPM</span>}
                        {key && (
                          <span>
                            {key} {camelot ? `(${camelot})` : ''}
                          </span>
                        )}
                        {info?.timeSpentSeconds ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontVariantNumeric: 'tabular-nums' }}>
                            <Clock size={10} /> {formatDurationHours(info.timeSpentSeconds)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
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
                    <ReadinessRing score={readiness} size={32} />
                    <button
                      type="button"
                      title={`Open ${track.name} in ${track.type === 'ableton' ? 'Ableton Live' : 'FL Studio'}`}
                      aria-label={`Open ${track.name} in DAW`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenInDaw(track);
                      }}
                      className="sx-icon-btn"
                    >
                      <ExternalLink size={13} />
                    </button>
                    <button
                      type="button"
                      title="Remove from release"
                      aria-label={`Remove ${track.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveTrackFromCollection(collection.id, track.id);
                      }}
                      className="sx-icon-btn is-danger"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Consecutive Track Transition Flow Pill */}
                {nextTrack && (bpmDiff !== null || harmonic !== 'unknown') && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      fontSize: '10px',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      padding: '2px 0',
                    }}
                  >
                    {harmonic !== 'unknown' && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          height: '22px',
                          padding: '0 9px',
                          borderRadius: '999px',
                          lineHeight: 1,
                          boxShadow: 'var(--shadow-border)',
                          background:
                            harmonic === 'exact' || harmonic === 'harmonic'
                              ? 'color-mix(in srgb, #2dd4bf 14%, transparent)'
                              : 'color-mix(in srgb, #f97316 14%, transparent)',
                          color:
                            harmonic === 'exact' || harmonic === 'harmonic'
                              ? 'color-mix(in srgb, #2dd4bf 75%, var(--text-main))'
                              : 'color-mix(in srgb, #f97316 82%, var(--text-main))',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {harmonic === 'exact' || harmonic === 'harmonic' ? <Check size={10} strokeWidth={2.5} /> : <Zap size={10} />}
                        {harmonic === 'exact'
                          ? 'Exact Key Match'
                          : harmonic === 'harmonic'
                            ? 'Harmonic Camelot Flow'
                            : 'Key Jump'}
                      </span>
                    )}
                    {bpmDiff !== null && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          height: '22px',
                          padding: '0 9px',
                          borderRadius: '999px',
                          lineHeight: 1,
                          background: 'var(--overlay-1)',
                          boxShadow: 'var(--shadow-border)',
                          fontVariantNumeric: 'tabular-nums',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {bpmDiff === 0 ? '0 BPM' : bpmDiff > 0 ? `+${bpmDiff} BPM` : `${bpmDiff} BPM`}
                      </span>
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          })
        )}
      </div>
    </div>
  );
};
