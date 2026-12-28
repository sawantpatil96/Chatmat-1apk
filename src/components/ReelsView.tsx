import React, { useState, useRef, useEffect } from 'react';
import {
  Heart,
  MessageSquare,
  Send,
  Volume2,
  VolumeX,
  Disc,
  Play,
  Check,
  Film,
  Users,
  Plus,
  Compass,
  LogIn
} from 'lucide-react';
import { Reel, FollowConnection, ShareRecipientUser } from '../types';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import ShareReelSheet, { ShareableReel } from './ShareReelSheet';

interface ReelsViewProps {
  reels: Reel[];
  initialReelId?: string | null;
  onLikeReel: (reelId: string) => void;
  currentUsername?: string;
  isSignedIn?: boolean;
  connections?: FollowConnection[];
  directoryUsers?: ShareRecipientUser[];
  followingUsernames?: Set<string>;
  onToggleFollowCreator?: (reel: Reel) => void;
  onShareReelToFriends?: (
    reelId: string,
    recipients: string[],
    note?: string
  ) => Promise<{ ok: boolean; sentCount?: number; error?: string }>;
  onShareReelToStory?: (reel: ShareableReel) => Promise<{ ok: boolean; error?: string }>;
  onRequireSignIn?: () => void;
  onOpenProfile?: (username: string) => void;
  onCreateReel?: () => void;
  onExplore?: () => void;
  onSignIn?: () => void;
}

function isVideoMediaUrl(url: string): boolean {
  const clean = (url || '').trim();
  return /^data:video\//i.test(clean) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(clean);
}

const reelSlideVariants = {
  enter: (direction: number) => ({
    y: direction >= 0 ? '100%' : '-100%',
    opacity: 0.85
  }),
  center: {
    y: 0,
    opacity: 1
  },
  exit: (direction: number) => ({
    y: direction >= 0 ? '-100%' : '100%',
    opacity: 0.85
  })
};

