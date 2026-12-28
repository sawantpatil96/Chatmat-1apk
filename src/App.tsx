import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  User,
  Sun,
  Moon,
  UserPlus,
  Plus,
  LogIn,
  Settings,
  Users,
  Compass,
  Heart,
  X,
  Music
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import {
  Post,
  Story,
  Reel,
  Chat,
  Notification,
  UserProfile,
  Comment,
  Message,
  StoryHighlight,
  PublicAccountSummary,
  SuggestionItem,
  FollowConnection,
  VisitedUserProfileData,
  StoryViewerUser,
  SharedReelAttachment,
  SharedPostAttachment,
  ShareRecipientUser
} from './types';
import {
  INITIAL_POSTS,
  INITIAL_STORIES,
  INITIAL_REELS,
  INITIAL_CHATS,
  INITIAL_NOTIFICATIONS,
  INITIAL_HIGHLIGHTS
} from './mockData';

// Subcomponents
import Sidebar from './components/Sidebar';
import FeedPost from './components/FeedPost';
import StoryViewer, { UserStoryGroup, StoryInteractionPayload } from './components/StoryViewer';
import CreatePostPage from './components/CreatePostPage';
import AddStoryPage, { AddStoryPayload } from './components/AddStoryPage';
import ExploreGrid from './components/ExploreGrid';
import ReelsView from './components/ReelsView';
import DirectMessages from './components/DirectMessages';
import ProfileTab from './components/ProfileTab';
import CreateAccountScreen from './components/CreateAccountScreen';
import SettingsTab from './components/SettingsTab';
import UserProfilePage from './components/UserProfilePage';
import ReelPlayerModal, { PlayableReelItem } from './components/ReelPlayerModal';
import CallOverlay from './components/CallOverlay';
import { useChatCall } from './hooks/useChatCall';
import ShareReelSheet, { ShareableReel } from './components/ShareReelSheet';
import NotificationsTab from './components/NotificationsTab';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

const DEFAULT_CHATS_WITH_ASSISTANT: Chat[] = [
  ...INITIAL_CHATS,
  {
    id: 'ch_gemini',
    username: 'gemini_assistant',
    userAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&q=80',
    online: true,
    messages: []
  }
];

