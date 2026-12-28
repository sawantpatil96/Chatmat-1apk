import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Upload,
  ImagePlus,
  Type,
  Music,
  AtSign,
  Smile,
  MapPin,
  Hash,
  Link2,
  BarChart2,
  MessageCircleQuestion,
  SlidersHorizontal,
  Star,
  Globe,
  Send,
  Play,
  Square,
  X,
  Search,
  Sparkles,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Film,
  Check,
  Palette,
  Lock
} from 'lucide-react';
import {
  ShareRecipientUser,
  Story,
  StoryEmojiSliderSticker,
  StoryLinkSticker,
  StoryMusicTrack,
  StoryPollSticker,
  StoryQuestionSticker,
  StoryTextOverlay
} from '../types';
import { SNAP_PRESETS } from '../mockData';
import {
  STORY_MUSIC_TRACKS,
  STORY_FILTERS,
  STORY_GRADIENTS,
  STORY_LOCATION_SUGGESTIONS,
  getStoryFilterCss,
  getStoryGradientClass,
  getTextOverlayClasses,
  isStoryGradientMedia,
  isStoryVideoMedia,
  startStoryTrackPreview,
  stopStoryTrackPreview
} from '../utils/storyComponents';

export type AddStoryPayload = Omit<
  Story,
  'id' | 'username' | 'userAvatar' | 'viewed' | 'timestamp' | 'viewersCount' | 'viewerPreviews'
>;

interface AddStoryPageProps {
  currentUser: {
    username: string;
    avatar: string;
  } | null;
  directoryUsers: ShareRecipientUser[];
  initialMediaUrl?: string;
  initialCaption?: string;
  onBack: () => void;
  onPublishStory: (storyData: AddStoryPayload) => Promise<{ ok: boolean; error?: string }>;
}

type StudioTab = 'media' | 'text' | 'music' | 'mention' | 'stickers' | 'audience';

const TEXT_COLORS = [
  '#ffffff',
  '#18181b',
  '#a855f7',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#38bdf8'
];

const SLIDER_EMOJIS = ['🔥', '❤️', '😍', '🙌', '✨', '💯', '🤩', '🫶'];

const MAX_STORY_BYTES = 35 * 1024 * 1024;

function isValidClientHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function AddStoryPage({
  currentUser,
  directoryUsers,
  initialMediaUrl,
  initialCaption,
  onBack,
  onPublishStory
}: AddStoryPageProps) {
  const defaultMedia = initialMediaUrl || STORY_GRADIENTS[0].id;
  const [mediaUrl, setMediaUrl] = useState<string>(defaultMedia);
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'gradient'>(() => {
    if (isStoryGradientMedia(defaultMedia)) return 'gradient';
    if (isStoryVideoMedia(defaultMedia)) return 'video';
    return 'image';
  });
  const [selectedFilter, setSelectedFilter] = useState<string>('none');
  const [caption, setCaption] = useState<string>(initialCaption || '');
  const [audience, setAudience] = useState<'everyone' | 'close_friends'>('everyone');

  // Text Overlay state
  const [overlayText, setOverlayText] = useState<string>('');
  const [overlayStyle, setOverlayStyle] = useState<StoryTextOverlay['style']>('classic');
  const [overlayColor, setOverlayColor] = useState<string>('#ffffff');
  const [overlayAlign, setOverlayAlign] = useState<StoryTextOverlay['align']>('center');
  const [overlayPosition, setOverlayPosition] = useState<StoryTextOverlay['position']>('middle');

  // Music Sticker state
  const [selectedMusic, setSelectedMusic] = useState<StoryMusicTrack | null>(null);
  const [musicSearch, setMusicSearch] = useState<string>('');
  const [previewingTrackId, setPreviewingTrackId] = useState<string | null>(null);

  // @Mention Stickers state
  const [mentions, setMentions] = useState<string[]>([]);
  const [mentionSearch, setMentionSearch] = useState<string>('');
  const [manualMentionInput, setManualMentionInput] = useState<string>('');

  // Interactive & Metadata Stickers
  const [location, setLocation] = useState<string>('');
  const [hashtag, setHashtag] = useState<string>('');

  const [linkEnabled, setLinkEnabled] = useState<boolean>(false);
  const [linkUrl, setLinkUrl] = useState<string>('');
  const [linkLabel, setLinkLabel] = useState<string>('Learn More');

  const [pollEnabled, setPollEnabled] = useState<boolean>(false);
  const [pollQuestion, setPollQuestion] = useState<string>('');
  const [pollOptionA, setPollOptionA] = useState<string>('Yes');
  const [pollOptionB, setPollOptionB] = useState<string>('No');

  const [questionEnabled, setQuestionEnabled] = useState<boolean>(false);
  const [questionPrompt, setQuestionPrompt] = useState<string>('Ask me anything');

  const [sliderEnabled, setSliderEnabled] = useState<boolean>(false);
  const [sliderPrompt, setSliderPrompt] = useState<string>('How much do you love this?');
  const [sliderEmoji, setSliderEmoji] = useState<string>('🔥');

  const [activeStudioTab, setActiveStudioTab] = useState<StudioTab>('media');
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayUsername = currentUser?.username || 'guest';
  const displayAvatar = currentUser?.avatar || '';

  // Clean up audio synthesis on unmount
  useEffect(() => {
    return () => {
      stopStoryTrackPreview();
    };
  }, []);

  const toggleTrackPreview = (track: StoryMusicTrack) => {
    if (previewingTrackId === track.id) {
      stopStoryTrackPreview();
      setPreviewingTrackId(null);
    } else {
      startStoryTrackPreview(track);
      setPreviewingTrackId(track.id);
    }
  };

  const handleSelectTrack = (track: StoryMusicTrack) => {
    setSelectedMusic(track);
    startStoryTrackPreview(track);
    setPreviewingTrackId(track.id);
  };

  const handleClearTrack = () => {
    setSelectedMusic(null);
    stopStoryTrackPreview();
    setPreviewingTrackId(null);
  };

  const readMediaFile = (file: File) => {
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    if (!isImage && !isVideo) {
      setError('Please select a valid photo or video file.');
      return;
    }
    if (file.size > MAX_STORY_BYTES) {
      setError('File size must be under 35 MB.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setMediaUrl(reader.result);
        setMediaType(isVideo ? 'video' : 'image');
      }
    };
    reader.onerror = () => {
      setError('Failed to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readMediaFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readMediaFile(file);
  };

  const toggleMention = (username: string) => {
    const clean = username.trim().replace(/^@+/, '');
    if (!/^[a-z0-9._]{2,32}$/i.test(clean)) return;
    setMentions((prev) => {
      const exists = prev.some((m) => m.toLowerCase() === clean.toLowerCase());
      if (exists) {
        return prev.filter((m) => m.toLowerCase() !== clean.toLowerCase());
      }
      if (prev.length >= 10) return prev;
      return [...prev, clean];
    });
  };

  const handleAddManualMention = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualMentionInput.trim().replace(/^@+/, '');
    if (!clean) return;
    if (!/^[a-z0-9._]{2,32}$/i.test(clean)) {
      setError('Mention handle must be 2-32 valid username characters.');
      return;
    }
    setError('');
    if (!mentions.some((m) => m.toLowerCase() === clean.toLowerCase()) && mentions.length < 10) {
      setMentions((prev) => [...prev, clean]);
    }
    setManualMentionInput('');
  };

  const filteredTracks = useMemo(() => {
    const q = musicSearch.trim().toLowerCase();
    if (!q) return STORY_MUSIC_TRACKS;
    return STORY_MUSIC_TRACKS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q)
    );
  }, [musicSearch]);

  const filteredDirectoryUsers = useMemo(() => {
    const q = mentionSearch.trim().toLowerCase().replace(/^@+/, '');
    const list = directoryUsers.filter(
      (u) => !currentUser || u.username.toLowerCase() !== currentUser.username.toLowerCase()
    );
    if (!q) return list;
    return list.filter(
      (u) => u.username.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q)
    );
  }, [directoryUsers, mentionSearch, currentUser]);

  const activeTextOverlay: StoryTextOverlay | undefined = overlayText.trim()
    ? {
        text: overlayText.trim(),
        style: overlayStyle,
        color: overlayColor,
        align: overlayAlign,
        position: overlayPosition
      }
    : undefined;

  const activePoll: StoryPollSticker | undefined =
    pollEnabled && pollQuestion.trim()
      ? {
          question: pollQuestion.trim(),
          options: [pollOptionA.trim() || 'Yes', pollOptionB.trim() || 'No'],
          votes: [0, 0]
        }
      : undefined;

  const activeQuestion: StoryQuestionSticker | undefined =
    questionEnabled && questionPrompt.trim()
      ? {
          prompt: questionPrompt.trim(),
          responses: []
        }
      : undefined;

  const activeSlider: StoryEmojiSliderSticker | undefined =
    sliderEnabled && sliderPrompt.trim()
      ? {
          prompt: sliderPrompt.trim(),
          emoji: sliderEmoji || '🔥',
          avgValue: 50,
          voteCount: 0
        }
      : undefined;

  const activeLink: StoryLinkSticker | undefined =
    linkEnabled && linkUrl.trim()
      ? {
          url: linkUrl.trim(),
          label: linkLabel.trim() || 'Learn More'
        }
      : undefined;

  const componentCount =
    (selectedMusic ? 1 : 0) +
    mentions.length +
    (activeTextOverlay ? 1 : 0) +
    (location.trim() ? 1 : 0) +
    (hashtag.trim() ? 1 : 0) +
    (activeLink ? 1 : 0) +
    (activePoll ? 1 : 0) +
    (activeQuestion ? 1 : 0) +
    (activeSlider ? 1 : 0);

  const handlePublish = async () => {
    if (isSubmitting) return;
    if (!mediaUrl.trim()) {
      setError('Please choose a photo, video, or Create gradient background.');
      return;
    }
    if (linkEnabled && linkUrl.trim() && !isValidClientHttpUrl(linkUrl)) {
      setError('Link sticker URL must start with https:// or http://');
      setActiveStudioTab('stickers');
      return;
    }

    setError('');
    setIsSubmitting(true);
    stopStoryTrackPreview();
    setPreviewingTrackId(null);

    try {
      const payload: AddStoryPayload = {
        mediaUrl,
        mediaType,
        filter: mediaType !== 'gradient' && selectedFilter !== 'none' ? selectedFilter : undefined,
        caption: caption.trim() || undefined,
        music: selectedMusic || undefined,
        mentions: mentions.length > 0 ? mentions : undefined,
        location: location.trim() || undefined,
        hashtag: hashtag.trim() ? hashtag.trim().replace(/^#+/, '') : undefined,
        link: activeLink && isValidClientHttpUrl(activeLink.url) ? activeLink : undefined,
        textOverlay: activeTextOverlay,
        poll: activePoll,
        questionBox: activeQuestion,
        emojiSlider: activeSlider,
        audience
      };
      const result = await onPublishStory(payload);
      if (!result.ok) {
        setError(result.error || 'Could not publish your story.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const isGradient = mediaType === 'gradient' || isStoryGradientMedia(mediaUrl, mediaType);
  const isVideo = mediaType === 'video' || isStoryVideoMedia(mediaUrl, mediaType);
  const filterCss = !isGradient ? getStoryFilterCss(selectedFilter) : 'none';

  const studioTabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'media', label: 'Media', icon: <ImagePlus className="h-4 w-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="h-4 w-4" />, badge: overlayText.trim() ? 1 : 0 },
    { id: 'music', label: 'Music', icon: <Music className="h-4 w-4" />, badge: selectedMusic ? 1 : 0 },
    { id: 'mention', label: 'Mention', icon: <AtSign className="h-4 w-4" />, badge: mentions.length },
    {
      id: 'stickers',
      label: 'Stickers',
      icon: <Smile className="h-4 w-4" />,
      badge:
        (activePoll ? 1 : 0) +
        (activeQuestion ? 1 : 0) +
        (activeSlider ? 1 : 0) +
        (location.trim() ? 1 : 0) +
        (hashtag.trim() ? 1 : 0) +
        (activeLink ? 1 : 0)
    },
    { id: 'audience', label: 'Audience', icon: audience === 'close_friends' ? <Star className="h-4 w-4" /> : <Globe className="h-4 w-4" /> }
  ];

  return (
    <div id="add-story-page" className="min-h-[calc(100vh-3.5rem)] md:min-h-screen bg-zinc-50 dark:bg-black pb-12">
      {/* Top Studio Header Bar */}
      <header className="sticky top-14 md:top-0 z-20 bg-white/95 dark:bg-zinc-950/95 backdrop-blur border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              id="add-story-back-btn"
              onClick={() => {
                stopStoryTrackPreview();
                onBack();
              }}
              aria-label="Back"
              className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-xl text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white truncate">
                Create Story
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {componentCount === 0
                  ? 'Add music, @mentions, polls, sliders & filters'
                  : `${componentCount} ${componentCount === 1 ? 'component' : 'components'} added`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="add-story-audience-quick-btn"
              onClick={() =>
                setAudience((prev) => (prev === 'everyone' ? 'close_friends' : 'everyone'))
              }
              className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                audience === 'close_friends'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              {audience === 'close_friends' ? (
                <>
                  <Star className="h-3.5 w-3.5 fill-emerald-500 text-emerald-500" />
                  <span className="hidden sm:inline">Close Friends</span>
                </>
              ) : (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Everyone</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="add-story-publish-top-btn"
              onClick={handlePublish}
              disabled={!mediaUrl || isSubmitting}
              className="min-h-[40px] px-4 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Sharing...' : 'Share Story'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-5">
        {error && (
          <div
            role="alert"
            id="add-story-error"
            className="mb-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="text-red-500 hover:text-red-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(300px,370px)_1fr] gap-6 items-start">
          {/* LEFT COLUMN: Live Interactive 9:16 Story Preview Canvas */}
          <div className="lg:sticky lg:top-20 flex flex-col items-center">
            <div
              id="add-story-canvas-preview"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              className={`relative w-full max-w-[360px] aspect-[9/16] rounded-3xl overflow-hidden shadow-2xl border transition-colors bg-zinc-950 flex flex-col justify-between ${
                isDragOver
                  ? 'border-purple-500 ring-4 ring-purple-500/25'
                  : audience === 'close_friends'
                    ? 'border-emerald-500/60'
                    : 'border-zinc-200 dark:border-zinc-800'
              }`}
            >
              {/* Background Layer */}
              {isGradient ? (
                <div className={`absolute inset-0 ${getStoryGradientClass(mediaUrl)}`} />
              ) : isVideo ? (
                <video
                  src={mediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ filter: filterCss }}
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Story preview"
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{ filter: filterCss }}
                  referrerPolicy="no-referrer"
                />
              )}

              {/* Subtle scrims for readability */}
              <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />

              {/* Top Author Header */}
              <div className="relative z-10 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-full overflow-hidden border-2 p-0.5 bg-zinc-900 flex items-center justify-center shrink-0 ${
                        audience === 'close_friends' ? 'border-emerald-400' : 'border-purple-500'
                      }`}
                    >
                      {displayAvatar ? (
                        <img
                          src={displayAvatar}
                          alt={displayUsername}
                          className="h-full w-full object-cover rounded-full"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-xs font-bold text-white">
                          {displayUsername.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white truncate">{displayUsername}</span>
                        {audience === 'close_friends' && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-[9px] font-bold text-white inline-flex items-center gap-0.5">
                            <Star className="h-2.5 w-2.5 fill-white" /> Close Friends
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-200 block">Just now</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[36px] px-2.5 rounded-xl bg-black/55 hover:bg-black/75 text-white text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-sm border border-white/15 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload</span>
                  </button>
                </div>

                {/* Music Sticker Preview */}
                {selectedMusic && (
                  <div
                    id="preview-music-sticker"
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-white"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: selectedMusic.accentColor }}
                      >
                        <Music className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{selectedMusic.title}</p>
                        <p className="text-[10px] text-zinc-300 truncate">{selectedMusic.artist}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleTrackPreview(selectedMusic)}
                        aria-label={previewingTrackId === selectedMusic.id ? 'Stop preview' : 'Play preview'}
                        className="h-8 w-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                      >
                        {previewingTrackId === selectedMusic.id ? (
                          <Square className="h-3.5 w-3.5 fill-white" />
                        ) : (
                          <Play className="h-3.5 w-3.5 fill-white" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleClearTrack}
                        aria-label="Remove music sticker"
                        className="h-8 w-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Middle Canvas Area: Text Overlay + Interactive Stickers */}
              <div className="relative z-10 flex-1 px-4 py-2 flex flex-col justify-center gap-2.5 overflow-y-auto">
                {activeTextOverlay && activeTextOverlay.position === 'top' && (
                  <div className="mb-auto">
                    <p
                      className={`text-base leading-snug break-words ${getTextOverlayClasses(activeTextOverlay)}`}
                      style={{ color: overlayStyle === 'typewriter' || overlayStyle === 'strong' ? undefined : activeTextOverlay.color }}
                    >
                      {activeTextOverlay.text}
                    </p>
                  </div>
                )}

                {activeTextOverlay && activeTextOverlay.position === 'middle' && (
                  <p
                    className={`text-lg leading-snug break-words ${getTextOverlayClasses(activeTextOverlay)}`}
                    style={{ color: overlayStyle === 'typewriter' || overlayStyle === 'strong' ? undefined : activeTextOverlay.color }}
                  >
                    {activeTextOverlay.text}
                  </p>
                )}

                {/* @Mentions + Location + Hashtag + Link Chips */}
                {(mentions.length > 0 || location.trim() || hashtag.trim() || activeLink) && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {mentions.map((uname) => (
                      <span
                        key={uname}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 text-zinc-950 text-xs font-bold shadow-md"
                      >
                        <span className="text-purple-600">@</span>
                        <span>{uname}</span>
                        <button
                          type="button"
                          onClick={() => toggleMention(uname)}
                          aria-label={`Remove mention ${uname}`}
                          className="ml-0.5 text-zinc-500 hover:text-zinc-950 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}

                    {location.trim() && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm border border-white/20 text-white text-xs font-semibold shadow">
                        <MapPin className="h-3.5 w-3.5 text-rose-400" />
                        <span>{location.trim()}</span>
                      </span>
                    )}

                    {hashtag.trim() && (
                      <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 text-white text-xs font-bold shadow">
                        <span>#</span>
                        <span>{hashtag.trim().replace(/^#+/, '').toUpperCase()}</span>
                      </span>
                    )}

                    {activeLink && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/95 text-sky-600 text-xs font-bold shadow">
                        <Link2 className="h-3.5 w-3.5" />
                        <span>{activeLink.label}</span>
                      </span>
                    )}
                  </div>
                )}

                {/* Poll Sticker Preview */}
                {activePoll && (
                  <div className="bg-white/95 text-zinc-950 rounded-2xl p-3 shadow-xl border border-zinc-200/80 space-y-2">
                    <p className="text-xs font-bold text-center">{activePoll.question}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="py-2 px-2.5 rounded-xl bg-purple-50 border border-purple-200 text-center text-xs font-bold text-purple-700 truncate">
                        {activePoll.options[0]}
                      </div>
                      <div className="py-2 px-2.5 rounded-xl bg-pink-50 border border-pink-200 text-center text-xs font-bold text-pink-700 truncate">
                        {activePoll.options[1]}
                      </div>
                    </div>
                  </div>
                )}

                {/* Question Box Preview */}
                {activeQuestion && (
                  <div className="bg-white/95 text-zinc-950 rounded-2xl p-3 shadow-xl border border-zinc-200/80 space-y-2">
                    <p className="text-xs font-bold text-center">{activeQuestion.prompt}</p>
                    <div className="rounded-xl bg-zinc-100 border border-zinc-200 px-3 py-2 text-[11px] text-zinc-500 text-center">
                      Type something...
                    </div>
                  </div>
                )}

                {/* Emoji Slider Preview */}
                {activeSlider && (
                  <div className="bg-white/95 text-zinc-950 rounded-2xl p-3 shadow-xl border border-zinc-200/80 space-y-2">
                    <p className="text-xs font-bold text-center">{activeSlider.prompt}</p>
                    <div className="relative h-5 flex items-center px-1">
                      <div className="w-full h-2 rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-amber-400" />
                      <span className="absolute left-1/2 -translate-x-1/2 text-xl drop-shadow">
                        {activeSlider.emoji}
                      </span>
                    </div>
                  </div>
                )}

                {activeTextOverlay && activeTextOverlay.position === 'bottom' && (
                  <div className="mt-auto">
                    <p
                      className={`text-base leading-snug break-words ${getTextOverlayClasses(activeTextOverlay)}`}
                      style={{ color: overlayStyle === 'typewriter' || overlayStyle === 'strong' ? undefined : activeTextOverlay.color }}
                    >
                      {activeTextOverlay.text}
                    </p>
                  </div>
                )}
              </div>

              {/* Bottom Caption Preview */}
              <div className="relative z-10 p-4 pt-2">
                {caption.trim() ? (
                  <p className="text-xs text-white text-center font-medium drop-shadow">
                    {caption.trim()}
                  </p>
                ) : (
                  <p className="text-[11px] text-white/65 text-center">
                    Live 9:16 Story Preview
                  </p>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                id="add-story-file-input"
                onChange={handleFileChange}
              />
            </div>
          </div>

          {/* RIGHT COLUMN: Story Components Studio */}
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
            {/* Component Tabs Bar */}
            <div
              role="tablist"
              aria-label="Story studio components"
              className="grid grid-cols-3 sm:grid-cols-6 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60"
            >
              {studioTabs.map((tab) => {
                const isActive = activeStudioTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`story-studio-tab-${tab.id}`}
                    aria-selected={isActive}
                    onClick={() => setActiveStudioTab(tab.id)}
                    className={`min-h-[48px] px-2 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1.5 text-[11px] sm:text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-purple-600 text-purple-600 dark:text-purple-400 bg-white dark:bg-zinc-950'
                        : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span className="h-4 min-w-4 px-1 rounded-full bg-purple-600 text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="p-4 sm:p-6 space-y-6">
              {/* TAB 1: MEDIA, CREATE MODE & FILTERS */}
              {activeStudioTab === 'media' && (
                <div className="space-y-6" id="story-tab-media-panel">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-zinc-200 dark:border-zinc-800 hover:border-purple-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-zinc-50/70 dark:bg-zinc-900/40"
                    id="story-upload-dropzone"
                  >
                    <div className="h-11 w-11 mx-auto rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-2.5">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-bold text-zinc-900 dark:text-white">
                      Upload Photo or Video
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      Tap to browse or drag & drop JPG, PNG, MP4, WebM up to 35 MB
                    </p>
                    <div className="mt-3 inline-flex items-center gap-2 text-[11px] font-semibold text-purple-600 dark:text-purple-400">
                      <Film className="h-3.5 w-3.5" /> Supports Photos & Reels/Videos
                    </div>
                  </div>

                  {/* Create Mode Gradients */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                        <Palette className="h-3.5 w-3.5 text-purple-500" /> Create Mode Backgrounds
                      </span>
                      <span className="text-[11px] text-zinc-400">No photo needed</span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                      {STORY_GRADIENTS.map((grad) => {
                        const selected = mediaType === 'gradient' && mediaUrl === grad.id;
                        return (
                          <button
                            key={grad.id}
                            type="button"
                            onClick={() => {
                              setMediaUrl(grad.id);
                              setMediaType('gradient');
                              setSelectedFilter('none');
                              setError('');
                            }}
                            className={`h-14 rounded-xl relative overflow-hidden border-2 transition-transform hover:scale-[1.03] cursor-pointer ${
                              selected ? 'border-purple-600 ring-2 ring-purple-500/30' : 'border-transparent'
                            }`}
                          >
                            <div className={`w-full h-full ${grad.className}`} />
                            <span className="absolute inset-x-0 bottom-1 text-[10px] font-bold text-white drop-shadow text-center">
                              {grad.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Starter Photos */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Starter Story Photos
                    </span>
                    <div className="grid grid-cols-3 gap-3">
                      {SNAP_PRESETS.map((preset) => {
                        const selected = mediaType === 'image' && mediaUrl === preset.imageUrl;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setMediaUrl(preset.imageUrl);
                              setMediaType('image');
                              setError('');
                            }}
                            className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-transform hover:scale-[1.02] cursor-pointer ${
                              selected ? 'border-purple-600 ring-2 ring-purple-500/30' : 'border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            <img
                              src={preset.imageUrl}
                              alt={preset.label}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 py-1.5">
                              <span className="text-[11px] font-semibold text-white block truncate">
                                {preset.label}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Story Filters (for image/video) */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Instagram Story Filters
                      </span>
                      {isGradient && (
                        <span className="text-[11px] text-zinc-400">
                          Select a photo/video to apply filters
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {STORY_FILTERS.map((f) => {
                        const active = selectedFilter === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            disabled={isGradient}
                            onClick={() => setSelectedFilter(f.id)}
                            className={`min-h-[44px] rounded-xl border p-2 flex flex-col items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              active
                                ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300'
                                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                            }`}
                          >
                            <div
                              className="h-8 w-full rounded-lg overflow-hidden bg-zinc-200 dark:bg-zinc-800"
                              style={{ filter: f.cssFilter }}
                            >
                              {!isGradient && !isVideo ? (
                                <img
                                  src={mediaUrl}
                                  alt={f.label}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-tr from-purple-500 via-pink-500 to-amber-400" />
                              )}
                            </div>
                            <span className="text-[11px] font-semibold">{f.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: TEXT OVERLAY */}
              {activeStudioTab === 'text' && (
                <div className="space-y-5" id="story-tab-text-panel">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="story-text-overlay-input"
                      className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block"
                    >
                      Text Sticker Overlay
                    </label>
                    <textarea
                      id="story-text-overlay-input"
                      rows={3}
                      maxLength={160}
                      placeholder="Write text directly on your story canvas..."
                      value={overlayText}
                      onChange={(e) => setOverlayText(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  {/* Font Style */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 block">
                      Typography Style
                    </span>
                    <div className="grid grid-cols-5 gap-2">
                      {(['classic', 'modern', 'neon', 'typewriter', 'strong'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOverlayStyle(st)}
                          className={`min-h-[44px] rounded-xl border text-xs font-semibold capitalize cursor-pointer transition-colors ${
                            overlayStyle === st
                              ? 'border-purple-600 bg-purple-600 text-white'
                              : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Color Swatches */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 block">
                      Text Color
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {TEXT_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setOverlayColor(hex)}
                          aria-label={`Select color ${hex}`}
                          className={`h-9 w-9 rounded-full border-2 cursor-pointer transition-transform ${
                            overlayColor === hex
                              ? 'border-purple-600 scale-110 ring-2 ring-purple-500/30'
                              : 'border-zinc-300 dark:border-zinc-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Alignment & Vertical Position */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 block">
                        Alignment
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { id: 'left' as const, icon: <AlignLeft className="h-4 w-4" /> },
                          { id: 'center' as const, icon: <AlignCenter className="h-4 w-4" /> },
                          { id: 'right' as const, icon: <AlignRight className="h-4 w-4" /> }
                        ].map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => setOverlayAlign(a.id)}
                            className={`min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer ${
                              overlayAlign === a.id
                                ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300'
                                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {a.icon}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-zinc-600 dark:text-zinc-400 block">
                        Position on Story
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(['top', 'middle', 'bottom'] as const).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => setOverlayPosition(pos)}
                            className={`min-h-[44px] rounded-xl border text-xs font-semibold capitalize cursor-pointer ${
                              overlayPosition === pos
                                ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300'
                                : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {pos}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: MUSIC STICKER */}
              {activeStudioTab === 'music' && (
                <div className="space-y-4" id="story-tab-music-panel">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                        Add Music to Story
                      </h2>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Preview audio beats and attach a soundtrack sticker
                      </p>
                    </div>
                    {selectedMusic && (
                      <button
                        type="button"
                        onClick={handleClearTrack}
                        className="min-h-[36px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
                      >
                        Clear Track
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="story-music-search"
                      type="text"
                      placeholder="Search tracks, artists, or genres..."
                      value={musicSearch}
                      onChange={(e) => setMusicSearch(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 pl-10 pr-4 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {filteredTracks.map((track) => {
                      const isSelected = selectedMusic?.id === track.id;
                      const isPlaying = previewingTrackId === track.id;
                      return (
                        <div
                          key={track.id}
                          id={`story-music-track-${track.id}`}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                            isSelected
                              ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/30'
                              : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
                              style={{ backgroundColor: track.accentColor }}
                            >
                              <Music className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-zinc-950 dark:text-white truncate">
                                {track.title}
                              </p>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                                {track.artist} · {track.genre} · {track.bpm} BPM
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleTrackPreview(track)}
                              aria-label={isPlaying ? `Stop ${track.title}` : `Preview ${track.title}`}
                              className={`min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                                isPlaying
                                  ? 'bg-purple-600 border-purple-600 text-white'
                                  : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200'
                              }`}
                            >
                              {isPlaying ? (
                                <Square className="h-4 w-4 fill-current" />
                              ) : (
                                <Play className="h-4 w-4 fill-current" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSelectTrack(track)}
                              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-purple-600 text-white'
                                  : 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90'
                              }`}
                            >
                              {isSelected ? 'Added' : 'Use'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 4: @MENTION STICKERS */}
              {activeStudioTab === 'mention' && (
                <div className="space-y-4" id="story-tab-mention-panel">
                  <div>
                    <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                      Mention People
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Tagged users get an instant story mention notification and clickable profile chip
                    </p>
                  </div>

                  {/* Manual @username input */}
                  <form onSubmit={handleAddManualMention} className="flex gap-2">
                    <div className="relative flex-1">
                      <AtSign className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="story-manual-mention-input"
                        type="text"
                        placeholder="Enter @username..."
                        value={manualMentionInput}
                        onChange={(e) => setManualMentionInput(e.target.value)}
                        className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 pl-9 pr-3 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                    <button
                      type="submit"
                      id="story-add-mention-btn"
                      className="min-h-[44px] px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Tag
                    </button>
                  </form>

                  {/* Selected Mentions Chips */}
                  {mentions.length > 0 && (
                    <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-purple-50 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/50">
                      {mentions.map((uname) => (
                        <button
                          key={uname}
                          type="button"
                          onClick={() => toggleMention(uname)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-purple-300 dark:border-purple-800 text-xs font-bold text-purple-700 dark:text-purple-300 cursor-pointer"
                        >
                          <span>@{uname}</span>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Search directory users */}
                  <div className="relative">
                    <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="story-mention-search"
                      type="text"
                      placeholder="Filter friends & creators..."
                      value={mentionSearch}
                      onChange={(e) => setMentionSearch(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 pl-10 pr-4 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
                    {filteredDirectoryUsers.map((user) => {
                      const isTagged = mentions.some(
                        (m) => m.toLowerCase() === user.username.toLowerCase()
                      );
                      return (
                        <button
                          key={user.username}
                          type="button"
                          onClick={() => toggleMention(user.username)}
                          className={`w-full min-h-[52px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                            isTagged
                              ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/30'
                              : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                              {user.avatar ? (
                                <img
                                  src={user.avatar}
                                  alt={user.username}
                                  className="h-full w-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                  {user.username.charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-bold text-zinc-950 dark:text-white flex items-center gap-1 truncate">
                                @{user.username}
                                {user.isPrivate && <Lock className="h-3 w-3 text-zinc-400 shrink-0" />}
                              </span>
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block truncate">
                                {user.fullName}
                              </span>
                            </div>
                          </div>

                          <span
                            className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                              isTagged
                                ? 'bg-purple-600 text-white'
                                : 'border border-zinc-300 dark:border-zinc-700'
                            }`}
                          >
                            {isTagged && <Check className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 5: INTERACTIVE & METADATA STICKERS */}
              {activeStudioTab === 'stickers' && (
                <div className="space-y-4" id="story-tab-stickers-panel">
                  {/* Poll Sticker */}
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2">
                        <BarChart2 className="h-4 w-4 text-purple-600" /> Poll Sticker
                      </span>
                      <button
                        type="button"
                        id="toggle-poll-sticker"
                        onClick={() => setPollEnabled((v) => !v)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                          pollEnabled
                            ? 'bg-purple-600 text-white'
                            : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {pollEnabled ? 'Enabled' : 'Add Poll'}
                      </button>
                    </div>
                    {pollEnabled && (
                      <div className="space-y-2.5 pt-1">
                        <input
                          id="story-poll-question-input"
                          type="text"
                          maxLength={80}
                          placeholder="Ask a poll question..."
                          value={pollQuestion}
                          onChange={(e) => setPollQuestion(e.target.value)}
                          className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            id="story-poll-option-a"
                            type="text"
                            maxLength={28}
                            placeholder="Option 1"
                            value={pollOptionA}
                            onChange={(e) => setPollOptionA(e.target.value)}
                            className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                          />
                          <input
                            id="story-poll-option-b"
                            type="text"
                            maxLength={28}
                            placeholder="Option 2"
                            value={pollOptionB}
                            onChange={(e) => setPollOptionB(e.target.value)}
                            className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Question Box Sticker */}
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2">
                        <MessageCircleQuestion className="h-4 w-4 text-pink-500" /> Questions Sticker
                      </span>
                      <button
                        type="button"
                        id="toggle-question-sticker"
                        onClick={() => setQuestionEnabled((v) => !v)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                          questionEnabled
                            ? 'bg-pink-600 text-white'
                            : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {questionEnabled ? 'Enabled' : 'Add Questions'}
                      </button>
                    </div>
                    {questionEnabled && (
                      <input
                        id="story-question-prompt-input"
                        type="text"
                        maxLength={80}
                        placeholder="Prompt (e.g. Ask me anything)"
                        value={questionPrompt}
                        onChange={(e) => setQuestionPrompt(e.target.value)}
                        className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    )}
                  </div>

                  {/* Emoji Slider Sticker */}
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2">
                        <SlidersHorizontal className="h-4 w-4 text-amber-500" /> Emoji Slider
                      </span>
                      <button
                        type="button"
                        id="toggle-slider-sticker"
                        onClick={() => setSliderEnabled((v) => !v)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                          sliderEnabled
                            ? 'bg-amber-500 text-white'
                            : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {sliderEnabled ? 'Enabled' : 'Add Slider'}
                      </button>
                    </div>
                    {sliderEnabled && (
                      <div className="space-y-2.5 pt-1">
                        <input
                          id="story-slider-prompt-input"
                          type="text"
                          maxLength={80}
                          placeholder="Slider question..."
                          value={sliderPrompt}
                          onChange={(e) => setSliderPrompt(e.target.value)}
                          className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <div className="flex flex-wrap gap-1.5">
                          {SLIDER_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => setSliderEmoji(em)}
                              className={`h-9 w-9 rounded-lg border text-lg flex items-center justify-center cursor-pointer ${
                                sliderEmoji === em
                                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                                  : 'border-zinc-200 dark:border-zinc-800'
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Location Sticker */}
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5">
                    <label
                      htmlFor="story-location-input"
                      className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2"
                    >
                      <MapPin className="h-4 w-4 text-rose-500" /> Location Sticker
                    </label>
                    <input
                      id="story-location-input"
                      type="text"
                      maxLength={64}
                      placeholder="Add a city or venue..."
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {STORY_LOCATION_SUGGESTIONS.map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setLocation(loc)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                            location === loc
                              ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-300'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* #Hashtag & Link Stickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                      <label
                        htmlFor="story-hashtag-input"
                        className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2"
                      >
                        <Hash className="h-4 w-4 text-purple-500" /> Hashtag Sticker
                      </label>
                      <input
                        id="story-hashtag-input"
                        type="text"
                        maxLength={40}
                        placeholder="e.g. DesignStudio"
                        value={hashtag}
                        onChange={(e) => setHashtag(e.target.value)}
                        className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>

                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-zinc-900 dark:text-white inline-flex items-center gap-2">
                          <Link2 className="h-4 w-4 text-sky-500" /> Link Sticker
                        </span>
                        <button
                          type="button"
                          id="toggle-link-sticker"
                          onClick={() => setLinkEnabled((v) => !v)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            linkEnabled
                              ? 'bg-sky-600 text-white'
                              : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {linkEnabled ? 'On' : 'Add'}
                        </button>
                      </div>
                      {linkEnabled && (
                        <div className="space-y-2">
                          <input
                            id="story-link-url-input"
                            type="url"
                            placeholder="https://example.com"
                            value={linkUrl}
                            onChange={(e) => setLinkUrl(e.target.value)}
                            className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                          <input
                            id="story-link-label-input"
                            type="text"
                            maxLength={32}
                            placeholder="Sticker text (e.g. Learn More)"
                            value={linkLabel}
                            onChange={(e) => setLinkLabel(e.target.value)}
                            className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: AUDIENCE & CAPTION */}
              {activeStudioTab === 'audience' && (
                <div className="space-y-5" id="story-tab-audience-panel">
                  <div className="space-y-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                      Who Can See This Story
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        id="audience-everyone-btn"
                        onClick={() => setAudience('everyone')}
                        className={`p-4 rounded-xl border text-left space-y-1.5 cursor-pointer transition-colors ${
                          audience === 'everyone'
                            ? 'border-purple-600 bg-purple-50/70 dark:bg-purple-950/30'
                            : 'border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                            <Globe className="h-4 w-4 text-purple-600" /> Your Story
                          </span>
                          {audience === 'everyone' && <Check className="h-4 w-4 text-purple-600" />}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Visible to everyone (or your followers if your account is private).
                        </p>
                      </button>

                      <button
                        type="button"
                        id="audience-close-friends-btn"
                        onClick={() => setAudience('close_friends')}
                        className={`p-4 rounded-xl border text-left space-y-1.5 cursor-pointer transition-colors ${
                          audience === 'close_friends'
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                            : 'border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-zinc-950 dark:text-white inline-flex items-center gap-2">
                            <Star className="h-4 w-4 fill-emerald-500 text-emerald-500" /> Close Friends
                          </span>
                          {audience === 'close_friends' && (
                            <Check className="h-4 w-4 text-emerald-600" />
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Green ring story shared strictly with your connected friends & followers.
                        </p>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="add-story-caption"
                      className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block"
                    >
                      Story Caption <span className="font-normal text-zinc-400">(supports @mentions & #hashtags)</span>
                    </label>
                    <textarea
                      id="add-story-caption"
                      rows={3}
                      maxLength={240}
                      placeholder="Say something about this moment... Mention @friends or #topics"
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>
              )}

              {/* Bottom Studio Action Row */}
              <div className="pt-4 border-t border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    stopStoryTrackPreview();
                    onBack();
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  id="publish-story-btn"
                  onClick={handlePublish}
                  disabled={!mediaUrl || isSubmitting}
                  className="min-h-[44px] px-6 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Send className="h-4 w-4" />
                  <span>{isSubmitting ? 'Sharing Story...' : 'Share to Story'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
