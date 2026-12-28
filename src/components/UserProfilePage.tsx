import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronLeft,
  Lock,
  Grid,
  Film,
  Link as LinkIcon,
  Heart,
  MessageCircle,
  Bookmark,
  X,
  UserCheck,
  UserPlus,
  Sparkles,
  ChevronRight,
  Play,
  Send,
  MessageSquare
} from 'lucide-react';
import { VisitedUserProfileData, Post, StoryHighlight, FollowConnection, ShareRecipientUser } from '../types';
import ReelPlayerModal, { PlayableReelItem } from './ReelPlayerModal';
import { ShareableReel } from './ShareReelSheet';

interface UserProfilePageProps {
  user: VisitedUserProfileData | null;
  loading: boolean;
  error?: string;
  isSignedIn: boolean;
  currentUsername?: string | null;
  connections?: FollowConnection[];
  directoryUsers?: ShareRecipientUser[];
  onBack: () => void;
  onToggleFollow: (target: {
    username: string;
    fullName?: string;
    avatar?: string;
    isPrivate?: boolean;
  }) => void;
  onRequireSignIn: () => void;
  onLikePost: (postId: string) => void;
  onToggleSavePost: (postId: string) => void;
  onAddComment: (postId: string, text: string) => void;
  onLikeReel?: (reelId: string) => void;
  onShareReelToFriends?: (
    reelId: string,
    recipients: string[],
    note?: string
  ) => Promise<{ ok: boolean; sentCount?: number; error?: string }>;
  onShareReelToStory?: (reel: ShareableReel) => Promise<{ ok: boolean; error?: string }>;
  onSharePost?: (post: Post) => void;
  onOpenStory: (username: string) => void;
  onOpenProfile: (username: string) => void;
  onMessageUser?: (target: { username: string; avatar?: string }) => Promise<void> | void;
}

function getSafeWebsiteHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isVideoPost(post: Pick<Post, 'mediaType' | 'imageUrl'>): boolean {
  if (post.mediaType === 'video') return true;
  const url = (post.imageUrl || '').trim();
  return /^data:video\//i.test(url) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url);
}

