import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  Check,
  Send,
  Link2,
  PlusCircle,
  Share2,
  Film,
  Users,
  Lock,
  Globe
} from 'lucide-react';
import { motion } from 'motion/react';
import { FollowConnection, ShareRecipientUser } from '../types';

export interface ShareableReel {
  id: string;
  username: string;
  userAvatar: string;
  mediaUrl: string;
  caption: string;
  musicTrack?: string;
  isPrivateAuthor?: boolean;
}

interface ShareReelSheetProps {
  reel: ShareableReel;
  itemType?: 'reel' | 'post';
  connections: FollowConnection[];
  directoryUsers?: ShareRecipientUser[];
  currentUsername?: string | null;
  isSignedIn: boolean;
  onClose: () => void;
  onSendToFriends: (
    itemId: string,
    recipients: string[],
    note?: string
  ) => Promise<{ ok: boolean; sentCount?: number; error?: string }>;
  onAddToStory?: (item: ShareableReel) => Promise<{ ok: boolean; error?: string }>;
  onRequireSignIn?: () => void;
}

function isVideoMediaUrl(url: string): boolean {
  const clean = (url || '').trim();
  return /^data:video\//i.test(clean) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(clean);
}

export default function ShareReelSheet({
  reel,
  itemType = 'reel',
  connections,
  directoryUsers = [],
  currentUsername,
  isSignedIn,
  onClose,
  onSendToFriends,
  onAddToStory,
  onRequireSignIn
}: ShareReelSheetProps) {
  const itemLabel = itemType === 'post' ? 'Post' : 'Reel';
  const itemNoun = itemType === 'post' ? 'post' : 'reel';
  const isPrivateAuthor = Boolean(reel.isPrivateAuthor);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUsernames, setSelectedUsernames] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [addingStory, setAddingStory] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [addedToStory, setAddedToStory] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [sentNotice, setSentNotice] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const eligibleRecipients = useMemo(() => {
    const selfLower = (currentUsername || '').trim().toLowerCase();
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');

    const networkList = connections
      .filter((c) => c.isFollowing || c.isFollower)
      .filter((c) => !(selfLower && c.username.toLowerCase() === selfLower))
      .map((c) => ({
        id: c.id,
        username: c.username,
        fullName: c.fullName,
        avatar: c.avatar,
        relationLabel:
          c.isFollowing && c.isFollower
            ? 'Mutual'
            : c.isFollowing
              ? 'Following'
              : 'Follower'
      }));

    let combined = networkList;
    if (!isPrivateAuthor) {
      const seen = new Set(networkList.map((u) => u.username.toLowerCase()));
      const extraEveryone = directoryUsers
        .filter((u) => {
          const lower = u.username.toLowerCase();
          if (!lower || lower === 'guest' || lower === 'gemini_assistant') return false;
          if (selfLower && lower === selfLower) return false;
          if (seen.has(lower)) return false;
          seen.add(lower);
          return true;
        })
        .map((u) => ({
          id: `dir_${u.id}`,
          username: u.username,
          fullName: u.fullName || u.username,
          avatar: u.avatar || '',
          relationLabel: 'Everyone'
        }));
      combined = [...networkList, ...extraEveryone];
    }

    if (!q) return combined;
    return combined.filter(
      (c) =>
        c.username.toLowerCase().includes(q) ||
        (c.fullName && c.fullName.toLowerCase().includes(q))
    );
  }, [connections, directoryUsers, currentUsername, searchQuery, isPrivateAuthor]);

  const toggleRecipient = (username: string) => {
    setFeedbackError('');
    setSelectedUsernames((prev) =>
      prev.some((u) => u.toLowerCase() === username.toLowerCase())
        ? prev.filter((u) => u.toLowerCase() !== username.toLowerCase())
        : [...prev, username]
    );
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isSignedIn) {
      onRequireSignIn?.();
      return;
    }
    if (selectedUsernames.length === 0 || sending) return;
    setSending(true);
    setFeedbackError('');
    try {
      const res = await onSendToFriends(reel.id, selectedUsernames, note.trim() || undefined);
      if (!res.ok) {
        setFeedbackError(res.error || `Could not share ${itemNoun}.`);
        return;
      }
      const count = res.sentCount || selectedUsernames.length;
      setSentNotice(
        count === 1
          ? `Sent to @${selectedUsernames[0]}`
          : `Sent to ${count} friends`
      );
      window.setTimeout(() => {
        onClose();
      }, 850);
    } finally {
      setSending(false);
    }
  };

  const shareUrl = useMemo(() => {
    const paramKey = itemType === 'post' ? 'post' : 'reel';
    if (typeof window === 'undefined') return `/?${paramKey}=${encodeURIComponent(reel.id)}`;
    return `${window.location.origin}/?${paramKey}=${encodeURIComponent(reel.id)}`;
  }, [reel.id, itemType]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = shareUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setFeedbackError('Could not copy link to clipboard.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${itemLabel} by @${reel.username}`,
          text: reel.caption || `Check out @${reel.username}'s ${itemNoun} on Chatmat`,
          url: shareUrl
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  const handleShareToStory = async () => {
    if (!isSignedIn) {
      onRequireSignIn?.();
      return;
    }
    if (!onAddToStory || addingStory || addedToStory) return;
    setAddingStory(true);
    setFeedbackError('');
    try {
      const res = await onAddToStory(reel);
      if (!res.ok) {
        setFeedbackError(res.error || `Could not add ${itemNoun} to your story.`);
        return;
      }
      setAddedToStory(true);
      window.setTimeout(() => {
        onClose();
      }, 950);
    } finally {
      setAddingStory(false);
    }
  };

  return (
    <div
      id="share-reel-backdrop"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <motion.div
        id="share-reel-sheet"
        onClick={(e) => e.stopPropagation()}
        initial={{ y: '100%', opacity: 0.9 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0.9 }}
        transition={{ type: 'spring', damping: 28, stiffness: 280 }}
        className="w-full max-w-md bg-white dark:bg-zinc-950 rounded-t-3xl md:rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Drag Handle & Header */}
        <div className="pt-2.5 pb-3 px-4 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <div className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700 mx-auto mb-2.5 md:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`h-10 ${
                  itemType === 'post' ? 'w-10' : 'w-8'
                } rounded-lg overflow-hidden bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0 flex items-center justify-center`}
              >
                {isVideoMediaUrl(reel.mediaUrl) ? (
                  <video
                    src={reel.mediaUrl}
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : reel.mediaUrl ? (
                  <img
                    src={reel.mediaUrl}
                    alt={reel.username}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Film className="h-4 w-4 text-zinc-400" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white leading-tight">
                  Share {itemLabel}
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  @{reel.username}{reel.caption ? ` · ${reel.caption}` : ''}
                </p>
                <p
                  id="share-sheet-audience-scope"
                  className="text-[10px] font-semibold mt-0.5 inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300"
                >
                  {isPrivateAuthor ? (
                    <>
                      <Lock className="h-3 w-3 text-purple-600 dark:text-purple-400 shrink-0" />
                      Private account · Following &amp; followers only
                    </>
                  ) : (
                    <>
                      <Globe className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      Public account · Share with everyone
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              id="share-reel-close-btn"
              onClick={onClose}
              aria-label="Close share sheet"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-4 pt-3 pb-2 shrink-0">
          <div className="relative">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              id="share-reel-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isPrivateAuthor
                  ? 'Search following & followers...'
                  : 'Search everyone to share...'
              }
              className="w-full min-h-[42px] bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 rounded-xl pl-10 pr-4 text-xs text-zinc-900 dark:text-white placeholder-zinc-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Status Feedback */}
        {feedbackError && (
          <div
            role="alert"
            id="share-reel-error"
            className="mx-4 mt-1 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {feedbackError}
          </div>
        )}

        {sentNotice && (
          <div
            id="share-reel-sent-notice"
            className="mx-4 mt-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5"
          >
            <Check className="h-4 w-4 shrink-0" /> {sentNotice}
          </div>
        )}

        {/* Recipients Grid (Following & Followers only) */}
        <div className="flex-1 overflow-y-auto px-4 py-3 min-h-[160px]" id="share-reel-recipients">
          {!isSignedIn ? (
            <div className="py-8 text-center space-y-3">
              <Users className="h-7 w-7 text-zinc-400 mx-auto" />
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isPrivateAuthor
                  ? `Sign in to send private ${itemNoun}s to followers and following.`
                  : `Sign in to send ${itemNoun}s directly to anyone.`}
              </p>
              {onRequireSignIn && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireSignIn();
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Sign In
                </button>
              )}
            </div>
          ) : eligibleRecipients.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <Users className="h-7 w-7 text-zinc-400 mx-auto" />
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {searchQuery
                  ? 'No matching people found'
                  : isPrivateAuthor
                    ? 'No followers or following yet'
                    : 'No people available to share with'}
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-[260px] mx-auto">
                {isPrivateAuthor
                  ? `Private account ${itemNoun}s can only be shared with followers and accounts you follow.`
                  : `Public account ${itemNoun}s can be shared with anyone on Chatmat.`}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {eligibleRecipients.map((person) => {
                const isSelected = selectedUsernames.some(
                  (u) => u.toLowerCase() === person.username.toLowerCase()
                );

                return (
                  <button
                    key={person.id}
                    type="button"
                    id={`share-recipient-${person.username}`}
                    onClick={() => toggleRecipient(person.username)}
                    aria-pressed={isSelected}
                    className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer group"
                  >
                    <div
                      className={`relative h-14 w-14 rounded-full p-0.5 transition-all ${
                        isSelected
                          ? 'ring-2 ring-purple-600 dark:ring-purple-400 scale-[1.03]'
                          : 'ring-1 ring-zinc-200 dark:ring-zinc-800'
                      }`}
                    >
                      <div className="h-full w-full rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
                        {person.avatar ? (
                          <img
                            src={person.avatar}
                            alt={person.username}
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                            {person.username.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-purple-600 text-white border-2 border-white dark:border-zinc-950 flex items-center justify-center shadow-sm">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 truncate w-full text-center">
                      @{person.username}
                    </span>
                    <span className="text-[10px] text-zinc-500 dark:text-zinc-400 -mt-1">
                      {person.relationLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Note + Send Button when recipients selected */}
        {selectedUsernames.length > 0 && (
          <form
            onSubmit={handleSend}
            className="px-4 py-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 space-y-2.5 shrink-0"
          >
            <input
              type="text"
              id="share-reel-note-input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Write a message..."
              maxLength={300}
              className="w-full min-h-[40px] bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 text-xs text-zinc-900 dark:text-white placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
            <button
              type="submit"
              id="share-reel-send-btn"
              disabled={sending}
              className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Send className="h-4 w-4" />
              {sending
                ? 'Sending...'
                : selectedUsernames.length === 1
                  ? `Send to @${selectedUsernames[0]}`
                  : `Send (${selectedUsernames.length})`}
            </button>
          </form>
        )}

        {/* Instagram-style Bottom Quick Share Row */}
        <div
          id="share-reel-quick-actions"
          className="px-4 py-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-around gap-2 shrink-0"
        >
          {onAddToStory && (
            <button
              type="button"
              id="share-reel-add-story-btn"
              onClick={handleShareToStory}
              disabled={addingStory}
              className="flex flex-col items-center gap-1.5 min-w-[72px] cursor-pointer group disabled:opacity-60"
            >
              <span
                className={`h-12 w-12 rounded-full flex items-center justify-center transition-colors border ${
                  addedToStory
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 group-hover:bg-zinc-200 dark:group-hover:bg-zinc-800'
                }`}
              >
                {addedToStory ? <Check className="h-5 w-5" /> : <PlusCircle className="h-5 w-5" />}
              </span>
              <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                {addedToStory ? 'Added' : addingStory ? 'Adding...' : 'Add to story'}
              </span>
            </button>
          )}

          <button
            type="button"
            id="share-reel-copy-link-btn"
            onClick={handleCopyLink}
            className="flex flex-col items-center gap-1.5 min-w-[72px] cursor-pointer group"
          >
            <span
              className={`h-12 w-12 rounded-full flex items-center justify-center transition-colors border ${
                copiedLink
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 group-hover:bg-zinc-200 dark:group-hover:bg-zinc-800'
              }`}
            >
              {copiedLink ? <Check className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}
            </span>
            <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
              {copiedLink ? 'Link copied' : 'Copy link'}
            </span>
          </button>

          <button
            type="button"
            id="share-reel-native-btn"
            onClick={handleNativeShare}
            className="flex flex-col items-center gap-1.5 min-w-[72px] cursor-pointer group"
          >
            <span className="h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 group-hover:bg-zinc-200 dark:group-hover:bg-zinc-800 flex items-center justify-center transition-colors">
              <Share2 className="h-5 w-5" />
            </span>
            <span className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
              Share via
            </span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
