export interface Comment {
  id: string;
  username: string;
  userAvatar: string;
  text: string;
  timestamp: string;
  liked?: boolean;
  likeCount: number;
}

export interface Post {
  id: string;
  username: string;
  userAvatar: string;
  userLocation?: string;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  filter?: string;
  customFilterSettings?: {
    brightness: number;
    contrast: number;
    saturation: number;
    sepia: number;
    grayscale: number;
    blur: number;
    vignette?: number;
  };
  caption: string;
  likes: number;
  likedByCurrentUser?: boolean;
  comments: Comment[];
  timestamp: string;
  tags?: string[];
  savedByCurrentUser?: boolean;
  authorIsPrivate?: boolean;
}

export interface StoryViewerUser {
  username: string;
  userAvatar: string;
  viewedAt: string;
  isFollowing?: boolean;
}

export interface StoryMusicTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  bpm: number;
  accentColor: string;
  genre: string;
}

export interface StoryTextOverlay {
  text: string;
  style: 'classic' | 'modern' | 'neon' | 'typewriter' | 'strong';
  color: string;
  align: 'left' | 'center' | 'right';
  position: 'top' | 'middle' | 'bottom';
}

export interface StoryPollSticker {
  question: string;
  options: [string, string];
  votes: [number, number];
  userVote?: 0 | 1 | null;
}

export interface StoryQuestionResponse {
  id: string;
  username: string;
  userAvatar?: string;
  text: string;
  timestamp: string;
}

export interface StoryQuestionSticker {
  prompt: string;
  responses?: StoryQuestionResponse[];
}

export interface StoryEmojiSliderSticker {
  prompt: string;
  emoji: string;
  avgValue: number;
  voteCount: number;
  userValue?: number | null;
}

export interface StoryLinkSticker {
  url: string;
  label: string;
}

export interface Story {
  id: string;
  username: string;
  fullName?: string;
  userAvatar: string;
  mediaUrl: string; // Image, video, or gradient background token
  mediaType?: 'image' | 'video' | 'gradient';
  filter?: string;
  caption?: string;
  music?: StoryMusicTrack;
  mentions?: string[];
  location?: string;
  hashtag?: string;
  link?: StoryLinkSticker;
  textOverlay?: StoryTextOverlay;
  poll?: StoryPollSticker;
  questionBox?: StoryQuestionSticker;
  emojiSlider?: StoryEmojiSliderSticker;
  audience?: 'everyone' | 'close_friends';
  viewed: boolean;
  timestamp: string;
  viewersCount?: number;
  viewerPreviews?: Array<{
    username: string;
    userAvatar: string;
  }>;
}

export interface Reel {
  id: string;
  username: string;
  userAvatar: string;
  mediaUrl: string; // GIF or dynamic gradient representing the reel video
  caption: string;
  likes: number;
  likedByCurrentUser?: boolean;
  commentsCount: number;
  musicTrack: string;
  authorIsPrivate?: boolean;
}

export interface SharedReelAttachment {
  id: string;
  username: string;
  userAvatar: string;
  mediaUrl: string;
  caption: string;
  musicTrack?: string;
}

export interface SharedPostAttachment {
  id: string;
  username: string;
  userAvatar: string;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  caption: string;
  userLocation?: string;
}

export interface CallAttachment {
  callId: string;
  mode: 'audio' | 'video';
  status: 'ringing' | 'answered' | 'missed' | 'declined' | 'ended';
  durationSec?: number;
  callerUsername?: string;
}

export interface Message {
  id: string;
  text: string;
  sender: 'me' | 'them';
  timestamp: string;
  type?: 'text' | 'snap' | 'reel' | 'post' | 'call';
  snapImageUrl?: string;
  snapCaption?: string;
  snapDuration?: number;
  snapStatus?: 'unopened' | 'opened' | 'replayed';
  sharedReel?: SharedReelAttachment;
  sharedPost?: SharedPostAttachment;
  callData?: CallAttachment;
  saved?: boolean;
  seen?: boolean;
}

