import { StoryMusicTrack, StoryTextOverlay } from '../types';

export interface StoryTrackPreset extends StoryMusicTrack {
  notes: number[];
}

export const STORY_MUSIC_TRACKS: StoryTrackPreset[] = [
  {
    id: 'trk_golden_hour',
    title: 'Golden Hour Lo-Fi',
    artist: 'Milo & The Pines',
    durationSec: 15,
    bpm: 88,
    accentColor: '#f59e0b',
    genre: 'Lo-Fi Chill',
    notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63]
  },
  {
    id: 'trk_midnight_drive',
    title: 'Midnight City Drive',
    artist: 'Klara Synth',
    durationSec: 15,
    bpm: 112,
    accentColor: '#8b5cf6',
    genre: 'Synthwave',
    notes: [220.0, 261.63, 329.63, 440.0, 392.0, 329.63]
  },
  {
    id: 'trk_ubud_morning',
    title: 'Ubud Sunrise Acoustic',
    artist: 'Clara Travels',
    durationSec: 15,
    bpm: 94,
    accentColor: '#10b981',
    genre: 'Acoustic',
    notes: [293.66, 369.99, 440.0, 587.33, 440.0, 369.99]
  },
  {
    id: 'trk_neon_skyline',
    title: 'Neon Skyline',
    artist: 'Juno Pulse',
    durationSec: 15,
    bpm: 120,
    accentColor: '#ec4899',
    genre: 'Pop Electronic',
    notes: [329.63, 392.0, 493.88, 659.25, 493.88, 392.0]
  },
  {
    id: 'trk_tokyo_rain',
    title: 'Rain Over Shibuya',
    artist: 'Nori Keys',
    durationSec: 15,
    bpm: 78,
    accentColor: '#06b6d4',
    genre: 'Ambient Piano',
    notes: [246.94, 293.66, 369.99, 493.88, 369.99, 293.66]
  },
  {
    id: 'trk_paris_cafe',
    title: 'Paris Café Jazz',
    artist: 'Velvet Trio',
    durationSec: 15,
    bpm: 102,
    accentColor: '#ef4444',
    genre: 'Indie Jazz',
    notes: [261.63, 311.13, 392.0, 466.16, 392.0, 311.13]
  },
  {
    id: 'trk_coastline',
    title: 'Pacific Coast Breeze',
    artist: 'Solana Wave',
    durationSec: 15,
    bpm: 106,
    accentColor: '#3b82f6',
    genre: 'Indie Pop',
    notes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23]
  },
  {
    id: 'trk_studio_echo',
    title: 'Studio Echo',
    artist: 'Alex Rivera',
    durationSec: 15,
    bpm: 98,
    accentColor: '#a855f7',
    genre: 'Minimal Beat',
    notes: [220.0, 293.66, 349.23, 440.0, 349.23, 293.66]
  }
];

export const STORY_FILTERS: Array<{ id: string; label: string; cssFilter: string }> = [
  { id: 'none', label: 'Normal', cssFilter: 'none' },
  { id: 'clarendon', label: 'Clarendon', cssFilter: 'contrast(1.2) saturate(1.35)' },
  { id: 'gingham', label: 'Gingham', cssFilter: 'brightness(1.06) hue-rotate(-8deg) saturate(0.9)' },
  { id: 'moon', label: 'Moon', cssFilter: 'grayscale(1) contrast(1.1) brightness(1.08)' },
  { id: 'lark', label: 'Lark', cssFilter: 'contrast(0.92) brightness(1.12) saturate(1.18)' },
  { id: 'reyes', label: 'Reyes', cssFilter: 'sepia(0.24) brightness(1.1) contrast(0.88)' },
  { id: 'warm', label: 'Warm', cssFilter: 'sepia(0.32) saturate(1.28) contrast(1.04)' },
  { id: 'moody', label: 'Moody', cssFilter: 'contrast(1.24) brightness(0.88) saturate(0.85)' }
];

export function getStoryFilterCss(filterId?: string): string {
  if (!filterId || filterId === 'none') return 'none';
  return STORY_FILTERS.find((f) => f.id === filterId)?.cssFilter || 'none';
}

