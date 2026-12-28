import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Heart,
  MessageSquare,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Disc,
  ChevronLeft,
  ChevronRight,
  Send,
  Check
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { FollowConnection, ShareRecipientUser } from '../types';
import ShareReelSheet, { ShareableReel } from './ShareReelSheet';

export interface PlayableReelItem {
  id: string;
  username: string;
  userAvatar: string;
  mediaUrl: string;
  caption: string;
  likes: number;
  likedByCurrentUser?: boolean;
  commentsCount?: number;
  musicTrack?: string;
  isVideo?: boolean;
  authorIsPrivate?: boolean;
}

interface ReelPlayerModalProps {
  items: PlayableReelItem[];
  initialId: string;
  onClose: () => void;
  onLike: (itemId: string) => void;
  onOpenProfile?: (username: string) => void;
  connections?: FollowConnection[];
  directoryUsers?: ShareRecipientUser[];
  currentUsername?: string | null;
  isSignedIn?: boolean;
  onShareReelToFriends?: (
    reelId: string,
    recipients: string[],
    note?: string
  ) => Promise<{ ok: boolean; sentCount?: number; error?: string }>;
  onShareReelToStory?: (reel: ShareableReel) => Promise<{ ok: boolean; error?: string }>;
  onRequireSignIn?: () => void;
}

function isVideoMediaUrl(url: string, explicitVideo?: boolean): boolean {
  if (explicitVideo) return true;
  const trimmed = (url || '').trim();
  return /^data:video\//i.test(trimmed) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(trimmed);
}

