import React, { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Upload,
  Sliders,
  Image as ImageIcon,
  MapPin,
  Tag,
  Film,
  Music,
  Lock,
  Globe,
  RotateCcw,
  Check,
  Navigation,
  Loader2,
  Search,
  X
} from 'lucide-react';

interface NearbyLocationOption {
  id: string;
  name: string;
  subtitle: string;
  kind: 'live' | 'area' | 'place';
}

export interface CreatePostPayload {
  shareType: 'post' | 'reel';
  imageUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  location: string;
  tags: string[];
  musicTrack?: string;
  customFilterSettings: {
    brightness: number;
    contrast: number;
    saturation: number;
    sepia: number;
    grayscale: number;
    blur: number;
    vignette: number;
  };
}

interface CreatePostPageProps {
  initialShareType?: 'post' | 'reel';
  isPrivateAccount?: boolean;
  onBack: () => void;
  onSwitchToStory?: () => void;
  onPostCreated: (
    postData: CreatePostPayload
  ) => Promise<{ ok: boolean; error?: string } | void> | void;
}

const PRESET_IMAGES = [
  {
    url: '/src/assets/images/snap_sunset_rooftop_1795422248229.jpg',
    label: 'Sunset Rooftop'
  },
  {
    url: '/src/assets/images/snap_coffee_morning_1795422248426.jpg',
    label: 'Morning Coffee'
  },
  {
    url: '/src/assets/images/snap_studio_desk_1795422249374.jpg',
    label: 'Studio Desk'
  }
];

const FILTER_PRESETS = [
  { id: 'reset', label: 'Normal', brightness: 100, contrast: 100, saturation: 100, sepia: 0, grayscale: 0, blur: 0, vignette: 0 },
  { id: 'grayscale', label: 'Grayscale', brightness: 100, contrast: 110, saturation: 0, sepia: 0, grayscale: 100, blur: 0, vignette: 10 },
  { id: 'sepia', label: 'Sepia', brightness: 102, contrast: 96, saturation: 95, sepia: 80, grayscale: 0, blur: 0, vignette: 20 },
  { id: 'brighten', label: 'Brighten', brightness: 122, contrast: 106, saturation: 112, sepia: 0, grayscale: 0, blur: 0, vignette: 0 },
  { id: 'vignette', label: 'Vignette', brightness: 102, contrast: 112, saturation: 108, sepia: 0, grayscale: 0, blur: 0, vignette: 75 },
  { id: 'clarendon', label: 'Clarendon', brightness: 105, contrast: 120, saturation: 135, sepia: 5, grayscale: 0, blur: 0, vignette: 15 },
  { id: 'juno', label: 'Juno', brightness: 102, contrast: 112, saturation: 140, sepia: 8, grayscale: 0, blur: 0, vignette: 10 },
  { id: 'ludwig', label: 'Ludwig', brightness: 110, contrast: 105, saturation: 110, sepia: 0, grayscale: 0, blur: 0, vignette: 0 },
  { id: 'vintage', label: 'Vintage', brightness: 95, contrast: 92, saturation: 82, sepia: 55, grayscale: 0, blur: 0, vignette: 45 },
  { id: 'dreamy', label: 'Dreamy', brightness: 110, contrast: 95, saturation: 120, sepia: 15, grayscale: 0, blur: 1, vignette: 25 }
];

const MAX_MEDIA_BYTES = 35 * 1024 * 1024;

