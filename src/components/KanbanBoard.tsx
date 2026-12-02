import React, { useState } from 'react';
import { Play, Pause, CheckSquare, Loader2, Flag, Search, X, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReadinessRing } from './ReadinessRing';
import type { Project, DbData, AudioState } from '../App';
import {
  BOARD_STAGES,
  STAGE_META,
  PRIORITY_META,
  normalizeStage,
  computeReadinessScore,
  formatDurationHours,
  type ProductionStage,
  type TrackPriority,
} from '../types/production';

interface KanbanBoardProps {
  projects: Project[];
  dbData: DbData;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedProjectId: string | null;
  currentAudio: AudioState | null;
  isPlaying: boolean;
  isAudioLoading: boolean;
  privacyMode: boolean;
  getProjectBounces: (project: Project) => { name: string; path: string; created: number }[];
  onSelectProject: (project: Project) => void;
  onTogglePlay: (audioPath: string, audioName: string, projectId: string) => void;
  onChangeStage: (projectId: string, stage: ProductionStage) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  projects,
  dbData,
  searchQuery,
  onSearchChange,
  selectedProjectId,
  currentAudio,
  isPlaying,
  isAudioLoading,
  privacyMode,
  getProjectBounces,
  onSelectProject,
  onTogglePlay,
  onChangeStage,
}) => {
  const [draggedProjectId, setDraggedProjectId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ProductionStage | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | TrackPriority>('all');

  const visibleProjects = projects.filter((p) => {
    if (priorityFilter === 'all') return true;
    const prio = (dbData.projects[p.id]?.priority || 'none') as TrackPriority;
    return prio === priorityFilter;
  });

  const grouped: Record<ProductionStage, Project[]> = {
    Idea: [],
    Arrangement: [],
    Mixing: [],
    Mastering: [],
    Released: [],
    Archived: [],
  };

  for (const p of visibleProjects) {
    const stage = normalizeStage(dbData.projects[p.id]?.status);
    grouped[stage].push(p);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '12px', minHeight: 0 }}>
      {/* Board Search & Priority Filter Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          padding: '6px 6px 6px 14px',
          background: 'var(--overlay-1)',
          boxShadow: 'var(--shadow-border)',
          borderRadius: '19px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 240px', maxWidth: '380px', position: 'relative' }}>
          <Search size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          <input
            type="text"
            aria-label="Search songs on board"
            placeholder="Search songs by name, folder, BPM, key, tag, task..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-main)',
              fontSize: '13px',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear board search"
              onClick={() => onSearchChange('')}
              className="sx-icon-btn"
              style={{ background: 'var(--overlay-2)', width: 20, height: 20 }}
            >
              <X size={12} strokeWidth={2.25} />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '10px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', marginRight: '2px' }}>Priority</span>
          {(['all', 'urgent', 'high', 'medium', 'low'] as const).map((prio) => {
            const active = priorityFilter === prio;
            const label = prio === 'all' ? 'All' : PRIORITY_META[prio].label;
            const color = prio === 'all' ? 'var(--accent)' : PRIORITY_META[prio].color;
            return (
              <button
                key={prio}
                type="button"
                aria-pressed={active}
                onClick={() => setPriorityFilter(prio)}
                className="sx-pill"
                style={{
                  border: `1px solid ${active ? color : 'var(--panel-border)'}`,
                  background: active ? `color-mix(in srgb, ${color} 18%, transparent)` : 'transparent',
                  color: active ? color : 'var(--text-muted)',
                }}
              >
                {label}
              </button>
            );
          })}
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginLeft: '4px',
              paddingLeft: '10px',
              paddingRight: '8px',
              borderLeft: '1px solid var(--panel-border)',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {visibleProjects.length} {visibleProjects.length === 1 ? 'track' : 'tracks'}
          </span>
        </div>
      </div>

      <div
        className="kanban-board sx-scroll-fade-x"
        style={{
          display: 'flex',
          gap: '14px',
          flex: 1,
          minHeight: 0,
          overflowX: 'auto',
          overflowY: 'hidden',
          paddingBottom: '0px',
          paddingRight: '44px',
        }}
      >
      {BOARD_STAGES.map((stage) => {
        const meta = STAGE_META[stage];
        const stageProjects = grouped[stage];
        const isDropTarget = dragOverStage === stage;

        return (
          <div
            key={stage}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragOverStage !== stage) setDragOverStage(stage);
            }}
            onDragLeave={() => {
              if (dragOverStage === stage) setDragOverStage(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const pid = e.dataTransfer.getData('text/plain') || draggedProjectId;
              if (pid) {
                onChangeStage(pid, stage);
              }
              setDraggedProjectId(null);
              setDragOverStage(null);
            }}
            style={{
              flex: '0 0 272px',
              display: 'flex',
              flexDirection: 'column',
              background: isDropTarget ? 'color-mix(in srgb, var(--accent) 8%, var(--surface))' : 'var(--overlay-1)',
              border: `1px solid ${isDropTarget ? 'var(--accent)' : 'var(--panel-border)'}`,
              borderRadius: '18px',
              padding: '10px',
              minHeight: 0,
              transition: 'border-color 150ms var(--ease-out), background-color 150ms var(--ease-out)',
            }}
          >
            {/* Column Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '10px',
                padding: '2px 4px 0 6px',
                minHeight: '22px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: meta.color,
                    display: 'inline-block',
                  }}
                />
                <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-main)' }}>
                  {stage}
                </span>
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: '22px',
                  height: '20px',
                  padding: '0 7px',
                  fontSize: '11px',
                  fontWeight: 700,
                  lineHeight: 1,
                  borderRadius: '999px',
                  background: meta.bg,
                  color: meta.color,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {stageProjects.length}
              </span>
            </div>

            {/* Cards */}
            <div
              className="sx-scroll-fade-bottom"
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                padding: '4px 4px 32px',
                margin: '-4px',
              }}
            >
              {stageProjects.length === 0 ? (
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                    textAlign: 'center',
                    padding: '24px 12px',
                    border: '1px dashed var(--panel-border)',
                    borderRadius: '8px',
                    opacity: 0.7,
                  }}
                >
                  Drop a track here
                </div>
              ) : (
                stageProjects.map((project) => {
                  const dbInfo = dbData.projects[project.id];
                  const priority: TrackPriority = dbInfo?.priority || 'none';
                  const tasks = dbInfo?.tasks || [];
                  const doneTasks = tasks.filter((t) => t.done).length;
                  const bounces = getProjectBounces(project);
                  const primary = bounces[0];
                  const readiness = computeReadinessScore({
                    hasBounce: bounces.length > 0,
                    bpm: project.bpm,
                    key: dbInfo?.key || project.detectedKey,
                    stage,
                    tasks,
                    lufs: project.detectedLufs,
                    hasVisualOrNotes: !!(project.moodboardImages?.length || dbInfo?.notes?.trim()),
                  });
                  const isThisPlaying =
                    primary &&
                    (currentAudio?.projectId
                      ? currentAudio.projectId === project.id && currentAudio.path === primary.path
                      : currentAudio?.path === primary.path);
                  const isSelected = selectedProjectId === project.id;

                  return (
                    <div
                      key={project.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedProjectId(project.id);
                        e.dataTransfer.setData('text/plain', project.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDraggedProjectId(null);
                        setDragOverStage(null);
                      }}
                      onClick={() => onSelectProject(project)}
                      className={`kanban-card${isSelected ? ' is-selected' : ''}`}
                      style={{
                        background: isSelected
                          ? 'color-mix(in srgb, var(--accent) 10%, var(--surface))'
                          : 'var(--surface)',
                        borderRadius: '8px',
                        padding: '10px 10px 10px 12px',
                        cursor: 'grab',
                        opacity: draggedProjectId === project.id ? 0.5 : 1,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      {/* Top row: Title + Play */}
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            className={dbInfo?.hidden || privacyMode ? 'privacy-blur' : ''}
                            style={{
                              fontSize: '13px',
                              fontWeight: 600,
                              color: 'var(--text-main)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={project.name}
                          >
                            {project.name}
                          </div>
                          <div
                            className={dbInfo?.hidden || privacyMode ? 'privacy-blur' : ''}
                            style={{
                              fontSize: '11px',
                              color: 'var(--text-muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {project.topFolder}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          <ReadinessRing score={readiness} size={28} strokeWidth={2.8} />
                          {primary && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="audio-btn"
                              style={{ width: 28, height: 28, padding: 0, flexShrink: 0, borderRadius: '999px', justifyContent: 'center' }}
                              aria-label={`Play ${project.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onTogglePlay(primary.path, primary.name, project.id);
                              }}
                            >
                              {isThisPlaying && isAudioLoading ? (
                                <Loader2 className="animate-spin" size={12} />
                              ) : isThisPlaying && isPlaying ? (
                                <Pause size={11} fill="currentColor" />
                              ) : (
                                <Play size={11} fill="currentColor" style={{ transform: 'translateX(1px)' }} />
                              )}
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Metadata chips: Priority + BPM + Key + Time */}
                      {dbInfo?.timeSpentSeconds ? (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                          <Clock size={10} strokeWidth={2} /> {formatDurationHours(dbInfo.timeSpentSeconds)} logged
                        </div>
                      ) : null}
                      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '5px' }}>
                        {priority !== 'none' && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              height: '18px',
                              fontSize: '10px',
                              fontWeight: 600,
                              lineHeight: 1,
                              padding: '0 6px',
                              borderRadius: '4px',
                              background: `color-mix(in srgb, ${PRIORITY_META[priority].color} 18%, transparent)`,
                              color: PRIORITY_META[priority].color,
                            }}
                          >
                            <Flag size={9} /> {PRIORITY_META[priority].label}
                          </span>
                        )}
                        {project.bpm && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              height: '18px',
                              fontSize: '10px',
                              lineHeight: 1,
                              padding: '0 6px',
                              borderRadius: '4px',
                              background: 'var(--overlay-1)',
                              color: 'var(--text-muted)',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {project.bpm} BPM
                          </span>
                        )}
                        {(dbInfo?.key || project.detectedKey) && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              height: '18px',
                              fontSize: '10px',
                              lineHeight: 1,
                              padding: '0 6px',
                              borderRadius: '4px',
                              background: 'var(--overlay-1)',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {dbInfo?.key || project.detectedKey}
                          </span>
                        )}
                      </div>

                      {/* Subtask progress bar */}
                      {tasks.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-muted)' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <CheckSquare size={10} /> Tasks
                            </span>
                            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {doneTasks}/{tasks.length}
                            </span>
                          </div>
                          <div style={{ height: 4, borderRadius: 2, background: 'var(--overlay-2)', overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${Math.round((doneTasks / tasks.length) * 100)}%`,
                                background: doneTasks === tasks.length ? 'var(--health-green, #10b981)' : meta.color,
                                transition: 'width 160ms var(--ease-out)',
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
      </div>
    </div>
  );
};