export default function ReelPlayerModal({
  items,
  initialId,
  onClose,
  onLike,
  onOpenProfile,
  connections = [],
  directoryUsers = [],
  currentUsername,
  isSignedIn = true,
  onShareReelToFriends,
  onShareReelToStory,
  onRequireSignIn
}: ReelPlayerModalProps) {
  const initialIndex = Math.max(
    0,
    items.findIndex((item) => item.id === initialId)
  );
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isPlaying, setIsPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [flashIcon, setFlashIcon] = useState<'play' | 'pause' | null>(null);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const nextIdx = items.findIndex((item) => item.id === initialId);
    if (nextIdx >= 0) {
      setActiveIndex(nextIdx);
      setIsPlaying(true);
    }
  }, [initialId]);

  const activeItem = items[activeIndex];
  const isVideo = activeItem ? isVideoMediaUrl(activeItem.mediaUrl, activeItem.isVideo) : false;

  useEffect(() => {
    setIsPlaying(true);
  }, [activeIndex]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || !isVideo) return;
    el.muted = muted;
    if (isPlaying) {
      void el.play().catch(() => {
        // Fallback to muted autoplay if browser blocks unmuted playback
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => {});
      });
    } else {
      el.pause();
    }
  }, [isPlaying, muted, activeIndex, isVideo]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (isShareOpen) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => Math.min(items.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [items.length, onClose, isShareOpen]);

  if (!activeItem) return null;

  const handleTogglePlay = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      setFlashIcon(next ? 'play' : 'pause');
      window.setTimeout(() => setFlashIcon(null), 500);
      return next;
    });
  };

  return (
    <div
      id="profile-reel-player-modal"
      className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-0 md:p-4 backdrop-blur-sm select-none"
      onClick={onClose}
    >
      {/* Desktop Prev Arrow */}
      {activeIndex > 0 && (
        <button
          type="button"
          id="reel-modal-prev-btn"
          aria-label="Previous reel"
          onClick={(e) => {
            e.stopPropagation();
            setActiveIndex((i) => Math.max(0, i - 1));
          }}
          className="hidden md:flex absolute left-4 xl:left-24 h-12 w-12 items-center justify-center rounded-full bg-zinc-800/75 hover:bg-zinc-700 text-white cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {/* Reel Viewport Container */}
      <div
        className="relative w-full max-w-sm h-full md:h-[85vh] md:max-h-[780px] bg-black md:rounded-2xl overflow-hidden flex flex-col border border-zinc-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Controls Bar */}
        <div className="absolute top-0 left-0 right-0 z-20 p-3.5 bg-gradient-to-b from-black/75 to-transparent flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-white">Reels</span>
            {items.length > 1 && (
              <span className="text-xs text-zinc-300 tabular-nums">
                {activeIndex + 1}/{items.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute reel' : 'Mute reel'}
              className="min-h-[44px] min-w-[44px] rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <button
              type="button"
              id="reel-modal-close-btn"
              onClick={onClose}
              aria-label="Close reel player"
              className="min-h-[44px] min-w-[44px] rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Media Playback Area */}
        <div
          onClick={handleTogglePlay}
          className="relative flex-1 bg-zinc-950 flex items-center justify-center overflow-hidden cursor-pointer"
        >
          {isVideo ? (
            <video
              ref={videoRef}
              key={activeItem.id}
              src={activeItem.mediaUrl}
              autoPlay
              loop
              playsInline
              muted={muted}
              className="w-full h-full object-contain md:object-cover"
            />
          ) : (
            <motion.img
              key={activeItem.id}
              src={activeItem.mediaUrl}
              alt={activeItem.caption || 'Reel'}
              referrerPolicy="no-referrer"
              animate={
                isPlaying
                  ? { scale: [1, 1.07, 1.03, 1.08, 1] }
                  : { scale: 1 }
              }
              transition={
                isPlaying
                  ? { duration: 10, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.25 }
              }
              className={`w-full h-full object-cover pointer-events-none ${
                !isPlaying ? 'brightness-75 blur-[1.5px]' : ''
              }`}
            />
          )}

          {/* Contrast Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />

          {/* Mobile Prev / Next Overlay Chevrons */}
          {activeIndex > 0 && (
            <button
              type="button"
              aria-label="Previous reel"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex((i) => Math.max(0, i - 1));
              }}
              className="md:hidden absolute left-2 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          {activeIndex < items.length - 1 && (
            <button
              type="button"
              aria-label="Next reel"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex((i) => Math.min(items.length - 1, i + 1));
              }}
              className="md:hidden absolute right-2 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] rounded-full bg-black/45 text-white flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}

          {/* Paused / Flash Playback State Indicator */}
          <AnimatePresence>
            {!isPlaying && (
              <motion.div
                key="reel-paused-indicator"
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="absolute z-10 h-16 w-16 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center pointer-events-none"
              >
                <Play className="h-8 w-8 fill-white ml-1" />
              </motion.div>
            )}
            {isPlaying && flashIcon === 'play' && (
              <motion.div
                key="reel-play-flash"
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1.05, opacity: [0, 1, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                className="absolute z-10 h-16 w-16 rounded-full bg-black/55 text-white flex items-center justify-center pointer-events-none"
              >
                <Pause className="h-7 w-7 fill-white" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Creator & Audio Overlay */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-5 left-4 right-16 z-20 text-white space-y-2.5"
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile?.(activeItem.username);
              }}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <div className="h-9 w-9 rounded-full overflow-hidden border border-white/30 bg-zinc-800 flex items-center justify-center shrink-0">
                {activeItem.userAvatar ? (
                  <img
                    src={activeItem.userAvatar}
                    alt={activeItem.username}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs font-bold text-white">
                    {activeItem.username.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <span className="text-sm font-bold group-hover:underline truncate">
                @{activeItem.username}
              </span>
            </button>

            {activeItem.caption && (
              <p className="text-xs text-zinc-100 line-clamp-2 leading-relaxed">
                {activeItem.caption}
              </p>
            )}

            <div className="flex items-center gap-1.5 text-zinc-300 text-xs">
              <Disc
                className={`h-3.5 w-3.5 shrink-0 ${isPlaying ? 'animate-spin' : ''}`}
                style={{ animationDuration: '3s' }}
              />
              <span className="truncate max-w-[190px] font-medium">
                {activeItem.musicTrack || `${activeItem.username} · Original audio`}
              </span>
            </div>
          </div>

          {/* Right Action Column */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-5 right-3 z-20 flex flex-col items-center gap-4 text-white"
          >
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                id="reel-modal-like-btn"
                onClick={() => onLike(activeItem.id)}
                aria-label="Like reel"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 cursor-pointer transition-transform active:scale-110"
              >
                <Heart
                  className={`h-6 w-6 ${
                    activeItem.likedByCurrentUser ? 'text-red-500 fill-red-500' : 'text-white'
                  }`}
                />
              </button>
              <span className="text-[11px] font-bold tabular-nums">
                {activeItem.likes.toLocaleString()}
              </span>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div className="h-9 w-9 flex items-center justify-center">
                <MessageSquare className="h-6 w-6 text-white" />
              </div>
              <span className="text-[11px] font-bold tabular-nums">
                {(activeItem.commentsCount ?? 0).toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              id="reel-modal-share-btn"
              onClick={() => setIsShareOpen(true)}
              aria-label="Share reel"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-white/10 cursor-pointer transition-transform active:scale-110"
            >
              <Send className="h-6 w-6 text-white" />
            </button>
          </div>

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
        </div>
      </div>

      {/* Desktop Next Arrow */}
      {activeIndex < items.length - 1 && (
        <button
          type="button"
          id="reel-modal-next-btn"
          aria-label="Next reel"
          onClick={(e) => {
            e.stopPropagation();
            setActiveIndex((i) => Math.min(items.length - 1, i + 1));
          }}
          className="hidden md:flex absolute right-4 xl:right-24 h-12 w-12 items-center justify-center rounded-full bg-zinc-800/75 hover:bg-zinc-700 text-white cursor-pointer transition-colors"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      <AnimatePresence>
        {isShareOpen && (
          <ShareReelSheet
            reel={{
              id: activeItem.id,
              username: activeItem.username,
              userAvatar: activeItem.userAvatar,
              mediaUrl: activeItem.mediaUrl,
              caption: activeItem.caption,
              musicTrack: activeItem.musicTrack,
              isPrivateAuthor: activeItem.authorIsPrivate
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