const DEFAULT_SUGGESTIONS: SuggestionItem[] = [
  { id: 'su1', username: 'vancouver_vibes', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=100&q=80', relation: 'Followed by clara_travels', followed: false },
  { id: 'su2', username: 'bakery_patisserie', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80', relation: 'Popular near you', followed: false },
  { id: 'su3', username: 'street_lens_nyc', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80', relation: 'Followed by lucas_lens', followed: false }
];

export default function App() {
  // Theme preference (persisted per user in SQLite accounts.dark_mode)
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<string>('home');

  // Session token held in memory + localStorage/sessionStorage (survives reloads & new tabs)
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      if (typeof window === 'undefined') return null;
      return (
        window.localStorage.getItem('chatmat_auth_token') ||
        window.sessionStorage.getItem('chatmat_auth_token')
      );
    } catch {
      return null;
    }
  });
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [accounts, setAccounts] = useState<PublicAccountSummary[]>([]);

  // Core datasets persisted in local SQLite via /api/*
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS);
  const [stories, setStories] = useState<Story[]>(INITIAL_STORIES);
  const [reels, setReels] = useState<Reel[]>(INITIAL_REELS);
  const [chats, setChats] = useState<Chat[]>(DEFAULT_CHATS_WITH_ASSISTANT);
  const [notifications, setNotifications] = useState<Notification[]>(INITIAL_NOTIFICATIONS);
  const [highlights, setHighlights] = useState<StoryHighlight[]>(INITIAL_HIGHLIGHTS);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>(DEFAULT_SUGGESTIONS);
  const [connections, setConnections] = useState<FollowConnection[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<ShareRecipientUser[]>([]);

  // Modal active states — open Sign In / Create Account screen immediately for brand-new visitors
  const [activeStoryUsername, setActiveStoryUsername] = useState<string | null>(null);
  const [addStoryDraft, setAddStoryDraft] = useState<{ mediaUrl?: string; caption?: string } | null>(null);
  const [createShareType, setCreateShareType] = useState<'post' | 'reel'>('post');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return false;
      const hasToken = Boolean(
        window.localStorage.getItem('chatmat_auth_token') ||
          window.sessionStorage.getItem('chatmat_auth_token')
      );
      const dismissed = window.sessionStorage.getItem('chatmat_auth_dismissed') === '1';
      return !hasToken && !dismissed;
    } catch {
      return true;
    }
  });
  const [authModalMode, setAuthModalMode] = useState<'signup' | 'signin'>('signin');
  const [deepLinkReelId, setDeepLinkReelId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('reel');
  });
  const [deepLinkPostId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('post');
  });
  const [dmSharedReel, setDmSharedReel] = useState<PlayableReelItem | null>(null);
  const [dmSharedPost, setDmSharedPost] = useState<Post | null>(null);
  const [sharePostTarget, setSharePostTarget] = useState<Post | null>(null);

  // Visited user profile state (clicking any username)
  const [previousTab, setPreviousTab] = useState<string>('home');
  const [visitedProfile, setVisitedProfile] = useState<VisitedUserProfileData | null>(null);
  const [visitedProfileLoading, setVisitedProfileLoading] = useState(false);
  const [visitedProfileError, setVisitedProfileError] = useState('');
  const [directChatTarget, setDirectChatTarget] = useState<{ chatId: string; nonce: number } | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const handleOpenUserProfile = async (rawUsername: string) => {
    const cleanUsername = rawUsername.trim().replace(/^@+/, '');
    if (!cleanUsername) return;

    if (currentUser && cleanUsername.toLowerCase() === currentUser.username.toLowerCase()) {
      setActiveStoryUsername(null);
      setActiveTab('profile');
      return;
    }

    if (activeTab !== 'user-profile') {
      setPreviousTab(activeTab);
    }
    setActiveStoryUsername(null);
    setActiveTab('user-profile');
    setVisitedProfileLoading(true);
    setVisitedProfileError('');

    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch(`/api/users/${encodeURIComponent(cleanUsername)}`, { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.user) {
        setVisitedProfile(null);
        setVisitedProfileError(data.error || 'User profile could not be loaded.');
        return;
      }
      setVisitedProfile(data.user);
    } catch {
      setVisitedProfile(null);
      setVisitedProfileError('Network error loading user profile.');
    } finally {
      setVisitedProfileLoading(false);
    }
  };

  const openLoginModal = () => {
    setAuthModalMode('signin');
    setIsAuthModalOpen(true);
  };

  const openSignupModal = () => {
    setAuthModalMode('signup');
    setIsAuthModalOpen(true);
  };

  const {
    onlineUsers,
    callState,
    localStream,
    remoteStream,
    callBannerError,
    dismissCallBannerError,
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleSpeaker,
    toggleMinimized
  } = useChatCall({
    currentUser,
    authToken,
    onRequireSignIn: openLoginModal,
    onCallMessageLogged: (chatId, msg) => {
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== chatId) return c;
          if (c.messages.some((existing) => existing.id === msg.id)) return c;
          return { ...c, messages: [...c.messages, msg] };
        })
      );
    }
  });

  const openAddStoryPage = (draft?: { mediaUrl?: string; caption?: string }) => {
    if (activeTab !== 'add-story' && activeTab !== 'create-post') {
      setPreviousTab(activeTab);
    }
    setActiveStoryUsername(null);
    setAddStoryDraft(draft || null);
    setActiveTab('add-story');
  };

  const openCreatePostPage = (shareType: 'post' | 'reel' = 'post') => {
    if (activeTab !== 'create-post' && activeTab !== 'add-story') {
      setPreviousTab(activeTab);
    }
    setActiveStoryUsername(null);
    setCreateShareType(shareType);
    setActiveTab('create-post');
  };

  // Sync theme class
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Clear legacy localStorage application data keys and load state from SQLite
  useEffect(() => {
    const legacyKeys = [
      'chatmat_dark_mode',
      'instagram_dark_mode',
      'chatmat_profile',
      'instagram_profile',
      'chatmat_posts',
      'instagram_posts',
      'chatmat_stories',
      'instagram_stories',
      'chatmat_reels',
      'instagram_reels',
      'chatmat_chats',
      'instagram_chats',
      'chatmat_notifications',
      'instagram_notifications',
      'chatmat_highlights',
      'chatmat_accounts'
    ];
    legacyKeys.forEach((key) => localStorage.removeItem(key));

    let cancelled = false;
    const saveSessionToken = (tok: string | null) => {
      try {
        if (tok) {
          window.localStorage.setItem('chatmat_auth_token', tok);
          window.sessionStorage.setItem('chatmat_auth_token', tok);
          window.localStorage.removeItem('chatmat_signed_out');
          window.sessionStorage.removeItem('chatmat_signed_out');
          window.sessionStorage.removeItem('chatmat_auth_dismissed');
        } else {
          window.localStorage.removeItem('chatmat_auth_token');
          window.sessionStorage.removeItem('chatmat_auth_token');
        }
      } catch {
        // ignore storage errors
      }
    };

    const bootstrapApp = async () => {
      let storedToken: string | null = null;
      let isSignedOutFlag = false;
      let isDismissedFlag = false;
      try {
        storedToken =
          window.localStorage.getItem('chatmat_auth_token') ||
          window.sessionStorage.getItem('chatmat_auth_token');
        isSignedOutFlag =
          window.localStorage.getItem('chatmat_signed_out') === '1' ||
          window.sessionStorage.getItem('chatmat_signed_out') === '1';
        isDismissedFlag = window.sessionStorage.getItem('chatmat_auth_dismissed') === '1';
      } catch {
        // ignore storage errors
      }

      const headers: Record<string, string> = {};
      if (storedToken && !isSignedOutFlag) {
        headers.Authorization = `Bearer ${storedToken}`;
      }
      if (isSignedOutFlag) {
        headers['X-Chatmat-Signed-Out'] = '1';
      }

      const res = await fetch('/api/bootstrap', { headers });
      if (!res.ok) return;
      let data = await res.json();

      // If stored token came from an expired/reset database container, clear stale token and fetch fresh bootstrap once
      if (storedToken && !isSignedOutFlag && !data.currentUser && !data.token) {
        saveSessionToken(null);
        setAuthToken(null);
        const retryRes = await fetch('/api/bootstrap');
        if (retryRes.ok) {
          data = await retryRes.json();
        }
      }

      if (!data || cancelled) return;
      if (data.token) {
        setAuthToken(data.token);
        saveSessionToken(data.token);
      } else if (storedToken && data.currentUser) {
        setAuthToken(storedToken);
      }
      setCurrentUser(data.currentUser || null);
      if (data.currentUser) {
        setIsAuthModalOpen(false);
        if (typeof data.currentUser.darkMode === 'boolean') {
          setDarkMode(data.currentUser.darkMode);
        }
      } else if (!isDismissedFlag) {
        setAuthModalMode('signin');
        setIsAuthModalOpen(true);
      }
      if (Array.isArray(data.accounts)) setAccounts(data.accounts);
      if (Array.isArray(data.posts)) setPosts(data.posts);
      if (Array.isArray(data.stories)) setStories(data.stories);
      if (Array.isArray(data.reels)) setReels(data.reels);
      if (Array.isArray(data.chats)) setChats(data.chats);
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      if (Array.isArray(data.highlights)) setHighlights(data.highlights);
      if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions);
      if (Array.isArray(data.connections)) setConnections(data.connections);
      if (Array.isArray(data.directoryUsers)) setDirectoryUsers(data.directoryUsers);
      if (deepLinkReelId && Array.isArray(data.reels) && data.reels.some((r: Reel) => r.id === deepLinkReelId)) {
        setActiveTab('reels');
      } else if (deepLinkPostId && Array.isArray(data.posts)) {
        const linkedPost = data.posts.find((p: Post) => p.id === deepLinkPostId);
        if (linkedPost) {
          setDmSharedPost(linkedPost);
        }
      }
    };

    bootstrapApp().catch((err) => {
      console.error('Failed to bootstrap state from SQLite:', err);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const authHeaders = (extra?: Record<string, string>): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...extra
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    return headers;
  };

  useEffect(() => {
    if (activeTab !== 'notifications' || !currentUser) return;
    let cancelled = false;
    fetch('/api/notifications', {
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
        }
      })
      .catch((err) => console.error('Failed to refresh notifications:', err));
    return () => {
      cancelled = true;
    };
  }, [activeTab, authToken, currentUser?.username]);

  const handleToggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (currentUser) {
      setCurrentUser((u) => (u ? { ...u, darkMode: next } : null));
      fetch('/api/profile', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ darkMode: next })
      }).catch((err) => console.error('Failed to persist dark mode preference:', err));
    }
  };

  // Like / Unlike Post
  const handleLikePost = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id === postId) {
          const liked = !post.likedByCurrentUser;
          return {
            ...post,
            likedByCurrentUser: liked,
            likes: Math.max(0, liked ? post.likes + 1 : post.likes - 1)
          };
        }
        return post;
      })
    );

    fetch(`/api/posts/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
      headers: authHeaders()
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? { ...post, likes: data.likes, likedByCurrentUser: data.likedByCurrentUser }
              : post
          )
        );
      })
      .catch((err) => console.error('Failed to persist post like:', err));
  };

  // Save / Unsave Post
  const handleToggleSavePost = (postId: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, savedByCurrentUser: !post.savedByCurrentUser } : post
      )
    );

    fetch(`/api/posts/${encodeURIComponent(postId)}/save`, {
      method: 'POST',
      headers: authHeaders()
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || typeof data.savedByCurrentUser !== 'boolean') return;
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId ? { ...post, savedByCurrentUser: data.savedByCurrentUser } : post
          )
        );
      })
      .catch((err) => console.error('Failed to persist post save:', err));
  };

  // Add Comment
  const handleAddComment = async (postId: string, commentText: string) => {
    const tempId = `c_tmp_${Date.now()}`;
    const optimisticComment: Comment = {
      id: tempId,
      username: currentUser?.username || 'guest',
      userAvatar: currentUser?.avatar || '',
      text: commentText,
      timestamp: 'Just now',
      likeCount: 0,
      liked: false
    };

    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId ? { ...post, comments: [...post.comments, optimisticComment] } : post
      )
    );

    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/comments`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ text: commentText })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.comment) {
          setPosts((prev) =>
            prev.map((post) =>
              post.id === postId
                ? {
                    ...post,
                    comments: post.comments.map((c) => (c.id === tempId ? data.comment : c))
                  }
                : post
            )
          );
        }
      }
    } catch (err) {
      console.error('Failed to persist comment:', err);
    }
  };

  // Like Comment
  const handleLikeComment = (postId: string, commentId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id === postId) {
          return {
            ...post,
            comments: post.comments.map((c) => {
              if (c.id === commentId) {
                const liked = !c.liked;
                return {
                  ...c,
                  liked,
                  likeCount: Math.max(0, liked ? c.likeCount + 1 : c.likeCount - 1)
                };
              }
              return c;
            })
          };
        }
        return post;
      })
    );

    fetch(`/api/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}/like`, {
      method: 'POST',
      headers: authHeaders()
    }).catch((err) => console.error('Failed to persist comment like:', err));
  };

  // Story click viewed status tracker
  const handleStoryViewed = (storyId: string) => {
    setStories((prev) => {
      const target = prev.find((s) => s.id === storyId);
      if (!target || target.viewed) return prev;
      return prev.map((story) => (story.id === storyId ? { ...story, viewed: true } : story));
    });

    fetch(`/api/stories/${encodeURIComponent(storyId)}/view`, {
      method: 'POST',
      headers: authHeaders()
    }).catch((err) =>
      console.error('Failed to persist story view:', err)
    );
  };

  const handleFetchStoryViewers = async (
    storyId: string
  ): Promise<{ viewers: StoryViewerUser[]; error?: string }> => {
    try {
      const res = await fetch(`/api/stories/${encodeURIComponent(storyId)}/viewers`, {
        headers: authHeaders()
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { viewers: [], error: data.error || 'Could not load story viewers.' };
      }
      const viewers: StoryViewerUser[] = Array.isArray(data.viewers) ? data.viewers : [];
      setStories((prev) =>
        prev.map((s) =>
          s.id === storyId
            ? {
                ...s,
                viewersCount: viewers.length,
                viewerPreviews: viewers.slice(0, 3).map((v) => ({
                  username: v.username,
                  userAvatar: v.userAvatar
                }))
              }
            : s
        )
      );
      return { viewers };
    } catch (err) {
      console.error('Failed to load story viewers:', err);
      return { viewers: [], error: 'Network error while loading viewers.' };
    }
  };

  // Publish newly composed post or reel (shared with followers & following only)
  const handlePostCreated = async (postData: {
    shareType: 'post' | 'reel';
    imageUrl: string;
    mediaType: 'image' | 'video';
    caption: string;
    location: string;
    tags: string[];
    musicTrack?: string;
    customFilterSettings: any;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      if (postData.shareType === 'reel') {
        const res = await fetch('/api/reels', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            mediaUrl: postData.imageUrl,
            caption: postData.caption,
            musicTrack: postData.musicTrack
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.reel) {
          setReels((prev) => [data.reel, ...prev]);
          setActiveTab('reels');
          return { ok: true };
        }
        return { ok: false, error: data.error || 'Could not share reel.' };
      }

      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(postData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        setPosts((prev) => [data.post, ...prev]);
        setCurrentUser((prev) => (prev ? { ...prev, postsCount: prev.postsCount + 1 } : null));
        setActiveTab('home');
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Could not share post.' };
    } catch (err) {
      console.error('Failed to persist new post or reel:', err);
      return { ok: false, error: `Network error sharing ${postData.shareType}.` };
    }
  };

  // Direct messaging & Snapchat-style action handlers
  const handleSendMessage = async (
    chatId: string,
    text: string,
    sender: 'me' | 'them',
    snapData?: {
      type?: 'text' | 'snap';
      snapImageUrl?: string;
      snapCaption?: string;
      snapDuration?: number;
      snapStatus?: 'unopened' | 'opened' | 'replayed';
    }
  ) => {
    const tempId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const optimisticMessage: Message = {
      id: tempId,
      text,
      sender,
      timestamp,
      seen: sender === 'me' ? false : true,
      ...snapData
    };

    setChats((prev) =>
      prev.map((chat) =>
        chat.id === chatId ? { ...chat, messages: [...chat.messages, optimisticMessage] } : chat
      )
    );

    try {
      const res = await fetch(`/api/chats/${encodeURIComponent(chatId)}/messages`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          id: tempId,
          text,
          sender,
          timestamp,
          ...snapData
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.message) {
          setChats((prev) =>
            prev.map((chat) =>
              chat.id === chatId
                ? {
                    ...chat,
                    messages: chat.messages.map((m) => (m.id === tempId ? data.message : m))
                  }
                : chat
            )
          );
        }
      }
    } catch (err) {
      console.error('Failed to persist chat message:', err);
    }
  };

  const handleToggleSaveMessage = (chatId: string, messageId: string) => {
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              messages: chat.messages.map((m) => (m.id === messageId ? { ...m, saved: !m.saved } : m))
            }
          : chat
      )
    );

    fetch(
      `/api/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/toggle-save`,
      { method: 'POST', headers: authHeaders() }
    ).catch((err) => console.error('Failed to persist saved message state:', err));
  };

  const handleOpenSnap = (chatId: string, messageId: string, nextStatus: 'opened' | 'replayed') => {
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              messages: chat.messages.map((m) =>
                m.id === messageId ? { ...m, snapStatus: nextStatus } : m
              )
            }
          : chat
      )
    );

    fetch(
      `/api/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/snap-status`,
      {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ snapStatus: nextStatus })
      }
    ).catch((err) => console.error('Failed to persist snap status:', err));
  };

  const handleClearUnsaved = (chatId: string) => {
    setChats((prev) =>
      prev.map((chat) =>
        chat.id === chatId
          ? {
              ...chat,
              messages: chat.messages.filter(
                (m) => m.saved || (m.type === 'snap' && m.snapStatus === 'unopened')
              )
            }
          : chat
      )
    );

    fetch(`/api/chats/${encodeURIComponent(chatId)}/clear-unsaved`, {
      method: 'POST',
      headers: authHeaders()
    }).catch((err) =>
      console.error('Failed to clear unsaved messages:', err)
    );
  };

  const handleSetTypingStatus = (chatId: string, typing: boolean) => {
    setChats((prev) => prev.map((chat) => (chat.id === chatId ? { ...chat, typing } : chat)));
  };

  const handleMarkOutgoingSeen = (chatId: string) => {
    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id === chatId) {
          const hasUnseen = chat.messages.some((m) => m.sender === 'me' && !m.seen);
          if (!hasUnseen) return chat;
          return {
            ...chat,
            messages: chat.messages.map((m) =>
              m.sender === 'me' && !m.seen ? { ...m, seen: true } : m
            )
          };
        }
        return chat;
      })
    );

    fetch(`/api/chats/${encodeURIComponent(chatId)}/mark-seen`, {
      method: 'POST',
      headers: authHeaders()
    }).catch((err) =>
      console.error('Failed to persist seen status:', err)
    );
  };

  const handleOpenFriendChat = async (friend: {
    username: string;
    avatar?: string;
  }): Promise<Chat | null> => {
    const cleanUsername = friend.username.trim().replace(/^@+/, '');
    if (!cleanUsername) return null;
    const existing = chats.find(
      (c) => c.username.toLowerCase() === cleanUsername.toLowerCase()
    );
    if (existing) return existing;

    if (!currentUser || !authToken) {
      openLoginModal();
      return null;
    }

    try {
      const res = await fetch('/api/chats/open', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          username: cleanUsername,
          avatar: friend.avatar || ''
        })
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.chat) {
        const opened = data.chat as Chat;
        setChats((prev) =>
          prev.some((c) => c.id === opened.id || c.username.toLowerCase() === opened.username.toLowerCase())
            ? prev
            : [...prev, opened]
        );
        return opened;
      }
    } catch (err) {
      console.error('Failed to open friend chat:', err);
    }
    return null;
  };

  const handleMessageUserFromProfile = async (target: { username: string; avatar?: string }) => {
    const opened = await handleOpenFriendChat(target);
    if (opened) {
      setDirectChatTarget({ chatId: opened.id, nonce: Date.now() });
      setActiveTab('messages');
    }
  };

  // Reels interactions
  const handleLikeReel = (reelId: string) => {
    setReels((prev) =>
      prev.map((reel) => {
        if (reel.id === reelId) {
          const liked = !reel.likedByCurrentUser;
          return {
            ...reel,
            likedByCurrentUser: liked,
            likes: Math.max(0, liked ? reel.likes + 1 : reel.likes - 1)
          };
        }
        return reel;
      })
    );

    fetch(`/api/reels/${encodeURIComponent(reelId)}/like`, {
      method: 'POST',
      headers: authHeaders()
    }).catch((err) =>
      console.error('Failed to persist reel like:', err)
    );
  };

  const handleShareReelToFriends = async (
    reelId: string,
    recipients: string[],
    note?: string
  ): Promise<{ ok: boolean; sentCount?: number; error?: string }> => {
    try {
      const res = await fetch(`/api/reels/${encodeURIComponent(reelId)}/share`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ recipients, note })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not share reel.' };
      }
      if (Array.isArray(data.chats)) {
        setChats(data.chats);
      }
      return { ok: true, sentCount: data.sentCount };
    } catch (err) {
      console.error('Failed to share reel to friends:', err);
      return { ok: false, error: 'Network error sharing reel.' };
    }
  };

  const handleShareReelToStory = async (
    reel: ShareableReel
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const storyCaption = reel.caption
        ? `Shared @${reel.username}'s reel: ${reel.caption}`
        : `Shared @${reel.username}'s reel`;
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          mediaUrl: reel.mediaUrl,
          caption: storyCaption
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.story) {
        return { ok: false, error: data.error || 'Could not add reel to story.' };
      }
      setStories((prev) => [data.story, ...prev]);
      return { ok: true };
    } catch (err) {
      console.error('Failed to share reel to story:', err);
      return { ok: false, error: 'Network error adding reel to story.' };
    }
  };

  const handleSharePostToFriends = async (
    postId: string,
    recipients: string[],
    note?: string
  ): Promise<{ ok: boolean; sentCount?: number; error?: string }> => {
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(postId)}/share`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ recipients, note })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not share post.' };
      }
      if (Array.isArray(data.chats)) {
        setChats(data.chats);
      }
      return { ok: true, sentCount: data.sentCount };
    } catch (err) {
      console.error('Failed to share post to friends:', err);
      return { ok: false, error: 'Network error sharing post.' };
    }
  };

  const handleSharePostToStory = async (
    item: ShareableReel
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const storyCaption = item.caption
        ? `Shared @${item.username}'s post: ${item.caption}`
        : `Shared @${item.username}'s post`;
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          mediaUrl: item.mediaUrl,
          caption: storyCaption
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.story) {
        return { ok: false, error: data.error || 'Could not add post to story.' };
      }
      setStories((prev) => [data.story, ...prev]);
      return { ok: true };
    } catch (err) {
      console.error('Failed to share post to story:', err);
      return { ok: false, error: 'Network error adding post to story.' };
    }
  };

  // Follow Suggestions toggler
  const handleToggleSuggestFollow = (id: string) => {
    setSuggestions((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const followed = !s.followed;
          setCurrentUser((u) =>
            u ? { ...u, followingCount: Math.max(0, u.followingCount + (followed ? 1 : -1)) } : null
          );
          return { ...s, followed };
        }
        return s;
      })
    );

    fetch(`/api/suggestions/${encodeURIComponent(id)}/follow-toggle`, {
      method: 'POST',
      headers: authHeaders()
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (Array.isArray(data.reels)) setReels(data.reels);
        if (!data.connection) return;
        const conn: FollowConnection = data.connection;
        setConnections((prev) => {
          const exists = prev.some((c) => c.username.toLowerCase() === conn.username.toLowerCase());
          return exists
            ? prev.map((c) => (c.username.toLowerCase() === conn.username.toLowerCase() ? conn : c))
            : [conn, ...prev];
        });
      })
      .catch((err) => console.error('Failed to persist suggestion follow:', err));
  };

  // Notification action toggles
  const handleFollowBackToggle = (notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => {
        if (n.id === notifId) {
          const followingBack = !n.isFollowingBack;
          setCurrentUser((u) =>
            u ? { ...u, followingCount: Math.max(0, u.followingCount + (followingBack ? 1 : -1)) } : null
          );
          return { ...n, isFollowingBack: followingBack };
        }
        return n;
      })
    );

    fetch(`/api/notifications/${encodeURIComponent(notifId)}/follow-toggle`, {
      method: 'POST',
      headers: authHeaders()
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (Array.isArray(data.reels)) setReels(data.reels);
        if (!data.connection) return;
        const conn: FollowConnection = data.connection;
        setConnections((prev) => {
          const exists = prev.some((c) => c.username.toLowerCase() === conn.username.toLowerCase());
          return exists
            ? prev.map((c) => (c.username.toLowerCase() === conn.username.toLowerCase() ? conn : c))
            : [conn, ...prev];
        });
      })
      .catch((err) => console.error('Failed to persist notification follow toggle:', err));
  };

  const handleMarkNotificationsRead = (notifId?: string) => {
    setNotifications((prev) =>
      prev.map((n) => (!notifId || n.id === notifId ? { ...n, read: true } : n))
    );
    if (!currentUser) return;
    fetch('/api/notifications/mark-read', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(notifId ? { notificationId: notifId } : {})
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
        }
      })
      .catch((err) => console.error('Failed to mark notifications as read:', err));
  };

  const handleOpenNotificationTarget = (n: Notification) => {
    if (!n.read) {
      handleMarkNotificationsRead(n.id);
    }
    if (n.reelId) {
      const matchedReel = reels.find((r) => r.id === n.reelId);
      if (matchedReel) {
        setDmSharedReel(matchedReel);
        return;
      }
      if (n.postImage) {
        setDmSharedReel({
          id: n.reelId,
          username: n.username,
          userAvatar: n.userAvatar,
          mediaUrl: n.postImage,
          caption: n.text,
          likes: 0,
          likedByCurrentUser: false,
          commentsCount: 0,
          musicTrack: `Original Audio - @${n.username}`
        });
        return;
      }
    }
    if (n.postId) {
      const matchedPost = posts.find((p) => p.id === n.postId);
      if (matchedPost) {
        setDmSharedPost(matchedPost);
        return;
      }
    }
    if (n.postImage) {
      const byImage = posts.find((p) => p.imageUrl === n.postImage);
      if (byImage) {
        setDmSharedPost(byImage);
        return;
      }
    }
    handleOpenUserProfile(n.username);
  };

  // Profile Followers / Following modal actions
  const handleToggleFollowConnection = async (target: {
    username: string;
    fullName?: string;
    avatar?: string;
    isPrivate?: boolean;
  }) => {
    if (!currentUser) return;
    const key = target.username.toLowerCase();
    const existing = connections.find((c) => c.username.toLowerCase() === key);
    const nextFollowing = existing ? !existing.isFollowing : true;

    setConnections((prev) =>
      existing
        ? prev.map((c) => (c.username.toLowerCase() === key ? { ...c, isFollowing: nextFollowing } : c))
        : [
            {
              id: `conn_tmp_${Date.now()}`,
              username: target.username,
              fullName: target.fullName || target.username,
              avatar: target.avatar || '',
              isFollower: false,
              isFollowing: nextFollowing,
              isPrivate: target.isPrivate
            },
            ...prev
          ]
    );
    setCurrentUser((u) =>
      u ? { ...u, followingCount: Math.max(0, u.followingCount + (nextFollowing ? 1 : -1)) } : null
    );
    setSuggestions((prev) =>
      prev.map((s) => (s.username.toLowerCase() === key ? { ...s, followed: nextFollowing } : s))
    );
    setNotifications((prev) =>
      prev.map((n) =>
        n.type === 'follow' && n.username.toLowerCase() === key
          ? { ...n, isFollowingBack: nextFollowing }
          : n
      )
    );

    try {
      const res = await fetch('/api/connections/toggle-follow', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(target)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.connection) {
          setConnections((prev) =>
            prev.map((c) =>
              c.username.toLowerCase() === key ? data.connection : c
            )
          );
        }
        if (typeof data.followingCount === 'number') {
          setCurrentUser((u) => (u ? { ...u, followingCount: data.followingCount } : null));
        }
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (Array.isArray(data.reels)) setReels(data.reels);
        if (visitedProfile && visitedProfile.username.toLowerCase() === key) {
          const refreshHeaders: Record<string, string> = {};
          if (authToken) refreshHeaders.Authorization = `Bearer ${authToken}`;
          const profileRes = await fetch(
            `/api/users/${encodeURIComponent(visitedProfile.username)}`,
            { headers: refreshHeaders }
          );
          if (profileRes.ok) {
            const refreshed = await profileRes.json();
            if (refreshed.user) setVisitedProfile(refreshed.user);
          }
        }
      }
    } catch (err) {
      console.error('Failed to toggle follow:', err);
    }
  };

  const handleRemoveFollower = async (targetUsername: string) => {
    if (!currentUser) return;
    const key = targetUsername.toLowerCase();

    setConnections((prev) =>
      prev
        .map((c) => (c.username.toLowerCase() === key ? { ...c, isFollower: false } : c))
        .filter((c) => c.isFollower || c.isFollowing)
    );
    setCurrentUser((u) =>
      u ? { ...u, followersCount: Math.max(0, u.followersCount - 1) } : null
    );

    try {
      const res = await fetch('/api/connections/remove-follower', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ username: targetUsername })
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.followersCount === 'number') {
          setCurrentUser((u) => (u ? { ...u, followersCount: data.followersCount } : null));
        }
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (Array.isArray(data.reels)) setReels(data.reels);
      }
    } catch (err) {
      console.error('Failed to remove follower:', err);
    }
  };

  // Explore Repost Spotlight Pin to Feed
  const handleAddPostToFeedFromExplore = async (explorePost: any) => {
    try {
      const res = await fetch('/api/posts/from-explore', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(explorePost)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.post) {
          setPosts((prev) => [data.post, ...prev]);
          setActiveTab('home');
          return;
        }
      }
    } catch (err) {
      console.error('Failed to pin explore post:', err);
    }
  };

  // Profile Edit (validates unique username server-side before applying changes)
  const handleUpdateProfile = async (
    updatedProfile: UserProfile
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) return { ok: false, error: 'Please sign in first.' };
    const previousAvatar = currentUser.avatar;
    const previousUsername = currentUser.username;

    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          username: updatedProfile.username,
          bio: updatedProfile.bio,
          website: updatedProfile.website,
          avatar: updatedProfile.avatar
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.profile) {
        return { ok: false, error: data.error || 'Could not update profile details.' };
      }

      const nextProfile: UserProfile = data.profile;
      const nextUsername = nextProfile.username;

      setCurrentUser(nextProfile);
      setAccounts((prev) =>
        prev.map((acc) =>
          acc.username.toLowerCase() === previousUsername.toLowerCase()
            ? { ...acc, username: nextUsername, avatar: nextProfile.avatar }
            : acc
        )
      );

      setStories((prev) =>
        prev.map((story) =>
          story.username.toLowerCase() === previousUsername.toLowerCase()
            ? {
                ...story,
                username: nextUsername,
                fullName: nextUsername,
                userAvatar:
                  nextProfile.avatar !== previousAvatar ? nextProfile.avatar : story.userAvatar
              }
            : story
        )
      );

      setReels((prev) =>
        prev.map((reel) =>
          reel.username.toLowerCase() === previousUsername.toLowerCase()
            ? {
                ...reel,
                username: nextUsername,
                userAvatar:
                  nextProfile.avatar !== previousAvatar ? nextProfile.avatar : reel.userAvatar
              }
            : reel
        )
      );

      setPosts((prev) =>
        prev.map((post) => ({
          ...post,
          username:
            post.username.toLowerCase() === previousUsername.toLowerCase()
              ? nextUsername
              : post.username,
          userAvatar:
            post.username.toLowerCase() === previousUsername.toLowerCase() &&
            nextProfile.avatar !== previousAvatar
              ? nextProfile.avatar
              : post.userAvatar,
          comments: post.comments.map((comment) =>
            comment.username.toLowerCase() === previousUsername.toLowerCase()
              ? {
                  ...comment,
                  username: nextUsername,
                  userAvatar:
                    nextProfile.avatar !== previousAvatar
                      ? nextProfile.avatar
                      : comment.userAvatar
                }
              : comment
          )
        }))
      );

      return { ok: true };
    } catch (err) {
      console.error('Failed to persist profile update:', err);
      return { ok: false, error: 'Network error updating profile details.' };
    }
  };

  // Auth API handlers
  const handleCheckAvailability = async (payload: {
    username: string;
    email: string;
    mobileNumber: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/check-availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Account details already exist.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error verifying details.' };
    }
  };

  const handleToggleAccountPrivacy = async (isPrivate: boolean) => {
    if (!currentUser) return;
    const optimisticUser: UserProfile = { ...currentUser, isPrivate };
    const selfLower = currentUser.username.toLowerCase();
    setCurrentUser(optimisticUser);
    setAccounts((prev) =>
      prev.map((acc) =>
        acc.username === currentUser.username ? { ...acc, isPrivate } : acc
      )
    );
    setPosts((prev) =>
      prev.map((p) =>
        p.username.toLowerCase() === selfLower ? { ...p, authorIsPrivate: isPrivate } : p
      )
    );
    setReels((prev) =>
      prev.map((r) =>
        r.username.toLowerCase() === selfLower ? { ...r, authorIsPrivate: isPrivate } : r
      )
    );
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ isPrivate })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          setCurrentUser(data.profile);
          setAccounts((prev) =>
            prev.map((acc) =>
              acc.username === data.profile.username
                ? { ...acc, isPrivate: Boolean(data.profile.isPrivate) }
                : acc
            )
          );
        }
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (Array.isArray(data.reels)) setReels(data.reels);
        if (Array.isArray(data.directoryUsers)) setDirectoryUsers(data.directoryUsers);
      }
    } catch (err) {
      console.error('Failed to persist account privacy update:', err);
    }
  };

  const handleCreateAccount = async (payload: {
    fullName: string;
    username: string;
    email: string;
    mobileNumber: string;
    mobileVerified: boolean;
    password: string;
    avatar: string;
    isPrivate: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not create account.' };
      }
      setAuthToken(data.token);
      try {
        if (data.token) {
          window.localStorage.setItem('chatmat_auth_token', data.token);
          window.sessionStorage.setItem('chatmat_auth_token', data.token);
        }
        window.localStorage.removeItem('chatmat_signed_out');
        window.sessionStorage.removeItem('chatmat_signed_out');
        window.sessionStorage.removeItem('chatmat_auth_dismissed');
      } catch {
        // ignore storage errors
      }
      setCurrentUser(data.profile);
      if (data.profile && typeof data.profile.darkMode === 'boolean') {
        setDarkMode(data.profile.darkMode);
      }
      setHighlights([]);
      setConnections([]);
      if (Array.isArray(data.posts)) setPosts(data.posts);
      if (Array.isArray(data.stories)) setStories(data.stories);
      if (Array.isArray(data.reels)) setReels(data.reels);
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions);
      if (Array.isArray(data.directoryUsers)) setDirectoryUsers(data.directoryUsers);
      if (data.account) {
        setAccounts((prev) => [data.account, ...prev]);
      }
      setIsAuthModalOpen(false);
      setActiveTab('profile');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error creating account.' };
    }
  };

  const handleSignIn = async (payload: {
    identifier: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || 'Invalid credentials.' };
      }
      setAuthToken(data.token);
      try {
        if (data.token) {
          window.localStorage.setItem('chatmat_auth_token', data.token);
          window.sessionStorage.setItem('chatmat_auth_token', data.token);
        }
        window.localStorage.removeItem('chatmat_signed_out');
        window.sessionStorage.removeItem('chatmat_signed_out');
        window.sessionStorage.removeItem('chatmat_auth_dismissed');
      } catch {
        // ignore storage errors
      }
      setCurrentUser(data.profile);
      if (data.profile && typeof data.profile.darkMode === 'boolean') {
        setDarkMode(data.profile.darkMode);
      }
      setHighlights(Array.isArray(data.highlights) ? data.highlights : []);
      setConnections(Array.isArray(data.connections) ? data.connections : []);
      if (Array.isArray(data.posts)) setPosts(data.posts);
      if (Array.isArray(data.stories)) setStories(data.stories);
      if (Array.isArray(data.reels)) setReels(data.reels);
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions);
      if (Array.isArray(data.directoryUsers)) setDirectoryUsers(data.directoryUsers);
      setIsAuthModalOpen(false);
      setActiveTab('profile');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error signing in.' };
    }
  };

  const handleRequestPasswordReset = async (payload: {
    identifier: string;
  }): Promise<{
    ok: boolean;
    error?: string;
    resetId?: string;
    username?: string;
    maskedTarget?: string;
    verificationCodePreview?: string;
  }> => {
    try {
      const res = await fetch('/api/auth/forgot-password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not locate an account with those details.' };
      }
      return {
        ok: true,
        resetId: data.resetId,
        username: data.username,
        maskedTarget: data.maskedTarget,
        verificationCodePreview: data.verificationCodePreview
      };
    } catch {
      return { ok: false, error: 'Network error starting password reset.' };
    }
  };

  const handleResetPassword = async (payload: {
    resetId: string;
    otp: string;
    newPassword: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/auth/forgot-password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.error || 'Could not reset password.' };
      }
      setAuthToken(data.token);
      try {
        if (data.token) {
          window.localStorage.setItem('chatmat_auth_token', data.token);
          window.sessionStorage.setItem('chatmat_auth_token', data.token);
        }
        window.localStorage.removeItem('chatmat_signed_out');
        window.sessionStorage.removeItem('chatmat_signed_out');
        window.sessionStorage.removeItem('chatmat_auth_dismissed');
      } catch {
        // ignore storage errors
      }
      setCurrentUser(data.profile);
      if (data.profile && typeof data.profile.darkMode === 'boolean') {
        setDarkMode(data.profile.darkMode);
      }
      setHighlights(Array.isArray(data.highlights) ? data.highlights : []);
      setConnections(Array.isArray(data.connections) ? data.connections : []);
      if (Array.isArray(data.posts)) setPosts(data.posts);
      if (Array.isArray(data.stories)) setStories(data.stories);
      if (Array.isArray(data.reels)) setReels(data.reels);
      if (Array.isArray(data.notifications)) setNotifications(data.notifications);
      if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions);
      if (Array.isArray(data.directoryUsers)) setDirectoryUsers(data.directoryUsers);
      setIsAuthModalOpen(false);
      setActiveTab('profile');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error resetting password.' };
    }
  };

  const handleSignOut = async () => {
    try {
      const res = await fetch('/api/auth/signout', {
        method: 'POST',
        headers: authHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.posts)) setPosts(data.posts);
        if (Array.isArray(data.stories)) setStories(data.stories);
        if (Array.isArray(data.reels)) setReels(data.reels);
        if (Array.isArray(data.notifications)) setNotifications(data.notifications);
        if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions);
        if (Array.isArray(data.directoryUsers)) setDirectoryUsers(data.directoryUsers);
      }
    } catch (err) {
      console.error('Signout error:', err);
    }
    try {
      window.localStorage.removeItem('chatmat_auth_token');
      window.sessionStorage.removeItem('chatmat_auth_token');
      window.localStorage.setItem('chatmat_signed_out', '1');
      window.sessionStorage.setItem('chatmat_signed_out', '1');
      window.sessionStorage.removeItem('chatmat_auth_dismissed');
    } catch {
      // ignore storage errors
    }
    setAuthToken(null);
    setCurrentUser(null);
    setAccounts([]);
    setHighlights([]);
    setConnections([]);
    setAuthModalMode('signin');
    setIsAuthModalOpen(true);
  };

  // Group stories separately per user
  const userStoryGroups = useMemo<UserStoryGroup[]>(() => {
    const groupMap = new Map<string, Story[]>();
    stories.forEach((story) => {
      const existing = groupMap.get(story.username) || [];
      existing.push(story);
      groupMap.set(story.username, existing);
    });

    const groups: UserStoryGroup[] = Array.from(groupMap.entries()).map(([username, userStories]) => {
      const isCurrent = Boolean(currentUser && username === currentUser.username);
      return {
        username,
        userAvatar: isCurrent && currentUser ? currentUser.avatar : userStories[0]?.userAvatar || '',
        stories: userStories,
        hasUnviewed: userStories.some((s) => !s.viewed),
        hasCloseFriends: userStories.some((s) => s.audience === 'close_friends'),
        hasMusic: userStories.some((s) => Boolean(s.music))
      };
    });

    if (currentUser) {
      groups.sort((a, b) => {
        if (a.username === currentUser.username) return -1;
        if (b.username === currentUser.username) return 1;
        return 0;
      });
    }

    return groups;
  }, [stories, currentUser]);

  // Add new Story for the current user
  const handleAddStory = async (storyData: AddStoryPayload): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(storyData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.story) {
        setStories((prev) => [data.story, ...prev]);
        setAddStoryDraft(null);
        setActiveTab('home');
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Failed to share story.' };
    } catch (err) {
      console.error('Failed to persist new story:', err);
      return { ok: false, error: 'Network error while sharing story.' };
    }
  };

  // Interactive Story Stickers (Poll, Emoji Slider, Question Replies)
  const handleInteractStory = async (
    storyId: string,
    payload: StoryInteractionPayload
  ): Promise<Story | null> => {
    try {
      const res = await fetch(`/api/stories/${encodeURIComponent(storyId)}/interact`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.story) {
        setStories((prev) => prev.map((s) => (s.id === storyId ? data.story : s)));
        return data.story;
      }
      return null;
    } catch (err) {
      console.error('Failed to save story interaction:', err);
      return null;
    }
  };

  // Profile Highlights CRUD
  const handleSaveHighlight = async (highlightData: {
    id?: string;
    title: string;
    coverUrl: string;
    storyIds: string[];
    mediaUrls: string[];
  }) => {
    if (!currentUser) return;
    try {
      const res = await fetch('/api/highlights', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(highlightData)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.highlight) {
          if (highlightData.id) {
            setHighlights((prev) =>
              prev.map((hl) => (hl.id === highlightData.id ? data.highlight : hl))
            );
          } else {
            setHighlights((prev) => [data.highlight, ...prev]);
          }
        }
      }
    } catch (err) {
      console.error('Failed to persist highlight:', err);
    }
  };

  const handleDeleteHighlight = async (highlightId: string) => {
    setHighlights((prev) => prev.filter((hl) => hl.id !== highlightId));
    try {
      await fetch(`/api/highlights/${encodeURIComponent(highlightId)}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
    } catch (err) {
      console.error('Failed to delete highlight:', err);
    }
  };

  // Keep visited profile's posts and reels synced with live likes/saves/comments
  const syncedVisitedProfile = useMemo<VisitedUserProfileData | null>(() => {
    if (!visitedProfile) return null;
    return {
      ...visitedProfile,
      posts: visitedProfile.posts.map((vp) => posts.find((p) => p.id === vp.id) || vp),
      reels: visitedProfile.reels.map((vr) => reels.find((r) => r.id === vr.id) || vr)
    };
  }, [visitedProfile, posts, reels]);

  // Get Saved posts list for Profile Tab
  const savedPostsList = posts.filter((p) => p.savedByCurrentUser);

  const followingUsernamesSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of connections) {
      if (c.isFollowing) set.add(c.username.toLowerCase());
    }
    return set;
  }, [connections]);

  // Count unread notifications across current user's activity
  const unreadNotificationsCount = useMemo(
    () => (currentUser ? notifications.filter((n) => !n.read).length : 0),
    [notifications, currentUser]
  );

  // Count unopened snaps across all chats
  const unopenedSnapsCount = chats.reduce((acc, chat) => {
    const hasUnopened = chat.messages.some(
      (m) => m.type === 'snap' && m.sender === 'them' && m.snapStatus === 'unopened'
    );
    return acc + (hasUnopened ? 1 : 0);
  }, 0);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {/* Sidebar - Desktop Layout */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        unreadMessagesCount={unopenedSnapsCount}
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenCreate={() => openCreatePostPage('post')}
        onOpenCreateAccount={openSignupModal}
        onOpenLogin={openLoginModal}
      />

      {/* Main Core View Area */}
      <main className="md:pl-16 xl:pl-60 min-h-screen pb-16 md:pb-0" id="main-content-layout">
        {/* Top Sticky Header (Mobile Only) */}
        <header className="md:hidden sticky top-0 bg-white dark:bg-black border-b border-zinc-200 dark:border-zinc-800 h-14 flex items-center justify-between px-4 z-20">
          <button
            type="button"
            id="mobile-app-logo-btn"
            aria-label="Open Chatmat Login"
            onClick={openLoginModal}
            className="flex items-center gap-1.5 cursor-pointer py-1 px-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <img
              src="/assets/aistudio/Glossy_Chatmat_Colourful_Brush_Logo_8b219347.jpg"
              alt="Chatmat logo"
              id="mobile-app-logo-icon"
              className="h-8 w-8 rounded-lg object-cover shrink-0 shadow-sm"
            />
            <span className="font-serif text-2xl font-bold leading-tight bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 bg-clip-text text-transparent">
              Chatmat
            </span>
          </button>

          <div className="flex items-center gap-3">
            {/* Android / Mobile App Install button */}
            <PWAInstallButton variant="header" />

            {/* Create Account shortcut */}
            <button
              type="button"
              onClick={openSignupModal}
              aria-label="Create Account"
              id="mobile-create-account-btn"
              className="text-zinc-700 dark:text-zinc-300 hover:text-purple-600 dark:hover:text-purple-400 cursor-pointer"
            >
              <UserPlus className="h-5 w-5" />
            </button>

            {/* Theme Toggle */}
            <button
              onClick={handleToggleDarkMode}
              className="text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white cursor-pointer"
            >
              {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* Notifications shortcut icon */}
            <button
              type="button"
              id="mobile-notifications-btn"
              aria-label="Notifications"
              onClick={() => setActiveTab('notifications')}
              className={`relative cursor-pointer transition-colors ${
                activeTab === 'notifications'
                  ? 'text-purple-600 dark:text-purple-400'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <Heart className="h-5 w-5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[8px] h-3.5 w-3.5 rounded-full flex items-center justify-center font-bold">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Settings shortcut */}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Settings"
              id="mobile-settings-btn"
              className={`cursor-pointer transition-colors ${
                activeTab === 'settings'
                  ? 'text-purple-600 dark:text-purple-400'
                  : 'text-zinc-700 dark:text-zinc-300 hover:text-black dark:hover:text-white'
              }`}
            >
              <Settings className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Tab-driven Content Renderer */}
        <div
          className={activeTab === 'messages' ? 'w-full' : 'container mx-auto'}
          id="active-tab-wrapper"
        >
          {activeTab === 'home' && (
            <div className="flex flex-col lg:flex-row justify-center max-w-5xl mx-auto pt-4 px-2 md:px-4 gap-8">
              {/* Left Column: Stories & Main Feed */}
              <div className="flex-1 max-w-[600px] space-y-6">
                {/* Stories Horizontal Tray */}
                <div
                  id="stories-carousel"
                  className="bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex gap-4 overflow-x-auto scrollbar-none shadow-sm"
                >
                  {/* Add Story Button */}
                  <button
                    type="button"
                    id="add-story-btn"
                    onClick={() => openAddStoryPage()}
                    className="flex flex-col items-center gap-1 cursor-pointer shrink-0 group select-none focus:outline-none"
                  >
                    <div className="relative h-15 w-15 rounded-full p-0.5 border-2 border-dashed border-zinc-300 dark:border-zinc-700 group-hover:border-purple-500 transition-colors bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
                      {currentUser?.avatar ? (
                        <img
                          src={currentUser.avatar}
                          alt={currentUser.username}
                          className="h-full w-full object-cover rounded-full"
                          referrerPolicy="no-referrer"
                        />
                      ) : currentUser ? (
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                          {currentUser.username.charAt(0).toUpperCase()}
                        </span>
                      ) : (
                        <User className="h-6 w-6 text-zinc-500 dark:text-zinc-400" />
                      )}
                      <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-purple-600 text-white border-2 border-white dark:border-black flex items-center justify-center shadow-sm">
                        <Plus className="h-3 w-3 stroke-[3]" />
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-700 dark:text-zinc-300 max-w-[64px] truncate font-semibold">
                      Add Story
                    </span>
                  </button>

                  {userStoryGroups.map((group) => (
                    <div
                      key={group.username}
                      onClick={() => setActiveStoryUsername(group.username)}
                      className="flex flex-col items-center gap-1 cursor-pointer shrink-0 group select-none"
                    >
                      <div
                        className={`relative h-15 w-15 rounded-full p-0.5 border-2 transition-transform group-hover:scale-105 duration-200 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center
                        ${
                          group.hasUnviewed
                            ? group.hasCloseFriends
                              ? 'border-emerald-500'
                              : 'border-pink-500'
                            : 'border-zinc-300 dark:border-zinc-800'
                        }
                      `}
                        style={{
                          borderColor: group.hasUnviewed
                            ? group.hasCloseFriends
                              ? '#10b981'
                              : '#ec4899'
                            : undefined
                        }}
                      >
                        {group.userAvatar ? (
                          <img
                            src={group.userAvatar}
                            alt={group.username}
                            className="h-full w-full object-cover rounded-full border border-white dark:border-black"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                            {group.username.charAt(0).toUpperCase()}
                          </span>
                        )}
                        {group.stories.length > 1 && (
                          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[9px] font-bold flex items-center justify-center border border-white dark:border-black tabular-nums">
                            {group.stories.length}
                          </span>
                        )}
                        {group.hasMusic && (
                          <span
                            title="Includes music"
                            className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full bg-purple-600 text-white border border-white dark:border-black flex items-center justify-center"
                          >
                            <Music className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-500 max-w-[64px] truncate font-semibold">
                        {currentUser && group.username === currentUser.username
                          ? 'Your Story'
                          : group.username}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Main scrollable posts list */}
                <div className="space-y-4" id="main-feed-posts">
                  {posts.length === 0 ? (
                    <div
                      id="home-feed-empty"
                      className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-8 text-center space-y-3 shadow-sm"
                    >
                      <div className="h-12 w-12 rounded-2xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200/70 dark:border-purple-900/60 flex items-center justify-center mx-auto">
                        <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                      </div>
                      <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                        {currentUser ? 'No posts to show yet' : 'No public posts yet'}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto leading-relaxed">
                        Public account posts are shared with everyone. Private account posts are shared only with followers and following.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        {currentUser ? (
                          <>
                            <button
                              type="button"
                              id="feed-empty-create-btn"
                              onClick={() => openCreatePostPage('post')}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Plus className="h-4 w-4" /> Create Post
                            </button>
                            <button
                              type="button"
                              id="feed-empty-explore-btn"
                              onClick={() => setActiveTab('explore')}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Compass className="h-4 w-4" /> Find People
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            id="feed-empty-signin-btn"
                            onClick={openLoginModal}
                            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <LogIn className="h-4 w-4" /> Sign In
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    posts.map((post) => (
                      <FeedPost
                        key={post.id}
                        post={post}
                        currentUser={
                          currentUser
                            ? { username: currentUser.username, avatar: currentUser.avatar }
                            : { username: 'guest', avatar: '' }
                        }
                        onLike={handleLikePost}
                        onAddComment={handleAddComment}
                        onLikeComment={handleLikeComment}
                        onToggleSave={handleToggleSavePost}
                        onOpenProfile={handleOpenUserProfile}
                        onShare={(p) => setSharePostTarget(p)}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Right Column: User Summary / Sign In & Suggestions Panel (Desktop Only) */}
              <div className="hidden lg:block w-[320px] pt-4 space-y-6" id="desktop-feed-sidebar">
                {currentUser ? (
                  <div className="flex items-center justify-between" id="desktop-user-card">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-12 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800 p-0.5 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                        {currentUser.avatar ? (
                          <img
                            src={currentUser.avatar}
                            alt={currentUser.username}
                            className="h-full w-full object-cover rounded-full"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                            {currentUser.username.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <span
                          className="font-bold text-xs text-zinc-900 dark:text-white block cursor-pointer hover:underline"
                          onClick={() => setActiveTab('profile')}
                        >
                          @{currentUser.username}
                        </span>
                        <span className="text-xs text-zinc-400 block">
                          {currentUser.isPrivate ? 'Private account' : 'Public account'}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveTab('profile')}
                      className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 cursor-pointer"
                    >
                      Profile
                    </button>
                  </div>
                ) : (
                  <div
                    className="flex items-center justify-between gap-3 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5"
                    id="desktop-user-card"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-center shrink-0">
                        <User className="h-4 w-4 text-zinc-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-zinc-900 dark:text-white truncate">
                          Chatmat Account
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate">Sign in or register</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={openLoginModal}
                      id="desktop-sidebar-login-btn"
                      className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 cursor-pointer inline-flex items-center gap-1 shrink-0"
                    >
                      <LogIn className="h-3.5 w-3.5" /> Sign In
                    </button>
                  </div>
                )}

                {/* Suggestions Block */}
                <div className="space-y-3.5" id="suggestions-container">
                  <div className="flex items-center justify-between text-xs font-bold text-zinc-400 dark:text-zinc-500">
                    <span>Suggested for you</span>
                    <button className="hover:text-black dark:hover:text-white cursor-pointer text-[11px]">
                      See All
                    </button>
                  </div>

                  <div className="space-y-3">
                    {suggestions.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between"
                        id={`suggest-row-${s.id}`}
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenUserProfile(s.username)}
                          className="flex items-center gap-3 text-left min-w-0 cursor-pointer group"
                        >
                          <img
                            src={s.avatar}
                            alt={s.username}
                            className="h-8 w-8 rounded-full object-cover shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-zinc-900 dark:text-white block truncate group-hover:underline">
                              {s.username}
                            </span>
                            <span className="text-[10px] text-zinc-400 block truncate tabular-nums">
                              {typeof s.mutualFollowersCount === 'number' && s.mutualFollowersCount > 0
                                ? `${s.mutualFollowersCount} mutual ${s.mutualFollowersCount === 1 ? 'follower' : 'followers'}`
                                : s.relation}
                            </span>
                          </div>
                        </button>

                        <button
                          onClick={() => handleToggleSuggestFollow(s.id)}
                          className={`text-[11px] font-bold cursor-pointer transition-colors
                            ${s.followed ? 'text-zinc-400 dark:text-zinc-600' : 'text-purple-600 dark:text-purple-400 hover:text-purple-500'}
                          `}
                        >
                          {s.followed ? 'Following' : 'Follow'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer and Dark Mode toggle on Desktop */}
                <div
                  className="pt-4 border-t border-zinc-200 dark:border-zinc-800 text-[10px] text-zinc-400 space-y-3.5"
                  id="desktop-sidebar-footer"
                >
                  <div className="flex items-center justify-between">
                    <span>Aesthetic Dark Mode Toggle:</span>
                    <button
                      onClick={handleToggleDarkMode}
                      className="flex items-center gap-1 border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-full px-2.5 py-1 text-[10px] text-zinc-700 dark:text-zinc-300 font-semibold cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-850"
                    >
                      {darkMode ? (
                        <>
                          <Sun className="h-3.5 w-3.5 text-amber-500" /> Light
                        </>
                      ) : (
                        <>
                          <Moon className="h-3.5 w-3.5 text-blue-400" /> Dark
                        </>
                      )}
                    </button>
                  </div>
                  <p className="leading-normal">
                    About • Help • Press • API • Jobs • Privacy • Terms • Locations • Language
                  </p>
                  <p className="font-bold tracking-wide mt-1">© 2026 CHATMAT</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'search' && (
            <ExploreGrid
              onAddPostToFeed={handleAddPostToFeedFromExplore}
              onOpenProfile={handleOpenUserProfile}
            />
          )}

          {activeTab === 'explore' && (
            <ExploreGrid
              onAddPostToFeed={handleAddPostToFeedFromExplore}
              onOpenProfile={handleOpenUserProfile}
            />
          )}

          {activeTab === 'reels' && (
            <div className="pt-4 px-2 md:px-0">
              <ReelsView
                reels={reels}
                initialReelId={deepLinkReelId}
                onLikeReel={handleLikeReel}
                currentUsername={currentUser?.username}
                isSignedIn={Boolean(currentUser)}
                connections={connections}
                directoryUsers={directoryUsers}
                followingUsernames={followingUsernamesSet}
                onToggleFollowCreator={(reel) => {
                  if (!currentUser) {
                    openLoginModal();
                    return;
                  }
                  handleToggleFollowConnection({
                    username: reel.username,
                    avatar: reel.userAvatar
                  });
                }}
                onShareReelToFriends={handleShareReelToFriends}
                onShareReelToStory={handleShareReelToStory}
                onRequireSignIn={openLoginModal}
                onOpenProfile={handleOpenUserProfile}
                onCreateReel={() => {
                  if (!currentUser) {
                    openLoginModal();
                    return;
                  }
                  openCreatePostPage('reel');
                }}
                onExplore={() => setActiveTab('explore')}
                onSignIn={openLoginModal}
              />
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="w-full md:py-4 md:px-4 flex justify-center">
              <DirectMessages
                chats={chats}
                onSendMessage={handleSendMessage}
                onToggleSaveMessage={handleToggleSaveMessage}
                onOpenSnap={handleOpenSnap}
                onClearUnsaved={handleClearUnsaved}
                onSetTyping={handleSetTypingStatus}
                onMarkOutgoingSeen={handleMarkOutgoingSeen}
                onOpenSharedReel={(shared: SharedReelAttachment) => {
                  const matched = reels.find((r) => r.id === shared.id);
                  const dirMatch = directoryUsers.find(
                    (u) => u.username.toLowerCase() === shared.username.toLowerCase()
                  );
                  setDmSharedReel(
                    matched
                      ? matched
                      : {
                          id: shared.id,
                          username: shared.username,
                          userAvatar: shared.userAvatar,
                          mediaUrl: shared.mediaUrl,
                          caption: shared.caption,
                          likes: 0,
                          likedByCurrentUser: false,
                          commentsCount: 0,
                          musicTrack: shared.musicTrack,
                          authorIsPrivate: dirMatch?.isPrivate
                        }
                  );
                }}
                onOpenSharedPost={(shared: SharedPostAttachment) => {
                  const matched = posts.find((p) => p.id === shared.id);
                  const dirMatch = directoryUsers.find(
                    (u) => u.username.toLowerCase() === shared.username.toLowerCase()
                  );
                  setDmSharedPost(
                    matched
                      ? matched
                      : {
                          id: shared.id,
                          username: shared.username,
                          userAvatar: shared.userAvatar,
                          userLocation: shared.userLocation,
                          imageUrl: shared.imageUrl,
                          mediaType: shared.mediaType,
                          caption: shared.caption,
                          likes: 0,
                          likedByCurrentUser: false,
                          savedByCurrentUser: false,
                          timestamp: 'Shared',
                          comments: [],
                          authorIsPrivate: dirMatch?.isPrivate
                        }
                  );
                }}
                onStartCall={startCall}
                onlineUsers={onlineUsers}
                callBannerError={callBannerError}
                onDismissCallError={dismissCallBannerError}
                currentUser={currentUser}
                directoryUsers={directoryUsers}
                connections={connections}
                onOpenFriendChat={handleOpenFriendChat}
                initialSelectedChat={directChatTarget}
              />
            </div>
          )}

          {activeTab === 'notifications' && (
            <NotificationsTab
              notifications={notifications}
              currentUser={currentUser}
              onOpenProfile={handleOpenUserProfile}
              onFollowBackToggle={handleFollowBackToggle}
              onMarkRead={handleMarkNotificationsRead}
              onOpenNotificationTarget={handleOpenNotificationTarget}
              onOpenSignIn={openLoginModal}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileTab
              profile={currentUser}
              posts={posts}
              savedPosts={savedPostsList}
              reels={reels}
              stories={stories}
              highlights={highlights}
              onUpdateProfile={handleUpdateProfile}
              onSaveHighlight={handleSaveHighlight}
              onDeleteHighlight={handleDeleteHighlight}
              onOpenSignIn={openLoginModal}
              onOpenCreateAccount={openSignupModal}
              onOpenSettings={() => setActiveTab('settings')}
              connections={connections}
              directoryUsers={directoryUsers}
              onToggleFollow={handleToggleFollowConnection}
              onRemoveFollower={handleRemoveFollower}
              onLikePost={handleLikePost}
              onToggleSavePost={handleToggleSavePost}
              onAddComment={handleAddComment}
              onLikeReel={handleLikeReel}
              onShareReelToFriends={handleShareReelToFriends}
              onShareReelToStory={handleShareReelToStory}
              onSharePost={(p) => setSharePostTarget(p)}
              onOpenProfile={handleOpenUserProfile}
              onOpenMessages={() => setActiveTab('messages')}
            />
          )}

          {activeTab === 'user-profile' && (
            <UserProfilePage
              user={syncedVisitedProfile}
              loading={visitedProfileLoading}
              error={visitedProfileError}
              isSignedIn={Boolean(currentUser)}
              currentUsername={currentUser?.username}
              connections={connections}
              directoryUsers={directoryUsers}
              onBack={() => setActiveTab(previousTab || 'home')}
              onToggleFollow={handleToggleFollowConnection}
              onRequireSignIn={openLoginModal}
              onLikePost={handleLikePost}
              onToggleSavePost={handleToggleSavePost}
              onAddComment={handleAddComment}
              onLikeReel={handleLikeReel}
              onShareReelToFriends={handleShareReelToFriends}
              onShareReelToStory={handleShareReelToStory}
              onSharePost={(p) => setSharePostTarget(p)}
              onOpenStory={(uname) => setActiveStoryUsername(uname)}
              onOpenProfile={handleOpenUserProfile}
              onMessageUser={handleMessageUserFromProfile}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              currentUser={currentUser}
              authToken={authToken}
              darkMode={darkMode}
              onToggleDarkMode={handleToggleDarkMode}
              onTogglePrivacy={handleToggleAccountPrivacy}
              onNavigateToProfile={() => setActiveTab('profile')}
              onOpenCreateAccount={openSignupModal}
              onOpenSignIn={openLoginModal}
              onSignOut={handleSignOut}
              onOwnerDatabaseUpdated={(payload) => {
                if (
                  payload.updatedProfile &&
                  currentUser &&
                  payload.updatedProfile.username.toLowerCase() === currentUser.username.toLowerCase()
                ) {
                  setCurrentUser(payload.updatedProfile);
                }
                if (Array.isArray(payload.posts)) setPosts(payload.posts);
                if (Array.isArray(payload.stories)) setStories(payload.stories);
                if (Array.isArray(payload.reels)) setReels(payload.reels);
              }}
            />
          )}
          {activeTab === 'add-story' && (
            <AddStoryPage
              currentUser={
                currentUser
                  ? { username: currentUser.username, avatar: currentUser.avatar }
                  : null
              }
              directoryUsers={directoryUsers}
              initialMediaUrl={addStoryDraft?.mediaUrl}
              initialCaption={addStoryDraft?.caption}
              onBack={() => {
                setAddStoryDraft(null);
                setActiveTab(previousTab && previousTab !== 'add-story' ? previousTab : 'home');
              }}
              onPublishStory={handleAddStory}
            />
          )}
          {activeTab === 'create-post' && (
            <CreatePostPage
              initialShareType={createShareType}
              isPrivateAccount={Boolean(currentUser?.isPrivate)}
              onBack={() => {
                setActiveTab(
                  previousTab && previousTab !== 'create-post' && previousTab !== 'add-story'
                    ? previousTab
                    : 'home'
                );
              }}
              onSwitchToStory={() => openAddStoryPage()}
              onPostCreated={handlePostCreated}
            />
          )}
        </div>
      </main>

      {/* Story Viewer Overlay (Fullscreen) */}
      {activeStoryUsername !== null && userStoryGroups.length > 0 && (
        <StoryViewer
          storyGroups={userStoryGroups}
          currentUser={currentUser}
          initialUsername={activeStoryUsername}
          onClose={() => setActiveStoryUsername(null)}
          onStoryViewed={handleStoryViewed}
          onFetchStoryViewers={handleFetchStoryViewers}
          onInteractStory={handleInteractStory}
          onOpenProfile={handleOpenUserProfile}
        />
      )}

      {/* Create Account / Sign In Screen */}
      {isAuthModalOpen && (
        <CreateAccountScreen
          currentUser={currentUser}
          initialMode={authModalMode}
          onClose={() => {
            try {
              window.sessionStorage.setItem('chatmat_auth_dismissed', '1');
            } catch {
              // ignore storage errors
            }
            setIsAuthModalOpen(false);
          }}
          onCheckAvailability={handleCheckAvailability}
          onCreateAccount={handleCreateAccount}
          onSignIn={handleSignIn}
          onRequestPasswordReset={handleRequestPasswordReset}
          onResetPassword={handleResetPassword}
          onSignOut={handleSignOut}
        />
      )}

      {/* Shared Reel Player Modal opened from Direct Messages */}
      {dmSharedReel && (
        <ReelPlayerModal
          items={[
            reels.find((r) => r.id === dmSharedReel.id) || dmSharedReel
          ]}
          initialId={dmSharedReel.id}
          onClose={() => setDmSharedReel(null)}
          onLike={(itemId) => {
            if (itemId.startsWith('vp_')) {
              handleLikePost(itemId.slice(3));
            } else {
              handleLikeReel(itemId);
            }
          }}
          onOpenProfile={(uname) => {
            setDmSharedReel(null);
            handleOpenUserProfile(uname);
          }}
          connections={connections}
          directoryUsers={directoryUsers}
          currentUsername={currentUser?.username}
          isSignedIn={Boolean(currentUser)}
          onShareReelToFriends={handleShareReelToFriends}
          onShareReelToStory={handleShareReelToStory}
          onRequireSignIn={openLoginModal}
        />
      )}

      {/* Share Post Bottom Sheet */}
      <AnimatePresence>
        {sharePostTarget && (
          <ShareReelSheet
            itemType="post"
            reel={{
              id: sharePostTarget.id,
              username: sharePostTarget.username,
              userAvatar: sharePostTarget.userAvatar,
              mediaUrl: sharePostTarget.imageUrl,
              caption: sharePostTarget.caption,
              isPrivateAuthor:
                sharePostTarget.authorIsPrivate ??
                (currentUser &&
                sharePostTarget.username.toLowerCase() === currentUser.username.toLowerCase()
                  ? Boolean(currentUser.isPrivate)
                  : directoryUsers.find(
                      (u) => u.username.toLowerCase() === sharePostTarget.username.toLowerCase()
                    )?.isPrivate ?? false)
            }}
            connections={connections}
            directoryUsers={directoryUsers}
            currentUsername={currentUser?.username}
            isSignedIn={Boolean(currentUser)}
            onClose={() => setSharePostTarget(null)}
            onSendToFriends={handleSharePostToFriends}
            onAddToStory={handleSharePostToStory}
            onRequireSignIn={() => {
              setSharePostTarget(null);
              openLoginModal();
            }}
          />
        )}
      </AnimatePresence>

      {/* Shared Post Modal opened from Direct Messages or deep link */}
      {dmSharedPost && (
        <div
          id="dm-shared-post-modal"
          onClick={() => setDmSharedPost(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg my-auto"
          >
            <button
              type="button"
              id="dm-shared-post-modal-close"
              onClick={() => setDmSharedPost(null)}
              aria-label="Close shared post"
              className="absolute -top-11 right-0 h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <FeedPost
              post={posts.find((p) => p.id === dmSharedPost.id) || dmSharedPost}
              currentUser={
                currentUser
                  ? { username: currentUser.username, avatar: currentUser.avatar }
                  : { username: 'guest', avatar: '' }
              }
              onLike={handleLikePost}
              onAddComment={handleAddComment}
              onLikeComment={handleLikeComment}
              onToggleSave={handleToggleSavePost}
              onOpenProfile={(uname) => {
                setDmSharedPost(null);
                handleOpenUserProfile(uname);
              }}
              onShare={(p) => setSharePostTarget(p)}
            />
          </div>
        </div>
      )}

      {/* Desktop Bottom-Right Messages Dock (hidden when Messages tab, Add Story page, or modal is active) */}
      {activeTab !== 'messages' &&
        activeTab !== 'add-story' &&
        activeTab !== 'create-post' &&
        activeStoryUsername === null &&
        !isAuthModalOpen &&
        !dmSharedReel &&
        !dmSharedPost &&
        !sharePostTarget && (
          <button
            type="button"
            id="desktop-bottom-right-messages-btn"
            onClick={() => setActiveTab('messages')}
            aria-label="Open Messages"
            className="hidden md:flex fixed bottom-5 right-6 z-30 items-center gap-3 px-4 py-2.5 rounded-2xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-lg hover:shadow-xl hover:border-zinc-300 dark:hover:border-zinc-700 transition-all cursor-pointer group"
          >
            <div className="relative flex items-center justify-center text-zinc-900 dark:text-white">
              <MessageSquare className="h-5 w-5 group-hover:scale-105 transition-transform" />
              {unopenedSnapsCount > 0 && (
                <span className="absolute -top-1.5 -right-2 bg-red-500 text-white text-[9px] font-bold min-w-4 h-4 px-1 rounded-full flex items-center justify-center border border-white dark:border-zinc-950">
                  {unopenedSnapsCount > 9 ? '9+' : unopenedSnapsCount}
                </span>
              )}
            </div>
            <span className="text-sm font-semibold text-zinc-900 dark:text-white">Messages</span>
            {chats.length > 0 && (
              <div className="flex -space-x-2 pl-1">
                {chats.slice(0, 3).map((chat) => (
                  <div
                    key={chat.id}
                    className="h-6 w-6 rounded-full overflow-hidden border-2 border-white dark:border-zinc-950 bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center shrink-0"
                  >
                    {chat.userAvatar ? (
                      <img
                        src={chat.userAvatar}
                        alt={chat.username}
                        className="h-full w-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span className="text-[9px] font-bold text-zinc-700 dark:text-zinc-200">
                        {chat.username.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </button>
        )}

      {/* Active / Incoming Audio & Video Call Overlay */}
      <CallOverlay
        callState={callState}
        localStream={localStream}
        remoteStream={remoteStream}
        onAccept={acceptCall}
        onDecline={declineCall}
        onEnd={endCall}
        onToggleMute={toggleMute}
        onToggleCamera={toggleCamera}
        onToggleSpeaker={toggleSpeaker}
        onToggleMinimized={toggleMinimized}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
  );
}