export const STORY_GRADIENTS: Array<{ id: string; label: string; className: string }> = [
  {
    id: 'gradient:sunset',
    label: 'Sunset',
    className: 'bg-gradient-to-br from-amber-500 via-rose-500 to-purple-700'
  },
  {
    id: 'gradient:midnight',
    label: 'Midnight',
    className: 'bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-900'
  },
  {
    id: 'gradient:aurora',
    label: 'Aurora',
    className: 'bg-gradient-to-br from-emerald-500 via-teal-600 to-sky-700'
  },
  {
    id: 'gradient:berry',
    label: 'Berry',
    className: 'bg-gradient-to-br from-fuchsia-600 via-pink-600 to-rose-500'
  },
  {
    id: 'gradient:citrus',
    label: 'Citrus',
    className: 'bg-gradient-to-br from-orange-400 via-amber-500 to-pink-500'
  },
  {
    id: 'gradient:noir',
    label: 'Charcoal',
    className: 'bg-gradient-to-br from-zinc-800 via-zinc-900 to-black'
  }
];

export function getStoryGradientClass(mediaUrl?: string): string {
  if (!mediaUrl) return STORY_GRADIENTS[0].className;
  return STORY_GRADIENTS.find((g) => g.id === mediaUrl)?.className || STORY_GRADIENTS[0].className;
}

export function isStoryGradientMedia(mediaUrl?: string, mediaType?: string): boolean {
  return mediaType === 'gradient' || Boolean(mediaUrl && mediaUrl.startsWith('gradient:'));
}

export function isStoryVideoMedia(mediaUrl?: string, mediaType?: string): boolean {
  if (mediaType === 'video') return true;
  const clean = (mediaUrl || '').trim();
  return /^data:video\//i.test(clean) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(clean);
}

export const STORY_LOCATION_SUGGESTIONS = [
  'San Francisco, CA',
  'Ubud, Bali',
  'Yosemite Valley',
  'New York, NY',
  'Tokyo, Japan',
  'Paris, France'
];

export function getTextOverlayClasses(overlay: StoryTextOverlay): string {
  const alignCls =
    overlay.align === 'left'
      ? 'text-left'
      : overlay.align === 'right'
        ? 'text-right'
        : 'text-center';

  switch (overlay.style) {
    case 'modern':
      return `${alignCls} font-sans font-bold tracking-tight uppercase px-4 py-2 rounded-xl bg-black/55 backdrop-blur-sm`;
    case 'neon':
      return `${alignCls} font-sans font-bold tracking-wide px-3 py-1 drop-shadow-[0_0_12px_rgba(236,72,153,0.95)]`;
    case 'typewriter':
      return `${alignCls} font-mono font-semibold px-3.5 py-2 rounded-lg bg-white/90 text-zinc-950 shadow-md`;
    case 'strong':
      return `${alignCls} font-sans font-black tracking-tight px-4 py-2 rounded-xl bg-white/95 text-zinc-950 shadow-lg`;
    case 'classic':
    default:
      return `${alignCls} font-serif font-semibold px-3 py-1 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]`;
  }
}

// Lightweight Web Audio synth loop for instant local music preview in Create Studio & Story Viewer
let activeAudioCtx: AudioContext | null = null;
let activeTimerId: number | null = null;

export function stopStoryTrackPreview() {
  if (activeTimerId !== null) {
    window.clearInterval(activeTimerId);
    activeTimerId = null;
  }
  if (activeAudioCtx) {
    try {
      void activeAudioCtx.close();
    } catch {
      // ignore close errors
    }
    activeAudioCtx = null;
  }
}

export function startStoryTrackPreview(track: StoryMusicTrack) {
  stopStoryTrackPreview();
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    activeAudioCtx = ctx;
    const preset = STORY_MUSIC_TRACKS.find((t) => t.id === track.id) || STORY_MUSIC_TRACKS[0];
    const notes = preset.notes;
    const stepMs = Math.max(240, Math.round((60 / (track.bpm || 96)) * 1000));
    let step = 0;

    const playNote = () => {
      if (!activeAudioCtx || activeAudioCtx.state === 'closed') return;
      if (activeAudioCtx.state === 'suspended') {
        void activeAudioCtx.resume();
      }
      const osc = activeAudioCtx.createOscillator();
      const gain = activeAudioCtx.createGain();
      const freq = notes[step % notes.length];
      step += 1;

      osc.type = track.genre.toLowerCase().includes('synth') ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, activeAudioCtx.currentTime);

      gain.gain.setValueAtTime(0.001, activeAudioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.06, activeAudioCtx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, activeAudioCtx.currentTime + stepMs / 1000);

      osc.connect(gain);
      gain.connect(activeAudioCtx.destination);

      osc.start();
      osc.stop(activeAudioCtx.currentTime + stepMs / 1000 + 0.02);
    };

    playNote();
    activeTimerId = window.setInterval(playNote, stepMs);
  } catch {
    // Web Audio blocked until user gesture; fail gracefully
  }
}