export interface Chat {
  id: string;
  username: string;
  userAvatar: string;
  messages: Message[];
  online: boolean;
  typing?: boolean;
}

export type NotificationType = 'like' | 'comment' | 'mention' | 'follow';

export interface Notification {
  id: string;
  type: NotificationType;
  username: string;
  userAvatar: string;
  time: string;
  text: string;
  postImage?: string;
  isFollowingBack?: boolean;
  recipientUsername?: string;
  postId?: string;
  reelId?: string;
  commentId?: string;
  mentionSource?: 'post' | 'comment' | 'reel' | 'story';
  read?: boolean;
  createdAt?: string;
}

export interface UserProfile {
  username: string;
  fullName: string;
  avatar: string;
  bio: string;
  website: string;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  mobileNumber?: string;
  mobileVerified?: boolean;
  isPrivate?: boolean;
  darkMode?: boolean;
}

export interface StoryHighlight {
  id: string;
  title: string;
  coverUrl: string;
  storyIds: string[];
  mediaUrls?: string[];
  createdAt: string;
}

export interface PublicAccountSummary {
  id: string;
  username: string;
  avatar: string;
  createdAt: string;
  isPrivate?: boolean;
}

export interface SuggestionItem {
  id: string;
  username: string;
  avatar: string;
  relation: string;
  followed: boolean;
  mutualFollowersCount?: number;
}

export interface FollowConnection {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  isFollower: boolean;
  isFollowing: boolean;
  isPrivate?: boolean;
}

export interface ShareRecipientUser {
  id: string;
  username: string;
  fullName: string;
  avatar: string;
  isPrivate?: boolean;
}

export interface StoredAccount {
  id: string;
  email: string;
  mobileNumber?: string;
  mobileVerified?: boolean;
  passwordHash?: string;
  profile: UserProfile;
  createdAt: string;
}

export interface OwnerVaultStatus {
  ownerName: string;
  ownerEmail: string;
  isClaimed: boolean;
  isUnlocked: boolean;
  usingEnvPasscode: boolean;
}

export interface OwnerUserRecord {
  id: string;
  avatar: string;
  fullName: string;
  bio: string;
  mobileNumber: string;
  username: string;
  passwordStatus: string;
  email: string;
  accountPrivacy: 'Public' | 'Private';
  mobileVerified: boolean;
  isPrivate: boolean;
  darkMode: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  createdAt: string;
}

export interface OwnerPostRecord {
  id: string;
  username: string;
  userAvatar: string;
  userLocation?: string;
  imageUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  likes: number;
  commentsCount: number;
  timestamp: string;
}

export interface OwnerReelRecord {
  id: string;
  username: string;
  userAvatar: string;
  mediaUrl: string;
  caption: string;
  likes: number;
  commentsCount: number;
  musicTrack: string;
}

export interface OwnerStoryRecord {
  id: string;
  username: string;
  fullName?: string;
  userAvatar: string;
  mediaUrl: string;
  mediaType: 'image' | 'video' | 'gradient';
  caption?: string;
  audience?: 'everyone' | 'close_friends';
  timestamp: string;
}

export interface OwnerDatabaseOverview {
  summary: {
    accountsCount: number;
    postsCount: number;
    commentsCount: number;
    storiesCount: number;
    reelsCount: number;
    chatsCount: number;
    messagesCount: number;
    highlightsCount: number;
    connectionsCount: number;
  };
  users: OwnerUserRecord[];
  posts: OwnerPostRecord[];
  reels: OwnerReelRecord[];
  stories: OwnerStoryRecord[];
  exportedAt: string;
}

export interface VisitedUserProfileData {
  username: string;
  fullName: string;
  avatar: string;
  bio: string;
  website: string;
  isPrivate: boolean;
  canViewContent: boolean;
  isFollowing: boolean;
  isFollower: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  posts: Post[];
  reels: Reel[];
  stories: Story[];
  highlights: StoryHighlight[];
}