export default function UserProfilePage({
  user,
  loading,
  error,
  isSignedIn,
  currentUsername,
  connections = [],
  directoryUsers = [],
  onBack,
  onToggleFollow,
  onRequireSignIn,
  onLikePost,
  onToggleSavePost,
  onAddComment,
  onLikeReel,
  onShareReelToFriends,
  onShareReelToStory,
  onSharePost,
  onOpenStory,
  onOpenProfile,
  onMessageUser
}: UserProfilePageProps) {
  const [activeSubTab, setActiveSubTab] = useState<'posts' | 'reels'>('posts');
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [selectedReelId, setSelectedReelId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [viewingHighlight, setViewingHighlight] = useState<StoryHighlight | null>(null);
  const [highlightSlideIdx, setHighlightSlideIdx] = useState(0);
  const [openingMessage, setOpeningMessage] = useState(false);

  useEffect(() => {
    setSelectedPostId(null);
    setSelectedReelId(null);
    setActiveSubTab('posts');
    setViewingHighlight(null);
  }, [user?.username]);

  const selectedPost: Post | null = useMemo(() => {
    if (!user || !selectedPostId) return null;
    return user.posts.find((p) => p.id === selectedPostId) || null;
  }, [user, selectedPostId]);

  const selectedPostIdx = useMemo(() => {
    if (!user || !selectedPostId) return -1;
    return user.posts.findIndex((p) => p.id === selectedPostId);
  }, [user, selectedPostId]);

  const playableReels = useMemo<PlayableReelItem[]>(() => {
    if (!user) return [];
    const items: PlayableReelItem[] = user.reels.map((r) => ({
      id: r.id,
      username: r.username,
      userAvatar: r.userAvatar || user.avatar,
      mediaUrl: r.mediaUrl,
      caption: r.caption,
      likes: r.likes,
      likedByCurrentUser: r.likedByCurrentUser,
      commentsCount: r.commentsCount,
      musicTrack: r.musicTrack,
      authorIsPrivate: r.authorIsPrivate ?? user.isPrivate
    }));
    const seenUrls = new Set(items.map((i) => i.mediaUrl));
    user.posts.forEach((p) => {
      if (isVideoPost(p) && !seenUrls.has(p.imageUrl)) {
        seenUrls.add(p.imageUrl);
        items.push({
          id: `vp_${p.id}`,
          username: p.username,
          userAvatar: p.userAvatar || user.avatar,
          mediaUrl: p.imageUrl,
          caption: p.caption,
          likes: p.likes,
          likedByCurrentUser: p.likedByCurrentUser,
          commentsCount: p.comments.length,
          musicTrack: `${p.username} · Original audio`,
          isVideo: true,
          authorIsPrivate: p.authorIsPrivate ?? user.isPrivate
        });
      }
    });
    return items;
  }, [user]);

  const highlightSlides = useMemo(() => {
    if (!viewingHighlight || !user) return [];
    const slides: Array<{ id: string; mediaUrl: string }> = [];
    const seen = new Set<string>();
    (viewingHighlight.mediaUrls || []).forEach((url, idx) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      slides.push({ id: `m_${idx}`, mediaUrl: url });
    });
    viewingHighlight.storyIds.forEach((sid) => {
      const s = user.stories.find((st) => st.id === sid);
      if (s && !seen.has(s.mediaUrl)) {
        seen.add(s.mediaUrl);
        slides.push({ id: s.id, mediaUrl: s.mediaUrl });
      }
    });
    return slides;
  }, [viewingHighlight, user]);

  if (loading) {
    return (
      <div id="user-profile-loading" className="pb-24 pt-6 px-4 max-w-4xl mx-auto space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" /> Back
        </button>
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center text-xs text-zinc-500">
          Loading user profile...
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div id="user-profile-error" className="pb-24 pt-6 px-4 max-w-4xl mx-auto space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" /> Back
        </button>
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-zinc-950 dark:text-white">Profile unavailable</p>
          <p className="text-xs text-zinc-500">{error || 'Could not find this user profile.'}</p>
        </div>
      </div>
    );
  }

  const safeWebsiteUrl = getSafeWebsiteHref(user.website);
  const hasStories = user.canViewContent && user.stories.length > 0;

  const handleFollowClick = () => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    onToggleFollow({
      username: user.username,
      fullName: user.fullName,
      avatar: user.avatar,
      isPrivate: user.isPrivate
    });
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost || !commentText.trim()) return;
    onAddComment(selectedPost.id, commentText.trim());
    setCommentText('');
  };

  return (
    <div id="visited-user-profile-page" className="pb-24 pt-4 px-4 max-w-4xl mx-auto space-y-8">
      {/* Top Back Navigation Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          id="visited-profile-back-btn"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-zinc-800 dark:text-zinc-200 hover:text-purple-600 dark:hover:text-purple-400 cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-5 w-5" />
          <span>Back</span>
        </button>
        <span className="text-xs font-semibold text-zinc-500 truncate">@{user.username}</span>
      </div>

      {/* Profile Header Block */}
      <div
        id="visited-profile-header"
        className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-10 pb-6 border-b border-zinc-200 dark:border-zinc-800"
      >
        {/* Avatar */}
        <button
          type="button"
          disabled={!hasStories}
          onClick={() => hasStories && onOpenStory(user.username)}
          aria-label={hasStories ? `View ${user.username}'s story` : user.username}
          className={`relative h-24 w-24 md:h-36 md:w-36 rounded-full overflow-hidden p-1 shrink-0 ${
            hasStories
              ? 'bg-gradient-to-tr from-purple-600 via-pink-500 to-orange-500 cursor-pointer'
              : 'bg-zinc-200 dark:bg-zinc-800 cursor-default'
          }`}
        >
          <div className="h-full w-full rounded-full overflow-hidden border-2 border-white dark:border-black bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.username}
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="text-3xl md:text-4xl font-bold text-zinc-600 dark:text-zinc-300">
                {user.username.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
        </button>

        {/* Info & Stats */}
        <div className="flex-1 space-y-4 text-center md:text-left w-full">
          <div className="flex flex-col md:flex-row md:items-center gap-3.5 justify-center md:justify-start">
            <div className="flex items-center justify-center md:justify-start gap-2">
              {user.isPrivate && (
                <Lock
                  className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0"
                  aria-label="Private account"
                />
              )}
              <h2
                id="visited-profile-username"
                className="text-xl font-bold text-zinc-900 dark:text-white"
              >
                @{user.username}
              </h2>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                · {user.isPrivate ? 'Private' : 'Public'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <button
                type="button"
                id="visited-profile-follow-btn"
                onClick={handleFollowClick}
                className={`min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  user.isFollowing
                    ? 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    : 'bg-purple-600 hover:bg-purple-500 text-white'
                }`}
              >
                {user.isFollowing ? (
                  <>
                    <UserCheck className="h-4 w-4" /> Following
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" /> Follow
                  </>
                )}
              </button>
              {onMessageUser && (
                <button
                  type="button"
                  id="visited-profile-message-btn"
                  disabled={openingMessage}
                  onClick={async () => {
                    if (!isSignedIn) {
                      onRequireSignIn();
                      return;
                    }
                    setOpeningMessage(true);
                    try {
                      await onMessageUser({ username: user.username, avatar: user.avatar });
                    } finally {
                      setOpeningMessage(false);
                    }
                  }}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  <MessageSquare className="h-4 w-4" />
                  {openingMessage ? 'Opening...' : 'Message'}
                </button>
              )}
              {user.isFollower && (
                <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900">
                  Follows you
                </span>
              )}
            </div>
          </div>

          {/* Stats Bar */}
          <div className="flex justify-around md:justify-start gap-8 py-1 border-y md:border-none border-zinc-100 dark:border-zinc-900">
            <div className="text-center md:text-left">
              <span className="font-bold text-zinc-900 dark:text-white block md:inline text-sm md:text-base mr-1 tabular-nums">
                {user.postsCount.toLocaleString()}
              </span>
              <span className="text-xs text-zinc-500">posts</span>
            </div>
            <div className="text-center md:text-left">
              <span
                id="visited-profile-followers-count"
                className="font-bold text-zinc-900 dark:text-white block md:inline text-sm md:text-base mr-1 tabular-nums"
              >
                {user.followersCount.toLocaleString()}
              </span>
              <span className="text-xs text-zinc-500">followers</span>
            </div>
            <div className="text-center md:text-left">
              <span className="font-bold text-zinc-900 dark:text-white block md:inline text-sm md:text-base mr-1 tabular-nums">
                {user.followingCount.toLocaleString()}
              </span>
              <span className="text-xs text-zinc-500">following</span>
            </div>
          </div>

          {/* Bio & Website */}
          <div className="space-y-1 text-xs md:text-sm text-zinc-800 dark:text-zinc-300">
            {user.bio && <p className="whitespace-pre-line leading-relaxed">{user.bio}</p>}
            {safeWebsiteUrl && (
              <a
                href={safeWebsiteUrl}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 dark:text-blue-400 font-semibold inline-flex items-center gap-1.5 hover:underline mt-1"
              >
                <LinkIcon className="h-3.5 w-3.5" /> {user.website}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Private Account Gate or Public Content */}
      {user.isPrivate && !user.canViewContent ? (
        <div
          id="visited-profile-private-gate"
          className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-3"
        >
          <div className="h-14 w-14 mx-auto rounded-full border-2 border-zinc-300 dark:border-zinc-700 flex items-center justify-center">
            <Lock className="h-6 w-6 text-zinc-700 dark:text-zinc-300" />
          </div>
          <h3 className="text-base font-bold text-zinc-950 dark:text-white">
            This account is private
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
            Follow @{user.username} to see their photos, reels, and highlights.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleFollowClick}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Follow @{user.username}
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Highlights */}
          {user.highlights.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Highlights</h3>
              </div>
              <div className="flex items-start gap-5 overflow-x-auto pb-2">
                {user.highlights.map((hl) => (
                  <button
                    key={hl.id}
                    type="button"
                    onClick={() => {
                      setViewingHighlight(hl);
                      setHighlightSlideIdx(0);
                    }}
                    className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer focus:outline-none"
                  >
                    <div className="h-16 w-16 md:h-20 md:w-20 rounded-full p-[2.5px] bg-gradient-to-tr from-zinc-300 via-zinc-400 to-zinc-300 dark:from-zinc-700 dark:via-zinc-600 dark:to-zinc-700 group-hover:from-purple-500 group-hover:via-pink-500 group-hover:to-orange-400 transition-all">
                      <div className="h-full w-full rounded-full overflow-hidden border-2 border-white dark:border-black bg-zinc-100 dark:bg-zinc-900">
                        <img
                          src={hl.coverUrl}
                          alt={hl.title}
                          className="h-full w-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 max-w-[76px] truncate">
                      {hl.title}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Posts / Reels Sub-Tabs */}
          <div className="flex border-t border-zinc-200 dark:border-zinc-800 justify-center">
            <button
              type="button"
              onClick={() => setActiveSubTab('posts')}
              className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-wider border-t-2 -mt-[2px] transition-colors cursor-pointer ${
                activeSubTab === 'posts'
                  ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
              }`}
            >
              <Grid className="h-4 w-4" /> Posts ({user.posts.length})
            </button>
            {playableReels.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveSubTab('reels')}
                className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-wider border-t-2 -mt-[2px] transition-colors cursor-pointer ${
                  activeSubTab === 'reels'
                    ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                <Film className="h-4 w-4" /> Reels ({playableReels.length})
              </button>
            )}
          </div>

          {/* Grid */}
          {activeSubTab === 'posts' ? (
            user.posts.length === 0 ? (
              <div className="text-center py-16 text-zinc-400 text-xs border border-zinc-200 dark:border-zinc-900 rounded-2xl">
                No posts shared yet.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1 md:gap-3" id="visited-profile-posts-grid">
                {user.posts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedPostId(post.id)}
                    className="relative aspect-square bg-zinc-100 dark:bg-zinc-900 cursor-pointer overflow-hidden rounded-md md:rounded-lg group text-left"
                  >
                    {isVideoPost(post) ? (
                      <>
                        <video
                          src={post.imageUrl}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <span className="absolute top-2 right-2 z-10 p-1 rounded-full bg-black/60 text-white">
                          <Film className="h-3.5 w-3.5" />
                        </span>
                      </>
                    ) : (
                      <img
                        src={post.imageUrl}
                        alt={post.caption || `Post by ${user.username}`}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs md:text-sm font-bold gap-3 md:gap-5">
                      <span>❤️ {post.likes}</span>
                      <span>💬 {post.comments.length}</span>
                    </div>
                  </button>
                ))}
              </div>
            )
          ) : (
            <div className="grid grid-cols-3 gap-1 md:gap-3" id="visited-profile-reels-grid">
              {playableReels.map((reel) => (
                <button
                  key={reel.id}
                  type="button"
                  onClick={() => setSelectedReelId(reel.id)}
                  aria-label={`Play reel: ${reel.caption || reel.username}`}
                  className="relative aspect-[9/14] bg-zinc-100 dark:bg-zinc-900 overflow-hidden rounded-md md:rounded-lg group cursor-pointer text-left"
                >
                  {reel.isVideo ? (
                    <video
                      src={reel.mediaUrl}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <img
                      src={reel.mediaUrl}
                      alt={reel.caption}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="absolute top-2 right-2 h-7 w-7 rounded-full bg-black/55 text-white flex items-center justify-center">
                    <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
                  </span>
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="h-11 w-11 rounded-full bg-black/60 text-white flex items-center justify-center">
                      <Play className="h-5 w-5 fill-white ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent text-white text-[11px] font-bold flex items-center justify-between tabular-nums">
                    <span>❤️ {reel.likes.toLocaleString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Selected Post Detail Modal */}
      {selectedPost && (
        <div
          id="visited-profile-post-modal"
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setSelectedPostId(null)}
        >
          <div
            className="bg-white dark:bg-zinc-950 rounded-2xl w-full max-w-3xl overflow-hidden flex flex-col md:flex-row max-h-[88vh] shadow-2xl border border-zinc-200 dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex-1 bg-black flex items-center justify-center relative min-h-[260px]">
              {isVideoPost(selectedPost) ? (
                <video
                  key={selectedPost.id}
                  src={selectedPost.imageUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain max-h-[50vh] md:max-h-[85vh]"
                />
              ) : (
                <img
                  src={selectedPost.imageUrl}
                  alt={selectedPost.caption || 'Post'}
                  className="w-full h-full object-contain max-h-[50vh] md:max-h-[85vh]"
                  referrerPolicy="no-referrer"
                />
              )}
              {selectedPostIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedPostId(user.posts[selectedPostIdx - 1].id)}
                  aria-label="Previous post"
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {selectedPostIdx >= 0 && selectedPostIdx < user.posts.length - 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedPostId(user.posts[selectedPostIdx + 1].id)}
                  aria-label="Next post"
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedPostId(null)}
                aria-label="Close post"
                className="md:hidden absolute top-3 right-3 bg-black/60 text-white rounded-full p-1.5 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="w-full md:w-[320px] flex flex-col bg-white dark:bg-zinc-950 shrink-0">
              <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.username}
                      className="h-7 w-7 rounded-full object-cover shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="h-7 w-7 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold shrink-0">
                      {user.username.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                    @{user.username}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPostId(null)}
                  aria-label="Close post"
                  className="hidden md:block text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                {selectedPost.caption && (
                  <p className="text-zinc-800 dark:text-zinc-200 leading-relaxed">
                    <span className="font-bold mr-1.5 text-zinc-950 dark:text-white">
                      @{user.username}
                    </span>
                    {selectedPost.caption}
                  </p>
                )}

                {selectedPost.comments.length > 0 && (
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5">
                    {selectedPost.comments.map((c) => (
                      <p key={c.id} className="text-zinc-800 dark:text-zinc-200">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPostId(null);
                            onOpenProfile(c.username);
                          }}
                          className="font-bold mr-1.5 text-zinc-950 dark:text-white hover:underline cursor-pointer"
                        >
                          {c.username}
                        </button>
                        {c.text}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-zinc-200 dark:border-zinc-800 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onLikePost(selectedPost.id)}
                      className="cursor-pointer"
                      aria-label="Like post"
                    >
                      <Heart
                        className={`h-5 w-5 ${
                          selectedPost.likedByCurrentUser
                            ? 'text-red-500 fill-red-500'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      />
                    </button>
                    <MessageCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
                    {onSharePost && (
                      <button
                        type="button"
                        id="public-user-post-share-btn"
                        onClick={() => onSharePost(selectedPost)}
                        aria-label="Share post"
                        className="cursor-pointer text-zinc-700 dark:text-zinc-300 hover:text-zinc-500 dark:hover:text-zinc-400"
                      >
                        <Send className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSavePost(selectedPost.id)}
                    className="cursor-pointer"
                    aria-label="Save post"
                  >
                    <Bookmark
                      className={`h-5 w-5 ${
                        selectedPost.savedByCurrentUser
                          ? 'fill-zinc-900 text-zinc-900 dark:fill-white dark:text-white'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    />
                  </button>
                </div>
                <p className="text-xs font-bold text-zinc-950 dark:text-white tabular-nums">
                  {selectedPost.likes.toLocaleString()} likes
                </p>
                <form onSubmit={handleSubmitComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full px-3 py-1.5 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim()}
                    className="text-xs font-bold text-purple-600 dark:text-purple-400 disabled:opacity-40 cursor-pointer"
                  >
                    Post
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Highlight Viewer Modal */}
      {viewingHighlight && highlightSlides.length > 0 && (
        <div
          className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-0 md:p-6"
          onClick={() => setViewingHighlight(null)}
        >
          <div
            className="relative w-full h-full md:max-w-md md:h-[85vh] bg-zinc-950 md:rounded-2xl overflow-hidden flex flex-col border border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-0 left-0 right-0 z-20 p-3.5 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">{viewingHighlight.title}</span>
                <span className="text-[11px] text-zinc-300">
                  {highlightSlideIdx + 1}/{highlightSlides.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setViewingHighlight(null)}
                className="p-1.5 rounded-full bg-black/40 text-white cursor-pointer"
                aria-label="Close highlight"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <img
              src={highlightSlides[highlightSlideIdx]?.mediaUrl}
              alt={viewingHighlight.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />

            {highlightSlideIdx > 0 && (
              <button
                type="button"
                onClick={() => setHighlightSlideIdx((i) => Math.max(0, i - 1))}
                className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            {highlightSlideIdx < highlightSlides.length - 1 && (
              <button
                type="button"
                onClick={() =>
                  setHighlightSlideIdx((i) => Math.min(highlightSlides.length - 1, i + 1))
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
                aria-label="Next slide"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
      {/* Reel Player Modal */}
      {selectedReelId && playableReels.length > 0 && (
        <ReelPlayerModal
          items={playableReels}
          initialId={selectedReelId}
          onClose={() => setSelectedReelId(null)}
          onLike={(itemId) => {
            if (itemId.startsWith('vp_')) {
              onLikePost(itemId.slice(3));
            } else {
              onLikeReel?.(itemId);
            }
          }}
          onOpenProfile={onOpenProfile}
          connections={connections}
          directoryUsers={directoryUsers}
          currentUsername={currentUsername}
          isSignedIn={isSignedIn}
          onShareReelToFriends={onShareReelToFriends}
          onShareReelToStory={onShareReelToStory}
          onRequireSignIn={onRequireSignIn}
        />
      )}
    </div>
  );
}
