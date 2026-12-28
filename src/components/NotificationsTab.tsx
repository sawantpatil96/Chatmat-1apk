import React, { useMemo, useState } from 'react';
import {
  Heart,
  MessageCircle,
  AtSign,
  UserPlus,
  CheckCheck,
  Play,
  Bell,
  LogIn
} from 'lucide-react';
import { Notification, NotificationType, UserProfile } from '../types';

type FilterCategory = 'all' | NotificationType;

interface NotificationsTabProps {
  notifications: Notification[];
  currentUser: UserProfile | null;
  onOpenProfile: (username: string) => void;
  onFollowBackToggle: (notifId: string) => void;
  onMarkRead: (notifId?: string) => void;
  onOpenNotificationTarget: (notification: Notification) => void;
  onOpenSignIn: () => void;
}

function isVideoMediaUrl(url?: string): boolean {
  if (!url) return false;
  return /^data:video\//i.test(url) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url);
}

function getTimeBucket(notification: Notification): 'Today' | 'This Week' | 'Earlier' {
  if (notification.createdAt) {
    const ts = Date.parse(notification.createdAt);
    if (Number.isFinite(ts)) {
      const diffHours = (Date.now() - ts) / (1000 * 60 * 60);
      if (diffHours < 24) return 'Today';
      if (diffHours < 24 * 7) return 'This Week';
      return 'Earlier';
    }
  }
  const t = (notification.time || '').trim().toLowerCase();
  if (t === 'just now' || t.endsWith('s') || t.endsWith('m') || t.endsWith('h')) {
    return 'Today';
  }
  if (t.endsWith('d')) {
    const days = parseInt(t, 10);
    return Number.isFinite(days) && days < 7 ? 'This Week' : 'Earlier';
  }
  return 'Earlier';
}

function renderNotificationText(
  text: string,
  onOpenProfile: (username: string) => void
): React.ReactNode {
  const parts = text.split(/(@[a-zA-Z0-9._]{2,32})/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z0-9._]{2,32}$/.test(part)) {
      const cleanHandle = part.slice(1).replace(/\.+$/, '');
      return (
        <button
          key={idx}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenProfile(cleanHandle);
          }}
          className="font-semibold text-purple-600 dark:text-purple-400 hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function TypeBadge({ type }: { type: NotificationType }) {
  if (type === 'like') {
    return (
      <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-rose-500 text-white border-2 border-white dark:border-zinc-950 flex items-center justify-center shadow-sm">
        <Heart className="h-2.5 w-2.5 fill-white" />
      </span>
    );
  }
  if (type === 'comment') {
    return (
      <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-sky-500 text-white border-2 border-white dark:border-zinc-950 flex items-center justify-center shadow-sm">
        <MessageCircle className="h-2.5 w-2.5 fill-white" />
      </span>
    );
  }
  if (type === 'mention') {
    return (
      <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-purple-600 text-white border-2 border-white dark:border-zinc-950 flex items-center justify-center shadow-sm">
        <AtSign className="h-2.5 w-2.5 stroke-[2.75]" />
      </span>
    );
  }
  return (
    <span className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-emerald-500 text-white border-2 border-white dark:border-zinc-950 flex items-center justify-center shadow-sm">
      <UserPlus className="h-2.5 w-2.5 stroke-[2.5]" />
    </span>
  );
}

const FILTER_TABS: Array<{ id: FilterCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'like', label: 'Likes' },
  { id: 'comment', label: 'Comments' },
  { id: 'mention', label: 'Mentions' },
  { id: 'follow', label: 'Follows' }
];

