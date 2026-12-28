import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  Post,
  Comment,
  Story,
  Reel,
  Chat,
  Message,
  Notification,
  NotificationType,
  StoryMusicTrack,
  StoryTextOverlay,
  StoryPollSticker,
  StoryQuestionSticker,
  StoryQuestionResponse,
  StoryEmojiSliderSticker,
  StoryLinkSticker,
  UserProfile,
  StoryHighlight,
  PublicAccountSummary,
  SuggestionItem,
  FollowConnection,
  OwnerVaultStatus,
  OwnerUserRecord,
  OwnerPostRecord,
  OwnerReelRecord,
  OwnerStoryRecord,
  OwnerDatabaseOverview,
  VisitedUserProfileData,
  StoryViewerUser,
  ShareRecipientUser,
  CallAttachment
} from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'chatmat.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    mobile_number TEXT,
    mobile_verified INTEGER NOT NULL DEFAULT 0,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    avatar TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    posts_count INTEGER NOT NULL DEFAULT 0,
    followers_count INTEGER NOT NULL DEFAULT 0,
    following_count INTEGER NOT NULL DEFAULT 0,
    is_private INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    user_avatar TEXT NOT NULL DEFAULT '',
    user_location TEXT,
    image_url TEXT NOT NULL,
    filter TEXT,
    custom_filter_settings TEXT,
    caption TEXT NOT NULL DEFAULT '',
    likes INTEGER NOT NULL DEFAULT 0,
    liked_by_current_user INTEGER NOT NULL DEFAULT 0,
    saved_by_current_user INTEGER NOT NULL DEFAULT 0,
    tags TEXT,
    timestamp TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    user_avatar TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    liked INTEGER NOT NULL DEFAULT 0,
    like_count INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS stories (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    full_name TEXT,
    user_avatar TEXT NOT NULL DEFAULT '',
    media_url TEXT NOT NULL,
    caption TEXT,
    viewed INTEGER NOT NULL DEFAULT 0,
    timestamp TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS reels (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    user_avatar TEXT NOT NULL DEFAULT '',
    media_url TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    likes INTEGER NOT NULL DEFAULT 0,
    liked_by_current_user INTEGER NOT NULL DEFAULT 0,
    comments_count INTEGER NOT NULL DEFAULT 0,
    music_track TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    user_avatar TEXT NOT NULL DEFAULT '',
    online INTEGER NOT NULL DEFAULT 0,
    typing INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    sender TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text',
    snap_image_url TEXT,
    snap_caption TEXT,
    snap_duration INTEGER,
    snap_status TEXT,
    saved INTEGER NOT NULL DEFAULT 0,
    seen INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    username TEXT NOT NULL,
    user_avatar TEXT NOT NULL DEFAULT '',
    time TEXT NOT NULL,
    text TEXT NOT NULL,
    post_image TEXT,
    is_following_back INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS highlights (
    id TEXT PRIMARY KEY,
    account_username TEXT NOT NULL,
    title TEXT NOT NULL,
    cover_url TEXT NOT NULL,
    story_ids TEXT NOT NULL DEFAULT '[]',
    media_urls TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS suggestions (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '',
    relation TEXT NOT NULL DEFAULT '',
    followed INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    account_username TEXT NOT NULL,
    username TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    avatar TEXT NOT NULL DEFAULT '',
    is_follower INTEGER NOT NULL DEFAULT 0,
    is_following INTEGER NOT NULL DEFAULT 0,
    is_private INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    UNIQUE(account_username, username)
  );

  CREATE TABLE IF NOT EXISTS user_post_states (
    account_username TEXT NOT NULL,
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    liked INTEGER NOT NULL DEFAULT 0,
    saved INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_username, post_id)
  );

  CREATE TABLE IF NOT EXISTS user_comment_likes (
    account_username TEXT NOT NULL,
    comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    liked INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_username, comment_id)
  );

  CREATE TABLE IF NOT EXISTS user_story_views (
    account_username TEXT NOT NULL,
    story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    viewed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_username, story_id)
  );

  CREATE TABLE IF NOT EXISTS user_reel_likes (
    account_username TEXT NOT NULL,
    reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
    liked INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_username, reel_id)
  );

  CREATE TABLE IF NOT EXISTS user_follow_targets (
    account_username TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    followed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (account_username, target_type, target_id)
  );

  CREATE TABLE IF NOT EXISTS owner_vault (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    owner_name TEXT NOT NULL,
    owner_email TEXT NOT NULL,
    passcode_hash TEXT NOT NULL,
    claimed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS owner_sessions (
    token TEXT PRIMARY KEY,
    owner_email TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS schema_seeds (
    key TEXT PRIMARY KEY
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    reset_id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    otp_hash TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
`);

const accountColumns = db.prepare(`PRAGMA table_info(accounts)`).all() as Array<{ name: string }>;
if (!accountColumns.some((col) => col.name === 'is_private')) {
  db.exec(`ALTER TABLE accounts ADD COLUMN is_private INTEGER NOT NULL DEFAULT 0;`);
}
if (!accountColumns.some((col) => col.name === 'dark_mode')) {
  db.exec(`ALTER TABLE accounts ADD COLUMN dark_mode INTEGER NOT NULL DEFAULT 0;`);
}

const postColumns = db.prepare(`PRAGMA table_info(posts)`).all() as Array<{ name: string }>;
if (!postColumns.some((col) => col.name === 'media_type')) {
  db.exec(`ALTER TABLE posts ADD COLUMN media_type TEXT NOT NULL DEFAULT 'image';`);
}

const storyViewColumns = db.prepare(`PRAGMA table_info(user_story_views)`).all() as Array<{ name: string }>;
if (!storyViewColumns.some((col) => col.name === 'viewed_at')) {
  db.exec(`ALTER TABLE user_story_views ADD COLUMN viewed_at TEXT;`);
}

const messageColumns = db.prepare(`PRAGMA table_info(messages)`).all() as Array<{ name: string }>;
for (const colName of [
  'reel_id',
  'reel_username',
  'reel_avatar',
  'reel_media_url',
  'reel_caption',
  'reel_music_track',
  'post_id',
  'post_username',
  'post_avatar',
  'post_image_url',
  'post_media_type',
  'post_caption',
  'post_location',
  'call_data_json'
]) {
  if (!messageColumns.some((col) => col.name === colName)) {
    db.exec(`ALTER TABLE messages ADD COLUMN ${colName} TEXT;`);
  }
}

const notificationColumns = db.prepare(`PRAGMA table_info(notifications)`).all() as Array<{ name: string }>;
for (const colName of [
  'recipient_username',
  'post_id',
  'reel_id',
  'comment_id',
  'mention_source',
  'created_at'
]) {
  if (!notificationColumns.some((col) => col.name === colName)) {
    db.exec(`ALTER TABLE notifications ADD COLUMN ${colName} TEXT;`);
  }
}
if (!notificationColumns.some((col) => col.name === 'is_read')) {
  db.exec(`ALTER TABLE notifications ADD COLUMN is_read INTEGER NOT NULL DEFAULT 0;`);
}

const storyColumns = db.prepare(`PRAGMA table_info(stories)`).all() as Array<{ name: string }>;
for (const colName of [
  'media_type',
  'filter',
  'music_json',
  'mentions_json',
  'location',
  'hashtag',
  'link_json',
  'text_overlay_json',
  'poll_json',
  'question_json',
  'emoji_slider_json',
  'audience'
]) {
  if (!storyColumns.some((col) => col.name === colName)) {
    db.exec(`ALTER TABLE stories ADD COLUMN ${colName} TEXT;`);
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS story_interactions (
    id TEXT PRIMARY KEY,
    story_id TEXT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    account_username TEXT NOT NULL,
    interaction_type TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_story_interactions_story ON story_interactions(story_id, interaction_type);
`);

try {
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_username_lower ON accounts(LOWER(username));`);
} catch (err) {
  console.warn('Could not create case-insensitive username unique index:', err);
}

export function inferPostMediaType(url: string | undefined | null, explicit?: string | null): 'image' | 'video' {
  if (explicit === 'video') return 'video';
  const trimmed = (url || '').trim();
  if (/^data:video\//i.test(trimmed)) return 'video';
  if (/\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(trimmed)) return 'video';
  return 'image';
}

export function isSafeMediaUrl(url: string | undefined | null): boolean {
  if (!url || url.trim() === '') return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/') || trimmed.startsWith('/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|gif|webp|avif|svg\+xml);base64,/i.test(trimmed)) return true;
  if (/^data:video\/(mp4|webm|ogg|quicktime|x-m4v);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeStoryMedia(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  if (/^gradient:[a-z0-9_-]{2,24}$/i.test(trimmed)) return true;
  return isSafeMediaUrl(trimmed);
}

export function isSafeHttpUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const candidateBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

function normalizeDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function seedInitialData() {
  const alexMigrationDone = db
    .prepare(`SELECT 1 FROM schema_seeds WHERE key = ?`)
    .get('migrate_alex_to_mspatil_v1');
  if (!alexMigrationDone) {
    const existingNewOwner = db
      .prepare(`SELECT id FROM accounts WHERE LOWER(username) = LOWER(?)`)
      .get('m.s.patil_96k') as { id: string } | undefined;
    const oldDefault = db
      .prepare(`SELECT id, email FROM accounts WHERE id = 'acc_default' OR LOWER(username) = 'alex_creative' LIMIT 1`)
      .get() as { id: string; email: string } | undefined;

    db.exec('BEGIN');
    try {
      if (oldDefault && !existingNewOwner) {
        const emailTaken = db
          .prepare(`SELECT id FROM accounts WHERE LOWER(email) = LOWER(?) AND id != ?`)
          .get('sawantpatil16@gmail.com', oldDefault.id);
        db.prepare(
          `UPDATE accounts
           SET username = ?,
               full_name = ?,
               email = ?,
               bio = ?,
               website = ?
           WHERE id = ?`
        ).run(
          'm.s.patil_96k',
          'Mohan Sawant',
          emailTaken ? oldDefault.email : 'sawantpatil16@gmail.com',
          'Digital Creator & Visual Storyteller ✨\nBuilding Chatmat & sharing everyday moments 📸',
          'chatmat.app',
          oldDefault.id
        );
      }

      db.prepare(`UPDATE posts SET username = 'm.s.patil_96k' WHERE LOWER(username) = 'alex_creative'`).run();
      db.prepare(`UPDATE comments SET username = 'm.s.patil_96k' WHERE LOWER(username) = 'alex_creative'`).run();
      db.prepare(
        `UPDATE stories SET username = 'm.s.patil_96k', full_name = 'Mohan Sawant' WHERE LOWER(username) = 'alex_creative'`
      ).run();
      db.prepare(
        `UPDATE stories SET mentions_json = REPLACE(mentions_json, '"alex_creative"', '"m.s.patil_96k"') WHERE mentions_json LIKE '%alex_creative%'`
      ).run();
      db.prepare(`UPDATE reels SET username = 'm.s.patil_96k' WHERE LOWER(username) = 'alex_creative'`).run();
      db.prepare(`UPDATE highlights SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE connections SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE connections SET username = 'm.s.patil_96k', full_name = 'Mohan Sawant' WHERE LOWER(username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE user_post_states SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE user_comment_likes SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE user_story_views SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE user_reel_likes SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE OR IGNORE user_follow_targets SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE story_interactions SET account_username = 'm.s.patil_96k' WHERE LOWER(account_username) = 'alex_creative'`).run();
      db.prepare(`UPDATE notifications SET username = 'm.s.patil_96k' WHERE LOWER(username) = 'alex_creative'`).run();
      db.prepare(`UPDATE notifications SET recipient_username = 'm.s.patil_96k' WHERE LOWER(recipient_username) = 'alex_creative'`).run();
      db.prepare(
        `UPDATE notifications SET text = REPLACE(text, '@alex_creative', '@m.s.patil_96k') WHERE text LIKE '%@alex_creative%'`
      ).run();
      db.prepare(`INSERT OR IGNORE INTO schema_seeds (key) VALUES (?)`).run('migrate_alex_to_mspatil_v1');
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      console.error('Failed migrating alex_creative to m.s.patil_96k:', err);
    }
  }

  const defaultAccountExists = db
    .prepare(`SELECT id FROM accounts WHERE id = ? OR LOWER(username) = ?`)
    .get('acc_default', 'm.s.patil_96k');
  if (!defaultAccountExists) {
    db.prepare(
      `INSERT OR IGNORE INTO accounts (
        id, username, email, mobile_number, mobile_verified, password_hash,
        full_name, avatar, bio, website, posts_count, followers_count, following_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'acc_default',
      'm.s.patil_96k',
      'sawantpatil16@gmail.com',
      '+91 9022095245',
      1,
      hashPassword(crypto.randomBytes(16).toString('hex')),
      'Mohan Sawant',
      '',
      '',
      'chatmat.app',
      2,
      1480,
      342,
      'Member'
    );
  }

  const postCountRow = db.prepare(`SELECT COUNT(*) AS count FROM posts`).get() as { count: number };
  if (postCountRow.count === 0) {
    const seedPosts: Array<{
      id: string;
      username: string;
      userAvatar: string;
      userLocation: string | null;
      imageUrl: string;
      caption: string;
      likes: number;
      likedByCurrentUser: boolean;
      timestamp: string;
      tags: string[];
      comments: Array<{
        id: string;
        username: string;
        userAvatar: string;
        text: string;
        timestamp: string;
        likeCount: number;
      }>;
    }> = [
      {
        id: 'p1',
        username: 'clara_travels',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        userLocation: 'Ubud, Bali',
        imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
        caption: 'Waking up to mornings like this in Ubud 🌴 Absolute serenity. Can I stay here forever? #travel #bali #ubud #wanderlust #sunset',
        likes: 384,
        likedByCurrentUser: false,
        timestamp: '2 hours ago',
        tags: ['travel', 'bali', 'ubud', 'wanderlust'],
        comments: [
          {
            id: 'c1_1',
            username: 'lucas_lens',
            userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
            text: 'The composition of this sunset is breathtaking! Framing is perfect Clara.',
            timestamp: '1h ago',
            likeCount: 12
          },
          {
            id: 'c1_2',
            username: 'm.s.patil_96k',
            userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
            text: 'Ubud sunsets never miss! Enjoy every moment 🙌',
            timestamp: '45m ago',
            likeCount: 5
          }
        ]
      },
      {
        id: 'p2',
        username: 'chef_marcos',
        userAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80',
        userLocation: 'Le Petit Bistro, NYC',
        imageUrl: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
        caption: "Searing perfection. Grilled ribeye served with roasted garlic, fresh rosemary butter, and crispy fingerling potatoes. 🥩🔥 What's your go-to weekend dinner? #gourmet #chefmode #foodie #steakhouse",
        likes: 512,
        likedByCurrentUser: true,
        timestamp: '4 hours ago',
        tags: ['gourmet', 'chefmode', 'foodie', 'steakhouse'],
        comments: [
          {
            id: 'c2_1',
            username: 'sophia_style',
            userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
            text: 'Oh my goodness, I need a reservation ASAP! Looks incredible 😍',
            timestamp: '3h ago',
            likeCount: 8
          },
          {
            id: 'c2_2',
            username: 'nature_pixels',
            userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80',
            text: 'The sear on that steak is masterful. Absolute perfection Chef!',
            timestamp: '2h ago',
            likeCount: 15
          }
        ]
      },
      {
        id: 'p3',
        username: 'sophia_style',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        userLocation: 'Milano Fashion District',
        imageUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80',
        caption: 'Styling bright monochromes for the spring transitions 💛 Bold, expressive, and ready to capture the cobblestone lanes of Milan. Full fit details in bio! #fashionblogger #styleinspo #milanfashion #yellowdress',
        likes: 279,
        likedByCurrentUser: false,
        timestamp: '1 day ago',
        tags: ['fashionblogger', 'styleinspo', 'milanfashion', 'yellowdress'],
        comments: [
          {
            id: 'c3_1',
            username: 'clara_travels',
            userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
            text: 'This yellow is EVERYTHING on you! Incredible style!',
            timestamp: '18h ago',
            likeCount: 9
          }
        ]
      },
      {
        id: 'p4',
        username: 'lucas_lens',
        userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
        userLocation: 'Yosemite National Park',
        imageUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=800&q=80',
        caption: 'Standing above the clouds. Catching the sunrise over Yosemite Valley after an alpine start. Words cannot describe this scale. 🌲🏔️ #landscapephotography #yosemite #nature #mountains',
        likes: 832,
        likedByCurrentUser: false,
        timestamp: '2 days ago',
        tags: ['landscapephotography', 'yosemite', 'nature', 'mountains'],
        comments: []
      }
    ];

    const insertPost = db.prepare(`
      INSERT INTO posts (id, username, user_avatar, user_location, image_url, caption, likes, liked_by_current_user, saved_by_current_user, tags, timestamp, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
    `);
    const insertComment = db.prepare(`
      INSERT INTO comments (id, post_id, username, user_avatar, text, timestamp, liked, like_count, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);

    seedPosts.forEach((p, idx) => {
      insertPost.run(
        p.id,
        p.username,
        p.userAvatar,
        p.userLocation,
        p.imageUrl,
        p.caption,
        p.likes,
        p.likedByCurrentUser ? 1 : 0,
        JSON.stringify(p.tags),
        p.timestamp,
        idx + 1
      );
      p.comments.forEach((c, cIdx) => {
        insertComment.run(c.id, p.id, c.username, c.userAvatar, c.text, c.timestamp, c.likeCount, cIdx + 1);
      });
    });
  } else {
    const p1Exists = db.prepare(`SELECT id FROM posts WHERE id = 'p1'`).get();
    const c12Exists = db.prepare(`SELECT id FROM comments WHERE id = 'c1_2'`).get();
    if (p1Exists && !c12Exists) {
      db.prepare(
        `INSERT OR IGNORE INTO comments (id, post_id, username, user_avatar, text, timestamp, liked, like_count, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
      ).run(
        'c1_2',
        'p1',
        'm.s.patil_96k',
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
        'Ubud sunsets never miss! Enjoy every moment 🙌',
        '45m ago',
        5,
        2
      );
    }
  }

  const storyCountRow = db.prepare(`SELECT COUNT(*) AS count FROM stories`).get() as { count: number };
  if (storyCountRow.count === 0) {
    const seedStories = [
      {
        id: 's1',
        username: 'm.s.patil_96k',
        fullName: 'Mohan Sawant',
        userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80',
        caption: 'Morning studio session ✨',
        viewed: false,
        timestamp: '2h ago'
      },
      {
        id: 's2',
        username: 'clara_travels',
        fullName: 'Clara Bennett',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80',
        caption: null,
        viewed: false,
        timestamp: '4h ago'
      },
      {
        id: 's3',
        username: 'chef_marcos',
        fullName: 'Chef Marcos',
        userAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80',
        caption: null,
        viewed: false,
        timestamp: '6h ago'
      },
      {
        id: 's4',
        username: 'sophia_style',
        fullName: 'Sophia Chen',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=600&q=80',
        caption: null,
        viewed: false,
        timestamp: '8h ago'
      },
      {
        id: 's5',
        username: 'lucas_lens',
        fullName: 'Lucas Meyer',
        userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80',
        caption: null,
        viewed: true,
        timestamp: '12h ago'
      }
    ];
    const insertStory = db.prepare(`
      INSERT INTO stories (id, username, full_name, user_avatar, media_url, caption, viewed, timestamp, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    seedStories.forEach((s, idx) => {
      insertStory.run(s.id, s.username, s.fullName, s.userAvatar, s.mediaUrl, s.caption, s.viewed ? 1 : 0, s.timestamp, idx + 1);
    });
  } else {
    const s1Exists = db.prepare(`SELECT id FROM stories WHERE id = 's1'`).get();
    if (!s1Exists) {
      db.prepare(
        `INSERT OR IGNORE INTO stories (id, username, full_name, user_avatar, media_url, caption, viewed, timestamp, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, 0)`
      ).run(
        's1',
        'm.s.patil_96k',
        'Mohan Sawant',
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
        'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80',
        'Morning studio session ✨',
        '2h ago'
      );
    }
  }

  const reelCountRow = db.prepare(`SELECT COUNT(*) AS count FROM reels`).get() as { count: number };
  if (reelCountRow.count === 0) {
    const seedReels = [
      {
        id: 'r1',
        username: 'clara_travels',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
        caption: 'Chasing waterfalls in Yosemite! 💦 Stumbled upon this hidden canyon during our afternoon hike. Nature is the ultimate architect. 🌲✨ #reels #explorepage #waterfall #adventure #optoutside',
        likes: 1243,
        liked: false,
        commentsCount: 92,
        musicTrack: 'Clara Travels • Original Audio'
      },
      {
        id: 'r2',
        username: 'chef_marcos',
        userAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=800&q=80',
        caption: 'The secret to 48-hour sourdough neapolitan crust! 🍕 Perfectly charred leopard spots, airy cornicione, and dynamic fresh mozzarella stretch. Who wants a slice? 👇 #pizzatime #baking #satisfying #foodporn',
        likes: 4891,
        liked: true,
        commentsCount: 312,
        musicTrack: 'Sourdough Grooves • Acoustic Vibe'
      },
      {
        id: 'r3',
        username: 'sophia_style',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        mediaUrl: 'https://images.unsplash.com/photo-1492707892479-7bc8d5a4ee93?auto=format&fit=crop&w=800&q=80',
        caption: '3 ways to style vintage oversized trench coats this autumn 🧥 Style 1, 2, or 3? Let me know in the comments! 👇 Save for layout inspiration. #ootd #fallstyle #vintagefashion #grwm',
        likes: 3129,
        liked: false,
        commentsCount: 154,
        musicTrack: 'Paris Café Jazz Ensemble • Vintage Beats'
      }
    ];
    const insertReel = db.prepare(`
      INSERT INTO reels (id, username, user_avatar, media_url, caption, likes, liked_by_current_user, comments_count, music_track, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    seedReels.forEach((r, idx) => {
      insertReel.run(r.id, r.username, r.userAvatar, r.mediaUrl, r.caption, r.likes, r.liked ? 1 : 0, r.commentsCount, r.musicTrack, idx + 1);
    });
  }

  const chatCountRow = db.prepare(`SELECT COUNT(*) AS count FROM chats`).get() as { count: number };
  if (chatCountRow.count === 0) {
    const seedChats: Array<{
      id: string;
      username: string;
      userAvatar: string;
      online: boolean;
      messages: Array<{
        id: string;
        text: string;
        sender: 'me' | 'them';
        timestamp: string;
        type?: 'text' | 'snap';
        snapImageUrl?: string;
        snapCaption?: string;
        snapDuration?: number;
        snapStatus?: string;
        saved?: boolean;
        seen?: boolean;
      }>;
    }> = [
      {
        id: 'ch1',
        username: 'clara_travels',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        online: true,
        messages: [
          { id: 'm1', text: 'Hey there! Loved your latest design layout for the mobile portfolio.', sender: 'them', timestamp: 'Yesterday', saved: true },
          { id: 'm2', text: 'Thank you so much Clara! That means a lot coming from you.', sender: 'me', timestamp: 'Yesterday', saved: true, seen: true },
          { id: 'm4', text: "I'm thinking about visiting Japan next spring! Would love to get some tips on photography spots.", sender: 'me', timestamp: '1h ago' },
          { id: 'm5', text: 'Oh, I have a massive curated map with hidden gems in Kyoto! Sending you a snap right now.', sender: 'them', timestamp: '30m ago' },
          {
            id: 'm5_snap',
            text: 'Photo Snap',
            sender: 'them',
            timestamp: '2m ago',
            type: 'snap',
            snapImageUrl: '/src/assets/images/snap_sunset_rooftop_1795422248229.jpg',
            snapCaption: 'Golden hour hits different from here ✨',
            snapDuration: 5,
            snapStatus: 'unopened'
          }
        ]
      },
      {
        id: 'ch2',
        username: 'chef_marcos',
        userAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80',
        online: false,
        messages: [
          { id: 'm6', text: 'Yo! We are doing a tasting menu preview at Le Petit Bistro next Thursday. You free?', sender: 'them', timestamp: '3 days ago', saved: true },
          { id: 'm7', text: 'Absolutely, wouldn’t miss it for the world! Do you need any graphics for the custom menu card?', sender: 'me', timestamp: '3 days ago', saved: true, seen: true },
          { id: 'm8', text: 'That would be epic! Simple, sleek slate background with gold serif text.', sender: 'them', timestamp: '2 days ago' }
        ]
      },
      {
        id: 'ch3',
        username: 'sophia_style',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        online: true,
        messages: [
          { id: 'm9', text: 'Hey, are you available for a photoshoot project next month in LA?', sender: 'them', timestamp: '4h ago' },
          {
            id: 'm9_snap',
            text: 'Photo Snap',
            sender: 'them',
            timestamp: '12m ago',
            type: 'snap',
            snapImageUrl: '/src/assets/images/snap_coffee_morning_1795422248426.jpg',
            snapCaption: 'Morning matcha before the shoot 🍵',
            snapDuration: 5,
            snapStatus: 'unopened'
          }
        ]
      },
      {
        id: 'ch_gemini',
        username: 'gemini_assistant',
        userAvatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=150&q=80',
        online: true,
        messages: []
      }
    ];

    const insertChat = db.prepare(`
      INSERT INTO chats (id, username, user_avatar, online, typing, sort_order)
      VALUES (?, ?, ?, ?, 0, ?)
    `);
    const insertMessage = db.prepare(`
      INSERT INTO messages (id, chat_id, text, sender, timestamp, type, snap_image_url, snap_caption, snap_duration, snap_status, saved, seen, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    seedChats.forEach((ch, idx) => {
      insertChat.run(ch.id, ch.username, ch.userAvatar, ch.online ? 1 : 0, idx + 1);
      ch.messages.forEach((m, mIdx) => {
        insertMessage.run(
          m.id,
          ch.id,
          m.text,
          m.sender,
          m.timestamp,
          m.type || 'text',
          m.snapImageUrl || null,
          m.snapCaption || null,
          m.snapDuration ?? null,
          m.snapStatus || null,
          m.saved ? 1 : 0,
          m.seen ? 1 : 0,
          mIdx + 1
        );
      });
    });
  }

  const notifCountRow = db.prepare(`SELECT COUNT(*) AS count FROM notifications`).get() as { count: number };
  if (notifCountRow.count === 0) {
    const now = Date.now();
    const seedNotifs = [
      {
        id: 'n1',
        type: 'like',
        username: 'clara_travels',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        time: '4m',
        text: 'liked your post.',
        postImage: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=150&q=80',
        isFollowingBack: false,
        recipientUsername: 'm.s.patil_96k',
        postId: 'p1',
        mentionSource: null,
        isRead: 0,
        createdAt: new Date(now - 4 * 60 * 1000).toISOString()
      },
      {
        id: 'n2',
        type: 'comment',
        username: 'lucas_lens',
        userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
        time: '25m',
        text: "commented: 'Unbelievable work! Your use of typography is immaculate.'",
        postImage: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=150&q=80',
        isFollowingBack: false,
        recipientUsername: 'm.s.patil_96k',
        postId: 'p1',
        mentionSource: null,
        isRead: 0,
        createdAt: new Date(now - 25 * 60 * 1000).toISOString()
      },
      {
        id: 'n3',
        type: 'follow',
        username: 'nature_pixels',
        userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80',
        time: '2h',
        text: 'started following you.',
        postImage: null,
        isFollowingBack: false,
        recipientUsername: 'm.s.patil_96k',
        postId: null,
        mentionSource: null,
        isRead: 0,
        createdAt: new Date(now - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 'n4',
        type: 'like',
        username: 'chef_marcos',
        userAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80',
        time: '5h',
        text: 'liked your post.',
        postImage: 'https://images.unsplash.com/photo-1500462918059-b1a0cb512f1d?auto=format&fit=crop&w=150&q=80',
        isFollowingBack: false,
        recipientUsername: 'm.s.patil_96k',
        postId: 'p2',
        mentionSource: null,
        isRead: 1,
        createdAt: new Date(now - 5 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 'n5',
        type: 'follow',
        username: 'sophia_style',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        time: '1d',
        text: 'started following you.',
        postImage: null,
        isFollowingBack: true,
        recipientUsername: 'm.s.patil_96k',
        postId: null,
        mentionSource: null,
        isRead: 1,
        createdAt: new Date(now - 24 * 60 * 60 * 1000).toISOString()
      }
    ];
    const insertNotif = db.prepare(`
      INSERT INTO notifications (
        id, type, username, user_avatar, time, text, post_image, is_following_back,
        recipient_username, post_id, mention_source, is_read, created_at, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    seedNotifs.forEach((n, idx) => {
      insertNotif.run(
        n.id,
        n.type,
        n.username,
        n.userAvatar,
        n.time,
        n.text,
        n.postImage,
        n.isFollowingBack ? 1 : 0,
        n.recipientUsername,
        n.postId,
        n.mentionSource,
        n.isRead,
        n.createdAt,
        idx + 1
      );
    });
  }

  const mentionSeedDone = db.prepare(`SELECT 1 FROM schema_seeds WHERE key = ?`).get('notif_mention_seed_v1');
  if (!mentionSeedDone) {
    const now = Date.now();
    db.prepare(
      `INSERT OR IGNORE INTO notifications (
        id, type, username, user_avatar, time, text, post_image, is_following_back,
        recipient_username, post_id, mention_source, is_read, created_at, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'n_mention_1',
      'mention',
      'clara_travels',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
      '14m',
      'mentioned you in a comment: "Inspired by @m.s.patil_96k on this shot!"',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
      0,
      'm.s.patil_96k',
      'p1',
      'comment',
      0,
      new Date(now - 14 * 60 * 1000).toISOString(),
      0
    );
    db.prepare(`INSERT OR IGNORE INTO schema_seeds (key) VALUES (?)`).run('notif_mention_seed_v1');
  }

  const storyComponentsSeedDone = db.prepare(`SELECT 1 FROM schema_seeds WHERE key = ?`).get('story_components_seed_v1');
  if (!storyComponentsSeedDone) {
    db.prepare(
      `UPDATE stories SET
         music_json = COALESCE(music_json, ?),
         mentions_json = COALESCE(mentions_json, ?),
         location = COALESCE(location, ?),
         hashtag = COALESCE(hashtag, ?),
         poll_json = COALESCE(poll_json, ?)
       WHERE id = 's1'`
    ).run(
      JSON.stringify({
        id: 'trk_golden_hour',
        title: 'Golden Hour Lo-Fi',
        artist: 'Milo & The Pines',
        durationSec: 15,
        bpm: 88,
        accentColor: '#f59e0b',
        genre: 'Lo-Fi Chill'
      }),
      JSON.stringify(['clara_travels']),
      'San Francisco, CA',
      'DesignStudio',
      JSON.stringify({
        question: 'Coffee or Matcha for studio sprints?',
        options: ['Espresso ☕', 'Matcha 🍵'],
        votes: [14, 9]
      })
    );
    db.prepare(
      `UPDATE stories SET
         music_json = COALESCE(music_json, ?),
         mentions_json = COALESCE(mentions_json, ?),
         location = COALESCE(location, ?),
         emoji_slider_json = COALESCE(emoji_slider_json, ?)
       WHERE id = 's2'`
    ).run(
      JSON.stringify({
        id: 'trk_ubud_morning',
        title: 'Ubud Sunrise Acoustic',
        artist: 'Clara Travels',
        durationSec: 15,
        bpm: 94,
        accentColor: '#10b981',
        genre: 'Acoustic'
      }),
      JSON.stringify(['m.s.patil_96k']),
      'Ubud, Bali',
      JSON.stringify({
        prompt: 'Rate this sunrise view!',
        emoji: '🔥',
        avgValue: 86,
        voteCount: 12
      })
    );
    db.prepare(`INSERT OR IGNORE INTO schema_seeds (key) VALUES (?)`).run('story_components_seed_v1');
  }

  const readBackfillDone = db.prepare(`SELECT 1 FROM schema_seeds WHERE key = ?`).get('notif_read_backfill_v1');
  if (!readBackfillDone) {
    db.prepare(`UPDATE notifications SET is_read = 1 WHERE id IN ('n4', 'n5')`).run();
    db.prepare(`UPDATE notifications SET post_id = 'p1' WHERE id IN ('n1', 'n2') AND (post_id IS NULL OR post_id = '')`).run();
    db.prepare(`UPDATE notifications SET post_id = 'p2' WHERE id = 'n4' AND (post_id IS NULL OR post_id = '')`).run();
    db.prepare(`UPDATE notifications SET recipient_username = 'm.s.patil_96k' WHERE recipient_username IS NULL OR recipient_username = ''`).run();
    db.prepare(`INSERT OR IGNORE INTO schema_seeds (key) VALUES (?)`).run('notif_read_backfill_v1');
  }

  const suggestionCountRow = db.prepare(`SELECT COUNT(*) AS count FROM suggestions`).get() as { count: number };
  if (suggestionCountRow.count === 0) {
    const seedSuggestions = [
      { id: 'su1', username: 'vancouver_vibes', avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=100&q=80', relation: 'Followed by clara_travels', followed: false },
      { id: 'su2', username: 'bakery_patisserie', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80', relation: 'Popular near you', followed: false },
      { id: 'su3', username: 'street_lens_nyc', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80', relation: 'Followed by lucas_lens', followed: false }
    ];
    const insertSuggestion = db.prepare(`
      INSERT INTO suggestions (id, username, avatar, relation, followed, sort_order)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    seedSuggestions.forEach((s, idx) => {
      insertSuggestion.run(s.id, s.username, s.avatar, s.relation, s.followed ? 1 : 0, idx + 1);
    });
  }

  const highlightCountRow = db
    .prepare(`SELECT COUNT(*) AS count FROM highlights WHERE account_username = ?`)
    .get('m.s.patil_96k') as { count: number };
  if (highlightCountRow.count === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO highlights (id, account_username, title, cover_url, story_ids, media_urls, created_at, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'hl1',
      'm.s.patil_96k',
      'Studio',
      'https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80',
      JSON.stringify(['s1']),
      JSON.stringify(['https://images.unsplash.com/photo-1518791841217-8f162f1e1131?auto=format&fit=crop&w=600&q=80']),
      '2 days ago',
      1
    );
  }

  const connectionsCountRow = db
    .prepare(`SELECT COUNT(*) AS count FROM connections WHERE account_username = ?`)
    .get('m.s.patil_96k') as { count: number };
  if (connectionsCountRow.count === 0) {
    const seedConnections = [
      {
        id: 'conn_1',
        username: 'clara_travels',
        fullName: 'Clara Bennett',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: true,
        isPrivate: false
      },
      {
        id: 'conn_2',
        username: 'chef_marcos',
        fullName: 'Chef Marcos',
        avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: true,
        isPrivate: false
      },
      {
        id: 'conn_3',
        username: 'sophia_style',
        fullName: 'Sophia Chen',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: true,
        isPrivate: false
      },
      {
        id: 'conn_4',
        username: 'lucas_lens',
        fullName: 'Lucas Meyer',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: true,
        isPrivate: false
      },
      {
        id: 'conn_5',
        username: 'nature_pixels',
        fullName: 'Nature Pixels',
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: false,
        isPrivate: false
      },
      {
        id: 'conn_6',
        username: 'elena_art',
        fullName: 'Elena Vance',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: false,
        isPrivate: true
      },
      {
        id: 'conn_7',
        username: 'maya_fit',
        fullName: 'Maya Lin',
        avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: true,
        isPrivate: false
      },
      {
        id: 'conn_8',
        username: 'dev_studio',
        fullName: 'Devon Brooks',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
        isFollower: true,
        isFollowing: false,
        isPrivate: false
      },
      {
        id: 'conn_9',
        username: 'urban_sketch',
        fullName: 'Liam Torres',
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=150&q=80',
        isFollower: false,
        isFollowing: true,
        isPrivate: false
      },
      {
        id: 'conn_10',
        username: 'nordic_light',
        fullName: 'Freja Lindqvist',
        avatar: 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=150&q=80',
        isFollower: false,
        isFollowing: true,
        isPrivate: true
      }
    ];
    const insertConn = db.prepare(`
      INSERT OR IGNORE INTO connections (
        id, account_username, username, full_name, avatar, is_follower, is_following, is_private, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    seedConnections.forEach((c, idx) => {
      insertConn.run(
        c.id,
        'm.s.patil_96k',
        c.username,
        c.fullName,
        c.avatar,
        c.isFollower ? 1 : 0,
        c.isFollowing ? 1 : 0,
        c.isPrivate ? 1 : 0,
        idx + 1
      );
    });
  }

  // One-time backfill of default user interaction states into per-user tables
  const hasPostStates = db
    .prepare(`SELECT COUNT(*) AS count FROM user_post_states WHERE account_username = ?`)
    .get('m.s.patil_96k') as { count: number };
  if (hasPostStates.count === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO user_post_states (account_username, post_id, liked, saved)
       SELECT 'm.s.patil_96k', id, liked_by_current_user, saved_by_current_user
       FROM posts WHERE liked_by_current_user = 1 OR saved_by_current_user = 1`
    ).run();
    db.prepare(
      `INSERT OR IGNORE INTO user_comment_likes (account_username, comment_id, liked)
       SELECT 'm.s.patil_96k', id, liked FROM comments WHERE liked = 1`
    ).run();
    db.prepare(
      `INSERT OR IGNORE INTO user_story_views (account_username, story_id, viewed)
       SELECT 'm.s.patil_96k', id, viewed FROM stories WHERE viewed = 1`
    ).run();
    db.prepare(
      `INSERT OR IGNORE INTO user_reel_likes (account_username, reel_id, liked)
       SELECT 'm.s.patil_96k', id, liked_by_current_user FROM reels WHERE liked_by_current_user = 1`
    ).run();
    db.prepare(
      `INSERT OR IGNORE INTO user_follow_targets (account_username, target_type, target_id, followed)
       SELECT 'm.s.patil_96k', 'notification', id, is_following_back FROM notifications WHERE is_following_back = 1`
    ).run();
    db.prepare(
      `INSERT OR IGNORE INTO user_follow_targets (account_username, target_type, target_id, followed)
       SELECT 'm.s.patil_96k', 'suggestion', id, followed FROM suggestions WHERE followed = 1`
    ).run();
  }

  // One-time starter story viewer seed for demo story s1 so Instagram-style story viewers are immediately observable
  const s1Seeded = db.prepare(`SELECT 1 FROM schema_seeds WHERE key = ?`).get('s1_story_viewers_v1');
  if (!s1Seeded) {
    const s1Row = db.prepare(`SELECT id FROM stories WHERE id = 's1'`).get();
    if (s1Row) {
      const now = Date.now();
      const starterViewers: Array<[string, number]> = [
        ['clara_travels', now - 14 * 60 * 1000],
        ['chef_marcos', now - 38 * 60 * 1000],
        ['sophia_style', now - 72 * 60 * 1000]
      ];
      const insertStarterView = db.prepare(
        `INSERT OR IGNORE INTO user_story_views (account_username, story_id, viewed, viewed_at)
         VALUES (?, 's1', 1, ?)`
      );
      for (const [viewerUsername, ts] of starterViewers) {
        insertStarterView.run(viewerUsername, new Date(ts).toISOString());
      }
    }
    db.prepare(`INSERT OR IGNORE INTO schema_seeds (key) VALUES (?)`).run('s1_story_viewers_v1');
  }
}

seedInitialData();

function mapAccountRowToProfile(row: Record<string, any>): UserProfile {
  return {
    username: String(row.username),
    fullName: String(row.full_name || row.username),
    avatar: String(row.avatar || ''),
    bio: String(row.bio || ''),
    website: String(row.website || ''),
    postsCount: Number(row.posts_count || 0),
    followersCount: Number(row.followers_count || 0),
    followingCount: Number(row.following_count || 0),
    mobileNumber: row.mobile_number ? String(row.mobile_number) : undefined,
    mobileVerified: Boolean(row.mobile_verified),
    isPrivate: Boolean(row.is_private),
    darkMode: Boolean(row.dark_mode)
  };
}

export function getAccountByToken(token: string | undefined | null): { id: string; profile: UserProfile } | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT a.* FROM sessions s
       JOIN accounts a ON a.id = s.account_id
       WHERE s.token = ?`
    )
    .get(token) as Record<string, any> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    profile: mapAccountRowToProfile(row)
  };
}

export function listPublicAccounts(): PublicAccountSummary[] {
  const rows = db
    .prepare(`SELECT id, username, avatar, is_private, created_at FROM accounts ORDER BY rowid DESC`)
    .all() as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    avatar: String(r.avatar || ''),
    createdAt: String(r.created_at),
    isPrivate: Boolean(r.is_private)
  }));
}

function getNetworkUsernames(accountUsername: string): Set<string> {
  const network = new Set<string>();
  const cleanAccount = accountUsername.trim().toLowerCase();
  if (!cleanAccount) return network;
  network.add(cleanAccount);

  const directRows = db
    .prepare(
      `SELECT username FROM connections
       WHERE LOWER(account_username) = ? AND (is_following = 1 OR is_follower = 1)`
    )
    .all(cleanAccount) as Array<{ username: string }>;
  for (const r of directRows) {
    const uname = String(r.username || '').trim().toLowerCase();
    if (uname) network.add(uname);
  }

  const reverseRows = db
    .prepare(
      `SELECT account_username FROM connections
       WHERE LOWER(username) = ? AND (is_following = 1 OR is_follower = 1)`
    )
    .all(cleanAccount) as Array<{ account_username: string }>;
  for (const r of reverseRows) {
    const uname = String(r.account_username || '').trim().toLowerCase();
    if (uname) network.add(uname);
  }

  const targetRows = db
    .prepare(
      `SELECT COALESCE(s.username, n.username) AS username
       FROM user_follow_targets uft
       LEFT JOIN suggestions s ON uft.target_type = 'suggestion' AND s.id = uft.target_id
       LEFT JOIN notifications n ON uft.target_type = 'notification' AND n.id = uft.target_id
       WHERE LOWER(uft.account_username) = ? AND uft.followed = 1`
    )
    .all(cleanAccount) as Array<{ username: string | null }>;
  for (const r of targetRows) {
    if (r.username) {
      const uname = String(r.username).trim().toLowerCase();
      if (uname) network.add(uname);
    }
  }

  return network;
}

function getPrivateCreatorSet(): Set<string> {
  const privateSet = new Set<string>();
  const connRows = db
    .prepare(
      `SELECT LOWER(username) AS uname, MAX(is_private) AS is_private
       FROM connections
       GROUP BY LOWER(username)`
    )
    .all() as Array<{ uname: string; is_private: number }>;
  for (const r of connRows) {
    const uname = String(r.uname || '').trim().toLowerCase();
    if (uname && r.is_private) {
      privateSet.add(uname);
    }
  }
  const accRows = db
    .prepare(`SELECT LOWER(username) AS uname, is_private FROM accounts`)
    .all() as Array<{ uname: string; is_private: number }>;
  for (const r of accRows) {
    const uname = String(r.uname || '').trim().toLowerCase();
    if (!uname) continue;
    if (r.is_private) {
      privateSet.add(uname);
    } else {
      privateSet.delete(uname);
    }
  }
  return privateSet;
}

export function isAuthorPrivate(username: string): boolean {
  const clean = username.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return false;
  const accRow = db
    .prepare(`SELECT is_private FROM accounts WHERE LOWER(username) = ? LIMIT 1`)
    .get(clean) as { is_private: number } | undefined;
  if (accRow !== undefined) {
    return Boolean(accRow.is_private);
  }
  const connRow = db
    .prepare(`SELECT MAX(is_private) AS is_private FROM connections WHERE LOWER(username) = ?`)
    .get(clean) as { is_private: number | null } | undefined;
  return Boolean(connRow?.is_private);
}

export function canViewCreatorContent(creatorUsername: string, viewerUsername?: string | null): boolean {
  if (!isAuthorPrivate(creatorUsername)) {
    return true;
  }
  if (!viewerUsername) return false;
  return getNetworkUsernames(viewerUsername).has(creatorUsername.trim().replace(/^@+/, '').toLowerCase());
}

function isValidShareRecipientUsername(username: string): boolean {
  const clean = username.trim().replace(/^@+/, '').toLowerCase();
  if (!clean || clean === 'guest' || !/^[a-z0-9._]{2,32}$/i.test(clean)) {
    return false;
  }
  const inAccounts = db
    .prepare(`SELECT 1 FROM accounts WHERE LOWER(username) = ? LIMIT 1`)
    .get(clean);
  if (inAccounts) return true;
  const inConnections = db
    .prepare(`SELECT 1 FROM connections WHERE LOWER(username) = ? OR LOWER(account_username) = ? LIMIT 1`)
    .get(clean, clean);
  if (inConnections) return true;
  const inSuggestions = db
    .prepare(`SELECT 1 FROM suggestions WHERE LOWER(username) = ? LIMIT 1`)
    .get(clean);
  if (inSuggestions) return true;
  const inChats = db
    .prepare(`SELECT 1 FROM chats WHERE LOWER(username) = ? LIMIT 1`)
    .get(clean);
  if (inChats) return true;
  const inNotifications = db
    .prepare(`SELECT 1 FROM notifications WHERE LOWER(username) = ? LIMIT 1`)
    .get(clean);
  return Boolean(inNotifications);
}

export function listPublicDirectory(): ShareRecipientUser[] {
  const privateSet = getPrivateCreatorSet();
  const byLower = new Map<string, ShareRecipientUser>();

  const register = (raw: {
    id: string;
    username: string;
    fullName?: string;
    avatar?: string;
    isPrivate?: boolean;
  }) => {
    const uname = String(raw.username || '').trim();
    const lower = uname.toLowerCase();
    if (!lower || lower === 'guest' || lower === 'gemini_assistant') return;
    const existing = byLower.get(lower);
    if (existing) {
      if (!existing.avatar && raw.avatar) existing.avatar = raw.avatar;
      if (existing.fullName === existing.username && raw.fullName) existing.fullName = raw.fullName;
      return;
    }
    byLower.set(lower, {
      id: raw.id,
      username: uname,
      fullName: raw.fullName || uname,
      avatar: raw.avatar || '',
      isPrivate: raw.isPrivate !== undefined ? Boolean(raw.isPrivate) : privateSet.has(lower)
    });
  };

  const accRows = db
    .prepare(`SELECT id, username, full_name, avatar, is_private FROM accounts ORDER BY rowid DESC`)
    .all() as Array<Record<string, any>>;
  for (const r of accRows) {
    register({
      id: String(r.id),
      username: String(r.username),
      fullName: String(r.full_name || r.username),
      avatar: String(r.avatar || ''),
      isPrivate: Boolean(r.is_private)
    });
  }

  const connRows = db
    .prepare(`SELECT id, username, full_name, avatar, is_private FROM connections ORDER BY sort_order ASC`)
    .all() as Array<Record<string, any>>;
  for (const r of connRows) {
    register({
      id: String(r.id),
      username: String(r.username),
      fullName: String(r.full_name || r.username),
      avatar: String(r.avatar || ''),
      isPrivate: privateSet.has(String(r.username || '').toLowerCase())
    });
  }

  const suggRows = db
    .prepare(`SELECT id, username, avatar FROM suggestions ORDER BY sort_order ASC`)
    .all() as Array<Record<string, any>>;
  for (const r of suggRows) {
    register({
      id: String(r.id),
      username: String(r.username),
      fullName: String(r.username),
      avatar: String(r.avatar || '')
    });
  }

  const chatRows = db
    .prepare(`SELECT id, username, user_avatar FROM chats ORDER BY sort_order ASC`)
    .all() as Array<Record<string, any>>;
  for (const r of chatRows) {
    register({
      id: String(r.id),
      username: String(r.username),
      fullName: String(r.username),
      avatar: String(r.user_avatar || '')
    });
  }

  const notifRows = db
    .prepare(`SELECT id, username, user_avatar FROM notifications ORDER BY sort_order ASC`)
    .all() as Array<Record<string, any>>;
  for (const r of notifRows) {
    register({
      id: String(r.id),
      username: String(r.username),
      fullName: String(r.username),
      avatar: String(r.user_avatar || '')
    });
  }

  return Array.from(byLower.values());
}

export function listPosts(
  accountUsername?: string | null,
  options?: { scopeToNetwork?: boolean }
): Post[] {
  const scopeToNetwork = options?.scopeToNetwork !== false;
  const privateCreators = getPrivateCreatorSet();
  const network = scopeToNetwork && accountUsername ? getNetworkUsernames(accountUsername) : null;

  const allPostRows = db
    .prepare(`SELECT * FROM posts ORDER BY sort_order ASC, rowid DESC`)
    .all() as Array<Record<string, any>>;
  const postRows = scopeToNetwork
    ? allPostRows.filter((p) => {
        const creator = String(p.username || '').trim().toLowerCase();
        if (privateCreators.has(creator)) {
          return Boolean(network && network.has(creator));
        }
        return true;
      })
    : allPostRows;
  const commentRows = db
    .prepare(`SELECT * FROM comments ORDER BY sort_order ASC, rowid ASC`)
    .all() as Array<Record<string, any>>;

  const postStates = new Map<string, { liked: boolean; saved: boolean }>();
  const commentLikes = new Set<string>();
  if (accountUsername) {
    const stateRows = db
      .prepare(`SELECT post_id, liked, saved FROM user_post_states WHERE account_username = ?`)
      .all(accountUsername) as Array<{ post_id: string; liked: number; saved: number }>;
    for (const r of stateRows) {
      postStates.set(String(r.post_id), { liked: Boolean(r.liked), saved: Boolean(r.saved) });
    }
    const cLikeRows = db
      .prepare(`SELECT comment_id FROM user_comment_likes WHERE account_username = ? AND liked = 1`)
      .all(accountUsername) as Array<{ comment_id: string }>;
    for (const r of cLikeRows) {
      commentLikes.add(String(r.comment_id));
    }
  }

  const commentsByPost = new Map<string, Comment[]>();
  for (const c of commentRows) {
    const postId = String(c.post_id);
    const commentId = String(c.id);
    const list = commentsByPost.get(postId) || [];
    list.push({
      id: commentId,
      username: String(c.username),
      userAvatar: String(c.user_avatar || ''),
      text: String(c.text),
      timestamp: String(c.timestamp),
      liked: accountUsername ? commentLikes.has(commentId) : false,
      likeCount: Number(c.like_count || 0)
    });
    commentsByPost.set(postId, list);
  }

  return postRows.map((p) => {
    const postId = String(p.id);
    const state = postStates.get(postId);
    const imageUrl = String(p.image_url);
    return {
      id: postId,
      username: String(p.username),
      userAvatar: String(p.user_avatar || ''),
      userLocation: p.user_location ? String(p.user_location) : undefined,
      imageUrl,
      mediaType: inferPostMediaType(imageUrl, p.media_type ? String(p.media_type) : undefined),
      filter: p.filter ? String(p.filter) : undefined,
      customFilterSettings: p.custom_filter_settings ? JSON.parse(String(p.custom_filter_settings)) : undefined,
      caption: String(p.caption || ''),
      likes: Number(p.likes || 0),
      likedByCurrentUser: accountUsername ? Boolean(state?.liked) : false,
      savedByCurrentUser: accountUsername ? Boolean(state?.saved) : false,
      tags: p.tags ? JSON.parse(String(p.tags)) : undefined,
      timestamp: String(p.timestamp),
      comments: commentsByPost.get(postId) || [],
      authorIsPrivate: privateCreators.has(String(p.username || '').trim().toLowerCase())
    };
  });
}

function formatStoryViewTime(isoString?: string | null): string {
  if (!isoString) return 'Viewed';
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) return 'Viewed';
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function queryStoryViewersInternal(storyId: string, storyOwnerUsername: string): StoryViewerUser[] {
  const rows = db
    .prepare(
      `SELECT
        v.account_username AS username,
        v.viewed_at AS viewed_at,
        COALESCE(
          NULLIF((SELECT a.avatar FROM accounts a WHERE LOWER(a.username) = LOWER(v.account_username) LIMIT 1), ''),
          NULLIF((SELECT c.avatar FROM connections c WHERE LOWER(c.username) = LOWER(v.account_username) LIMIT 1), ''),
          NULLIF((SELECT st.user_avatar FROM stories st WHERE LOWER(st.username) = LOWER(v.account_username) LIMIT 1), ''),
          NULLIF((SELECT p.user_avatar FROM posts p WHERE LOWER(p.username) = LOWER(v.account_username) LIMIT 1), ''),
          ''
        ) AS user_avatar,
        EXISTS (
          SELECT 1 FROM connections cf
          WHERE LOWER(cf.account_username) = LOWER(?)
            AND LOWER(cf.username) = LOWER(v.account_username)
            AND cf.is_following = 1
        ) AS is_following
      FROM user_story_views v
      WHERE v.story_id = ?
        AND v.viewed = 1
        AND LOWER(v.account_username) != LOWER(?)
        AND LOWER(v.account_username) != 'guest'
      ORDER BY COALESCE(v.viewed_at, '') DESC, v.rowid DESC`
    )
    .all(storyOwnerUsername, storyId, storyOwnerUsername) as Array<Record<string, any>>;

  return rows.map((row) => ({
    username: String(row.username),
    userAvatar: String(row.user_avatar || ''),
    viewedAt: formatStoryViewTime(row.viewed_at ? String(row.viewed_at) : null),
    isFollowing: Boolean(row.is_following)
  }));
}

function safeParseJson<T>(raw: unknown): T | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function hydrateStoryRow(
  s: Record<string, any>,
  accountUsername: string | null | undefined,
  viewedSet: Set<string>
): Story {
  const storyId = String(s.id);
  const ownerUsername = String(s.username);
  const isOwner = Boolean(accountUsername && ownerUsername.toLowerCase() === accountUsername.toLowerCase());
  const viewers = isOwner ? queryStoryViewersInternal(storyId, ownerUsername) : null;

  const mediaUrl = String(s.media_url);
  const rawMediaType = s.media_type ? String(s.media_type) : '';
  const mediaType: Story['mediaType'] =
    rawMediaType === 'gradient' || mediaUrl.startsWith('gradient:')
      ? 'gradient'
      : inferPostMediaType(mediaUrl, rawMediaType);

  const music = safeParseJson<StoryMusicTrack>(s.music_json);
  const mentions = safeParseJson<string[]>(s.mentions_json);
  const link = safeParseJson<StoryLinkSticker>(s.link_json);
  const textOverlay = safeParseJson<StoryTextOverlay>(s.text_overlay_json);
  const basePoll = safeParseJson<StoryPollSticker>(s.poll_json);
  const baseQuestion = safeParseJson<StoryQuestionSticker>(s.question_json);
  const baseSlider = safeParseJson<StoryEmojiSliderSticker>(s.emoji_slider_json);

  let poll = basePoll;
  let questionBox = baseQuestion;
  let emojiSlider = baseSlider;

  if (poll || questionBox || emojiSlider) {
    const interactions = db
      .prepare(`SELECT * FROM story_interactions WHERE story_id = ? ORDER BY rowid DESC`)
      .all(storyId) as Array<Record<string, any>>;

    if (poll) {
      let votesA = Number(poll.votes?.[0] || 0);
      let votesB = Number(poll.votes?.[1] || 0);
      let userVote: 0 | 1 | null = null;
      for (const item of interactions) {
        if (item.interaction_type === 'poll') {
          const parsed = safeParseJson<{ optionIndex?: number }>(item.payload);
          if (parsed?.optionIndex === 0) votesA += 1;
          if (parsed?.optionIndex === 1) votesB += 1;
          if (
            accountUsername &&
            String(item.account_username).toLowerCase() === accountUsername.toLowerCase() &&
            userVote === null &&
            (parsed?.optionIndex === 0 || parsed?.optionIndex === 1)
          ) {
            userVote = parsed.optionIndex;
          }
        }
      }
      poll = { ...poll, votes: [votesA, votesB], userVote };
    }

    if (emojiSlider) {
      const baseCount = Number(emojiSlider.voteCount || 0);
      const baseAvg = Number(emojiSlider.avgValue || 0);
      let sum = baseAvg * baseCount;
      let count = baseCount;
      let userValue: number | null = null;
      for (const item of interactions) {
        if (item.interaction_type === 'slider') {
          const parsed = safeParseJson<{ value?: number }>(item.payload);
          if (typeof parsed?.value === 'number' && Number.isFinite(parsed.value)) {
            const clamped = Math.max(0, Math.min(100, Math.round(parsed.value)));
            sum += clamped;
            count += 1;
            if (
              accountUsername &&
              String(item.account_username).toLowerCase() === accountUsername.toLowerCase() &&
              userValue === null
            ) {
              userValue = clamped;
            }
          }
        }
      }
      emojiSlider = {
        ...emojiSlider,
        avgValue: count > 0 ? Math.round(sum / count) : 50,
        voteCount: count,
        userValue
      };
    }

    if (questionBox) {
      const responses: StoryQuestionResponse[] = [];
      for (const item of interactions) {
        if (item.interaction_type === 'question') {
          const responder = String(item.account_username);
          const canSeeResponse =
            isOwner ||
            (accountUsername && responder.toLowerCase() === accountUsername.toLowerCase());
          if (!canSeeResponse) continue;
          const parsed = safeParseJson<{ text?: string }>(item.payload);
          if (parsed?.text) {
            responses.push({
              id: String(item.id),
              username: responder,
              userAvatar: resolveActorAvatar(responder),
              text: String(parsed.text),
              timestamp: formatStoryViewTime(String(item.created_at))
            });
          }
        }
      }
      questionBox = { ...questionBox, responses };
    }
  }

  return {
    id: storyId,
    username: ownerUsername,
    fullName: s.full_name ? String(s.full_name) : undefined,
    userAvatar: String(s.user_avatar || ''),
    mediaUrl,
    mediaType,
    filter: s.filter ? String(s.filter) : undefined,
    caption: s.caption ? String(s.caption) : undefined,
    music,
    mentions,
    location: s.location ? String(s.location) : undefined,
    hashtag: s.hashtag ? String(s.hashtag) : undefined,
    link,
    textOverlay,
    poll,
    questionBox,
    emojiSlider,
    audience: s.audience === 'close_friends' ? 'close_friends' : 'everyone',
    viewed: accountUsername ? viewedSet.has(storyId) : false,
    timestamp: String(s.timestamp),
    viewersCount: viewers ? viewers.length : undefined,
    viewerPreviews: viewers
      ? viewers.slice(0, 3).map((v) => ({ username: v.username, userAvatar: v.userAvatar }))
      : undefined
  };
}

export function listStories(accountUsername?: string | null): Story[] {
  const rows = db
    .prepare(`SELECT * FROM stories ORDER BY sort_order ASC, rowid DESC`)
    .all() as Array<Record<string, any>>;
  const viewedSet = new Set<string>();
  if (accountUsername) {
    const vRows = db
      .prepare(`SELECT story_id FROM user_story_views WHERE LOWER(account_username) = LOWER(?) AND viewed = 1`)
      .all(accountUsername) as Array<{ story_id: string }>;
    for (const v of vRows) viewedSet.add(String(v.story_id));
  }
  const filteredRows = rows.filter((s) => {
    const owner = String(s.username || '');
    if (s.audience === 'close_friends') {
      if (!accountUsername) return false;
      return getNetworkUsernames(accountUsername).has(owner.toLowerCase());
    }
    return canViewCreatorContent(owner, accountUsername);
  });
  return filteredRows.map((s) => hydrateStoryRow(s, accountUsername, viewedSet));
}

export function listReels(
  accountUsername?: string | null,
  options?: { scopeToNetwork?: boolean }
): Reel[] {
  const scopeToNetwork = options?.scopeToNetwork !== false;
  const privateCreators = getPrivateCreatorSet();
  const network = scopeToNetwork && accountUsername ? getNetworkUsernames(accountUsername) : null;

  const allRows = db
    .prepare(`SELECT * FROM reels ORDER BY sort_order ASC, rowid ASC`)
    .all() as Array<Record<string, any>>;
  const rows = scopeToNetwork
    ? allRows.filter((r) => {
        const creator = String(r.username || '').trim().toLowerCase();
        if (privateCreators.has(creator)) {
          return Boolean(network && network.has(creator));
        }
        return true;
      })
    : allRows;
  const likedSet = new Set<string>();
  if (accountUsername) {
    const lRows = db
      .prepare(`SELECT reel_id FROM user_reel_likes WHERE account_username = ? AND liked = 1`)
      .all(accountUsername) as Array<{ reel_id: string }>;
    for (const r of lRows) likedSet.add(String(r.reel_id));
  }
  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    userAvatar: String(r.user_avatar || ''),
    mediaUrl: String(r.media_url),
    caption: String(r.caption || ''),
    likes: Number(r.likes || 0),
    likedByCurrentUser: accountUsername ? likedSet.has(String(r.id)) : false,
    commentsCount: Number(r.comments_count || 0),
    musicTrack: String(r.music_track || ''),
    authorIsPrivate: privateCreators.has(String(r.username || '').trim().toLowerCase())
  }));
}

export function listChats(): Chat[] {
  const chatRows = db
    .prepare(`SELECT * FROM chats ORDER BY sort_order ASC, rowid ASC`)
    .all() as Array<Record<string, any>>;
  const msgRows = db
    .prepare(`SELECT * FROM messages ORDER BY sort_order ASC, rowid ASC`)
    .all() as Array<Record<string, any>>;

  const msgsByChat = new Map<string, Message[]>();
  for (const m of msgRows) {
    const chatId = String(m.chat_id);
    const list = msgsByChat.get(chatId) || [];
    const msgType =
      m.type === 'snap'
        ? 'snap'
        : m.type === 'reel'
          ? 'reel'
          : m.type === 'post'
            ? 'post'
            : m.type === 'call'
              ? 'call'
              : 'text';
    let parsedCallData: CallAttachment | undefined;
    if (msgType === 'call' && m.call_data_json) {
      try {
        parsedCallData = JSON.parse(String(m.call_data_json)) as CallAttachment;
      } catch {
        parsedCallData = undefined;
      }
    }
    list.push({
      id: String(m.id),
      text: String(m.text),
      sender: m.sender === 'me' ? 'me' : 'them',
      timestamp: String(m.timestamp),
      type: msgType,
      snapImageUrl: m.snap_image_url ? String(m.snap_image_url) : undefined,
      snapCaption: m.snap_caption ? String(m.snap_caption) : undefined,
      snapDuration: m.snap_duration !== null && m.snap_duration !== undefined ? Number(m.snap_duration) : undefined,
      snapStatus: m.snap_status ? (String(m.snap_status) as 'unopened' | 'opened' | 'replayed') : undefined,
      sharedReel:
        msgType === 'reel' && m.reel_id && m.reel_media_url
          ? {
              id: String(m.reel_id),
              username: String(m.reel_username || ''),
              userAvatar: String(m.reel_avatar || ''),
              mediaUrl: String(m.reel_media_url),
              caption: String(m.reel_caption || ''),
              musicTrack: m.reel_music_track ? String(m.reel_music_track) : undefined
            }
          : undefined,
      sharedPost:
        msgType === 'post' && m.post_id && m.post_image_url
          ? {
              id: String(m.post_id),
              username: String(m.post_username || ''),
              userAvatar: String(m.post_avatar || ''),
              imageUrl: String(m.post_image_url),
              mediaType: inferPostMediaType(
                String(m.post_image_url),
                m.post_media_type ? String(m.post_media_type) : undefined
              ),
              caption: String(m.post_caption || ''),
              userLocation: m.post_location ? String(m.post_location) : undefined
            }
          : undefined,
      callData: parsedCallData,
      saved: Boolean(m.saved),
      seen: Boolean(m.seen)
    });
    msgsByChat.set(chatId, list);
  }

  return chatRows.map((c) => ({
    id: String(c.id),
    username: String(c.username),
    userAvatar: String(c.user_avatar || ''),
    online: Boolean(c.online),
    typing: false,
    messages: msgsByChat.get(String(c.id)) || []
  }));
}

export function openOrCreateDirectChat(targetUsername: string, avatarFallback?: string): Chat | null {
  const cleanTarget = targetUsername.trim().replace(/^@+/, '');
  if (!cleanTarget || cleanTarget.toLowerCase() === 'guest') return null;

  const existing = listChats().find(
    (c) => c.username.toLowerCase() === cleanTarget.toLowerCase()
  );
  if (existing) return existing;

  const accRow = db
    .prepare(`SELECT username, avatar FROM accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(cleanTarget) as { username: string; avatar: string } | undefined;
  const connRow = db
    .prepare(`SELECT username, avatar FROM connections WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(cleanTarget) as { username: string; avatar: string } | undefined;
  const storyRow = db
    .prepare(`SELECT username, user_avatar FROM stories WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(cleanTarget) as { username: string; user_avatar: string } | undefined;
  const postRow = db
    .prepare(`SELECT username, user_avatar FROM posts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(cleanTarget) as { username: string; user_avatar: string } | undefined;

  const resolvedUsername =
    accRow?.username || connRow?.username || storyRow?.username || postRow?.username || cleanTarget;
  const safeFallback = avatarFallback && isSafeMediaUrl(avatarFallback) ? avatarFallback : '';
  const resolvedAvatar =
    accRow?.avatar || connRow?.avatar || storyRow?.user_avatar || postRow?.user_avatar || safeFallback;

  const maxChatOrder = db
    .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM chats`)
    .get() as { max_order: number };
  const newChatId = `ch_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  db.prepare(
    `INSERT INTO chats (id, username, user_avatar, online, typing, sort_order)
     VALUES (?, ?, ?, 1, 0, ?)`
  ).run(newChatId, resolvedUsername, resolvedAvatar, maxChatOrder.max_order + 1);

  return {
    id: newChatId,
    username: resolvedUsername,
    userAvatar: resolvedAvatar,
    online: true,
    typing: false,
    messages: []
  };
}

function truncateSnippet(text: string, maxLen = 72): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function resolveCanonicalUsername(candidate: string): string | null {
  const clean = candidate.trim().replace(/^@+/, '').toLowerCase();
  if (!clean || clean === 'guest' || !/^[a-z0-9._]{2,32}$/i.test(clean)) {
    return null;
  }
  const acc = db.prepare(`SELECT username FROM accounts WHERE LOWER(username) = ? LIMIT 1`).get(clean) as
    | { username: string }
    | undefined;
  if (acc?.username) return String(acc.username);
  const conn = db.prepare(`SELECT username FROM connections WHERE LOWER(username) = ? LIMIT 1`).get(clean) as
    | { username: string }
    | undefined;
  if (conn?.username) return String(conn.username);
  const sugg = db.prepare(`SELECT username FROM suggestions WHERE LOWER(username) = ? LIMIT 1`).get(clean) as
    | { username: string }
    | undefined;
  if (sugg?.username) return String(sugg.username);
  const chat = db.prepare(`SELECT username FROM chats WHERE LOWER(username) = ? LIMIT 1`).get(clean) as
    | { username: string }
    | undefined;
  if (chat?.username) return String(chat.username);
  const postAuthor = db.prepare(`SELECT username FROM posts WHERE LOWER(username) = ? LIMIT 1`).get(clean) as
    | { username: string }
    | undefined;
  if (postAuthor?.username) return String(postAuthor.username);
  return null;
}

function extractMentionedUsernames(text: string): string[] {
  if (!text || !text.includes('@')) return [];
  const matches = text.matchAll(/(?:^|[^a-zA-Z0-9._])@([a-zA-Z0-9._]{2,32})/g);
  const seen = new Set<string>();
  const resolved: string[] = [];
  for (const m of matches) {
    const raw = (m[1] || '').replace(/\.+$/, '');
    if (!raw) continue;
    const lower = raw.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    const canonical = resolveCanonicalUsername(raw);
    if (canonical) {
      resolved.push(canonical);
    }
  }
  return resolved;
}

function resolveActorAvatar(username: string, fallback?: string): string {
  const clean = username.trim().replace(/^@+/, '').toLowerCase();
  if (clean) {
    const acc = db.prepare(`SELECT avatar FROM accounts WHERE LOWER(username) = ? LIMIT 1`).get(clean) as
      | { avatar: string }
      | undefined;
    if (acc?.avatar) return String(acc.avatar);
    const conn = db.prepare(`SELECT avatar FROM connections WHERE LOWER(username) = ? AND avatar != '' LIMIT 1`).get(clean) as
      | { avatar: string }
      | undefined;
    if (conn?.avatar) return String(conn.avatar);
    const sugg = db.prepare(`SELECT avatar FROM suggestions WHERE LOWER(username) = ? AND avatar != '' LIMIT 1`).get(clean) as
      | { avatar: string }
      | undefined;
    if (sugg?.avatar) return String(sugg.avatar);
    const chat = db.prepare(`SELECT user_avatar FROM chats WHERE LOWER(username) = ? AND user_avatar != '' LIMIT 1`).get(clean) as
      | { user_avatar: string }
      | undefined;
    if (chat?.user_avatar) return String(chat.user_avatar);
  }
  return fallback && isSafeMediaUrl(fallback) ? fallback : '';
}

function formatNotificationRelativeTime(createdAtIso?: string | null, fallback?: string | null): string {
  if (!createdAtIso) return String(fallback || 'Just now');
  const parsed = Date.parse(createdAtIso);
  if (!Number.isFinite(parsed)) return String(fallback || 'Just now');
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  const diffWeek = Math.floor(diffDay / 7);
  return `${diffWeek}w`;
}

function createNotificationRecord(params: {
  recipientUsername: string;
  actorUsername: string;
  actorAvatar?: string;
  type: NotificationType;
  text: string;
  postImage?: string | null;
  postId?: string | null;
  reelId?: string | null;
  commentId?: string | null;
  mentionSource?: 'post' | 'comment' | 'reel' | 'story' | null;
}) {
  const recipient = params.recipientUsername.trim().replace(/^@+/, '');
  const actor = params.actorUsername.trim().replace(/^@+/, '');
  if (!recipient || !actor) return;
  if (recipient.toLowerCase() === 'guest' || actor.toLowerCase() === 'guest') return;
  if (recipient.toLowerCase() === actor.toLowerCase()) return;

  const safePostImage = params.postImage && isSafeMediaUrl(params.postImage) ? params.postImage : null;
  const avatar = resolveActorAvatar(actor, params.actorAvatar);

  // Deduplicate active like/follow notifications for the same actor/target
  if (params.type === 'like' || params.type === 'follow') {
    if (params.postId && params.commentId) {
      db.prepare(
        `DELETE FROM notifications
         WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
           AND type = ? AND post_id = ? AND comment_id = ?`
      ).run(recipient, actor, params.type, params.postId, params.commentId);
    } else if (params.postId) {
      db.prepare(
        `DELETE FROM notifications
         WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
           AND type = ? AND post_id = ? AND (comment_id IS NULL OR comment_id = '')`
      ).run(recipient, actor, params.type, params.postId);
    } else if (params.reelId) {
      db.prepare(
        `DELETE FROM notifications
         WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
           AND type = ? AND reel_id = ?`
      ).run(recipient, actor, params.type, params.reelId);
    } else if (params.type === 'follow') {
      db.prepare(
        `DELETE FROM notifications
         WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
           AND type = 'follow'`
      ).run(recipient, actor);
    }
  }

  const minRow = db.prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM notifications`).get() as {
    min_order: number;
  };
  const id = `n_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO notifications (
      id, type, username, user_avatar, time, text, post_image, is_following_back,
      recipient_username, post_id, reel_id, comment_id, mention_source, is_read, created_at, sort_order
    ) VALUES (?, ?, ?, ?, 'Just now', ?, ?, 0, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    params.type,
    actor,
    avatar,
    params.text,
    safePostImage,
    recipient,
    params.postId || null,
    params.reelId || null,
    params.commentId || null,
    params.mentionSource || null,
    createdAt,
    minRow.min_order - 1
  );
}

function removeNotificationRecord(params: {
  recipientUsername: string;
  actorUsername: string;
  type: 'like' | 'follow';
  postId?: string | null;
  reelId?: string | null;
  commentId?: string | null;
}) {
  const recipient = params.recipientUsername.trim().replace(/^@+/, '');
  const actor = params.actorUsername.trim().replace(/^@+/, '');
  if (!recipient || !actor) return;
  if (params.postId && params.commentId) {
    db.prepare(
      `DELETE FROM notifications
       WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
         AND type = ? AND post_id = ? AND comment_id = ?`
    ).run(recipient, actor, params.type, params.postId, params.commentId);
  } else if (params.postId) {
    db.prepare(
      `DELETE FROM notifications
       WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
         AND type = ? AND post_id = ? AND (comment_id IS NULL OR comment_id = '')`
    ).run(recipient, actor, params.type, params.postId);
  } else if (params.reelId) {
    db.prepare(
      `DELETE FROM notifications
       WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
         AND type = ? AND reel_id = ?`
    ).run(recipient, actor, params.type, params.reelId);
  } else if (params.type === 'follow') {
    db.prepare(
      `DELETE FROM notifications
       WHERE LOWER(recipient_username) = LOWER(?) AND LOWER(username) = LOWER(?)
         AND type = 'follow'`
    ).run(recipient, actor);
  }
}

export function listNotifications(accountUsername?: string | null): Notification[] {
  if (!accountUsername || accountUsername.toLowerCase() === 'guest') {
    return [];
  }
  const cleanUser = accountUsername.trim();
  const isDefaultOwner = cleanUser.toLowerCase() === 'm.s.patil_96k';
  const rows = (
    isDefaultOwner
      ? db
          .prepare(
            `SELECT * FROM notifications
             WHERE LOWER(recipient_username) = 'm.s.patil_96k'
                OR recipient_username IS NULL
                OR recipient_username = ''
             ORDER BY COALESCE(created_at, '') DESC, sort_order ASC, rowid DESC`
          )
          .all()
      : db
          .prepare(
            `SELECT * FROM notifications
             WHERE LOWER(recipient_username) = LOWER(?)
             ORDER BY COALESCE(created_at, '') DESC, sort_order ASC, rowid DESC`
          )
          .all(cleanUser)
  ) as Array<Record<string, any>>;

  const followedIds = new Set<string>();
  const fRows = db
    .prepare(
      `SELECT target_id FROM user_follow_targets
       WHERE LOWER(account_username) = LOWER(?) AND target_type = 'notification' AND followed = 1`
    )
    .all(cleanUser) as Array<{ target_id: string }>;
  for (const f of fRows) followedIds.add(String(f.target_id));

  const followingUserSet = new Set<string>();
  const connRows = db
    .prepare(
      `SELECT LOWER(username) AS uname FROM connections
       WHERE LOWER(account_username) = LOWER(?) AND is_following = 1`
    )
    .all(cleanUser) as Array<{ uname: string }>;
  for (const c of connRows) {
    if (c.uname) followingUserSet.add(String(c.uname));
  }

  return rows.map((n) => {
    const rawType = String(n.type || 'like');
    const type: NotificationType =
      rawType === 'comment' || rawType === 'follow' || rawType === 'mention' ? rawType : 'like';
    const actorLower = String(n.username || '').toLowerCase();
    const createdAt = n.created_at ? String(n.created_at) : undefined;
    const mentionSourceRaw = n.mention_source ? String(n.mention_source) : undefined;
    const mentionSource =
      mentionSourceRaw === 'post' ||
      mentionSourceRaw === 'comment' ||
      mentionSourceRaw === 'reel' ||
      mentionSourceRaw === 'story'
        ? mentionSourceRaw
        : undefined;

    return {
      id: String(n.id),
      type,
      username: String(n.username),
      userAvatar: resolveActorAvatar(String(n.username), String(n.user_avatar || '')),
      time: formatNotificationRelativeTime(createdAt, String(n.time || 'Just now')),
      text: String(n.text),
      postImage: n.post_image ? String(n.post_image) : undefined,
      isFollowingBack: followedIds.has(String(n.id)) || followingUserSet.has(actorLower),
      recipientUsername: n.recipient_username ? String(n.recipient_username) : cleanUser,
      postId: n.post_id ? String(n.post_id) : undefined,
      reelId: n.reel_id ? String(n.reel_id) : undefined,
      commentId: n.comment_id ? String(n.comment_id) : undefined,
      mentionSource,
      read: Boolean(n.is_read),
      createdAt
    };
  });
}

export function markNotificationsRead(accountUsername: string, notificationId?: string): Notification[] {
  const cleanUser = accountUsername.trim();
  if (!cleanUser || cleanUser.toLowerCase() === 'guest') {
    return [];
  }
  const isDefaultOwner = cleanUser.toLowerCase() === 'm.s.patil_96k';
  if (notificationId && notificationId.trim()) {
    if (isDefaultOwner) {
      db.prepare(
        `UPDATE notifications SET is_read = 1
         WHERE id = ? AND (LOWER(recipient_username) = 'm.s.patil_96k' OR recipient_username IS NULL OR recipient_username = '')`
      ).run(notificationId.trim());
    } else {
      db.prepare(
        `UPDATE notifications SET is_read = 1
         WHERE id = ? AND LOWER(recipient_username) = LOWER(?)`
      ).run(notificationId.trim(), cleanUser);
    }
  } else if (isDefaultOwner) {
    db.prepare(
      `UPDATE notifications SET is_read = 1
       WHERE LOWER(recipient_username) = 'm.s.patil_96k' OR recipient_username IS NULL OR recipient_username = ''`
    ).run();
  } else {
    db.prepare(
      `UPDATE notifications SET is_read = 1
       WHERE LOWER(recipient_username) = LOWER(?)`
    ).run(cleanUser);
  }
  return listNotifications(cleanUser);
}

export function listSuggestions(accountUsername?: string | null): SuggestionItem[] {
  const rows = db
    .prepare(`SELECT * FROM suggestions ORDER BY sort_order ASC, rowid ASC`)
    .all() as Array<Record<string, any>>;
  const followedIds = new Set<string>();
  const myFollowerSet = new Set<string>();

  if (accountUsername) {
    const selfLower = accountUsername.toLowerCase();
    const fRows = db
      .prepare(`SELECT target_id FROM user_follow_targets WHERE LOWER(account_username) = LOWER(?) AND target_type = 'suggestion' AND followed = 1`)
      .all(accountUsername) as Array<{ target_id: string }>;
    for (const f of fRows) followedIds.add(String(f.target_id));

    const connFollowerRows = db
      .prepare(
        `SELECT LOWER(username) AS follower_name
         FROM connections
         WHERE LOWER(account_username) = LOWER(?) AND is_follower = 1
         UNION
         SELECT LOWER(account_username) AS follower_name
         FROM connections
         WHERE LOWER(username) = LOWER(?) AND is_following = 1`
      )
      .all(accountUsername, accountUsername) as Array<{ follower_name: string }>;

    for (const row of connFollowerRows) {
      const name = String(row.follower_name || '').trim();
      if (name && name !== selfLower && name !== 'guest') {
        myFollowerSet.add(name);
      }
    }
  }

  return rows.map((s) => {
    const suggestionId = String(s.id);
    const suggestionUsername = String(s.username);
    const suggestionLower = suggestionUsername.toLowerCase();
    const relation = String(s.relation || '');

    let mutualFollowersCount: number | undefined;

    if (accountUsername && myFollowerSet.size > 0) {
      const selfLower = accountUsername.toLowerCase();
      const mutualSet = new Set<string>();

      const graphFollowers = db
        .prepare(
          `SELECT LOWER(account_username) AS follower_name
           FROM user_follow_targets
           WHERE target_type = 'suggestion' AND target_id = ? AND followed = 1
           UNION
           SELECT LOWER(account_username) AS follower_name
           FROM connections
           WHERE LOWER(username) = LOWER(?) AND is_following = 1
           UNION
           SELECT LOWER(username) AS follower_name
           FROM connections
           WHERE LOWER(account_username) = LOWER(?) AND is_follower = 1`
        )
        .all(suggestionId, suggestionUsername, suggestionUsername) as Array<{ follower_name: string }>;

      for (const row of graphFollowers) {
        const candidate = String(row.follower_name || '').trim();
        if (
          candidate &&
          candidate !== selfLower &&
          candidate !== suggestionLower &&
          candidate !== 'guest' &&
          myFollowerSet.has(candidate)
        ) {
          mutualSet.add(candidate);
        }
      }

      const followedByMatch = relation.match(/^followed\s+by\s+@?([a-z0-9._]+)/i);
      if (followedByMatch?.[1]) {
        const namedFollower = followedByMatch[1].toLowerCase();
        if (
          namedFollower !== selfLower &&
          namedFollower !== suggestionLower &&
          myFollowerSet.has(namedFollower)
        ) {
          mutualSet.add(namedFollower);
        }
      }

      if (mutualSet.size > 0) {
        mutualFollowersCount = mutualSet.size;
      }
    }

    return {
      id: suggestionId,
      username: suggestionUsername,
      avatar: String(s.avatar || ''),
      relation,
      followed: accountUsername ? followedIds.has(suggestionId) : false,
      mutualFollowersCount
    };
  });
}

export function listHighlights(accountUsername?: string | null): StoryHighlight[] {
  if (!accountUsername) return [];
  const rows = db
    .prepare(`SELECT * FROM highlights WHERE account_username = ? ORDER BY sort_order ASC, rowid DESC`)
    .all(accountUsername) as Array<Record<string, any>>;
  return rows.map((h) => ({
    id: String(h.id),
    title: String(h.title),
    coverUrl: String(h.cover_url),
    storyIds: JSON.parse(String(h.story_ids || '[]')),
    mediaUrls: JSON.parse(String(h.media_urls || '[]')),
    createdAt: String(h.created_at)
  }));
}

export function listConnections(accountUsername?: string | null): FollowConnection[] {
  if (!accountUsername) return [];
  const rows = db
    .prepare(`SELECT * FROM connections WHERE account_username = ? ORDER BY sort_order ASC, rowid DESC`)
    .all(accountUsername) as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    fullName: String(r.full_name || r.username),
    avatar: String(r.avatar || ''),
    isFollower: Boolean(r.is_follower),
    isFollowing: Boolean(r.is_following),
    isPrivate: Boolean(r.is_private)
  }));
}

export function getBootstrapData(token?: string | null, _signedOut?: boolean) {
  const sessionAccount = getAccountByToken(token);

  const currentUser = sessionAccount ? sessionAccount.profile : null;
  const username = currentUser?.username;
  const currentAccountSummary: PublicAccountSummary[] = sessionAccount
    ? [
        {
          id: sessionAccount.id,
          username: sessionAccount.profile.username,
          avatar: sessionAccount.profile.avatar,
          createdAt: 'Active',
          isPrivate: sessionAccount.profile.isPrivate
        }
      ]
    : [];

  return {
    token: undefined,
    currentUser,
    accounts: currentAccountSummary,
    posts: listPosts(username),
    stories: listStories(username),
    reels: listReels(username),
    chats: listChats(),
    notifications: listNotifications(username),
    highlights: listHighlights(username),
    suggestions: listSuggestions(username),
    connections: listConnections(username),
    directoryUsers: listPublicDirectory()
  };
}

export function checkAccountAvailability(payload: {
  username?: string;
  email?: string;
  mobileNumber?: string;
}): { ok: boolean; error?: string } {
  const cleanUsername = (payload.username || '').trim().toLowerCase().replace(/^@+/, '');
  const cleanEmail = (payload.email || '').trim().toLowerCase();
  const cleanDigits = normalizeDigits(payload.mobileNumber || '');

  if (cleanUsername) {
    const existingUser = db
      .prepare(`SELECT id FROM accounts WHERE LOWER(username) = ?`)
      .get(cleanUsername);
    if (existingUser) {
      return { ok: false, error: `Username @${cleanUsername} is already taken.` };
    }
  }

  if (cleanEmail) {
    const existingEmail = db
      .prepare(`SELECT id FROM accounts WHERE LOWER(email) = ?`)
      .get(cleanEmail);
    if (existingEmail) {
      return { ok: false, error: 'An account with this email already exists. Try signing in.' };
    }
  }

  if (cleanDigits.length >= 7) {
    const allMobileRows = db
      .prepare(`SELECT mobile_number FROM accounts WHERE mobile_number IS NOT NULL`)
      .all() as Array<{ mobile_number: string }>;
    const conflict = allMobileRows.some((r) => normalizeDigits(r.mobile_number) === cleanDigits);
    if (conflict) {
      return { ok: false, error: 'An account with this mobile number already exists. Try signing in.' };
    }
  }

  return { ok: true };
}

export function createAccount(payload: {
  fullName?: string;
  username: string;
  email: string;
  mobileNumber: string;
  mobileVerified: boolean;
  password: string;
  avatar: string;
  isPrivate?: boolean;
}): { token: string; profile: UserProfile; account: PublicAccountSummary } {
  const cleanUsername = payload.username.trim().replace(/^@+/, '').toLowerCase();
  const cleanFullName = (payload.fullName || '').trim() || cleanUsername;
  const cleanEmail = payload.email.trim().toLowerCase();
  const existingUsername = db
    .prepare(`SELECT id FROM accounts WHERE LOWER(username) = LOWER(?)`)
    .get(cleanUsername);
  if (existingUsername) {
    throw new Error(`USERNAME_TAKEN:${cleanUsername}`);
  }
  const id = `acc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = 'Just now';
  const passwordHash = hashPassword(payload.password);

  db.prepare(
    `INSERT INTO accounts (
      id, username, email, mobile_number, mobile_verified, password_hash,
      full_name, avatar, bio, website, posts_count, followers_count, following_count, is_private, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', 0, 0, 0, ?, ?)`
  ).run(
    id,
    cleanUsername,
    cleanEmail,
    payload.mobileNumber,
    payload.mobileVerified ? 1 : 0,
    passwordHash,
    cleanFullName,
    payload.avatar || '',
    payload.isPrivate ? 1 : 0,
    createdAt
  );

  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)`).run(
    token,
    id,
    new Date().toISOString()
  );

  const row = db.prepare(`SELECT * FROM accounts WHERE id = ?`).get(id) as Record<string, any>;
  const profile = mapAccountRowToProfile(row);
  return {
    token,
    profile,
    account: {
      id,
      username: profile.username,
      avatar: profile.avatar,
      createdAt,
      isPrivate: profile.isPrivate
    }
  };
}

export function signInAccount(identifier: string, password: string): {
  ok: boolean;
  error?: string;
  token?: string;
  profile?: UserProfile;
  highlights?: StoryHighlight[];
  connections?: FollowConnection[];
} {
  const raw = identifier.trim();
  const normalized = raw.toLowerCase().replace(/^@+/, '');
  const digits = normalizeDigits(raw);

  const allAccounts = db.prepare(`SELECT * FROM accounts`).all() as Array<Record<string, any>>;
  const matched = allAccounts.find((row) => {
    if (String(row.username).toLowerCase() === normalized || String(row.email).toLowerCase() === normalized) {
      return true;
    }
    if (digits.length >= 7 && row.mobile_number) {
      const storedDigits = normalizeDigits(String(row.mobile_number));
      return storedDigits === digits || (digits.length >= 10 && storedDigits.endsWith(digits));
    }
    return false;
  });

  if (!matched) {
    return { ok: false, error: 'No account found with that username, email, or mobile number.' };
  }

  if (!verifyPassword(password, String(matched.password_hash))) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)`).run(
    token,
    String(matched.id),
    new Date().toISOString()
  );

  const profile = mapAccountRowToProfile(matched);
  return {
    ok: true,
    token,
    profile,
    highlights: listHighlights(profile.username),
    connections: listConnections(profile.username)
  };
}

export function signOutSession(token: string | undefined | null) {
  if (!token) return;
  db.prepare(`DELETE FROM sessions WHERE token = ?`).run(token);
}

function maskEmailAddress(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '';
  const [local, domain] = parts;
  if (!local || !domain) return '';
  const visibleStart = local.slice(0, Math.min(2, local.length));
  const visibleEnd = local.length > 3 ? local.slice(-1) : '';
  return `${visibleStart}${'*'.repeat(Math.max(3, local.length - visibleStart.length - visibleEnd.length))}${visibleEnd}@${domain}`;
}

function maskPhoneDigits(mobile: string): string {
  const digits = normalizeDigits(mobile);
  if (digits.length < 4) return '';
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export function requestPasswordReset(identifier: string): {
  ok: boolean;
  status?: number;
  error?: string;
  resetId?: string;
  username?: string;
  maskedTarget?: string;
  verificationCodePreview?: string;
} {
  const raw = typeof identifier === 'string' ? identifier.trim() : '';
  if (!raw) {
    return { ok: false, status: 400, error: 'Enter your username, email, or mobile number.' };
  }

  const normalized = raw.toLowerCase().replace(/^@+/, '');
  const digits = normalizeDigits(raw);

  const allAccounts = db.prepare(`SELECT * FROM accounts`).all() as Array<Record<string, any>>;
  const matched = allAccounts.find((row) => {
    if (String(row.username).toLowerCase() === normalized || String(row.email).toLowerCase() === normalized) {
      return true;
    }
    if (digits.length >= 7 && row.mobile_number) {
      const storedDigits = normalizeDigits(String(row.mobile_number));
      return storedDigits === digits || (digits.length >= 10 && storedDigits.endsWith(digits));
    }
    return false;
  });

  if (!matched) {
    return {
      ok: false,
      status: 404,
      error: 'No account found with that username, email, or mobile number.'
    };
  }

  const now = Date.now();
  const expiresAt = now + 10 * 60 * 1000;
  const resetId = crypto.randomBytes(24).toString('hex');
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = hashPassword(otp);

  db.prepare(`DELETE FROM password_resets WHERE account_id = ? OR expires_at < ?`).run(
    String(matched.id),
    now
  );
  db.prepare(
    `INSERT INTO password_resets (reset_id, account_id, otp_hash, expires_at, attempts, created_at)
     VALUES (?, ?, ?, ?, 0, ?)`
  ).run(resetId, String(matched.id), otpHash, expiresAt, new Date(now).toISOString());

  const maskedEmail = maskEmailAddress(String(matched.email || ''));
  const maskedPhone = maskPhoneDigits(String(matched.mobile_number || ''));
  const maskedTarget =
    maskedEmail && maskedPhone
      ? `${maskedEmail} / ${maskedPhone}`
      : maskedEmail || maskedPhone || `@${String(matched.username)}`;

  return {
    ok: true,
    resetId,
    username: String(matched.username),
    maskedTarget,
    verificationCodePreview: otp
  };
}

export function completePasswordReset(
  resetId: string,
  otp: string,
  newPassword: string
): {
  ok: boolean;
  status?: number;
  error?: string;
  token?: string;
  profile?: UserProfile;
  highlights?: StoryHighlight[];
  connections?: FollowConnection[];
} {
  const cleanResetId = typeof resetId === 'string' ? resetId.trim() : '';
  const cleanOtp = typeof otp === 'string' ? normalizeDigits(otp) : '';
  const cleanPassword = typeof newPassword === 'string' ? newPassword : '';

  if (!cleanResetId) {
    return { ok: false, status: 400, error: 'Reset session expired. Please request a new code.' };
  }
  if (cleanOtp.length !== 6) {
    return { ok: false, status: 400, error: 'Please enter the 6-digit verification code.' };
  }
  if (cleanPassword.length < 6) {
    return { ok: false, status: 400, error: 'New password must be at least 6 characters.' };
  }

  const resetRow = db
    .prepare(`SELECT * FROM password_resets WHERE reset_id = ?`)
    .get(cleanResetId) as Record<string, any> | undefined;

  if (!resetRow) {
    return { ok: false, status: 400, error: 'Reset request is invalid or expired. Request a new code.' };
  }

  if (Date.now() > Number(resetRow.expires_at)) {
    db.prepare(`DELETE FROM password_resets WHERE reset_id = ?`).run(cleanResetId);
    return { ok: false, status: 400, error: 'Verification code expired. Please request a new code.' };
  }

  if (Number(resetRow.attempts) >= 5) {
    db.prepare(`DELETE FROM password_resets WHERE reset_id = ?`).run(cleanResetId);
    return { ok: false, status: 429, error: 'Too many incorrect attempts. Please request a new code.' };
  }

  if (!verifyPassword(cleanOtp, String(resetRow.otp_hash))) {
    db.prepare(`UPDATE password_resets SET attempts = attempts + 1 WHERE reset_id = ?`).run(cleanResetId);
    return { ok: false, status: 401, error: 'Incorrect verification code. Please try again.' };
  }

  const accountId = String(resetRow.account_id);
  const newHash = hashPassword(cleanPassword);
  const token = crypto.randomBytes(32).toString('hex');

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE accounts SET password_hash = ? WHERE id = ?`).run(newHash, accountId);
    db.prepare(`DELETE FROM sessions WHERE account_id = ?`).run(accountId);
    db.prepare(`DELETE FROM password_resets WHERE reset_id = ?`).run(cleanResetId);
    db.prepare(`INSERT INTO sessions (token, account_id, created_at) VALUES (?, ?, ?)`).run(
      token,
      accountId,
      new Date().toISOString()
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const accountRow = db.prepare(`SELECT * FROM accounts WHERE id = ?`).get(accountId) as Record<string, any> | undefined;
  if (!accountRow) {
    return { ok: false, status: 404, error: 'Account not found.' };
  }

  const profile = mapAccountRowToProfile(accountRow);
  return {
    ok: true,
    token,
    profile,
    highlights: listHighlights(profile.username),
    connections: listConnections(profile.username)
  };
}

export function updateProfile(
  accountId: string,
  updates: {
    username?: string;
    fullName?: string;
    bio?: string;
    website?: string;
    avatar?: string;
    isPrivate?: boolean;
    darkMode?: boolean;
  }
): { ok: true; profile: UserProfile; previousUsername: string } | { ok: false; status: number; error: string } {
  const existing = db.prepare(`SELECT * FROM accounts WHERE id = ?`).get(accountId) as Record<string, any> | undefined;
  if (!existing) {
    return { ok: false, status: 404, error: 'Account not found' };
  }

  const previousAvatar = String(existing.avatar || '');
  const previousUsername = String(existing.username);
  let nextUsername = previousUsername;

  if (updates.username !== undefined) {
    const cleaned = updates.username.trim().replace(/^@+/, '').toLowerCase();
    if (cleaned.length < 3 || cleaned.length > 24 || !/^[a-z0-9._]+$/i.test(cleaned)) {
      return {
        ok: false,
        status: 400,
        error: 'Username must be 3 to 24 characters using letters, numbers, dots, or underscores.'
      };
    }
    const duplicate = db
      .prepare(`SELECT id FROM accounts WHERE LOWER(username) = LOWER(?) AND id != ?`)
      .get(cleaned, accountId);
    if (duplicate) {
      return {
        ok: false,
        status: 409,
        error: `Username @${cleaned} is already taken. Two accounts cannot share the same username.`
      };
    }
    nextUsername = cleaned;
  }

  const fullName =
    updates.fullName !== undefined
      ? updates.fullName.trim() || nextUsername
      : String(existing.full_name || nextUsername);
  const bio = updates.bio !== undefined ? updates.bio : String(existing.bio || '');
  const website = updates.website !== undefined ? updates.website : String(existing.website || '');
  const avatar = updates.avatar !== undefined ? updates.avatar : previousAvatar;
  const isPrivate = updates.isPrivate !== undefined ? (updates.isPrivate ? 1 : 0) : Number(existing.is_private || 0);
  const darkMode = updates.darkMode !== undefined ? (updates.darkMode ? 1 : 0) : Number(existing.dark_mode || 0);

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE accounts SET username = ?, full_name = ?, bio = ?, website = ?, avatar = ?, is_private = ?, dark_mode = ? WHERE id = ?`
    ).run(nextUsername, fullName, bio, website, avatar, isPrivate, darkMode, accountId);

    if (nextUsername !== previousUsername) {
      db.prepare(`UPDATE posts SET username = ? WHERE LOWER(username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE comments SET username = ? WHERE LOWER(username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE stories SET username = ? WHERE LOWER(username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE reels SET username = ? WHERE LOWER(username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE highlights SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE connections SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE connections SET username = ? WHERE LOWER(username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE user_post_states SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE user_comment_likes SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE user_story_views SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE user_reel_likes SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE user_follow_targets SET account_username = ? WHERE LOWER(account_username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE notifications SET username = ? WHERE LOWER(username) = LOWER(?)`).run(nextUsername, previousUsername);
      db.prepare(`UPDATE notifications SET recipient_username = ? WHERE LOWER(recipient_username) = LOWER(?)`).run(nextUsername, previousUsername);
    }

    db.prepare(`UPDATE stories SET full_name = ?, user_avatar = ? WHERE LOWER(username) = LOWER(?)`).run(
      fullName,
      avatar,
      nextUsername
    );

    if (avatar !== previousAvatar) {
      db.prepare(`UPDATE posts SET user_avatar = ? WHERE LOWER(username) = LOWER(?)`).run(avatar, nextUsername);
      db.prepare(`UPDATE comments SET user_avatar = ? WHERE LOWER(username) = LOWER(?)`).run(avatar, nextUsername);
      db.prepare(`UPDATE reels SET user_avatar = ? WHERE LOWER(username) = LOWER(?)`).run(avatar, nextUsername);
    }

    db.exec('COMMIT');
  } catch (err: any) {
    db.exec('ROLLBACK');
    if (String(err?.message || '').includes('UNIQUE')) {
      return {
        ok: false,
        status: 409,
        error: `Username @${nextUsername} is already taken. Two accounts cannot share the same username.`
      };
    }
    throw err;
  }

  const updated = db.prepare(`SELECT * FROM accounts WHERE id = ?`).get(accountId) as Record<string, any>;
  return { ok: true, profile: mapAccountRowToProfile(updated), previousUsername };
}

export function createPost(payload: {
  username: string;
  userAvatar: string;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  caption: string;
  location?: string;
  tags?: string[];
  customFilterSettings?: Record<string, number>;
  accountId?: string;
}): Post {
  const minRow = db.prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM posts`).get() as { min_order: number };
  const sortOrder = minRow.min_order - 1;
  const id = `p_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const mediaType = inferPostMediaType(payload.imageUrl, payload.mediaType);

  db.prepare(
    `INSERT INTO posts (
      id, username, user_avatar, user_location, image_url, media_type, custom_filter_settings,
      caption, likes, liked_by_current_user, saved_by_current_user, tags, timestamp, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, 'Just now', ?)`
  ).run(
    id,
    payload.username,
    payload.userAvatar || '',
    payload.location || null,
    payload.imageUrl,
    mediaType,
    payload.customFilterSettings ? JSON.stringify(payload.customFilterSettings) : null,
    payload.caption,
    payload.tags ? JSON.stringify(payload.tags) : null,
    sortOrder
  );

  if (payload.accountId) {
    db.prepare(`UPDATE accounts SET posts_count = posts_count + 1 WHERE id = ?`).run(payload.accountId);
  }

  const mentionedUsers = extractMentionedUsernames(payload.caption || '');
  const postSnippet = truncateSnippet(payload.caption || '');
  for (const targetUsername of mentionedUsers) {
    if (canViewCreatorContent(payload.username, targetUsername)) {
      createNotificationRecord({
        recipientUsername: targetUsername,
        actorUsername: payload.username,
        actorAvatar: payload.userAvatar,
        type: 'mention',
        text: postSnippet ? `mentioned you in a post: "${postSnippet}"` : 'mentioned you in a post.',
        postImage: payload.imageUrl,
        postId: id,
        mentionSource: 'post'
      });
    }
  }

  return {
    id,
    username: payload.username,
    userAvatar: payload.userAvatar || '',
    userLocation: payload.location || undefined,
    imageUrl: payload.imageUrl,
    mediaType,
    customFilterSettings: payload.customFilterSettings as Post['customFilterSettings'],
    caption: payload.caption,
    likes: 0,
    likedByCurrentUser: false,
    savedByCurrentUser: false,
    timestamp: 'Just now',
    tags: payload.tags,
    comments: [],
    authorIsPrivate: isAuthorPrivate(payload.username)
  };
}

export function createPostFromExplore(payload: {
  id: string;
  username: string;
  avatar: string;
  location?: string;
  imageUrl: string;
  caption: string;
  likes: number;
  comments: Array<{ username: string; text: string }>;
}): Post {
  const minRow = db.prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM posts`).get() as { min_order: number };
  const sortOrder = minRow.min_order - 1;
  const id = `p_spot_${payload.id}_${Date.now()}`;

  db.prepare(
    `INSERT INTO posts (
      id, username, user_avatar, user_location, image_url, caption,
      likes, liked_by_current_user, saved_by_current_user, timestamp, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 'Just pinned', ?)`
  ).run(id, payload.username, payload.avatar || '', payload.location || null, payload.imageUrl, payload.caption, payload.likes || 0, sortOrder);

  const insertComment = db.prepare(`
    INSERT INTO comments (id, post_id, username, user_avatar, text, timestamp, liked, like_count, sort_order)
    VALUES (?, ?, ?, ?, ?, 'Recently', 0, 0, ?)
  `);

  const mappedComments: Comment[] = payload.comments.map((c, idx) => {
    const cid = `c_spot_${Date.now()}_${idx}`;
    insertComment.run(cid, id, c.username, '', c.text, idx + 1);
    return {
      id: cid,
      username: c.username,
      userAvatar: '',
      text: c.text,
      timestamp: 'Recently',
      likeCount: 0,
      liked: false
    };
  });

  return {
    id,
    username: payload.username,
    userAvatar: payload.avatar || '',
    userLocation: payload.location,
    imageUrl: payload.imageUrl,
    caption: payload.caption,
    likes: payload.likes || 0,
    likedByCurrentUser: false,
    timestamp: 'Just pinned',
    comments: mappedComments
  };
}

export function togglePostLike(
  postId: string,
  accountUsername?: string | null
): { likes: number; likedByCurrentUser: boolean } | null {
  const row = db.prepare(`SELECT username, image_url, likes, liked_by_current_user FROM posts WHERE id = ?`).get(postId) as
    | { username: string; image_url: string; likes: number; liked_by_current_user: number }
    | undefined;
  if (!row || !canViewCreatorContent(row.username, accountUsername)) return null;

  const userKey = accountUsername || 'guest';
  const existingState = db
    .prepare(`SELECT liked, saved FROM user_post_states WHERE account_username = ? AND post_id = ?`)
    .get(userKey, postId) as { liked: number; saved: number } | undefined;

  const liked = !(existingState ? Boolean(existingState.liked) : false);
  const nextLikes = Math.max(0, row.likes + (liked ? 1 : -1));
  db.prepare(
    `INSERT INTO user_post_states (account_username, post_id, liked, saved)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(account_username, post_id) DO UPDATE SET liked = excluded.liked`
  ).run(userKey, postId, liked ? 1 : 0, existingState ? existingState.saved : 0);

  db.prepare(`UPDATE posts SET liked_by_current_user = ?, likes = ? WHERE id = ?`).run(liked ? 1 : 0, nextLikes, postId);

  if (accountUsername) {
    if (liked) {
      createNotificationRecord({
        recipientUsername: row.username,
        actorUsername: accountUsername,
        type: 'like',
        text: 'liked your post.',
        postImage: row.image_url,
        postId
      });
    } else {
      removeNotificationRecord({
        recipientUsername: row.username,
        actorUsername: accountUsername,
        type: 'like',
        postId
      });
    }
  }

  return { likes: nextLikes, likedByCurrentUser: liked };
}

export function togglePostSave(
  postId: string,
  accountUsername?: string | null
): { savedByCurrentUser: boolean } | null {
  const row = db.prepare(`SELECT username, saved_by_current_user FROM posts WHERE id = ?`).get(postId) as
    | { username: string; saved_by_current_user: number }
    | undefined;
  if (!row || !canViewCreatorContent(row.username, accountUsername)) return null;

  const userKey = accountUsername || 'guest';
  const existingState = db
    .prepare(`SELECT liked, saved FROM user_post_states WHERE account_username = ? AND post_id = ?`)
    .get(userKey, postId) as { liked: number; saved: number } | undefined;

  const saved = !(existingState ? Boolean(existingState.saved) : false);
  db.prepare(
    `INSERT INTO user_post_states (account_username, post_id, liked, saved)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(account_username, post_id) DO UPDATE SET saved = excluded.saved`
  ).run(userKey, postId, existingState ? existingState.liked : 0, saved ? 1 : 0);

  db.prepare(`UPDATE posts SET saved_by_current_user = ? WHERE id = ?`).run(saved ? 1 : 0, postId);
  return { savedByCurrentUser: saved };
}

export function addPostComment(
  postId: string,
  payload: { username: string; userAvatar: string; text: string }
): Comment | null {
  const postRow = db.prepare(`SELECT id, username, image_url FROM posts WHERE id = ?`).get(postId) as
    | { id: string; username: string; image_url: string }
    | undefined;
  if (!postRow || !canViewCreatorContent(postRow.username, payload.username === 'guest' ? null : payload.username)) {
    return null;
  }
  const maxOrderRow = db
    .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM comments WHERE post_id = ?`)
    .get(postId) as { max_order: number };
  const id = `c_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  db.prepare(
    `INSERT INTO comments (id, post_id, username, user_avatar, text, timestamp, liked, like_count, sort_order)
     VALUES (?, ?, ?, ?, ?, 'Just now', 0, 0, ?)`
  ).run(id, postId, payload.username, payload.userAvatar || '', payload.text, maxOrderRow.max_order + 1);

  if (payload.username && payload.username.toLowerCase() !== 'guest') {
    const commentSnippet = truncateSnippet(payload.text);
    createNotificationRecord({
      recipientUsername: postRow.username,
      actorUsername: payload.username,
      actorAvatar: payload.userAvatar,
      type: 'comment',
      text: `commented: "${commentSnippet}"`,
      postImage: postRow.image_url,
      postId,
      commentId: id
    });

    const mentionedUsers = extractMentionedUsernames(payload.text);
    for (const targetUsername of mentionedUsers) {
      if (targetUsername.toLowerCase() === postRow.username.toLowerCase()) continue;
      if (canViewCreatorContent(postRow.username, targetUsername)) {
        createNotificationRecord({
          recipientUsername: targetUsername,
          actorUsername: payload.username,
          actorAvatar: payload.userAvatar,
          type: 'mention',
          text: `mentioned you in a comment: "${commentSnippet}"`,
          postImage: postRow.image_url,
          postId,
          commentId: id,
          mentionSource: 'comment'
        });
      }
    }
  }

  return {
    id,
    username: payload.username,
    userAvatar: payload.userAvatar || '',
    text: payload.text,
    timestamp: 'Just now',
    likeCount: 0,
    liked: false
  };
}

export function toggleCommentLike(
  postId: string,
  commentId: string,
  accountUsername?: string | null
): { liked: boolean; likeCount: number } | null {
  const postRow = db.prepare(`SELECT username, image_url FROM posts WHERE id = ?`).get(postId) as
    | { username: string; image_url: string }
    | undefined;
  if (!postRow || !canViewCreatorContent(postRow.username, accountUsername)) return null;

  const row = db
    .prepare(`SELECT username, text, liked, like_count FROM comments WHERE id = ? AND post_id = ?`)
    .get(commentId, postId) as { username: string; text: string; liked: number; like_count: number } | undefined;
  if (!row) return null;

  const userKey = accountUsername || 'guest';
  const existingState = db
    .prepare(`SELECT liked FROM user_comment_likes WHERE account_username = ? AND comment_id = ?`)
    .get(userKey, commentId) as { liked: number } | undefined;

  const liked = !(existingState ? Boolean(existingState.liked) : false);
  const likeCount = Math.max(0, row.like_count + (liked ? 1 : -1));
  db.prepare(
    `INSERT INTO user_comment_likes (account_username, comment_id, liked)
     VALUES (?, ?, ?)
     ON CONFLICT(account_username, comment_id) DO UPDATE SET liked = excluded.liked`
  ).run(userKey, commentId, liked ? 1 : 0);

  db.prepare(`UPDATE comments SET liked = ?, like_count = ? WHERE id = ? AND post_id = ?`).run(
    liked ? 1 : 0,
    likeCount,
    commentId,
    postId
  );

  if (accountUsername) {
    if (liked) {
      const commentSnippet = truncateSnippet(String(row.text || ''));
      createNotificationRecord({
        recipientUsername: String(row.username),
        actorUsername: accountUsername,
        type: 'like',
        text: commentSnippet ? `liked your comment: "${commentSnippet}"` : 'liked your comment.',
        postImage: postRow.image_url,
        postId,
        commentId
      });
    } else {
      removeNotificationRecord({
        recipientUsername: String(row.username),
        actorUsername: accountUsername,
        type: 'like',
        postId,
        commentId
      });
    }
  }

  return { liked, likeCount };
}

export function createStory(payload: {
  username: string;
  userAvatar: string;
  mediaUrl: string;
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
}): Story {
  const minRow = db.prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM stories`).get() as { min_order: number };
  const sortOrder = minRow.min_order - 1;
  const id = `st_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

  const cleanMediaType: Story['mediaType'] =
    payload.mediaType === 'gradient' || payload.mediaUrl.startsWith('gradient:')
      ? 'gradient'
      : inferPostMediaType(payload.mediaUrl, payload.mediaType);

  const cleanMentions = Array.isArray(payload.mentions)
    ? Array.from(
        new Set(
          payload.mentions
            .map((m) => String(m || '').trim().replace(/^@+/, ''))
            .filter((m) => /^[a-z0-9._]{2,32}$/i.test(m))
        )
      ).slice(0, 10)
    : undefined;

  const cleanLocation = payload.location?.trim() ? payload.location.trim().slice(0, 64) : undefined;
  const cleanHashtag = payload.hashtag?.trim()
    ? payload.hashtag.trim().replace(/^#+/, '').slice(0, 40)
    : undefined;
  const cleanLink =
    payload.link && isSafeHttpUrl(payload.link.url)
      ? {
          url: payload.link.url.trim(),
          label: (payload.link.label || 'Learn More').trim().slice(0, 32)
        }
      : undefined;
  const cleanPoll =
    payload.poll && payload.poll.question.trim()
      ? {
          question: payload.poll.question.trim().slice(0, 80),
          options: [
            (payload.poll.options?.[0] || 'Yes').trim().slice(0, 28),
            (payload.poll.options?.[1] || 'No').trim().slice(0, 28)
          ] as [string, string],
          votes: [0, 0] as [number, number]
        }
      : undefined;
  const cleanQuestion =
    payload.questionBox && payload.questionBox.prompt.trim()
      ? {
          prompt: payload.questionBox.prompt.trim().slice(0, 80),
          responses: [] as StoryQuestionResponse[]
        }
      : undefined;
  const cleanSlider =
    payload.emojiSlider && payload.emojiSlider.prompt.trim()
      ? {
          prompt: payload.emojiSlider.prompt.trim().slice(0, 80),
          emoji: (payload.emojiSlider.emoji || '🔥').slice(0, 8),
          avgValue: 50,
          voteCount: 0
        }
      : undefined;
  const cleanTextOverlay =
    payload.textOverlay && payload.textOverlay.text.trim()
      ? {
          ...payload.textOverlay,
          text: payload.textOverlay.text.trim().slice(0, 160)
        }
      : undefined;
  const cleanAudience = payload.audience === 'close_friends' ? 'close_friends' : 'everyone';

  db.prepare(
    `INSERT INTO stories (
      id, username, full_name, user_avatar, media_url, media_type, filter, caption,
      music_json, mentions_json, location, hashtag, link_json, text_overlay_json,
      poll_json, question_json, emoji_slider_json, audience, viewed, timestamp, sort_order
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Just now', ?)`
  ).run(
    id,
    payload.username,
    payload.userAvatar || '',
    payload.mediaUrl,
    cleanMediaType,
    payload.filter || null,
    payload.caption || null,
    payload.music ? JSON.stringify(payload.music) : null,
    cleanMentions && cleanMentions.length > 0 ? JSON.stringify(cleanMentions) : null,
    cleanLocation || null,
    cleanHashtag || null,
    cleanLink ? JSON.stringify(cleanLink) : null,
    cleanTextOverlay ? JSON.stringify(cleanTextOverlay) : null,
    cleanPoll ? JSON.stringify(cleanPoll) : null,
    cleanQuestion ? JSON.stringify(cleanQuestion) : null,
    cleanSlider ? JSON.stringify(cleanSlider) : null,
    cleanAudience,
    sortOrder
  );

  // Notify any @mentioned users across mention stickers, text overlay, and caption
  if (payload.username && payload.username.toLowerCase() !== 'guest') {
    const combinedText = [
      payload.caption || '',
      cleanTextOverlay?.text || '',
      ...(cleanMentions || []).map((m) => `@${m}`)
    ].join(' ');
    const mentionedUsers = extractMentionedUsernames(combinedText);
    const network = cleanAudience === 'close_friends' ? getNetworkUsernames(payload.username) : null;
    const notifImage = cleanMediaType === 'gradient' ? null : payload.mediaUrl;
    for (const targetUsername of mentionedUsers) {
      const allowed =
        cleanAudience === 'close_friends'
          ? Boolean(network && network.has(targetUsername.toLowerCase()))
          : canViewCreatorContent(payload.username, targetUsername);
      if (allowed) {
        createNotificationRecord({
          recipientUsername: targetUsername,
          actorUsername: payload.username,
          actorAvatar: payload.userAvatar,
          type: 'mention',
          text: 'mentioned you in their story.',
          postImage: notifImage,
          mentionSource: 'story'
        });
      }
    }
  }

  return {
    id,
    username: payload.username,
    userAvatar: payload.userAvatar || '',
    mediaUrl: payload.mediaUrl,
    mediaType: cleanMediaType,
    filter: payload.filter,
    caption: payload.caption,
    music: payload.music,
    mentions: cleanMentions,
    location: cleanLocation,
    hashtag: cleanHashtag,
    link: cleanLink,
    textOverlay: cleanTextOverlay,
    poll: cleanPoll,
    questionBox: cleanQuestion,
    emojiSlider: cleanSlider,
    audience: cleanAudience,
    viewed: false,
    timestamp: 'Just now',
    viewersCount: 0,
    viewerPreviews: []
  };
}

export function interactWithStory(
  storyId: string,
  accountUsername: string,
  payload:
    | { type: 'poll'; optionIndex: 0 | 1 }
    | { type: 'slider'; value: number }
    | { type: 'question'; text: string }
): { ok: true; story: Story } | { ok: false; status: number; error: string } {
  const storyRow = db.prepare(`SELECT * FROM stories WHERE id = ?`).get(storyId) as Record<string, any> | undefined;
  if (!storyRow) {
    return { ok: false, status: 404, error: 'Story not found' };
  }
  const owner = String(storyRow.username);
  if (storyRow.audience === 'close_friends') {
    if (!getNetworkUsernames(accountUsername).has(owner.toLowerCase())) {
      return { ok: false, status: 403, error: 'Story is restricted to close friends' };
    }
  } else if (!canViewCreatorContent(owner, accountUsername)) {
    return { ok: false, status: 403, error: 'Cannot interact with this private story' };
  }

  const nowIso = new Date().toISOString();
  if (payload.type === 'poll') {
    db.prepare(
      `DELETE FROM story_interactions WHERE story_id = ? AND LOWER(account_username) = LOWER(?) AND interaction_type = 'poll'`
    ).run(storyId, accountUsername);
    db.prepare(
      `INSERT INTO story_interactions (id, story_id, account_username, interaction_type, payload, created_at)
       VALUES (?, ?, ?, 'poll', ?, ?)`
    ).run(
      `si_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      storyId,
      accountUsername,
      JSON.stringify({ optionIndex: payload.optionIndex }),
      nowIso
    );
  } else if (payload.type === 'slider') {
    const clamped = Math.max(0, Math.min(100, Math.round(payload.value)));
    db.prepare(
      `DELETE FROM story_interactions WHERE story_id = ? AND LOWER(account_username) = LOWER(?) AND interaction_type = 'slider'`
    ).run(storyId, accountUsername);
    db.prepare(
      `INSERT INTO story_interactions (id, story_id, account_username, interaction_type, payload, created_at)
       VALUES (?, ?, ?, 'slider', ?, ?)`
    ).run(
      `si_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      storyId,
      accountUsername,
      JSON.stringify({ value: clamped }),
      nowIso
    );
  } else if (payload.type === 'question') {
    const cleanText = payload.text.trim().slice(0, 160);
    if (!cleanText) {
      return { ok: false, status: 400, error: 'Reply text cannot be empty' };
    }
    db.prepare(
      `INSERT INTO story_interactions (id, story_id, account_username, interaction_type, payload, created_at)
       VALUES (?, ?, ?, 'question', ?, ?)`
    ).run(
      `si_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      storyId,
      accountUsername,
      JSON.stringify({ text: cleanText }),
      nowIso
    );
    createNotificationRecord({
      recipientUsername: owner,
      actorUsername: accountUsername,
      type: 'comment',
      text: `replied to your story question: "${truncateSnippet(cleanText)}"`,
      postImage: String(storyRow.media_url).startsWith('gradient:') ? null : String(storyRow.media_url),
      mentionSource: 'story'
    });
  }

  const viewedSet = new Set<string>();
  const vRows = db
    .prepare(`SELECT story_id FROM user_story_views WHERE LOWER(account_username) = LOWER(?) AND viewed = 1`)
    .all(accountUsername) as Array<{ story_id: string }>;
  for (const v of vRows) viewedSet.add(String(v.story_id));

  return {
    ok: true,
    story: hydrateStoryRow(storyRow, accountUsername, viewedSet)
  };
}

export function markStoryViewed(storyId: string, accountUsername?: string | null) {
  const storyExists = db.prepare(`SELECT id FROM stories WHERE id = ?`).get(storyId);
  if (!storyExists) return;
  const userKey = accountUsername || 'guest';
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_story_views (account_username, story_id, viewed, viewed_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(account_username, story_id) DO UPDATE SET
       viewed = 1,
       viewed_at = COALESCE(user_story_views.viewed_at, excluded.viewed_at)`
  ).run(userKey, storyId, nowIso);
  db.prepare(`UPDATE stories SET viewed = 1 WHERE id = ?`).run(storyId);
}

export function getStoryViewers(
  storyId: string,
  requesterUsername?: string | null
):
  | { ok: true; storyId: string; viewersCount: number; viewers: StoryViewerUser[] }
  | { ok: false; status: number; error: string } {
  if (!requesterUsername) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }
  const story = db.prepare(`SELECT id, username FROM stories WHERE id = ?`).get(storyId) as
    | { id: string; username: string }
    | undefined;
  if (!story) {
    return { ok: false, status: 404, error: 'Story not found' };
  }
  if (String(story.username).toLowerCase() !== requesterUsername.toLowerCase()) {
    return { ok: false, status: 403, error: 'Only the story author can view story viewers' };
  }
  const viewers = queryStoryViewersInternal(storyId, String(story.username));
  return {
    ok: true,
    storyId,
    viewersCount: viewers.length,
    viewers
  };
}

export function createReel(payload: {
  username: string;
  userAvatar: string;
  mediaUrl: string;
  caption?: string;
  musicTrack?: string;
}): Reel {
  const minRow = db.prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM reels`).get() as { min_order: number };
  const sortOrder = minRow.min_order - 1;
  const id = `r_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const musicTrack =
    payload.musicTrack && payload.musicTrack.trim()
      ? payload.musicTrack.trim()
      : `Original Audio - @${payload.username}`;

  db.prepare(
    `INSERT INTO reels (
      id, username, user_avatar, media_url, caption, likes, liked_by_current_user, comments_count, music_track, sort_order
    ) VALUES (?, ?, ?, ?, ?, 0, 0, 0, ?, ?)`
  ).run(
    id,
    payload.username,
    payload.userAvatar || '',
    payload.mediaUrl,
    payload.caption || '',
    musicTrack,
    sortOrder
  );

  if (payload.caption) {
    const mentionedUsers = extractMentionedUsernames(payload.caption);
    const reelSnippet = truncateSnippet(payload.caption);
    for (const targetUsername of mentionedUsers) {
      if (canViewCreatorContent(payload.username, targetUsername)) {
        createNotificationRecord({
          recipientUsername: targetUsername,
          actorUsername: payload.username,
          actorAvatar: payload.userAvatar,
          type: 'mention',
          text: reelSnippet ? `mentioned you in a reel: "${reelSnippet}"` : 'mentioned you in a reel.',
          postImage: payload.mediaUrl,
          reelId: id,
          mentionSource: 'reel'
        });
      }
    }
  }

  return {
    id,
    username: payload.username,
    userAvatar: payload.userAvatar || '',
    mediaUrl: payload.mediaUrl,
    caption: payload.caption || '',
    likes: 0,
    likedByCurrentUser: false,
    commentsCount: 0,
    musicTrack,
    authorIsPrivate: isAuthorPrivate(payload.username)
  };
}

export function shareReelToConnections(
  senderUsername: string,
  reelId: string,
  recipients: string[],
  note?: string
): { ok: true; sentCount: number; chats: Chat[] } | { ok: false; status: number; error: string } {
  const cleanSender = senderUsername.trim().toLowerCase();
  if (!cleanSender) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  let resolvedReel: {
    id: string;
    username: string;
    userAvatar: string;
    mediaUrl: string;
    caption: string;
    musicTrack: string;
  } | null = null;

  const reelRow = db
    .prepare(`SELECT id, username, user_avatar, media_url, caption, music_track FROM reels WHERE id = ?`)
    .get(reelId) as Record<string, any> | undefined;

  if (reelRow) {
    resolvedReel = {
      id: String(reelRow.id),
      username: String(reelRow.username),
      userAvatar: String(reelRow.user_avatar || ''),
      mediaUrl: String(reelRow.media_url),
      caption: String(reelRow.caption || ''),
      musicTrack: String(reelRow.music_track || '')
    };
  } else if (reelId.startsWith('vp_')) {
    const postId = reelId.slice(3);
    const postRow = db
      .prepare(`SELECT id, username, user_avatar, image_url, caption FROM posts WHERE id = ?`)
      .get(postId) as Record<string, any> | undefined;
    if (postRow) {
      resolvedReel = {
        id: reelId,
        username: String(postRow.username),
        userAvatar: String(postRow.user_avatar || ''),
        mediaUrl: String(postRow.image_url),
        caption: String(postRow.caption || ''),
        musicTrack: `${String(postRow.username)} · Original audio`
      };
    }
  }

  if (!resolvedReel || !isSafeMediaUrl(resolvedReel.mediaUrl)) {
    return { ok: false, status: 404, error: 'Reel not found' };
  }

  const authorIsPrivate = isAuthorPrivate(resolvedReel.username);
  const senderNetwork = getNetworkUsernames(senderUsername);
  const authorNetwork = authorIsPrivate ? getNetworkUsernames(resolvedReel.username) : null;

  if (authorIsPrivate && !senderNetwork.has(resolvedReel.username.toLowerCase())) {
    return {
      ok: false,
      status: 403,
      error: 'Private account reels can only be shared with following and followers.'
    };
  }

  const cleanRecipients: string[] = [];
  const seenRecipients = new Set<string>();
  for (const raw of recipients) {
    const uname = typeof raw === 'string' ? raw.trim().replace(/^@+/, '') : '';
    const lower = uname.toLowerCase();
    if (!lower || lower === cleanSender || seenRecipients.has(lower)) continue;
    if (authorIsPrivate) {
      if (!senderNetwork.has(lower) || !authorNetwork?.has(lower)) continue;
    } else {
      if (!isValidShareRecipientUsername(uname)) continue;
    }
    seenRecipients.add(lower);
    cleanRecipients.push(uname);
    if (cleanRecipients.length >= 20) break;
  }

  if (cleanRecipients.length === 0) {
    return {
      ok: false,
      status: 400,
      error: authorIsPrivate
        ? 'Select at least one follower or account you follow to share this private reel.'
        : 'Select at least one person to share this reel.'
    };
  }

  const messageText = note && note.trim() ? note.trim().slice(0, 500) : 'Shared a reel';
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  for (const targetUsername of cleanRecipients) {
    let chatRow = db
      .prepare(`SELECT id, username FROM chats WHERE LOWER(username) = LOWER(?) LIMIT 1`)
      .get(targetUsername) as { id: string; username: string } | undefined;

    if (!chatRow) {
      const connRow = db
        .prepare(
          `SELECT username, avatar FROM connections
           WHERE (LOWER(account_username) = ? AND LOWER(username) = LOWER(?))
              OR (LOWER(username) = ? AND LOWER(account_username) = LOWER(?))
           LIMIT 1`
        )
        .get(cleanSender, targetUsername, cleanSender, targetUsername) as { username: string; avatar: string } | undefined;
      const accAvatar = db
        .prepare(`SELECT username, avatar FROM accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
        .get(targetUsername) as { username: string; avatar: string } | undefined;

      const resolvedName = accAvatar?.username || connRow?.username || targetUsername;
      const resolvedAvatar = accAvatar?.avatar || connRow?.avatar || '';
      const maxChatOrder = db
        .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM chats`)
        .get() as { max_order: number };
      const newChatId = `ch_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      db.prepare(
        `INSERT INTO chats (id, username, user_avatar, online, typing, sort_order)
         VALUES (?, ?, ?, 1, 0, ?)`
      ).run(newChatId, resolvedName, resolvedAvatar, maxChatOrder.max_order + 1);
      chatRow = { id: newChatId, username: resolvedName };
    }

    const maxMsgOrder = db
      .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM messages WHERE chat_id = ?`)
      .get(chatRow.id) as { max_order: number };
    const msgId = `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    db.prepare(
      `INSERT INTO messages (
        id, chat_id, text, sender, timestamp, type, saved, seen, sort_order,
        reel_id, reel_username, reel_avatar, reel_media_url, reel_caption, reel_music_track
      ) VALUES (?, ?, ?, 'me', ?, 'reel', 0, 0, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      msgId,
      chatRow.id,
      messageText,
      timestamp,
      maxMsgOrder.max_order + 1,
      resolvedReel.id,
      resolvedReel.username,
      resolvedReel.userAvatar,
      resolvedReel.mediaUrl,
      resolvedReel.caption,
      resolvedReel.musicTrack
    );
  }

  return {
    ok: true,
    sentCount: cleanRecipients.length,
    chats: listChats()
  };
}

export function sharePostToConnections(
  senderUsername: string,
  postId: string,
  recipients: string[],
  note?: string
): { ok: true; sentCount: number; chats: Chat[] } | { ok: false; status: number; error: string } {
  const cleanSender = senderUsername.trim().toLowerCase();
  if (!cleanSender) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const postRow = db
    .prepare(
      `SELECT id, username, user_avatar, user_location, image_url, media_type, caption
       FROM posts WHERE id = ?`
    )
    .get(postId) as Record<string, any> | undefined;

  if (!postRow || !isSafeMediaUrl(String(postRow.image_url || ''))) {
    return { ok: false, status: 404, error: 'Post not found' };
  }

  const resolvedPost = {
    id: String(postRow.id),
    username: String(postRow.username),
    userAvatar: String(postRow.user_avatar || ''),
    userLocation: postRow.user_location ? String(postRow.user_location) : '',
    imageUrl: String(postRow.image_url),
    mediaType: inferPostMediaType(
      String(postRow.image_url),
      postRow.media_type ? String(postRow.media_type) : undefined
    ),
    caption: String(postRow.caption || '')
  };

  const authorIsPrivate = isAuthorPrivate(resolvedPost.username);
  const senderNetwork = getNetworkUsernames(senderUsername);
  const authorNetwork = authorIsPrivate ? getNetworkUsernames(resolvedPost.username) : null;

  if (authorIsPrivate && !senderNetwork.has(resolvedPost.username.toLowerCase())) {
    return {
      ok: false,
      status: 403,
      error: 'Private account posts can only be shared with following and followers.'
    };
  }

  const cleanRecipients: string[] = [];
  const seenRecipients = new Set<string>();
  for (const raw of recipients) {
    const uname = typeof raw === 'string' ? raw.trim().replace(/^@+/, '') : '';
    const lower = uname.toLowerCase();
    if (!lower || lower === cleanSender || seenRecipients.has(lower)) continue;
    if (authorIsPrivate) {
      if (!senderNetwork.has(lower) || !authorNetwork?.has(lower)) continue;
    } else {
      if (!isValidShareRecipientUsername(uname)) continue;
    }
    seenRecipients.add(lower);
    cleanRecipients.push(uname);
    if (cleanRecipients.length >= 20) break;
  }

  if (cleanRecipients.length === 0) {
    return {
      ok: false,
      status: 400,
      error: authorIsPrivate
        ? 'Select at least one follower or account you follow to share this private post.'
        : 'Select at least one person to share this post.'
    };
  }

  const messageText = note && note.trim() ? note.trim().slice(0, 500) : 'Shared a post';
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  for (const targetUsername of cleanRecipients) {
    let chatRow = db
      .prepare(`SELECT id, username FROM chats WHERE LOWER(username) = LOWER(?) LIMIT 1`)
      .get(targetUsername) as { id: string; username: string } | undefined;

    if (!chatRow) {
      const connRow = db
        .prepare(
          `SELECT username, avatar FROM connections
           WHERE (LOWER(account_username) = ? AND LOWER(username) = LOWER(?))
              OR (LOWER(username) = ? AND LOWER(account_username) = LOWER(?))
           LIMIT 1`
        )
        .get(cleanSender, targetUsername, cleanSender, targetUsername) as { username: string; avatar: string } | undefined;
      const accAvatar = db
        .prepare(`SELECT username, avatar FROM accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
        .get(targetUsername) as { username: string; avatar: string } | undefined;

      const resolvedName = accAvatar?.username || connRow?.username || targetUsername;
      const resolvedAvatar = accAvatar?.avatar || connRow?.avatar || '';
      const maxChatOrder = db
        .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM chats`)
        .get() as { max_order: number };
      const newChatId = `ch_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      db.prepare(
        `INSERT INTO chats (id, username, user_avatar, online, typing, sort_order)
         VALUES (?, ?, ?, 1, 0, ?)`
      ).run(newChatId, resolvedName, resolvedAvatar, maxChatOrder.max_order + 1);
      chatRow = { id: newChatId, username: resolvedName };
    }

    const maxMsgOrder = db
      .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM messages WHERE chat_id = ?`)
      .get(chatRow.id) as { max_order: number };
    const msgId = `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

    db.prepare(
      `INSERT INTO messages (
        id, chat_id, text, sender, timestamp, type, saved, seen, sort_order,
        post_id, post_username, post_avatar, post_image_url, post_media_type, post_caption, post_location
      ) VALUES (?, ?, ?, 'me', ?, 'post', 0, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      msgId,
      chatRow.id,
      messageText,
      timestamp,
      maxMsgOrder.max_order + 1,
      resolvedPost.id,
      resolvedPost.username,
      resolvedPost.userAvatar,
      resolvedPost.imageUrl,
      resolvedPost.mediaType,
      resolvedPost.caption,
      resolvedPost.userLocation || null
    );
  }

  return {
    ok: true,
    sentCount: cleanRecipients.length,
    chats: listChats()
  };
}

export function toggleReelLike(
  reelId: string,
  accountUsername?: string | null
): { likes: number; likedByCurrentUser: boolean } | null {
  const row = db.prepare(`SELECT username, media_url, likes, liked_by_current_user FROM reels WHERE id = ?`).get(reelId) as
    | { username: string; media_url: string; likes: number; liked_by_current_user: number }
    | undefined;
  if (!row || !canViewCreatorContent(row.username, accountUsername)) return null;

  const userKey = accountUsername || 'guest';
  const existingState = db
    .prepare(`SELECT liked FROM user_reel_likes WHERE account_username = ? AND reel_id = ?`)
    .get(userKey, reelId) as { liked: number } | undefined;

  const liked = !(existingState ? Boolean(existingState.liked) : false);
  const likes = Math.max(0, row.likes + (liked ? 1 : -1));
  db.prepare(
    `INSERT INTO user_reel_likes (account_username, reel_id, liked)
     VALUES (?, ?, ?)
     ON CONFLICT(account_username, reel_id) DO UPDATE SET liked = excluded.liked`
  ).run(userKey, reelId, liked ? 1 : 0);

  db.prepare(`UPDATE reels SET liked_by_current_user = ?, likes = ? WHERE id = ?`).run(liked ? 1 : 0, likes, reelId);

  if (accountUsername) {
    if (liked) {
      createNotificationRecord({
        recipientUsername: row.username,
        actorUsername: accountUsername,
        type: 'like',
        text: 'liked your reel.',
        postImage: row.media_url,
        reelId
      });
    } else {
      removeNotificationRecord({
        recipientUsername: row.username,
        actorUsername: accountUsername,
        type: 'like',
        reelId
      });
    }
  }

  return { likes, likedByCurrentUser: liked };
}

export function addChatMessage(
  chatId: string,
  payload: {
    id?: string;
    text: string;
    sender: 'me' | 'them';
    timestamp?: string;
    type?: 'text' | 'snap' | 'call';
    snapImageUrl?: string;
    snapCaption?: string;
    snapDuration?: number;
    snapStatus?: 'unopened' | 'opened' | 'replayed';
    callData?: CallAttachment;
  }
): Message | null {
  const chatRow = db.prepare(`SELECT id FROM chats WHERE id = ?`).get(chatId);
  if (!chatRow) return null;

  const maxRow = db
    .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM messages WHERE chat_id = ?`)
    .get(chatId) as { max_order: number };
  const id = payload.id || `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const timestamp =
    payload.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const seen = payload.sender === 'me' ? 0 : 1;
  const callDataJson = payload.callData ? JSON.stringify(payload.callData) : null;

  db.prepare(
    `INSERT INTO messages (
      id, chat_id, text, sender, timestamp, type, snap_image_url, snap_caption,
      snap_duration, snap_status, call_data_json, saved, seen, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    chatId,
    payload.text,
    payload.sender,
    timestamp,
    payload.type || 'text',
    payload.snapImageUrl || null,
    payload.snapCaption || null,
    payload.snapDuration ?? null,
    payload.snapStatus || null,
    callDataJson,
    seen,
    maxRow.max_order + 1
  );

  return {
    id,
    text: payload.text,
    sender: payload.sender,
    timestamp,
    type: payload.type || 'text',
    snapImageUrl: payload.snapImageUrl,
    snapCaption: payload.snapCaption,
    snapDuration: payload.snapDuration,
    snapStatus: payload.snapStatus,
    callData: payload.callData,
    saved: false,
    seen: Boolean(seen)
  };
}

export function formatCallDurationLabel(durationSec?: number): string {
  const secs = Math.max(0, Math.floor(durationSec || 0));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function recordChatCallEvent(payload: {
  callId: string;
  chatId?: string;
  targetUsername: string;
  callerUsername: string;
  mode: 'audio' | 'video';
  status: 'ringing' | 'answered' | 'missed' | 'declined' | 'ended';
  durationSec?: number;
  sender?: 'me' | 'them';
}): { chatId: string; message: Message } | null {
  const cleanTarget = payload.targetUsername.trim().replace(/^@+/, '');
  if (!cleanTarget) return null;

  let chatRow = payload.chatId
    ? (db.prepare(`SELECT id, username FROM chats WHERE id = ? LIMIT 1`).get(payload.chatId) as
        | { id: string; username: string }
        | undefined)
    : undefined;

  if (!chatRow) {
    chatRow = db
      .prepare(`SELECT id, username FROM chats WHERE LOWER(username) = LOWER(?) LIMIT 1`)
      .get(cleanTarget) as { id: string; username: string } | undefined;
  }

  if (!chatRow) {
    const accRow = db
      .prepare(`SELECT username, avatar FROM accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
      .get(cleanTarget) as { username: string; avatar: string } | undefined;
    const connRow = db
      .prepare(`SELECT username, avatar FROM connections WHERE LOWER(username) = LOWER(?) LIMIT 1`)
      .get(cleanTarget) as { username: string; avatar: string } | undefined;
    const maxChatOrder = db
      .prepare(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM chats`)
      .get() as { max_order: number };
    const newChatId = `ch_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const resolvedUsername = accRow?.username || connRow?.username || cleanTarget;
    const resolvedAvatar = accRow?.avatar || connRow?.avatar || '';
    db.prepare(
      `INSERT INTO chats (id, username, user_avatar, online, typing, sort_order)
       VALUES (?, ?, ?, 1, 0, ?)`
    ).run(newChatId, resolvedUsername, resolvedAvatar, maxChatOrder.max_order + 1);
    chatRow = { id: newChatId, username: resolvedUsername };
  }

  const stableMsgId = `call_${payload.callId}`;
  const existing = db
    .prepare(`SELECT id FROM messages WHERE id = ? AND chat_id = ? LIMIT 1`)
    .get(stableMsgId, chatRow.id);
  if (existing) {
    return null;
  }

  const labelType = payload.mode === 'video' ? 'Video call' : 'Voice call';
  const summaryText =
    payload.status === 'ended' || payload.status === 'answered'
      ? `${labelType} · ${formatCallDurationLabel(payload.durationSec)}`
      : payload.status === 'declined'
        ? `${labelType} declined`
        : `Missed ${labelType.toLowerCase()}`;

  const callData: CallAttachment = {
    callId: payload.callId,
    mode: payload.mode,
    status: payload.status,
    durationSec: payload.durationSec,
    callerUsername: payload.callerUsername
  };

  const msg = addChatMessage(chatRow.id, {
    id: stableMsgId,
    text: summaryText,
    sender: payload.sender || 'me',
    type: 'call',
    callData
  });

  if (!msg) return null;
  return { chatId: chatRow.id, message: msg };
}

export function toggleMessageSave(chatId: string, msgId: string): { saved: boolean } | null {
  const row = db
    .prepare(`SELECT saved FROM messages WHERE id = ? AND chat_id = ?`)
    .get(msgId, chatId) as { saved: number } | undefined;
  if (!row) return null;
  const saved = !row.saved;
  db.prepare(`UPDATE messages SET saved = ? WHERE id = ? AND chat_id = ?`).run(saved ? 1 : 0, msgId, chatId);
  return { saved };
}

export function updateSnapStatus(
  chatId: string,
  msgId: string,
  nextStatus: 'opened' | 'replayed'
): { snapStatus: 'opened' | 'replayed' } | null {
  const row = db.prepare(`SELECT id FROM messages WHERE id = ? AND chat_id = ?`).get(msgId, chatId);
  if (!row) return null;
  db.prepare(`UPDATE messages SET snap_status = ? WHERE id = ? AND chat_id = ?`).run(nextStatus, msgId, chatId);
  return { snapStatus: nextStatus };
}

export function clearUnsavedMessages(chatId: string) {
  db.prepare(
    `DELETE FROM messages
     WHERE chat_id = ? AND saved = 0 AND NOT (type = 'snap' AND snap_status = 'unopened')`
  ).run(chatId);
}

export function markOutgoingMessagesSeen(chatId: string) {
  db.prepare(`UPDATE messages SET seen = 1 WHERE chat_id = ? AND sender = 'me' AND seen = 0`).run(chatId);
}

function upsertConnectionFollowing(
  accountUsername: string,
  target: { username: string; fullName?: string; avatar?: string; isPrivate?: boolean },
  isFollowing: boolean
): FollowConnection {
  const existing = db
    .prepare(`SELECT * FROM connections WHERE account_username = ? AND LOWER(username) = LOWER(?)`)
    .get(accountUsername, target.username) as Record<string, any> | undefined;

  if (existing) {
    db.prepare(`UPDATE connections SET is_following = ? WHERE id = ?`).run(isFollowing ? 1 : 0, String(existing.id));
    return {
      id: String(existing.id),
      username: String(existing.username),
      fullName: String(existing.full_name || existing.username),
      avatar: String(existing.avatar || ''),
      isFollower: Boolean(existing.is_follower),
      isFollowing,
      isPrivate: Boolean(existing.is_private)
    };
  }

  const minOrderRow = db
    .prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM connections WHERE account_username = ?`)
    .get(accountUsername) as { min_order: number };
  const id = `conn_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  db.prepare(
    `INSERT INTO connections (
      id, account_username, username, full_name, avatar, is_follower, is_following, is_private, sort_order
    ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`
  ).run(
    id,
    accountUsername,
    target.username,
    target.fullName || target.username,
    target.avatar || '',
    isFollowing ? 1 : 0,
    target.isPrivate ? 1 : 0,
    minOrderRow.min_order - 1
  );

  return {
    id,
    username: target.username,
    fullName: target.fullName || target.username,
    avatar: target.avatar || '',
    isFollower: false,
    isFollowing,
    isPrivate: Boolean(target.isPrivate)
  };
}

export function toggleFollowConnection(
  accountId: string,
  accountUsername: string,
  target: { username: string; fullName?: string; avatar?: string; isPrivate?: boolean }
): { connection: FollowConnection; followingCount: number } | null {
  const accRow = db.prepare(`SELECT following_count FROM accounts WHERE id = ?`).get(accountId) as
    | { following_count: number }
    | undefined;
  if (!accRow) return null;

  const existing = db
    .prepare(`SELECT * FROM connections WHERE account_username = ? AND LOWER(username) = LOWER(?)`)
    .get(accountUsername, target.username) as Record<string, any> | undefined;

  const nextFollowing = existing ? !Boolean(existing.is_following) : true;
  const delta = nextFollowing ? 1 : -1;

  const connection = upsertConnectionFollowing(accountUsername, target, nextFollowing);
  db.prepare(`UPDATE accounts SET following_count = MAX(0, following_count + ?) WHERE id = ?`).run(delta, accountId);
  if (target.username.toLowerCase() !== accountUsername.toLowerCase()) {
    db.prepare(`UPDATE accounts SET followers_count = MAX(0, followers_count + ?) WHERE LOWER(username) = LOWER(?)`).run(
      delta,
      target.username
    );
  }

  const userKey = accountUsername;
  db.prepare(
    `INSERT INTO user_follow_targets (account_username, target_type, target_id, followed)
     SELECT ?, 'suggestion', id, ? FROM suggestions WHERE LOWER(username) = LOWER(?)
     ON CONFLICT(account_username, target_type, target_id) DO UPDATE SET followed = excluded.followed`
  ).run(userKey, nextFollowing ? 1 : 0, target.username);
  db.prepare(
    `INSERT INTO user_follow_targets (account_username, target_type, target_id, followed)
     SELECT ?, 'notification', id, ? FROM notifications WHERE type = 'follow' AND LOWER(username) = LOWER(?)
     ON CONFLICT(account_username, target_type, target_id) DO UPDATE SET followed = excluded.followed`
  ).run(userKey, nextFollowing ? 1 : 0, target.username);

  if (nextFollowing) {
    createNotificationRecord({
      recipientUsername: target.username,
      actorUsername: accountUsername,
      type: 'follow',
      text: 'started following you.'
    });
  } else {
    removeNotificationRecord({
      recipientUsername: target.username,
      actorUsername: accountUsername,
      type: 'follow'
    });
  }

  const updatedAcc = db.prepare(`SELECT following_count FROM accounts WHERE id = ?`).get(accountId) as {
    following_count: number;
  };
  return {
    connection,
    followingCount: Number(updatedAcc.following_count || 0)
  };
}

export function removeFollowerConnection(
  accountId: string,
  accountUsername: string,
  targetUsername: string
): { removed: boolean; followersCount: number; connection: FollowConnection | null } | null {
  const accRow = db.prepare(`SELECT followers_count FROM accounts WHERE id = ?`).get(accountId) as
    | { followers_count: number }
    | undefined;
  if (!accRow) return null;

  const existing = db
    .prepare(`SELECT * FROM connections WHERE account_username = ? AND LOWER(username) = LOWER(?)`)
    .get(accountUsername, targetUsername) as Record<string, any> | undefined;

  if (!existing || !existing.is_follower) {
    return {
      removed: false,
      followersCount: Number(accRow.followers_count || 0),
      connection: existing
        ? {
            id: String(existing.id),
            username: String(existing.username),
            fullName: String(existing.full_name || existing.username),
            avatar: String(existing.avatar || ''),
            isFollower: false,
            isFollowing: Boolean(existing.is_following),
            isPrivate: Boolean(existing.is_private)
          }
        : null
    };
  }

  const stillFollowing = Boolean(existing.is_following);
  if (stillFollowing) {
    db.prepare(`UPDATE connections SET is_follower = 0 WHERE id = ?`).run(String(existing.id));
  } else {
    db.prepare(`DELETE FROM connections WHERE id = ?`).run(String(existing.id));
  }

  db.prepare(`UPDATE accounts SET followers_count = MAX(0, followers_count - 1) WHERE id = ?`).run(accountId);
  const updatedAcc = db.prepare(`SELECT followers_count FROM accounts WHERE id = ?`).get(accountId) as {
    followers_count: number;
  };

  return {
    removed: true,
    followersCount: Number(updatedAcc.followers_count || 0),
    connection: stillFollowing
      ? {
          id: String(existing.id),
          username: String(existing.username),
          fullName: String(existing.full_name || existing.username),
          avatar: String(existing.avatar || ''),
          isFollower: false,
          isFollowing: true,
          isPrivate: Boolean(existing.is_private)
        }
      : null
  };
}

export function toggleNotificationFollow(
  notifId: string,
  accountId?: string,
  accountUsername?: string
): { isFollowingBack: boolean; delta: number; connection?: FollowConnection } | null {
  const row = db
    .prepare(`SELECT username, user_avatar, is_following_back, recipient_username FROM notifications WHERE id = ?`)
    .get(notifId) as
    | { username: string; user_avatar: string; is_following_back: number; recipient_username: string | null }
    | undefined;
  if (!row) return null;
  if (
    accountUsername &&
    row.recipient_username &&
    String(row.recipient_username).toLowerCase() !== accountUsername.toLowerCase()
  ) {
    return null;
  }

  const userKey = accountUsername || 'guest';
  const existingFollow = db
    .prepare(`SELECT followed FROM user_follow_targets WHERE account_username = ? AND target_type = 'notification' AND target_id = ?`)
    .get(userKey, notifId) as { followed: number } | undefined;
  const isFollowingBack = !(existingFollow ? Boolean(existingFollow.followed) : false);
  const delta = isFollowingBack ? 1 : -1;

  db.prepare(
    `INSERT INTO user_follow_targets (account_username, target_type, target_id, followed)
     VALUES (?, 'notification', ?, ?)
     ON CONFLICT(account_username, target_type, target_id) DO UPDATE SET followed = excluded.followed`
  ).run(userKey, notifId, isFollowingBack ? 1 : 0);
  db.prepare(`UPDATE notifications SET is_following_back = ? WHERE id = ?`).run(isFollowingBack ? 1 : 0, notifId);
  if (accountId) {
    db.prepare(`UPDATE accounts SET following_count = MAX(0, following_count + ?) WHERE id = ?`).run(delta, accountId);
  }
  let connection: FollowConnection | undefined;
  if (accountUsername) {
    connection = upsertConnectionFollowing(
      accountUsername,
      { username: String(row.username), avatar: String(row.user_avatar || '') },
      isFollowingBack
    );
    if (String(row.username).toLowerCase() !== accountUsername.toLowerCase()) {
      db.prepare(`UPDATE accounts SET followers_count = MAX(0, followers_count + ?) WHERE LOWER(username) = LOWER(?)`).run(
        delta,
        String(row.username)
      );
      if (isFollowingBack) {
        createNotificationRecord({
          recipientUsername: String(row.username),
          actorUsername: accountUsername,
          type: 'follow',
          text: 'started following you.'
        });
      } else {
        removeNotificationRecord({
          recipientUsername: String(row.username),
          actorUsername: accountUsername,
          type: 'follow'
        });
      }
    }
  }
  return { isFollowingBack, delta, connection };
}

export function toggleSuggestionFollow(
  suggestionId: string,
  accountId?: string,
  accountUsername?: string
): { followed: boolean; delta: number; connection?: FollowConnection } | null {
  const row = db
    .prepare(`SELECT username, avatar, followed FROM suggestions WHERE id = ?`)
    .get(suggestionId) as { username: string; avatar: string; followed: number } | undefined;
  if (!row) return null;

  const userKey = accountUsername || 'guest';
  const existingFollow = db
    .prepare(`SELECT followed FROM user_follow_targets WHERE account_username = ? AND target_type = 'suggestion' AND target_id = ?`)
    .get(userKey, suggestionId) as { followed: number } | undefined;
  const followed = !(existingFollow ? Boolean(existingFollow.followed) : false);
  const delta = followed ? 1 : -1;

  db.prepare(
    `INSERT INTO user_follow_targets (account_username, target_type, target_id, followed)
     VALUES (?, 'suggestion', ?, ?)
     ON CONFLICT(account_username, target_type, target_id) DO UPDATE SET followed = excluded.followed`
  ).run(userKey, suggestionId, followed ? 1 : 0);
  db.prepare(`UPDATE suggestions SET followed = ? WHERE id = ?`).run(followed ? 1 : 0, suggestionId);
  if (accountId) {
    db.prepare(`UPDATE accounts SET following_count = MAX(0, following_count + ?) WHERE id = ?`).run(delta, accountId);
  }
  let connection: FollowConnection | undefined;
  if (accountUsername) {
    connection = upsertConnectionFollowing(
      accountUsername,
      { username: String(row.username), avatar: String(row.avatar || '') },
      followed
    );
    if (String(row.username).toLowerCase() !== accountUsername.toLowerCase()) {
      db.prepare(`UPDATE accounts SET followers_count = MAX(0, followers_count + ?) WHERE LOWER(username) = LOWER(?)`).run(
        delta,
        String(row.username)
      );
      if (followed) {
        createNotificationRecord({
          recipientUsername: String(row.username),
          actorUsername: accountUsername,
          type: 'follow',
          text: 'started following you.'
        });
      } else {
        removeNotificationRecord({
          recipientUsername: String(row.username),
          actorUsername: accountUsername,
          type: 'follow'
        });
      }
    }
  }
  return { followed, delta, connection };
}

export function saveHighlight(
  accountUsername: string,
  payload: { id?: string; title: string; coverUrl: string; storyIds: string[]; mediaUrls: string[] }
): StoryHighlight | null {
  const ownedStoryRows = db
    .prepare(`SELECT id FROM stories WHERE LOWER(username) = LOWER(?)`)
    .all(accountUsername) as Array<{ id: string }>;
  const ownedStoryIds = new Set(ownedStoryRows.map((row) => String(row.id)));
  const safeStoryIds = payload.storyIds.filter((sid) => ownedStoryIds.has(sid));

  if (payload.id) {
    const existing = db
      .prepare(`SELECT * FROM highlights WHERE id = ? AND account_username = ?`)
      .get(payload.id, accountUsername) as Record<string, any> | undefined;
    if (!existing) return null;
    db.prepare(
      `UPDATE highlights SET title = ?, cover_url = ?, story_ids = ?, media_urls = ?
       WHERE id = ? AND account_username = ?`
    ).run(
      payload.title,
      payload.coverUrl,
      JSON.stringify(safeStoryIds),
      JSON.stringify(payload.mediaUrls),
      payload.id,
      accountUsername
    );
    return {
      id: payload.id,
      title: payload.title,
      coverUrl: payload.coverUrl,
      storyIds: safeStoryIds,
      mediaUrls: payload.mediaUrls,
      createdAt: String(existing.created_at)
    };
  }

  if (safeStoryIds.length === 0) {
    return null;
  }

  const minRow = db
    .prepare(`SELECT COALESCE(MIN(sort_order), 1) AS min_order FROM highlights WHERE account_username = ?`)
    .get(accountUsername) as { min_order: number };
  const id = `hl_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const createdAt = 'Just now';

  db.prepare(
    `INSERT INTO highlights (id, account_username, title, cover_url, story_ids, media_urls, created_at, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    accountUsername,
    payload.title,
    payload.coverUrl,
    JSON.stringify(safeStoryIds),
    JSON.stringify([]),
    createdAt,
    minRow.min_order - 1
  );

  return {
    id,
    title: payload.title,
    coverUrl: payload.coverUrl,
    storyIds: safeStoryIds,
    mediaUrls: [],
    createdAt
  };
}

export function deleteHighlight(highlightId: string, accountUsername: string): boolean {
  const result = db
    .prepare(`DELETE FROM highlights WHERE id = ? AND account_username = ?`)
    .run(highlightId, accountUsername);
  return result.changes > 0;
}

export const APP_OWNER_NAME = 'Mohan Sawant';
export const APP_OWNER_EMAIL = 'sawantpatil16@gmail.com';
export const APP_OWNER_USERNAME = 'm.s.patil_96k';

export function isOwnerAccountUsername(username?: string | null): boolean {
  return Boolean(username && username.trim().toLowerCase() === APP_OWNER_USERNAME);
}

function isOwnerEnvPasscodeConfigured(): boolean {
  return Boolean(process.env.OWNER_PASSCODE && process.env.OWNER_PASSCODE.trim().length > 0);
}

function timingSafeComparePlaintext(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function verifyOwnerToken(ownerToken?: string | null): boolean {
  if (!ownerToken) return false;
  const row = db
    .prepare(`SELECT token, owner_email FROM owner_sessions WHERE token = ?`)
    .get(ownerToken) as { token: string; owner_email: string } | undefined;
  if (!row) return false;
  return String(row.owner_email).toLowerCase() === APP_OWNER_EMAIL;
}

export function getOwnerVaultStatus(ownerToken?: string | null): OwnerVaultStatus {
  const vaultRow = db
    .prepare(`SELECT id FROM owner_vault WHERE id = 1`)
    .get() as { id: number } | undefined;
  const usingEnvPasscode = isOwnerEnvPasscodeConfigured();
  return {
    ownerName: APP_OWNER_NAME,
    ownerEmail: APP_OWNER_EMAIL,
    isClaimed: usingEnvPasscode || Boolean(vaultRow),
    isUnlocked: verifyOwnerToken(ownerToken),
    usingEnvPasscode
  };
}

export function claimOwnerVault(
  email: string,
  passcode: string
): { ok: boolean; status?: number; error?: string; ownerToken?: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail !== APP_OWNER_EMAIL) {
    return {
      ok: false,
      status: 403,
      error: `Access restricted: Only app owner ${APP_OWNER_NAME} (${APP_OWNER_EMAIL}) can claim owner access.`
    };
  }
  if (isOwnerEnvPasscodeConfigured()) {
    return {
      ok: false,
      status: 409,
      error: 'Owner passcode is already configured via server environment.'
    };
  }
  if (passcode.length < 6) {
    return {
      ok: false,
      status: 400,
      error: 'Owner passcode must be at least 6 characters.'
    };
  }

  const passcodeHash = hashPassword(passcode);
  const insertResult = db
    .prepare(
      `INSERT OR IGNORE INTO owner_vault (id, owner_name, owner_email, passcode_hash, claimed_at)
       VALUES (1, ?, ?, ?, ?)`
    )
    .run(APP_OWNER_NAME, APP_OWNER_EMAIL, passcodeHash, new Date().toISOString());

  if (insertResult.changes === 0) {
    return {
      ok: false,
      status: 409,
      error: 'Owner access has already been claimed. Please sign in with your owner passcode.'
    };
  }

  const ownerToken = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO owner_sessions (token, owner_email, created_at) VALUES (?, ?, ?)`).run(
    ownerToken,
    APP_OWNER_EMAIL,
    new Date().toISOString()
  );

  return { ok: true, ownerToken };
}

export function unlockOwnerVault(
  email: string,
  passcode: string
): { ok: boolean; status?: number; error?: string; ownerToken?: string } {
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail !== APP_OWNER_EMAIL) {
    return {
      ok: false,
      status: 403,
      error: `Access denied: Database data access is restricted exclusively to app owner ${APP_OWNER_NAME}.`
    };
  }

  const envPasscode = process.env.OWNER_PASSCODE?.trim();
  if (envPasscode && envPasscode.length > 0) {
    if (!timingSafeComparePlaintext(passcode, envPasscode)) {
      return { ok: false, status: 401, error: 'Incorrect owner passcode.' };
    }
  } else {
    const vaultRow = db
      .prepare(`SELECT passcode_hash FROM owner_vault WHERE id = 1`)
      .get() as { passcode_hash: string } | undefined;
    if (!vaultRow) {
      return {
        ok: false,
        status: 409,
        error: 'Owner access is not set up yet. Complete first-time owner setup first.'
      };
    }
    if (!verifyPassword(passcode, String(vaultRow.passcode_hash))) {
      return { ok: false, status: 401, error: 'Incorrect owner passcode.' };
    }
  }

  const ownerToken = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT INTO owner_sessions (token, owner_email, created_at) VALUES (?, ?, ?)`).run(
    ownerToken,
    APP_OWNER_EMAIL,
    new Date().toISOString()
  );
  return { ok: true, ownerToken };
}

export function revokeOwnerSession(ownerToken?: string | null) {
  if (!ownerToken) return;
  db.prepare(`DELETE FROM owner_sessions WHERE token = ?`).run(ownerToken);
}

function listOwnerUsers(): OwnerUserRecord[] {
  const rows = db
    .prepare(
      `SELECT id, avatar, full_name, bio, mobile_number, username,
              (CASE WHEN LENGTH(password_hash) > 0 THEN 1 ELSE 0 END) AS has_password,
              email, is_private, mobile_verified, dark_mode,
              posts_count, followers_count, following_count, created_at
       FROM accounts
       ORDER BY rowid DESC`
    )
    .all() as Array<Record<string, any>>;

  return rows.map((r) => {
    const isPrivate = Boolean(r.is_private);
    return {
      id: String(r.id),
      avatar: String(r.avatar || ''),
      fullName: String(r.full_name || r.username),
      bio: String(r.bio || ''),
      mobileNumber: String(r.mobile_number || ''),
      username: String(r.username),
      passwordStatus: r.has_password ? 'Protected (scrypt)' : 'Not set',
      email: String(r.email || ''),
      accountPrivacy: isPrivate ? 'Private' : 'Public',
      mobileVerified: Boolean(r.mobile_verified),
      isPrivate,
      darkMode: Boolean(r.dark_mode),
      postsCount: Number(r.posts_count || 0),
      followersCount: Number(r.followers_count || 0),
      followingCount: Number(r.following_count || 0),
      createdAt: String(r.created_at || '')
    };
  });
}

function listOwnerPosts(): OwnerPostRecord[] {
  const rows = db
    .prepare(
      `SELECT p.id, p.username, p.user_avatar, p.user_location, p.image_url, p.media_type,
              p.caption, p.likes, p.timestamp,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comments_count
       FROM posts p
       ORDER BY p.sort_order ASC, p.rowid DESC`
    )
    .all() as Array<Record<string, any>>;

  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    userAvatar: String(r.user_avatar || ''),
    userLocation: r.user_location ? String(r.user_location) : undefined,
    imageUrl: String(r.image_url || ''),
    mediaType: r.media_type === 'video' ? 'video' : 'image',
    caption: String(r.caption || ''),
    likes: Number(r.likes || 0),
    commentsCount: Number(r.comments_count || 0),
    timestamp: String(r.timestamp || '')
  }));
}

