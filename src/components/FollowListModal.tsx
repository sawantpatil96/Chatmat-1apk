import React, { useState, useMemo, useEffect } from 'react';
import { X, Search, Lock, Users } from 'lucide-react';
import { FollowConnection } from '../types';

interface FollowListModalProps {
  isOpen: boolean;
  initialTab: 'followers' | 'following';
  username: string;
  followersCount: number;
  followingCount: number;
  connections: FollowConnection[];
  onClose: () => void;
  onToggleFollow: (target: {
    username: string;
    fullName?: string;
    avatar?: string;
    isPrivate?: boolean;
  }) => void;
  onRemoveFollower: (targetUsername: string) => void;
  onOpenProfile?: (username: string) => void;
}

export default function FollowListModal({
  isOpen,
  initialTab,
  username,
  followersCount,
  followingCount,
  connections,
  onClose,
  onToggleFollow,
  onRemoveFollower,
  onOpenProfile
}: FollowListModalProps) {
  const [activeTab, setActiveTab] = useState<'followers' | 'following'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingRemoveTarget, setPendingRemoveTarget] = useState<FollowConnection | null>(null);
  // Keep recently unfollowed usernames visible in Following tab until modal closes or tab switches
  const [sessionFollowingUsernames, setSessionFollowingUsernames] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setSearchQuery('');
      setPendingRemoveTarget(null);
      setSessionFollowingUsernames(
        connections.filter((c) => c.isFollowing).map((c) => c.username.toLowerCase())
      );
    }
  }, [isOpen, initialTab]);

  const handleSwitchTab = (tab: 'followers' | 'following') => {
    setActiveTab(tab);
    setSearchQuery('');
    setPendingRemoveTarget(null);
    if (tab === 'following') {
      setSessionFollowingUsernames(
        connections.filter((c) => c.isFollowing).map((c) => c.username.toLowerCase())
      );
    }
  };

  const followersList = useMemo(
    () => connections.filter((c) => c.isFollower),
    [connections]
  );

  const followingList = useMemo(
    () =>
      connections.filter(
        (c) => c.isFollowing || sessionFollowingUsernames.includes(c.username.toLowerCase())
      ),
    [connections, sessionFollowingUsernames]
  );

  const visibleList = useMemo(() => {
    const base = activeTab === 'followers' ? followersList : followingList;
    const q = searchQuery.trim().toLowerCase().replace(/^@+/, '');
    if (!q) return base;
    return base.filter(
      (c) =>
        c.username.toLowerCase().includes(q) ||
        c.fullName.toLowerCase().includes(q)
    );
  }, [activeTab, followersList, followingList, searchQuery]);

  if (!isOpen) return null;

  const remainingFollowersCount = Math.max(0, followersCount - followersList.length);
  const remainingFollowingCount = Math.max(0, followingCount - connections.filter((c) => c.isFollowing).length);

  return (
    <div
      id="follow-list-modal"
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[82vh] relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="h-12 px-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between shrink-0">
          <span className="w-8" />
          <h3 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
            @{username}
          </h3>
          <button
            type="button"
            onClick={onClose}
            id="follow-list-close-btn"
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instagram-style Followers / Following Tabs */}
        <div className="grid grid-cols-2 border-b border-zinc-200 dark:border-zinc-800 shrink-0">
          <button
            type="button"
            id="follow-tab-followers"
            onClick={() => handleSwitchTab('followers')}
            className={`py-3 text-xs font-bold transition-colors cursor-pointer border-b-2 tabular-nums ${
              activeTab === 'followers'
                ? 'border-zinc-950 dark:border-white text-zinc-950 dark:text-white'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            {followersCount.toLocaleString()} followers
          </button>
          <button
            type="button"
            id="follow-tab-following"
            onClick={() => handleSwitchTab('following')}
            className={`py-3 text-xs font-bold transition-colors cursor-pointer border-b-2 tabular-nums ${
              activeTab === 'following'
                ? 'border-zinc-950 dark:border-white text-zinc-950 dark:text-white'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            {followingCount.toLocaleString()} following
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-3 border-b border-zinc-100 dark:border-zinc-900 shrink-0">
          <div className="relative flex items-center">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              id="follow-list-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search"
              className="w-full bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Accounts List */}
        <div className="flex-1 overflow-y-auto px-4 py-2 divide-y divide-zinc-100 dark:divide-zinc-900/70" id="follow-list-items">
          {visibleList.length === 0 ? (
            <div className="py-14 text-center space-y-2.5">
              <div className="h-12 w-12 mx-auto rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
                <Users className="h-5 w-5 text-zinc-400" />
              </div>
              <p className="text-sm font-bold text-zinc-900 dark:text-white">
                {searchQuery.trim()
                  ? 'No users found'
                  : activeTab === 'followers'
                    ? 'No followers yet'
                    : 'Not following anyone yet'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-[240px] mx-auto">
                {searchQuery.trim()
                  ? `No accounts matched "${searchQuery.trim()}".`
                  : activeTab === 'followers'
                    ? 'When people follow you, they will appear here.'
                    : 'Accounts you follow from your feed or notifications will appear here.'}
              </p>
            </div>
          ) : (
            visibleList.map((person) => (
              <div
                key={person.id}
                id={`follow-row-${person.username}`}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile?.(person.username);
                    }}
                    className="h-11 w-11 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label={`Open ${person.username} profile`}
                  >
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
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProfile?.(person.username);
                        }}
                        className="text-xs font-bold text-zinc-950 dark:text-white truncate hover:underline cursor-pointer"
                      >
                        {person.username}
                      </button>
                      {person.isPrivate && (
                        <Lock className="h-3 w-3 text-zinc-400 shrink-0" aria-label="Private account" />
                      )}
                      {activeTab === 'followers' && !person.isFollowing && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleFollow({
                              username: person.username,
                              fullName: person.fullName,
                              avatar: person.avatar,
                              isPrivate: person.isPrivate
                            })
                          }
                          id={`follow-back-inline-${person.username}`}
                          className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:text-purple-500 cursor-pointer"
                        >
                          · Follow
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {person.fullName}
                    </p>
                  </div>
                </div>

                {activeTab === 'followers' ? (
                  <button
                    type="button"
                    onClick={() => setPendingRemoveTarget(person)}
                    id={`remove-follower-btn-${person.username}`}
                    className="min-h-[34px] px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-bold shrink-0 cursor-pointer transition-colors"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onToggleFollow({
                        username: person.username,
                        fullName: person.fullName,
                        avatar: person.avatar,
                        isPrivate: person.isPrivate
                      })
                    }
                    id={`following-toggle-btn-${person.username}`}
                    className={`min-h-[34px] px-4 py-1.5 rounded-lg text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                      person.isFollowing
                        ? 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                        : 'bg-purple-600 hover:bg-purple-500 text-white'
                    }`}
                  >
                    {person.isFollowing ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>
            ))
          )}

          {!searchQuery.trim() &&
            ((activeTab === 'followers' && remainingFollowersCount > 0) ||
              (activeTab === 'following' && remainingFollowingCount > 0)) && (
              <div className="py-3 text-center text-[11px] text-zinc-400">
                {activeTab === 'followers'
                  ? `And ${remainingFollowersCount.toLocaleString()} other followers`
                  : `And ${remainingFollowingCount.toLocaleString()} other accounts you follow`}
              </div>
            )}
        </div>

        {/* Instagram-style Remove Follower Confirmation Overlay */}
        {pendingRemoveTarget && (
          <div
            id="remove-follower-confirm-modal"
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-5 z-10"
            onClick={() => setPendingRemoveTarget(null)}
          >
            <div
              className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-xs overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-5 text-center space-y-2.5">
                <div className="h-14 w-14 mx-auto rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
                  {pendingRemoveTarget.avatar ? (
                    <img
                      src={pendingRemoveTarget.avatar}
                      alt={pendingRemoveTarget.username}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-base font-bold text-zinc-700 dark:text-zinc-200">
                      {pendingRemoveTarget.username.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <h4 className="text-sm font-bold text-zinc-950 dark:text-white">
                  Remove follower?
                </h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Chatmat won&apos;t tell @{pendingRemoveTarget.username} they were removed from your followers.
                </p>
              </div>
              <div className="border-t border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200 dark:divide-zinc-800">
                <button
                  type="button"
                  id="confirm-remove-follower-btn"
                  onClick={() => {
                    onRemoveFollower(pendingRemoveTarget.username);
                    setPendingRemoveTarget(null);
                  }}
                  className="w-full py-3 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer transition-colors"
                >
                  Remove
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRemoveTarget(null)}
                  className="w-full py-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
