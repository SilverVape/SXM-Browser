import React, { useState, useEffect, useMemo, useRef, Suspense, lazy } from 'react';
import { Search, FolderOpen, Folder, Play, Pause, Heart, EyeOff, LayoutPanelLeft, Plus, Disc, Library, ListMusic, Volume2, VolumeX, SkipBack, SkipForward, LayoutDashboard, Settings, PanelRightClose, PanelRightOpen, Edit3, Check, Network, Loader2, ArrowUpDown, GripVertical, X, HardDrive, Columns3, CheckSquare, Clock, Trash2, Bold, Italic, Heading2, List, ListChecks, Code, Quote, Eye, Headphones, MessageSquarePlus, MessageSquare, Pin, Timer, Square, Dices, Sliders, AlertTriangle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import WaveSurfer from 'wavesurfer.js';
import { Virtuoso } from 'react-virtuoso';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { usePlayerTimeStore } from './store';
import { ReadinessRing } from './components/ReadinessRing';
import {
  PRODUCTION_STAGES,
  STAGE_META,
  PRIORITY_META,
  TASK_TEMPLATES,
  normalizeStage,
  getNextStage,
  scoreBounceFilename,
  formatDurationHours,
  computeReadinessScore,
  type ProductionStage,
  type TrackPriority,
  type TrackTask,
} from './types/production';

const Dashboard = lazy(() => import('./Dashboard').then(m => ({ default: m.Dashboard })));
const SettingsModal = lazy(() => import('./Settings').then(m => ({ default: m.SettingsModal })));
const ProjectGraph = lazy(() => import('./components/ProjectGraph').then(m => ({ default: m.ProjectGraph })));
const KanbanBoard = lazy(() => import('./components/KanbanBoard').then(m => ({ default: m.KanbanBoard })));
const QuickSearchModal = lazy(() => import('./components/QuickSearchModal').then(m => ({ default: m.QuickSearchModal })));
const ListeningRoom = lazy(() => import('./components/ListeningRoom').then(m => ({ default: m.ListeningRoom })));
const ReleaseBuilder = lazy(() => import('./components/ReleaseBuilder').then(m => ({ default: m.ReleaseBuilder })));
const DemoRouletteModal = lazy(() => import('./components/DemoRouletteModal').then(m => ({ default: m.DemoRouletteModal })));

const formatClockTime = (seconds: number) => {
  if (isNaN(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

const PlayerTimeDisplay: React.FC = () => {
  const audioTime = usePlayerTimeStore((s) => s.audioTime);
  const audioDuration = usePlayerTimeStore((s) => s.audioDuration);
  return <div className="player-time">{formatClockTime(audioTime)} / {formatClockTime(audioDuration)}</div>;
};

const CAMELOT_RANK: Record<string, number> = {
  'G# Minor': 1, 'Ab Minor': 1, 'B Major': 2,
  'D# Minor': 3, 'Eb Minor': 3, 'F# Major': 4, 'Gb Major': 4,
  'A# Minor': 5, 'Bb Minor': 5, 'C# Major': 6, 'Db Major': 6,
  'F Minor': 7, 'G# Major': 8, 'Ab Major': 8,
  'C Minor': 9, 'D# Major': 10, 'Eb Major': 10,
  'G Minor': 11, 'A# Major': 12, 'Bb Major': 12,
  'D Minor': 13, 'F Major': 14,
  'A Minor': 15, 'C Major': 16,
  'E Minor': 17, 'G Major': 18,
  'B Minor': 19, 'D Major': 20,
  'F# Minor': 21, 'Gb Minor': 21, 'A Major': 22,
  'C# Minor': 23, 'Db Minor': 23, 'E Major': 24,
};

// Types
export interface ProjectFile {
  name: string;
  path: string;
  modified: number;
}

export interface ArtistProfile {
  name: string;
  avatarUrl?: string;
  bannerType: 'gradient' | 'image';
  bannerValue: string;
}

export interface AudioState {
  path: string;
  name: string;
  projectId?: string;
  forcePlay?: boolean;
}

export interface Project {
  id: string;
  name: string;
  topFolder: string;
  projectFilePath?: string;
  path: string;
  type: 'ableton' | 'fl-studio';
  lastModified: number;
  backupCount: number;
  bpm: number | null;
  plugins?: string[];
  detectedKey?: string;
  detectedEnergy?: string;
  detectedLufs?: number | null;
  detectedPeakDb?: number | null;
  key?: string;
  energy?: 'Low' | 'Medium' | 'High';
  tags?: string[];
  moodboardImages?: string[];
  milestones?: { id: string; timestamp: number; note: string; hasAudio: boolean; audioExt?: string | null; projectExt: string }[];
  wavFiles: { name: string; path: string; created: number }[];
  projectFiles: ProjectFile[];
}

export interface Collection {
  id: string;
  name: string;
  type: 'ep' | 'album' | 'playlist';
  projects: string[];
  status?: string;
  lastModified?: number;
  releaseDate?: string;
  coverImage?: string;
}

export interface AudioMarker {
  time: number;
  text: string;
}

export interface CompareABState {
  milestoneAudioPath: string;
  milestoneName: string;
  activeTrack: 'A' | 'B';
  gainDb?: number;
}

export interface DbData {
  projectsDir?: string;
  scanPaths?: string[];
  autoPlayAudio?: boolean;
  sampleVaultPath?: string;
  theme?: string;
  wipLimit?: number;
  collections?: Collection[];
  artistProfile?: ArtistProfile;
  projects: Record<string, {
    notes?: string;
    heart: boolean;
    active: boolean;
    hidden: boolean;
    status: string;
    colorTag: string;
    plays?: number;
    markers?: Record<string, AudioMarker[]>;
    opens?: number;
    key?: string;
    energy?: 'Low' | 'Medium' | 'High';
    linkedAudio?: { name: string; path: string };
    pinnedBouncePath?: string;
    priority?: TrackPriority;
    tasks?: TrackTask[];
    timeSpentSeconds?: number;
    timeGoalSeconds?: number;
    referenceTrack?: { name: string; path: string; trimDb?: number };
  }>;
}

const AbletonIcon = ({ size = 16, color = "currentColor" }: { size?: number, color?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"><path fill={color} d="M0 6.4v11.2h1.6V6.4zm3.2 0v11.2h1.6V6.4zm3.2 0v11.2H8V6.4zm3.2 0v11.2h1.6V6.4zm3.2 0V8H24V6.4zm0 3.2v1.6H24V9.6zm0 3.2v1.6H24v-1.6zm0 3.2v1.6H24V16z" /></svg>
);

const FLStudioIcon = ({ size = 16, color = "currentColor" }: { size?: number, color?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 48 48"><path fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" d="M14.81 16.195c-1.19 2.081-2.379 5.55-2.775 7.631c-1.388 7.037.198 18.236 3.964 19.525c3.865 1.288 10.307-6.046 13.479-11.398c1.387-2.28 2.676-6.244 2.973-9.118" /><path fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" d="M24.622 11.933c-.793-1.387-2.874-3.37-4.857-3.27h0c-4.261.099-7.83 3.964-7.334 6.739c.397 1.685 3.965.198 7.83-.793m9.911 4.261c1.486 2.479 3.171 5.452 4.559 5.452c2.478.099 2.28-6.541-.496-9.614c-1.09-1.288-3.766-1.883-5.847-1.288" /><path fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" d="M26.505 12.627c4.856 1.685 4.162 4.46 3.37 6.244c-.992 2.478-4.163 5.253-6.74 4.46h0c-2.577-.793-4.163-5.352-2.478-9.614c.991-2.478 3.37-1.883 5.848-1.09M32.65 4.5c-.992.694-2.18 1.784-3.271 3.27c-1.09 1.487-2.379 3.668-2.874 4.758" /></svg>
);

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [dbData, setDbData] = useState<DbData>({ projects: {} });
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('dashboard');
  const [showNewCollection, setShowNewCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionType, setNewCollectionType] = useState<'ep' | 'album' | 'playlist'>('ep');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterStatus, setFilterStatus] = useState('All Status');
  const [smartFilter, setSmartFilter] = useState<'all' | 'has-bounce' | 'no-bounce' | 'high-energy' | 'active-bounce' | '120-130'>('all');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'bpm' | 'key' | 'modified' | 'plays' | 'status'>('default');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [hideDone, setHideDone] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState(true);
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [isRendering, setIsRendering] = useState<Record<string, boolean>>({});
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [showingMilestoneInput, setShowingMilestoneInput] = useState(false);
  const [milestoneNote, setMilestoneNote] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'track' | 'versions' | 'creative'>('track');
  const [newTaskText, setNewTaskText] = useState('');
  const [attachTaskTimestamp, setAttachTaskTimestamp] = useState(false);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [isRouletteOpen, setIsRouletteOpen] = useState(false);
  const [activeTimer, setActiveTimer] = useState<{ projectId: string; startedAt: number; elapsedSec: number } | null>(null);
  const [exitBreadcrumb, setExitBreadcrumb] = useState<{ projectId: string; sessionSec: number; text: string } | null>(null);
  const [wipWarning, setWipWarning] = useState<string | null>(null);
  const [collectionViewMode, setCollectionViewMode] = useState<'release' | 'table'>('release');
  const [refAutoMatch, setRefAutoMatch] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const notesTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Audio Player State (audioTime isolated in Zustand store to prevent 10fps App re-renders)
  const [currentAudio, setCurrentAudio] = useState<AudioState | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const audioDuration = usePlayerTimeStore((s) => s.audioDuration);
  const [volume, setVolume] = useState(1);
  const [newMarkerTime, setNewMarkerTime] = useState<number | null>(null);
  const [newMarkerText, setNewMarkerText] = useState('');
  const [newMarkerAlsoTask, setNewMarkerAlsoTask] = useState(true);
  const [compareAB, setCompareAB] = useState<CompareABState | null>(null);
  const waveformRef = React.useRef<HTMLDivElement>(null);
  const wavesurfer = React.useRef<WaveSurfer | null>(null);
  const compareAudioRef = React.useRef<HTMLAudioElement>(null);
  const audioElementRef = React.useRef<HTMLAudioElement | null>(null);

  // Note that electronAPI is exposed via preload script
  const api = (window as any).electronAPI;

  const loadData = async () => {
    if (!api) return;
    setLoading(true);
    // Load DB
    const db = await api.getDbData();
    const loadedDbData = db || { projects: {} };
    setDbData(loadedDbData);

    // Apply Theme
    if (loadedDbData.theme) {
      document.body.className = `theme-${loadedDbData.theme}`;
    } else {
      document.body.className = 'theme-cyanic';
    }

    // Scan using configured directories
    const pathsToScan = loadedDbData.scanPaths || (loadedDbData.projectsDir ? [loadedDbData.projectsDir] : []);
    if (pathsToScan.length > 0) {
      const scanResult = await api.scanProjects(pathsToScan);
      setProjects(scanResult);
    } else {
      setProjects([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();

    let unsubProjectsChanged = () => { };
    let unsubMetadataUpdated = () => { };

    if (api) {
      if (api.onProjectsChanged) {
        unsubProjectsChanged = api.onProjectsChanged(() => {
          loadData();
        });
      }

      if (api.onMetadataUpdated) {
        unsubMetadataUpdated = api.onMetadataUpdated((payload: any) => {
          const updates: Project[] = Array.isArray(payload) ? payload : [payload];
          const updateMap = new Map(updates.map(u => [u.id, u]));
          setProjects(prev => prev.map(proj => {
            const u = updateMap.get(proj.id);
            return u ? { ...proj, ...u } : proj;
          }));
        });
      }
    }

    return () => {
      unsubProjectsChanged();
      unsubMetadataUpdated();
    };
  }, []);

  const shouldAutoPlayRef = useRef(false);

  // Initialize WaveSurfer
  useEffect(() => {
    if (waveformRef.current && !wavesurfer.current) {
      const audio = new Audio();
      audioElementRef.current = audio;
      const bodyStyle = getComputedStyle(document.body);
      const accentColor = bodyStyle.getPropertyValue('--accent').trim() || '#38bdf8';
      const isLightTheme = document.body.classList.contains('theme-te') || document.body.classList.contains('theme-nextwork-light');

      wavesurfer.current = WaveSurfer.create({
        container: waveformRef.current,
        waveColor: isLightTheme ? 'rgba(0, 0, 0, 0.22)' : 'rgba(255, 255, 255, 0.22)',
        progressColor: accentColor,
        cursorColor: accentColor,
        barWidth: 2,
        barGap: 2,
        barRadius: 2,
        height: 30,
        normalize: true,
        media: audio,
      });

      wavesurfer.current.on('play', () => {
        setIsPlaying(true);
        setIsAudioLoading(false);
        if (compareAudioRef.current && compareABRef.current) {
          compareAudioRef.current.play().catch(() => {});
        }
      });
      wavesurfer.current.on('pause', () => {
        setIsPlaying(false);
        if (compareAudioRef.current && compareABRef.current) {
          compareAudioRef.current.pause();
        }
      });
      wavesurfer.current.on('finish', () => setIsPlaying(false));
      wavesurfer.current.on('timeupdate', (currentTime) => usePlayerTimeStore.getState().setAudioTime(currentTime));
      wavesurfer.current.on('seeking', (currentTime) => {
        if (compareAudioRef.current && compareABRef.current) {
          compareAudioRef.current.currentTime = currentTime;
        }
      });
      wavesurfer.current.on('ready', (duration) => {
        usePlayerTimeStore.getState().setAudioDuration(duration);
        setIsAudioLoading(false);
        if (shouldAutoPlayRef.current) {
          shouldAutoPlayRef.current = false;
          wavesurfer.current?.play().catch(() => {});
        }
      });
      wavesurfer.current.on('error', (err) => {
        console.error("WaveSurfer error:", err);
        setIsAudioLoading(false);
      });
    }
    return () => {
      if (wavesurfer.current) {
        wavesurfer.current.destroy();
        wavesurfer.current = null;
      }
    };
  }, []);

  // Load audio when currentAudio changes (play cleanly on 'ready' to avoid load/play races)
  useEffect(() => {
    if (wavesurfer.current && currentAudio) {
      setIsAudioLoading(true);
      shouldAutoPlayRef.current = Boolean(currentAudio.forcePlay || dbData.autoPlayAudio !== false);
      const fileUrl = 'file://' + currentAudio.path.split('/').map(encodeURIComponent).join('/');
      wavesurfer.current.load(fileUrl).catch(() => {
        setIsAudioLoading(false);
      });
    }
  }, [currentAudio]);

  const compareABRef = React.useRef(compareAB);
  useEffect(() => {
    compareABRef.current = compareAB;
  }, [compareAB]);

  // Handle hidden compare audio source and volume
  useEffect(() => {
    if (compareAB && compareAudioRef.current) {
      const encodedUrl = 'file://' + compareAB.milestoneAudioPath.split('/').map(encodeURIComponent).join('/');
      if (compareAudioRef.current.src !== encodedUrl) {
        compareAudioRef.current.src = encodedUrl;
        if (wavesurfer.current) {
          compareAudioRef.current.currentTime = wavesurfer.current.getCurrentTime();
        }
        if (isPlaying) {
          compareAudioRef.current.play().catch(console.error);
        }
      }
      const gainScale = compareAB.gainDb ? Math.pow(10, compareAB.gainDb / 20) : 1;
      const bVol = Math.min(1, Math.max(0.02, volume * gainScale));
      compareAudioRef.current.volume = compareAB.activeTrack === 'B' ? bVol : 0;
      if (wavesurfer.current) {
        wavesurfer.current.setVolume(compareAB.activeTrack === 'A' ? volume : 0);
      }
    } else {
      if (compareAudioRef.current) {
        compareAudioRef.current.volume = 0;
        compareAudioRef.current.pause();
      }
      if (wavesurfer.current) {
        wavesurfer.current.setVolume(volume);
      }
    }
  }, [compareAB, volume, isPlaying]);

  // Studio Session Timer tick (#7)
  useEffect(() => {
    if (!activeTimer) return;
    const interval = setInterval(() => {
      setActiveTimer((prev) =>
        prev ? { ...prev, elapsedSec: Math.max(0, Math.floor((Date.now() - prev.startedAt) / 1000)) } : null
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [activeTimer?.projectId, activeTimer?.startedAt]);



  const syncWaveSurferTheme = () => {
    if (!wavesurfer.current) return;
    const bodyStyle = getComputedStyle(document.body);
    const accentColor = bodyStyle.getPropertyValue('--accent').trim() || '#38bdf8';
    const isLightTheme = document.body.classList.contains('theme-te');
    wavesurfer.current.setOptions({
      waveColor: isLightTheme ? 'rgba(0, 0, 0, 0.22)' : 'rgba(255, 255, 255, 0.22)',
      progressColor: accentColor,
      cursorColor: accentColor,
    });
  };

  useEffect(() => {
    syncWaveSurferTheme();
  }, [dbData.theme]);

  const handleSelectTheme = (themeName: string) => {
    const updatedDb = { ...dbData, theme: themeName };
    setDbData(updatedDb);
    // Suppress all transitions during theme switch so colors snap instead of smearing
    const suppressStyle = document.createElement('style');
    suppressStyle.textContent = '*,*::before,*::after{transition:none !important}';
    document.head.appendChild(suppressStyle);
    document.body.className = `theme-${themeName}`;
    void document.body.offsetHeight;
    syncWaveSurferTheme();
    requestAnimationFrame(() => {
      suppressStyle.remove();
    });
    if (api) api.saveDbData(updatedDb);
  };

  const handleSelectDirectory = async () => {
    if (!api) return;
    const dir = await api.selectDirectory();
    if (dir) {
      const newData = { ...dbData, projectsDir: dir };
      saveDb(newData);
      await api.updateWatcher(dir);
      loadData();
    }
  };

  const saveDb = (newData: DbData) => {
    setDbData(newData);
    if (api) api.saveDbData(newData);
  };

  const toggleHeart = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const current = dbData.projects[id] || { notes: '', heart: false, active: false };
    const newData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [id]: { ...current, heart: !current.heart }
      }
    };
    saveDb(newData);
  };

  const updateNotes = (id: string, notes: string) => {
    const current = dbData.projects[id] || { notes: '', heart: false, active: false };
    const newData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [id]: { ...current, notes }
      }
    };
    saveDb(newData);
  };

  const createCollection = () => {
    if (!newCollectionName.trim()) return;
    const newCollection: Collection = {
      id: Date.now().toString(),
      name: newCollectionName.trim(),
      type: newCollectionType,
      projects: [],
      status: 'Draft',
      lastModified: Date.now()
    };
    const newData = {
      ...dbData,
      collections: [...(dbData.collections || []), newCollection]
    };
    saveDb(newData);
    setNewCollectionName('');
    setShowNewCollection(false);
  };

  const toggleProjectInCollection = (collectionId: string, projectId: string) => {
    const collections = [...(dbData.collections || [])];
    const colIndex = collections.findIndex(c => c.id === collectionId);
    if (colIndex === -1) return;

    const projectIds = [...collections[colIndex].projects];
    const pIndex = projectIds.indexOf(projectId);

    if (pIndex === -1) {
      projectIds.push(projectId);
    } else {
      projectIds.splice(pIndex, 1);
    }

    collections[colIndex] = {
      ...collections[colIndex],
      projects: projectIds,
      lastModified: Date.now()
    };

    saveDb({ ...dbData, collections });
  };
  const updateCollection = (collectionId: string, patch: Partial<Collection>) => {
    const collections = [...(dbData.collections || [])];
    const colIndex = collections.findIndex(c => c.id === collectionId);
    if (colIndex === -1) return;
    collections[colIndex] = {
      ...collections[colIndex],
      ...patch,
      lastModified: Date.now(),
    };
    saveDb({ ...dbData, collections });
  };

  const updateCollectionStatus = (collectionId: string, status: string) => {
    updateCollection(collectionId, { status });
  };

  const updateArtistProfile = (profile: ArtistProfile) => {
    const newData = { ...dbData, artistProfile: profile };
    saveDb(newData);
  };

  const setProjectStage = (id: string, stage: ProductionStage) => {
    const current = dbData.projects[id] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    const prevStage = normalizeStage(current.status);
    const activeStages: ProductionStage[] = ['Arrangement', 'Mixing', 'Mastering'];
    const wipCap = dbData.wipLimit ?? 5;

    if (activeStages.includes(stage) && !activeStages.includes(prevStage)) {
      const currentActiveCount = projects.filter((p) => {
        if (p.id === id) return false;
        return activeStages.includes(normalizeStage(dbData.projects[p.id]?.status));
      }).length;
      if (currentActiveCount + 1 > wipCap) {
        setWipWarning(
          `Focus Cap reached: ${currentActiveCount + 1}/${wipCap} active tracks in flight. Finish or archive one to keep momentum!`
        );
      }
    }

    const newData = { ...dbData, projects: { ...dbData.projects, [id]: { ...current, status: stage } } };
    saveDb(newData);
  };

  // Song Time Tracker & Studio Session Timer (#7)
  const startTrackTimer = (projectId: string) => {
    if (activeTimer?.projectId === projectId) return;
    if (activeTimer) {
      // Flush previous timer silently before switching
      const prevCur = dbData.projects[activeTimer.projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
      const flushedSec = (prevCur.timeSpentSeconds || 0) + activeTimer.elapsedSec;
      saveDb({
        ...dbData,
        projects: { ...dbData.projects, [activeTimer.projectId]: { ...prevCur, timeSpentSeconds: flushedSec } },
      });
    }
    setActiveTimer({ projectId, startedAt: Date.now(), elapsedSec: 0 });
  };

  const stopTrackTimer = () => {
    if (!activeTimer) return;
    const { projectId, elapsedSec } = activeTimer;
    const sessionSec = Math.max(1, elapsedSec);
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, timeSpentSeconds: (current.timeSpentSeconds || 0) + sessionSec },
      },
    });
    setActiveTimer(null);
    setExitBreadcrumb({ projectId, sessionSec, text: '' });
  };

  const submitExitBreadcrumb = () => {
    if (!exitBreadcrumb) return;
    const note = exitBreadcrumb.text.trim();
    if (note) {
      const current = dbData.projects[exitBreadcrumb.projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
      const newTask: TrackTask = {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: `Next session: ${note}`,
        done: false,
        createdAt: Date.now(),
      };
      saveDb({
        ...dbData,
        projects: {
          ...dbData.projects,
          [exitBreadcrumb.projectId]: { ...current, tasks: [newTask, ...(current.tasks || [])] },
        },
      });
    }
    setExitBreadcrumb(null);
  };

  // Pin Primary Bounce (#8)
  const pinProjectBounce = (projectId: string, bouncePath: string) => {
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    const nextPinned = current.pinnedBouncePath === bouncePath ? undefined : bouncePath;
    saveDb({
      ...dbData,
      projects: { ...dbData.projects, [projectId]: { ...current, pinnedBouncePath: nextPinned } },
    });
  };

  // Loudness-Matched Reference Track A/B (#9)
  const handleSelectReferenceTrack = async (projectId: string) => {
    if (!api?.selectAudioFile) return;
    const filePath = await api.selectAudioFile();
    if (!filePath) return;
    const fileName = filePath.split(/[\\/]/).pop() || filePath;
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, referenceTrack: { name: fileName, path: filePath, trimDb: current.referenceTrack?.trimDb ?? -3 } },
      },
    });
  };

  const updateReferenceTrimDb = (projectId: string, trimDb: number) => {
    const current = dbData.projects[projectId];
    if (!current?.referenceTrack) return;
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, referenceTrack: { ...current.referenceTrack, trimDb } },
      },
    });
    if (compareAB && compareAB.milestoneAudioPath === current.referenceTrack.path) {
      setCompareAB({ ...compareAB, gainDb: trimDb });
    }
  };

  const toggleReferenceAB = (project: Project) => {
    const ref = dbData.projects[project.id]?.referenceTrack;
    if (!ref) return;
    if (compareAB && compareAB.milestoneAudioPath === ref.path) {
      setCompareAB({ ...compareAB, activeTrack: compareAB.activeTrack === 'A' ? 'B' : 'A' });
      return;
    }
    const autoGainDb =
      refAutoMatch && typeof project.detectedLufs === 'number'
        ? Math.max(-12, Math.min(6, Math.round((project.detectedLufs - -9) * 10) / 10))
        : ref.trimDb ?? 0;
    setCompareAB({
      milestoneAudioPath: ref.path,
      milestoneName: `Ref: ${ref.name}`,
      activeTrack: 'B',
      gainDb: autoGainDb,
    });
  };

  // Demo Roulette triage helpers (#11)
  const reviveProject = (projectId: string) => {
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, status: 'Arrangement', heart: true, priority: current.priority && current.priority !== 'none' ? current.priority : 'high' },
      },
    });
  };

  const archiveProject = (projectId: string) => {
    setProjectStage(projectId, 'Archived');
  };

  const toggleStatus = (id: string) => {
    const current = dbData.projects[id] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    const nextStatus = getNextStage(current.status);
    const newData = { ...dbData, projects: { ...dbData.projects, [id]: { ...current, status: nextStatus } } };
    saveDb(newData);
  };

  const setProjectPriority = (id: string, priority: TrackPriority) => {
    const current = dbData.projects[id] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    const newData = { ...dbData, projects: { ...dbData.projects, [id]: { ...current, priority } } };
    saveDb(newData);
  };

  const addTrackTask = (projectId: string, text: string, timestamp?: number) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    const existing = current.tasks || [];
    const newTask: TrackTask = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      done: false,
      ...(timestamp !== undefined ? { timestamp } : {}),
      createdAt: Date.now(),
    };
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, tasks: [...existing, newTask] },
      },
    });
  };

  const toggleTrackTask = (projectId: string, taskId: string) => {
    const current = dbData.projects[projectId];
    if (!current?.tasks) return;
    const updatedTasks = current.tasks.map(t => t.id === taskId ? { ...t, done: !t.done } : t);
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, tasks: updatedTasks },
      },
    });
  };

  const deleteTrackTask = (projectId: string, taskId: string) => {
    const current = dbData.projects[projectId];
    if (!current?.tasks) return;
    const updatedTasks = current.tasks.filter(t => t.id !== taskId);
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, tasks: updatedTasks },
      },
    });
  };

  const applyTaskTemplate = (projectId: string, templateKey: 'mixdown' | 'release') => {
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: 'Idea', colorTag: '' };
    const existing = current.tasks || [];
    const existingTexts = new Set(existing.map(t => t.text.toLowerCase()));
    const toAdd: TrackTask[] = TASK_TEMPLATES[templateKey].items
      .filter(item => !existingTexts.has(item.toLowerCase()))
      .map((text, idx) => ({
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        done: false,
        createdAt: Date.now() + idx,
      }));
    if (toAdd.length === 0) return;
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, tasks: [...existing, ...toAdd] },
      },
    });
  };

  const addWaveformComment = (projectId: string, audioPath: string, time: number, text: string, alsoAddTask = false) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const projectData = dbData.projects[projectId] || { notes: '', active: false, hidden: false, status: '', colorTag: '', heart: false };
    const projectMarkers = projectData.markers || {};
    const trackMarkers = projectMarkers[audioPath] || [];
    const newMarker: AudioMarker = { time, text: trimmed };
    const updatedMarkers = { ...projectMarkers, [audioPath]: [...trackMarkers, newMarker] };

    let nextTasks = projectData.tasks || [];
    if (alsoAddTask) {
      const task: TrackTask = {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: trimmed,
        done: false,
        timestamp: time,
        createdAt: Date.now(),
      };
      nextTasks = [...nextTasks, task];
    }

    const updatedDb: DbData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: {
          ...projectData,
          markers: updatedMarkers,
          tasks: nextTasks,
        },
      },
    };
    saveDb(updatedDb);
  };

  const deleteWaveformComment = (projectId: string, audioPath: string, markerIndex: number) => {
    const projectData = dbData.projects[projectId];
    if (!projectData?.markers?.[audioPath]) return;
    const nextTrackMarkers = projectData.markers[audioPath].filter((_, idx) => idx !== markerIndex);
    const updatedDb: DbData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: {
          ...projectData,
          markers: {
            ...projectData.markers,
            [audioPath]: nextTrackMarkers,
          },
        },
      },
    };
    saveDb(updatedDb);
  };

  const convertCommentToTask = (projectId: string, marker: AudioMarker) => {
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: '', colorTag: '' };
    const existing = current.tasks || [];
    const newTask: TrackTask = {
      id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      text: marker.text,
      done: false,
      timestamp: marker.time,
      createdAt: Date.now(),
    };
    saveDb({
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, tasks: [...existing, newTask] },
      },
    });
  };

  const seekToTaskTimestamp = (project: Project, seconds: number) => {
    const bounces = getProjectBounces(project);
    if (bounces.length === 0) return;
    const isPlayingThis = currentAudio && (currentAudio.projectId === project.id || bounces.some(b => b.path === currentAudio.path));
    if (isPlayingThis && wavesurfer.current) {
      const dur = wavesurfer.current.getDuration();
      if (dur > 0) {
        wavesurfer.current.seekTo(Math.max(0, Math.min(1, seconds / dur)));
        if (!isPlaying) wavesurfer.current.play().catch(() => {});
      }
    } else {
      const target = bounces[0];
      setCurrentAudio({ path: target.path, name: target.name, projectId: project.id, forcePlay: true });
      const seekOnce = (dur: number) => {
        if (dur > 0) wavesurfer.current?.seekTo(Math.max(0, Math.min(1, seconds / dur)));
      };
      wavesurfer.current?.once('ready', seekOnce);
    }
  };

  const toggleHidden = (id: string) => {
    const current = dbData.projects[id] || {};
    const newData = { ...dbData, projects: { ...dbData.projects, [id]: { ...current, hidden: !current.hidden } } };
    saveDb(newData);
  };

  const openInFinder = (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    if (api) api.openInFinder(path);
  };

  const incrementProjectStat = (projectId: string, stat: 'plays' | 'opens') => {
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: '', colorTag: '' };
    const nextVal = (current[stat] || 0) + 1;
    const newData: DbData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, [stat]: nextVal }
      }
    };
    saveDb(newData);
  };

  const launchAbleton = (e: React.MouseEvent, path: string, projectId?: string) => {
    e.stopPropagation();
    if (projectId) {
      incrementProjectStat(projectId, 'opens');
      startTrackTimer(projectId);
    }
    // Assuming we launch the .als/.flp file directly
    if (api) api.launchAbleton(path);
  };

  const openNotesWindow = () => {
    if (api) api.openNotesWindow();
  };

  const getRelativeTime = (timestamp: number) => {
    const diffMs = Date.now() - timestamp;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays > 0) return `${diffDays}d ago`;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours > 0) return `${diffHours}h ago`;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    return `${diffMins}m ago`;
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const selectedDbInfo = selectedProjectId ? dbData.projects[selectedProjectId] : null;

  const handleSort = (col: 'default' | 'name' | 'bpm' | 'key' | 'modified' | 'plays' | 'status') => {
    if (sortBy === col) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(col);
      setSortDir(col === 'name' || col === 'key' ? 'asc' : 'desc');
    }
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (value.trim() && (selectedCollectionId === 'dashboard' || selectedCollectionId === 'mindmap')) {
      setSelectedCollectionId('all');
    }
  };

  const insertMarkdownSyntax = (projectId: string, prefix: string, suffix = '', placeholder = '') => {
    const current = dbData.projects[projectId]?.notes || '';
    const el = notesTextareaRef.current;
    if (!el) {
      updateNotes(projectId, `${current}${current ? '\n' : ''}${prefix}${placeholder}${suffix}`);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const next = current.slice(0, start) + prefix + selected + suffix + current.slice(end);
    updateNotes(projectId, next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const toggleMarkdownCheckboxAtLine = (projectId: string, lineNumber?: number) => {
    const current = dbData.projects[projectId]?.notes || '';
    const lines = current.split('\n');
    const toggleLine = (line: string) =>
      line.replace(/^(\s*[-*+]\s+\[)([ xX])(\])/, (_m, before, state, after) => {
        return `${before}${state.toLowerCase() === 'x' ? ' ' : 'x'}${after}`;
      });

    if (lineNumber && lineNumber >= 1 && lineNumber <= lines.length) {
      const nextLine = toggleLine(lines[lineNumber - 1]);
      if (nextLine !== lines[lineNumber - 1]) {
        lines[lineNumber - 1] = nextLine;
        updateNotes(projectId, lines.join('\n'));
        return;
      }
    }
    // Fallback: toggle first checkbox line if position wasn't provided
    const idx = lines.findIndex((l) => /^\s*[-*+]\s+\[[ xX]\]/.test(l));
    if (idx !== -1) {
      lines[idx] = toggleLine(lines[idx]);
      updateNotes(projectId, lines.join('\n'));
    }
  };

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter(p => {
      const dbInfo = dbData.projects[p.id] || {};
      const stage = normalizeStage(dbInfo.status);

      if (q) {
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesFolder = (p.topFolder || '').toLowerCase().includes(q);
        const matchesTag = p.tags?.some(t => t.toLowerCase().includes(q));
        const matchesPlugin = p.plugins?.some(pl => pl.toLowerCase().includes(q));
        const matchesKey = (dbInfo.key || p.detectedKey || '').toLowerCase().includes(q);
        const matchesBpm = p.bpm ? `${p.bpm} bpm ${p.bpm}bpm`.includes(q) : false;
        const matchesBounce = p.wavFiles?.some(w => w.name.toLowerCase().includes(q));
        const matchesFile = p.projectFiles?.some(f => f.name.toLowerCase().includes(q));
        const matchesNotes = (dbInfo.notes || '').toLowerCase().includes(q);
        const matchesTasks = (dbInfo.tasks || []).some(t => t.text.toLowerCase().includes(q));
        const matchesStage = stage.toLowerCase().includes(q);
        const matchesPriority = (dbInfo.priority || '').toLowerCase().includes(q);
        if (
          !matchesName &&
          !matchesFolder &&
          !matchesTag &&
          !matchesPlugin &&
          !matchesKey &&
          !matchesBpm &&
          !matchesBounce &&
          !matchesFile &&
          !matchesNotes &&
          !matchesTasks &&
          !matchesStage &&
          !matchesPriority
        ) {
          return false;
        }
      }

      // Check status filter
      if (filterStatus !== 'All Status') {
        if (stage !== filterStatus) return false;
      }

      // Check smart filter presets
      if (smartFilter === 'has-bounce' && (!p.wavFiles || p.wavFiles.length === 0)) return false;
      if (smartFilter === 'no-bounce' && p.wavFiles && p.wavFiles.length > 0) return false;
      if (smartFilter === 'high-energy' && (dbInfo.energy || p.detectedEnergy) !== 'High') return false;
      if (smartFilter === 'active-bounce' && (!['Arrangement', 'Mixing', 'Mastering'].includes(stage) || !p.wavFiles || p.wavFiles.length === 0)) return false;
      if (smartFilter === '120-130' && (!p.bpm || p.bpm < 120 || p.bpm > 130)) return false;

      // Check hide done (hides Released & Archived)
      if (hideDone && (stage === 'Released' || stage === 'Archived')) return false;

      // Check collections
      if (selectedCollectionId !== 'all' && selectedCollectionId !== 'board' && selectedCollectionId !== 'listening' && selectedCollectionId !== 'dashboard' && selectedCollectionId !== 'mindmap') {
        if (selectedCollectionId.startsWith('folder:')) {
          const folder = selectedCollectionId.replace('folder:', '');
          if (p.topFolder !== folder) return false;
        } else if (selectedCollectionId.startsWith('tag:')) {
          const targetTag = selectedCollectionId.replace('tag:', '');
          if (!p.tags || !p.tags.includes(targetTag)) return false;
        } else {
          const col = (dbData.collections || []).find(c => c.id === selectedCollectionId);
          if (!col || !col.projects.includes(p.id)) return false;
        }
      }

      return true;
    }).sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'name') return a.name.localeCompare(b.name) * dir;
      if (sortBy === 'bpm') return ((a.bpm || 0) - (b.bpm || 0)) * dir;
      if (sortBy === 'key') {
        const ak = CAMELOT_RANK[dbData.projects[a.id]?.key || a.detectedKey || ''] ?? 99;
        const bk = CAMELOT_RANK[dbData.projects[b.id]?.key || b.detectedKey || ''] ?? 99;
        return (ak - bk) * dir;
      }
      if (sortBy === 'modified') return (a.lastModified - b.lastModified) * dir;
      if (sortBy === 'plays') return ((dbData.projects[a.id]?.plays || 0) - (dbData.projects[b.id]?.plays || 0)) * dir;
      if (sortBy === 'status') return (dbData.projects[a.id]?.status || '').localeCompare(dbData.projects[b.id]?.status || '') * dir;

      // Default: Hearts first, then last modified desc
      const aHeart = dbData.projects[a.id]?.heart ? 1 : 0;
      const bHeart = dbData.projects[b.id]?.heart ? 1 : 0;
      if (aHeart !== bHeart) return bHeart - aHeart;
      return b.lastModified - a.lastModified;
    });
  }, [projects, search, dbData.projects, dbData.collections, filterStatus, smartFilter, hideDone, selectedCollectionId, sortBy, sortDir]);

  // Smart Bounce Ranking + Pinned Primary Bounce (#8)
  const getProjectBounces = (project: Project) => {
    const info = dbData.projects[project.id];
    const linked = info?.linkedAudio;
    const pinnedPath = info?.pinnedBouncePath;
    const list = project.wavFiles ? [...project.wavFiles] : [];
    if (linked && !list.some(w => w.path === linked.path)) {
      list.unshift({ name: linked.name, path: linked.path, created: Date.now() });
    }
    return list.sort((a, b) => {
      if (pinnedPath) {
        if (a.path === pinnedPath && b.path !== pinnedPath) return -1;
        if (b.path === pinnedPath && a.path !== pinnedPath) return 1;
      }
      if (linked) {
        if (a.path === linked.path && b.path !== linked.path) return -1;
        if (b.path === linked.path && a.path !== linked.path) return 1;
      }
      const scoreDiff = scoreBounceFilename(b.name) - scoreBounceFilename(a.name);
      if (scoreDiff !== 0) return scoreDiff;
      return (b.created || 0) - (a.created || 0);
    });
  };

  const handleLinkBounce = async (projectId: string) => {
    if (!api?.selectAudioFile) return;
    const filePath = await api.selectAudioFile();
    if (!filePath) return;
    const fileName = filePath.split(/[\\/]/).pop() || filePath;
    const current = dbData.projects[projectId] || { notes: '', heart: false, active: false, hidden: false, status: '', colorTag: '' };
    const updatedDb: DbData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [projectId]: { ...current, linkedAudio: { name: fileName, path: filePath } }
      }
    };
    saveDb(updatedDb);
    setCurrentAudio({ path: filePath, name: fileName, projectId, forcePlay: true });
  };

  const handleProjectSelect = (project: Project) => {
    setSelectedProjectId(project.id);
    setIsRightSidebarOpen(true);
    setIsRenaming(false);
    const bounces = getProjectBounces(project);
    if (bounces.length > 0) {
      const latestBounce = bounces[0];
      setCurrentAudio({ path: latestBounce.path, name: latestBounce.name, projectId: project.id, forcePlay: dbData.autoPlayAudio !== false });
    }
  };

  const playNext = () => {
    if (!currentAudio) return;
    const currentIndex = filteredProjects.findIndex(p => p.wavFiles?.some(w => w.path === currentAudio.path));
    if (currentIndex !== -1) {
      for (let i = currentIndex + 1; i < filteredProjects.length; i++) {
        if (filteredProjects[i].wavFiles && filteredProjects[i].wavFiles.length > 0) {
          handleProjectSelect(filteredProjects[i]);
          const nextBounce = filteredProjects[i].wavFiles[0];
          setCurrentAudio({ path: nextBounce.path, name: nextBounce.name, forcePlay: true });
          return;
        }
      }
    }
  };

  const playPrevious = () => {
    if (!currentAudio) {
      if (filteredProjects.length > 0 && filteredProjects[0].wavFiles && filteredProjects[0].wavFiles.length > 0) {
        handleProjectSelect(filteredProjects[0]);
        setCurrentAudio({ path: filteredProjects[0].wavFiles[0].path, name: filteredProjects[0].wavFiles[0].name, forcePlay: true });
      }
      return;
    }
    const currentIndex = filteredProjects.findIndex(p => p.wavFiles?.some(w => w.path === currentAudio.path));
    if (currentIndex !== -1) {
      if (wavesurfer.current && wavesurfer.current.getCurrentTime() > 3) {
        wavesurfer.current.seekTo(0);
        return;
      }
      for (let i = currentIndex - 1; i >= 0; i--) {
        if (filteredProjects[i].wavFiles && filteredProjects[i].wavFiles.length > 0) {
          handleProjectSelect(filteredProjects[i]);
          const prevBounce = filteredProjects[i].wavFiles[0];
          setCurrentAudio({ path: prevBounce.path, name: prevBounce.name, forcePlay: true });
          return;
        }
      }
    } else {
      wavesurfer.current?.seekTo(0);
    }
  };

  const togglePlay = (audioPath: string, audioName: string, projectId?: string) => {
    if (projectId) {
      setSelectedProjectId(projectId);
      setIsRightSidebarOpen(true);
      setIsRenaming(false);
    }
    const isSameTrack = currentAudio?.path === audioPath && (!projectId || !currentAudio.projectId || currentAudio.projectId === projectId);
    if (isSameTrack) {
      wavesurfer.current?.playPause();
    } else {
      if (projectId) incrementProjectStat(projectId, 'plays');
      setCurrentAudio({ path: audioPath, name: audioName, projectId, forcePlay: true });
    }
  };

  const filteredProjectsRef = useRef(filteredProjects);
  filteredProjectsRef.current = filteredProjects;
  const selectedProjectIdRef = useRef(selectedProjectId);
  selectedProjectIdRef.current = selectedProjectId;
  const selectedCollectionIdRef = useRef(selectedCollectionId);
  selectedCollectionIdRef.current = selectedCollectionId;
  const handleProjectSelectRef = useRef(handleProjectSelect);
  handleProjectSelectRef.current = handleProjectSelect;

  // Global Keyboard Shortcuts (attached once via refs to avoid listener thrashing)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickSearchOpen(prev => !prev);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement)?.isContentEditable) {
        return;
      }

      const list = filteredProjectsRef.current;
      if (e.code === 'Space') {
        e.preventDefault();
        wavesurfer.current?.playPause();
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (list.length === 0) return;
        const idx = list.findIndex(p => p.id === selectedProjectIdRef.current);
        const next = list[Math.min(idx + 1, list.length - 1)];
        if (next) handleProjectSelectRef.current(next);
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (list.length === 0) return;
        const idx = list.findIndex(p => p.id === selectedProjectIdRef.current);
        const prev = list[Math.max(idx - 1, 0)];
        if (prev) handleProjectSelectRef.current(prev);
      } else if (e.key === 'ArrowRight' && wavesurfer.current) {
        e.preventDefault();
        const dur = wavesurfer.current.getDuration();
        if (dur > 0) wavesurfer.current.seekTo(Math.min(1, (wavesurfer.current.getCurrentTime() + 5) / dur));
      } else if (e.key === 'ArrowLeft' && wavesurfer.current) {
        e.preventDefault();
        const dur = wavesurfer.current.getDuration();
        if (dur > 0) wavesurfer.current.seekTo(Math.max(0, (wavesurfer.current.getCurrentTime() - 5) / dur));
      } else if (e.key.toLowerCase() === 'a' && compareABRef.current) {
        setCompareAB(prev => prev ? { ...prev, activeTrack: 'A' } : null);
      } else if (e.key.toLowerCase() === 'b' && compareABRef.current) {
        setCompareAB(prev => prev ? { ...prev, activeTrack: 'B' } : null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const togglePlayGlobal = () => {
    if (wavesurfer.current) {
      wavesurfer.current.playPause();
    }
  };


  const handleKeyActivate = (action: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      action();
    }
  };

  return (
    <div className="app-container">
      <div className="titlebar">
        <div className="titlebar-title">SXM Browser</div>
      </div>

      <div className="content-area">
        <div className="topbar">
          <div className="search-bar">
            <Search size={15} />
            <Input
              ref={searchInputRef}
              type="text"
              aria-label="Search projects"
              placeholder="Search songs, BPM, key, tags..."
              className="input"
              style={{ background: 'transparent', border: 'none', fontSize: '13px' }}
              value={search}
              spellCheck={false}
              onChange={e => handleSearchChange(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Escape' && search) {
                  setSearch('');
                }
              }}
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch('')}
                className="sx-icon-btn"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: '5px',
                  background: 'var(--overlay-2)',
                  flexShrink: 0,
                }}
              >
                <X size={12} />
              </button>
            ) : (
              <button
                type="button"
                aria-label="Open Quick Song Finder"
                title="Quick Song Finder (⌘K)"
                onClick={() => setIsQuickSearchOpen(true)}
                className="sx-kbd"
                style={{
                  flexShrink: 0,
                  cursor: 'pointer',
                  height: '22px',
                  padding: '0 6px',
                  fontSize: '11px',
                }}
              >
                ⌘K
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums', paddingRight: '2px' }}>
              <Folder size={13} style={{ marginRight: '5px' }} /> {filteredProjects.length}/{projects.length}
            </span>

            <select
              className="collection-select"
              style={{ height: '34px', padding: '0 10px', fontSize: '12px' }}
              value={smartFilter}
              onChange={e => setSmartFilter(e.target.value as any)}
              title="Smart Filter Preset"
            >
              <option value="all">Smart: All</option>
              <option value="has-bounce">Has Bounce</option>
              <option value="no-bounce">No Bounce</option>
              <option value="high-energy">High Energy</option>
              <option value="active-bounce">Active + Bounce</option>
              <option value="120-130">120–130 BPM</option>
            </select>

            <select
              className="collection-select"
              style={{ height: '34px', padding: '0 10px', fontSize: '12px' }}
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              title="Filter by Production Stage"
            >
              <option value="All Status">All Stages</option>
              {PRODUCTION_STAGES.map(stage => (
                <option key={stage} value={stage}>{stage}</option>
              ))}
            </select>

            <Button
              className={`button ${hideDone ? 'primary' : ''}`}
              style={{ height: '34px', padding: '0 12px', fontSize: '12px' }}
              onClick={() => setHideDone(!hideDone)}
            >
              Hide Done
            </Button>
          </div>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            {activeTimer && (() => {
              const timerProj = projects.find(p => p.id === activeTimer.projectId);
              return (
                <div
                  aria-label="Active Studio Timer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    height: '32px',
                    // 4px inset on the button side keeps the 24px Stop pill concentric with the 32px outer pill
                    padding: '0 4px 0 10px',
                    borderRadius: '999px',
                    background: 'color-mix(in srgb, var(--accent) 14%, var(--overlay-1))',
                    boxShadow: '0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent)',
                    fontSize: '12px',
                    fontWeight: 600,
                    lineHeight: 1,
                    color: 'var(--text-main)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Timer size={14} strokeWidth={2} color="var(--accent)" style={{ flexShrink: 0 }} />
                  <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {timerProj?.name || 'Session'}
                  </span>
                  <span style={{ color: 'var(--accent)', fontVariantNumeric: 'tabular-nums', minWidth: '4ch', textAlign: 'right' }}>
                    {formatClockTime(activeTimer.elapsedSec)}
                  </span>
                  <button
                    type="button"
                    aria-label="Stop Studio Timer"
                    onClick={stopTrackTimer}
                    className="sx-pill"
                    style={{
                      height: '24px',
                      gap: '4px',
                      // optical: icon side gets 2px less padding than the text side
                      padding: '0 10px 0 8px',
                      background: 'var(--accent)',
                      color: 'var(--primary-foreground, #040910)',
                      border: 'none',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    <Square size={9} fill="currentColor" strokeWidth={0} /> Stop
                  </button>
                </div>
              );
            })()}
            <Button variant="secondary" onClick={() => setIsSettingsOpen(true)}>
              <Settings size={16} /> Settings
            </Button>
            <Button onClick={loadData}>
              {loading ? 'Scanning...' : 'Scan Projects'}
            </Button>
            <div style={{ width: '1px', height: '24px', background: 'var(--border-color)' }}></div>
            <Button variant="ghost" size="icon" aria-label="Toggle Sidebar" onClick={() => setIsRightSidebarOpen(!isRightSidebarOpen)} title="Toggle Right Sidebar">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={isRightSidebarOpen ? 'close' : 'open'}
                  initial={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }}
                  animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                  exit={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }}
                  transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                  style={{ display: 'inline-flex', alignItems: 'center' }}
                >
                  {isRightSidebarOpen ? <PanelRightClose size={18} color="var(--accent)" /> : <PanelRightOpen size={18} />}
                </motion.span>
              </AnimatePresence>
            </Button>
          </div>
        </div>

        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Left Navigation Sidebar */}
          <div className="left-sidebar">
            <div className="left-sidebar-scroll sx-scroll-fade-bottom">
            <div
              role="button"
              tabIndex={0}
              className={`collection-item ${selectedCollectionId === 'dashboard' ? 'active' : ''}`}
              onClick={() => setSelectedCollectionId('dashboard')}
              onKeyDown={handleKeyActivate(() => setSelectedCollectionId('dashboard'))}
            >
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`collection-item ${selectedCollectionId === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCollectionId('all')}
              onKeyDown={handleKeyActivate(() => setSelectedCollectionId('all'))}
              style={{ marginTop: '8px' }}
            >
              <Library size={18} />
              <span>All Projects</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`collection-item ${selectedCollectionId === 'board' ? 'active' : ''}`}
              onClick={() => setSelectedCollectionId('board')}
              onKeyDown={handleKeyActivate(() => setSelectedCollectionId('board'))}
              style={{ marginTop: '8px' }}
            >
              <Columns3 size={18} />
              <span>Board</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`collection-item ${selectedCollectionId === 'listening' ? 'active' : ''}`}
              onClick={() => setSelectedCollectionId('listening')}
              onKeyDown={handleKeyActivate(() => setSelectedCollectionId('listening'))}
              style={{ marginTop: '8px' }}
            >
              <Headphones size={18} />
              <span>Listening Room</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              className="collection-item"
              onClick={() => setIsRouletteOpen(true)}
              onKeyDown={handleKeyActivate(() => setIsRouletteOpen(true))}
              style={{ marginTop: '8px' }}
            >
              <Dices size={18} />
              <span>Demo Roulette</span>
            </div>

            <div
              role="button"
              tabIndex={0}
              className={`collection-item ${selectedCollectionId === 'mindmap' ? 'active' : ''}`}
              onClick={() => setSelectedCollectionId('mindmap')}
              onKeyDown={handleKeyActivate(() => setSelectedCollectionId('mindmap'))}
              style={{ marginTop: '8px' }}
            >
              <Network size={18} />
              <span>Mind Map</span>
            </div>

            <div style={{ marginTop: '16px' }}>
              <div className="collection-header">
                <span>Collections</span>
                <Button variant="ghost" size="icon" style={{ width: 24, height: 24 }} aria-label="New Collection" onClick={() => setShowNewCollection(!showNewCollection)}>
                  <Plus size={14} />
                </Button>
              </div>

              {showNewCollection && (
                <div style={{ background: 'var(--overlay-1)', padding: '12px', borderRadius: '10px', border: '1px solid var(--glass-border)', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <Input
                    className="input"
                    style={{ fontSize: '12px' }}
                    placeholder="Collection Name"
                    value={newCollectionName}
                    onChange={e => setNewCollectionName(e.target.value)}
                    autoFocus
                  />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select
                      className="collection-select"
                      style={{ flex: 1 }}
                      value={newCollectionType}
                      onChange={e => setNewCollectionType(e.target.value as any)}
                    >
                      <option value="ep">EP</option>
                      <option value="album">Album</option>
                      <option value="playlist">Playlist</option>
                    </select>
                    <Button size="sm" onClick={createCollection}>Add</Button>
                  </div>
                </div>
              )}

              {(dbData.collections || []).map(col => (
                <div
                  key={col.id}
                  role="button"
                  tabIndex={0}
                  className={`collection-item ${selectedCollectionId === col.id ? 'active' : ''}`}
                  onClick={() => setSelectedCollectionId(col.id)}
                  onKeyDown={handleKeyActivate(() => setSelectedCollectionId(col.id))}
                >
                  {col.type === 'ep' ? <Disc size={16} /> : col.type === 'album' ? <Library size={16} /> : <ListMusic size={16} />}
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{col.name}</span>
                  <span className="collection-badge">{col.projects.length}</span>
                </div>
              ))}
            </div>

            <div style={{ marginTop: '16px' }}>
              <div className="collection-header">
                <span>Folders</span>
              </div>

              {/* Dynamic Folders */}
              {(() => {
                const folders: Record<string, number> = {};
                projects.forEach(p => {
                  if (!folders[p.topFolder]) folders[p.topFolder] = 0;
                  folders[p.topFolder]++;
                });
                return Object.keys(folders).sort().map(folder => (
                  <div
                    key={folder}
                    role="button"
                    tabIndex={0}
                    className={`collection-item ${selectedCollectionId === 'folder:' + folder ? 'active' : ''}`}
                    onClick={() => setSelectedCollectionId('folder:' + folder)}
                    onKeyDown={handleKeyActivate(() => setSelectedCollectionId('folder:' + folder))}
                  >
                    <FolderOpen size={16} />
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{folder}</span>
                    <span className="collection-badge">{folders[folder]}</span>
                  </div>
                ));
              })()}
            </div>

            <div style={{ marginTop: '16px' }}>
              <div className="collection-header">
                <span>Tags</span>
              </div>

              {/* Dynamic Tags */}
              {(() => {
                const tagCounts: Record<string, number> = {};
                projects.forEach(p => {
                  if (p.tags) {
                    p.tags.forEach(tag => {
                      if (!tagCounts[tag]) tagCounts[tag] = 0;
                      tagCounts[tag]++;
                    });
                  }
                });
                return Object.keys(tagCounts).sort().map(tag => (
                  <div
                    key={tag}
                    role="button"
                    tabIndex={0}
                    className={`collection-item ${selectedCollectionId === 'tag:' + tag ? 'active' : ''}`}
                    onClick={() => setSelectedCollectionId('tag:' + tag)}
                    onKeyDown={handleKeyActivate(() => setSelectedCollectionId('tag:' + tag))}
                  >
                    <span style={{ color: 'var(--accent)', fontWeight: 'bold' }}>#</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tag}</span>
                    <span className="collection-badge">{tagCounts[tag]}</span>
                  </div>
                ));
              })()}
            </div>
            </div>
          </div>

          <div
            className={`main-content ${selectedCollectionId === 'dashboard' ? 'sx-scroll-fade-y' : ''}`}
            style={{
              overflowY: selectedCollectionId === 'dashboard' ? 'auto' : 'hidden',
              padding: selectedCollectionId === 'mindmap' ? 0 : selectedCollectionId === 'dashboard' ? '20px 24px 64px' : undefined,
            }}
          >
            {wipWarning && (
              <div
                role="status"
                aria-label="WIP Limit Banner"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '8px 10px 8px 14px',
                  marginBottom: '10px',
                  borderRadius: '12px',
                  background: 'color-mix(in srgb, #f97316 14%, var(--bg-panel))',
                  boxShadow: '0 0 0 1px color-mix(in srgb, #f97316 45%, transparent)',
                  color: 'var(--text-main)',
                  fontSize: '12px',
                  flexShrink: 0,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <AlertTriangle size={14} color="color-mix(in srgb, #f97316 82%, var(--text-main))" style={{ flexShrink: 0 }} />
                  <span>{wipWarning}</span>
                </span>
                <button
                  type="button"
                  aria-label="Dismiss WIP warning"
                  onClick={() => setWipWarning(null)}
                  className="sx-pill"
                  style={{
                    height: '28px',
                    padding: '0 10px',
                    borderRadius: '8px',
                    border: '1px solid color-mix(in srgb, #f97316 35%, transparent)',
                    background: 'color-mix(in srgb, #f97316 12%, transparent)',
                    color: 'var(--text-main)',
                    flexShrink: 0,
                  }}
                >
                  Keep Going <X size={12} />
                </button>
              </div>
            )}
            {exitBreadcrumb && (
              <div
                role="dialog"
                aria-label="Session Exit Breadcrumb"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  padding: '8px 10px 8px 14px',
                  marginBottom: '10px',
                  borderRadius: '14px',
                  background: 'color-mix(in srgb, var(--accent) 12%, var(--bg-panel))',
                  boxShadow: '0 0 0 1px var(--accent), 0 8px 24px rgba(0, 0, 0, 0.18)',
                  fontSize: '12px',
                  flexShrink: 0,
                }}
              >
                <span style={{ fontWeight: 700, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums' }}>
                  Session logged ({formatDurationHours(exitBreadcrumb.sessionSec)}) — Leave a breadcrumb:
                </span>
                <input
                  type="text"
                  autoFocus
                  aria-label="Next session breadcrumb"
                  placeholder="What's the very next thing to fix tomorrow?"
                  value={exitBreadcrumb.text}
                  onChange={(e) => setExitBreadcrumb({ ...exitBreadcrumb, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitExitBreadcrumb();
                    if (e.key === 'Escape') setExitBreadcrumb(null);
                  }}
                  className="input"
                  style={{
                    flex: '1 1 220px',
                    height: '30px',
                    background: 'var(--bg-panel)',
                    borderRadius: '7px',
                    padding: '0 10px',
                    fontSize: '12px',
                  }}
                />
                <Button type="button" className="button primary" style={{ height: '28px', borderRadius: '7px', fontSize: '11px', padding: '0 12px', justifyContent: 'center' }} onClick={submitExitBreadcrumb}>
                  Pin Task
                </Button>
                <Button type="button" variant="ghost" style={{ height: '28px', borderRadius: '7px', fontSize: '11px', padding: '0 10px', justifyContent: 'center' }} onClick={() => setExitBreadcrumb(null)}>
                  Skip
                </Button>
              </div>
            )}
            {selectedCollectionId === 'dashboard' ? (
              <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}><Loader2 className="animate-spin" size={24} /></div>}>
                <Dashboard projects={projects} dbData={dbData} privacyMode={privacyMode} onProjectClick={(p) => { setSelectedCollectionId('all'); handleProjectSelect(p); }} updateArtistProfile={updateArtistProfile} />
              </Suspense>
            ) : (
              <>
                {selectedCollectionId !== 'all' && (
                  (() => {
                    const activeCol = (dbData.collections || []).find(c => c.id === selectedCollectionId);
                    if (!activeCol) return null;
                    return (
                      <div className="collection-header-panel">
                        <div style={{ flex: 1 }}>
                          <h2 style={{ marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {activeCol.type === 'ep' ? <Disc size={20} /> : activeCol.type === 'album' ? <Library size={20} /> : <ListMusic size={20} />}
                            {activeCol.name}
                          </h2>
                          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            Last modified: {activeCol.lastModified ? new Date(activeCol.lastModified).toLocaleString() : 'Unknown'}
                            &nbsp;&nbsp;•&nbsp;&nbsp;
                            {activeCol.projects.length} tracks
                          </div>
                        </div>
                        <div>
                          <select
                            className="collection-select"
                            style={{ padding: '6px 12px', fontSize: '13px' }}
                            value={activeCol.status || 'Draft'}
                            onChange={(e) => updateCollectionStatus(activeCol.id, e.target.value)}
                          >
                            <option value="Draft">Draft</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Mixed">Mixed</option>
                            <option value="Mastered">Mastered</option>
                            <option value="Released">Released</option>
                            <option value="Archived">Archived</option>
                          </select>
                        </div>
                      </div>
                    );
                  })()
                )}

                {projects.length === 0 && !loading ? (
                  <div className="empty-state">
                    <FolderOpen size={48} className="empty-icon" />
                    <h3>{(dbData.scanPaths?.length || dbData.projectsDir) ? 'No Projects Found' : 'No Folder Selected'}</h3>
                    <p>
                      {(dbData.scanPaths?.length || dbData.projectsDir)
                        ? 'No Ableton or FL Studio sets were found in the selected folder.'
                        : 'Select your master projects directory to begin scanning.'}
                    </p>
                    {!(dbData.scanPaths?.length || dbData.projectsDir) && (
                      <Button style={{ marginTop: '16px' }} onClick={handleSelectDirectory}>
                        Select Projects Folder
                      </Button>
                    )}
                  </div>
                ) : selectedCollectionId === 'board' ? (
                  <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}><Loader2 className="animate-spin" size={24} /></div>}>
                    <KanbanBoard
                      projects={filteredProjects}
                      dbData={dbData}
                      searchQuery={search}
                      onSearchChange={handleSearchChange}
                      selectedProjectId={selectedProjectId}
                      currentAudio={currentAudio}
                      isPlaying={isPlaying}
                      isAudioLoading={isAudioLoading}
                      privacyMode={privacyMode}
                      getProjectBounces={getProjectBounces}
                      onSelectProject={handleProjectSelect}
                      onTogglePlay={togglePlay}
                      onChangeStage={setProjectStage}
                    />
                  </Suspense>
                ) : selectedCollectionId === 'listening' ? (
                  <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}><Loader2 className="animate-spin" size={24} /></div>}>
                    <ListeningRoom
                      projects={filteredProjects}
                      dbData={dbData}
                      currentAudio={currentAudio}
                      isPlaying={isPlaying}
                      isAudioLoading={isAudioLoading}
                      privacyMode={privacyMode}
                      getProjectBounces={getProjectBounces}
                      onTogglePlay={togglePlay}
                      onSelectProject={handleProjectSelect}
                      onToggleHeart={(pid) => toggleHeart({ stopPropagation: () => {} } as React.MouseEvent, pid)}
                      onChangeStage={setProjectStage}
                      onOpenInDaw={(proj) => {
                        const target = proj.projectFiles?.[0]?.path || proj.path;
                        incrementProjectStat(proj.id, 'opens');
                        startTrackTimer(proj.id);
                        if (api) api.launchAbleton(target);
                      }}
                      onSeekTo={(sec) => {
                        if (audioDuration > 0) wavesurfer.current?.seekTo(Math.min(1, Math.max(0, sec / audioDuration)));
                      }}
                      onAddWaveformComment={addWaveformComment}
                      onDeleteWaveformComment={deleteWaveformComment}
                      onConvertCommentToTask={convertCommentToTask}
                    />
                  </Suspense>
                ) : (dbData.collections || []).some(c => c.id === selectedCollectionId) && collectionViewMode === 'release' ? (
                  (() => {
                    const activeCol = (dbData.collections || []).find(c => c.id === selectedCollectionId)!;
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => setCollectionViewMode('release')}
                            style={{ fontSize: '11px', fontWeight: 600, padding: '3px 10px', borderRadius: '999px', border: '1px solid var(--accent)', background: 'color-mix(in srgb, var(--accent) 18%, transparent)', color: 'var(--accent)', cursor: 'pointer' }}
                          >
                            Release Builder
                          </button>
                          <button
                            type="button"
                            onClick={() => setCollectionViewMode('table')}
                            style={{ fontSize: '11px', fontWeight: 600, padding: '3px 10px', borderRadius: '999px', border: '1px solid var(--panel-border)', background: 'var(--overlay-1)', color: 'var(--text-muted)', cursor: 'pointer' }}
                          >
                            Table View
                          </button>
                        </div>
                        <div style={{ flex: 1, minHeight: 0 }}>
                          <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}><Loader2 className="animate-spin" size={24} /></div>}>
                            <ReleaseBuilder
                              collection={activeCol}
                              projects={projects}
                              allProjects={projects}
                              dbData={dbData}
                              currentAudio={currentAudio}
                              isPlaying={isPlaying}
                              isAudioLoading={isAudioLoading}
                              privacyMode={privacyMode}
                              getProjectBounces={getProjectBounces}
                              onSelectProject={handleProjectSelect}
                              onTogglePlay={togglePlay}
                              onUpdateCollection={updateCollection}
                              onAddTrackToCollection={(cid, pid) => {
                                const col = (dbData.collections || []).find(c => c.id === cid);
                                if (col && !col.projects.includes(pid)) {
                                  updateCollection(cid, { projects: [...col.projects, pid] });
                                }
                              }}
                              onRemoveTrackFromCollection={(cid, pid) => {
                                const col = (dbData.collections || []).find(c => c.id === cid);
                                if (col) {
                                  updateCollection(cid, { projects: col.projects.filter(id => id !== pid) });
                                }
                              }}
                              onOpenInDaw={(proj) => {
                                const target = proj.projectFilePath || proj.projectFiles?.[0]?.path || proj.path;
                                incrementProjectStat(proj.id, 'opens');
                                startTrackTimer(proj.id);
                                if (api) api.launchAbleton(target);
                              }}
                              onCreateNewSong={async (cid, songName, daw, openNow) => {
                                if (!api?.createDawProject) return;
                                const baseDir = (dbData.scanPaths && dbData.scanPaths[0]) || dbData.projectsDir;
                                if (!baseDir) {
                                  alert('Please select a Projects Folder in Settings first.');
                                  return;
                                }
                                const col = (dbData.collections || []).find(c => c.id === cid);
                                const res = await api.createDawProject({
                                  baseDir,
                                  folderName: col?.name || '',
                                  songName,
                                  daw,
                                  openNow,
                                });
                                if (!res?.success) {
                                  alert('Could not create song: ' + (res?.error || 'Unknown error'));
                                  return;
                                }
                                const pathsToScan = (dbData.scanPaths && dbData.scanPaths.length > 0)
                                  ? dbData.scanPaths
                                  : (dbData.projectsDir ? [dbData.projectsDir] : []);
                                const scanned: Project[] = await api.scanProjects(pathsToScan);
                                setProjects(scanned);
                                const createdProj = scanned.find(
                                  p => p.projectFilePath === res.projectFilePath || p.path === res.projectDir || p.projectFiles?.some(f => f.path === res.projectFilePath)
                                );
                                if (createdProj && col && !col.projects.includes(createdProj.id)) {
                                  updateCollection(cid, { projects: [...col.projects, createdProj.id] });
                                  setSelectedProjectId(createdProj.id);
                                  if (openNow) startTrackTimer(createdProj.id);
                                }
                              }}
                            />
                          </Suspense>
                        </div>
                      </div>
                    );
                  })()
                ) : selectedCollectionId === 'mindmap' ? (
                  <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}><Loader2 className="animate-spin" size={24} /></div>}>
                    <ProjectGraph
                      projects={projects}
                      onProjectClick={(project) => {
                        setSelectedProjectId(project.id);
                        setIsRightSidebarOpen(true);
                      }}
                    />
                  </Suspense>
                ) : (
                  <div className="project-list" style={{ overflowX: 'auto' }}>
                    <div style={{ minWidth: 798, display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <div className="table-header">
                      <div></div> {/* Color */}
                      <div role="button" tabIndex={0} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }} onClick={() => handleSort('name')} onKeyDown={handleKeyActivate(() => handleSort('name'))} title="Sort by Name">
                        Name {sortBy === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : <ArrowUpDown size={11} style={{ opacity: 0.4 }} />}
                      </div>
                      <div role="button" tabIndex={0} style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('bpm')} onKeyDown={handleKeyActivate(() => handleSort('bpm'))} title="Sort by BPM">
                        BPM {sortBy === 'bpm' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </div>
                      <div role="button" tabIndex={0} style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('key')} onKeyDown={handleKeyActivate(() => handleSort('key'))} title="Sort by Camelot Key">
                        Audio {sortBy === 'key' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </div>
                      <div style={{ textAlign: 'center' }}>Project</div>
                      <div style={{ textAlign: 'center' }}>Folder</div>
                      <div role="button" tabIndex={0} style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('modified')} onKeyDown={handleKeyActivate(() => handleSort('modified'))} title="Sort by Last Modified">
                        Modified {sortBy === 'modified' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </div>
                      <div role="button" tabIndex={0} style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => handleSort('status')} onKeyDown={handleKeyActivate(() => handleSort('status'))} title="Sort by Status">
                        Status {sortBy === 'status' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                      </div>
                      <div></div> {/* Notes */}
                      <div></div> {/* Heart */}
                      <div></div> {/* Eye */}
                    </div>

                    <div className="sx-scroll-fade-y" style={{ flex: 1, minHeight: 0 }}>
                      <Virtuoso
                        style={{ height: '100%', overflowX: 'hidden', overflowY: 'scroll' }}
                        data={filteredProjects}
                        components={{
                          Header: () => <div style={{ height: 8 }} />,
                          Footer: () => <div style={{ height: 60 }} />,
                        }}
                        itemContent={(_, project) => {
                          const dbInfo = dbData.projects[project.id] || {};
                          const stage = normalizeStage(dbInfo.status);
                          const stageMeta = STAGE_META[stage];
                          const tasks = dbInfo.tasks || [];
                          const doneTasks = tasks.filter(t => t.done).length;
                          const relativeTime = getRelativeTime(project.lastModified);

                          return (
                            <div
                              key={project.id}
                              className={`table-row ${selectedProjectId === project.id ? 'active-row' : ''}`}
                              onClick={() => handleProjectSelect(project)}
                            >
                              {/* DAW Icon */}
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px' }} title={project.type === 'fl-studio' ? 'FL Studio' : 'Ableton Live'}>
                                {project.type === 'fl-studio' ? (
                                  <FLStudioIcon size={18} color="#FF7A00" />
                                ) : (
                                  <AbletonIcon size={18} color="var(--text-main)" />
                                )}
                              </div>

                              {/* Name */}
                              <div className="project-info" style={{ minWidth: 0, overflow: 'hidden' }}>
                                <div className={`project-title ${dbInfo.hidden || privacyMode ? 'privacy-blur' : ''}`} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={project.name}>
                                  {project.name}
                                </div>
                                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                  <div className={dbInfo.hidden || privacyMode ? 'privacy-blur' : ''} style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={project.topFolder}>
                                    {project.topFolder}
                                  </div>
                                  {(project.tags && project.tags.length > 0) || project.detectedKey || project.detectedEnergy || dbData.projects[project.id]?.key || dbData.projects[project.id]?.energy || tasks.length > 0 ? (
                                    <div style={{ display: 'flex', gap: '4px', overflow: 'hidden' }}>
                                      {tasks.length > 0 && (
                                        <span style={{ fontSize: '10px', padding: '1px 5px', background: doneTasks === tasks.length ? 'var(--health-green)' : 'var(--overlay-2)', color: doneTasks === tasks.length ? '#000' : 'var(--text-main)', borderRadius: '4px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                          ✓ {doneTasks}/{tasks.length}
                                        </span>
                                      )}
                                      {project.tags && project.tags.map(tag => (
                                        <span key={tag} style={{ fontSize: '10px', padding: '1px 4px', background: 'var(--accent)', color: '#000', borderRadius: '4px', whiteSpace: 'nowrap' }}>#{tag}</span>
                                      ))}
                                      {(project.detectedKey || dbData.projects[project.id]?.key) && (
                                        <span style={{ fontSize: '10px', padding: '1px 4px', background: 'var(--health-green)', color: '#000', borderRadius: '4px', whiteSpace: 'nowrap' }}>{dbData.projects[project.id]?.key || project.detectedKey}</span>
                                      )}
                                      {(project.detectedEnergy || dbData.projects[project.id]?.energy) && (
                                        <span style={{ fontSize: '10px', padding: '1px 4px', background: 'var(--health-orange)', color: '#000', borderRadius: '4px', whiteSpace: 'nowrap' }}>{dbData.projects[project.id]?.energy || project.detectedEnergy}</span>
                                      )}
                                    </div>
                                  ) : null}
                                </div>
                              </div>

                              {/* BPM */}
                              <div className="table-cell" style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums', color: 'var(--text-muted)' }}>
                                {project.bpm || '-'}
                              </div>

                              {/* Audio (draggable into DAW / Finder) */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                {(() => {
                                  const bounces = getProjectBounces(project);
                                  if (bounces.length === 0) return <span style={{ color: 'var(--text-muted)' }}>-</span>;
                                  const primary = bounces[0];
                                  const isThisProjectAudio = currentAudio?.projectId
                                    ? currentAudio.projectId === project.id && currentAudio.path === primary.path
                                    : currentAudio?.path === primary.path;
                                  return (
                                    <Button
                                      className="audio-btn"
                                      draggable
                                      title="Click to play • Drag into DAW or Finder"
                                      onDragStart={(e) => {
                                        e.preventDefault();
                                        if (api?.startDrag) api.startDrag(primary.path);
                                      }}
                                      onClick={(e) => { e.stopPropagation(); togglePlay(primary.path, primary.name, project.id); }}
                                    >
                                      {isThisProjectAudio && isAudioLoading ? (
                                        <Loader2 className="animate-spin" size={12} />
                                      ) : isThisProjectAudio && isPlaying ? (
                                        <><Pause size={10} fill="currentColor" /> Pause</>
                                      ) : (
                                        <><Play size={10} fill="currentColor" /> Play</>
                                      )}
                                    </Button>
                                  );
                                })()}
                              </div>

                              {/* Project */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                <Button variant="secondary" style={{ padding: '4px 8px', fontSize: '11px', background: 'transparent' }} onClick={(e) => launchAbleton(e, project.projectFilePath || project.path, project.id)}>
                                  Project
                                </Button>
                              </div>

                              {/* Folder */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                <Button variant="ghost" size="icon" style={{ width: 26, height: 26 }} aria-label="Open in Finder" onClick={(e) => openInFinder(e, project.path)}>
                                  <FolderOpen size={14} />
                                </Button>
                              </div>

                              {/* Modified */}
                              <div className="table-cell" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '11px' }}>
                                {relativeTime}
                              </div>

                              {/* Status / Production Stage */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={`Stage: ${stage}`}
                                  title={`Stage: ${stage} (click to advance)`}
                                  className="status-badge"
                                  style={{
                                    background: stageMeta.bg,
                                    color: stageMeta.color,
                                    borderColor: `color-mix(in srgb, ${stageMeta.color} 40%, transparent)`,
                                    height: '24px',
                                    padding: '0 6px',
                                    fontSize: '10px',
                                  }}
                                  onClick={(e) => { e.stopPropagation(); toggleStatus(project.id); }}
                                >
                                  {stageMeta.short}
                                </Button>
                              </div>

                              {/* Notes */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                <Button
                                  aria-label="Notes"
                                  className="action-btn"
                                  style={{ width: 26, height: 26 }}
                                  title={dbInfo.notes ? "Has Notes" : "No Notes"}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleProjectSelect(project);
                                    if (api?.openNotesWindow) {
                                      api.openNotesWindow();
                                    } else {
                                      setIsRightSidebarOpen(true);
                                    }
                                  }}
                                >
                                  <LayoutPanelLeft size={14} style={{ opacity: dbInfo.notes ? 1 : 0.3 }} />
                                </Button>
                              </div>

                              {/* Heart */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                <Button variant="ghost" size="icon" style={{ width: 26, height: 26 }} aria-label="Toggle Favorite" onClick={(e) => toggleHeart(e, project.id)}>
                                  <AnimatePresence mode="popLayout" initial={false}>
                                    <motion.span
                                      key={dbInfo.heart ? 'hearted' : 'unhearted'}
                                      initial={{ scale: 0.5, opacity: 0.4 }}
                                      animate={{ scale: 1, opacity: 1 }}
                                      transition={{ type: 'spring', duration: 0.25, bounce: 0 }}
                                      style={{ display: 'inline-flex', alignItems: 'center' }}
                                    >
                                      <Heart size={14} fill={dbInfo.heart ? '#ff3366' : 'none'} color={dbInfo.heart ? '#ff3366' : 'var(--text-muted)'} />
                                    </motion.span>
                                  </AnimatePresence>
                                </Button>
                              </div>

                              {/* Hide */}
                              <div className="table-cell" style={{ display: 'flex', justifyContent: 'center' }}>
                                <Button variant="ghost" size="icon" style={{ width: 26, height: 26 }} aria-label="Toggle Visibility" onClick={(e) => { e.stopPropagation(); toggleHidden(project.id); }}>
                                  <EyeOff size={14} style={{ opacity: dbInfo.hidden ? 1 : 0.3 }} />
                                </Button>
                              </div>
                            </div>
                          );
                        }}
                      />
                    </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sidebar */}
          <AnimatePresence initial={false}>
            {selectedProjectId && selectedProject && isRightSidebarOpen && (
              <motion.div
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className="sidebar"
                style={{ width: 320, flexShrink: 0, overflowX: 'hidden' }}
              >
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <div className="sidebar-header" style={{ flexDirection: 'column', alignItems: 'flex-start', paddingBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%', gap: '8px', marginBottom: '4px' }}>
                      {isRenaming ? (
                        <Input
                          autoFocus
                          className="input"
                          style={{ fontSize: '18px', padding: '4px 8px', flex: 1, minWidth: 0 }}
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={async (e) => {
                            if (e.key === 'Enter') {
                              if (renameValue.trim() && renameValue !== selectedProject.name && api) {
                                const newName = renameValue.trim();
                                const result = await api.renameProject(selectedProject.path, newName);
                                if (result.success) {
                                  const oldPath = selectedProject.path;
                                  const newPath = result.newPath;
                                  const oldId = selectedProject.id;
                                  const newId = oldId.replace(oldPath, newPath);
                                  const remap = (p: string) => p.startsWith(oldPath) ? newPath + p.slice(oldPath.length) : p;

                                  // Migrate dbData metadata (notes, heart, status, markers, plays, opens) and collection memberships
                                  const nextProjectsDb = { ...dbData.projects };
                                  if (nextProjectsDb[oldId]) {
                                    const oldEntry = nextProjectsDb[oldId];
                                    const remappedMarkers = oldEntry.markers
                                      ? Object.fromEntries(Object.entries(oldEntry.markers).map(([k, v]) => [remap(k), v]))
                                      : undefined;
                                    nextProjectsDb[newId] = { ...oldEntry, ...(remappedMarkers ? { markers: remappedMarkers } : {}) };
                                    delete nextProjectsDb[oldId];
                                  }
                                  const nextCollections = (dbData.collections || []).map(col => ({
                                    ...col,
                                    projects: col.projects.map(pid => pid === oldId ? newId : pid)
                                  }));
                                  saveDb({ ...dbData, projects: nextProjectsDb, collections: nextCollections });

                                  // Optimistically update all project paths for instant feedback
                                  setProjects(prev => prev.map(p => p.id === oldId ? {
                                    ...p,
                                    id: newId,
                                    name: newName,
                                    path: newPath,
                                    projectFilePath: p.projectFilePath ? remap(p.projectFilePath) : undefined,
                                    wavFiles: p.wavFiles.map(w => ({ ...w, path: remap(w.path) })),
                                    projectFiles: p.projectFiles.map(pf => ({ ...pf, path: remap(pf.path) })),
                                    moodboardImages: p.moodboardImages?.map(remap)
                                  } : p));
                                  setSelectedProjectId(newId);
                                } else {
                                  alert("Failed to rename project: " + result.error);
                                }
                              }
                              setIsRenaming(false);
                            } else if (e.key === 'Escape') {
                              setIsRenaming(false);
                            }
                          }}
                          onBlur={() => setIsRenaming(false)}
                        />
                      ) : (
                        <div className="sidebar-title" style={{ fontSize: '20px', display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                          <span
                            className={selectedDbInfo?.hidden || privacyMode ? 'privacy-blur' : ''}
                            style={{ minWidth: 0, overflowWrap: 'anywhere' }}
                          >
                            {selectedProject.name}
                          </span>
                          <Button variant="ghost" size="icon" style={{ width: 26, height: 26, flexShrink: 0 }} aria-label="Rename" onClick={() => { setRenameValue(selectedProject.name); setIsRenaming(true); }}>
                            <Edit3 size={14} />
                          </Button>
                        </div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <ReadinessRing
                          score={computeReadinessScore({
                            hasBounce: getProjectBounces(selectedProject).length > 0,
                            bpm: selectedProject.bpm,
                            key: selectedDbInfo?.key || selectedProject.detectedKey,
                            stage: normalizeStage(selectedDbInfo?.status),
                            tasks: selectedDbInfo?.tasks,
                            lufs: selectedProject.detectedLufs,
                            hasVisualOrNotes: !!(selectedProject.moodboardImages?.length || selectedDbInfo?.notes?.trim()),
                          })}
                          size={34}
                        />
                        <Button variant="ghost" size="icon" style={{ width: 28, height: 28, flexShrink: 0 }} aria-label="Open Notes Window" onClick={openNotesWindow} title="Pop out notes">
                          <LayoutPanelLeft size={16} />
                        </Button>
                      </div>
                    </div>
                    <div className={selectedDbInfo?.hidden || privacyMode ? 'privacy-blur' : ''} style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{selectedProject.topFolder}</div>
                    {selectedProject.tags && selectedProject.tags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {selectedProject.tags.map(tag => (
                          <span key={tag} style={{ fontSize: '11px', padding: '2px 8px', background: 'var(--accent)', color: 'var(--primary-foreground, #000)', borderRadius: '12px' }}>#{tag}</span>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: '8px', marginTop: '12px', width: '100%' }}>
                      <select
                        className="collection-select"
                        aria-label="Production Stage"
                        style={{ flex: 1, padding: '6px 8px', fontSize: '12px', fontWeight: 600, color: STAGE_META[normalizeStage(selectedDbInfo?.status)].color }}
                        value={normalizeStage(selectedDbInfo?.status)}
                        onChange={(e) => setProjectStage(selectedProject.id, e.target.value as ProductionStage)}
                      >
                        {PRODUCTION_STAGES.map(stage => (
                          <option key={stage} value={stage}>{stage}</option>
                        ))}
                      </select>
                      <select
                        className="collection-select"
                        aria-label="Track Priority"
                        style={{ flex: 1, padding: '6px 8px', fontSize: '12px' }}
                        value={selectedDbInfo?.priority || 'none'}
                        onChange={(e) => setProjectPriority(selectedProject.id, e.target.value as TrackPriority)}
                      >
                        {(Object.keys(PRIORITY_META) as TrackPriority[]).map(prio => (
                          <option key={prio} value={prio}>{PRIORITY_META[prio].label}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: 'flex', gap: '16px', marginTop: '12px', fontSize: '11px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><HardDrive size={12} /> {selectedProject.backupCount} backups</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><Play size={12} /> {selectedDbInfo?.plays || 0} plays</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}><FolderOpen size={12} /> {selectedDbInfo?.opens || 0} opens</span>
                    </div>

                    {/* 3-Tab Track Sheet Switcher */}
                    <div
                      role="tablist"
                      aria-label="Inspector sections"
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '3px',
                        marginTop: '14px',
                        width: '100%',
                        padding: '3px',
                        borderRadius: '10px',
                        background: 'var(--overlay-1)',
                        boxShadow: 'var(--shadow-border)',
                      }}
                    >
                      {([
                        { id: 'track', label: 'Track' },
                        { id: 'versions', label: 'Versions' },
                        { id: 'creative', label: 'Creative' },
                      ] as const).map(tab => {
                        const active = inspectorTab === tab.id;
                        const taskCount = tab.id === 'track' ? (selectedDbInfo?.tasks?.filter(t => !t.done).length || 0) : 0;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setInspectorTab(tab.id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              height: '28px',
                              padding: '0 8px',
                              fontSize: '11px',
                              fontWeight: 600,
                              lineHeight: 1,
                              borderRadius: '7px',
                              border: 'none',
                              cursor: 'pointer',
                              fontVariantNumeric: 'tabular-nums',
                              background: active ? 'var(--accent)' : 'transparent',
                              color: active ? 'var(--primary-foreground, #040910)' : 'var(--text-muted)',
                              transition: 'background-color 140ms var(--ease-out), color 140ms var(--ease-out)',
                            }}
                          >
                            {tab.label}{taskCount > 0 ? ` (${taskCount})` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="notes-area" style={{ padding: '16px 20px 20px', gap: '20px' }}>

                    {inspectorTab === 'track' && (
                      <>
                    {/* Bounces */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Bounce</div>
                        <Button variant="ghost" size="sm" style={{ padding: '2px 8px', fontSize: '11px', height: '22px' }} onClick={() => handleLinkBounce(selectedProject.id)} title="Manually link an export file for this project">
                          <Plus size={12} style={{ marginRight: '4px' }} /> Link Export
                        </Button>
                      </div>
                      {(() => {
                        const bounces = getProjectBounces(selectedProject);
                        if (bounces.length === 0) {
                          return (
                            <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '12px', background: 'var(--overlay-1)', borderRadius: '10px', textAlign: 'center' }}>
                              No matching bounce found — click <strong>Link Export</strong> above
                            </div>
                          );
                        }
                        const isCurrentProjectAudio = bounces.some(w => w.path === currentAudio?.path) && (!currentAudio?.projectId || currentAudio.projectId === selectedProject.id);
                        const activeBounce = isCurrentProjectAudio && currentAudio ? currentAudio : bounces[0];
                        return (
                          <>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginBottom: '4px' }}>
                              <select
                                className="collection-select"
                                style={{ flex: 1, minWidth: 0, padding: '8px 10px', fontSize: '13px' }}
                                onChange={(e) => {
                                  togglePlay(e.target.value, e.target.options[e.target.selectedIndex].text, selectedProject.id);
                                }}
                                value={activeBounce.path}
                              >
                                {bounces.map((w, i) => (
                                  <option key={i} value={w.path}>
                                    {selectedDbInfo?.pinnedBouncePath === w.path ? '[Pinned] ' : ''}{w.name}
                                  </option>
                                ))}
                              </select>
                              <Button
                                variant="secondary"
                                size="icon"
                                aria-label="Pin primary bounce"
                                title={selectedDbInfo?.pinnedBouncePath === activeBounce.path ? 'Unpin primary bounce' : 'Pin as primary bounce'}
                                onClick={() => pinProjectBounce(selectedProject.id, activeBounce.path)}
                                style={{
                                  width: 34,
                                  height: 34,
                                  flexShrink: 0,
                                  borderColor: selectedDbInfo?.pinnedBouncePath === activeBounce.path ? 'var(--accent)' : undefined,
                                  color: selectedDbInfo?.pinnedBouncePath === activeBounce.path ? 'var(--accent)' : undefined,
                                }}
                              >
                                <Pin size={14} />
                              </Button>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                              <Button
                                className="button primary"
                                style={{ flex: 1, justifyContent: 'center', height: '36px' }}
                                onClick={() => togglePlay(activeBounce.path, activeBounce.name, selectedProject.id)}
                              >
                                {isCurrentProjectAudio && isAudioLoading ? (
                                  <><Loader2 className="animate-spin" size={16} /> Loading...</>
                                ) : isPlaying && isCurrentProjectAudio ? <><Pause size={16} fill="currentColor" /> Pause</> : <><Play size={16} fill="currentColor" style={{ marginLeft: 1 }} /> Play</>}
                              </Button>
                              <Button
                                className="button"
                                draggable
                                style={{ height: '36px', width: '36px', padding: 0, justifyContent: 'center', cursor: 'grab' }}
                                title="Drag bounce into DAW or Finder"
                                onDragStart={(e) => {
                                  e.preventDefault();
                                  if (api?.startDrag) api.startDrag(activeBounce.path);
                                }}
                              >
                                <GripVertical size={16} />
                              </Button>
                              <Button
                                className="button"
                                style={{ height: '36px', width: '36px', padding: 0, justifyContent: 'center' }}
                                title="Send to Sample Vault"
                                onClick={async () => {
                                  if (!dbData.sampleVaultPath) {
                                    alert('Please set a Sample Vault Location in Settings first!');
                                    return;
                                  }
                                  if (api) {
                                    const res = await api.sendToVault(activeBounce.path, dbData.sampleVaultPath, selectedProject.name);
                                    if (res.success) {
                                      alert('Copied to Sample Vault!');
                                    } else {
                                      alert('Failed to copy: ' + res.error);
                                    }
                                  }
                                }}
                              >
                                <Disc size={16} />
                              </Button>
                            </div>
                          </>
                        );
                      })()}
                    </div>

                    {/* Studio Time Tracker (#7) */}
                    {(() => {
                      const isThisTimerActive = activeTimer?.projectId === selectedProject.id;
                      const savedSec = selectedDbInfo?.timeSpentSeconds || 0;
                      const liveSec = savedSec + (isThisTimerActive ? activeTimer.elapsedSec : 0);
                      const goalSec = selectedDbInfo?.timeGoalSeconds || 36000;
                      const pct = Math.min(100, Math.round((liveSec / goalSec) * 100));
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '14px', borderTop: '1px solid var(--panel-border)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', display: 'inline-flex', alignItems: 'center', gap: '6px', fontVariantNumeric: 'tabular-nums' }}>
                              <Timer size={13} color="var(--accent)" />
                              Time Invested: {formatDurationHours(liveSec)}
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              aria-label={isThisTimerActive ? 'Stop Track Timer' : 'Start Track Timer'}
                              className={`button ${isThisTimerActive ? 'primary' : ''}`}
                              style={{ height: '28px', borderRadius: '7px', fontSize: '11px', padding: '0 10px 0 8px', gap: '5px', fontVariantNumeric: 'tabular-nums' }}
                              onClick={() => (isThisTimerActive ? stopTrackTimer() : startTrackTimer(selectedProject.id))}
                            >
                              {isThisTimerActive ? (
                                <>
                                  <Square size={10} fill="currentColor" strokeWidth={0} /> Stop ({formatClockTime(activeTimer.elapsedSec)})
                                </>
                              ) : (
                                <>
                                  <Play size={10} fill="currentColor" style={{ transform: 'translateX(1px)' }} /> Start Session
                                </>
                              )}
                            </Button>
                          </div>
                          <div style={{ height: 5, borderRadius: 999, background: 'var(--overlay-2)', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent)', transition: 'width 200ms var(--ease-out)' }} />
                          </div>
                          <div style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between', fontVariantNumeric: 'tabular-nums' }}>
                            <span>Goal: {Math.round(goalSec / 3600)}h</span>
                            <span>{pct}% of target</span>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Actionable Tasks & Mix Checklist (Jira for Producers) */}
                    {(() => {
                      const tasks = selectedDbInfo?.tasks || [];
                      const doneCount = tasks.filter(t => t.done).length;
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <CheckSquare size={13} /> Tasks {tasks.length > 0 ? `(${doneCount}/${tasks.length})` : ''}
                            </div>
                            <div style={{ display: 'flex', gap: '4px' }}>
                              <Button variant="ghost" size="sm" style={{ padding: '2px 6px', fontSize: '10px', height: '22px' }} onClick={() => applyTaskTemplate(selectedProject.id, 'mixdown')} title="Add standard Mixdown checklist">
                                + Mixdown
                              </Button>
                              <Button variant="ghost" size="sm" style={{ padding: '2px 6px', fontSize: '10px', height: '22px' }} onClick={() => applyTaskTemplate(selectedProject.id, 'release')} title="Add Release Readiness checklist">
                                + Release
                              </Button>
                            </div>
                          </div>

                          {tasks.length > 0 && (
                            <div style={{ height: 4, borderRadius: 2, background: 'var(--overlay-2)', overflow: 'hidden' }}>
                              <div style={{
                                height: '100%',
                                width: `${Math.round((doneCount / tasks.length) * 100)}%`,
                                background: doneCount === tasks.length ? 'var(--health-green, #10b981)' : 'var(--accent)',
                                transition: 'width 160ms var(--ease-out)',
                              }} />
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            <Input
                              className="input"
                              style={{ flex: 1, fontSize: '12px', padding: '6px 8px' }}
                              placeholder="Add task... (Enter)"
                              value={newTaskText}
                              onChange={(e) => setNewTaskText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && newTaskText.trim()) {
                                  const ts = attachTaskTimestamp ? Math.floor(usePlayerTimeStore.getState().audioTime) : undefined;
                                  addTrackTask(selectedProject.id, newTaskText, ts);
                                  setNewTaskText('');
                                  setAttachTaskTimestamp(false);
                                }
                              }}
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              style={{
                                width: 30,
                                height: 30,
                                background: attachTaskTimestamp ? 'var(--accent-glow)' : 'var(--overlay-1)',
                                color: attachTaskTimestamp ? 'var(--accent)' : 'var(--text-muted)',
                                border: '1px solid var(--glass-border)',
                              }}
                              title={attachTaskTimestamp ? 'Will attach current playhead timestamp' : 'Attach current playhead timestamp'}
                              aria-label="Attach Timestamp"
                              onClick={() => setAttachTaskTimestamp(!attachTaskTimestamp)}
                            >
                              <Clock size={13} />
                            </Button>
                          </div>

                          {tasks.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              {tasks.map(task => (
                                <div
                                  key={task.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '7px 9px',
                                    borderRadius: '8px',
                                    background: 'var(--overlay-1)',
                                    border: '1px solid var(--panel-border)',
                                    fontSize: '12px',
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={task.done}
                                    onChange={() => toggleTrackTask(selectedProject.id, task.id)}
                                    style={{ accentColor: 'var(--accent)', width: 14, height: 14, cursor: 'pointer', flexShrink: 0 }}
                                  />
                                  <span style={{
                                    flex: 1,
                                    minWidth: 0,
                                    overflowWrap: 'anywhere',
                                    textDecoration: task.done ? 'line-through' : 'none',
                                    color: task.done ? 'var(--text-muted)' : 'var(--text-main)',
                                  }}>
                                    {task.text}
                                  </span>
                                  {task.timestamp !== undefined && (
                                    <button
                                      type="button"
                                      onClick={() => seekToTaskTimestamp(selectedProject, task.timestamp!)}
                                      title={`Jump to ${formatClockTime(task.timestamp)}`}
                                      style={{
                                        fontSize: '10px',
                                        padding: '1px 5px',
                                        borderRadius: '4px',
                                        border: 'none',
                                        cursor: 'pointer',
                                        background: 'color-mix(in srgb, var(--accent) 20%, transparent)',
                                        color: 'var(--accent)',
                                        fontVariantNumeric: 'tabular-nums',
                                        flexShrink: 0,
                                      }}
                                    >
                                      @{formatClockTime(task.timestamp)}
                                    </button>
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    style={{ width: 20, height: 20, opacity: 0.6, flexShrink: 0 }}
                                    aria-label="Delete task"
                                    onClick={() => deleteTrackTask(selectedProject.id, task.id)}
                                  >
                                    <Trash2 size={11} />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '10px', background: 'var(--overlay-1)', borderRadius: '8px', textAlign: 'center' }}>
                              No tasks yet — add a mix note or apply a checklist above.
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Collections / Sprints */}
                    {dbData.collections && dbData.collections.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Collections / Releases</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {dbData.collections.map(col => {
                            const inCol = col.projects.includes(selectedProject.id);
                            return (
                              <Button
                                key={col.id}
                                size="sm"
                                onClick={() => toggleProjectInCollection(col.id, selectedProject.id)}
                                style={{
                                  fontSize: '11px',
                                  borderRadius: '12px',
                                  background: inCol ? 'var(--accent)' : 'var(--overlay-1)',
                                  color: inCol ? 'var(--primary-foreground, #000)' : 'var(--text-main)',
                                  border: '1px solid var(--glass-border)',
                                  cursor: 'pointer'
                                }}
                              >
                                {inCol ? <Check size={12} /> : <Plus size={12} />} {col.name}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                      </>
                    )}

                    {inspectorTab === 'creative' && (
                      <>
                    {/* Key, Energy & Loudness (LUFS / Peak) Auto Detect Display */}
                    {(selectedProject.detectedKey || selectedProject.detectedEnergy || selectedProject.detectedLufs !== undefined) && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', width: '100%' }}>
                        {selectedProject.detectedKey && (
                          <div style={{ padding: '8px', background: 'var(--overlay-1)', borderRadius: '8px', fontSize: '11px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            Key: <strong style={{ color: 'var(--text-main)' }}>{selectedProject.detectedKey}</strong>
                          </div>
                        )}
                        {selectedProject.detectedEnergy && (
                          <div style={{ padding: '8px', background: 'var(--overlay-1)', borderRadius: '8px', fontSize: '11px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            Energy: <strong style={{ color: 'var(--text-main)' }}>{selectedProject.detectedEnergy}</strong>
                          </div>
                        )}
                        {selectedProject.detectedLufs != null && (
                          <div style={{ padding: '8px', background: 'var(--overlay-1)', borderRadius: '8px', fontSize: '11px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            LUFS: <strong style={{ color: 'var(--accent)' }}>{selectedProject.detectedLufs}</strong>
                          </div>
                        )}
                        {selectedProject.detectedPeakDb != null && (
                          <div style={{ padding: '8px', background: 'var(--overlay-1)', borderRadius: '8px', fontSize: '11px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            Peak: <strong style={{ color: selectedProject.detectedPeakDb > -0.3 ? 'var(--health-red)' : 'var(--text-main)' }}>{selectedProject.detectedPeakDb} dB</strong>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Detected VST / AU Plugins */}
                    {selectedProject.plugins && selectedProject.plugins.length > 0 && (
                      <div style={{ width: '100%' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>Plugins ({selectedProject.plugins.length})</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxHeight: '96px', overflowY: 'auto' }}>
                          {selectedProject.plugins.map(plug => (
                            <span
                              key={plug}
                              role="button"
                              tabIndex={0}
                              onClick={() => { setSearch(plug); setSelectedCollectionId('all'); }}
                              onKeyDown={handleKeyActivate(() => { setSearch(plug); setSelectedCollectionId('all'); })}
                              title={`Filter projects using ${plug}`}
                              style={{ fontSize: '10px', padding: '2px 7px', background: 'var(--overlay-1)', border: '1px solid var(--glass-border)', borderRadius: '10px', cursor: 'pointer', color: 'var(--text-main)' }}
                            >
                              {plug}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Notes */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>Notes (Markdown)</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <div
                            role="tablist"
                            aria-label="Markdown mode"
                            style={{
                              display: 'inline-flex',
                              background: 'var(--overlay-1)',
                              boxShadow: 'var(--shadow-border)',
                              borderRadius: '9px',
                              padding: '3px',
                              gap: '2px',
                            }}
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={isEditingNotes}
                              aria-label="Write Markdown Notes"
                              onClick={() => setIsEditingNotes(true)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                height: '24px',
                                fontSize: '11px',
                                fontWeight: 600,
                                lineHeight: 1,
                                padding: '0 8px 0 7px',
                                borderRadius: '6px',
                                border: 'none',
                                cursor: 'pointer',
                                background: isEditingNotes ? 'var(--accent)' : 'transparent',
                                color: isEditingNotes ? 'var(--primary-foreground, #040910)' : 'var(--text-muted)',
                                transition: 'background-color 140ms var(--ease-out), color 140ms var(--ease-out)',
                              }}
                            >
                              <Edit3 size={11} /> Write
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={!isEditingNotes}
                              aria-label="Preview Markdown Notes"
                              onClick={() => setIsEditingNotes(false)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                height: '24px',
                                fontSize: '11px',
                                fontWeight: 600,
                                lineHeight: 1,
                                padding: '0 8px 0 7px',
                                borderRadius: '6px',
                                border: 'none',
                                cursor: 'pointer',
                                background: !isEditingNotes ? 'var(--accent)' : 'transparent',
                                color: !isEditingNotes ? 'var(--primary-foreground, #040910)' : 'var(--text-muted)',
                                transition: 'background-color 140ms var(--ease-out), color 140ms var(--ease-out)',
                              }}
                            >
                              <Eye size={11} /> Preview
                            </button>
                          </div>
                          <button
                            type="button"
                            className="sx-icon-btn size-28"
                            aria-label="Open Notes Window"
                            onClick={openNotesWindow}
                            title="Pop out notes"
                          >
                            <LayoutPanelLeft size={14} />
                          </button>
                        </div>
                      </div>

                      {isEditingNotes ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {/* Markdown Formatting Toolbar */}
                          <div
                            className="markdown-toolbar"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '2px',
                              flexWrap: 'wrap',
                              padding: '4px',
                              borderRadius: '10px',
                              background: 'var(--overlay-1)',
                              boxShadow: 'var(--shadow-border)',
                            }}
                          >
                            {[
                              { icon: <Heading2 size={13} />, label: 'Heading', action: () => insertMarkdownSyntax(selectedProject.id, '## ', '', 'Section') },
                              { icon: <Bold size={13} />, label: 'Bold', action: () => insertMarkdownSyntax(selectedProject.id, '**', '**', 'bold text') },
                              { icon: <Italic size={13} />, label: 'Italic', action: () => insertMarkdownSyntax(selectedProject.id, '_', '_', 'italic text') },
                              { icon: <List size={13} />, label: 'Bullet List', action: () => insertMarkdownSyntax(selectedProject.id, '- ', '', 'List item') },
                              { icon: <ListChecks size={13} />, label: 'Checklist', action: () => insertMarkdownSyntax(selectedProject.id, '- [ ] ', '', 'Mix task') },
                              { icon: <Code size={13} />, label: 'Code', action: () => insertMarkdownSyntax(selectedProject.id, '`', '`', 'code') },
                              { icon: <Quote size={13} />, label: 'Quote', action: () => insertMarkdownSyntax(selectedProject.id, '> ', '', 'Note') },
                            ].map((tool) => (
                              <button
                                key={tool.label}
                                type="button"
                                title={tool.label}
                                aria-label={`Insert ${tool.label}`}
                                onClick={tool.action}
                                className="sx-icon-btn size-28"
                                style={{ borderRadius: '6px' }}
                              >
                                {tool.icon}
                              </button>
                            ))}
                          </div>
                          <textarea
                            ref={notesTextareaRef}
                            className="note-input"
                            placeholder="Write Markdown notes... (e.g. ## Mix Notes, **bold**, - [ ] tighten sub)"
                            value={selectedDbInfo?.notes || ''}
                            onChange={(e) => updateNotes(selectedProject.id, e.target.value)}
                            style={{ minHeight: '140px', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '12px' }}
                            autoFocus
                          />
                        </div>
                      ) : (
                        <div
                          className="note-input"
                          style={{ minHeight: '120px', cursor: 'text', overflowY: 'auto' }}
                          onClick={(e) => {
                            if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
                            setIsEditingNotes(true);
                          }}
                        >
                          {selectedDbInfo?.notes ? (
                            <div className="markdown-body">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                  input: ({ node, ...props }) => {
                                    if (props.type === 'checkbox') {
                                      const lineNum = node?.position?.start?.line;
                                      return (
                                        <input
                                          type="checkbox"
                                          className="md-checkbox"
                                          checked={!!props.checked}
                                          onChange={(e) => {
                                            e.stopPropagation();
                                            toggleMarkdownCheckboxAtLine(selectedProject.id, lineNum);
                                          }}
                                          onClick={(e) => e.stopPropagation()}
                                        />
                                      );
                                    }
                                    return <input {...props} />;
                                  },
                                }}
                              >
                                {selectedDbInfo.notes}
                              </ReactMarkdown>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Click to add Markdown notes (headings, **bold**, lists, - [ ] checklists)...</span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Moodboard */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Moodboard</div>
                        <Button variant="ghost" size="icon" style={{ width: 26, height: 26 }} aria-label="Add Image" onClick={async () => {
                          if (api) {
                            const res = await api.addMoodboardImage(selectedProject.path);
                            if (res.success) {
                              await loadData();
                            }
                          }
                        }}>
                          <Plus size={14} />
                        </Button>
                      </div>
                      {selectedProject.moodboardImages && selectedProject.moodboardImages.length > 0 ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                          {selectedProject.moodboardImages.map((imgPath, idx) => (
                            <div key={idx} style={{
                              width: '100%', paddingBottom: '100%', position: 'relative',
                              borderRadius: '10px', overflow: 'hidden', backgroundColor: 'var(--overlay-1)',
                              outline: '1px solid var(--img-outline)', outlineOffset: -1
                            }}>
                              <img
                                src={'file://' + imgPath.split('/').map(encodeURIComponent).join('/')}
                                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                                alt="Moodboard"
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '12px', background: 'var(--overlay-1)', borderRadius: '10px', textAlign: 'center' }}>
                          Click + to add inspiration images
                        </div>
                      )}
                    </div>
                      </>
                    )}

                    {inspectorTab === 'versions' && (
                      <>
                    {/* Loudness-Matched Reference Track A/B (#9) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingBottom: '14px', borderBottom: '1px solid var(--panel-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <Sliders size={13} color="var(--accent)" /> Reference Track A/B
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Load Reference Track"
                          style={{ padding: '2px 8px', fontSize: '11px', height: '22px' }}
                          onClick={() => handleSelectReferenceTrack(selectedProject.id)}
                        >
                          <Plus size={11} style={{ marginRight: '3px' }} /> {selectedDbInfo?.referenceTrack ? 'Change' : 'Load Ref'}
                        </Button>
                      </div>

                      {selectedDbInfo?.referenceTrack ? (() => {
                        const ref = selectedDbInfo.referenceTrack;
                        const isComparingRef = compareAB?.milestoneAudioPath === ref.path;
                        const activeSide = isComparingRef ? compareAB.activeTrack : 'A';
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div style={{ fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              Ref: <strong style={{ color: 'var(--text-main)' }}>{ref.name}</strong>
                            </div>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={refAutoMatch}
                                onChange={(e) => setRefAutoMatch(e.target.checked)}
                                style={{ accentColor: 'var(--accent)' }}
                              />
                              Auto Loudness Match (target -9 LUFS)
                            </label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-muted)' }}>
                              <span>Ref Trim:</span>
                              <input
                                type="range"
                                min={-12}
                                max={6}
                                step={0.5}
                                value={ref.trimDb ?? -3}
                                onChange={(e) => updateReferenceTrimDb(selectedProject.id, parseFloat(e.target.value))}
                                style={{ flex: 1, accentColor: 'var(--accent)' }}
                              />
                              <span style={{ width: '40px', textAlign: 'right', color: 'var(--text-main)' }}>{ref.trimDb ?? -3} dB</span>
                            </div>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <Button
                                type="button"
                                className={`button ${isComparingRef && activeSide === 'B' ? 'primary' : ''}`}
                                style={{ flex: 1, fontSize: '11px', height: '28px' }}
                                onClick={() => toggleReferenceAB(selectedProject)}
                              >
                                {isComparingRef ? (activeSide === 'B' ? 'Listening: B (Reference) — Switch to A' : 'Listening: A (Your Mix) — Switch to B') : 'Compare A ↔ B'}
                              </Button>
                              {isComparingRef && (
                                <Button variant="ghost" size="sm" style={{ height: '28px', fontSize: '11px' }} onClick={() => setCompareAB(null)}>
                                  Stop
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })() : (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          Load a commercial reference track to A/B against your mix with loudness matching.
                        </div>
                      )}
                    </div>
                    {/* Milestones */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Milestones</div>
                        <Button variant="ghost" size="icon" style={{ width: 26, height: 26 }} aria-label="Save Milestone" onClick={() => {
                          setShowingMilestoneInput(!showingMilestoneInput);
                          setMilestoneNote('');
                        }}>
                          <Plus size={14} />
                        </Button>
                      </div>

                      {showingMilestoneInput && (
                        <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                          <Input
                            autoFocus
                            className="input"
                            style={{ flex: 1, padding: '6px 8px', fontSize: '12px', border: '1px solid var(--glass-border)' }}
                            placeholder="Milestone note... (Enter to save)"
                            value={milestoneNote}
                            onChange={e => setMilestoneNote(e.target.value)}
                            onKeyDown={async e => {
                              if (e.key === 'Enter' && milestoneNote.trim() && api) {
                                const wavPath = selectedProject.wavFiles && selectedProject.wavFiles.length > 0 ? selectedProject.wavFiles[0].path : null;
                                const res = await api.saveMilestone(selectedProject.path, milestoneNote.trim(), wavPath);
                                if (res.success) {
                                  setShowingMilestoneInput(false);
                                  setMilestoneNote('');
                                  await loadData();
                                } else {
                                  alert('Failed to save milestone: ' + res.error);
                                }
                              } else if (e.key === 'Escape') {
                                setShowingMilestoneInput(false);
                                setMilestoneNote('');
                              }
                            }}
                          />
                        </div>
                      )}

                      {selectedProject.milestones && selectedProject.milestones.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {selectedProject.milestones.map((ms, idx) => (
                            <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '8px', background: 'var(--overlay-1)', border: '1px solid var(--panel-border)', borderRadius: '14px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontSize: '13px', fontWeight: 'bold', minWidth: 0, overflowWrap: 'anywhere' }}>{ms.note}</span>
                                <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                  {new Date(ms.timestamp).toLocaleDateString()}
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                                {ms.hasAudio && (
                                  <>
                                    <Button variant="secondary" size="sm" style={{ flex: 1, borderRadius: '6px', fontSize: '12px' }} onClick={(e) => {
                                      e.stopPropagation();
                                      setCompareAB(null);
                                      const bouncePath = `${selectedProject.path}/.sxm/milestones/${ms.id}/bounce${ms.audioExt || '.wav'}`;
                                      togglePlay(bouncePath, `${ms.note} Audio`);
                                    }}>
                                      <Play size={12} /> Play
                                    </Button>
                                    {selectedProject.wavFiles && selectedProject.wavFiles.length > 0 && (
                                      <Button size="sm" style={{ flex: 1, borderRadius: '6px', fontSize: '12px' }} onClick={(e) => {
                                        e.stopPropagation();
                                        const msBouncePath = `${selectedProject.path}/.sxm/milestones/${ms.id}/bounce${ms.audioExt || '.wav'}`;
                                        const latestBounce = selectedProject.wavFiles[0];

                                        setCurrentAudio({ path: latestBounce.path, name: latestBounce.name, projectId: selectedProject.id, forcePlay: true });
                                        setCompareAB({
                                          milestoneAudioPath: msBouncePath,
                                          milestoneName: ms.note,
                                          activeTrack: 'A'
                                        });
                                      }}>
                                        Compare A/B
                                      </Button>
                                    )}
                                  </>
                                )}
                                <Button variant="secondary" size="sm" style={{ flex: 1, borderRadius: '6px', fontSize: '12px' }} onClick={async (e) => {
                                  e.stopPropagation();
                                  if (confirm(`Are you sure you want to restore this milestone? Your current project file will be backed up.`)) {
                                    if (api) {
                                      const res = await api.restoreMilestone(selectedProject.path, ms.id);
                                      if (res.success) {
                                        alert('Milestone restored!');
                                        await loadData();
                                      } else {
                                        alert('Failed to restore: ' + res.error);
                                      }
                                    }
                                  }
                                }}>
                                  <SkipBack size={12} /> Restore
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', padding: '12px', background: 'var(--overlay-1)', borderRadius: '10px', textAlign: 'center' }}>
                          No milestones saved. Click + to version control your project.
                        </div>
                      )}
                    </div>

                    {/* Project Files */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        Project Files ({selectedProject.projectFiles?.length || 0}) - double-click to open
                      </div>
                      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px', border: '1px solid var(--glass-border)', borderRadius: '12px', padding: '8px', background: 'var(--overlay-1)' }}>
                        {selectedProject.projectFiles?.map((pf, i) => (
                          <div
                            key={i}
                            style={{ padding: '8px', fontSize: '12px', cursor: 'pointer', borderRadius: '4px' }}
                            className="project-file-item"
                            onDoubleClick={(e) => launchAbleton(e, pf.path, selectedProject.id)}
                          >
                            <div style={{ color: 'var(--text-main)', marginBottom: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pf.name}</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '10px' }}>{getRelativeTime(pf.modified)}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedProject.type === 'fl-studio' && (
                      <Button
                        className="button primary"
                        style={{ width: '100%', justifyContent: 'center', height: '38px' }}
                        disabled={isRendering[selectedProject.id]}
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (!api || isRendering[selectedProject.id]) return;
                          const flpPath = (selectedProject.projectFilePath && selectedProject.projectFilePath.toLowerCase().endsWith('.flp'))
                            ? selectedProject.projectFilePath
                            : selectedProject.projectFiles?.find(f => !f.path.includes('/Backup/') && f.name.toLowerCase().endsWith('.flp'))?.path;
                          if (!flpPath) {
                            alert("Could not find the .flp file in this project folder.");
                            return;
                          }

                          setIsRendering(prev => ({ ...prev, [selectedProject.id]: true }));

                          const result = await api.renderFLProject(flpPath);
                          if (result.success) {
                            // Re-scan to pick up the new FLAC file
                            await loadData();
                          } else {
                            console.error("Render failed:", result.error);
                            alert("Failed to render FLP. Please check console for details.");
                          }

                          setIsRendering(prev => ({ ...prev, [selectedProject.id]: false }));
                        }}
                      >
                        {isRendering[selectedProject.id] ? (
                          <><Loader2 className="animate-spin" size={16} /> Rendering to FLAC...</>
                        ) : (
                          <><Disc size={16} fill="currentColor" /> Export to FLAC</>
                        )}
                      </Button>
                    )}

                    <Button
                      className="button"
                      style={{ width: '100%', justifyContent: 'center', height: '38px' }}
                      onClick={(e) => openInFinder(e, selectedProject.path)}
                    >
                      Reveal in Finder
                    </Button>
                      </>
                    )}

                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom Audio Player */}
      <div className="bottom-player">
        <div className="player-controls">
          <Button variant="ghost" size="icon" aria-label="Previous Song" onClick={playPrevious}><SkipBack size={18} fill="currentColor" /></Button>
          <Button className="play-btn" style={{ width: 36, height: 36, padding: 0 }} onClick={togglePlayGlobal} disabled={!currentAudio || isAudioLoading}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={isAudioLoading ? 'loading' : isPlaying ? 'pause' : 'play'}
                initial={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }}
                animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                exit={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }}
                transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                {isAudioLoading ? <Loader2 className="animate-spin" size={18} /> : isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" style={{ marginLeft: 2 }} />}
              </motion.span>
            </AnimatePresence>
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next Song" onClick={playNext}><SkipForward size={18} fill="currentColor" /></Button>
          {compareAB && (
            <div style={{ display: 'flex', alignItems: 'center', background: 'var(--overlay-1)', border: '1px solid var(--glass-border)', borderRadius: '20px', padding: '4px', gap: '4px' }}>
              <Button
                className={`button ${compareAB.activeTrack === 'A' ? 'primary' : ''}`}
                style={{ padding: '4px 12px', fontSize: '12px', borderRadius: '16px', background: compareAB.activeTrack === 'A' ? 'var(--accent)' : 'transparent', border: 'none' }}
                onClick={() => setCompareAB({ ...compareAB, activeTrack: 'A' })}
              >
                Current Mix
              </Button>
              <Button
                className={`button ${compareAB.activeTrack === 'B' ? 'primary' : ''}`}
                style={{ padding: '4px 12px', fontSize: '12px', borderRadius: '16px', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', background: compareAB.activeTrack === 'B' ? 'var(--health-yellow, #f59e0b)' : 'transparent', color: compareAB.activeTrack === 'B' ? '#000' : 'var(--text-main)', border: 'none' }}
                onClick={() => setCompareAB({ ...compareAB, activeTrack: 'B' })}
                title={compareAB.milestoneName}
              >
                {compareAB.milestoneName}
              </Button>
              <Button
                className="action-btn"
                style={{ padding: '4px', marginLeft: '4px' }}
                onClick={() => setCompareAB(null)}
                aria-label="Close A/B Comparison"
                title="Close Comparison"
              >
                <X size={14} />
              </Button>
            </div>
          )}
          <Button variant="ghost" size="icon" aria-label="Settings" style={{ marginLeft: '12px' }} onClick={() => setIsSettingsOpen(true)}><Settings size={18} /></Button>
        </div>

        <div className="player-info">
          <div className={`player-title ${privacyMode ? 'privacy-blur' : ''}`} title={currentAudio?.name}>{currentAudio ? currentAudio.name : 'Select a project to play'}</div>
          <PlayerTimeDisplay />
        </div>

        {/* Wavesurfer Container */}
        <div style={{ flex: 1, position: 'relative', overflow: 'visible', margin: '0 12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ flex: 1, position: 'relative', overflow: 'visible', height: '100%' }}>
          <div
            className="player-waveform"
            ref={waveformRef}
            title="Click to seek • Right-click anywhere to drop a SoundCloud-style comment"
            style={{ background: 'transparent', height: '100%', cursor: 'pointer' }}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!currentAudio) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const percentage = Math.max(0, Math.min(1, x / rect.width));
              const duration = audioDuration > 0 ? audioDuration : wavesurfer.current?.getDuration() || 0;
              const time = duration > 0 ? percentage * duration : usePlayerTimeStore.getState().audioTime;
              setNewMarkerTime(time);
              setNewMarkerText('');
            }}
            onClick={(e) => {
              if (e.shiftKey && wavesurfer.current && audioDuration > 0) {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const percentage = Math.max(0, Math.min(1, x / rect.width));
                const time = percentage * audioDuration;
                setNewMarkerTime(time);
                setNewMarkerText('');
              }
            }}
          ></div>

          {/* Markers / SoundCloud Comments Layer */}
          {(() => {
            const playingProject =
              (currentAudio?.projectId ? projects.find((p) => p.id === currentAudio.projectId) : undefined) ||
              projects.find(
                (p) =>
                  p.wavFiles?.some((w) => w.path === currentAudio?.path) ||
                  (currentAudio?.path && p.path && currentAudio.path.startsWith(p.path + '/'))
              );
            const playingProjectId = playingProject?.id;
            const markers = playingProjectId && currentAudio ? dbData.projects[playingProjectId]?.markers?.[currentAudio.path] || [] : [];

            const submitWaveformMarker = () => {
              if (newMarkerTime === null || !playingProjectId || !currentAudio || !newMarkerText.trim()) return;
              addWaveformComment(playingProjectId, currentAudio.path, newMarkerTime, newMarkerText.trim(), newMarkerAlsoTask);
              setNewMarkerTime(null);
              setNewMarkerText('');
            };

            const popoverPct =
              newMarkerTime !== null && audioDuration > 0
                ? Math.min(86, Math.max(14, (newMarkerTime / audioDuration) * 100))
                : 50;

            return (
              <>
                {markers.map((marker, idx) => {
                  const leftPct = audioDuration > 0 ? Math.min(99, Math.max(1, (marker.time / audioDuration) * 100)) : 0;
                  return (
                    <div
                      key={`${marker.time}-${idx}`}
                      className="marker-dot group"
                      tabIndex={0}
                      aria-label={`Comment at ${formatClockTime(marker.time)}: ${marker.text}`}
                      style={{
                        position: 'absolute',
                        left: `${leftPct}%`,
                        bottom: '2px',
                        width: '10px',
                        height: '10px',
                        marginLeft: '-5px',
                        background: 'var(--accent)',
                        border: '2px solid var(--bg-panel)',
                        borderRadius: '50%',
                        cursor: 'pointer',
                        zIndex: 12,
                        boxShadow: '0 2px 5px rgba(0, 0, 0, 0.45)',
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (audioDuration > 0) wavesurfer.current?.seekTo(marker.time / audioDuration);
                      }}
                    >
                      <div
                        className="marker-tooltip"
                        style={{
                          position: 'absolute',
                          bottom: '16px',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          background: 'var(--bg-panel)',
                          color: 'var(--text-main)',
                          boxShadow: 'var(--shadow-elevated)',
                          padding: '6px 8px 6px 10px',
                          borderRadius: '10px',
                          fontSize: '11px',
                          whiteSpace: 'nowrap',
                          opacity: 0,
                          pointerEvents: 'none',
                          zIndex: 40,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <span style={{ fontWeight: 700, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums' }}>@{formatClockTime(marker.time)}</span>
                        <span>{marker.text}</span>
                        {playingProjectId && (
                          <>
                            <button
                              type="button"
                              title="Convert to Track Task"
                              aria-label="Convert comment to task"
                              onClick={(e) => {
                                e.stopPropagation();
                                convertCommentToTask(playingProjectId, marker);
                              }}
                              style={{
                                height: '22px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                background: 'var(--overlay-1)',
                                border: '1px solid var(--panel-border)',
                                borderRadius: '5px',
                                padding: '0 7px',
                                fontSize: '10px',
                                fontWeight: 600,
                                color: 'var(--accent)',
                                cursor: 'pointer',
                              }}
                            >
                              +Task
                            </button>
                            <button
                              type="button"
                              title="Delete comment"
                              aria-label="Delete comment"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (currentAudio) deleteWaveformComment(playingProjectId, currentAudio.path, idx);
                              }}
                              className="sx-icon-btn is-danger"
                              style={{ width: 20, height: 20 }}
                            >
                              <X size={11} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* SoundCloud-Style Right-Click Comment Popover */}
                {newMarkerTime !== null && playingProjectId && currentAudio && (
                  <div
                    role="dialog"
                    aria-label="Waveform Comment Popover"
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      position: 'absolute',
                      left: `${popoverPct}%`,
                      bottom: '54px',
                      transform: 'translateX(-50%)',
                      zIndex: 50,
                      background: 'var(--bg-panel)',
                      backdropFilter: 'blur(24px) saturate(180%)',
                      WebkitBackdropFilter: 'blur(24px) saturate(180%)',
                      padding: '10px 12px',
                      borderRadius: '14px',
                      border: '1px solid color-mix(in srgb, var(--accent) 55%, transparent)',
                      boxShadow: 'var(--shadow-elevated)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      width: '268px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px' }}>
                      <span style={{ fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: '5px', fontVariantNumeric: 'tabular-nums' }}>
                        <MessageSquare size={12} /> Comment @ {formatClockTime(newMarkerTime)}
                      </span>
                      <button
                        type="button"
                        aria-label="Close comment popover"
                        onClick={() => setNewMarkerTime(null)}
                        className="sx-icon-btn"
                      >
                        <X size={12} />
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Input
                        autoFocus
                        aria-label="Waveform comment text"
                        className="input"
                        style={{ height: '30px', borderRadius: '7px', fontSize: '12px', padding: '0 8px', flex: 1 }}
                        placeholder="Drop a mix note..."
                        value={newMarkerText}
                        onChange={(e) => setNewMarkerText(e.target.value)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter') {
                            submitWaveformMarker();
                          } else if (e.key === 'Escape') {
                            setNewMarkerTime(null);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        className="button primary"
                        onClick={submitWaveformMarker}
                        style={{ fontSize: '11px', height: '30px', borderRadius: '7px', padding: '0 12px', justifyContent: 'center' }}
                      >
                        Post
                      </Button>
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={newMarkerAlsoTask}
                        onChange={(e) => setNewMarkerAlsoTask(e.target.checked)}
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      Also add as Track Task
                    </label>
                  </div>
                )}
              </>
            );
          })()}
          </div>
          {currentAudio && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Comment at playhead"
              title="Drop waveform comment at current playhead (or right-click anywhere on the wave)"
              onClick={() => {
                setNewMarkerTime(usePlayerTimeStore.getState().audioTime);
                setNewMarkerText('');
              }}
              style={{ flexShrink: 0, width: 30, height: 30 }}
            >
              <MessageSquarePlus size={15} color="var(--accent)" />
            </Button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: '12px' }}>
          <Button variant="ghost" size="icon" aria-label="Toggle Mute" style={{ padding: 0 }} onClick={() => setVolume(volume === 0 ? 1 : 0)}>
            {volume === 0 ? <VolumeX size={18} color="var(--text-muted)" /> : <Volume2 size={18} color="var(--text-muted)" />}
          </Button>
          <input
            type="range"
            aria-label="Volume"
            min="0" max="1" step="0.01"
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            style={{ width: '64px', accentColor: 'var(--accent)', cursor: 'pointer' }}
          />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isSettingsOpen && (
          <Suspense fallback={null}>
            <SettingsModal
              dbData={dbData}
              setDbData={setDbData}
              onClose={() => setIsSettingsOpen(false)}
              api={api}
              handleSelectTheme={handleSelectTheme}
              privacyMode={privacyMode}
              setPrivacyMode={setPrivacyMode}
            />
          </Suspense>
        )}
      </AnimatePresence>
      {isQuickSearchOpen && (
        <Suspense fallback={null}>
          <QuickSearchModal
            open={isQuickSearchOpen}
            onClose={() => setIsQuickSearchOpen(false)}
            projects={projects}
            dbData={dbData}
            currentAudio={currentAudio}
            isPlaying={isPlaying}
            isAudioLoading={isAudioLoading}
            privacyMode={privacyMode}
            getProjectBounces={getProjectBounces}
            onSelectProject={handleProjectSelect}
            onTogglePlay={togglePlay}
            onApplyToMainSearch={handleSearchChange}
          />
        </Suspense>
      )}
      {isRouletteOpen && (
        <Suspense fallback={null}>
          <DemoRouletteModal
            open={isRouletteOpen}
            onClose={() => setIsRouletteOpen(false)}
            projects={projects}
            dbData={dbData}
            currentAudio={currentAudio}
            isPlaying={isPlaying}
            isAudioLoading={isAudioLoading}
            privacyMode={privacyMode}
            getProjectBounces={getProjectBounces}
            onTogglePlay={togglePlay}
            onReviveProject={reviveProject}
            onArchiveProject={archiveProject}
          />
        </Suspense>
      )}
      <audio ref={compareAudioRef} style={{ display: 'none' }} />
    </div>
  );
}

export default App;
