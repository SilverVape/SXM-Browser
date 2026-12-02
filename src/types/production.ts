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