export default function NotificationsTab({
  notifications,
  currentUser,
  onOpenProfile,
  onFollowBackToggle,
  onMarkRead,
  onOpenNotificationTarget,
  onOpenSignIn
}: NotificationsTabProps) {
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const unreadByType = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      all: 0,
      like: 0,
      comment: 0,
      mention: 0,
      follow: 0
    };
    for (const n of notifications) {
      if (!n.read) {
        counts.all += 1;
        counts[n.type] += 1;
      }
    }
    return counts;
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    if (activeFilter === 'all') return notifications;
    return notifications.filter((n) => n.type === activeFilter);
  }, [notifications, activeFilter]);

  const groupedSections = useMemo(() => {
    const today: Notification[] = [];
    const thisWeek: Notification[] = [];
    const earlier: Notification[] = [];

    for (const n of filteredNotifications) {
      const bucket = getTimeBucket(n);
      if (bucket === 'Today') today.push(n);
      else if (bucket === 'This Week') thisWeek.push(n);
      else earlier.push(n);
    }

    return [
      { title: 'Today', items: today },
      { title: 'This Week', items: thisWeek },
      { title: 'Earlier', items: earlier }
    ].filter((section) => section.items.length > 0);
  }, [filteredNotifications]);

  if (!currentUser) {
    return (
      <div className="max-w-lg mx-auto pt-12 px-4 pb-24" id="notifications-tab-panel">
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto h-14 w-14 rounded-full bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center text-purple-600 dark:text-purple-400">
            <Bell className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Activity & Notifications</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
              Sign in to see likes, comments, @mentions, and new followers in real time.
            </p>
          </div>
          <button
            type="button"
            id="notifications-signin-btn"
            onClick={onOpenSignIn}
            className="inline-flex items-center gap-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer transition-colors"
          >
            <LogIn className="h-4 w-4" />
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto pt-6 px-3 sm:px-4 pb-24" id="notifications-tab-panel">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Notifications</h2>
          {unreadCount > 0 && (
            <span
              id="notifications-unread-badge"
              className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
            >
              {unreadCount} new
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            id="notifications-mark-all-read-btn"
            onClick={() => onMarkRead()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-500 px-2.5 py-1.5 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-950/30 cursor-pointer transition-colors"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 mb-4 border-b border-zinc-200 dark:border-zinc-800"
        id="notifications-filter-tabs"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = activeFilter === tab.id;
          const catUnread = unreadByType[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              id={`notifications-filter-${tab.id}`}
              onClick={() => setActiveFilter(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                isActive
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              <span>{tab.label}</span>
              {catUnread > 0 && !isActive && (
                <span className="h-1.5 w-1.5 rounded-full bg-purple-600 dark:bg-purple-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* Empty Filter State */}
      {groupedSections.length === 0 ? (
        <div
          id="notifications-empty-state"
          className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl py-14 px-6 text-center space-y-2.5"
        >
          <div className="mx-auto h-12 w-12 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center text-zinc-400">
            {activeFilter === 'mention' ? (
              <AtSign className="h-5 w-5" />
            ) : activeFilter === 'comment' ? (
              <MessageCircle className="h-5 w-5" />
            ) : activeFilter === 'follow' ? (
              <UserPlus className="h-5 w-5" />
            ) : (
              <Heart className="h-5 w-5" />
            )}
          </div>
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            No {activeFilter === 'all' ? 'notifications' : `${activeFilter}s`} yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
            {activeFilter === 'mention'
              ? 'When someone tags @' + currentUser.username + ' in a post, reel, story, or comment, it will show up here.'
              : 'Likes, comments, mentions, and new followers will appear here as people interact with your activity.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6" id="notifications-list">
          {groupedSections.map((section) => (
            <section key={section.title} className="space-y-1.5">
              <h3 className="px-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                {section.title}
              </h3>

              <div className="space-y-1">
                {section.items.map((n) => {
                  const isUnread = !n.read;
                  const hasMediaTarget = Boolean(n.postId || n.reelId || n.postImage);
                  const isVideo = Boolean(n.reelId) || isVideoMediaUrl(n.postImage);

                  return (
                    <div
                      key={n.id}
                      id={`notif-item-${n.id}`}
                      onClick={() => {
                        if (isUnread) onMarkRead(n.id);
                        if (hasMediaTarget && n.type !== 'follow') {
                          onOpenNotificationTarget(n);
                        } else {
                          onOpenProfile(n.username);
                        }
                      }}
                      className={`flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-xl transition-colors cursor-pointer ${
                        isUnread
                          ? 'bg-purple-50/70 dark:bg-purple-950/20 hover:bg-purple-50 dark:hover:bg-purple-950/30'
                          : 'hover:bg-zinc-100/70 dark:hover:bg-zinc-900/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {/* Unread Dot */}
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            isUnread ? 'bg-purple-600 dark:bg-purple-400' : 'bg-transparent'
                          }`}
                          aria-hidden="true"
                        />

                        {/* Actor Avatar + Type Badge */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isUnread) onMarkRead(n.id);
                            onOpenProfile(n.username);
                          }}
                          className="relative h-11 w-11 shrink-0 cursor-pointer focus:outline-none"
                          aria-label={`Open ${n.username} profile`}
                        >
                          <div className="h-11 w-11 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                            {n.userAvatar ? (
                              <img
                                src={n.userAvatar}
                                alt={n.username}
                                className="h-full w-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-200">
                                {n.username.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <TypeBadge type={n.type} />
                        </button>

                        {/* Notification Body */}
                        <div className="min-w-0 flex-1 text-xs leading-snug">
                          <p className="text-zinc-800 dark:text-zinc-200 break-words">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isUnread) onMarkRead(n.id);
                                onOpenProfile(n.username);
                              }}
                              className="font-bold mr-1 text-zinc-950 dark:text-white hover:underline cursor-pointer"
                            >
                              {n.username}
                            </button>
                            {renderNotificationText(n.text, onOpenProfile)}
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500 ml-1.5 whitespace-nowrap">
                              {n.time}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Right Action: Follow Back or Target Media Thumbnail */}
                      {n.type === 'follow' ? (
                        <button
                          type="button"
                          id={`notif-follow-btn-${n.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isUnread) onMarkRead(n.id);
                            onFollowBackToggle(n.id);
                          }}
                          className={`text-[11px] font-bold px-3.5 py-1.5 rounded-lg border cursor-pointer transition-all shrink-0 ${
                            n.isFollowingBack
                              ? 'bg-zinc-100 border-zinc-200 text-zinc-700 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-300'
                              : 'bg-purple-600 hover:bg-purple-500 text-white border-transparent'
                          }`}
                        >
                          {n.isFollowingBack ? 'Following' : 'Follow Back'}
                        </button>
                      ) : n.postImage ? (
                        <button
                          type="button"
                          id={`notif-media-btn-${n.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isUnread) onMarkRead(n.id);
                            onOpenNotificationTarget(n);
                          }}
                          aria-label="Open referenced post or reel"
                          className="relative h-11 w-11 rounded-lg overflow-hidden shrink-0 border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 cursor-pointer group"
                        >
                          {isVideoMediaUrl(n.postImage) ? (
                            <video
                              src={n.postImage}
                              muted
                              playsInline
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <img
                              src={n.postImage}
                              alt=""
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                              referrerPolicy="no-referrer"
                            />
                          )}
                          {isVideo && (
                            <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <Play className="h-3.5 w-3.5 text-white fill-white" />
                            </span>
                          )}
                        </button>
                      ) : hasMediaTarget ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isUnread) onMarkRead(n.id);
                            onOpenNotificationTarget(n);
                          }}
                          className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 px-2.5 py-1 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-950/30 cursor-pointer shrink-0"
                        >
                          View
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
