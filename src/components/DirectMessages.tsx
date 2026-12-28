import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  ChevronLeft,
  Search,
  Sparkles,
  Trash2,
  X,
  RotateCcw,
  MessageSquare,
  Check,
  CheckCheck,
  Film,
  Play,
  MapPin,
  Phone,
  PhoneMissed,
  Video
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Chat,
  Message,
  UserProfile,
  SharedReelAttachment,
  SharedPostAttachment,
  ShareRecipientUser,
  FollowConnection
} from '../types';

interface DirectMessagesProps {
  chats: Chat[];
  onSendMessage: (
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
  ) => void;
  onToggleSaveMessage: (chatId: string, messageId: string) => void;
  onOpenSnap: (chatId: string, messageId: string, nextStatus: 'opened' | 'replayed') => void;
  onClearUnsaved: (chatId: string) => void;
  onSetTyping: (chatId: string, typing: boolean) => void;
  onMarkOutgoingSeen: (chatId: string) => void;
  onOpenSharedReel?: (reel: SharedReelAttachment) => void;
  onOpenSharedPost?: (post: SharedPostAttachment) => void;
  onStartCall?: (params: {
    chatId: string;
    username: string;
    avatar: string;
    mode: 'audio' | 'video';
  }) => void;
  onlineUsers?: Set<string>;
  callBannerError?: string | null;
  onDismissCallError?: () => void;
  currentUser: UserProfile | null;
  directoryUsers?: ShareRecipientUser[];
  connections?: FollowConnection[];
  onOpenFriendChat?: (friend: { username: string; avatar?: string }) => Promise<Chat | null> | Chat | null;
  initialSelectedChat?: { chatId: string; nonce: number } | null;
}

