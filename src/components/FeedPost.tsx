import React, { useState, useRef } from 'react';
import { 
  Heart, 
  MessageCircle, 
  Send, 
  MoreHorizontal, 
  Smile, 
  MapPin,
  Check,
  Bookmark
} from 'lucide-react';
import { Post, Comment } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface FeedPostProps {
  key?: string;
  post: Post;
  currentUser: { username: string; avatar: string };
  onLike: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onLikeComment: (postId: string, commentId: string) => void;
  onToggleSave?: (postId: string) => void;
  onOpenProfile?: (username: string) => void;
  onShare?: (post: Post) => void;
}

function isVideoPost(post: Pick<Post, 'mediaType' | 'imageUrl'>): boolean {
  if (post.mediaType === 'video') return true;
  const url = (post.imageUrl || '').trim();
  return /^data:video\//i.test(url) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url);
}

function renderRichPostText(
  text: string,
  onOpenProfile?: (username: string) => void,
  afterNavigate?: () => void
): React.ReactNode {
  const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9._]{2,32})/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#') && part.length > 1) {
      return (
        <span
          key={idx}
          className="text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer"
        >
          {part}
        </span>
      );
    }
    if (/^@[a-zA-Z0-9._]{2,32}$/.test(part)) {
      const cleanHandle = part.slice(1).replace(/\.+$/, '');
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            afterNavigate?.();
            onOpenProfile?.(cleanHandle);
          }}
          className="text-purple-600 dark:text-purple-400 font-semibold hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function FeedPost({
  post,
  currentUser,
  onLike,
  onAddComment,
  onLikeComment,
  onToggleSave,
  onOpenProfile,
  onShare
}: FeedPostProps) {
  const [showHeartPop, setShowHeartPop] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [showShareSuccess, setShowShareSuccess] = useState(false);
  const lastTapRef = useRef<number>(0);

  // Apply photographic filter styles
  const getFilterStyle = () => {
    if (post.customFilterSettings) {
      const s = post.customFilterSettings;
      return {
        filter: `brightness(${s.brightness}%) contrast(${s.contrast}%) saturate(${s.saturation}%) sepia(${s.sepia}%) grayscale(${s.grayscale}%) blur(${s.blur}px)`
      };
    }
    
    // Fallback preset classes if available
    switch (post.filter) {
      case 'Clarendon': return { filter: 'contrast(1.2) saturate(1.35) brightness(1.05)' };
      case 'Juno': return { filter: 'saturate(1.4) contrast(1.1) sepia(0.05)' };
      case 'Ludwig': return { filter: 'contrast(1.05) saturate(1.1) brightness(1.1)' };
      case 'Brighten': return { filter: 'brightness(1.22) contrast(1.06) saturate(1.12)' };
      case 'Sepia': return { filter: 'sepia(0.8) contrast(0.95)' };
      case 'Grayscale': return { filter: 'grayscale(1)' };
      case 'Cold': return { filter: 'hue-rotate(20deg) saturate(1.2)' };
      default: return {};
    }
  };

  const vignetteAmount =
    typeof post.customFilterSettings?.vignette === 'number'
      ? post.customFilterSettings.vignette
      : post.filter === 'Vignette'
        ? 75
        : 0;

  // Double tap to like
  const handleImageTap = () => {
    const now = Date.now();
    const DOUBLE_PRESS_DELAY = 300;
    if (now - lastTapRef.current < DOUBLE_PRESS_DELAY) {
      // Trigger Double Tap
      if (!post.likedByCurrentUser) {
        onLike(post.id);
      }
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 800);
    }
    lastTapRef.current = now;
  };

  const handleInlineCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(post.id, commentText);
    setCommentText('');
  };

  const handleShare = () => {
    if (onShare) {
      onShare(post);
      return;
    }
    setShowShareSuccess(true);
    setTimeout(() => setShowShareSuccess(false), 2000);
  };

  return (
    <article 
      id={`feed-post-${post.id}`}
      className="w-full bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-none md:rounded-xl overflow-hidden mb-6 md:mb-8 shadow-sm transition-all duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3" id={`post-header-${post.id}`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenProfile?.(post.username)}
            aria-label={`Open ${post.username} profile`}
            className="h-9 w-9 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800 p-0.5 shrink-0 cursor-pointer"
          >
            {post.userAvatar ? (
              <img 
                src={post.userAvatar} 
                alt={post.username} 
                className="h-full w-full object-cover rounded-full"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="h-full w-full rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-700 dark:text-zinc-200">
                {post.username.charAt(0).toUpperCase()}
              </span>
            )}
          </button>
          <div>
            <button
              type="button"
              onClick={() => onOpenProfile?.(post.username)}
              className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1 hover:underline cursor-pointer text-left"
            >
              {post.username}
            </button>
            {post.userLocation && (
              <span className="text-xs text-zinc-500 flex items-center gap-0.5 mt-0.5 font-medium">
                <MapPin className="h-3 w-3 inline shrink-0" /> {post.userLocation}
              </span>
            )}
          </div>
        </div>
        <button className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white cursor-pointer" id={`post-options-${post.id}`}>
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </div>

      {/* Photo or Video Container */}
      <div 
        id={`post-image-container-${post.id}`}
        className="relative aspect-square w-full bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center overflow-hidden cursor-pointer select-none"
        onClick={isVideoPost(post) ? undefined : handleImageTap}
      >
        {isVideoPost(post) ? (
          <video
            src={post.imageUrl}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
            style={getFilterStyle()}
            id={`post-video-${post.id}`}
          />
        ) : (
          <img 
            src={post.imageUrl} 
            alt="Post content" 
            className="w-full h-full object-cover transition-all duration-300"
            style={getFilterStyle()}
            id={`post-image-${post.id}`}
            referrerPolicy="no-referrer"
          />
        )}

        {vignetteAmount > 0 && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle, transparent 42%, rgba(0, 0, 0, ${(vignetteAmount * 0.0085).toFixed(3)}) 100%)`
            }}
          />
        )}

        {/* Floating Heart Pop Animation on Double Tap */}
        <AnimatePresence>
          {showHeartPop && (
            <motion.div 
              className="absolute pointer-events-none z-10"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 1.2, 0.9, 1], opacity: [0, 1, 1, 0] }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ duration: 0.8, times: [0, 0.2, 0.5, 1], ease: "easeOut" }}
              id={`post-heart-pop-${post.id}`}
            >
              <Heart className="h-24 w-24 text-red-500 fill-red-500 filter drop-shadow-[0_8px_16px_rgba(239,68,68,0.4)]" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Buttons Tray */}
      <div className="flex items-center justify-between p-3 pb-1" id={`post-actions-${post.id}`}>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => onLike(post.id)}
            className="group cursor-pointer"
            id={`post-action-like-${post.id}`}
          >
            <Heart 
              className={`h-6 w-6 transition-transform active:scale-125 duration-150
                ${post.likedByCurrentUser 
                  ? 'text-red-500 fill-red-500' 
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-red-500 dark:hover:text-red-500'
                }
              `} 
            />
          </button>

          <button 
            onClick={() => setIsCommentsOpen(true)}
            className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-500 dark:hover:text-zinc-400 cursor-pointer"
            id={`post-action-comment-${post.id}`}
          >
            <MessageCircle className="h-6 w-6" />
          </button>

          <button 
            onClick={handleShare}
            className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-500 dark:hover:text-zinc-400 cursor-pointer relative"
            id={`post-action-share-${post.id}`}
          >
            <Send className="h-6 w-6" />
            {showShareSuccess && (
              <span className="absolute left-0 -top-8 bg-black text-white text-[10px] px-2 py-0.5 rounded shadow whitespace-nowrap animate-bounce flex items-center gap-1 font-medium z-10">
                <Check className="h-3 w-3 text-green-400" /> Link copied!
              </span>
            )}
          </button>
        </div>

        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(post.id)}
            aria-label={post.savedByCurrentUser ? 'Remove from saved' : 'Save post'}
            id={`post-action-save-${post.id}`}
            className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer transition-colors"
          >
            <Bookmark
              className={`h-6 w-6 ${
                post.savedByCurrentUser ? 'fill-zinc-900 text-zinc-900 dark:fill-white dark:text-white' : ''
              }`}
            />
          </button>
        )}
      </div>

      {/* Info Section */}
      <div className="px-3 py-1 font-sans space-y-1.5" id={`post-info-${post.id}`}>
        {/* Likes Count */}
        <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100" id={`post-likes-${post.id}`}>
          {post.likes.toLocaleString()} likes
        </p>

        {/* Caption */}
        <div className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed" id={`post-caption-${post.id}`}>
          <button
            type="button"
            onClick={() => onOpenProfile?.(post.username)}
            className="font-bold mr-2 text-zinc-950 dark:text-white hover:underline cursor-pointer"
          >
            {post.username}
          </button>
          {/* Stylize hashtags and clickable @mentions */}
          {renderRichPostText(post.caption, onOpenProfile)}
        </div>

        {/* Comments Snippet */}
        {post.comments.length > 0 && (
          <div className="space-y-1 pt-1" id={`post-comments-summary-${post.id}`}>
            {post.comments.length > 2 && (
              <button 
                onClick={() => setIsCommentsOpen(true)}
                className="text-xs text-zinc-500 font-medium hover:text-zinc-700 dark:hover:text-zinc-300 cursor-pointer"
                id={`post-comments-viewall-${post.id}`}
              >
                View all {post.comments.length} comments
              </button>
            )}
            
            {post.comments.slice(-2).map((comment) => (
              <p key={comment.id} className="text-xs text-zinc-800 dark:text-zinc-200" id={`post-comment-${comment.id}`}>
                <button
                  type="button"
                  onClick={() => onOpenProfile?.(comment.username)}
                  className="font-bold mr-1.5 text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer"
                >
                  {comment.username}
                </button>
                <span>{renderRichPostText(comment.text, onOpenProfile)}</span>
              </p>
            ))}
          </div>
        )}

        {/* Time Stamp */}
        <p className="text-[10px] text-zinc-400 uppercase tracking-wide pt-1" id={`post-time-${post.id}`}>
          {post.timestamp}
        </p>
      </div>

      {/* Quick Add Comment Form */}
      <form 
        onSubmit={handleInlineCommentSubmit} 
        className="border-t border-zinc-100 dark:border-zinc-900 px-3 py-3 flex items-center gap-2 mt-2"
        id={`post-comment-form-${post.id}`}
      >
        <Smile className="h-5 w-5 text-zinc-400 shrink-0 cursor-pointer hover:text-zinc-600 dark:hover:text-zinc-300" />
        <input 
          type="text"
          placeholder="Add a comment..."
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          className="flex-1 bg-transparent border-none text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none placeholder-zinc-400 dark:placeholder-zinc-600"
          id={`post-comment-input-${post.id}`}
        />
        <button 
          type="submit"
          disabled={!commentText.trim()}
          className="text-xs font-semibold text-purple-600 dark:text-purple-400 disabled:opacity-40 cursor-pointer hover:text-purple-500"
          id={`post-comment-submit-${post.id}`}
        >
          Post
        </button>
      </form>

      {/* Slide-Up Comments Bottom Sheet / Modal */}
      <AnimatePresence>
        {isCommentsOpen && (
          <div 
            className="fixed inset-0 bg-black/60 z-50 flex justify-end"
            onClick={() => setIsCommentsOpen(false)}
            id={`post-comments-overlay-${post.id}`}
          >
            <motion.div 
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="w-full max-w-md h-full bg-white dark:bg-zinc-950 flex flex-col shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
              id={`post-comments-sheet-${post.id}`}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-4 border-b border-zinc-100 dark:border-zinc-900 shrink-0">
                <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">Comments</span>
                <button 
                  onClick={() => setIsCommentsOpen(false)}
                  className="text-xs font-semibold text-zinc-500 hover:text-black dark:hover:text-white cursor-pointer"
                  id={`post-comments-close-${post.id}`}
                >
                  Close
                </button>
              </div>

              {/* Scrollable Comments List */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4" id={`post-comments-scroll-${post.id}`}>
                {/* Original Caption */}
                <div className="flex items-start gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-900">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCommentsOpen(false);
                      onOpenProfile?.(post.username);
                    }}
                    className="h-8 w-8 rounded-full overflow-hidden shrink-0 cursor-pointer"
                  >
                    <img 
                      src={post.userAvatar} 
                      alt={post.username} 
                      className="h-8 w-8 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                  <div className="space-y-1">
                    <p className="text-xs text-zinc-800 dark:text-zinc-200">
                      <button
                        type="button"
                        onClick={() => {
                          setIsCommentsOpen(false);
                          onOpenProfile?.(post.username);
                        }}
                        className="font-bold mr-1.5 text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer"
                      >
                        {post.username}
                      </button>
                      {renderRichPostText(post.caption, onOpenProfile, () => setIsCommentsOpen(false))}
                    </p>
                    <span className="text-[10px] text-zinc-400">{post.timestamp}</span>
                  </div>
                </div>

                {/* Comment items */}
                {post.comments.length === 0 ? (
                  <div className="text-center py-10 text-zinc-400 text-xs" id="no-comments-indicator">
                    No comments yet. Be the first to reply!
                  </div>
                ) : (
                  post.comments.map((comment) => (
                    <div key={comment.id} className="flex items-start justify-between gap-3 group" id={`comment-row-${comment.id}`}>
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCommentsOpen(false);
                            onOpenProfile?.(comment.username);
                          }}
                          className="h-8 w-8 rounded-full overflow-hidden shrink-0 cursor-pointer"
                        >
                          <img 
                            src={comment.userAvatar} 
                            alt={comment.username} 
                            className="h-8 w-8 rounded-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </button>
                        <div className="space-y-1">
                          <p className="text-xs text-zinc-800 dark:text-zinc-200">
                            <button
                              type="button"
                              onClick={() => {
                                setIsCommentsOpen(false);
                                onOpenProfile?.(comment.username);
                              }}
                              className="font-bold mr-1.5 text-zinc-900 dark:text-zinc-100 hover:underline cursor-pointer"
                            >
                              {comment.username}
                            </button>
                            {renderRichPostText(comment.text, onOpenProfile, () => setIsCommentsOpen(false))}
                          </p>
                          <div className="flex items-center gap-3 text-[10px] text-zinc-400">
                            <span>{comment.timestamp}</span>
                            {comment.likeCount > 0 && (
                              <span className="font-semibold text-zinc-500">{comment.likeCount} likes</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button 
                        onClick={() => onLikeComment(post.id, comment.id)}
                        className={`p-1 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded cursor-pointer transition-colors shrink-0
                          ${comment.liked ? 'text-red-500' : 'text-zinc-400 hover:text-zinc-600'}
                        `}
                        id={`comment-like-btn-${comment.id}`}
                      >
                        <Heart className={`h-3 w-3 ${comment.liked ? 'fill-red-500' : ''}`} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Add Comment Input Form */}
              <div className="border-t border-zinc-100 dark:border-zinc-900 p-4 shrink-0 bg-white dark:bg-zinc-950">
                <form onSubmit={handleInlineCommentSubmit} className="flex gap-2">
                  <input 
                    type="text"
                    placeholder={`Comment as @${currentUser.username}...`}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs rounded-full px-4 py-2.5 focus:outline-none focus:ring-1 focus:ring-purple-500 text-zinc-900 dark:text-zinc-100"
                    id={`post-comments-bottom-input-${post.id}`}
                  />
                  <button 
                    type="submit"
                    disabled={!commentText.trim()}
                    className="bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs px-4 py-2.5 rounded-full disabled:opacity-40 cursor-pointer transition-colors"
                    id={`post-comments-bottom-submit-${post.id}`}
                  >
                    Post
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </article>
  );
}
