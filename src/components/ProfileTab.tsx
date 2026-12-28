import React, { useState, useMemo, useRef } from 'react';
import {
  Grid,
  Bookmark,
  Edit,
  Link as LinkIcon,
  Settings,
  Check,
  X,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Camera,
  Upload,
  Sparkles,
  LogIn,
  UserPlus,
  User,
  Lock,
  Film,
  Heart,
  MessageCircle,
  Play,
  Send,
  MessageSquare
} from 'lucide-react';
import { UserProfile, Post, Reel, Story, StoryHighlight, FollowConnection, ShareRecipientUser } from '../types';
import FollowListModal from './FollowListModal';
import ReelPlayerModal, { PlayableReelItem } from './ReelPlayerModal';
import { ShareableReel } from './ShareReelSheet';

function isVideoPost(post: Pick<Post, 'mediaType' | 'imageUrl'>): boolean {
  if (post.mediaType === 'video') return true;
  const url = (post.imageUrl || '').trim();
  return /^data:video\//i.test(url) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url);
}

interface ProfileTabProps {
  profile: UserProfile | null;
  posts: Post[];
  savedPosts: Post[];
  reels?: Reel[];
  stories: Story[];
  highlights: StoryHighlight[];
  onUpdateProfile: (updatedProfile: UserProfile) => Promise<{ ok: boolean; error?: string } | void> | void;
  onSaveHighlight: (highlight: {
    id?: string;
    title: string;
    coverUrl: string;
    storyIds: string[];
    mediaUrls: string[];
  }) => void;
  onDeleteHighlight: (highlightId: string) => void;
  onOpenSignIn: () => void;
  onOpenCreateAccount: () => void;
  onOpenSettings: () => void;
  connections: FollowConnection[];
  directoryUsers?: ShareRecipientUser[];
  onToggleFollow: (target: {
    username: string;
    fullName?: string;
    avatar?: string;
    isPrivate?: boolean;
  }) => void;
  onRemoveFollower: (targetUsername: string) => void;
  onLikePost?: (postId: string) => void;
  onToggleSavePost?: (postId: string) => void;
  onAddComment?: (postId: string, text: string) => void;
  onLikeReel?: (reelId: string) => void;
  onShareReelToFriends?: (
    reelId: string,
    recipients: string[],
    note?: string
  ) => Promise<{ ok: boolean; sentCount?: number; error?: string }>;
  onShareReelToStory?: (reel: ShareableReel) => Promise<{ ok: boolean; error?: string }>;
  onSharePost?: (post: Post) => void;
  onOpenProfile?: (username: string) => void;
  onOpenMessages?: () => void;
}