function listOwnerReels(): OwnerReelRecord[] {
  const rows = db
    .prepare(
      `SELECT id, username, user_avatar, media_url, caption, likes, comments_count, music_track
       FROM reels
       ORDER BY sort_order ASC, rowid DESC`
    )
    .all() as Array<Record<string, any>>;

  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    userAvatar: String(r.user_avatar || ''),
    mediaUrl: String(r.media_url || ''),
    caption: String(r.caption || ''),
    likes: Number(r.likes || 0),
    commentsCount: Number(r.comments_count || 0),
    musicTrack: String(r.music_track || '')
  }));
}

function listOwnerStories(): OwnerStoryRecord[] {
  const rows = db
    .prepare(
      `SELECT id, username, full_name, user_avatar, media_url, media_type, caption, audience, timestamp
       FROM stories
       ORDER BY sort_order ASC, rowid DESC`
    )
    .all() as Array<Record<string, any>>;

  return rows.map((r) => ({
    id: String(r.id),
    username: String(r.username),
    fullName: r.full_name ? String(r.full_name) : undefined,
    userAvatar: String(r.user_avatar || ''),
    mediaUrl: String(r.media_url || ''),
    mediaType:
      r.media_type === 'video' || r.media_type === 'gradient' ? r.media_type : 'image',
    caption: r.caption ? String(r.caption) : undefined,
    audience: r.audience === 'close_friends' ? 'close_friends' : 'everyone',
    timestamp: String(r.timestamp || '')
  }));
}