export default function DirectMessages({
  chats,
  onSendMessage,
  onToggleSaveMessage,
  onOpenSnap,
  onClearUnsaved,
  onSetTyping,
  onMarkOutgoingSeen,
  onOpenSharedReel,
  onOpenSharedPost,
  onStartCall,
  onlineUsers,
  callBannerError,
  onDismissCallError,
  currentUser,
  directoryUsers = [],
  connections = [],
  onOpenFriendChat,
  initialSelectedChat
}: DirectMessagesProps) {
  const [selectedChatId, setSelectedChatId] = useState<string>(chats[0]?.id || '');
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [liveSearchFriends, setLiveSearchFriends] = useState<ShareRecipientUser[]>([]);
  const [openingFriendUsername, setOpeningFriendUsername] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

  // Fullscreen Snap Viewer state
  const [viewingSnap, setViewingSnap] = useState<{
    chatId: string;
    message: Message;
    isReplay: boolean;
  } | null>(null);
  const [snapTimeLeft, setSnapTimeLeft] = useState<number>(5);

  const scrollRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<Record<string, number[]>>({});

  // Cleanup active simulation timers on unmount
  useEffect(() => {
    return () => {
      (Object.values(timersRef.current) as number[][]).flat().forEach(id => clearTimeout(id));
    };
  }, []);

  const scheduleChatTimeout = (chatId: string, fn: () => void, delay: number) => {
    const id = window.setTimeout(fn, delay);
    if (!timersRef.current[chatId]) {
      timersRef.current[chatId] = [];
    }
    timersRef.current[chatId].push(id);
    return id;
  };

  const clearChatTimers = (chatId: string) => {
    if (timersRef.current[chatId]) {
      timersRef.current[chatId].forEach(id => clearTimeout(id));
      timersRef.current[chatId] = [];
    }
  };

  const activeChat = chats.find(c => c.id === selectedChatId) || chats[0];

  useEffect(() => {
    if ((!selectedChatId || !chats.some((c) => c.id === selectedChatId)) && chats.length > 0) {
      setSelectedChatId(chats[0].id);
    }
  }, [chats, selectedChatId]);

  useEffect(() => {
    if (initialSelectedChat?.chatId) {
      setSelectedChatId(initialSelectedChat.chatId);
      setMobileView('chat');
      onMarkOutgoingSeen(initialSelectedChat.chatId);
    }
  }, [initialSelectedChat?.chatId, initialSelectedChat?.nonce]);

  useEffect(() => {
    const trimmed = searchQuery.trim().replace(/^@+/, '');
    if (!trimmed) {
      setLiveSearchFriends([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const token =
          window.localStorage.getItem('chatmat_auth_token') ||
          window.sessionStorage.getItem('chatmat_auth_token');
        const res = await fetch(`/api/chats/friends?q=${encodeURIComponent(trimmed)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.friends)) {
          setLiveSearchFriends(data.friends);
        }
      } catch {
        // ignore abort or transient search errors
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  // Auto-scroll active thread to latest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [activeChat?.messages.length, activeChat?.typing]);

  // Countdown timer for Fullscreen Snap Viewer
  useEffect(() => {
    if (!viewingSnap) return;

    const duration = viewingSnap.message.snapDuration || 5;
    setSnapTimeLeft(duration);

    const interval = setInterval(() => {
      setSnapTimeLeft(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [viewingSnap?.message.id]);

  useEffect(() => {
    if (viewingSnap && snapTimeLeft === 0) {
      handleFinishViewingSnap();
    }
  }, [snapTimeLeft, viewingSnap]);

  const handleFinishViewingSnap = () => {
    if (!viewingSnap) return;
    const { chatId, message, isReplay } = viewingSnap;
    if (message.sender === 'them') {
      onOpenSnap(chatId, message.id, isReplay ? 'replayed' : 'opened');
    }
    setViewingSnap(null);
    setSnapTimeLeft(5);
  };

  const handleSelectChat = (id: string) => {
    setSelectedChatId(id);
    setMobileView('chat');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeChat) return;

    const textToSend = inputText.trim();
    setInputText('');

    onSendMessage(activeChat.id, textToSend, 'me', { type: 'text' });

    if (activeChat.username === 'gemini_assistant') {
      triggerGeminiAssistantResponse(activeChat.id, textToSend);
    } else {
      triggerCharacterResponse(activeChat.id, activeChat.username, textToSend, false);
    }
  };

  const handleQuickEmoji = (emoji: string) => {
    if (!activeChat) return;
    onSendMessage(activeChat.id, emoji, 'me', { type: 'text' });
    if (activeChat.username === 'gemini_assistant') {
      triggerGeminiAssistantResponse(activeChat.id, emoji);
    } else {
      triggerCharacterResponse(activeChat.id, activeChat.username, emoji, false);
    }
  };

  const triggerCharacterResponse = (
    chatId: string,
    username: string,
    userText: string,
    wasSnap: boolean
  ) => {
    clearChatTimers(chatId);
    const targetChat = chats.find(c => c.id === chatId);
    const openDelay = targetChat?.online ? 700 : 1200;

    // 1. Recipient opens the chat -> mark user's outgoing messages as Seen
    scheduleChatTimeout(chatId, () => {
      onMarkOutgoingSeen(chatId);
    }, openDelay);

    // 2. Recipient begins typing after reading
    scheduleChatTimeout(chatId, () => {
      onSetTyping(chatId, true);
    }, openDelay + 900);

    // 3. Recipient sends reply
    scheduleChatTimeout(chatId, () => {
      let reply = '';
      const query = userText.toLowerCase();

      if (wasSnap) {
        if (username === 'clara_travels') {
          reply = 'Love that snap! Sending one back soon!';
        } else if (username === 'chef_marcos') {
          reply = 'Haha awesome snap! Wait till you see tonight’s kitchen prep!';
        } else {
          reply = 'Obsessed with that angle! 📸';
        }
      } else if (username === 'clara_travels') {
        if (query.includes('bali') || query.includes('ubud')) {
          reply = "Oh Ubud is magical! Make sure to visit the Tegallalang Rice Terraces early before the crowds. I'll snap you my favorite cafe spot!";
        } else if (query.includes('japan') || query.includes('kyoto')) {
          reply = 'Kyoto is incredible! Renting a bike through Gion at golden hour is pure magic.';
        } else {
          reply = "Just saw your chat! I'm out shooting sunset photos right now!";
        }
      } else if (username === 'chef_marcos') {
        if (query.includes('steak') || query.includes('meat') || query.includes('recipe')) {
          reply = 'Dry-brine overnight and baste with butter, garlic, and thyme in the last minute. Chef guarantee!';
        } else if (query.includes('pizza') || query.includes('bistro')) {
          reply = 'Sourdough fermentation is everything! Saving you a VIP spot next week.';
        } else {
          reply = 'Heard that! In the middle of dinner prep—snap you a plate preview shortly!';
        }
      } else if (username === 'sophia_style') {
        if (query.includes('fit') || query.includes('dress') || query.includes('style')) {
          reply = 'Thank you! Styling clean monochromes all week—camel trench + gold details would look iconic.';
        } else {
          reply = 'Yes!! Just wrapped a studio shoot in LA. Snap me your moodboard anytime!';
        }
      }

      onSetTyping(chatId, false);
      onSendMessage(chatId, reply || 'Got your chat!', 'them', {
        type: 'text'
      });
    }, openDelay + 2500);
  };

  const triggerGeminiAssistantResponse = async (chatId: string, userText: string) => {
    clearChatTimers(chatId);

    // Recipient (Gemini) opens the chat shortly after send -> show 'Seen'
    scheduleChatTimeout(chatId, () => {
      onMarkOutgoingSeen(chatId);
      onSetTyping(chatId, true);
    }, 650);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({ message: userText })
      });

      if (response.ok) {
        const data = await response.json();
        scheduleChatTimeout(chatId, () => {
          onSetTyping(chatId, false);
          onSendMessage(chatId, data.reply || 'Here to spark your next Snap idea! ✨', 'them', {
            type: 'text'
          });
        }, 1200);
      } else {
        throw new Error('Failed to get response');
      }
    } catch (err) {
      console.error(err);
      scheduleChatTimeout(chatId, () => {
        onSetTyping(chatId, false);
        onSendMessage(
          chatId,
          'Quick connection hiccup! Ask me for captions or photo ideas anytime.',
          'them',
          { type: 'text' }
        );
      }, 1200);
    }
  };

  // Compute Snapchat-style status metadata for each inbox row
  const getChatStatus = (chat: Chat) => {
    const isAssistant = chat.username === 'gemini_assistant';
    const unopenedSnap = [...chat.messages]
      .reverse()
      .find(m => m.type === 'snap' && m.sender === 'them' && m.snapStatus === 'unopened');

    if (chat.typing) {
      return {
        label: 'Typing...',
        kind: 'typing' as const
      };
    }

    if (unopenedSnap) {
      return {
        label: `Tap to view · ${unopenedSnap.timestamp}`,
        kind: 'new-snap' as const
      };
    }

    const lastMsg = chat.messages[chat.messages.length - 1];
    if (!lastMsg) {
      return {
        label: isAssistant ? 'Tap to chat with AI' : 'Tap to chat',
        kind: 'idle' as const
      };
    }

    if (lastMsg.type === 'snap') {
      if (lastMsg.sender === 'me') {
        return {
          label: `Delivered · ${lastMsg.timestamp}`,
          kind: 'sent-snap' as const
        };
      }
      return {
        label: `Opened · ${lastMsg.timestamp}`,
        kind: 'opened-snap' as const
      };
    }

    if (lastMsg.type === 'reel') {
      return {
        label:
          lastMsg.sender === 'me'
            ? `Sent reel · ${lastMsg.timestamp}`
            : `Shared a reel · ${lastMsg.timestamp}`,
        kind: lastMsg.sender === 'me' ? ('sent-chat' as const) : ('received-chat' as const)
      };
    }

    if (lastMsg.type === 'post') {
      return {
        label:
          lastMsg.sender === 'me'
            ? `Sent post · ${lastMsg.timestamp}`
            : `Shared a post · ${lastMsg.timestamp}`,
        kind: lastMsg.sender === 'me' ? ('sent-chat' as const) : ('received-chat' as const)
      };
    }

    if (lastMsg.type === 'call') {
      const modeText = lastMsg.callData?.mode === 'video' ? 'Video call' : 'Voice call';
      return {
        label: `${modeText} · ${lastMsg.timestamp}`,
        kind: lastMsg.sender === 'me' ? ('sent-chat' as const) : ('received-chat' as const)
      };
    }

    if (lastMsg.sender === 'me') {
      return {
        label: lastMsg.seen ? `Seen · ${lastMsg.timestamp}` : `Delivered · ${lastMsg.timestamp}`,
        kind: 'sent-chat' as const
      };
    }

    return {
      label: `Received · ${lastMsg.timestamp}`,
      kind: 'received-chat' as const
    };
  };

  const cleanSearch = searchQuery.trim().replace(/^@+/, '').toLowerCase();

  const fullNameByLower = new Map<string, string>();
  const relationByLower = new Map<string, string>();
  directoryUsers.forEach((u) => {
    const lower = u.username.toLowerCase();
    if (u.fullName) fullNameByLower.set(lower, u.fullName);
  });
  connections.forEach((c) => {
    const lower = c.username.toLowerCase();
    if (c.fullName) fullNameByLower.set(lower, c.fullName);
    if (c.isFollowing && c.isFollower) relationByLower.set(lower, 'Friend');
    else if (c.isFollowing) relationByLower.set(lower, 'Following');
    else if (c.isFollower) relationByLower.set(lower, 'Follower');
  });
  liveSearchFriends.forEach((u) => {
    const lower = u.username.toLowerCase();
    if (u.fullName && !fullNameByLower.has(lower)) fullNameByLower.set(lower, u.fullName);
  });

  const filteredChats = chats.filter((c) => {
    if (!cleanSearch) return true;
    const uname = c.username.toLowerCase();
    const fname = (fullNameByLower.get(uname) || '').toLowerCase();
    const display = uname === 'gemini_assistant' ? 'gemini creative' : uname;
    return uname.includes(cleanSearch) || fname.includes(cleanSearch) || display.includes(cleanSearch);
  });

  const existingChatUsernames = new Set(chats.map((c) => c.username.toLowerCase()));
  const selfLower = currentUser?.username.toLowerCase() || '';

  const extraFriendMap = new Map<string, ShareRecipientUser>();
  const registerExtraFriend = (candidate: {
    id: string;
    username: string;
    fullName?: string;
    avatar?: string;
    isPrivate?: boolean;
  }) => {
    const uname = candidate.username.trim();
    const lower = uname.toLowerCase();
    if (!lower || lower === selfLower || lower === 'gemini_assistant' || existingChatUsernames.has(lower)) {
      return;
    }
    const existing = extraFriendMap.get(lower);
    if (existing) {
      if (!existing.avatar && candidate.avatar) existing.avatar = candidate.avatar;
      if ((!existing.fullName || existing.fullName === existing.username) && candidate.fullName) {
        existing.fullName = candidate.fullName;
      }
      return;
    }
    extraFriendMap.set(lower, {
      id: candidate.id,
      username: uname,
      fullName: candidate.fullName || uname,
      avatar: candidate.avatar || '',
      isPrivate: candidate.isPrivate
    });
  };

  connections.forEach((c) =>
    registerExtraFriend({ id: c.id, username: c.username, fullName: c.fullName, avatar: c.avatar })
  );
  directoryUsers.forEach((u) => registerExtraFriend(u));
  liveSearchFriends.forEach((u) => registerExtraFriend(u));

  const matchedExtraFriends = cleanSearch
    ? Array.from(extraFriendMap.values()).filter(
        (u) =>
          u.username.toLowerCase().includes(cleanSearch) ||
          (u.fullName || '').toLowerCase().includes(cleanSearch)
      )
    : [];

  const handleOpenFriendResult = async (friend: ShareRecipientUser) => {
    if (!onOpenFriendChat || openingFriendUsername) return;
    setOpeningFriendUsername(friend.username);
    try {
      const opened = await onOpenFriendChat({ username: friend.username, avatar: friend.avatar });
      if (opened) {
        setSelectedChatId(opened.id);
        setMobileView('chat');
      }
    } finally {
      setOpeningFriendUsername(null);
    }
  };

  const handleStartCallWithFriendResult = async (
    e: React.MouseEvent,
    friend: ShareRecipientUser,
    mode: 'audio' | 'video'
  ) => {
    e.stopPropagation();
    if (!onStartCall || !onOpenFriendChat || openingFriendUsername) return;
    setOpeningFriendUsername(friend.username);
    try {
      const opened = await onOpenFriendChat({ username: friend.username, avatar: friend.avatar });
      if (opened) {
        setSelectedChatId(opened.id);
        onStartCall({
          chatId: opened.id,
          username: opened.username,
          avatar: opened.userAvatar || friend.avatar,
          mode
        });
      }
    } finally {
      setOpeningFriendUsername(null);
    }
  };

  const handleTapSnapMessage = (chatId: string, msg: Message) => {
    const duration = msg.snapDuration || 5;
    if (msg.sender === 'them') {
      if (msg.snapStatus === 'unopened') {
        setSnapTimeLeft(duration);
        setViewingSnap({ chatId, message: msg, isReplay: false });
      } else if (msg.snapStatus === 'opened') {
        setSnapTimeLeft(duration);
        setViewingSnap({ chatId, message: msg, isReplay: true });
      }
    } else if (msg.snapImageUrl) {
      setSnapTimeLeft(duration);
      setViewingSnap({ chatId, message: msg, isReplay: false });
    }
  };

  return (
    <div
      id="dm-workspace"
      className="flex w-full max-w-[430px] mx-auto h-[calc(100dvh-7.5rem)] md:h-[min(88dvh,820px)] bg-white dark:bg-zinc-950 md:rounded-3xl md:border md:border-zinc-200 md:dark:border-zinc-800 md:shadow-sm overflow-hidden"
    >
      {/* Mobile-Sized Friends & Chat Inbox */}
      <div
        id="dm-sidebar"
        className={`w-full flex-col shrink-0 bg-white dark:bg-zinc-950
          ${mobileView === 'chat' ? 'hidden' : 'flex'}
        `}
      >
        {/* Top Header */}
        <div className="px-4 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-bold text-lg tracking-tight text-zinc-950 dark:text-white truncate">
            Chat
          </h2>
        </div>

        {/* Search Input */}
        <div className="p-3 border-b border-zinc-100 dark:border-zinc-900 shrink-0">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              id="dm-search-input"
              type="text"
              placeholder="Search friends by name or username..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-100 dark:bg-zinc-900 border-none rounded-full py-2.5 pl-10 pr-10 text-xs text-zinc-900 dark:text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#FFFC00]"
            />
            {searchQuery && (
              <button
                type="button"
                id="dm-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear friend search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Friends List */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900" id="dm-chats-scroll">
          {filteredChats.length === 0 && matchedExtraFriends.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500 space-y-2">
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">No friends found</p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            <>
              {filteredChats.map((chat) => {
                const isAssistant = chat.username === 'gemini_assistant';
                const status = getChatStatus(chat);
                const isSelected = selectedChatId === chat.id;
                const hasUnopenedSnap = status.kind === 'new-snap';

                return (
                  <div
                    key={chat.id}
                    onClick={() => handleSelectChat(chat.id)}
                    id={`dm-chat-row-${chat.id}`}
                    className={`flex items-center gap-3 px-4 py-3 min-h-[64px] cursor-pointer transition-colors
                      ${isSelected
                        ? 'bg-zinc-100 dark:bg-zinc-900'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                      }
                    `}
                  >
                    {/* Avatar with Snapchat Snap Ring */}
                    <div className="relative shrink-0">
                      <div
                        className={`h-11 w-11 rounded-full overflow-hidden p-0.5 border-2 transition-colors
                          ${hasUnopenedSnap
                            ? 'border-[#F23C57]'
                            : isAssistant
                              ? 'border-purple-500'
                              : 'border-transparent'
                          }
                        `}
                      >
                        {isAssistant ? (
                          <div className="h-full w-full rounded-full bg-purple-600 flex items-center justify-center text-white">
                            <Sparkles className="h-5 w-5" />
                          </div>
                        ) : chat.userAvatar ? (
                          <img
                            src={chat.userAvatar}
                            alt={chat.username}
                            className="h-full w-full object-cover rounded-full bg-zinc-200 dark:bg-zinc-800"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="h-full w-full rounded-full bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-700 dark:text-zinc-200">
                            {chat.username.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Friend Name & Status Indicator */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold truncate text-zinc-950 dark:text-white">
                          {isAssistant ? 'Gemini Creative' : chat.username}
                        </span>
                        {!isAssistant && onlineUsers?.has(chat.username.toLowerCase()) && (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                            Online
                          </span>
                        )}
                      </div>

                      {/* Iconic Snapchat Square/Arrow Status Row */}
                      <div className="flex items-center gap-2 mt-1">
                        {status.kind === 'new-snap' && (
                          <span className="h-3 w-3 rounded-[3px] bg-[#F23C57] shrink-0" aria-hidden="true" />
                        )}
                        {status.kind === 'opened-snap' && (
                          <span className="h-3 w-3 rounded-[3px] border-2 border-[#F23C57] shrink-0" aria-hidden="true" />
                        )}
                        {status.kind === 'sent-snap' && (
                          <span className="h-3 w-3 rounded-[3px] bg-[#F23C57]/30 border border-[#F23C57] shrink-0" aria-hidden="true" />
                        )}
                        {status.kind === 'received-chat' && (
                          <span className="h-3 w-3 rounded-[3px] bg-[#0FADFF] shrink-0" aria-hidden="true" />
                        )}
                        {status.kind === 'typing' && (
                          <motion.span
                            className="h-3 w-3 rounded-[3px] bg-[#0FADFF] shrink-0"
                            animate={{ scale: [1, 1.25, 1], opacity: [0.85, 1, 0.85] }}
                            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
                            aria-hidden="true"
                          />
                        )}
                        {status.kind === 'sent-chat' && (
                          <span className="h-3 w-3 rounded-[3px] border-2 border-[#0FADFF] shrink-0" aria-hidden="true" />
                        )}
                        {status.kind === 'idle' && (
                          <span className="h-3 w-3 rounded-[3px] border-2 border-zinc-300 dark:border-zinc-700 shrink-0" aria-hidden="true" />
                        )}

                        <span
                          className={`text-xs truncate tabular-nums
                            ${status.kind === 'new-snap'
                              ? 'font-bold text-[#F23C57]'
                              : status.kind === 'typing'
                                ? 'font-bold text-[#0FADFF]'
                                : 'font-medium text-zinc-500 dark:text-zinc-400'
                            }
                          `}
                        >
                          {status.label}
                        </span>
                      </div>
                    </div>

                    {/* Quick Calling Logos on Friend Row */}
                    {!isAssistant && onStartCall && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          id={`dm-row-voice-call-${chat.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartCall({
                              chatId: chat.id,
                              username: chat.username,
                              avatar: chat.userAvatar,
                              mode: 'audio'
                            });
                          }}
                          title={`Voice call @${chat.username}`}
                          aria-label={`Voice call @${chat.username}`}
                          className="min-h-[44px] min-w-[44px] rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Phone className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          id={`dm-row-video-call-${chat.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartCall({
                              chatId: chat.id,
                              username: chat.username,
                              avatar: chat.userAvatar,
                              mode: 'video'
                            });
                          }}
                          title={`Video call @${chat.username}`}
                          aria-label={`Video call @${chat.username}`}
                          className="min-h-[44px] min-w-[44px] rounded-full hover:bg-sky-50 dark:hover:bg-sky-950/50 text-zinc-600 dark:text-zinc-300 hover:text-sky-600 dark:hover:text-sky-400 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Video className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {matchedExtraFriends.length > 0 && (
                <div id="dm-search-friends-results">
                  <div className="px-4 py-2 bg-zinc-50 dark:bg-zinc-900/60 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    Friends &amp; People
                  </div>
                  {matchedExtraFriends.map((friend) => {
                    const relation = relationByLower.get(friend.username.toLowerCase());
                    const isOnline = onlineUsers?.has(friend.username.toLowerCase());
                    const isOpening = openingFriendUsername === friend.username;
                    return (
                      <div
                        key={friend.username}
                        id={`dm-friend-search-row-${friend.username}`}
                        onClick={() => handleOpenFriendResult(friend)}
                        className="flex items-center gap-3 px-4 py-3 min-h-[64px] cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors"
                      >
                        <div className="h-11 w-11 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0 flex items-center justify-center">
                          {friend.avatar ? (
                            <img
                              src={friend.avatar}
                              alt={friend.username}
                              className="h-full w-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                              {friend.username.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold truncate text-zinc-950 dark:text-white">
                              {friend.username}
                            </span>
                            {isOnline && (
                              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                                Online
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {isOpening
                              ? 'Opening chat...'
                              : friend.fullName && friend.fullName !== friend.username
                                ? `${friend.fullName}${relation ? ` · ${relation}` : ''}`
                                : relation
                                  ? `${relation} · Tap to chat`
                                  : 'Tap to start chat'}
                          </p>
                        </div>

                        {onStartCall && onOpenFriendChat && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              id={`dm-friend-voice-call-${friend.username}`}
                              onClick={(e) => handleStartCallWithFriendResult(e, friend, 'audio')}
                              title={`Voice call @${friend.username}`}
                              aria-label={`Voice call @${friend.username}`}
                              className="min-h-[44px] min-w-[44px] rounded-full hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Phone className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              id={`dm-friend-video-call-${friend.username}`}
                              onClick={(e) => handleStartCallWithFriendResult(e, friend, 'video')}
                              title={`Video call @${friend.username}`}
                              aria-label={`Video call @${friend.username}`}
                              className="min-h-[44px] min-w-[44px] rounded-full hover:bg-sky-50 dark:hover:bg-sky-950/50 text-zinc-600 dark:text-zinc-300 hover:text-sky-600 dark:hover:text-sky-400 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Video className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile-Sized Conversation Thread */}
      <div
        id="dm-conversation-window"
        className={`w-full flex-1 flex-col bg-white dark:bg-zinc-950
          ${mobileView === 'list' ? 'hidden' : 'flex'}
        `}
      >
        {activeChat ? (
          <>
            {/* Chat Toolbar (Mobile-sized header) */}
            <div
              className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-zinc-950"
              id="dm-chat-header"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-zinc-600 dark:text-zinc-300 cursor-pointer -ml-1.5 shrink-0"
                  id="dm-mobile-back"
                  aria-label="Back to chats"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <AnimatePresence mode="wait" initial={false}>
                  {activeChat.typing ? (
                    <motion.div
                      key="dm-header-typing"
                      id="dm-header-typing-indicator"
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.96 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="flex items-center gap-2 min-w-0"
                    >
                      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0FADFF] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0FADFF]" />
                      </span>
                      <span className="text-xs font-bold text-[#0FADFF] truncate">
                        {activeChat.username === 'gemini_assistant' ? 'Gemini Creative' : activeChat.username} is typing
                      </span>
                      <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                        {[0, 1, 2].map((dot) => (
                          <motion.span
                            key={dot}
                            className="h-1.5 w-1.5 rounded-full bg-[#0FADFF]"
                            animate={{ y: [0, -3.5, 0], opacity: [0.45, 1, 0.45] }}
                            transition={{
                              duration: 0.75,
                              repeat: Infinity,
                              delay: dot * 0.14,
                              ease: 'easeInOut'
                            }}
                          />
                        ))}
                      </span>
                    </motion.div>
                  ) : (
                    <motion.span
                      key="dm-header-idle"
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate"
                    >
                      Tap any chat to Save · Unsaved messages clear on Clear Unsaved
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {activeChat.username !== 'gemini_assistant' && onStartCall && (
                  <>
                    <button
                      type="button"
                      id="dm-voice-call-btn"
                      onClick={() =>
                        onStartCall({
                          chatId: activeChat.id,
                          username: activeChat.username,
                          avatar: activeChat.userAvatar,
                          mode: 'audio'
                        })
                      }
                      title={`Voice call @${activeChat.username}`}
                      aria-label={`Voice call @${activeChat.username}`}
                      className="min-h-[44px] min-w-[44px] rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Phone className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      id="dm-video-call-btn"
                      onClick={() =>
                        onStartCall({
                          chatId: activeChat.id,
                          username: activeChat.username,
                          avatar: activeChat.userAvatar,
                          mode: 'video'
                        })
                      }
                      title={`Video call @${activeChat.username}`}
                      aria-label={`Video call @${activeChat.username}`}
                      className="min-h-[44px] min-w-[44px] rounded-full border border-sky-200 dark:border-sky-800/60 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-xs font-semibold text-sky-700 dark:text-sky-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Video className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onClearUnsaved(activeChat.id)}
                  title="Clear unsaved messages"
                  aria-label="Clear unsaved messages"
                  className="min-h-[44px] min-w-[44px] rounded-full border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  id="dm-clear-unsaved"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {callBannerError && (
              <div
                id="dm-call-error-banner"
                className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/50 flex items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300 shrink-0"
              >
                <span>{callBannerError}</span>
                {onDismissCallError && (
                  <button
                    type="button"
                    onClick={onDismissCallError}
                    className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer"
                    aria-label="Dismiss call notice"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Conversation Thread (Snapchat Vertical-Bar Layout) */}
            <div
              ref={scrollRef}
              id="dm-messages-container"
              className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-4"
            >
              {activeChat.username === 'gemini_assistant' && activeChat.messages.length === 0 && (
                <div
                  className="bg-zinc-100 dark:bg-zinc-900 rounded-2xl p-4 text-xs text-center space-y-1.5 text-zinc-700 dark:text-zinc-300"
                  id="gemini-assistant-helper"
                >
                  <p className="font-bold flex items-center justify-center gap-1.5 text-purple-600 dark:text-purple-400">
                    <Sparkles className="h-4 w-4" /> Gemini Creative Chat
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Send a Snap or chat for instant caption ideas, aesthetic prompts, and creative feedback.
                  </p>
                </div>
              )}

              {activeChat.messages.length === 0 && activeChat.username !== 'gemini_assistant' && (
                <div className="py-16 text-center text-xs text-zinc-400 space-y-2">
                  <p className="font-semibold text-zinc-600 dark:text-zinc-300">No saved messages</p>
                  <p>Send a chat or photo below to start the conversation.</p>
                </div>
              )}

              {activeChat.messages.map((m, idx) => {
                const isMe = m.sender === 'me';
                const isLatestMessage = idx === activeChat.messages.length - 1;
                const isAssistant = !isMe && activeChat.username === 'gemini_assistant';

                const barColorClass = isMe
                  ? 'bg-[#F23C57]'
                  : isAssistant
                    ? 'bg-purple-500'
                    : 'bg-[#0FADFF]';

                // Render Snapchat Snap Card
                if (m.type === 'snap') {
                  const isUnopenedIncoming = !isMe && m.snapStatus === 'unopened';
                  const isOpenedIncoming = !isMe && m.snapStatus === 'opened';
                  const isReplayedIncoming = !isMe && m.snapStatus === 'replayed';

                  return (
                    <div key={m.id} id={`dm-message-row-${m.id}`} className={`space-y-1 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                      <span className="text-[10px] text-zinc-400 tabular-nums">{m.timestamp}</span>

                      <div className={`flex items-stretch gap-3 max-w-sm w-full ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div className={`w-[3px] rounded-full shrink-0 ${barColorClass}`} />
                        <button
                          type="button"
                          onClick={() => handleTapSnapMessage(activeChat.id, m)}
                          disabled={isReplayedIncoming}
                          className={`min-h-[48px] flex-1 text-left px-3.5 py-3 rounded-xl border transition-all flex items-center justify-between gap-3
                            ${isUnopenedIncoming
                              ? 'bg-[#F23C57]/10 border-[#F23C57]/40 hover:bg-[#F23C57]/15 cursor-pointer'
                              : isOpenedIncoming
                                ? 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer'
                                : isReplayedIncoming
                                  ? 'bg-zinc-50/50 dark:bg-zinc-900/40 border-zinc-200/60 dark:border-zinc-800/60 opacity-70 cursor-default'
                                  : 'bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer'
                            }
                          `}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {isUnopenedIncoming ? (
                              <span className="h-4 w-4 rounded-[4px] bg-[#F23C57] shrink-0" />
                            ) : isMe ? (
                              <span className="h-4 w-4 rounded-[4px] bg-[#F23C57]/25 border-2 border-[#F23C57] shrink-0" />
                            ) : (
                              <span className="h-4 w-4 rounded-[4px] border-2 border-[#F23C57] shrink-0" />
                            )}

                            <div className="min-w-0">
                              <span
                                className={`text-xs font-bold block truncate
                                  ${isUnopenedIncoming ? 'text-[#F23C57]' : 'text-zinc-800 dark:text-zinc-200'}
                                `}
                              >
                                {isUnopenedIncoming
                                  ? 'Photo Snap · Tap to view'
                                  : isOpenedIncoming
                                    ? 'Opened · Tap to replay'
                                    : isReplayedIncoming
                                      ? 'Snap replayed'
                                      : 'Snap sent · Delivered'}
                              </span>
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                {m.snapDuration || 5}s photo snap
                              </span>
                            </div>
                          </div>

                          {isOpenedIncoming && (
                            <RotateCcw className="h-4 w-4 text-zinc-500 shrink-0" />
                          )}
                        </button>
                      </div>

                      {isLatestMessage && isMe && (
                        <div
                          id={`dm-read-receipt-${m.id}`}
                          className="flex items-center justify-end gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 pt-0.5 pr-1"
                        >
                          {m.seen ? (
                            <>
                              <CheckCheck className="h-3.5 w-3.5 text-[#0FADFF]" />
                              <span>Seen</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5 text-zinc-400" />
                              <span>Delivered</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                // Render Instagram-style Shared Reel Card
                if (m.type === 'reel' && m.sharedReel) {
                  const reel = m.sharedReel;
                  const isVideoReel =
                    /^data:video\//i.test(reel.mediaUrl) ||
                    /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(reel.mediaUrl);
                  const hasCustomNote = Boolean(m.text && m.text.trim() && m.text !== 'Shared a reel');

                  return (
                    <div
                      key={m.id}
                      id={`dm-message-row-${m.id}`}
                      className={`space-y-1.5 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-zinc-400 tabular-nums">{m.timestamp}</span>

                      <div className={`flex items-stretch gap-3 max-w-xs ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div className={`w-[3px] rounded-full shrink-0 ${barColorClass}`} />
                        <div className={`space-y-1.5 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                          <button
                            type="button"
                            id={`dm-shared-reel-${m.id}`}
                            onClick={() => onOpenSharedReel?.(reel)}
                            className="relative w-44 aspect-[9/14] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 shadow-sm group cursor-pointer text-left"
                          >
                            {isVideoReel ? (
                              <video
                                src={reel.mediaUrl}
                                muted
                                playsInline
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <img
                                src={reel.mediaUrl}
                                alt={`Reel by @${reel.username}`}
                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                referrerPolicy="no-referrer"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80 pointer-events-none" />

                            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <div className="h-6 w-6 rounded-full overflow-hidden border border-white/40 bg-zinc-800 flex items-center justify-center shrink-0">
                                  {reel.userAvatar ? (
                                    <img
                                      src={reel.userAvatar}
                                      alt={reel.username}
                                      className="h-full w-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <span className="text-[9px] font-bold text-white">
                                      {reel.username.charAt(0).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] font-bold text-white truncate drop-shadow">
                                  @{reel.username}
                                </span>
                              </div>
                              <Film className="h-4 w-4 text-white shrink-0 drop-shadow" />
                            </div>

                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="h-10 w-10 rounded-full bg-black/50 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                                <Play className="h-4 w-4 fill-white ml-0.5" />
                              </span>
                            </div>

                            {reel.caption && (
                              <div className="absolute bottom-2.5 left-2.5 right-2.5">
                                <p className="text-[11px] text-white/95 line-clamp-2 leading-snug drop-shadow">
                                  {reel.caption}
                                </p>
                              </div>
                            )}
                          </button>

                          {hasCustomNote && (
                            <p className="text-xs text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-900 px-3 py-1.5 rounded-xl max-w-[210px]">
                              {m.text}
                            </p>
                          )}
                        </div>
                      </div>

                      {isLatestMessage && isMe && (
                        <div
                          id={`dm-read-receipt-${m.id}`}
                          className="flex items-center justify-end gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 pt-0.5 pr-1"
                        >
                          {m.seen ? (
                            <>
                              <CheckCheck className="h-3.5 w-3.5 text-[#0FADFF]" />
                              <span>Seen</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5 text-zinc-400" />
                              <span>Delivered</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                // Render Instagram-style Shared Post Card
                if (m.type === 'post' && m.sharedPost) {
                  const sharedPost = m.sharedPost;
                  const isVideoPostMedia =
                    sharedPost.mediaType === 'video' ||
                    /^data:video\//i.test(sharedPost.imageUrl) ||
                    /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(sharedPost.imageUrl);
                  const hasCustomNote = Boolean(
                    m.text && m.text.trim() && m.text !== 'Shared a post'
                  );

                  return (
                    <div
                      key={m.id}
                      id={`dm-message-row-${m.id}`}
                      className={`space-y-1.5 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-zinc-400 tabular-nums">{m.timestamp}</span>

                      <div
                        className={`flex items-stretch gap-3 max-w-xs ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                      >
                        <div className={`w-[3px] rounded-full shrink-0 ${barColorClass}`} />
                        <div
                          className={`space-y-1.5 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <button
                            type="button"
                            id={`dm-shared-post-${m.id}`}
                            onClick={() => onOpenSharedPost?.(sharedPost)}
                            className="w-52 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-sm group cursor-pointer text-left"
                          >
                            {/* Post Author Header */}
                            <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-100 dark:border-zinc-900">
                              <div className="h-6 w-6 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0">
                                {sharedPost.userAvatar ? (
                                  <img
                                    src={sharedPost.userAvatar}
                                    alt={sharedPost.username}
                                    className="h-full w-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <span className="text-[9px] font-bold text-zinc-700 dark:text-zinc-200">
                                    {sharedPost.username.charAt(0).toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-bold text-zinc-900 dark:text-white truncate">
                                  @{sharedPost.username}
                                </p>
                                {sharedPost.userLocation && (
                                  <p className="text-[9px] text-zinc-500 flex items-center gap-0.5 truncate">
                                    <MapPin className="h-2.5 w-2.5 shrink-0" />
                                    <span className="truncate">{sharedPost.userLocation}</span>
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Post Media Preview */}
                            <div className="relative aspect-square w-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
                              {isVideoPostMedia ? (
                                <>
                                  <video
                                    src={sharedPost.imageUrl}
                                    muted
                                    playsInline
                                    className="h-full w-full object-cover"
                                  />
                                  <span className="absolute top-2 right-2 h-6 w-6 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center text-white">
                                    <Play className="h-3 w-3 fill-white ml-0.5" />
                                  </span>
                                </>
                              ) : (
                                <img
                                  src={sharedPost.imageUrl}
                                  alt={`Post by @${sharedPost.username}`}
                                  className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  referrerPolicy="no-referrer"
                                />
                              )}
                            </div>

                            {/* Caption Preview */}
                            {sharedPost.caption && (
                              <div className="px-3 py-2">
                                <p className="text-[11px] text-zinc-700 dark:text-zinc-300 line-clamp-2 leading-snug">
                                  <span className="font-bold text-zinc-900 dark:text-white mr-1">
                                    {sharedPost.username}
                                  </span>
                                  {sharedPost.caption}
                                </p>
                              </div>
                            )}
                          </button>

                          {hasCustomNote && (
                            <p className="text-xs text-zinc-800 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-900 px-3 py-1.5 rounded-xl max-w-[210px]">
                              {m.text}
                            </p>
                          )}
                        </div>
                      </div>

                      {isLatestMessage && isMe && (
                        <div
                          id={`dm-read-receipt-${m.id}`}
                          className="flex items-center justify-end gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 pt-0.5 pr-1"
                        >
                          {m.seen ? (
                            <>
                              <CheckCheck className="h-3.5 w-3.5 text-[#0FADFF]" />
                              <span>Seen</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5 text-zinc-400" />
                              <span>Delivered</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                // Render Call Log Event Card
                if (m.type === 'call' && m.callData) {
                  const isMissedOrDeclined =
                    m.callData.status === 'missed' || m.callData.status === 'declined';
                  const isVideoCall = m.callData.mode === 'video';

                  return (
                    <div
                      key={m.id}
                      id={`dm-message-row-${m.id}`}
                      className={`space-y-1 flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-zinc-400 tabular-nums">{m.timestamp}</span>

                      <div className={`flex items-stretch gap-3 max-w-xs w-full ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                        <div
                          className={`w-[3px] rounded-full shrink-0 ${
                            isMissedOrDeclined ? 'bg-red-500' : barColorClass
                          }`}
                        />
                        <div className="flex-1 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                                isMissedOrDeclined
                                  ? 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                                  : 'bg-zinc-200/80 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200'
                              }`}
                            >
                              {isMissedOrDeclined ? (
                                <PhoneMissed className="h-4 w-4" />
                              ) : isVideoCall ? (
                                <Video className="h-4 w-4" />
                              ) : (
                                <Phone className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-semibold truncate tabular-nums ${
                                  isMissedOrDeclined
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-zinc-900 dark:text-zinc-100'
                                }`}
                              >
                                {m.text}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                {isVideoCall ? 'Video call' : 'Voice call'}
                              </p>
                            </div>
                          </div>

                          {onStartCall && activeChat.username !== 'gemini_assistant' && (
                            <button
                              type="button"
                              id={`dm-callback-${m.id}`}
                              onClick={() =>
                                onStartCall({
                                  chatId: activeChat.id,
                                  username: activeChat.username,
                                  avatar: activeChat.userAvatar,
                                  mode: isVideoCall ? 'video' : 'audio'
                                })
                              }
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
                            >
                              Call back
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                // Render Snapchat Vertical-Bar Text Message (without sender name label)
                return (
                  <div key={m.id} id={`dm-message-row-${m.id}`} className={`space-y-1 group flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-zinc-400 tabular-nums">{m.timestamp}</span>
                      {m.saved && (
                        <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                          Saved
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleSaveMessage(activeChat.id, m.id)}
                      className={`max-w-[85%] text-left flex items-stretch gap-3 py-1.5 px-2.5 rounded-xl transition-colors cursor-pointer
                        ${isMe ? 'flex-row-reverse' : 'flex-row'}
                        ${m.saved
                          ? 'bg-zinc-100 dark:bg-zinc-900'
                          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                        }
                      `}
                      title={m.saved ? 'Saved in chat (tap to unsave)' : 'Tap to save in chat'}
                    >
                      <div className={`w-[3px] rounded-full shrink-0 ${barColorClass}`} />
                      <div className="flex items-center gap-3">
                        <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
                          {m.text}
                        </p>
                        <span className="text-[10px] font-medium text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                          {m.saved ? 'Saved' : 'Save'}
                        </span>
                      </div>
                    </button>

                    {isLatestMessage && isMe && (
                      <div
                        id={`dm-read-receipt-${m.id}`}
                        className="flex items-center justify-end gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 pt-0.5 pr-1"
                      >
                        {m.seen ? (
                          <>
                            <CheckCheck className="h-3.5 w-3.5 text-[#0FADFF]" />
                            <span>Seen</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5 text-zinc-400" />
                            <span>Delivered</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Typing Indicator */}
              <AnimatePresence>
                {activeChat.typing && (
                  <motion.div
                    key="dm-thread-typing"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-1"
                    id="dm-typing-indicator"
                  >
                    <div className="flex items-center gap-3 py-1">
                      <div className="w-[3px] h-5 rounded-full bg-[#0FADFF]" />
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0FADFF]/10">
                        {[0, 1, 2].map((dot) => (
                          <motion.span
                            key={dot}
                            className="h-2 w-2 bg-[#0FADFF] rounded-full"
                            animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
                            transition={{
                              duration: 0.75,
                              repeat: Infinity,
                              delay: dot * 0.15,
                              ease: 'easeInOut'
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Composer Bar (Thumb Zone - no camera logo) */}
            <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shrink-0">
              <form onSubmit={handleSend} className="flex items-center gap-2" id="dm-composer-form">

                <input
                  type="text"
                  placeholder="Send a chat..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 min-h-[44px] bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 rounded-full px-4 text-sm focus:outline-none text-zinc-950 dark:text-white placeholder-zinc-500"
                  id="dm-composer-input"
                />

                {!inputText.trim() ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickEmoji('🔥')}
                      className="min-h-[44px] min-w-[44px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center justify-center text-base cursor-pointer transition-colors"
                      aria-label="Send fire reaction"
                    >
                      🔥
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickEmoji('❤️')}
                      className="min-h-[44px] min-w-[44px] rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 flex items-center justify-center text-base cursor-pointer transition-colors"
                      aria-label="Send heart reaction"
                    >
                      ❤️
                    </button>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="min-h-[44px] min-w-[44px] bg-[#0FADFF] hover:bg-[#0099eb] text-white rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    id="dm-composer-submit"
                    aria-label="Send chat"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </form>
            </div>
          </>
        ) : (
          <div
            className="flex-1 flex flex-col items-center justify-center p-6 text-center text-zinc-400 space-y-2"
            id="dm-no-active-chat"
          >
            <MessageSquare className="h-12 w-12 text-zinc-300 stroke-[1.5px]" />
            <h3 className="font-bold text-sm text-zinc-700 dark:text-zinc-300">Your Chats</h3>
            <p className="text-xs max-w-xs">
              Select a friend from the list to view Snaps and send disappearing chats.
            </p>
          </div>
        )}
      </div>

      {/* Fullscreen Snap Viewer Modal */}
      {viewingSnap && (
        <div
          className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4"
          onClick={handleFinishViewingSnap}
          id="snap-viewer-overlay"
        >
          <div
            className="relative w-full max-w-sm aspect-[3/4] rounded-3xl overflow-hidden bg-zinc-900 shadow-2xl border border-white/10 flex items-center justify-center"
            onClick={(e) => {
              e.stopPropagation();
              handleFinishViewingSnap();
            }}
          >
            <img
              src={viewingSnap.message.snapImageUrl}
              alt={viewingSnap.message.snapCaption || 'Photo Snap'}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />

            {/* Top Progress & Timer */}
            <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/75 via-black/30 to-transparent space-y-3">
              <div className="h-1 w-full bg-white/25 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#FFFC00] transition-all duration-1000 ease-linear"
                  style={{
                    width: `${(snapTimeLeft / (viewingSnap.message.snapDuration || 5)) * 100}%`
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-white">
                <span className="text-xs text-white/75 tabular-nums">
                  {viewingSnap.message.timestamp}
                </span>

                <div className="flex items-center gap-2">
                  <span className="h-7 w-7 rounded-full border-2 border-[#FFFC00] text-xs font-bold flex items-center justify-center tabular-nums">
                    {snapTimeLeft}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFinishViewingSnap();
                    }}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
                    aria-label="Close snap"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Classic Snapchat Translucent Horizontal Caption Bar */}
            {viewingSnap.message.snapCaption && (
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-black/65 backdrop-blur-xs py-2.5 px-4 text-center">
                <p className="text-white text-sm font-medium leading-snug">
                  {viewingSnap.message.snapCaption}
                </p>
              </div>
            )}

            <div className="absolute bottom-4 inset-x-0 text-center">
              <span className="text-[11px] font-medium text-white/80 bg-black/40 px-3 py-1 rounded-full">
                Tap anywhere to close
              </span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
