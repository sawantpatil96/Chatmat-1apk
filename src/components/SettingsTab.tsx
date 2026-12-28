import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Globe,
  User,
  UserPlus,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Check,
  ShieldCheck,
  Database,
  Download,
  KeyRound,
  Eye,
  EyeOff,
  Search,
  Plus,
  Upload,
  Image as ImageIcon,
  Film,
  Sparkles,
  Trash2
} from 'lucide-react';
import { UserProfile, OwnerVaultStatus, OwnerDatabaseOverview, Post, Reel, Story } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

const OWNER_USERNAME = 'm.s.patil_96k';

interface SettingsTabProps {
  currentUser: UserProfile | null;
  authToken?: string | null;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onTogglePrivacy: (isPrivate: boolean) => Promise<void> | void;
  onNavigateToProfile: () => void;
  onOpenCreateAccount: () => void;
  onOpenSignIn: () => void;
  onSignOut: () => void;
  onOwnerDatabaseUpdated?: (payload: {
    updatedProfile?: UserProfile;
    posts?: Post[];
    stories?: Story[];
    reels?: Reel[];
  }) => void;
}

export default function SettingsTab({
  currentUser,
  authToken,
  darkMode,
  onToggleDarkMode,
  onTogglePrivacy,
  onNavigateToProfile,
  onOpenCreateAccount,
  onOpenSignIn,
  onSignOut,
  onOwnerDatabaseUpdated
}: SettingsTabProps) {
  const [subView, setSubView] = useState<'main' | 'privacy' | 'owner'>('main');
  const [pendingTargetPrivate, setPendingTargetPrivate] = useState<boolean | null>(null);
  const [savingPrivacy, setSavingPrivacy] = useState(false);

  // App Owner (Mohan Sawant) Database Access state (token kept strictly in React memory)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerStatus, setOwnerStatus] = useState<OwnerVaultStatus | null>(null);
  const [ownerOverview, setOwnerOverview] = useState<OwnerDatabaseOverview | null>(null);
  const [ownerEmailInput, setOwnerEmailInput] = useState('sawantpatil16@gmail.com');
  const [ownerPasscodeInput, setOwnerPasscodeInput] = useState('');
  const [ownerConfirmPasscode, setOwnerConfirmPasscode] = useState('');
  const [showOwnerPasscode, setShowOwnerPasscode] = useState(false);
  const [ownerError, setOwnerError] = useState('');
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [ownerUserSearch, setOwnerUserSearch] = useState('');
  const [ownerDbTab, setOwnerDbTab] = useState<'users' | 'posts' | 'reels' | 'stories'>('users');
  const [showStoreForm, setShowStoreForm] = useState(false);
  const [storeSaving, setStoreSaving] = useState(false);
  const [storeNotice, setStoreNotice] = useState('');
  const [storeUsername, setStoreUsername] = useState(OWNER_USERNAME);
  const [storeAvatar, setStoreAvatar] = useState('');
  const [storeBio, setStoreBio] = useState('');
  const [storeMediaUrl, setStoreMediaUrl] = useState('');
  const [storeMediaType, setStoreMediaType] = useState<'image' | 'video'>('image');
  const [storeCaption, setStoreCaption] = useState('');
  const [storeExtra, setStoreExtra] = useState('');

  const isPrivate = Boolean(currentUser?.isPrivate);
  const isOwnerUser = Boolean(
    currentUser && currentUser.username.trim().toLowerCase() === OWNER_USERNAME
  );

  useEffect(() => {
    if (!isOwnerUser) {
      setSubView((prev) => (prev === 'owner' ? 'main' : prev));
      setOwnerToken(null);
      setOwnerStatus(null);
      setOwnerOverview(null);
      setOwnerError('');
      setOwnerPasscodeInput('');
      setOwnerConfirmPasscode('');
    }
  }, [isOwnerUser]);

  const ownerRequestHeaders = (extra?: Record<string, string>): Record<string, string> => {
    const headers: Record<string, string> = { ...extra };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    return headers;
  };

  const loadOwnerStatusAndData = async (tokenOverride?: string | null) => {
    if (!isOwnerUser) return;
    const activeToken = tokenOverride !== undefined ? tokenOverride : ownerToken;
    try {
      const headers = ownerRequestHeaders(
        activeToken ? { 'X-Owner-Token': activeToken } : undefined
      );
      const res = await fetch('/api/owner/status', { headers });
      if (res.ok) {
        const status: OwnerVaultStatus = await res.json();
        setOwnerStatus(status);
        if (status.isUnlocked && activeToken) {
          const dbRes = await fetch('/api/owner/database', {
            headers: ownerRequestHeaders({ 'X-Owner-Token': activeToken })
          });
          if (dbRes.ok) {
            const dbData: OwnerDatabaseOverview = await dbRes.json();
            setOwnerOverview(dbData);
          }
        } else {
          setOwnerOverview(null);
        }
      }
    } catch (err) {
      console.error('Failed to load owner status:', err);
    }
  };

  const handleOpenOwnerPanel = () => {
    if (!isOwnerUser) return;
    setOwnerError('');
    setSubView('owner');
    loadOwnerStatusAndData();
  };

  const handleOwnerClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerUser) return;
    setOwnerError('');
    if (ownerPasscodeInput.length < 6) {
      setOwnerError('Owner passcode must be at least 6 characters.');
      return;
    }
    if (ownerPasscodeInput !== ownerConfirmPasscode) {
      setOwnerError('Passcodes do not match.');
      return;
    }
    setOwnerLoading(true);
    try {
      const res = await fetch('/api/owner/claim', {
        method: 'POST',
        headers: ownerRequestHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }),
        body: JSON.stringify({
          email: ownerEmailInput.trim(),
          passcode: ownerPasscodeInput
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setOwnerError(data.error || 'Could not complete owner setup.');
        return;
      }
      setOwnerPasscodeInput('');
      setOwnerConfirmPasscode('');
      setOwnerToken(data.ownerToken);
      if (data.status) setOwnerStatus(data.status);
      await loadOwnerStatusAndData(data.ownerToken);
    } catch {
      setOwnerError('Network error completing owner setup.');
    } finally {
      setOwnerLoading(false);
    }
  };

  const handleOwnerUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerUser) return;
    setOwnerError('');
    if (!ownerPasscodeInput) {
      setOwnerError('Enter your owner passcode.');
      return;
    }
    setOwnerLoading(true);
    try {
      const res = await fetch('/api/owner/unlock', {
        method: 'POST',
        headers: ownerRequestHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }),
        body: JSON.stringify({
          email: ownerEmailInput.trim(),
          passcode: ownerPasscodeInput
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setOwnerError(data.error || 'Verification failed.');
        return;
      }
      setOwnerPasscodeInput('');
      setOwnerToken(data.ownerToken);
      if (data.status) setOwnerStatus(data.status);
      await loadOwnerStatusAndData(data.ownerToken);
    } catch {
      setOwnerError('Network error verifying owner access.');
    } finally {
      setOwnerLoading(false);
    }
  };

  const handleOwnerLock = async () => {
    try {
      await fetch('/api/owner/lock', {
        method: 'POST',
        headers: ownerRequestHeaders({
          'X-Requested-With': 'XMLHttpRequest',
          ...(ownerToken ? { 'X-Owner-Token': ownerToken } : {})
        })
      });
    } catch (err) {
      console.error('Failed to lock owner access:', err);
    }
    setOwnerToken(null);
    setOwnerOverview(null);
    setOwnerPasscodeInput('');
    setOwnerConfirmPasscode('');
    setOwnerError('');
    await loadOwnerStatusAndData(null);
  };

  const handleOwnerExport = async () => {
    if (!isOwnerUser || !ownerToken) return;
    try {
      const res = await fetch('/api/owner/export', {
        headers: ownerRequestHeaders({ 'X-Owner-Token': ownerToken })
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setOwnerError(data.error || 'Export failed.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chatmat-owner-database-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setOwnerError('Failed to export database.');
    }
  };

  const requestPrivacyChange = (nextPrivate: boolean) => {
    if (!currentUser || nextPrivate === isPrivate) return;
    setPendingTargetPrivate(nextPrivate);
  };

  const handleConfirmPrivacySwitch = async () => {
    if (pendingTargetPrivate === null) return;
    setSavingPrivacy(true);
    try {
      await onTogglePrivacy(pendingTargetPrivate);
    } finally {
      setSavingPrivacy(false);
      setPendingTargetPrivate(null);
    }
  };

  const handleStoreFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'avatar' | 'media'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isImage && (!isVideo || target === 'avatar')) {
      setOwnerError(target === 'avatar' ? 'Select an image file for profile photo.' : 'Select a photo or video file.');
      return;
    }
    setOwnerError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'avatar') {
          setStoreAvatar(reader.result);
        } else {
          setStoreMediaUrl(reader.result);
          setStoreMediaType(isVideo ? 'video' : 'image');
        }
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleOwnerStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerUser || !ownerToken || storeSaving) return;
    setOwnerError('');
    setStoreNotice('');
    setStoreSaving(true);
    try {
      const kind =
        ownerDbTab === 'users'
          ? 'profile'
          : ownerDbTab === 'posts'
            ? 'post'
            : ownerDbTab === 'reels'
              ? 'reel'
              : 'story';

      const payload: Record<string, any> = {
        kind,
        username: storeUsername.trim() || OWNER_USERNAME
      };
      if (kind === 'profile') {
        payload.avatar = storeAvatar.trim();
        payload.bio = storeBio;
      } else if (kind === 'post') {
        payload.imageUrl = storeMediaUrl.trim();
        payload.mediaType = storeMediaType;
        payload.caption = storeCaption;
        payload.location = storeExtra;
      } else if (kind === 'reel') {
        payload.mediaUrl = storeMediaUrl.trim();
        payload.caption = storeCaption;
        payload.musicTrack = storeExtra;
      } else {
        payload.mediaUrl = storeMediaUrl.trim();
        payload.mediaType = storeMediaType;
        payload.caption = storeCaption;
      }

      const res = await fetch('/api/owner/store', {
        method: 'POST',
        headers: ownerRequestHeaders({
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'X-Owner-Token': ownerToken
        }),
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOwnerError(data.error || 'Could not store record in database.');
        return;
      }
      if (data.overview) setOwnerOverview(data.overview);
      onOwnerDatabaseUpdated?.({
        updatedProfile: data.updatedProfile,
        posts: data.posts,
        stories: data.stories,
        reels: data.reels
      });
      setStoreMediaUrl('');
      setStoreCaption('');
      setStoreExtra('');
      setStoreNotice(
        kind === 'profile'
          ? `Stored profile photo & bio for @${payload.username} in SQLite.`
          : `Stored new ${kind} in SQLite database.`
      );
      setShowStoreForm(false);
    } catch {
      setOwnerError('Network error storing database record.');
    } finally {
      setStoreSaving(false);
    }
  };

  if (subView === 'owner' && isOwnerUser) {
    const q = ownerUserSearch.trim().toLowerCase();
    const filteredUsers = (ownerOverview?.users || []).filter((u) => {
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.mobileNumber.toLowerCase().includes(q) ||
        u.accountPrivacy.toLowerCase().includes(q)
      );
    });
    const filteredPosts = (ownerOverview?.posts || []).filter((p) => {
      if (!q) return true;
      return (
        p.username.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        (p.userLocation || '').toLowerCase().includes(q)
      );
    });
    const filteredReels = (ownerOverview?.reels || []).filter((r) => {
      if (!q) return true;
      return (
        r.username.toLowerCase().includes(q) ||
        r.caption.toLowerCase().includes(q) ||
        r.musicTrack.toLowerCase().includes(q)
      );
    });
    const filteredStories = (ownerOverview?.stories || []).filter((s) => {
      if (!q) return true;
      return (
        s.username.toLowerCase().includes(q) ||
        (s.caption || '').toLowerCase().includes(q)
      );
    });

    return (
      <div id="owner-database-panel" className="pb-24 pt-6 px-4 max-w-5xl mx-auto space-y-6">
        {/* Sub-view Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              id="owner-panel-back-btn"
              onClick={() => setSubView('main')}
              className="h-9 w-9 rounded-full flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-800 dark:text-zinc-200 cursor-pointer transition-colors"
              aria-label="Back to Settings"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-lg font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                Owner Database Access
              </h2>
              <p className="text-xs text-zinc-500">
                Restricted exclusively to app owner Mohan Sawant
              </p>
            </div>
          </div>

          {ownerStatus?.isUnlocked && (
            <button
              type="button"
              id="owner-lock-btn"
              onClick={handleOwnerLock}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Lock className="h-3.5 w-3.5" /> Lock
            </button>
          )}
        </div>

        {/* Owner Identity Banner */}
        <div className="bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/50 rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs">
            <p className="font-bold text-zinc-950 dark:text-white">
              App Owner Only: {ownerStatus?.ownerName || 'Mohan Sawant'} ({ownerStatus?.ownerEmail || 'sawantpatil16@gmail.com'})
            </p>
            <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Other users cannot view or export the multi-user database. Server-side verification is required before any users table data is returned.
            </p>
          </div>
        </div>

        {/* First-Run Setup or Unlock Form */}
        {!ownerStatus?.isUnlocked ? (
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
                <KeyRound className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                  {ownerStatus && !ownerStatus.isClaimed
                    ? 'Set up Owner Access (One-Time)'
                    : 'Verify Mohan Sawant Owner Access'}
                </h3>
                <p className="text-xs text-zinc-500">
                  {ownerStatus && !ownerStatus.isClaimed
                    ? 'Create an owner passcode to protect all users database records.'
                    : 'Enter the owner email and passcode to view stored database records.'}
                </p>
              </div>
            </div>

            {ownerError && (
              <div
                id="owner-access-error"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300"
              >
                {ownerError}
              </div>
            )}

            <form
              onSubmit={ownerStatus && !ownerStatus.isClaimed ? handleOwnerClaim : handleOwnerUnlock}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                  Owner Email
                </label>
                <input
                  type="email"
                  id="owner-email-input"
                  value={ownerEmailInput}
                  onChange={(e) => setOwnerEmailInput(e.target.value)}
                  required
                  placeholder="sawantpatil16@gmail.com"
                  className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                  {ownerStatus && !ownerStatus.isClaimed ? 'New Owner Passcode' : 'Owner Passcode'}
                </label>
                <div className="relative">
                  <input
                    type={showOwnerPasscode ? 'text' : 'password'}
                    id="owner-passcode-input"
                    value={ownerPasscodeInput}
                    onChange={(e) => setOwnerPasscodeInput(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnerPasscode((prev) => !prev)}
                    aria-label={showOwnerPasscode ? 'Hide passcode' : 'Show passcode'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    {showOwnerPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {ownerStatus && !ownerStatus.isClaimed && (
                <div>
                  <label className="block text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1">
                    Confirm Owner Passcode
                  </label>
                  <input
                    type={showOwnerPasscode ? 'text' : 'password'}
                    id="owner-confirm-passcode-input"
                    value={ownerConfirmPasscode}
                    onChange={(e) => setOwnerConfirmPasscode(e.target.value)}
                    required
                    minLength={6}
                    placeholder="Re-enter passcode"
                    className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                  />
                </div>
              )}

              <button
                type="submit"
                id="owner-submit-btn"
                disabled={ownerLoading}
                className="w-full min-h-[44px] rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
              >
                {ownerLoading
                  ? 'Verifying...'
                  : ownerStatus && !ownerStatus.isClaimed
                    ? 'Save Owner Passcode & Open Database'
                    : 'Unlock Owner Database'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-5" id="owner-unlocked-dashboard">
            {/* Database Summary Metrics */}
            {ownerOverview && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                    <p className="text-[11px] text-zinc-500 font-semibold">Users</p>
                    <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
                      {ownerOverview.summary.accountsCount}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                    <p className="text-[11px] text-zinc-500 font-semibold">Posts &amp; Comments</p>
                    <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
                      {ownerOverview.summary.postsCount} / {ownerOverview.summary.commentsCount}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                    <p className="text-[11px] text-zinc-500 font-semibold">Stories &amp; Reels</p>
                    <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
                      {ownerOverview.summary.storiesCount} / {ownerOverview.summary.reelsCount}
                    </p>
                  </div>
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5">
                    <p className="text-[11px] text-zinc-500 font-semibold">Chats &amp; Messages</p>
                    <p className="text-xl font-bold text-zinc-950 dark:text-white tabular-nums mt-0.5">
                      {ownerOverview.summary.chatsCount} / {ownerOverview.summary.messagesCount}
                    </p>
                  </div>
                </div>

                {/* Database Table Switcher & Actions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 p-1">
                    {(
                      [
                        { id: 'users', label: `Users (${ownerOverview.users.length})` },
                        { id: 'posts', label: `Posts (${ownerOverview.posts.length})` },
                        { id: 'reels', label: `Reels (${ownerOverview.reels.length})` },
                        { id: 'stories', label: `Stories (${ownerOverview.stories.length})` }
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        id={`owner-db-tab-${tab.id}`}
                        onClick={() => {
                          setOwnerDbTab(tab.id);
                          setStoreNotice('');
                          setOwnerError('');
                          setShowStoreForm(false);
                        }}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          ownerDbTab === tab.id
                            ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                            : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      id="owner-store-toggle-btn"
                      onClick={() => {
                        setOwnerError('');
                        setStoreNotice('');
                        if (ownerDbTab === 'users') {
                          const target =
                            ownerOverview.users.find(
                              (u) => u.username.toLowerCase() === (storeUsername || OWNER_USERNAME).toLowerCase()
                            ) || ownerOverview.users[0];
                          if (target) {
                            setStoreUsername(target.username);
                            setStoreAvatar(target.avatar || '');
                            setStoreBio(target.bio || '');
                          }
                        }
                        setShowStoreForm((prev) => !prev);
                      }}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>
                        {ownerDbTab === 'users'
                          ? 'Store Photo & Bio'
                          : ownerDbTab === 'posts'
                            ? 'Store Post'
                            : ownerDbTab === 'reels'
                              ? 'Store Reel'
                              : 'Store Story'}
                      </span>
                    </button>

                    <button
                      type="button"
                      id="owner-export-json-btn"
                      onClick={handleOwnerExport}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" /> Export JSON
                    </button>
                  </div>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    id="owner-users-search"
                    value={ownerUserSearch}
                    onChange={(e) => setOwnerUserSearch(e.target.value)}
                    placeholder={`Search ${ownerDbTab} stored in SQLite...`}
                    className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-9 pr-3.5 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                  />
                </div>

                {ownerError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
                    {ownerError}
                  </div>
                )}

                {storeNotice && (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {storeNotice}
                  </div>
                )}

                {/* Store in Database Form */}
                {showStoreForm && (
                  <form
                    onSubmit={handleOwnerStoreSubmit}
                    id="owner-store-form"
                    className="bg-white dark:bg-zinc-950 border border-purple-200 dark:border-purple-900/60 rounded-2xl p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-zinc-950 dark:text-white uppercase tracking-wider">
                        {ownerDbTab === 'users'
                          ? 'Store Profile Photo & Bio in Database'
                          : `Store New ${ownerDbTab.slice(0, -1).toUpperCase()} in Database`}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowStoreForm(false)}
                        className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-zinc-500 block">Account Username</label>
                        <select
                          value={storeUsername}
                          onChange={(e) => {
                            const uname = e.target.value;
                            setStoreUsername(uname);
                            if (ownerDbTab === 'users') {
                              const found = ownerOverview.users.find((u) => u.username === uname);
                              if (found) {
                                setStoreAvatar(found.avatar || '');
                                setStoreBio(found.bio || '');
                              }
                            }
                          }}
                          className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                        >
                          {ownerOverview.users.map((u) => (
                            <option key={u.id} value={u.username}>
                              @{u.username} ({u.fullName})
                            </option>
                          ))}
                        </select>
                      </div>

                      {ownerDbTab === 'users' ? (
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-zinc-500 block">Profile Photo (URL or Upload)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="https://... or leave empty to clear"
                              value={storeAvatar}
                              onChange={(e) => setStoreAvatar(e.target.value)}
                              className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                            />
                            <label className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer shrink-0">
                              <Upload className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleStoreFileUpload(e, 'avatar')}
                              />
                            </label>
                            {storeAvatar && (
                              <button
                                type="button"
                                onClick={() => setStoreAvatar('')}
                                title="Clear profile photo"
                                className="p-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-zinc-500 block">
                            Media (Photo/Video URL or Upload)
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              required
                              placeholder="https://... or upload file"
                              value={storeMediaUrl}
                              onChange={(e) => setStoreMediaUrl(e.target.value)}
                              className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                            />
                            <label className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-xs font-bold text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer shrink-0">
                              <Upload className="h-3.5 w-3.5" />
                              <input
                                type="file"
                                accept="image/*,video/*"
                                className="hidden"
                                onChange={(e) => handleStoreFileUpload(e, 'media')}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>

                    {ownerDbTab === 'users' ? (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold text-zinc-500 block">Bio</label>
                          {storeBio && (
                            <button
                              type="button"
                              onClick={() => setStoreBio('')}
                              className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                            >
                              Clear Bio
                            </button>
                          )}
                        </div>
                        <textarea
                          rows={2}
                          value={storeBio}
                          onChange={(e) => setStoreBio(e.target.value)}
                          placeholder="Profile bio (or leave empty to remove)"
                          className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500 resize-y"
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-zinc-500 block">Caption</label>
                          <input
                            type="text"
                            value={storeCaption}
                            onChange={(e) => setStoreCaption(e.target.value)}
                            placeholder="Write caption..."
                            className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                          />
                        </div>
                        {ownerDbTab !== 'stories' && (
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-zinc-500 block">
                              {ownerDbTab === 'posts' ? 'Location (optional)' : 'Audio / Music Track (optional)'}
                            </label>
                            <input
                              type="text"
                              value={storeExtra}
                              onChange={(e) => setStoreExtra(e.target.value)}
                              placeholder={ownerDbTab === 'posts' ? 'e.g. Pune, India' : 'e.g. Original Audio'}
                              className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-900 dark:text-white outline-none focus:border-purple-500"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={storeSaving}
                        id="owner-store-submit-btn"
                        className="min-h-[38px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        {storeSaving ? 'Saving to SQLite...' : 'Save to Database'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Users Table */}
                {ownerDbTab === 'users' && (
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white">
                        Registered Users Table ({filteredUsers.length})
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        SQLite · Profile Photo, Bio &amp; Credentials
                      </span>
                    </div>
                    <div className="overflow-x-auto max-h-[420px]">
                      <table id="owner-users-table" className="w-full text-left border-collapse min-w-[980px]">
                        <thead className="bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10">
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            <th className="py-2.5 px-4">Profile Photo</th>
                            <th className="py-2.5 px-4">Full Name</th>
                            <th className="py-2.5 px-4">Bio</th>
                            <th className="py-2.5 px-4">Mobile Number</th>
                            <th className="py-2.5 px-4">Username</th>
                            <th className="py-2.5 px-4">Password</th>
                            <th className="py-2.5 px-4">Email Address</th>
                            <th className="py-2.5 px-4">Account Privacy</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900 text-xs">
                          {filteredUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors">
                              <td className="py-3 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <div className="h-8 w-8 rounded-full overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center shrink-0 border border-zinc-300 dark:border-zinc-700">
                                    {u.avatar ? (
                                      <img
                                        src={u.avatar}
                                        alt={u.username}
                                        className="h-full w-full object-cover"
                                        referrerPolicy="no-referrer"
                                      />
                                    ) : (
                                      <User className="h-4 w-4 text-zinc-400" />
                                    )}
                                  </div>
                                  <span className="text-[11px] text-zinc-500">
                                    {u.avatar ? 'Set' : 'None'}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4 font-semibold text-zinc-950 dark:text-white whitespace-nowrap">
                                {u.fullName}
                              </td>
                              <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 max-w-[220px]">
                                <span className="line-clamp-2 whitespace-pre-wrap">
                                  {u.bio || '—'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                                <span>{u.mobileNumber || '—'}</span>
                                {u.mobileVerified && (
                                  <span className="ml-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                    Verified
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                                @{u.username}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-900 text-[11px] font-mono text-zinc-600 dark:text-zinc-300">
                                  <Lock className="h-3 w-3 shrink-0" />
                                  {u.passwordStatus || 'Protected (scrypt)'}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 break-all">
                                {u.email}
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-md ${
                                    u.isPrivate
                                      ? 'bg-purple-100 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300'
                                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                                  }`}
                                >
                                  {u.accountPrivacy || (u.isPrivate ? 'Private' : 'Public')}
                                </span>
                              </td>
                            </tr>
                          ))}
                          {filteredUsers.length === 0 && (
                            <tr>
                              <td colSpan={8} className="py-8 px-4 text-center text-xs text-zinc-500">
                                No user records matched your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Posts Table */}
                {ownerDbTab === 'posts' && (
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <ImageIcon className="h-3.5 w-3.5 text-purple-600" />
                        Stored Posts Table ({filteredPosts.length})
                      </span>
                      <span className="text-[11px] text-zinc-400">SQLite · posts</span>
                    </div>
                    <div className="overflow-x-auto max-h-[420px]">
                      <table id="owner-posts-table" className="w-full text-left border-collapse min-w-[740px]">
                        <thead className="bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10">
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            <th className="py-2.5 px-4">Media</th>
                            <th className="py-2.5 px-4">Username</th>
                            <th className="py-2.5 px-4">Caption</th>
                            <th className="py-2.5 px-4">Location</th>
                            <th className="py-2.5 px-4">Likes / Comments</th>
                            <th className="py-2.5 px-4">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900 text-xs">
                          {filteredPosts.map((p) => (
                            <tr key={p.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                              <td className="py-2.5 px-4 whitespace-nowrap">
                                <div className="h-10 w-10 rounded-lg overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
                                  {p.mediaType === 'video' ? (
                                    <Film className="h-4 w-4 text-zinc-500" />
                                  ) : (
                                    <img
                                      src={p.imageUrl}
                                      alt={p.caption || p.id}
                                      className="h-full w-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-4 font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                                @{p.username}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-700 dark:text-zinc-300 max-w-[260px]">
                                <span className="line-clamp-2">{p.caption || '—'}</span>
                              </td>
                              <td className="py-2.5 px-4 text-zinc-500 whitespace-nowrap">
                                {p.userLocation || '—'}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-600 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                                {p.likes} / {p.commentsCount}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-500 whitespace-nowrap">
                                {p.timestamp}
                              </td>
                            </tr>
                          ))}
                          {filteredPosts.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-8 px-4 text-center text-xs text-zinc-500">
                                No stored posts matched your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Reels Table */}
                {ownerDbTab === 'reels' && (
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Film className="h-3.5 w-3.5 text-purple-600" />
                        Stored Reels Table ({filteredReels.length})
                      </span>
                      <span className="text-[11px] text-zinc-400">SQLite · reels</span>
                    </div>
                    <div className="overflow-x-auto max-h-[420px]">
                      <table id="owner-reels-table" className="w-full text-left border-collapse min-w-[700px]">
                        <thead className="bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10">
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            <th className="py-2.5 px-4">Reel Preview</th>
                            <th className="py-2.5 px-4">Username</th>
                            <th className="py-2.5 px-4">Caption</th>
                            <th className="py-2.5 px-4">Audio Track</th>
                            <th className="py-2.5 px-4">Likes / Comments</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900 text-xs">
                          {filteredReels.map((r) => (
                            <tr key={r.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                              <td className="py-2.5 px-4 whitespace-nowrap">
                                <div className="h-10 w-10 rounded-lg overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
                                  {/^data:video\/|\.(mp4|webm|ogg|mov)/i.test(r.mediaUrl) ? (
                                    <Film className="h-4 w-4 text-zinc-500" />
                                  ) : (
                                    <img
                                      src={r.mediaUrl}
                                      alt={r.caption || r.id}
                                      className="h-full w-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-4 font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                                @{r.username}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-700 dark:text-zinc-300 max-w-[260px]">
                                <span className="line-clamp-2">{r.caption || '—'}</span>
                              </td>
                              <td className="py-2.5 px-4 text-zinc-500 whitespace-nowrap">
                                {r.musicTrack || 'Original Audio'}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-600 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                                {r.likes} / {r.commentsCount}
                              </td>
                            </tr>
                          ))}
                          {filteredReels.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-8 px-4 text-center text-xs text-zinc-500">
                                No stored reels matched your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Stories Table */}
                {ownerDbTab === 'stories' && (
                  <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-900 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-purple-600" />
                        Stored Stories Table ({filteredStories.length})
                      </span>
                      <span className="text-[11px] text-zinc-400">SQLite · stories</span>
                    </div>
                    <div className="overflow-x-auto max-h-[420px]">
                      <table id="owner-stories-table" className="w-full text-left border-collapse min-w-[700px]">
                        <thead className="bg-zinc-50 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10">
                          <tr className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                            <th className="py-2.5 px-4">Story Media</th>
                            <th className="py-2.5 px-4">Username</th>
                            <th className="py-2.5 px-4">Caption</th>
                            <th className="py-2.5 px-4">Type / Audience</th>
                            <th className="py-2.5 px-4">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900 text-xs">
                          {filteredStories.map((s) => (
                            <tr key={s.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                              <td className="py-2.5 px-4 whitespace-nowrap">
                                <div className="h-10 w-10 rounded-lg overflow-hidden bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center">
                                  {s.mediaType === 'gradient' ? (
                                    <Sparkles className="h-4 w-4 text-purple-500" />
                                  ) : s.mediaType === 'video' ? (
                                    <Film className="h-4 w-4 text-zinc-500" />
                                  ) : (
                                    <img
                                      src={s.mediaUrl}
                                      alt={s.caption || s.id}
                                      className="h-full w-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-4 font-bold text-zinc-900 dark:text-white whitespace-nowrap">
                                @{s.username}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-700 dark:text-zinc-300 max-w-[260px]">
                                <span className="line-clamp-2">{s.caption || '—'}</span>
                              </td>
                              <td className="py-2.5 px-4 text-zinc-500 whitespace-nowrap">
                                {s.mediaType} · {s.audience === 'close_friends' ? 'Close Friends' : 'Everyone'}
                              </td>
                              <td className="py-2.5 px-4 text-zinc-500 whitespace-nowrap">
                                {s.timestamp}
                              </td>
                            </tr>
                          ))}
                          {filteredStories.length === 0 && (
                            <tr>
                              <td colSpan={5} className="py-8 px-4 text-center text-xs text-zinc-500">
                                No stored stories matched your search.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  if (subView === 'privacy') {
    return (
      <div id="account-privacy-panel" className="pb-24 pt-6 px-4 max-w-2xl mx-auto space-y-6">
        {/* Sub-view Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setSubView('main')}
            id="account-privacy-back-btn"
            aria-label="Back to Settings"
            className="min-h-[44px] min-w-[44px] -ml-2 rounded-xl flex items-center justify-center text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-zinc-950 dark:text-white">Account privacy</h2>
            <p className="text-xs text-zinc-500">
              {currentUser ? `@${currentUser.username}` : 'Sign in to manage privacy'}
            </p>
          </div>
        </div>

        {!currentUser ? (
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 text-center space-y-4">
            <div className="h-12 w-12 mx-auto rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
              <Lock className="h-5 w-5 text-zinc-500" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                Sign in to manage account privacy
              </h3>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto leading-relaxed">
                Sign in or create a new Public or Private account to control who can view your photos, stories, and highlights.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 max-w-xs mx-auto pt-1">
              <button
                type="button"
                onClick={onOpenSignIn}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={onOpenCreateAccount}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-xs font-bold cursor-pointer transition-colors"
              >
                Create Account
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Primary Instagram-style Private Account Switch */}
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                    {isPrivate ? (
                      <Lock className="h-5 w-5 text-zinc-900 dark:text-white" />
                    ) : (
                      <Globe className="h-5 w-5 text-zinc-900 dark:text-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-zinc-950 dark:text-white block">
                      Private account
                    </span>
                    <span className="text-xs text-zinc-500 block">
                      {isPrivate ? 'Currently Private' : 'Currently Public'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isPrivate}
                  aria-label="Private account"
                  id="account-privacy-toggle"
                  disabled={savingPrivacy}
                  onClick={() => requestPrivacyChange(!isPrivate)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 ${
                    isPrivate ? 'bg-purple-600' : 'bg-zinc-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      isPrivate ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-900 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                <p>
                  When your account is public, your profile, posts, and reels are shared with everyone on Chatmat, even if they don&apos;t follow you or have an account.
                </p>
                <p>
                  When your account is private, your posts, reels, stories, and highlights are shared only with your followers and accounts you follow.
                </p>
              </div>
            </div>

            {/* Public vs Private Direct Account Type Selector */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">
                Choose account visibility
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  id="privacy-option-public"
                  onClick={() => requestPrivacyChange(false)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    !isPrivate
                      ? 'border-purple-600 bg-purple-50/50 dark:bg-purple-950/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-zinc-900 dark:text-white" />
                      <span className="text-sm font-bold text-zinc-950 dark:text-white">
                        Public account
                      </span>
                    </div>
                    {!isPrivate && (
                      <span className="h-5 w-5 rounded-full bg-purple-600 text-white flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    Everyone can view and share your profile, posts, reels, stories, and highlights.
                  </p>
                </button>

                <button
                  type="button"
                  id="privacy-option-private"
                  onClick={() => requestPrivacyChange(true)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                    isPrivate
                      ? 'border-purple-600 bg-purple-50/50 dark:bg-purple-950/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-zinc-900 dark:text-white" />
                      <span className="text-sm font-bold text-zinc-950 dark:text-white">
                        Private account
                      </span>
                    </div>
                    {isPrivate && (
                      <span className="h-5 w-5 rounded-full bg-purple-600 text-white flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                    Only your followers and accounts you follow can see and share your posts and reels.
                  </p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Instagram-style Switch Confirmation Dialog */}
        {pendingTargetPrivate !== null && (
          <div
            id="privacy-switch-confirm-modal"
            className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
            onClick={() => !savingPrivacy && setPendingTargetPrivate(null)}
          >
            <div
              className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 text-center space-y-2.5">
                <div className="h-12 w-12 mx-auto rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center">
                  {pendingTargetPrivate ? (
                    <Lock className="h-5 w-5 text-zinc-900 dark:text-white" />
                  ) : (
                    <Globe className="h-5 w-5 text-zinc-900 dark:text-white" />
                  )}
                </div>
                <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                  {pendingTargetPrivate ? 'Switch to private account?' : 'Switch to public account?'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {pendingTargetPrivate
                    ? "Only your followers will be able to see your photos, stories, and highlights. This won't change who can message, tag, or @mention you."
                    : 'Anyone on Chatmat will be able to see your photos, reels, stories, and highlights.'}
                </p>
              </div>

              <div className="border-t border-zinc-200 dark:border-zinc-800 flex flex-col">
                <button
                  type="button"
                  id="privacy-confirm-switch-btn"
                  disabled={savingPrivacy}
                  onClick={handleConfirmPrivacySwitch}
                  className="min-h-[48px] w-full text-sm font-bold text-purple-600 dark:text-purple-400 hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {savingPrivacy
                    ? 'Updating...'
                    : pendingTargetPrivate
                      ? 'Switch to private'
                      : 'Switch to public'}
                </button>
                <button
                  type="button"
                  disabled={savingPrivacy}
                  onClick={() => setPendingTargetPrivate(null)}
                  className="min-h-[48px] w-full text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div id="settings-tab-panel" className="pb-24 pt-6 px-4 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-bold text-zinc-950 dark:text-white">Settings and privacy</h2>
        <p className="text-xs text-zinc-500 mt-1">
          Manage your Chatmat account, privacy visibility, and appearance
        </p>
      </div>

      {/* Who can see your content */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">
          Who can see your content
        </h3>
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-900">
          <button
            type="button"
            id="settings-account-privacy-row"
            onClick={() => setSubView('privacy')}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                {isPrivate ? (
                  <Lock className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                ) : (
                  <Globe className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                )}
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-zinc-950 dark:text-white block">
                  Account privacy
                </span>
                <span className="text-xs text-zinc-500 block">
                  Switch between Public and Private account
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {currentUser ? (isPrivate ? 'Private' : 'Public') : 'Signed out'}
              </span>
              <ChevronRight className="h-4 w-4 text-zinc-400" />
            </div>
          </button>
        </div>
      </section>

      {/* Your Account */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">Your account</h3>
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-900">
          {currentUser && (
            <button
              type="button"
              id="settings-profile-row"
              onClick={onNavigateToProfile}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-9 w-9 rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                  {currentUser.avatar ? (
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.username}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-zinc-950 dark:text-white block truncate">
                    @{currentUser.username}
                  </span>
                  <span className="text-xs text-zinc-500 block truncate">
                    {isPrivate ? 'Private account' : 'Public account'}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
            </button>
          )}

          <button
            type="button"
            id="settings-create-account-row"
            onClick={onOpenCreateAccount}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                <UserPlus className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-zinc-950 dark:text-white block">
                  Create new account
                </span>
                <span className="text-xs text-zinc-500 block">
                  Create a Public or Private Chatmat account
                </span>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
          </button>

          <button
            type="button"
            id="settings-signin-row"
            onClick={onOpenSignIn}
            className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                <LogIn className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-semibold text-zinc-950 dark:text-white block">
                  {currentUser ? 'Switch account' : 'Sign in'}
                </span>
                <span className="text-xs text-zinc-500 block">
                  Sign in with username, email, or mobile number
                </span>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-zinc-400 shrink-0" />
          </button>
        </div>
      </section>

      {/* Appearance & Session */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">Preferences</h3>
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-zinc-100 dark:divide-zinc-900">
          <div className="min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="h-9 w-9 rounded-full bg-zinc-100 dark:bg-zinc-900 flex items-center justify-center shrink-0">
                {darkMode ? (
                  <Moon className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                ) : (
                  <Sun className="h-4 w-4 text-zinc-800 dark:text-zinc-200" />
                )}
              </div>
              <div>
                <span className="text-sm font-semibold text-zinc-950 dark:text-white block">
                  Dark mode
                </span>
                <span className="text-xs text-zinc-500 block">
                  {darkMode ? 'On' : 'Off'}
                </span>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              aria-label="Toggle dark mode"
              id="settings-dark-mode-toggle"
              onClick={onToggleDarkMode}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                darkMode ? 'bg-purple-600' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  darkMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {currentUser && (
            <button
              type="button"
              id="settings-signout-btn"
              onClick={onSignOut}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center gap-3.5 hover:bg-red-50/70 dark:hover:bg-red-950/30 transition-colors cursor-pointer text-left text-red-600 dark:text-red-400"
            >
              <div className="h-9 w-9 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center shrink-0">
                <LogOut className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold">Sign out of @{currentUser.username}</span>
            </button>
          )}
        </div>
      </section>

      {/* Android & Mobile App */}
      <section className="space-y-2">
        <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">
          Android & Mobile App
        </h3>
        <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
          <PWAInstallButton variant="settings" />
        </div>
      </section>

      {/* Owner-Only Database Access (visible only to @m.s.patil_96k) */}
      {isOwnerUser && (
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">
            App Owner Data Access
          </h3>
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
            <button
              type="button"
              id="settings-owner-data-row"
              onClick={handleOpenOwnerPanel}
              className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-9 w-9 rounded-full bg-purple-50 dark:bg-purple-950/40 flex items-center justify-center shrink-0">
                  <Database className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-zinc-950 dark:text-white block">
                    Database access (Owner only)
                  </span>
                  <span className="text-xs text-zinc-500 block">
                    Restricted to @m.s.patil_96k · Mohan Sawant
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {ownerStatus?.isUnlocked ? 'Unlocked' : 'Locked'}
                </span>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
              </div>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