export default function CreatePostPage({
  initialShareType = 'post',
  isPrivateAccount = false,
  onBack,
  onSwitchToStory,
  onPostCreated
}: CreatePostPageProps) {
  const [shareType, setShareType] = useState<'post' | 'reel'>(initialShareType);
  const [selectedMedia, setSelectedMedia] = useState<string>(PRESET_IMAGES[0].url);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [previewFailed, setPreviewFailed] = useState(false);

  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [musicTrack, setMusicTrack] = useState('');

  const [isDragOver, setIsDragOver] = useState(false);
  const [activePreset, setActivePreset] = useState<string>('reset');
  const [mediaError, setMediaError] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Live location & nearby Google Places state
  const [isLocationPanelOpen, setIsLocationPanelOpen] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [liveLocationName, setLiveLocationName] = useState('');
  const [nearbyLocations, setNearbyLocations] = useState<NearbyLocationOption[]>([]);
  const [searchResults, setSearchResults] = useState<NearbyLocationOption[]>([]);
  const [locationError, setLocationError] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [isEmbeddedIframe, setIsEmbeddedIframe] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const locationEditedManuallyRef = useRef(false);
  const searchTimerRef = useRef<number | null>(null);

  // Manual filter adjustments
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [sepia, setSepia] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [blur, setBlur] = useState(0);
  const [vignette, setVignette] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setIsEmbeddedIframe(window.self !== window.top);
    } catch {
      setIsEmbeddedIframe(true);
    }

    return () => {
      if (searchTimerRef.current) {
        window.clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  const applyNearbyPayload = (
    data: {
      liveLocationName?: string;
      formattedAddress?: string;
      nearbyLocations?: NearbyLocationOption[];
      lat?: number;
      lng?: number;
    },
    forceUpdateInput: boolean
  ) => {
    if (Number.isFinite(Number(data?.lat)) && Number.isFinite(Number(data?.lng))) {
      setUserCoords({ lat: Number(data.lat), lng: Number(data.lng) });
    }
    const liveName =
      typeof data?.liveLocationName === 'string' && data.liveLocationName.trim()
        ? data.liveLocationName.trim()
        : typeof data?.formattedAddress === 'string'
          ? data.formattedAddress.trim()
          : '';
    const nearbyList: NearbyLocationOption[] = Array.isArray(data?.nearbyLocations)
      ? data.nearbyLocations
      : [];

    if (liveName) {
      setLiveLocationName(liveName);
      if (forceUpdateInput || !locationEditedManuallyRef.current) {
        setLocation(liveName);
      }
    }
    setNearbyLocations(nearbyList);
    setSearchResults([]);
  };

  const fetchApproxLocationFallback = async (
    forceUpdateInput: boolean,
    reasonHint: string
  ) => {
    try {
      const res = await fetch('/api/location/approx', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));

      if (
        res.status === 429 ||
        data?.quotaExceeded ||
        data?.error?.status === 'RESOURCE_EXHAUSTED'
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setLocationError('Location service quota reached. You can still type a location.');
        return;
      }

      if (!res.ok) {
        setLocationError(reasonHint || data?.error || 'Could not detect your location.');
        return;
      }

      applyNearbyPayload(data, forceUpdateInput);
      setLocationError('');
      setLocationHint(reasonHint);
    } catch {
      setLocationError(reasonHint || 'Network error while detecting nearby locations.');
    } finally {
      setDetectingLocation(false);
    }
  };

  const fetchExactNearbyFromCoords = async (
    lat: number,
    lng: number,
    forceUpdateInput: boolean
  ) => {
    setUserCoords({ lat, lng });
    try {
      const res = await fetch('/api/location/nearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'fetch',
        },
        body: JSON.stringify({ lat, lng }),
      });
      const data = await res.json().catch(() => ({}));

      if (
        res.status === 429 ||
        data?.quotaExceeded ||
        data?.error?.status === 'RESOURCE_EXHAUSTED'
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setLocationError('Location service quota reached. You can still type a location.');
        return;
      }

      if (!res.ok) {
        setLocationError(data?.error || 'Could not load nearby locations.');
        return;
      }

      applyNearbyPayload({ ...data, lat, lng }, forceUpdateInput);
      setLocationHint('');
      setLocationError('');
    } catch {
      setLocationError('Network error while detecting nearby locations.');
    } finally {
      setDetectingLocation(false);
    }
  };

  const detectLiveLocation = (forceUpdateInput = false) => {
    setIsLocationPanelOpen(true);
    setLocationError('');
    setLocationHint('');
    if (!forceUpdateInput) {
      locationEditedManuallyRef.current = false;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setDetectingLocation(true);
      void fetchApproxLocationFallback(
        forceUpdateInput,
        'Browser GPS is unavailable here — showing approximate network location.'
      );
      return;
    }

    setDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchExactNearbyFromCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          forceUpdateInput
        );
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          const policyBlocked =
            typeof err.message === 'string' &&
            err.message.toLowerCase().includes('permissions policy');
          void fetchApproxLocationFallback(
            forceUpdateInput,
            policyBlocked
              ? 'Preview frame blocks exact GPS — showing approximate area. Open in new tab or type your place.'
              : 'Location permission was blocked — showing approximate area. Allow Location or type your place.'
          );
          return;
        }

        // Retry with network/Wi-Fi geolocation before falling back to IP estimation
        navigator.geolocation.getCurrentPosition(
          (posLow) => {
            void fetchExactNearbyFromCoords(
              posLow.coords.latitude,
              posLow.coords.longitude,
              forceUpdateInput
            );
          },
          () => {
            void fetchApproxLocationFallback(
              forceUpdateInput,
              'Exact GPS signal unavailable — showing approximate network area. Type to search any place.'
            );
          },
          { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
        );
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
  };

  const handleOpenAddLocationTab = () => {
    setIsLocationPanelOpen((prev) => !prev);
  };

  const handleSearchPlaces = async (query: string) => {
    const clean = query.trim();
    if (clean.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearchingPlaces(true);
    setLocationError('');
    try {
      const params = new URLSearchParams({ q: clean });
      if (userCoords) {
        params.set('lat', String(userCoords.lat));
        params.set('lng', String(userCoords.lng));
      }
      const res = await fetch(`/api/location/search?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (
        res.status === 429 ||
        data?.quotaExceeded ||
        data?.error?.status === 'RESOURCE_EXHAUSTED'
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setLocationError('Location search quota reached. You can keep your custom text.');
        return;
      }
      if (!res.ok) {
        setLocationError(data?.error || 'Could not search places.');
        return;
      }
      setSearchResults(Array.isArray(data?.places) ? data.places : []);
    } catch {
      setLocationError('Network error searching places.');
    } finally {
      setSearchingPlaces(false);
    }
  };

  const loadMediaFile = (file: File) => {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setMediaError('Please select a supported photo or video file.');
      return;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      setMediaError('File size must be under 35 MB.');
      return;
    }
    setMediaError('');
    setPreviewFailed(false);
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        setSelectedMedia(event.target.result);
        setMediaType(isVideo ? 'video' : 'image');
      }
    };
    reader.onerror = () => {
      setMediaError('Failed to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSelectFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadMediaFile(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      loadMediaFile(file);
    }
  };

  const applyPreset = (presetId: string) => {
    const preset = FILTER_PRESETS.find((p) => p.id === presetId) || FILTER_PRESETS[0];
    setActivePreset(preset.id);
    setBrightness(preset.brightness);
    setContrast(preset.contrast);
    setSaturation(preset.saturation);
    setSepia(preset.sepia);
    setGrayscale(preset.grayscale);
    setBlur(preset.blur);
    setVignette(preset.vignette);
  };

  const filterStyle = {
    filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) sepia(${sepia}%) grayscale(${grayscale}%) blur(${blur}px)`
  };

  const vignetteStyle =
    vignette > 0
      ? {
          background: `radial-gradient(circle, transparent 42%, rgba(0, 0, 0, ${(vignette * 0.0085).toFixed(3)}) 100%)`
        }
      : undefined;

  const parsedTags = tagsInput
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#+/, '').trim())
    .filter((t) => t.length > 0);

  const handlePublish = async () => {
    if (publishing) return;
    setMediaError('');
    setPublishing(true);
    try {
      const res = await onPostCreated({
        shareType,
        imageUrl: selectedMedia,
        mediaType,
        caption:
          caption ||
          (shareType === 'reel'
            ? 'New reel shared with my circle ✨'
            : 'Captured and edited beautifully ✨'),
        location: location.trim(),
        tags: parsedTags,
        musicTrack: musicTrack.trim() || undefined,
        customFilterSettings: {
          brightness,
          contrast,
          saturation,
          sepia,
          grayscale,
          blur,
          vignette
        }
      });
      if (res && res.ok === false) {
        setMediaError(res.error || `Could not share ${shareType}.`);
      }
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      id="create-post-page"
      className="min-h-[calc(100vh-3.5rem)] md:min-h-screen bg-zinc-50 dark:bg-black pb-20 md:pb-12"
    >
      {/* Top Sticky Page Header */}
      <header className="sticky top-14 md:top-0 z-20 h-14 px-4 sm:px-6 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
        <button
          type="button"
          id="create-post-back-btn"
          onClick={onBack}
          className="min-h-[44px] px-2 -ml-2 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Cancel</span>
        </button>

        <h1 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white truncate">
          {shareType === 'reel'
            ? 'Create New Reel'
            : `Create New ${mediaType === 'video' ? 'Video Post' : 'Post'}`}
        </h1>

        <button
          type="button"
          id="create-post-publish-btn"
          onClick={handlePublish}
          disabled={publishing}
          className="min-h-[40px] px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          {publishing ? 'Sharing...' : 'Share'}
        </button>
      </header>

      {/* Main Content Container */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Format Switcher & Audience Sub-bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <div
            className="inline-flex items-center gap-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900 p-1"
            role="tablist"
            aria-label="Share format"
          >
            <button
              type="button"
              role="tab"
              aria-selected={shareType === 'post'}
              id="create-share-type-post"
              onClick={() => setShareType('post')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                shareType === 'post'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Post
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={shareType === 'reel'}
              id="create-share-type-reel"
              onClick={() => setShareType('reel')}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                shareType === 'reel'
                  ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              Reel
            </button>
            {onSwitchToStory && (
              <button
                type="button"
                role="tab"
                aria-selected={false}
                id="create-share-type-story"
                onClick={onSwitchToStory}
                className="min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer text-purple-600 dark:text-purple-400 hover:bg-white/70 dark:hover:bg-zinc-950/70 whitespace-nowrap shrink-0"
              >
                Story
              </button>
            )}
          </div>

          <div
            id="create-audience-note"
            className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400"
          >
            {isPrivateAccount ? (
              <>
                <Lock className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                <span>Private</span>
                <span aria-hidden="true">·</span>
                <span>Following &amp; followers only</span>
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Public</span>
                <span aria-hidden="true">·</span>
                <span>Shared with everyone</span>
              </>
            )}
          </div>
        </div>

        {mediaError && (
          <div
            role="alert"
            id="create-post-error"
            className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-4 py-3 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300"
          >
            {mediaError}
          </div>
        )}

        {/* Two-Column Studio Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" id="create-post-workspace">
          {/* Left Column: Reduced-Size Post Preview + Media Upload & Presets */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-5">
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-5">
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">Post Preview</span>
                <span className="tabular-nums">
                  {mediaType === 'video' ? 'Video' : 'Photo'} ·{' '}
                  {FILTER_PRESETS.find((p) => p.id === activePreset)?.label || 'Custom'}
                </span>
              </div>

              {/* Compact Reduced-Size Preview Canvas */}
              <div className="w-full max-w-[230px] sm:max-w-[250px] mx-auto aspect-square rounded-xl overflow-hidden relative bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
                {mediaType === 'video' && !previewFailed ? (
                  <video
                    src={selectedMedia}
                    controls
                    playsInline
                    autoPlay
                    muted
                    loop
                    onError={() => setPreviewFailed(true)}
                    className="w-full h-full object-cover transition-all"
                    style={filterStyle}
                    id="create-post-preview-video"
                  />
                ) : !previewFailed ? (
                  <img
                    src={selectedMedia}
                    alt="Post upload preview"
                    onError={() => setPreviewFailed(true)}
                    className="w-full h-full object-cover transition-all"
                    style={filterStyle}
                    id="create-post-preview-image"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-zinc-800 to-zinc-900 flex flex-col items-center justify-center gap-2 p-4 text-center">
                    <ImageIcon className="h-7 w-7 text-zinc-400" />
                    <span className="text-xs text-zinc-300 font-medium">Media Preview</span>
                  </div>
                )}

                {vignetteStyle && !previewFailed && (
                  <div
                    aria-hidden="true"
                    id="create-post-preview-vignette"
                    className="absolute inset-0 pointer-events-none transition-opacity"
                    style={vignetteStyle}
                  />
                )}

                {mediaType === 'video' && !previewFailed && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[11px] font-semibold inline-flex items-center gap-1 pointer-events-none">
                    <Film className="h-3 w-3" /> Video
                  </span>
                )}
              </div>

              {/* Quick Sample Presets Row (spaced cleanly below preview) */}
              <div className="space-y-2.5 pt-1" id="create-post-stock-picker">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 block">
                  Sample Media
                </span>
                <div className="flex items-center gap-2.5">
                  {PRESET_IMAGES.map((item) => {
                    const isSelected = selectedMedia === item.url && mediaType === 'image';
                    return (
                      <button
                        key={item.url}
                        type="button"
                        aria-label={`Use ${item.label} photo`}
                        onClick={() => {
                          setSelectedMedia(item.url);
                          setMediaType('image');
                          setPreviewFailed(false);
                          setMediaError('');
                        }}
                        className={`relative h-12 w-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                          isSelected
                            ? 'border-purple-600 ring-2 ring-purple-500/20'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <img
                          src={item.url}
                          alt={item.label}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        {isSelected && (
                          <span className="absolute inset-0 bg-purple-600/20 flex items-center justify-center">
                            <Check className="h-4 w-4 text-white drop-shadow" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Upload Photo or Video Button (supports click & drag-drop) */}
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSelectFile}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  id="create-drag-drop-area"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isDragOver
                      ? 'border-purple-500 bg-purple-50/40 dark:bg-purple-950/20 text-purple-700 dark:text-purple-300'
                      : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 hover:border-purple-400 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
                  <span>Upload photo or video</span>
                </button>
                <span className="text-[11px] text-zinc-400">Max 35 MB</span>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*,video/*"
                  className="hidden"
                  id="create-post-file-input"
                />
              </div>
            </div>
          </div>

          {/* Right Column: Compact Filters & Edits + Spacious Post Details */}
          <div className="lg:col-span-8 space-y-6">
            {/* Section 1: Filters & Edits */}
            <section
              id="adjustments-panel"
              className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-zinc-100 dark:border-zinc-900">
                <div className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                    Filters &amp; Edits
                  </h2>
                </div>
                <button
                  type="button"
                  id="create-reset-filters-btn"
                  onClick={() => applyPreset('reset')}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>

              {/* Instagram-style Filter Presets Thumbnail Strip */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block">
                  Filter Presets
                </span>
                <div
                  className="flex gap-2.5 overflow-x-auto pb-1.5"
                  id="filter-preset-buttons"
                  role="radiogroup"
                  aria-label="Photo filter presets"
                >
                  {FILTER_PRESETS.map((preset) => {
                    const isActive = activePreset === preset.id;
                    const thumbFilter = `brightness(${preset.brightness}%) contrast(${preset.contrast}%) saturate(${preset.saturation}%) sepia(${preset.sepia}%) grayscale(${preset.grayscale}%) blur(${preset.blur}px)`;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        id={`filter-preset-${preset.id}`}
                        onClick={() => applyPreset(preset.id)}
                        className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
                      >
                        <div
                          className={`relative h-14 w-14 rounded-xl overflow-hidden border-2 transition-all bg-zinc-900 ${
                            isActive
                              ? 'border-purple-600 ring-2 ring-purple-500/25 scale-[1.02]'
                              : 'border-zinc-200 dark:border-zinc-800 group-hover:border-zinc-400 dark:group-hover:border-zinc-600'
                          }`}
                        >
                          <img
                            src={mediaType === 'image' && !previewFailed ? selectedMedia : PRESET_IMAGES[0].url}
                            alt={`${preset.label} filter preview`}
                            className="h-full w-full object-cover"
                            style={{ filter: thumbFilter }}
                            referrerPolicy="no-referrer"
                          />
                          {preset.vignette > 0 && (
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 pointer-events-none"
                              style={{
                                background: `radial-gradient(circle, transparent 38%, rgba(0, 0, 0, ${(preset.vignette * 0.0085).toFixed(3)}) 100%)`
                              }}
                            />
                          )}
                        </div>
                        <span
                          className={`text-[11px] font-semibold whitespace-nowrap ${
                            isActive
                              ? 'text-purple-600 dark:text-purple-400'
                              : 'text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-zinc-200'
                          }`}
                        >
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Manual Adjustments Sliders */}
              <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-900">
                <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 block pt-1">
                  Manual Adjustments
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
                  {/* Brightness */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-brightness" className="text-zinc-600 dark:text-zinc-400">
                        Brightness
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {brightness}%
                      </span>
                    </div>
                    <input
                      id="slider-brightness"
                      type="range"
                      min="50"
                      max="150"
                      value={brightness}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setBrightness(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Contrast */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-contrast" className="text-zinc-600 dark:text-zinc-400">
                        Contrast
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {contrast}%
                      </span>
                    </div>
                    <input
                      id="slider-contrast"
                      type="range"
                      min="50"
                      max="150"
                      value={contrast}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setContrast(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Saturation */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-saturation" className="text-zinc-600 dark:text-zinc-400">
                        Saturation
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {saturation}%
                      </span>
                    </div>
                    <input
                      id="slider-saturation"
                      type="range"
                      min="50"
                      max="150"
                      value={saturation}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setSaturation(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Sepia */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-sepia" className="text-zinc-600 dark:text-zinc-400">
                        Sepia
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {sepia}%
                      </span>
                    </div>
                    <input
                      id="slider-sepia"
                      type="range"
                      min="0"
                      max="100"
                      value={sepia}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setSepia(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Grayscale */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-grayscale" className="text-zinc-600 dark:text-zinc-400">
                        Grayscale
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {grayscale}%
                      </span>
                    </div>
                    <input
                      id="slider-grayscale"
                      type="range"
                      min="0"
                      max="100"
                      value={grayscale}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setGrayscale(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Blur */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-blur" className="text-zinc-600 dark:text-zinc-400">
                        Blur
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {blur}px
                      </span>
                    </div>
                    <input
                      id="slider-blur"
                      type="range"
                      min="0"
                      max="10"
                      step="0.5"
                      value={blur}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setBlur(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>

                  {/* Vignette */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-medium">
                      <label htmlFor="slider-vignette" className="text-zinc-600 dark:text-zinc-400">
                        Vignette
                      </label>
                      <span className="text-zinc-950 dark:text-white font-bold tabular-nums">
                        {vignette}%
                      </span>
                    </div>
                    <input
                      id="slider-vignette"
                      type="range"
                      min="0"
                      max="100"
                      value={vignette}
                      onChange={(e) => {
                        setActivePreset('custom');
                        setVignette(Number(e.target.value));
                      }}
                      className="w-full h-1 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-600"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Section 2: Post Details */}
            <section
              id="metadata-panel"
              className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-zinc-100 dark:border-zinc-900">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  <h2 className="text-sm font-bold text-zinc-950 dark:text-white">
                    {shareType === 'reel' ? 'Reel Details' : 'Post Details'}
                  </h2>
                </div>
                <span className="text-xs text-zinc-500 tabular-nums">
                  {caption.length}/500
                </span>
              </div>

              {/* Caption (Compact) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="create-input-caption"
                  className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block"
                >
                  Write a Caption
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Write a caption... Use @mentions or #hashtags."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm leading-snug resize-y min-h-[58px] focus:outline-none focus:ring-2 focus:ring-purple-500 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                  id="create-input-caption"
                />
              </div>

              {shareType === 'reel' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="create-input-music"
                    className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
                  >
                    <Music className="h-4 w-4 text-purple-600 dark:text-purple-400" /> Audio / Music Track
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Golden Hour (Lo-Fi Edit) or Original Audio"
                    value={musicTrack}
                    onChange={(e) => setMusicTrack(e.target.value)}
                    className="w-full min-h-[40px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                    id="create-input-music"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Location (Auto live + nearby selectable choices) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        id="add-location-tab-btn"
                        onClick={handleOpenAddLocationTab}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:text-purple-600 dark:hover:text-purple-400 cursor-pointer transition-colors"
                      >
                        <MapPin className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                        <span>Add Location</span>
                        {detectingLocation && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600 dark:text-purple-400" />
                        )}
                      </button>

                      <button
                        type="button"
                        id="detect-live-location-btn"
                        onClick={() => detectLiveLocation(true)}
                        disabled={detectingLocation}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-500 disabled:opacity-50 cursor-pointer"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>{detectingLocation ? 'Getting location...' : liveLocationName ? 'Refresh location' : 'Get location'}</span>
                      </button>
                    </div>

                    <div className="relative flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder="Type a place or click Get location"
                        value={location}
                        onFocus={() => {
                          if (!isLocationPanelOpen) {
                            setIsLocationPanelOpen(true);
                          }
                        }}
                        onClick={() => {
                          if (!isLocationPanelOpen) {
                            setIsLocationPanelOpen(true);
                          }
                        }}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          locationEditedManuallyRef.current = true;
                          setLocation(nextVal);
                          setIsLocationPanelOpen(true);
                          if (searchTimerRef.current) {
                            window.clearTimeout(searchTimerRef.current);
                          }
                          if (nextVal.trim().length >= 2) {
                            searchTimerRef.current = window.setTimeout(() => {
                              void handleSearchPlaces(nextVal);
                            }, 350);
                          } else {
                            setSearchResults([]);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            if (searchTimerRef.current) {
                              window.clearTimeout(searchTimerRef.current);
                            }
                            void handleSearchPlaces(location);
                          }
                        }}
                        className="w-full min-h-[40px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-3.5 pr-16 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                        id="create-input-location"
                      />
                      <div className="absolute right-2 flex items-center gap-1">
                        {location.trim().length >= 2 && (
                          <button
                            type="button"
                            onClick={() => handleSearchPlaces(location)}
                            disabled={searchingPlaces}
                            aria-label="Search nearby places"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                          >
                            {searchingPlaces ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Search className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                        {location && (
                          <button
                            type="button"
                            onClick={() => {
                              locationEditedManuallyRef.current = true;
                              setLocation('');
                              setSearchResults([]);
                            }}
                            aria-label="Clear location"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isLocationPanelOpen && (
                      <div
                        id="nearby-locations-panel"
                        className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 px-1">
                          <span>
                            {searchResults.length > 0
                              ? 'Matching places'
                              : detectingLocation
                                ? 'Finding your live & nearby locations...'
                                : nearbyLocations.length > 0
                                  ? 'Live & nearby locations — choose one'
                                  : 'Location options'}
                          </span>
                          {liveLocationName && !detectingLocation && (
                            <span className="text-purple-600 dark:text-purple-400 truncate max-w-[140px]">
                              Live: {liveLocationName}
                            </span>
                          )}
                        </div>

                        {locationHint && (
                          <div className="text-[11px] text-zinc-600 dark:text-zinc-400 px-1 flex flex-wrap items-center justify-between gap-1.5">
                            <span>{locationHint}</span>
                            {isEmbeddedIframe && typeof window !== 'undefined' && (
                              <a
                                href={window.location.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-purple-600 dark:text-purple-400 underline hover:text-purple-500"
                              >
                                Open in new tab
                              </a>
                            )}
                          </div>
                        )}

                        {locationError && (
                          <p className="text-[11px] text-amber-600 dark:text-amber-400 px-1">
                            {locationError}
                          </p>
                        )}

                        {detectingLocation && nearbyLocations.length === 0 && (
                          <div className="flex items-center gap-2 px-2 py-2 text-xs text-zinc-500 dark:text-zinc-400">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
                            <span>Fetching live location and nearby spots...</span>
                          </div>
                        )}

                        {!detectingLocation && nearbyLocations.length === 0 && searchResults.length === 0 && (
                          <button
                            type="button"
                            id="panel-get-current-location-btn"
                            onClick={() => detectLiveLocation(true)}
                            className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 hover:border-purple-400 dark:hover:border-purple-600 text-xs font-semibold text-purple-600 dark:text-purple-400 flex items-center justify-center gap-2 cursor-pointer transition-colors"
                          >
                            <Navigation className="h-3.5 w-3.5 shrink-0" />
                            <span>Get my current location &amp; nearby places</span>
                          </button>
                        )}

                        {(searchResults.length > 0 ? searchResults : nearbyLocations).length > 0 && (
                          <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
                            {(searchResults.length > 0 ? searchResults : nearbyLocations).map((item) => {
                              const selected =
                                location.trim().toLowerCase() === item.name.trim().toLowerCase();
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    locationEditedManuallyRef.current = true;
                                    setLocation(item.name);
                                  }}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                                    selected
                                      ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-400 dark:border-purple-700 text-purple-950 dark:text-purple-100'
                                      : 'bg-white dark:bg-zinc-950 border-zinc-200/80 dark:border-zinc-800 hover:border-purple-300 dark:hover:border-purple-700 text-zinc-900 dark:text-zinc-100'
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      {item.kind === 'live' ? (
                                        <Navigation className="h-3 w-3 shrink-0 text-purple-600 dark:text-purple-400" />
                                      ) : (
                                        <MapPin className="h-3 w-3 shrink-0 text-zinc-400" />
                                      )}
                                      <span className="text-xs font-semibold truncate">
                                        {item.name}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate pl-4.5">
                                      {item.subtitle}
                                    </p>
                                  </div>
                                  {selected && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-purple-600 dark:text-purple-400" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                    {/* Hashtags / Tags */}
                    <div className="space-y-2">
                      <label
                        htmlFor="create-input-tags"
                        className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
                      >
                        <Tag className="h-4 w-4 text-purple-600 dark:text-purple-400" /> Hashtags / Tags
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. nature, photography, art"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        className="w-full min-h-[44px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
                        id="create-input-tags"
                      />
                      <p className="text-xs text-zinc-500 px-0.5">
                        {parsedTags.length > 0
                          ? parsedTags.map((t) => `#${t}`).join(' · ')
                          : 'Separate multiple tags with commas or spaces.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Bottom Share Bar */}
                <div className="pt-4 border-t border-zinc-100 dark:border-zinc-900 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={onBack}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    id="create-post-bottom-publish-btn"
                    onClick={handlePublish}
                    disabled={publishing}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                  >
                    {publishing
                      ? 'Sharing...'
                      : shareType === 'reel'
                        ? 'Share Reel'
                        : 'Share Post'}
                  </button>
                </div>
              </section>
          </div>
        </div>
      </div>
    </div>
  );
}
