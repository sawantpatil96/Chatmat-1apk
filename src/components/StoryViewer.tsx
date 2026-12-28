import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Heart,
  Send,
  Eye,
  Search,
  Volume2,
  VolumeX,
  Music,
  MapPin,
  Link2,
  Star,
  MessageCircleQuestion
} from 'lucide-react';
import { Story, StoryViewerUser, UserProfile } from '../types';
import { AnimatePresence, motion } from 'motion/react';
import {
  getStoryFilterCss,
  getStoryGradientClass,
  getTextOverlayClasses,
  isStoryGradientMedia,
  isStoryVideoMedia,
  startStoryTrackPreview,
  stopStoryTrackPreview
} from '../utils/storyComponents';

export interface UserStoryGroup {
  username: string;
  userAvatar: string;
  stories: Story[];
  hasUnviewed: boolean;
  hasCloseFriends?: boolean;
  hasMusic?: boolean;
}

export type StoryInteractionPayload =
  | { type: 'poll'; optionIndex: 0 | 1 }
  | { type: 'slider'; value: number }
  | { type: 'question'; text: string };

interface StoryViewerProps {
  storyGroups: UserStoryGroup[];
  currentUser: UserProfile | null;
  initialUsername: string;
  onClose: () => void;
  onStoryViewed: (storyId: string) => void;
  onFetchStoryViewers?: (storyId: string) => Promise<{ viewers: StoryViewerUser[]; error?: string }>;
  onInteractStory?: (storyId: string, payload: StoryInteractionPayload) => Promise<Story | null>;
  onOpenProfile?: (username: string) => void;
}

function isSafeClientHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function StoryViewer({
  storyGroups,
  currentUser,
  initialUsername,
  onClose,
  onStoryViewed,
  onFetchStoryViewers,
  onInteractStory,
  onOpenProfile
}: StoryViewerProps) {
  const initialGroupIdx = Math.max(
    0,
    storyGroups.findIndex((g) => g.username === initialUsername)
  );
  const initialGroup = storyGroups[initialGroupIdx];
  const firstUnviewedIdx = initialGroup
    ? initialGroup.stories.findIndex((s) => !s.viewed)
    : -1;

  const [groupIndex, setGroupIndex] = useState(initialGroupIdx);
  const [slideIndex, setSlideIndex] = useState(firstUnviewedIdx >= 0 ? firstUnviewedIdx : 0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyToast, setReplyToast] = useState('');
  const [questionReplyText, setQuestionReplyText] = useState('');
  const [questionSubmitted, setQuestionSubmitted] = useState(false);
  const [sliderDraft, setSliderDraft] = useState<number>(50);
  const [reactions, setReactions] = useState<{ id: string; emoji: string; x: number; y: number }[]>([]);

  // Instagram-style Story Viewers & Insights Drawer State (author-only)
  const [isViewersOpen, setIsViewersOpen] = useState(false);
  const [viewers, setViewers] = useState<StoryViewerUser[]>([]);
  const [isLoadingViewers, setIsLoadingViewers] = useState(false);
  const [viewersError, setViewersError] = useState('');
  const [viewerSearch, setViewerSearch] = useState('');

  const touchStartYRef = useRef<number | null>(null);
  const progressInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const STORY_DURATION = 5500;

  const activeGroup = storyGroups[groupIndex];
  const activeStory = activeGroup?.stories[slideIndex];
  const isOwnStory = Boolean(
    currentUser &&
      activeStory &&
      activeStory.username.toLowerCase() === currentUser.username.toLowerCase()
  );

  useEffect(() => {
    if (activeStory && !activeStory.viewed) {
      onStoryViewed(activeStory.id);
    }
    setProgress(0);
    setIsViewersOpen(false);
    setViewerSearch('');
    setViewersError('');
    setQuestionReplyText('');
    setQuestionSubmitted(false);
    setIsInteracting(false);
    if (activeStory?.emojiSlider) {
      setSliderDraft(
        typeof activeStory.emojiSlider.userValue === 'number'
          ? activeStory.emojiSlider.userValue
          : activeStory.emojiSlider.avgValue ?? 50
      );
    }
  }, [groupIndex, slideIndex, activeStory?.id, activeStory?.viewed]);

  // Web Audio music playback synced to active story
  useEffect(() => {
    if (!activeStory?.music || isMuted || isPaused || isViewersOpen || isInteracting) {
      stopStoryTrackPreview();
      return;
    }
    startStoryTrackPreview(activeStory.music);
    return () => {
      stopStoryTrackPreview();
    };
  }, [activeStory?.id, activeStory?.music?.id, isMuted, isPaused, isViewersOpen, isInteracting]);

  useEffect(() => {
    return () => {
      stopStoryTrackPreview();
    };
  }, []);

  useEffect(() => {
    if (!activeStory || !isOwnStory || !onFetchStoryViewers) return;
    let cancelled = false;
    void onFetchStoryViewers(activeStory.id).then((res) => {
      if (!cancelled && !res.error) {
        setViewers(res.viewers);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeStory?.id, isOwnStory]);

  useEffect(() => {
    if (isPaused || isViewersOpen || isInteracting) {
      if (progressInterval.current) clearInterval(progressInterval.current);
      return;
    }

    const intervalStep = 50;
    const increment = (intervalStep / STORY_DURATION) * 100;

    progressInterval.current = setInterval(() => {
      setProgress((prev) => Math.min(prev + increment, 100));
    }, intervalStep);

    return () => {
      if (progressInterval.current) clearInterval(progressInterval.current);
    };
  }, [groupIndex, slideIndex, isPaused, isViewersOpen, isInteracting]);

  const showToast = (msg: string) => {
    setReplyToast(msg);
    setTimeout(() => {
      setReplyToast('');
    }, 2200);
  };

  const loadViewers = async (storyId: string) => {
    if (!onFetchStoryViewers) return;
    setIsLoadingViewers(true);
    setViewersError('');
    try {
      const result = await onFetchStoryViewers(storyId);
      if (result.error) {
        setViewersError(result.error);
        setViewers([]);
      } else {
        setViewers(result.viewers);
      }
    } finally {
      setIsLoadingViewers(false);
    }
  };

  const handleOpenViewers = () => {
    if (!activeStory || !isOwnStory) return;
    setIsViewersOpen(true);
    setViewerSearch('');
    void loadViewers(activeStory.id);
  };

  const handleNextStory = () => {
    if (!activeGroup) {
      onClose();
      return;
    }
    if (slideIndex < activeGroup.stories.length - 1) {
      setSlideIndex((prev) => prev + 1);
    } else if (groupIndex < storyGroups.length - 1) {
      const nextGroup = storyGroups[groupIndex + 1];
      const nextUnviewed = nextGroup.stories.findIndex((s) => !s.viewed);
      setGroupIndex((prev) => prev + 1);
      setSlideIndex(nextUnviewed >= 0 ? nextUnviewed : 0);
    } else {
      onClose();
    }
  };

  const handlePrevStory = () => {
    if (slideIndex > 0) {
      setSlideIndex((prev) => prev - 1);
    } else if (groupIndex > 0) {
      const prevGroup = storyGroups[groupIndex - 1];
      setGroupIndex((prev) => prev - 1);
      setSlideIndex(Math.max(0, prevGroup.stories.length - 1));
    } else {
      setProgress(0);
    }
  };

  useEffect(() => {
    if (progress >= 100) {
      handleNextStory();
    }
  }, [progress]);

  const addReaction = (emoji: string) => {
    const id = Math.random().toString(36).slice(2, 11);
    const x = Math.random() * 160 - 80;
    const y = Math.random() * -100 - 150;
    setReactions((prev) => [...prev, { id, emoji, x, y }]);

    setTimeout(() => {
      setReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2000);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !activeStory) return;

    showToast(`Reply sent to ${activeStory.username}`);
    setCommentText('');
  };

  const handleVotePoll = async (optionIndex: 0 | 1) => {
    if (!activeStory || !onInteractStory) return;
    if (!currentUser) {
      showToast('Sign in to vote on polls');
      return;
    }
    await onInteractStory(activeStory.id, { type: 'poll', optionIndex });
  };

  const handleSubmitSlider = async (value: number) => {
    if (!activeStory || !onInteractStory) return;
    if (!currentUser) {
      showToast('Sign in to rate on story sliders');
      return;
    }
    await onInteractStory(activeStory.id, { type: 'slider', value });
    showToast(`Sent ${activeStory.emojiSlider?.emoji || '🔥'} rating`);
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStory || !onInteractStory || !questionReplyText.trim()) return;
    if (!currentUser) {
      showToast('Sign in to reply to questions');
      return;
    }
    const res = await onInteractStory(activeStory.id, {
      type: 'question',
      text: questionReplyText.trim()
    });
    if (res) {
      setQuestionReplyText('');
      setQuestionSubmitted(true);
      setIsInteracting(false);
      showToast('Response sent!');
    }
  };

  const renderCaptionWithMentions = (text: string) => {
    const tokens = text.split(/(\s+)/);
    return tokens.map((part, idx) => {
      const mentionMatch = part.match(/^(@([a-z0-9._]{2,32}))(.*)$/i);
      if (mentionMatch) {
        const [, handle, uname, trailing] = mentionMatch;
        return (
          <React.Fragment key={idx}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
                onOpenProfile?.(uname);
              }}
              className="font-bold text-purple-300 hover:underline cursor-pointer"
            >
              {handle}
            </button>
            {trailing}
          </React.Fragment>
        );
      }
      if (/^#[a-z0-9_]{1,40}/i.test(part)) {
        return (
          <span key={idx} className="font-semibold text-sky-300">
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const emojis = ['❤️', '🙌', '🔥', '😂', '😮', '😢', '👏', '😍'];

  if (!activeGroup || !activeStory) return null;

  const displayAvatar = isOwnStory && currentUser ? currentUser.avatar : activeStory.userAvatar;
  const isAtVeryStart = groupIndex === 0 && slideIndex === 0;
  const isAtVeryEnd =
    groupIndex === storyGroups.length - 1 && slideIndex === activeGroup.stories.length - 1;

  const previewViewers = activeStory.viewerPreviews || [];
  const totalViewersCount = isViewersOpen
    ? viewers.length
    : activeStory.viewersCount ?? previewViewers.length;

  const filteredViewers = viewerSearch.trim()
    ? viewers.filter((v) => v.username.toLowerCase().includes(viewerSearch.trim().toLowerCase()))
    : viewers;

  const isGradient = isStoryGradientMedia(activeStory.mediaUrl, activeStory.mediaType);
  const isVideo = isStoryVideoMedia(activeStory.mediaUrl, activeStory.mediaType);
  const filterCss = !isGradient ? getStoryFilterCss(activeStory.filter) : 'none';
  const hasSafeLink = activeStory.link && isSafeClientHttpUrl(activeStory.link.url);

  const pollTotalVotes = activeStory.poll
    ? activeStory.poll.votes[0] + activeStory.poll.votes[1]
    : 0;
  const pollPctA =
    pollTotalVotes > 0 && activeStory.poll
      ? Math.round((activeStory.poll.votes[0] / pollTotalVotes) * 100)
      : 50;
  const pollPctB = pollTotalVotes > 0 ? 100 - pollPctA : 50;

  return (
    <div
      id="story-viewer-modal"
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-0 md:p-4 select-none"
    >
      {/* Floating Reactions Render */}
      <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden" id="story-floating-reactions">
        <AnimatePresence>
          {reactions.map((r) => (
            <motion.span
              key={r.id}
              className="absolute text-4xl"
              style={{ bottom: '15%', left: '50%' }}
              initial={{ opacity: 1, scale: 0.5, x: 0, y: 0 }}
              animate={{
                opacity: 0,
                scale: 1.8,
                x: r.x,
                y: r.y,
                rotate: r.x / 4
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.5, ease: 'easeOut' }}
            >
              {r.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      {/* Desktop navigation arrows */}
      <button
        id="story-prev-arrow"
        onClick={handlePrevStory}
        disabled={isAtVeryStart}
        className="hidden md:flex absolute left-4 xl:left-24 h-12 w-12 items-center justify-center rounded-full bg-zinc-800/60 hover:bg-zinc-700/80 text-white disabled:opacity-40 transition-colors cursor-pointer"
      >
        <ChevronLeft className="h-6 w-6" />
      </button>

      {/* Main Story Container */}
      <div
        id="story-content-container"
        className="relative w-full max-w-md h-full md:h-[85vh] md:max-h-[820px] bg-zinc-900 rounded-none md:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Top Progress Bars (scoped to active user's stories) */}
        <div className="absolute top-3 left-0 right-0 px-3 flex gap-1 z-30" id="story-progress-indicator-container">
          {activeGroup.stories.map((story, idx) => (
            <div
              key={story.id}
              className="flex-1 h-1 bg-zinc-700 rounded-full overflow-hidden"
              id={`story-bar-wrapper-${story.id}`}
            >
              <div
                className="h-full bg-white transition-all duration-75"
                style={{
                  width: idx < slideIndex ? '100%' : idx === slideIndex ? `${progress}%` : '0%',
                  transition:
                    idx === slideIndex && (isPaused || isViewersOpen || isInteracting)
                      ? 'none'
                      : undefined
                }}
                id={`story-bar-inner-${story.id}`}
              />
            </div>
          ))}
        </div>

        {/* Story Header (Author Profile + Close Friends + Music Mute/Unmute + Pause + Close) */}
        <div
          className="absolute top-6 left-0 right-0 px-4 flex flex-col gap-2 z-30 bg-gradient-to-b from-black/75 via-black/40 to-transparent pt-2 pb-6"
          id="story-header"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile?.(activeStory.username);
              }}
              className="flex items-center gap-3 min-w-0 cursor-pointer group text-left"
            >
              <div
                className={`h-9 w-9 rounded-full overflow-hidden border-2 p-0.5 bg-zinc-800 flex items-center justify-center shrink-0 ${
                  activeStory.audience === 'close_friends' ? 'border-emerald-400' : 'border-purple-600'
                }`}
                id="story-header-avatar"
              >
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={activeStory.username}
                    className="h-full w-full object-cover rounded-full"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs font-bold text-white">
                    {activeStory.username.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-white text-sm font-semibold block truncate group-hover:underline"
                    id="story-header-username"
                  >
                    {activeStory.username}
                  </span>
                  {activeStory.audience === 'close_friends' && (
                    <span
                      id="story-close-friends-badge"
                      className="px-1.5 py-0.5 rounded bg-emerald-500 text-[9px] font-bold text-white inline-flex items-center gap-0.5 shrink-0"
                    >
                      <Star className="h-2.5 w-2.5 fill-white" /> Close Friends
                    </span>
                  )}
                </div>
                <span className="text-zinc-300 text-[10px] block" id="story-header-time">
                  {activeStory.timestamp}
                </span>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {(activeStory.music || isVideo) && (
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Unmute story audio' : 'Mute story audio'}
                  id="story-toggle-mute"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 text-white cursor-pointer"
                >
                  {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </button>
              )}

              <button
                onClick={() => setIsPaused(!isPaused)}
                aria-label={isPaused ? 'Play story' : 'Pause story'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 text-white cursor-pointer"
                id="story-toggle-pause"
              >
                {isPaused || isViewersOpen || isInteracting ? (
                  <Play className="h-5 w-5 fill-white" />
                ) : (
                  <Pause className="h-5 w-5 fill-white" />
                )}
              </button>

              <button
                onClick={onClose}
                aria-label="Close story viewer"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 text-white cursor-pointer"
                id="story-close-btn"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Music Track Banner */}
          {activeStory.music && (
            <div
              id="story-viewer-music-banner"
              className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 text-white max-w-full"
            >
              <span
                className="h-5 w-5 rounded-md flex items-center justify-center shrink-0"
                style={{ backgroundColor: activeStory.music.accentColor }}
              >
                <Music className="h-3 w-3 text-white" />
              </span>
              <span className="text-[11px] font-semibold truncate">
                {activeStory.music.title} · {activeStory.music.artist}
              </span>
              {!isMuted && !isPaused && !isViewersOpen && (
                <span className="flex items-end gap-0.5 h-3 ml-1" aria-hidden="true">
                  <span className="w-0.5 h-2 bg-white animate-pulse rounded-full" />
                  <span className="w-0.5 h-3 bg-white animate-pulse rounded-full" />
                  <span className="w-0.5 h-1.5 bg-white animate-pulse rounded-full" />
                </span>
              )}
            </div>
          )}
        </div>

        {/* Story Media Canvas */}
        <div
          id="story-tap-canvas"
          className="relative flex-1 bg-zinc-950 flex items-center justify-center overflow-hidden cursor-pointer"
          onMouseDown={() => setIsPaused(true)}
          onMouseUp={() => setIsPaused(false)}
          onTouchStart={(e) => {
            setIsPaused(true);
            touchStartYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            setIsPaused(false);
            if (isOwnStory && touchStartYRef.current !== null) {
              const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
              if (touchStartYRef.current - endY > 45) {
                handleOpenViewers();
              }
            }
            touchStartYRef.current = null;
          }}
        >
          <div
            onClick={(e) => {
              e.stopPropagation();
              handlePrevStory();
            }}
            className="absolute left-0 top-0 bottom-0 w-1/4 z-20"
            id="story-target-left"
          />
          <div
            onClick={(e) => {
              e.stopPropagation();
              handleNextStory();
            }}
            className="absolute right-0 top-0 bottom-0 w-1/4 z-20"
            id="story-target-right"
          />

          {isGradient ? (
            <div className={`w-full h-full ${getStoryGradientClass(activeStory.mediaUrl)}`} id="story-main-gradient" />
          ) : isVideo ? (
            <video
              src={activeStory.mediaUrl}
              autoPlay
              loop
              muted={Boolean(activeStory.music) || isMuted}
              playsInline
              className="w-full h-full object-cover"
              style={{ filter: filterCss }}
              id="story-main-video"
            />
          ) : (
            <img
              src={activeStory.mediaUrl}
              alt="Story content"
              className="w-full h-full object-cover"
              style={{ filter: filterCss }}
              id="story-main-image"
              referrerPolicy="no-referrer"
            />
          )}

          {/* Story Components Overlay Layer */}
          <div
            className="absolute inset-0 z-25 pointer-events-none flex flex-col justify-center px-5 pt-28 pb-16 gap-3"
            id="story-components-layer"
          >
            {/* Top Text Overlay */}
            {activeStory.textOverlay && activeStory.textOverlay.position === 'top' && (
              <div className="mb-auto">
                <p
                  className={`text-lg leading-snug break-words ${getTextOverlayClasses(activeStory.textOverlay)}`}
                  style={{
                    color:
                      activeStory.textOverlay.style === 'typewriter' ||
                      activeStory.textOverlay.style === 'strong'
                        ? undefined
                        : activeStory.textOverlay.color
                  }}
                >
                  {activeStory.textOverlay.text}
                </p>
              </div>
            )}

            {/* Middle Text Overlay */}
            {activeStory.textOverlay && activeStory.textOverlay.position === 'middle' && (
              <p
                className={`text-xl leading-snug break-words ${getTextOverlayClasses(activeStory.textOverlay)}`}
                style={{
                  color:
                    activeStory.textOverlay.style === 'typewriter' ||
                    activeStory.textOverlay.style === 'strong'
                      ? undefined
                      : activeStory.textOverlay.color
                }}
              >
                {activeStory.textOverlay.text}
              </p>
            )}

            {/* @Mention, Location, #Hashtag, Link Chips */}
            {(activeStory.mentions?.length ||
              activeStory.location ||
              activeStory.hashtag ||
              hasSafeLink) && (
              <div
                className="flex flex-wrap items-center justify-center gap-2 pointer-events-auto"
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
              >
                {activeStory.mentions?.map((uname) => (
                  <button
                    key={uname}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose();
                      onOpenProfile?.(uname);
                    }}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-white/95 hover:bg-white text-zinc-950 text-xs font-bold shadow-lg inline-flex items-center gap-0.5 cursor-pointer transition-transform hover:scale-105"
                  >
                    <span className="text-purple-600">@</span>
                    <span>{uname}</span>
                  </button>
                ))}

                {activeStory.location && (
                  <span className="px-3 py-1.5 rounded-lg bg-black/70 backdrop-blur-sm border border-white/20 text-white text-xs font-semibold shadow inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-rose-400" />
                    <span>{activeStory.location}</span>
                  </span>
                )}

                {activeStory.hashtag && (
                  <span className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-500 text-white text-xs font-bold shadow">
                    #{activeStory.hashtag.replace(/^#+/, '').toUpperCase()}
                  </span>
                )}

                {hasSafeLink && activeStory.link && (
                  <a
                    href={activeStory.link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white/95 hover:bg-white text-sky-600 text-xs font-bold shadow-lg inline-flex items-center gap-1.5"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>{activeStory.link.label || 'Learn More'}</span>
                  </a>
                )}
              </div>
            )}

            {/* Interactive Poll Sticker */}
            {activeStory.poll && (
              <div
                id="story-viewer-poll"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="pointer-events-auto bg-white/95 text-zinc-950 rounded-2xl p-3.5 shadow-2xl border border-zinc-200/80 space-y-2.5 max-w-[300px] w-full mx-auto"
              >
                <p className="text-xs font-bold text-center text-zinc-900">
                  {activeStory.poll.question}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {([0, 1] as const).map((idx) => {
                    const voted =
                      activeStory.poll?.userVote !== null &&
                      activeStory.poll?.userVote !== undefined;
                    const isMine = activeStory.poll?.userVote === idx;
                    const pct = idx === 0 ? pollPctA : pollPctB;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleVotePoll(idx)}
                        className={`relative overflow-hidden min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          isMine
                            ? 'border-purple-600 ring-2 ring-purple-500/30'
                            : 'border-zinc-200 hover:border-purple-400'
                        }`}
                      >
                        {voted && (
                          <span
                            className={`absolute inset-y-0 left-0 transition-all ${
                              idx === 0 ? 'bg-purple-500/20' : 'bg-pink-500/20'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <span className="relative z-10 flex items-center justify-between gap-1">
                          <span className="truncate">{activeStory.poll?.options[idx]}</span>
                          {voted && <span className="tabular-nums text-[11px]">{pct}%</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {pollTotalVotes > 0 && (
                  <p className="text-[10px] text-zinc-500 text-center tabular-nums">
                    {pollTotalVotes} {pollTotalVotes === 1 ? 'vote' : 'votes'}
                  </p>
                )}
              </div>
            )}

            {/* Interactive Emoji Slider Sticker */}
            {activeStory.emojiSlider && (
              <div
                id="story-viewer-slider"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="pointer-events-auto bg-white/95 text-zinc-950 rounded-2xl p-3.5 shadow-2xl border border-zinc-200/80 space-y-2 max-w-[300px] w-full mx-auto"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-zinc-900 truncate">
                    {activeStory.emojiSlider.prompt}
                  </p>
                  <span className="text-sm">{activeStory.emojiSlider.emoji}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderDraft}
                    onFocus={() => setIsInteracting(true)}
                    onBlur={() => setIsInteracting(false)}
                    onChange={(e) => setSliderDraft(Number(e.target.value))}
                    onMouseUp={(e) => void handleSubmitSlider(Number((e.target as HTMLInputElement).value))}
                    onTouchEnd={(e) => void handleSubmitSlider(Number((e.target as HTMLInputElement).value))}
                    className="flex-1 accent-purple-600 cursor-pointer"
                    aria-label={activeStory.emojiSlider.prompt}
                  />
                  <span className="text-xs font-bold tabular-nums text-purple-600 w-9 text-right">
                    {sliderDraft}%
                  </span>
                </div>
                <p className="text-[10px] text-zinc-500 text-center tabular-nums">
                  {activeStory.emojiSlider.voteCount > 0
                    ? `Average: ${activeStory.emojiSlider.avgValue}% · ${activeStory.emojiSlider.voteCount} ${
                        activeStory.emojiSlider.voteCount === 1 ? 'rating' : 'ratings'
                      }`
                    : 'Slide to rate'}
                </p>
              </div>
            )}

            {/* Interactive Question Box Sticker */}
            {activeStory.questionBox && (
              <div
                id="story-viewer-question"
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                className="pointer-events-auto bg-white/95 text-zinc-950 rounded-2xl p-3.5 shadow-2xl border border-zinc-200/80 space-y-2 max-w-[300px] w-full mx-auto"
              >
                <p className="text-xs font-bold text-center text-zinc-900">
                  {activeStory.questionBox.prompt}
                </p>
                {isOwnStory ? (
                  <button
                    type="button"
                    onClick={handleOpenViewers}
                    className="w-full py-2 px-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircleQuestion className="h-3.5 w-3.5" />
                    <span>
                      {activeStory.questionBox.responses?.length || 0}{' '}
                      {(activeStory.questionBox.responses?.length || 0) === 1 ? 'Reply' : 'Replies'} · Tap to view
                    </span>
                  </button>
                ) : questionSubmitted ? (
                  <p className="text-xs font-semibold text-emerald-600 text-center py-1.5">
                    Response sent to @{activeStory.username}
                  </p>
                ) : (
                  <form onSubmit={handleSubmitQuestion} className="flex gap-1.5">
                    <input
                      type="text"
                      maxLength={160}
                      placeholder="Type something..."
                      value={questionReplyText}
                      onFocus={() => setIsInteracting(true)}
                      onBlur={() => setIsInteracting(false)}
                      onChange={(e) => setQuestionReplyText(e.target.value)}
                      className="flex-1 min-w-0 rounded-xl bg-zinc-100 border border-zinc-200 px-3 py-2 text-xs text-zinc-950 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <button
                      type="submit"
                      disabled={!questionReplyText.trim()}
                      className="min-h-[36px] px-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Send
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Bottom Text Overlay */}
            {activeStory.textOverlay && activeStory.textOverlay.position === 'bottom' && (
              <div className="mt-auto">
                <p
                  className={`text-lg leading-snug break-words ${getTextOverlayClasses(activeStory.textOverlay)}`}
                  style={{
                    color:
                      activeStory.textOverlay.style === 'typewriter' ||
                      activeStory.textOverlay.style === 'strong'
                        ? undefined
                        : activeStory.textOverlay.color
                  }}
                >
                  {activeStory.textOverlay.text}
                </p>
              </div>
            )}
          </div>

          {activeStory.caption && (
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="absolute bottom-0 left-0 right-0 px-4 py-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent z-25"
            >
              <p className="text-sm text-white text-center font-medium drop-shadow">
                {renderCaptionWithMentions(activeStory.caption)}
              </p>
            </div>
          )}
        </div>

        {/* Bottom Area: Own Story shows Instagram Viewers bar; other stories show Reactions + Reply */}
        {isOwnStory ? (
          <div
            id="story-own-footer"
            className="bg-black px-4 py-3 pb-5 border-t border-zinc-900 flex items-center justify-between z-30"
          >
            <button
              type="button"
              id="story-viewers-trigger"
              onClick={handleOpenViewers}
              className="min-h-[44px] flex items-center gap-3 text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 rounded-xl px-1.5"
            >
              {previewViewers.length > 0 ? (
                <div className="flex items-center -space-x-2 shrink-0" aria-hidden="true">
                  {previewViewers.slice(0, 3).map((viewer) => (
                    <div
                      key={viewer.username}
                      className="h-7 w-7 rounded-full border-2 border-black overflow-hidden bg-zinc-800 flex items-center justify-center"
                    >
                      {viewer.userAvatar ? (
                        <img
                          src={viewer.userAvatar}
                          alt={viewer.username}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-white">
                          {viewer.username.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-8 w-8 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-200 shrink-0">
                  <Eye className="h-4 w-4" />
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <span className="tabular-nums">
                    {totalViewersCount === 0
                      ? 'No viewers yet'
                      : totalViewersCount === 1
                        ? 'Seen by 1'
                        : `Seen by ${totalViewersCount}`}
                  </span>
                  <ChevronUp className="h-4 w-4 text-zinc-400 group-hover:text-white transition-colors" />
                </div>
                {previewViewers.length > 0 && (
                  <p className="text-[11px] text-zinc-400 truncate max-w-[240px]">
                    {previewViewers.map((v) => v.username).join(', ')}
                    {totalViewersCount > previewViewers.length
                      ? ` +${totalViewersCount - previewViewers.length} more`
                      : ''}
                  </p>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={handleOpenViewers}
              aria-label="Open story viewers list"
              className="min-h-[44px] px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <Eye className="h-4 w-4" />
              <span className="tabular-nums">{totalViewersCount}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Quick Reactions Palette */}
            <div className="bg-black/80 px-4 py-2 border-t border-zinc-900 flex justify-between gap-1 z-30" id="story-reactions-tray">
              {emojis.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => addReaction(emoji)}
                  className="text-2xl hover:scale-125 transition-transform duration-200 cursor-pointer p-1"
                  id={`story-emoji-${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            {replyToast && (
              <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-black/85 border border-white/15 text-white text-xs font-semibold">
                {replyToast}
              </div>
            )}

            {/* Story Footer - Reply Form */}
            <div className="bg-black p-4 pb-6 border-t border-zinc-900 flex items-center gap-3 z-30" id="story-footer">
              <form onSubmit={handleSendMessage} className="flex-1 flex gap-2" id="story-reply-form">
                <input
                  type="text"
                  placeholder={`Reply to ${activeStory.username}...`}
                  value={commentText}
                  onFocus={() => setIsInteracting(true)}
                  onBlur={() => setIsInteracting(false)}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 bg-zinc-900 border border-zinc-800 text-white rounded-full px-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                  id="story-reply-input"
                />
                {commentText.trim() && (
                  <button
                    type="submit"
                    className="bg-purple-600 hover:bg-purple-500 text-white rounded-full p-2 flex items-center justify-center transition-colors cursor-pointer"
                    id="story-reply-submit"
                  >
                    <Send className="h-3 w-3" />
                  </button>
                )}
              </form>

              <button
                onClick={() => addReaction('❤️')}
                className="text-zinc-400 hover:text-red-500 hover:scale-110 transition-all cursor-pointer"
                id="story-like-btn"
              >
                <Heart className="h-6 w-6" />
              </button>
            </div>
          </>
        )}

        {/* Instagram-style Story Viewers & Insights Bottom Sheet */}
        <AnimatePresence>
          {isOwnStory && isViewersOpen && (
            <motion.div
              id="story-viewers-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsViewersOpen(false)}
              className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex flex-col justify-end"
            >
              <motion.div
                id="story-viewers-sheet"
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="bg-zinc-950 border-t border-zinc-800 rounded-t-3xl flex flex-col max-h-[75%] w-full overflow-hidden shadow-2xl"
              >
                {/* Drag Handle */}
                <div className="pt-2.5 pb-1 flex justify-center">
                  <div className="w-10 h-1 rounded-full bg-zinc-700" />
                </div>

                {/* Sheet Header */}
                <div className="px-4 py-2 border-b border-zinc-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white">
                    <Eye className="h-4 w-4 text-zinc-200" />
                    <span className="text-sm font-bold tabular-nums">{totalViewersCount}</span>
                    <span className="text-sm font-semibold text-zinc-200">
                      {totalViewersCount === 1 ? 'Viewer' : 'Viewers'}
                    </span>
                  </div>
                  <button
                    type="button"
                    id="story-viewers-close-btn"
                    onClick={() => setIsViewersOpen(false)}
                    aria-label="Close viewers sheet"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Question Replies Insights (Author-only) */}
                {activeStory.questionBox && activeStory.questionBox.responses && activeStory.questionBox.responses.length > 0 && (
                  <div className="px-4 py-3 border-b border-zinc-800/80 space-y-2 bg-zinc-900/50">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400 block">
                      Question Replies ({activeStory.questionBox.responses.length})
                    </span>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {activeStory.questionBox.responses.map((resp) => (
                        <div
                          key={resp.id}
                          className="rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center justify-between text-zinc-400 mb-0.5">
                            <span className="font-bold text-white">@{resp.username}</span>
                            <span>{resp.timestamp}</span>
                          </div>
                          <p className="text-zinc-200">{resp.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Search Input when viewers exist */}
                {viewers.length > 0 && (
                  <div className="px-4 pt-3 pb-2">
                    <div className="relative">
                      <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="story-viewers-search-input"
                        type="text"
                        value={viewerSearch}
                        onChange={(e) => setViewerSearch(e.target.value)}
                        placeholder="Search viewers..."
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>
                )}

                {/* Viewers List Body */}
                <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5" id="story-viewers-list">
                  {isLoadingViewers ? (
                    <div className="py-10 flex flex-col items-center justify-center gap-2 text-zinc-400">
                      <div className="h-5 w-5 border-2 border-zinc-700 border-t-white rounded-full animate-spin" />
                      <span className="text-xs">Loading viewers...</span>
                    </div>
                  ) : viewersError ? (
                    <div className="py-8 px-4 text-center space-y-3">
                      <p className="text-xs text-red-400">{viewersError}</p>
                      <button
                        type="button"
                        onClick={() => loadViewers(activeStory.id)}
                        className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white cursor-pointer"
                      >
                        Try Again
                      </button>
                    </div>
                  ) : viewers.length === 0 ? (
                    <div className="py-12 px-6 text-center space-y-2">
                      <div className="h-12 w-12 mx-auto rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
                        <Eye className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-white">No viewers yet</p>
                      <p className="text-xs text-zinc-400">
                        People who view this story will appear here.
                      </p>
                    </div>
                  ) : filteredViewers.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-400">
                      No viewers match &ldquo;{viewerSearch}&rdquo;
                    </div>
                  ) : (
                    filteredViewers.map((viewer) => (
                      <button
                        key={viewer.username}
                        type="button"
                        onClick={() => {
                          setIsViewersOpen(false);
                          onClose();
                          onOpenProfile?.(viewer.username);
                        }}
                        className="w-full min-h-[56px] px-3 py-2 rounded-xl hover:bg-zinc-900/80 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-full overflow-hidden border border-zinc-800 bg-zinc-900 flex items-center justify-center shrink-0">
                            {viewer.userAvatar ? (
                              <img
                                src={viewer.userAvatar}
                                alt={viewer.username}
                                className="h-full w-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="text-xs font-bold text-white">
                                {viewer.username.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <span className="text-sm font-semibold text-white block truncate group-hover:underline">
                              {viewer.username}
                            </span>
                            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                              <span>{viewer.viewedAt}</span>
                              {viewer.isFollowing && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Following</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="h-4 w-4 text-zinc-600 group-hover:text-zinc-300 shrink-0 transition-colors" />
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Desktop navigation arrow right */}
      <button
        id="story-next-arrow"
        onClick={handleNextStory}
        disabled={isAtVeryEnd}
        className="hidden md:flex absolute right-4 xl:right-24 h-12 w-12 items-center justify-center rounded-full bg-zinc-800/60 hover:bg-zinc-700/80 text-white disabled:opacity-40 transition-colors cursor-pointer"
      >
        <ChevronRight className="h-6 w-6" />
      </button>
    </div>
  );
}