export function storeOwnerProfileData(
  username: string,
  updates: { avatar?: string; bio?: string }
): { ok: true; profile: UserProfile } | { ok: false; status: number; error: string } {
  const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();
  if (!cleanUsername) {
    return { ok: false, status: 400, error: 'Username is required.' };
  }
  const account = db
    .prepare(`SELECT id FROM accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(cleanUsername) as { id: string } | undefined;
  if (!account) {
    return { ok: false, status: 404, error: `Account @${cleanUsername} not found.` };
  }
  const res = updateProfile(account.id, {
    avatar: updates.avatar,
    bio: updates.bio
  });
  if ('error' in res) {
    return { ok: false, status: res.status, error: res.error };
  }
  return { ok: true, profile: res.profile };
}

export function getAccountSummaryByUsername(username: string): { id: string; avatar: string } | null {
  const clean = username.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return null;
  const row = db
    .prepare(`SELECT id, avatar FROM accounts WHERE LOWER(username) = LOWER(?) LIMIT 1`)
    .get(clean) as { id: string; avatar: string } | undefined;
  return row ? { id: String(row.id), avatar: String(row.avatar || '') } : null;
}

export function getOwnerDatabaseOverview(): OwnerDatabaseOverview {
  const count = (table: string): number => {
    const row = db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number };
    return Number(row?.c || 0);
  };

  return {
    summary: {
      accountsCount: count('accounts'),
      postsCount: count('posts'),
      commentsCount: count('comments'),
      storiesCount: count('stories'),
      reelsCount: count('reels'),
      chatsCount: count('chats'),
      messagesCount: count('messages'),
      highlightsCount: count('highlights'),
      connectionsCount: count('connections')
    },
    users: listOwnerUsers(),
    posts: listOwnerPosts(),
    reels: listOwnerReels(),
    stories: listOwnerStories(),
    exportedAt: new Date().toISOString()
  };
}

export function getOwnerFullDatabaseExport() {
  const overview = getOwnerDatabaseOverview();
  return {
    owner: {
      name: APP_OWNER_NAME,
      email: APP_OWNER_EMAIL
    },
    exportedAt: overview.exportedAt,
    summary: overview.summary,
    users: overview.users.map((u) => ({
      id: u.id,
      avatar: u.avatar,
      fullName: u.fullName,
      bio: u.bio,
      mobileNumber: u.mobileNumber,
      username: u.username,
      password: u.passwordStatus,
      email: u.email,
      accountPrivacy: u.accountPrivacy,
      mobileVerified: u.mobileVerified,
      postsCount: u.postsCount,
      followersCount: u.followersCount,
      followingCount: u.followingCount,
      createdAt: u.createdAt
    })),
    posts: overview.posts,
    stories: overview.stories,
    reels: overview.reels,
    chats: listChats(),
    highlights: db.prepare(`SELECT * FROM highlights ORDER BY rowid DESC`).all(),
    connections: db.prepare(`SELECT * FROM connections ORDER BY rowid DESC`).all()
  };
}

export function getPublicUserProfile(
  targetUsername: string,
  viewerUsername?: string | null
): VisitedUserProfileData | null {
  const cleanTarget = targetUsername.trim().replace(/^@+/, '').toLowerCase();
  if (!cleanTarget) return null;

  const accountRow = db
    .prepare(
      `SELECT username, full_name, avatar, bio, website, is_private, posts_count, followers_count, following_count
       FROM accounts
       WHERE LOWER(username) = ?
       LIMIT 1`
    )
    .get(cleanTarget) as Record<string, any> | undefined;

  const connRow = db
    .prepare(
      `SELECT username, full_name, avatar, is_private
       FROM connections
       WHERE LOWER(username) = ?
       LIMIT 1`
    )
    .get(cleanTarget) as Record<string, any> | undefined;

  const suggestionRow = db
    .prepare(`SELECT username, avatar, relation FROM suggestions WHERE LOWER(username) = ? LIMIT 1`)
    .get(cleanTarget) as Record<string, any> | undefined;

  const notifRow = db
    .prepare(`SELECT username, user_avatar FROM notifications WHERE LOWER(username) = ? LIMIT 1`)
    .get(cleanTarget) as Record<string, any> | undefined;

  const chatRow = db
    .prepare(`SELECT username, user_avatar FROM chats WHERE LOWER(username) = ? LIMIT 1`)
    .get(cleanTarget) as Record<string, any> | undefined;

  const commentRow = db
    .prepare(`SELECT username, user_avatar FROM comments WHERE LOWER(username) = ? LIMIT 1`)
    .get(cleanTarget) as Record<string, any> | undefined;

  const allPosts = listPosts(viewerUsername, { scopeToNetwork: false });
  const matchingPosts = allPosts.filter((p) => p.username.toLowerCase() === cleanTarget);

  const allReels = listReels(viewerUsername, { scopeToNetwork: false });
  const matchingReels = allReels.filter((r) => r.username.toLowerCase() === cleanTarget);

  const allStories = listStories(viewerUsername);
  const matchingStories = allStories.filter((s) => s.username.toLowerCase() === cleanTarget);

  if (
    !accountRow &&
    !connRow &&
    !suggestionRow &&
    !notifRow &&
    !chatRow &&
    !commentRow &&
    matchingPosts.length === 0 &&
    matchingReels.length === 0 &&
    matchingStories.length === 0
  ) {
    return null;
  }

  const resolvedUsername = String(
    accountRow?.username ||
      matchingPosts[0]?.username ||
      matchingStories[0]?.username ||
      matchingReels[0]?.username ||
      connRow?.username ||
      suggestionRow?.username ||
      notifRow?.username ||
      chatRow?.username ||
      commentRow?.username ||
      cleanTarget
  );

  const resolvedFullName = String(
    accountRow?.full_name ||
      connRow?.full_name ||
      matchingStories[0]?.fullName ||
      resolvedUsername
  );

  const resolvedAvatar = String(
    accountRow?.avatar ||
      matchingPosts[0]?.userAvatar ||
      matchingStories[0]?.userAvatar ||
      matchingReels[0]?.userAvatar ||
      connRow?.avatar ||
      suggestionRow?.avatar ||
      notifRow?.user_avatar ||
      chatRow?.user_avatar ||
      commentRow?.user_avatar ||
      ''
  );

  const isPrivate = accountRow
    ? Boolean(accountRow.is_private)
    : Boolean(connRow?.is_private);

  let isFollowing = false;
  let isFollower = false;
  if (viewerUsername) {
    const viewerConn = db
      .prepare(
        `SELECT is_following, is_follower
         FROM connections
         WHERE LOWER(account_username) = LOWER(?) AND LOWER(username) = ?
         LIMIT 1`
      )
      .get(viewerUsername, cleanTarget) as { is_following: number; is_follower: number } | undefined;

    if (viewerConn) {
      isFollowing = Boolean(viewerConn.is_following);
      isFollower = Boolean(viewerConn.is_follower);
    } else {
      const followTarget = db
        .prepare(
          `SELECT uft.followed
           FROM user_follow_targets uft
           LEFT JOIN suggestions s ON uft.target_type = 'suggestion' AND s.id = uft.target_id
           LEFT JOIN notifications n ON uft.target_type = 'notification' AND n.id = uft.target_id
           WHERE LOWER(uft.account_username) = LOWER(?)
             AND uft.followed = 1
             AND (LOWER(s.username) = ? OR LOWER(n.username) = ?)
           LIMIT 1`
        )
        .get(viewerUsername, cleanTarget, cleanTarget) as { followed: number } | undefined;
      if (followTarget) {
        isFollowing = true;
      }
    }
  }

  const isOwnProfile = Boolean(viewerUsername && viewerUsername.trim().toLowerCase() === cleanTarget);
  const viewerNetwork = viewerUsername ? getNetworkUsernames(viewerUsername) : null;
  const canViewContent =
    !isPrivate ||
    isFollowing ||
    isFollower ||
    isOwnProfile ||
    Boolean(viewerNetwork && viewerNetwork.has(cleanTarget));

  const userHighlights = canViewContent ? listHighlights(resolvedUsername) : [];

  const followersFromConns = db
    .prepare(`SELECT COUNT(*) AS c FROM connections WHERE LOWER(username) = ? AND is_following = 1`)
    .get(cleanTarget) as { c: number };
  const followingFromConns = db
    .prepare(`SELECT COUNT(*) AS c FROM connections WHERE LOWER(account_username) = ? AND is_following = 1`)
    .get(cleanTarget) as { c: number };

  const postsCount = accountRow
    ? Math.max(Number(accountRow.posts_count || 0), matchingPosts.length)
    : matchingPosts.length + matchingReels.length;

  const followersCount = accountRow
    ? Number(accountRow.followers_count || 0)
    : Number(followersFromConns?.c || 0) + (matchingPosts[0]?.likes ? Math.max(12, Math.floor(matchingPosts[0].likes / 4)) : 18);

  const followingCount = accountRow
    ? Number(accountRow.following_count || 0)
    : Number(followingFromConns?.c || 0) + 14;

  return {
    username: resolvedUsername,
    fullName: resolvedFullName,
    avatar: resolvedAvatar,
    bio: accountRow
      ? String(accountRow.bio || '')
      : suggestionRow?.relation
        ? String(suggestionRow.relation)
        : '',
    website: accountRow ? String(accountRow.website || '') : '',
    isPrivate,
    canViewContent,
    isFollowing,
    isFollower,
    postsCount,
    followersCount,
    followingCount,
    posts: canViewContent ? matchingPosts : [],
    reels: canViewContent ? matchingReels : [],
    stories: canViewContent ? matchingStories : [],
    highlights: userHighlights
  };
}