export default function ProfileTab({
  profile,
  posts,
  savedPosts,
  reels = [],
  stories,
  highlights,
  onUpdateProfile,
  onSaveHighlight,
  onDeleteHighlight,
  onOpenSignIn,
  onOpenCreateAccount,
  onOpenSettings,
  connections,
  directoryUsers = [],
  onToggleFollow,
  onRemoveFollower,
  onLikePost,
  onToggleSavePost,
  onAddComment,
  onLikeReel,
  onShareReelToFriends,
  onShareReelToStory,
  onSharePost,
  onOpenProfile,
  onOpenMessages
}: ProfileTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [isEditing, setIsEditing] = useState(false);

  // Local edit states
  const [editUsername, setEditUsername] = useState(profile?.username || '');
  const [editBio, setEditBio] = useState(profile?.bio || '');
  const [editWebsite, setEditWebsite] = useState(profile?.website || '');
  const [editAvatar, setEditAvatar] = useState(profile?.avatar || '');
  const [editError, setEditError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [selectedProfilePostId, setSelectedProfilePostId] = useState<string | null>(null);
  const [selectedReelId, setSelectedReelId] = useState<string | null>(null);
  const [postCommentText, setPostCommentText] = useState('');

  // Highlights state
  const [isHighlightEditorOpen, setIsHighlightEditorOpen] = useState(false);
  const [editingHighlightId, setEditingHighlightId] = useState<string | null>(null);
  const [highlightTitle, setHighlightTitle] = useState('');
  const [selectedStoryIds, setSelectedStoryIds] = useState<string[]>([]);
  const [legacyMediaUrls, setLegacyMediaUrls] = useState<string[]>([]);
  const [selectedCoverUrl, setSelectedCoverUrl] = useState('');

  const [viewingHighlightId, setViewingHighlightId] = useState<string | null>(null);
  const [viewerSlideIdx, setViewerSlideIdx] = useState(0);

  // Profile photo modal state
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [photoDraft, setPhotoDraft] = useState(profile?.avatar || '');
  const [photoError, setPhotoError] = useState('');
  const photoFileInputRef = useRef<HTMLInputElement>(null);
  const editPhotoFileInputRef = useRef<HTMLInputElement>(null);

  // Instagram-style followers / following modal state
  const [followModalTab, setFollowModalTab] = useState<'followers' | 'following' | null>(null);

  // Filter posts, stories, and reels belonging to current user
  const userPosts = useMemo(
    () => (profile ? posts.filter((p) => p.username.toLowerCase() === profile.username.toLowerCase()) : []),
    [profile, posts]
  );

  const userStories = useMemo(
    () => (profile ? stories.filter((s) => s.username.toLowerCase() === profile.username.toLowerCase()) : []),
    [profile, stories]
  );

  const playableReels = useMemo<PlayableReelItem[]>(() => {
    if (!profile) return [];
    const items: PlayableReelItem[] = reels
      .filter((r) => r.username.toLowerCase() === profile.username.toLowerCase())
      .map((r) => ({
        id: r.id,
        username: r.username,
        userAvatar: r.userAvatar || profile.avatar,
        mediaUrl: r.mediaUrl,
        caption: r.caption,
        likes: r.likes,
        likedByCurrentUser: r.likedByCurrentUser,
        commentsCount: r.commentsCount,
        musicTrack: r.musicTrack,
        authorIsPrivate: r.authorIsPrivate ?? Boolean(profile.isPrivate)
      }));
    const seenUrls = new Set(items.map((i) => i.mediaUrl));
    userPosts.forEach((p) => {
      if (isVideoPost(p) && !seenUrls.has(p.imageUrl)) {
        seenUrls.add(p.imageUrl);
        items.push({
          id: `vp_${p.id}`,
          username: p.username,
          userAvatar: p.userAvatar || profile.avatar,
          mediaUrl: p.imageUrl,
          caption: p.caption,
          likes: p.likes,
          likedByCurrentUser: p.likedByCurrentUser,
          commentsCount: p.comments.length,
          musicTrack: `${p.username} · Original audio`,
          isVideo: true,
          authorIsPrivate: p.authorIsPrivate ?? Boolean(profile.isPrivate)
        });
      }
    });
    return items;
  }, [profile, reels, userPosts]);

  const activeViewingHighlight = useMemo(
    () => highlights.find(hl => hl.id === viewingHighlightId) || null,
    [highlights, viewingHighlightId]
  );

  const activeHighlightSlides = useMemo(() => {
    if (!activeViewingHighlight || !profile) return [];
    const slides: Array<{ id: string; mediaUrl: string; username: string; userAvatar: string; timestamp: string }> = [];
    const seenUrls = new Set<string>();

    (activeViewingHighlight.mediaUrls || []).forEach((url, idx) => {
      if (!url || seenUrls.has(url)) return;
      seenUrls.add(url);
      slides.push({
        id: `media_${idx}`,
        mediaUrl: url,
        username: profile.username,
        userAvatar: profile.avatar,
        timestamp: activeViewingHighlight.createdAt
      });
    });

    activeViewingHighlight.storyIds.forEach((storyId) => {
      const story = userStories.find(s => s.id === storyId);
      if (!story || seenUrls.has(story.mediaUrl)) return;
      seenUrls.add(story.mediaUrl);
      slides.push({
        id: story.id,
        mediaUrl: story.mediaUrl,
        username: story.username,
        userAvatar: story.userAvatar,
        timestamp: story.timestamp
      });
    });

    return slides;
  }, [activeViewingHighlight, userStories, profile]);

  const handleOpenCreateHighlight = () => {
    setEditingHighlightId(null);
    setHighlightTitle('');
    setSelectedStoryIds([]);
    setLegacyMediaUrls([]);
    setSelectedCoverUrl('');
    setIsHighlightEditorOpen(true);
  };

  const handleOpenEditHighlight = (highlight: StoryHighlight) => {
    setViewingHighlightId(null);
    setEditingHighlightId(highlight.id);
    setHighlightTitle(highlight.title);
    const ownedIds = new Set(userStories.map((s) => s.id));
    setSelectedStoryIds(highlight.storyIds.filter((id) => ownedIds.has(id)));
    setLegacyMediaUrls(highlight.mediaUrls || []);
    setSelectedCoverUrl(highlight.coverUrl);
    setIsHighlightEditorOpen(true);
  };

  const handleToggleHighlightStory = (story: Story) => {
    setSelectedStoryIds(prev => {
      const exists = prev.includes(story.id);
      const next = exists ? prev.filter(id => id !== story.id) : [...prev, story.id];

      if (!exists && !selectedCoverUrl) {
        setSelectedCoverUrl(story.mediaUrl);
      } else if (exists && selectedCoverUrl === story.mediaUrl) {
        const fallbackStory = userStories.find(s => s.id === next[0]);
        setSelectedCoverUrl(fallbackStory?.mediaUrl || legacyMediaUrls[0] || '');
      }

      return next;
    });
  };

  const totalSelectedHighlightItems = selectedStoryIds.length + legacyMediaUrls.length;

  const handleConfirmSaveHighlight = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = highlightTitle.trim();
    if (!trimmedTitle || totalSelectedHighlightItems === 0) return;

    const ownedIds = new Set(userStories.map((s) => s.id));
    const ownedSelectedIds = selectedStoryIds.filter((id) => ownedIds.has(id));
    if (ownedSelectedIds.length === 0 && (!editingHighlightId || legacyMediaUrls.length === 0)) return;

    const firstSelectedStory = userStories.find(s => s.id === ownedSelectedIds[0]);
    const finalCover =
      selectedCoverUrl || firstSelectedStory?.mediaUrl || legacyMediaUrls[0] || '';

    onSaveHighlight({
      id: editingHighlightId || undefined,
      title: trimmedTitle,
      coverUrl: finalCover,
      storyIds: ownedSelectedIds,
      mediaUrls: editingHighlightId ? legacyMediaUrls : []
    });

    setIsHighlightEditorOpen(false);
    setEditingHighlightId(null);
  };

  const handleRemoveHighlight = (highlightId: string) => {
    onDeleteHighlight(highlightId);
    if (viewingHighlightId === highlightId) {
      setViewingHighlightId(null);
    }
    if (editingHighlightId === highlightId) {
      setIsHighlightEditorOpen(false);
      setEditingHighlightId(null);
    }
  };

  const handleOpenHighlightViewer = (highlightId: string) => {
    setViewingHighlightId(highlightId);
    setViewerSlideIdx(0);
  };

  const handleOpenPhotoModal = () => {
    if (!profile) return;
    setPhotoDraft(profile.avatar);
    setPhotoError('');
    setIsPhotoModalOpen(true);
  };

  const handlePhotoFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose a valid image file.');
      return;
    }
    setPhotoError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onResult(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePhotoModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    await onUpdateProfile({
      ...profile,
      avatar: photoDraft.trim()
    });
    setIsPhotoModalOpen(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || savingProfile) return;
    setEditError('');
    const cleanUsername = editUsername.trim().replace(/^@+/, '').toLowerCase();
    if (cleanUsername.length < 3 || cleanUsername.length > 24 || !/^[a-z0-9._]+$/i.test(cleanUsername)) {
      setEditError('Username must be 3 to 24 characters using letters, numbers, dots, or underscores.');
      return;
    }

    setSavingProfile(true);
    try {
      const result = await onUpdateProfile({
        ...profile,
        username: cleanUsername,
        fullName: cleanUsername,
        bio: editBio,
        website: editWebsite,
        avatar: editAvatar.trim()
      });
      if (result && result.ok === false) {
        setEditError(result.error || 'Could not update profile.');
        return;
      }
      setIsEditing(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const currentGridItems = useMemo(
    () =>
      activeSubTab === 'posts'
        ? userPosts
        : activeSubTab === 'saved'
          ? savedPosts
          : [],
    [activeSubTab, userPosts, savedPosts]
  );

  const selectedProfilePost = useMemo(() => {
    if (!selectedProfilePostId) return null;
    return (
      posts.find((p) => p.id === selectedProfilePostId) ||
      savedPosts.find((p) => p.id === selectedProfilePostId) ||
      null
    );
  }, [selectedProfilePostId, posts, savedPosts]);

  const selectedProfilePostIdx = useMemo(() => {
    if (!selectedProfilePostId) return -1;
    return currentGridItems.findIndex((p) => p.id === selectedProfilePostId);
  }, [currentGridItems, selectedProfilePostId]);

  if (!profile) {
    return (
      <div id="profile-signed-out-card" className="pb-24 pt-12 px-4 max-w-md mx-auto">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-5 shadow-sm">
          <div className="h-16 w-16 mx-auto rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
            <User className="h-7 w-7 text-zinc-500" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">Sign in to Chatmat</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Create your account or sign in to customize your profile, save highlights, and post to your feed.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenSignIn}
              id="profile-signin-btn"
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LogIn className="h-4 w-4" /> Sign In
            </button>
            <button
              type="button"
              onClick={onOpenCreateAccount}
              id="profile-create-account-btn"
              className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <UserPlus className="h-4 w-4" /> Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmitProfilePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfilePost || !postCommentText.trim()) return;
    onAddComment?.(selectedProfilePost.id, postCommentText.trim());
    setPostCommentText('');
  };

  return (
    <div id="profile-tab-container" className="pb-24 pt-4 px-4 max-w-4xl mx-auto space-y-8">
      {/* Profile Header Block */}
      <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-10 pb-6 border-b border-zinc-200 dark:border-zinc-800" id="profile-header-card">
        {/* Avatar */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={handleOpenPhotoModal}
            id="profile-avatar-btn"
            aria-label={profile.avatar ? 'Change profile photo' : 'Add profile photo'}
            className="relative group h-24 w-24 md:h-36 md:w-36 rounded-full overflow-hidden p-1 bg-gradient-to-tr from-purple-600 via-pink-500 to-orange-500 cursor-pointer focus:outline-none block"
          >
            <div className="h-full w-full rounded-full overflow-hidden border-2 border-white dark:border-black bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt={profile.username}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="text-3xl md:text-4xl font-bold text-zinc-600 dark:text-zinc-300">
                  {profile.username.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="absolute inset-1 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white gap-1">
              <Camera className="h-5 w-5" />
              <span className="text-[11px] font-bold">
                {profile.avatar ? 'Change' : 'Add Photo'}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={handleOpenPhotoModal}
            id="profile-change-photo-badge"
            aria-label="Upload profile photo"
            className="absolute -bottom-1 -right-1 h-10 w-10 rounded-full bg-purple-600 hover:bg-purple-500 text-white border-2 border-white dark:border-black flex items-center justify-center shadow-md cursor-pointer transition-colors"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        {/* Info & Stats */}
        <div className="flex-1 space-y-4 text-center md:text-left w-full" id="profile-details">
          <div className="flex flex-col md:flex-row md:items-center gap-3.5 justify-center md:justify-start">
            <div className="flex items-center justify-center md:justify-start gap-2">
              {profile.isPrivate && (
                <Lock className="h-4 w-4 text-zinc-700 dark:text-zinc-300 shrink-0" aria-label="Private account" />
              )}
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white" id="profile-username">
                @{profile.username}
              </h2>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1" id="profile-privacy-label">
                · {profile.isPrivate ? 'Private' : 'Public'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start">
              <button
                onClick={() => {
                  setEditUsername(profile.username);
                  setEditBio(profile.bio);
                  setEditWebsite(profile.website);
                  setEditAvatar(profile.avatar);
                  setEditError('');
                  setIsEditing(true);
                }}
                className="min-h-[44px] bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                id="profile-edit-trigger"
              >
                <Edit className="h-3.5 w-3.5" /> Edit Profile
              </button>
              {onOpenMessages && (
                <button
                  type="button"
                  onClick={onOpenMessages}
                  id="profile-messages-btn"
                  className="min-h-[44px] bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Message
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                id="profile-settings-btn"
                aria-label="Settings"
                title="Settings"
                className="min-h-[44px] min-w-[44px] bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 px-3 py-2 rounded-lg flex items-center justify-center cursor-pointer transition-colors"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="flex justify-around md:justify-start gap-8 py-1 border-y md:border-none border-zinc-100 dark:border-zinc-900" id="profile-stats">
            <div className="text-center md:text-left">
              <span className="font-bold text-zinc-900 dark:text-white block md:inline text-sm md:text-base mr-1 tabular-nums">{userPosts.length}</span>
              <span className="text-xs text-zinc-500">posts</span>
            </div>
            <button
              type="button"
              id="profile-followers-trigger"
              onClick={() => setFollowModalTab('followers')}
              className="text-center md:text-left cursor-pointer hover:opacity-75 transition-opacity focus:outline-none"
            >
              <span className="font-bold text-zinc-900 dark:text-white block md:inline text-sm md:text-base mr-1 tabular-nums">{profile.followersCount.toLocaleString()}</span>
              <span className="text-xs text-zinc-500">followers</span>
            </button>
            <button
              type="button"
              id="profile-following-trigger"
              onClick={() => setFollowModalTab('following')}
              className="text-center md:text-left cursor-pointer hover:opacity-75 transition-opacity focus:outline-none"
            >
              <span className="font-bold text-zinc-900 dark:text-white block md:inline text-sm md:text-base mr-1 tabular-nums">{profile.followingCount.toLocaleString()}</span>
              <span className="text-xs text-zinc-500">following</span>
            </button>
          </div>

          {/* Bio text */}
          <div className="space-y-1 text-xs md:text-sm text-zinc-800 dark:text-zinc-300" id="profile-bio-text">
            {profile.bio && <p className="whitespace-pre-line leading-relaxed">{profile.bio}</p>}
            {profile.website && (
              <a
                href={`https://${profile.website}`}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 dark:text-blue-400 font-semibold inline-flex items-center gap-1.5 hover:underline mt-1.5"
                id="profile-website-link"
              >
                <LinkIcon className="h-3.5 w-3.5" /> {profile.website}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Highlights Section */}
      <section id="profile-highlights-section" className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Highlights</h3>
          <span className="text-xs text-zinc-500 tabular-nums">{highlights.length}</span>
        </div>

        <div className="flex items-start gap-5 overflow-x-auto pb-2" id="profile-highlights-tray">
          {/* New Highlight Trigger */}
          <button
            type="button"
            onClick={handleOpenCreateHighlight}
            className="flex flex-col items-center gap-2 shrink-0 group cursor-pointer focus:outline-none"
            id="profile-new-highlight-circle"
          >
            <div className="h-16 w-16 md:h-20 md:w-20 rounded-full border-2 border-dashed border-zinc-300 dark:border-zinc-700 group-hover:border-zinc-500 dark:group-hover:border-zinc-500 bg-zinc-50 dark:bg-zinc-900/60 flex items-center justify-center transition-colors">
              <Plus className="h-6 w-6 text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
            </div>
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">New</span>
          </button>

          {/* Saved Highlights */}
          {highlights.map((hl) => {
            const itemCount = (hl.mediaUrls?.length || 0) + hl.storyIds.length;
            return (
              <div key={hl.id} className="flex flex-col items-center gap-1.5 shrink-0 group relative" id={`profile-highlight-item-${hl.id}`}>
                <button
                  type="button"
                  onClick={() => handleOpenHighlightViewer(hl.id)}
                  className="relative h-16 w-16 md:h-20 md:w-20 rounded-full p-[2.5px] bg-gradient-to-tr from-zinc-300 via-zinc-400 to-zinc-300 dark:from-zinc-700 dark:via-zinc-600 dark:to-zinc-700 hover:from-purple-500 hover:via-pink-500 hover:to-orange-400 transition-all cursor-pointer focus:outline-none"
                  aria-label={`Open highlight ${hl.title}`}
                >
                  <div className="h-full w-full rounded-full overflow-hidden border-2 border-white dark:border-black bg-zinc-100 dark:bg-zinc-900">
                    <img
                      src={hl.coverUrl}
                      alt={hl.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleOpenEditHighlight(hl)}
                  aria-label={`Edit highlight ${hl.title}`}
                  className="absolute -top-1 -right-1 h-7 w-7 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-sm cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                </button>

                <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 max-w-[76px] md:max-w-[88px] truncate text-center">
                  {hl.title}
                </span>
                <span className="text-[10px] text-zinc-500 tabular-nums -mt-1">
                  {itemCount} {itemCount === 1 ? 'photo' : 'photos'}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Tabs Switcher Grid */}
      <div className="flex border-t border-zinc-200 dark:border-zinc-800 justify-center" id="profile-grid-tabs">
        <button
          type="button"
          onClick={() => setActiveSubTab('posts')}
          className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-wider border-t-2 -mt-[2px] transition-colors cursor-pointer
            ${activeSubTab === 'posts' 
              ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400' 
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }
          `}
        >
          <Grid className="h-4 w-4" /> Posts ({userPosts.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('reels')}
          className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-wider border-t-2 -mt-[2px] transition-colors cursor-pointer
            ${activeSubTab === 'reels'
              ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }
          `}
        >
          <Film className="h-4 w-4" /> Reels ({playableReels.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('saved')}
          className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-wider border-t-2 -mt-[2px] transition-colors cursor-pointer
            ${activeSubTab === 'saved' 
              ? 'border-purple-600 text-purple-600 dark:text-purple-400 dark:border-purple-400' 
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }
          `}
        >
          <Bookmark className="h-4 w-4" /> Saved
        </button>
      </div>

      {/* Posts / Reels / Saved Showcase Grid */}
      {activeSubTab === 'reels' ? (
        playableReels.length === 0 ? (
          <div className="text-center py-20 text-zinc-400 text-xs border border-zinc-150 dark:border-zinc-900 rounded-2xl" id="profile-reels-empty">
            No reels or video posts yet. Share a video post to play it here!
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1 md:gap-3" id="profile-reels-grid">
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
                <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent text-white text-[11px] font-bold tabular-nums">
                  <span>❤️ {reel.likes.toLocaleString()}</span>
                </div>
              </button>
            ))}
          </div>
        )
      ) : currentGridItems.length === 0 ? (
        <div className="text-center py-20 text-zinc-400 text-xs border border-zinc-150 dark:border-zinc-900 rounded-2xl" id="profile-empty-indicator">
          No items published or saved under this section. Create some posts first!
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1 md:gap-3" id="profile-images-grid">
          {currentGridItems.map((post) => (
            <button
              type="button"
              key={post.id}
              onClick={() => {
                setSelectedProfilePostId(post.id);
                setPostCommentText('');
              }}
              className="relative aspect-square bg-zinc-100 dark:bg-zinc-900 cursor-pointer overflow-hidden rounded-md md:rounded-lg group text-left"
              id={`profile-grid-item-${post.id}`}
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
                  alt="Profile grid item" 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs md:text-sm font-bold gap-3 md:gap-5 z-10">
                <span>❤️ {post.likes}</span>
                <span>💬 {post.comments.length}</span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Grid Item Details Modal */}
      {selectedProfilePost && (
        <div 
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setSelectedProfilePostId(null)}
          id="profile-post-modal"
        >
          <div 
            className="bg-white dark:bg-zinc-950 rounded-2xl w-full max-w-3xl overflow-hidden flex flex-col md:flex-row max-h-[88vh] shadow-2xl border border-zinc-200 dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Left Photo or Video */}
            <div className="flex-1 bg-black flex items-center justify-center relative min-h-[260px]">
              {isVideoPost(selectedProfilePost) ? (
                <video
                  key={selectedProfilePost.id}
                  src={selectedProfilePost.imageUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="w-full h-full object-contain max-h-[50vh] md:max-h-[85vh]"
                />
              ) : (
                <img 
                  src={selectedProfilePost.imageUrl} 
                  alt="Full Post" 
                  className="w-full h-full object-contain max-h-[50vh] md:max-h-[85vh]"
                  referrerPolicy="no-referrer"
                />
              )}
              {selectedProfilePostIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedProfilePostId(currentGridItems[selectedProfilePostIdx - 1].id)}
                  aria-label="Previous post"
                  className="absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {selectedProfilePostIdx >= 0 && selectedProfilePostIdx < currentGridItems.length - 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedProfilePostId(currentGridItems[selectedProfilePostIdx + 1].id)}
                  aria-label="Next post"
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
              <button 
                type="button"
                onClick={() => setSelectedProfilePostId(null)}
                aria-label="Close post"
                className="md:hidden absolute top-4 right-4 bg-black/60 text-white rounded-full p-1.5 hover:bg-black/80 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Right Meta details */}
            <div className="w-full md:w-[310px] flex flex-col bg-white dark:bg-zinc-950 shrink-0">
              <div className="px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  {selectedProfilePost.userAvatar || profile.avatar ? (
                    <img
                      src={selectedProfilePost.userAvatar || profile.avatar}
                      alt={selectedProfilePost.username}
                      className="h-7 w-7 rounded-full object-cover shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="h-7 w-7 rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold shrink-0">
                      {selectedProfilePost.username.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="text-xs font-bold text-zinc-900 dark:text-white truncate">
                    @{selectedProfilePost.username}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProfilePostId(null)}
                  aria-label="Close post"
                  className="hidden md:block text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                {selectedProfilePost.caption && (
                  <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    <span className="font-bold mr-1 text-zinc-950 dark:text-white">
                      @{selectedProfilePost.username}
                    </span>
                    {selectedProfilePost.caption}
                  </p>
                )}

                {selectedProfilePost.comments.length > 0 && (
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-900 space-y-2.5">
                    {selectedProfilePost.comments.map((c) => (
                      <p key={c.id} className="text-zinc-800 dark:text-zinc-200">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProfilePostId(null);
                            onOpenProfile?.(c.username);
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
                      onClick={() => onLikePost?.(selectedProfilePost.id)}
                      aria-label="Like post"
                      className="cursor-pointer"
                    >
                      <Heart
                        className={`h-5 w-5 ${
                          selectedProfilePost.likedByCurrentUser
                            ? 'text-red-500 fill-red-500'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      />
                    </button>
                    <MessageCircle className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
                    {onSharePost && (
                      <button
                        type="button"
                        id="profile-post-share-btn"
                        onClick={() => onSharePost(selectedProfilePost)}
                        aria-label="Share post"
                        className="cursor-pointer text-zinc-700 dark:text-zinc-300 hover:text-zinc-500 dark:hover:text-zinc-400"
                      >
                        <Send className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSavePost?.(selectedProfilePost.id)}
                    aria-label="Save post"
                    className="cursor-pointer"
                  >
                    <Bookmark
                      className={`h-5 w-5 ${
                        selectedProfilePost.savedByCurrentUser
                          ? 'fill-zinc-900 text-zinc-900 dark:fill-white dark:text-white'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    />
                  </button>
                </div>
                <p className="text-xs font-bold text-zinc-900 dark:text-white tabular-nums">
                  {selectedProfilePost.likes.toLocaleString()} likes
                </p>
                <form onSubmit={handleSubmitProfilePostComment} className="flex gap-2">
                  <input
                    type="text"
                    value={postCommentText}
                    onChange={(e) => setPostCommentText(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full px-3 py-1.5 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    disabled={!postCommentText.trim()}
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

      {/* Edit Profile Overlay Modal */}
      {isEditing && (
        <div 
          id="profile-edit-modal"
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setIsEditing(false)}
        >
          <div 
            className="bg-white dark:bg-zinc-950 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
            id="profile-edit-form-card"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-150 dark:border-zinc-900 bg-zinc-50 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                disabled={savingProfile}
                className="text-xs font-bold text-zinc-500 hover:text-black dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <h3 className="text-xs font-bold text-zinc-900 dark:text-white">Edit Profile Details</h3>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingProfile}
                id="profile-edit-save-btn"
                className="text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 disabled:opacity-50 cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save'}
              </button>
            </div>

            {/* Fields Form */}
            <form onSubmit={handleSaveProfile} className="p-4 md:p-5 space-y-4 text-xs">
              {editError && (
                <div
                  role="alert"
                  id="profile-edit-error"
                  className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {editError}
                </div>
              )}

              {/* Profile photo preview & uploader */}
              <div className="space-y-2">
                <label className="font-bold text-zinc-600 dark:text-zinc-400 block">Profile Photo</label>
                <div className="flex items-center gap-3.5">
                  <div className="h-14 w-14 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                    {editAvatar ? (
                      <img
                        src={editAvatar}
                        alt="Profile preview"
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-base font-bold text-zinc-500">
                        {(editUsername || profile.username).charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      ref={editPhotoFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoFileChange(e, (url) => setEditAvatar(url))}
                    />
                    <button
                      type="button"
                      onClick={() => editPhotoFileInputRef.current?.click()}
                      className="min-h-[44px] px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload Photo
                    </button>
                    {editAvatar && (
                      <button
                        type="button"
                        onClick={() => setEditAvatar('')}
                        className="min-h-[44px] px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Unique Username */}
              <div className="space-y-1.5">
                <label htmlFor="profile-edit-username-input" className="font-bold text-zinc-600 dark:text-zinc-400 block">
                  Username
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-zinc-400">@</span>
                  <input 
                    id="profile-edit-username-input"
                    type="text"
                    maxLength={24}
                    required
                    value={editUsername}
                    onChange={(e) => {
                      const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '');
                      setEditUsername(cleaned);
                      if (editError) setEditError('');
                    }}
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg pl-7 pr-3 py-2.5 text-zinc-950 dark:text-white"
                  />
                </div>
                <p className="text-[11px] text-zinc-500">
                  Every account has a unique username. Two accounts cannot share the same username.
                </p>
              </div>

              {/* Bio */}
              <div className="space-y-1.5">
                <label className="font-bold text-zinc-600 dark:text-zinc-400">Biography / Bio</label>
                <textarea
                  rows={3}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-2.5 text-zinc-950 dark:text-white"
                />
              </div>

              {/* Website */}
              <div className="space-y-1.5">
                <label className="font-bold text-zinc-600 dark:text-zinc-400">Website</label>
                <input 
                  type="text"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-2.5 text-zinc-950 dark:text-white"
                />
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Highlight Modal */}
      {isHighlightEditorOpen && (
        <div
          id="highlight-editor-modal"
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setIsHighlightEditorOpen(false)}
        >
          <div
            className="bg-white dark:bg-zinc-950 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800 flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setIsHighlightEditorOpen(false)}
                className="min-h-[44px] px-2 text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                {editingHighlightId ? 'Edit Highlight' : 'New Highlight'}
              </h3>
              <button
                type="button"
                onClick={handleConfirmSaveHighlight}
                disabled={!highlightTitle.trim() || totalSelectedHighlightItems === 0}
                id="highlight-save-btn"
                className="min-h-[44px] px-2 text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {editingHighlightId ? 'Save' : 'Create'}
              </button>
            </div>

            <form onSubmit={handleConfirmSaveHighlight} className="p-4 md:p-5 space-y-5 overflow-y-auto">
              {/* Highlight Title */}
              <div className="space-y-1.5">
                <label htmlFor="highlight-title-input" className="text-xs font-bold text-zinc-700 dark:text-zinc-300 block">
                  Highlight Name
                </label>
                <input
                  id="highlight-title-input"
                  type="text"
                  maxLength={24}
                  placeholder="e.g. Studio, Travel, Favorites"
                  value={highlightTitle}
                  onChange={(e) => setHighlightTitle(e.target.value)}
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Choose From Your Stories */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                    Choose from Your Stories
                  </span>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {totalSelectedHighlightItems} selected
                  </span>
                </div>

                {userStories.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2.5" id="highlight-story-picker-grid">
                    {userStories.map((story) => {
                      const isSelected = selectedStoryIds.includes(story.id);
                      const isCover = isSelected && selectedCoverUrl === story.mediaUrl;
                      return (
                        <div
                          key={story.id}
                          className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all ${
                            isSelected
                              ? 'border-purple-600 dark:border-purple-400'
                              : 'border-zinc-200 dark:border-zinc-800 opacity-80 hover:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleHighlightStory(story)}
                            className="w-full h-full block cursor-pointer focus:outline-none"
                            aria-pressed={isSelected}
                            aria-label={`Toggle story by ${story.username}`}
                          >
                            <img
                              src={story.mediaUrl}
                              alt={story.username}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

                            <div
                              className={`absolute top-2 right-2 h-6 w-6 rounded-full flex items-center justify-center border ${
                                isSelected
                                  ? 'bg-purple-600 border-purple-400 text-white'
                                  : 'bg-black/40 border-white/60 text-transparent'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </div>

                            <div className="absolute bottom-2 left-2 right-2 text-left">
                              <p className="text-[11px] font-bold text-white truncate">@{story.username}</p>
                              <p className="text-[10px] text-zinc-300">{story.timestamp}</p>
                            </div>
                          </button>

                          {isSelected && (
                            <button
                              type="button"
                              onClick={() => setSelectedCoverUrl(story.mediaUrl)}
                              className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                isCover
                                  ? 'bg-white text-zinc-950'
                                  : 'bg-black/60 text-white hover:bg-black/80'
                              }`}
                            >
                              {isCover ? 'Cover' : 'Set cover'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-5 text-center text-xs text-zinc-500">
                    You don&apos;t have any stories yet. Share your own story first to add it to a highlight.
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800 gap-3">
                {editingHighlightId ? (
                  <button
                    type="button"
                    onClick={() => handleRemoveHighlight(editingHighlightId)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-1.5 cursor-pointer transition-colors"
                    id="highlight-delete-btn"
                  >
                    <Trash2 className="h-4 w-4" /> Remove Highlight
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500">Highlights appear on your profile</span>
                )}

                <button
                  type="submit"
                  disabled={!highlightTitle.trim() || totalSelectedHighlightItems === 0}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  {editingHighlightId ? 'Save Changes' : 'Add Highlight'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Highlight Viewer Modal */}
      {activeViewingHighlight && (
        <div
          id="highlight-viewer-modal"
          className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-0 md:p-6"
          onClick={() => setViewingHighlightId(null)}
        >
          <div
            className="relative w-full h-full md:max-w-md md:h-[85vh] bg-zinc-950 md:rounded-2xl overflow-hidden shadow-2xl flex flex-col border border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Progress Segments & Controls */}
            <div className="absolute top-0 left-0 right-0 z-20 p-3.5 bg-gradient-to-b from-black/80 via-black/40 to-transparent space-y-3">
              {activeHighlightSlides.length > 0 && (
                <div className="flex gap-1.5">
                  {activeHighlightSlides.map((s, idx) => (
                    <div key={s.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          idx <= viewerSlideIdx ? 'w-full bg-white' : 'w-0 bg-white'
                        }`}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={activeViewingHighlight.coverUrl}
                    alt={activeViewingHighlight.title}
                    className="h-9 w-9 rounded-full object-cover border border-white/40 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-white truncate">{activeViewingHighlight.title}</h4>
                    <p className="text-[11px] text-zinc-300">Highlight</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenEditHighlight(activeViewingHighlight)}
                    className="min-h-[44px] px-3 rounded-lg text-xs font-bold text-white bg-white/15 hover:bg-white/25 cursor-pointer transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveHighlight(activeViewingHighlight.id)}
                    aria-label="Delete highlight"
                    className="min-h-[44px] min-w-[44px] rounded-lg text-red-300 hover:text-red-200 hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewingHighlightId(null)}
                    aria-label="Close highlight viewer"
                    className="min-h-[44px] min-w-[44px] rounded-lg text-white hover:bg-white/15 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Active Slide Body */}
            {activeHighlightSlides.length > 0 ? (
              (() => {
                const safeIdx = Math.min(viewerSlideIdx, activeHighlightSlides.length - 1);
                const currentSlide = activeHighlightSlides[safeIdx];
                return (
                  <div className="relative flex-1 bg-black flex items-center justify-center">
                    <img
                      src={currentSlide.mediaUrl}
                      alt={currentSlide.username}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />

                    {safeIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => setViewerSlideIdx(safeIdx - 1)}
                        aria-label="Previous highlight item"
                        className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="h-5 w-5" />
                      </button>
                    )}

                    {safeIdx < activeHighlightSlides.length - 1 && (
                      <button
                        type="button"
                        onClick={() => setViewerSlideIdx(safeIdx + 1)}
                        aria-label="Next highlight item"
                        className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <ChevronRight className="h-5 w-5" />
                      </button>
                    )}

                    <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        {currentSlide.userAvatar ? (
                          <img
                            src={currentSlide.userAvatar}
                            alt={currentSlide.username}
                            className="h-8 w-8 rounded-full object-cover border border-white/40"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="h-8 w-8 rounded-full bg-zinc-800 border border-white/40 flex items-center justify-center text-xs font-bold text-white">
                            {currentSlide.username.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-bold text-white">@{currentSlide.username}</p>
                          <p className="text-[11px] text-zinc-300">{currentSlide.timestamp}</p>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-zinc-300 tabular-nums">
                        {safeIdx + 1} / {activeHighlightSlides.length}
                      </span>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <p className="text-sm font-medium text-zinc-300">No stories in this highlight yet.</p>
                <button
                  type="button"
                  onClick={() => handleOpenEditHighlight(activeViewingHighlight)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer"
                >
                  Add Stories
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Change Profile Photo Modal */}
      {isPhotoModalOpen && (
        <div
          id="profile-photo-modal"
          className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setIsPhotoModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-zinc-950 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setIsPhotoModalOpen(false)}
                className="min-h-[44px] px-2 text-xs font-bold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Profile Photo</h3>
              <button
                type="button"
                onClick={handleSavePhotoModal}
                id="profile-photo-save-btn"
                className="min-h-[44px] px-2 text-xs font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 cursor-pointer"
              >
                Save
              </button>
            </div>

            <form onSubmit={handleSavePhotoModal} className="p-5 space-y-5">
              {/* Live Circular Preview */}
              <div className="flex flex-col items-center gap-3">
                <div className="h-28 w-28 rounded-full overflow-hidden p-1 bg-gradient-to-tr from-purple-600 via-pink-500 to-orange-500">
                  <div className="h-full w-full rounded-full overflow-hidden border-2 border-white dark:border-black bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
                    {photoDraft ? (
                      <img
                        src={photoDraft}
                        alt="Profile photo preview"
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-3xl font-bold text-zinc-500">
                        {profile.username.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>

                <input
                  ref={photoFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  id="profile-photo-file-input"
                  onChange={(e) => handlePhotoFileChange(e, (url) => setPhotoDraft(url))}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => photoFileInputRef.current?.click()}
                    id="profile-photo-upload-btn"
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Upload className="h-4 w-4" /> Upload from Device
                  </button>
                  {photoDraft && (
                    <button
                      type="button"
                      onClick={() => setPhotoDraft('')}
                      id="profile-photo-remove-btn"
                      className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {photoError && (
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">{photoError}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold cursor-pointer transition-colors"
              >
                Save Profile Photo
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Instagram-style Followers & Following Modal */}
      <FollowListModal
        isOpen={followModalTab !== null}
        initialTab={followModalTab || 'followers'}
        username={profile.username}
        followersCount={profile.followersCount}
        followingCount={profile.followingCount}
        connections={connections}
        onClose={() => setFollowModalTab(null)}
        onToggleFollow={onToggleFollow}
        onRemoveFollower={onRemoveFollower}
        onOpenProfile={onOpenProfile}
      />

      {/* Profile Reel Player Modal */}
      {selectedReelId && playableReels.length > 0 && (
        <ReelPlayerModal
          items={playableReels}
          initialId={selectedReelId}
          onClose={() => setSelectedReelId(null)}
          onLike={(itemId) => {
            if (itemId.startsWith('vp_')) {
              onLikePost?.(itemId.slice(3));
            } else {
              onLikeReel?.(itemId);
            }
          }}
          onOpenProfile={onOpenProfile}
          connections={connections}
          directoryUsers={directoryUsers}
          currentUsername={profile.username}
          isSignedIn={true}
          onShareReelToFriends={onShareReelToFriends}
          onShareReelToStory={onShareReelToStory}
          onRequireSignIn={onOpenSignIn}
        />
      )}
    </div>
  );
}


