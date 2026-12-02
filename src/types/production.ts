export type ProductionStage =
  | 'Idea'
  | 'Arrangement'
  | 'Mixing'
  | 'Mastering'
  | 'Released'
  | 'Archived';

export type TrackPriority = 'urgent' | 'high' | 'medium' | 'low' | 'none';

export interface TrackTask {
  id: string;
  text: string;
  done: boolean;
  timestamp?: number;
  createdAt: number;
}

export const PRODUCTION_STAGES: ProductionStage[] = [
  'Idea',
  'Arrangement',
  'Mixing',
  'Mastering',
  'Released',
  'Archived',
];

export const BOARD_STAGES: ProductionStage[] = [
  'Idea',
  'Arrangement',
  'Mixing',
  'Mastering',
  'Released',
];

export const STAGE_META: Record<ProductionStage, { color: string; bg: string; short: string }> = {
  Idea: { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)', short: 'Idea' },
  Arrangement: { color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.16)', short: 'Arrange' },
  Mixing: { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', short: 'Mixing' },
  Mastering: { color: '#facc15', bg: 'rgba(250, 204, 21, 0.16)', short: 'Master' },
  Released: { color: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.16)', short: 'Released' },
  Archived: { color: '#64748b', bg: 'rgba(100, 116, 139, 0.14)', short: 'Archived' },
};

export const PRIORITY_META: Record<TrackPriority, { label: string; color: string }> = {
  urgent: { label: 'Urgent', color: '#ef4444' },
  high: { label: 'High', color: '#f97316' },
  medium: { label: 'Medium', color: '#eab308' },
  low: { label: 'Low', color: '#64748b' },
  none: { label: 'No Priority', color: 'transparent' },
};

export const TASK_TEMPLATES: Record<'mixdown' | 'release', { label: string; items: string[] }> = {
  mixdown: {
    label: 'Mixdown Pass',
    items: [
      'Gain staging & drum/bass balance',
      'Kick & 808 low-end phase check',
      'Vocal tuning, compression & de-essing',
      'Transitions, ear candy & automation',
      'Mono compatibility & car/phone test',
    ],
  },
  release: {
    label: 'Release Checklist',
    items: [
      'Final master (-9 to -7 LUFS, <-0.5 dBTP)',
      'Export instrumental & acapella bounces',
      'Export grouped stems for live/sync',
      'Finalize cover art & track metadata',
      'Split sheet & distributor upload',
    ],
  },
};

export function normalizeStage(status?: string): ProductionStage {
  if (!status || status === '-' || status === '') return 'Idea';
  if (status === 'Active') return 'Arrangement';
  if (status === 'Done') return 'Released';
  if (PRODUCTION_STAGES.includes(status as ProductionStage)) {
    return status as ProductionStage;
  }
  return 'Idea';
}

export function getNextStage(status?: string): ProductionStage {
  const current = normalizeStage(status);
  const cycle: ProductionStage[] = ['Idea', 'Arrangement', 'Mixing', 'Mastering', 'Released'];
  const idx = cycle.indexOf(current);
  if (idx === -1) return 'Idea';
  return cycle[(idx + 1) % cycle.length];
}

/**
 * Smart Bounce Ranking score (#8):
 * Prefer _master > _final > _mix > _bounce, penalize stems/raw/recordings.
 */
export function scoreBounceFilename(fileName: string): number {
  const n = fileName.toLowerCase();
  let score = 0;
  if (/\b(master|mastered|mst)\b/.test(n) || n.includes('_master') || n.includes('-master')) score += 60;
  if (/\b(final|fin|release)\b/.test(n) || n.includes('_final')) score += 45;
  if (/\b(mix|mixdown|mixed)\b/.test(n) || n.includes('_mix')) score += 30;
  if (/\b(bounce|export|render|demo|full)\b/.test(n)) score += 15;
  if (/\b(stem|stems|raw|rec|recording|acapella|vocal|vocals|drums|bass|inst|instrumental|loop|chop)\b/.test(n)) {
    score -= 40;
  }
  if (n.endsWith('.wav') || n.endsWith('.flac')) score += 5;
  return score;
}

/** Format studio time in seconds as e.g. "2h 15m", "45m", or "0m". */
export function formatDurationHours(totalSeconds?: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  if (sec > 0) return `${sec}s`;
  return '0m';
}

export const CAMELOT_CODE: Record<string, { num: number; letter: 'A' | 'B'; label: string }> = {
  'Ab Minor': { num: 1, letter: 'A', label: '1A' }, 'G# Minor': { num: 1, letter: 'A', label: '1A' },
  'B Major': { num: 1, letter: 'B', label: '1B' },
  'Eb Minor': { num: 2, letter: 'A', label: '2A' }, 'D# Minor': { num: 2, letter: 'A', label: '2A' },
  'F# Major': { num: 2, letter: 'B', label: '2B' }, 'Gb Major': { num: 2, letter: 'B', label: '2B' },
  'Bb Minor': { num: 3, letter: 'A', label: '3A' }, 'A# Minor': { num: 3, letter: 'A', label: '3A' },
  'Db Major': { num: 3, letter: 'B', label: '3B' }, 'C# Major': { num: 3, letter: 'B', label: '3B' },
  'F Minor': { num: 4, letter: 'A', label: '4A' },
  'Ab Major': { num: 4, letter: 'B', label: '4B' }, 'G# Major': { num: 4, letter: 'B', label: '4B' },
  'C Minor': { num: 5, letter: 'A', label: '5A' },
  'Eb Major': { num: 5, letter: 'B', label: '5B' }, 'D# Major': { num: 5, letter: 'B', label: '5B' },
  'G Minor': { num: 6, letter: 'A', label: '6A' },
  'Bb Major': { num: 6, letter: 'B', label: '6B' }, 'A# Major': { num: 6, letter: 'B', label: '6B' },
  'D Minor': { num: 7, letter: 'A', label: '7A' },
  'F Major': { num: 7, letter: 'B', label: '7B' },
  'A Minor': { num: 8, letter: 'A', label: '8A' },
  'C Major': { num: 8, letter: 'B', label: '8B' },
  'E Minor': { num: 9, letter: 'A', label: '9A' },
  'G Major': { num: 9, letter: 'B', label: '9B' },
  'B Minor': { num: 10, letter: 'A', label: '10A' },
  'D Major': { num: 10, letter: 'B', label: '10B' },
  'F# Minor': { num: 11, letter: 'A', label: '11A' }, 'Gb Minor': { num: 11, letter: 'A', label: '11A' },
  'A Major': { num: 11, letter: 'B', label: '11B' },
  'C# Minor': { num: 12, letter: 'A', label: '12A' }, 'Db Minor': { num: 12, letter: 'A', label: '12A' },
  'E Major': { num: 12, letter: 'B', label: '12B' },
};

/** Returns harmonic compatibility between two musical keys on the Camelot Wheel. */
export function areKeysHarmonic(keyA?: string, keyB?: string): 'exact' | 'harmonic' | 'clash' | 'unknown' {
  if (!keyA || !keyB) return 'unknown';
  const a = CAMELOT_CODE[keyA];
  const b = CAMELOT_CODE[keyB];
  if (!a || !b) return 'unknown';
  if (a.num === b.num && a.letter === b.letter) return 'exact';
  if (a.num === b.num && a.letter !== b.letter) return 'harmonic';
  const diff = Math.abs(a.num - b.num);
  if (a.letter === b.letter && (diff === 1 || diff === 11)) return 'harmonic';
  return 'clash';
}

/**
 * Finish Line Readiness Score (0-100%) (#10):
 * +20% Has bounce
 * +10% Has BPM or Key
 * +30% Task progress (or stage progress if no tasks)
 * +20% LUFS in target range (-15..-5) or Mastering/Released stage
 * +20% Cover/moodboard or Markdown notes
 */
export function computeReadinessScore(opts: {
  hasBounce: boolean;
  bpm?: number | null;
  key?: string;
  stage: ProductionStage;
  tasks?: TrackTask[];
  lufs?: number | null;
  hasVisualOrNotes: boolean;
}): number {
  if (opts.stage === 'Released') return 100;
  let score = 0;
  if (opts.hasBounce) score += 20;
  if (opts.bpm || opts.key) score += 10;

  if (opts.tasks && opts.tasks.length > 0) {
    const done = opts.tasks.filter((t) => t.done).length;
    score += Math.round((done / opts.tasks.length) * 30);
  } else {
    if (opts.stage === 'Arrangement') score += 10;
    else if (opts.stage === 'Mixing') score += 20;
    else if (opts.stage === 'Mastering') score += 28;
  }

  if (
    opts.stage === 'Mastering' ||
    (typeof opts.lufs === 'number' && opts.lufs >= -15 && opts.lufs <= -5)
  ) {
    score += 20;
  }

  if (opts.hasVisualOrNotes) score += 20;
  return Math.min(100, Math.max(0, score));
}