export default function ReelsView({
  reels,
  initialReelId,
  onLikeReel,
  currentUsername,
  isSignedIn = true,
  connections = [],
  directoryUsers = [],
  followingUsernames,
  onToggleFollowCreator,
  onShareReelToFriends,
  onShareReelToStory,
  onRequireSignIn,
  onOpenProfile,
  onCreateReel,
  onExplore,
  onSignIn
}: ReelsViewProps) {
  const [activeIdx, setActiveIdx] = useState(() => {
    if (initialReelId) {
      const idx = reels.findIndex((r) => r.id === initialReelId);
      if (idx >= 0) return idx;
    }
    return 0;
  });
  const [slideDirection, setSlideDirection] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showPlayOverlay, setShowPlayOverlay] = useState<'play' | 'pause' | null>(null);
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [shareToast, setShareToast] = useState<string | null>(null);

  const wheelLockRef = useRef(false);
  const isDraggingRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Local comments specific to reels
  const [reelComments, setReelComments] = useState<Record<string, { id: string; username: string; text: string }[]>>({
    "r1": [
      { id: "rc1_1", username: "lucas_lens", text: "Yosemite has my heart! That waterfall is gorgeous." },
      { id: "rc1_2", username: "sophia_style", text: "Stunning view! Love the audio track pairing." }
    ],
    "r2": [
      { id: "rc2_1", username: "clara_travels", text: "Oh that leopard spotting is pure pizza art!" },
      { id: "rc2_2", username: "nature_pixels", text: "48 hours fermentation makes all the difference." }
    ],
    "r3": [
      { id: "rc3_1", username: "clara_travels", text: "Ootd 2 is definitely my favorite, Clara!" }
    ]
  });

  const [followedCreators, setFollowedCreators] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialReelId) {
      const idx = reels.findIndex((r) => r.id === initialReelId);
      if (idx >= 0) {
        setActiveIdx(idx);
        setIsPlaying(true);
      }
    }
  }, [initialReelId, reels]);

  useEffect(() => {
    if (reels.length > 0 && activeIdx >= reels.length) {
      setActiveIdx(reels.length - 1);
    }
  }, [reels.length, activeIdx]);

  const safeIdx = reels.length > 0 ? Math.min(activeIdx, reels.length - 1) : 0;
  const currentReel = reels[safeIdx];

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (isPlaying) {
      videoEl.play().catch(() => {});
    } else {
      videoEl.pause();
    }
  }, [isPlaying, currentReel?.id]);

  const handleNextReel = () => {
    setActiveIdx(prev => {
      if (prev >= reels.length - 1) return prev;
      setSlideDirection(1);
      setIsPlaying(true);
      return prev + 1;
    });
  };

  const handlePrevReel = () => {
    setActiveIdx(prev => {
      if (prev <= 0) return prev;
      setSlideDirection(-1);
      setIsPlaying(true);
      return prev - 1;
    });
  };

  // Keyboard ArrowUp / ArrowDown sliding
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isCommentsOpen || isShareOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleNextReel();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handlePrevReel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCommentsOpen, isShareOpen, reels.length]);

  const handleWheelSlide = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isCommentsOpen || isShareOpen || wheelLockRef.current) return;
    if (Math.abs(e.deltaY) < 24) return;

    wheelLockRef.current = true;
    if (e.deltaY > 0) {
      handleNextReel();
    } else {
      handlePrevReel();
    }

    window.setTimeout(() => {
      wheelLockRef.current = false;
    }, 420);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    window.setTimeout(() => {
      isDraggingRef.current = false;
    }, 50);

    if (isCommentsOpen || isShareOpen) return;

    if (info.offset.y < -55 || info.velocity.y < -300) {
      handleNextReel();
    } else if (info.offset.y > 55 || info.velocity.y > 300) {
      handlePrevReel();
    }
  };

  const togglePlayback = () => {
    if (isDraggingRef.current) return;
    setIsPlaying(prev => {
      const next = !prev;
      if (next) {
        setShowPlayOverlay('play');
        window.setTimeout(() => setShowPlayOverlay(null), 500);
      } else {
        setShowPlayOverlay(null);
      }
      return next;
    });
  };

  const handleFollowToggle = (reel: Reel) => {
    if (onToggleFollowCreator) {
      onToggleFollowCreator(reel);
      return;
    }
    setFollowedCreators(prev => ({
      ...prev,
      [reel.username]: !prev[reel.username]
    }));
  };

  const handleShareReel = () => {
    setIsShareOpen(true);
  };

  const handleAddReelComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !currentReel) return;

    const newComment = {
      id: Math.random().toString(),
      username: currentUsername || "guest",
      text: newCommentText.trim()
    };

    setReelComments(prev => ({
      ...prev,
      [currentReel.id]: [...(prev[currentReel.id] || []), newComment]
    }));
    setNewCommentText('');
  };

  if (!currentReel) {
    return (
      <div
        id="reels-view-tab"
        className="relative w-full max-w-sm mx-auto h-[72vh] md:h-[76vh] bg-zinc-950 rounded-none md:rounded-2xl overflow-hidden flex flex-col items-center justify-center p-6 text-center shadow-2xl border border-zinc-800"
      >
        <div className="h-14 w-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4">
          <Film className="h-7 w-7 text-purple-400" />
        </div>
        <h2 className="text-lg font-bold text-white mb-2">
          {isSignedIn ? 'No Reels available yet' : 'No Public Reels available yet'}
        </h2>
        <p className="text-xs text-zinc-400 max-w-xs leading-relaxed mb-6">
          Public account reels are shared with everyone. Private account reels are shared only with followers and following.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {isSignedIn ? (
            <>
              {onCreateReel && (
                <button
                  type="button"
                  id="reels-empty-create-btn"
                  onClick={onCreateReel}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="h-4 w-4" /> Share a Reel
                </button>
              )}
              {onExplore && (
                <button
                  type="button"
                  id="reels-empty-explore-btn"
                  onClick={onExplore}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Compass className="h-4 w-4" /> Find People
                </button>
              )}
            </>
          ) : (
            onSignIn && (
              <button
                type="button"
                id="reels-empty-signin-btn"
                onClick={onSignIn}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="h-4 w-4" /> Sign In
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  const commentsList = reelComments[currentReel.id] || [];
  const isOwnReel = Boolean(
    currentUsername && currentReel.username.toLowerCase() === currentUsername.toLowerCase()
  );
  const isFollowingCreator = followingUsernames
    ? followingUsernames.has(currentReel.username.toLowerCase())
    : Boolean(followedCreators[currentReel.username]);
  const isVideoReel = isVideoMediaUrl(currentReel.mediaUrl);

  return (
    <div id="reels-view-tab" className="relative w-full max-w-sm mx-auto h-[80vh] md:h-[82vh] bg-black rounded-none md:rounded-2xl overflow-hidden flex flex-col shadow-2xl border border-zinc-800 select-none">

      {/* Header */}
      <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between gap-2" id="reels-header">
        <div>
          <h2 className="text-white font-bold text-lg font-sans tracking-wide">Reels</h2>
          <p className="text-[10px] text-zinc-300/90 inline-flex items-center gap-1">
            <Users className="h-3 w-3 text-purple-300" /> Following &amp; followers
          </p>
        </div>
        {isSignedIn && onCreateReel && (
          <button
            type="button"
            id="reels-header-create-btn"
            onClick={onCreateReel}
            aria-label="Create new reel"
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/70 border border-white/15 text-white text-xs font-bold inline-flex items-center gap-1 backdrop-blur-sm cursor-pointer transition-colors"
          >
            <Plus className="h-4 w-4" /> Reel
          </button>
        )}
      </div>

      {/* Share confirmation toast */}
      <AnimatePresence>
        {shareToast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-16 left-1/2 -translate-x-1/2 z-30 bg-zinc-900/90 border border-zinc-700 text-white text-xs font-bold px-3.5 py-2 rounded-full flex items-center gap-1.5 shadow-lg pointer-events-none"
          >
            <Check className="h-3.5 w-3.5 text-emerald-400" /> {shareToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Slidable Cinemagraph Viewport */}
      <div
        onWheel={handleWheelSlide}
        className="relative flex-1 bg-zinc-950 overflow-hidden touch-none"
        id="reels-media-container"
      >
        <AnimatePresence initial={false} custom={slideDirection} mode="popLayout">
          <motion.div
            key={currentReel.id}
            custom={slideDirection}
            variants={reelSlideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            drag={isCommentsOpen || isShareOpen ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.28}
            dragSnapToOrigin
            onDragStart={() => {
              isDraggingRef.current = true;
            }}
            onDragEnd={handleDragEnd}
            onClick={togglePlayback}
            className="absolute inset-0 flex items-center justify-center cursor-grab active:cursor-grabbing"
          >
            {isVideoReel ? (
              <video
                ref={videoRef}
                src={currentReel.mediaUrl}
                autoPlay
                loop
                playsInline
                muted={muted}
                className="w-full h-full object-cover pointer-events-none"
              />
            ) : (
              <img
                src={currentReel.mediaUrl}
                alt="Reel cinemagraph"
                draggable={false}
                className={`w-full h-full object-cover transition-transform duration-1000 pointer-events-none
                  ${isPlaying ? 'scale-105' : 'scale-100 blur-[2px]'}
                `}
                referrerPolicy="no-referrer"
              />
            )}

            {/* Ambient Gradient overlay to maintain legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

            {/* Center Volume Icon (shown only when reel is stopped by tap) & Resume Flash */}
            <AnimatePresence>
              {!isPlaying && (
                <motion.button
                  key="reels-center-volume"
                  type="button"
                  id="reels-center-volume"
                  aria-label={muted ? 'Unmute reel' : 'Mute reel'}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMuted(prev => !prev);
                  }}
                  initial={{ scale: 0.75, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.75, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="absolute z-20 min-h-[56px] min-w-[56px] flex items-center justify-center rounded-full bg-black/55 hover:bg-black/75 text-white backdrop-blur-md cursor-pointer transition-colors"
                >
                  {muted ? <VolumeX className="h-7 w-7" /> : <Volume2 className="h-7 w-7" />}
                </motion.button>
              )}

              {isPlaying && showPlayOverlay === 'play' && (
                <motion.div
                  key="reels-play-flash"
                  className="absolute bg-black/55 text-white p-4 rounded-full pointer-events-none z-10"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: [0.85, 1.08, 1], opacity: [0, 1, 0] }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  transition={{ duration: 0.45 }}
                >
                  <Play className="h-8 w-8 fill-white" />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom Left: Creator profile & audio details */}
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-6 left-4 right-16 text-white space-y-3 z-10 pointer-events-auto"
              id="reels-meta-overlay"
            >
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenProfile?.(currentReel.username)}
                  className="flex items-center gap-2.5 cursor-pointer group text-left"
                >
                  <div className="h-9 w-9 rounded-full overflow-hidden border border-white/20 shrink-0 bg-zinc-800 flex items-center justify-center">
                    {currentReel.userAvatar ? (
                      <img src={currentReel.userAvatar} alt={currentReel.username} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-xs font-bold text-white">
                        {currentReel.username.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-sm font-bold block group-hover:underline">@{currentReel.username}</span>
                  </div>
                </button>
                {!isOwnReel && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFollowToggle(currentReel);
                    }}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all shrink-0 cursor-pointer
                      ${isFollowingCreator
                        ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                        : 'bg-purple-600 hover:bg-purple-500 text-white'
                      }
                    `}
                    id="reels-follow-btn"
                  >
                    {isFollowingCreator ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>

              <p className="text-xs text-zinc-200 line-clamp-2 pr-2" id="reels-caption">
                {currentReel.caption}
              </p>

              <div className="flex items-center gap-1.5 text-zinc-300 text-[10px] bg-white/10 backdrop-blur rounded-full px-3 py-1.5 w-fit" id="reels-audio-track">
                <Disc className="h-3 w-3 animate-spin shrink-0" style={{ animationDuration: '3s' }} />
                <span className="truncate max-w-[150px] font-medium">{currentReel.musicTrack}</span>
              </div>
            </div>

            {/* Right Panel: Quick Interactive overlays */}
            <div
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-6 right-3 flex flex-col items-center gap-5 text-white z-10 shrink-0"
              id="reels-actions-overlay"
            >
              {/* Like */}
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={() => onLikeReel(currentReel.id)}
                  className="p-1.5 transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer group drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
                  id="reels-like"
                  aria-label="Like reel"
                >
                  <Heart
                    className={`h-6 w-6 transition-transform duration-150 group-active:scale-125
                      ${currentReel.likedByCurrentUser ? 'text-red-500 fill-red-500' : 'text-white'}
                    `}
                  />
                </button>
                <span className="text-[10px] font-bold tracking-wide tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">{currentReel.likes.toLocaleString()}</span>
              </div>

              {/* Comments Trigger */}
              <div className="flex flex-col items-center gap-1">
                <button
                  onClick={() => setIsCommentsOpen(true)}
                  className="p-1.5 transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
                  id="reels-comment-trigger"
                  aria-label="Open reel comments"
                >
                  <MessageSquare className="h-6 w-6 text-white" />
                </button>
                <span className="text-[10px] font-bold tracking-wide tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">{commentsList.length}</span>
              </div>

              {/* Send */}
              <button
                onClick={handleShareReel}
                className="p-1.5 transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]"
                id="reels-send"
                aria-label="Share reel"
              >
                <Send className="h-6 w-6 text-white" />
              </button>

              {/* Album Vinyl Art */}
              <div className="h-8 w-8 rounded-full border-2 border-white/60 overflow-hidden animate-spin shrink-0 bg-zinc-800 flex items-center justify-center" style={{ animationDuration: '6s' }}>
                {currentReel.userAvatar ? (
                  <img src={currentReel.userAvatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="text-[10px] font-bold text-white">
                    {currentReel.username.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Swipe Comments Overlay for Reels */}
      <AnimatePresence>
        {isCommentsOpen && (
          <div 
            className="absolute inset-0 bg-black/60 z-30 flex flex-col justify-end"
            onClick={() => setIsCommentsOpen(false)}
            id="reels-comments-overlay"
          >
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="h-[60%] bg-zinc-950 rounded-t-2xl flex flex-col border-t border-zinc-800 relative"
              onClick={(e) => e.stopPropagation()}
              id="reels-comments-panel"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
                <span className="text-sm font-bold text-white">Reel Comments</span>
                <button 
                  onClick={() => setIsCommentsOpen(false)}
                  className="text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>

              {/* Comments List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
                {commentsList.map((c) => (
                  <div key={c.id} className="flex items-start gap-3">
                    <div className="h-7 w-7 rounded-full bg-zinc-800 shrink-0 flex items-center justify-center text-[10px] font-bold text-white">
                      {c.username.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-zinc-200">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCommentsOpen(false);
                            onOpenProfile?.(c.username);
                          }}
                          className="font-bold mr-1.5 text-white hover:underline cursor-pointer"
                        >
                          @{c.username}
                        </button>
                        {c.text}
                      </p>
                      <span className="text-[9px] text-zinc-500">Just now</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Form Input */}
              <div className="border-t border-zinc-800 p-3 shrink-0 bg-zinc-950">
                <form onSubmit={handleAddReelComment} className="flex gap-2">
                  <input 
                    type="text"
                    placeholder="Add a comment..."
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    className="flex-1 bg-zinc-900 border border-zinc-850 rounded-full px-4 py-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 text-white placeholder-zinc-500"
                    id="reels-comment-input"
                  />
                  <button 
                    type="submit"
                    disabled={!newCommentText.trim()}
                    className="bg-purple-600 hover:bg-purple-500 text-white px-3.5 py-2 rounded-full disabled:opacity-40 text-xs font-bold cursor-pointer"
                  >
                    Post
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Instagram-style Share Reel Sheet */}
      <AnimatePresence>
        {isShareOpen && (
          <ShareReelSheet
            reel={{
              id: currentReel.id,
              username: currentReel.username,
              userAvatar: currentReel.userAvatar,
              mediaUrl: currentReel.mediaUrl,
              caption: currentReel.caption,
              musicTrack: currentReel.musicTrack,
              isPrivateAuthor: currentReel.authorIsPrivate
            }}
            connections={connections}
            directoryUsers={directoryUsers}
            currentUsername={currentUsername}
            isSignedIn={isSignedIn}
            onClose={() => setIsShareOpen(false)}
            onSendToFriends={async (reelId, recipients, note) => {
              if (!onShareReelToFriends) {
                return { ok: false, error: 'Direct message sharing is unavailable.' };
              }
              const res = await onShareReelToFriends(reelId, recipients, note);
              if (res.ok) {
                setShareToast(
                  recipients.length === 1
                    ? `Sent to @${recipients[0]}`
                    : `Sent to ${recipients.length} friends`
                );
                window.setTimeout(() => setShareToast(null), 2200);
              }
              return res;
            }}
            onAddToStory={
              onShareReelToStory
                ? async (reelToShare) => {
                    const res = await onShareReelToStory(reelToShare);
                    if (res.ok) {
                      setShareToast('Added reel to your story');
                      window.setTimeout(() => setShareToast(null), 2200);
                    }
                    return res;
                  }
                : undefined
            }
            onRequireSignIn={onRequireSignIn}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
