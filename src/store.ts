import { create } from 'zustand';

interface PlayerTimeState {
  audioTime: number;
  audioDuration: number;
  setAudioTime: (time: number) => void;
  setAudioDuration: (duration: number) => void;
}

export const usePlayerTimeStore = create<PlayerTimeState>((set) => ({
  audioTime: 0,
  audioDuration: 0,
  setAudioTime: (audioTime) => set({ audioTime }),
  setAudioDuration: (audioDuration) => set({ audioDuration }),
}));
