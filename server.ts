import express from "express";
import http from "http";
import path from "path";
import crypto from "node:crypto";
import dotenv from "dotenv";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import {
  getBootstrapData,
  getAccountByToken,
  checkAccountAvailability,
  createAccount,
  signInAccount,
  signOutSession,
  requestPasswordReset,
  completePasswordReset,
  updateProfile,
  createPost,
  createPostFromExplore,
  sharePostToConnections,
  togglePostLike,
  togglePostSave,
  addPostComment,
  toggleCommentLike,
  createStory,
  markStoryViewed,
  getStoryViewers,
  createReel,
  shareReelToConnections,
  toggleReelLike,
  addChatMessage,
  openOrCreateDirectChat,
  toggleMessageSave,
  updateSnapStatus,
  clearUnsavedMessages,
  markOutgoingMessagesSeen,
  toggleNotificationFollow,
  toggleSuggestionFollow,
  listConnections,
  toggleFollowConnection,
  removeFollowerConnection,
  listPosts,
  listStories,
  listReels,
  listNotifications,
  markNotificationsRead,
  listSuggestions,
  saveHighlight,
  deleteHighlight,
  isSafeMediaUrl,
  isSafeStoryMedia,
  isSafeHttpUrl,
  interactWithStory,
  isOwnerAccountUsername,
  getOwnerVaultStatus,
  claimOwnerVault,
  unlockOwnerVault,
  verifyOwnerToken,
  revokeOwnerSession,
  getOwnerDatabaseOverview,
  getOwnerFullDatabaseExport,
  storeOwnerProfileData,
  getAccountSummaryByUsername,
  getPublicUserProfile,
  listPublicDirectory
} from "./server/db";

dotenv.config();

function parseCookie(req: express.Request, name: string): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function isHttpsRequest(req: express.Request): boolean {
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
  const referer = typeof req.headers.referer === "string" ? req.headers.referer : "";
  return (
    req.secure ||
    req.headers["x-forwarded-proto"] === "https" ||
    origin.startsWith("https://") ||
    referer.startsWith("https://")
  );
}

function setSessionCookies(req: express.Request, res: express.Response, token: string) {
  const https = isHttpsRequest(req);
  const cookieFlags = https
    ? "Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=2592000"
    : "Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000";
  const clearSignedOutFlags = https
    ? "Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0"
    : "Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
  res.setHeader("Set-Cookie", [
    `chatmat_session=${encodeURIComponent(token)}; ${cookieFlags}`,
    `chatmat_signed_out=; ${clearSignedOutFlags}`
  ]);
}

function clearSessionCookies(req: express.Request, res: express.Response) {
  const https = isHttpsRequest(req);
  const clearFlags = https
    ? "Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0"
    : "Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
  const signedOutFlags = https
    ? "Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=2592000"
    : "Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000";
  res.setHeader("Set-Cookie", [
    `chatmat_session=; ${clearFlags}`,
    `chatmat_signed_out=1; ${signedOutFlags}`
  ]);
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  return parseCookie(req, "chatmat_session");
}

function extractOwnerToken(req: express.Request): string | null {
  const ownerHeader = req.headers["x-owner-token"];
  if (typeof ownerHeader === "string" && ownerHeader.trim()) {
    return ownerHeader.trim();
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  return null;
}

function isSameOriginMutationAllowed(req: express.Request): boolean {
  // Requests carrying an explicit Bearer token or custom AJAX header pass CSRF verification
  if (req.headers.authorization?.startsWith("Bearer ")) return true;
  if (req.headers["x-requested-with"] || req.headers["x-owner-token"]) return true;

  // For cookie-only state-changing requests, verify Origin matches forwarded Host/Host
  const origin = req.headers.origin;
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "") as string;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const targetHost = host.split(",")[0].trim().toLowerCase();
      return originHost === targetHost;
    } catch {
      return false;
    }
  }
  return !parseCookie(req, "chatmat_session");
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  const httpServer = http.createServer(app);
  const PORT = 3000;

  // Body parser with 50mb limit for uploaded photo and video payloads
  app.use(express.json({ limit: "50mb" }));

  // CSRF check for cookie-authenticated mutations
  app.use("/api", (req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      if (!isSameOriginMutationAllowed(req)) {
        return res.status(403).json({ error: "Cross-origin mutation rejected" });
      }
    }
    next();
  });

  // Initialize Gemini SDK
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  // Bootstrap application state from SQLite
  app.get("/api/bootstrap", (req, res) => {
    try {
      const token = extractBearerToken(req);
      const signedOut =
        parseCookie(req, "chatmat_signed_out") === "1" ||
        req.headers["x-chatmat-signed-out"] === "1";
      const data = getBootstrapData(token, signedOut);
      if (data.token) {
        setSessionCookies(req, res, data.token);
      }
      res.json(data);
    } catch (err) {
      console.error("Bootstrap error:", err);
      res.status(500).json({ error: "Failed to load application data" });
    }
  });

  // Auth endpoints
  app.post("/api/auth/check-availability", (req, res) => {
    try {
      const { username, email, mobileNumber } = req.body || {};
      const result = checkAccountAvailability({ username, email, mobileNumber });
      if (!result.ok) {
        return res.status(409).json({ error: result.error });
      }
      res.json({ ok: true });
    } catch (err) {
      console.error("Availability check error:", err);
      res.status(500).json({ error: "Failed to verify account details" });
    }
  });

  app.post("/api/auth/signup", (req, res) => {
    try {
      const { fullName, username, email, mobileNumber, mobileVerified, password, avatar, isPrivate } = req.body || {};
      const cleanFullName = typeof fullName === "string" ? fullName.trim().slice(0, 80) : "";
      const cleanUsername = typeof username === "string" ? username.trim().replace(/^@+/, "") : "";
      const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      const cleanPassword = typeof password === "string" ? password : "";
      const cleanMobile = typeof mobileNumber === "string" ? mobileNumber.trim() : "";

      if (cleanUsername.length < 3 || !/^[a-z0-9._]+$/i.test(cleanUsername)) {
        return res.status(400).json({ error: "Username must be at least 3 valid characters." });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: "Please enter a valid email address." });
      }
      if (cleanMobile.replace(/\D/g, "").length < 7) {
        return res.status(400).json({ error: "Please enter a valid mobile number." });
      }
      if (cleanPassword.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
      }
      if (!isSafeMediaUrl(avatar)) {
        return res.status(400).json({ error: "Invalid profile photo format." });
      }

      const avail = checkAccountAvailability({
        username: cleanUsername,
        email: cleanEmail,
        mobileNumber: cleanMobile,
      });
      if (!avail.ok) {
        return res.status(409).json({ error: avail.error });
      }

      const created = createAccount({
        fullName: cleanFullName || cleanUsername,
        username: cleanUsername,
        email: cleanEmail,
        mobileNumber: cleanMobile,
        mobileVerified: Boolean(mobileVerified),
        password: cleanPassword,
        avatar: typeof avatar === "string" ? avatar : "",
        isPrivate: Boolean(isPrivate),
      });

      setSessionCookies(req, res, created.token);
      const uname = created.profile.username;
      res.status(201).json({
        ...created,
        posts: listPosts(uname),
        stories: listStories(uname),
        reels: listReels(uname),
        notifications: listNotifications(uname),
        suggestions: listSuggestions(uname),
        directoryUsers: listPublicDirectory(),
      });
    } catch (err: any) {
      const message = String(err?.message || "");
      if (message.startsWith("USERNAME_TAKEN:") || message.includes("UNIQUE")) {
        return res.status(409).json({
          error: "This username is already taken. Every account must have a unique username.",
        });
      }
      console.error("Signup error:", err);
      res.status(500).json({ error: "Failed to create account" });
    }
  });

  app.post("/api/auth/signin", (req, res) => {
    try {
      const { identifier, password } = req.body || {};
      if (typeof identifier !== "string" || !identifier.trim() || typeof password !== "string" || !password) {
        return res.status(400).json({ error: "Username/email/mobile and password are required." });
      }

      const result = signInAccount(identifier, password);
      if (!result.ok || !result.token || !result.profile) {
        return res.status(401).json({ error: result.error });
      }
      setSessionCookies(req, res, result.token);
      const uname = result.profile.username;
      res.json({
        token: result.token,
        profile: result.profile,
        highlights: result.highlights || [],
        connections: result.connections || [],
        posts: listPosts(uname),
        stories: listStories(uname),
        reels: listReels(uname),
        notifications: listNotifications(uname),
        suggestions: listSuggestions(uname),
        directoryUsers: listPublicDirectory(),
      });
    } catch (err) {
      console.error("Signin error:", err);
      res.status(500).json({ error: "Failed to sign in" });
    }
  });

  app.post("/api/auth/signout", (req, res) => {
    try {
      const token = extractBearerToken(req);
      const ownerToken = extractOwnerToken(req);
      signOutSession(token);
      if (ownerToken) revokeOwnerSession(ownerToken);
      clearSessionCookies(req, res);
      res.json({
        ok: true,
        posts: listPosts(null),
        stories: listStories(null),
        reels: listReels(null),
        notifications: listNotifications(null),
        suggestions: listSuggestions(null),
        directoryUsers: listPublicDirectory(),
      });
    } catch (err) {
      console.error("Signout error:", err);
      res.status(500).json({ error: "Failed to sign out" });
    }
  });

  app.post("/api/auth/forgot-password/request", (req, res) => {
    try {
      const { identifier } = req.body || {};
      if (typeof identifier !== "string" || !identifier.trim()) {
        return res.status(400).json({ error: "Enter your username, email, or mobile number." });
      }
      const result = requestPasswordReset(identifier);
      if (!result.ok || !result.resetId) {
        return res.status(result.status || 400).json({ error: result.error || "Unable to start password reset." });
      }
      res.json({
        ok: true,
        resetId: result.resetId,
        username: result.username,
        maskedTarget: result.maskedTarget,
        verificationCodePreview: result.verificationCodePreview,
      });
    } catch (err) {
      console.error("Forgot password request error:", err);
      res.status(500).json({ error: "Failed to process password reset request." });
    }
  });

  app.post("/api/auth/forgot-password/reset", (req, res) => {
    try {
      const { resetId, otp, newPassword } = req.body || {};
      if (typeof resetId !== "string" || typeof otp !== "string" || typeof newPassword !== "string") {
        return res.status(400).json({ error: "Verification code and new password are required." });
      }
      const result = completePasswordReset(resetId, otp, newPassword);
      if (!result.ok || !result.token || !result.profile) {
        return res.status(result.status || 400).json({ error: result.error || "Unable to reset password." });
      }
      setSessionCookies(req, res, result.token);
      const uname = result.profile.username;
      res.json({
        ok: true,
        token: result.token,
        profile: result.profile,
        highlights: result.highlights || [],
        connections: result.connections || [],
        posts: listPosts(uname),
        stories: listStories(uname),
        reels: listReels(uname),
        notifications: listNotifications(uname),
        suggestions: listSuggestions(uname),
        directoryUsers: listPublicDirectory(),
      });
    } catch (err) {
      console.error("Password reset error:", err);
      res.status(500).json({ error: "Failed to reset password." });
    }
  });

  // Profile update (authenticated)
  app.put("/api/profile", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { fullName, username, bio, website, avatar, isPrivate, darkMode } = req.body || {};
      if (avatar !== undefined && !isSafeMediaUrl(avatar)) {
        return res.status(400).json({ error: "Invalid profile photo format" });
      }
      const result = updateProfile(auth.id, {
        fullName: typeof fullName === "string" ? fullName.trim().slice(0, 80) : undefined,
        username: typeof username === "string" ? username : undefined,
        bio: typeof bio === "string" ? bio : undefined,
        website: typeof website === "string" ? website : undefined,
        avatar: typeof avatar === "string" ? avatar : undefined,
        isPrivate: typeof isPrivate === "boolean" ? isPrivate : undefined,
        darkMode: typeof darkMode === "boolean" ? darkMode : undefined,
      });
      if ("error" in result) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({
        profile: result.profile,
        previousUsername: result.previousUsername,
        posts: listPosts(result.profile.username),
        reels: listReels(result.profile.username),
        directoryUsers: listPublicDirectory(),
      });
    } catch (err) {
      console.error("Profile update error:", err);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Public User Profile lookup by username (respects Private account visibility)
  app.get("/api/users/:username", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const data = getPublicUserProfile(req.params.username, auth?.profile.username || null);
      if (!data) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json({ user: data });
    } catch (err) {
      console.error("Get public user profile error:", err);
      res.status(500).json({ error: "Failed to load user profile" });
    }
  });

  // Posts routes
  app.post("/api/posts", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Please sign in to share a post." });
      }
      const { imageUrl, mediaType, caption, location, tags, customFilterSettings } = req.body || {};
      if (typeof imageUrl !== "string" || !imageUrl.trim() || !isSafeMediaUrl(imageUrl)) {
        return res.status(400).json({ error: "Valid photo or video is required" });
      }
      const post = createPost({
        username: auth.profile.username,
        userAvatar: auth.profile.avatar,
        imageUrl,
        mediaType: mediaType === "video" ? "video" : "image",
        caption: typeof caption === "string" ? caption : "",
        location: typeof location === "string" ? location.trim() : undefined,
        tags: Array.isArray(tags) ? tags.map(String) : undefined,
        customFilterSettings:
          customFilterSettings && typeof customFilterSettings === "object" ? customFilterSettings : undefined,
        accountId: auth.id,
      });
      res.status(201).json({ post });
    } catch (err) {
      console.error("Create post error:", err);
      res.status(500).json({ error: "Failed to create post" });
    }
  });

  app.post("/api/posts/from-explore", (req, res) => {
    try {
      const { id, username, avatar, location, imageUrl, caption, likes, comments } = req.body || {};
      if (typeof imageUrl !== "string" || !isSafeMediaUrl(imageUrl) || !isSafeMediaUrl(avatar)) {
        return res.status(400).json({ error: "Invalid media URL" });
      }
      const post = createPostFromExplore({
        id: String(id || Date.now()),
        username: String(username || "creator"),
        avatar: typeof avatar === "string" ? avatar : "",
        location: typeof location === "string" ? location : undefined,
        imageUrl,
        caption: typeof caption === "string" ? caption : "",
        likes: Number(likes || 0),
        comments: Array.isArray(comments)
          ? comments.map((c: any) => ({ username: String(c.username || "user"), text: String(c.text || "") }))
          : [],
      });
      res.status(201).json({ post });
    } catch (err) {
      console.error("Pin explore post error:", err);
      res.status(500).json({ error: "Failed to add post from explore" });
    }
  });

  app.post("/api/posts/:id/like", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const updated = togglePostLike(req.params.id, auth?.profile.username);
      if (!updated) return res.status(404).json({ error: "Post not found" });
      res.json(updated);
    } catch (err) {
      console.error("Post like error:", err);
      res.status(500).json({ error: "Failed to toggle post like" });
    }
  });

  app.post("/api/posts/:id/save", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const updated = togglePostSave(req.params.id, auth?.profile.username);
      if (!updated) return res.status(404).json({ error: "Post not found" });
      res.json(updated);
    } catch (err) {
      console.error("Post save error:", err);
      res.status(500).json({ error: "Failed to toggle post save" });
    }
  });

  app.post("/api/posts/:id/comments", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const { text } = req.body || {};
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Comment text is required" });
      }
      const comment = addPostComment(req.params.id, {
        username: auth ? auth.profile.username : "guest",
        userAvatar: auth ? auth.profile.avatar : "",
        text: text.trim(),
      });
      if (!comment) return res.status(404).json({ error: "Post not found" });
      res.status(201).json({ comment });
    } catch (err) {
      console.error("Add comment error:", err);
      res.status(500).json({ error: "Failed to add comment" });
    }
  });

  app.post("/api/posts/:postId/comments/:commentId/like", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const updated = toggleCommentLike(req.params.postId, req.params.commentId, auth?.profile.username);
      if (!updated) return res.status(404).json({ error: "Comment not found" });
      res.json(updated);
    } catch (err) {
      console.error("Like comment error:", err);
      res.status(500).json({ error: "Failed to toggle comment like" });
    }
  });

  app.post("/api/posts/:id/share", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Please sign in to share posts with your friends." });
      }
      const { recipients, note } = req.body || {};
      if (!Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({ error: "Select at least one recipient to share this post." });
      }
      const result = sharePostToConnections(
        auth.profile.username,
        req.params.id,
        recipients.map(String),
        typeof note === "string" ? note : undefined
      );
      if ("error" in result) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({
        ok: true,
        sentCount: result.sentCount,
        chats: result.chats,
      });
    } catch (err) {
      console.error("Share post error:", err);
      res.status(500).json({ error: "Failed to share post" });
    }
  });

  // Stories routes
  app.post("/api/stories", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const {
        mediaUrl,
        mediaType,
        filter,
        caption,
        music,
        mentions,
        location,
        hashtag,
        link,
        textOverlay,
        poll,
        questionBox,
        emojiSlider,
        audience
      } = req.body || {};

      if (typeof mediaUrl !== "string" || !mediaUrl.trim() || !isSafeStoryMedia(mediaUrl)) {
        return res.status(400).json({ error: "Valid story photo, video, or gradient background is required" });
      }

      if (link && typeof link === "object" && typeof link.url === "string" && link.url.trim()) {
        if (!isSafeHttpUrl(link.url)) {
          return res.status(400).json({ error: "Link sticker URL must start with https:// or http://" });
        }
      }

      const cleanMusic =
        music && typeof music === "object" && typeof music.title === "string" && music.title.trim()
          ? {
              id: String(music.id || "trk_custom").slice(0, 40),
              title: String(music.title).trim().slice(0, 64),
              artist: String(music.artist || "Unknown Artist").trim().slice(0, 64),
              durationSec: Number(music.durationSec || 15),
              bpm: Number(music.bpm || 96),
              accentColor: String(music.accentColor || "#a855f7").slice(0, 24),
              genre: String(music.genre || "Audio").trim().slice(0, 32),
            }
          : undefined;

      const cleanTextOverlay =
        textOverlay && typeof textOverlay === "object" && typeof textOverlay.text === "string" && textOverlay.text.trim()
          ? {
              text: String(textOverlay.text).trim().slice(0, 160),
              style: (["classic", "modern", "neon", "typewriter", "strong"].includes(textOverlay.style)
                ? textOverlay.style
                : "classic") as "classic" | "modern" | "neon" | "typewriter" | "strong",
              color: typeof textOverlay.color === "string" ? textOverlay.color.slice(0, 24) : "#ffffff",
              align: (["left", "center", "right"].includes(textOverlay.align)
                ? textOverlay.align
                : "center") as "left" | "center" | "right",
              position: (["top", "middle", "bottom"].includes(textOverlay.position)
                ? textOverlay.position
                : "middle") as "top" | "middle" | "bottom",
            }
          : undefined;

      const cleanPoll =
        poll && typeof poll === "object" && typeof poll.question === "string" && poll.question.trim()
          ? {
              question: String(poll.question).trim().slice(0, 80),
              options: [
                String(poll.options?.[0] || "Yes").trim().slice(0, 28),
                String(poll.options?.[1] || "No").trim().slice(0, 28),
              ] as [string, string],
              votes: [0, 0] as [number, number],
            }
          : undefined;

      const cleanQuestionBox =
        questionBox && typeof questionBox === "object" && typeof questionBox.prompt === "string" && questionBox.prompt.trim()
          ? {
              prompt: String(questionBox.prompt).trim().slice(0, 80),
              responses: [],
            }
          : undefined;

      const cleanEmojiSlider =
        emojiSlider && typeof emojiSlider === "object" && typeof emojiSlider.prompt === "string" && emojiSlider.prompt.trim()
          ? {
              prompt: String(emojiSlider.prompt).trim().slice(0, 80),
              emoji: String(emojiSlider.emoji || "🔥").slice(0, 8),
              avgValue: 50,
              voteCount: 0,
            }
          : undefined;

      const story = createStory({
        username: auth ? auth.profile.username : "guest",
        userAvatar: auth ? auth.profile.avatar : "",
        mediaUrl,
        mediaType: mediaType === "video" || mediaType === "gradient" ? mediaType : "image",
        filter: typeof filter === "string" && filter.trim() ? filter.trim().slice(0, 24) : undefined,
        caption: typeof caption === "string" && caption.trim() ? caption.trim().slice(0, 240) : undefined,
        music: cleanMusic,
        mentions: Array.isArray(mentions) ? mentions.map(String) : undefined,
        location: typeof location === "string" && location.trim() ? location.trim() : undefined,
        hashtag: typeof hashtag === "string" && hashtag.trim() ? hashtag.trim() : undefined,
        link:
          link && typeof link === "object" && typeof link.url === "string" && link.url.trim()
            ? {
                url: link.url.trim(),
                label: typeof link.label === "string" && link.label.trim() ? link.label.trim() : "Learn More",
              }
            : undefined,
        textOverlay: cleanTextOverlay,
        poll: cleanPoll,
        questionBox: cleanQuestionBox,
        emojiSlider: cleanEmojiSlider,
        audience: audience === "close_friends" ? "close_friends" : "everyone",
      });
      res.status(201).json({ story });
    } catch (err) {
      console.error("Create story error:", err);
      res.status(500).json({ error: "Failed to create story" });
    }
  });

  app.post("/api/stories/:id/interact", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Please sign in to interact with stories." });
      }
      const { type, optionIndex, value, text } = req.body || {};
      let payload:
        | { type: "poll"; optionIndex: 0 | 1 }
        | { type: "slider"; value: number }
        | { type: "question"; text: string }
        | null = null;

      if (type === "poll" && (optionIndex === 0 || optionIndex === 1)) {
        payload = { type: "poll", optionIndex };
      } else if (type === "slider" && typeof value === "number" && Number.isFinite(value)) {
        payload = { type: "slider", value };
      } else if (type === "question" && typeof text === "string" && text.trim()) {
        payload = { type: "question", text: text.trim() };
      }

      if (!payload) {
        return res.status(400).json({ error: "Invalid story interaction payload." });
      }

      const result = interactWithStory(req.params.id, auth.profile.username, payload);
      if ("error" in result) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({ story: result.story });
    } catch (err) {
      console.error("Interact with story error:", err);
      res.status(500).json({ error: "Failed to save story interaction" });
    }
  });

  app.post("/api/stories/:id/view", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      markStoryViewed(req.params.id, auth?.profile.username);
      res.json({ ok: true });
    } catch (err) {
      console.error("View story error:", err);
      res.status(500).json({ error: "Failed to mark story viewed" });
    }
  });

  app.get("/api/stories/:id/viewers", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const result = getStoryViewers(req.params.id, auth?.profile.username || null);
      if ("error" in result) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({
        storyId: result.storyId,
        viewersCount: result.viewersCount,
        viewers: result.viewers,
      });
    } catch (err) {
      console.error("Get story viewers error:", err);
      res.status(500).json({ error: "Failed to load story viewers" });
    }
  });

  // Reels routes
  app.post("/api/reels", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Please sign in to share a reel." });
      }
      const { mediaUrl, caption, musicTrack } = req.body || {};
      if (typeof mediaUrl !== "string" || !mediaUrl.trim() || !isSafeMediaUrl(mediaUrl)) {
        return res.status(400).json({ error: "Valid reel photo or video is required" });
      }
      const reel = createReel({
        username: auth.profile.username,
        userAvatar: auth.profile.avatar,
        mediaUrl,
        caption: typeof caption === "string" ? caption.trim() : "",
        musicTrack: typeof musicTrack === "string" ? musicTrack.trim() : undefined,
      });
      res.status(201).json({ reel });
    } catch (err) {
      console.error("Create reel error:", err);
      res.status(500).json({ error: "Failed to create reel" });
    }
  });

  app.post("/api/reels/:id/like", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const updated = toggleReelLike(req.params.id, auth?.profile.username);
      if (!updated) return res.status(404).json({ error: "Reel not found" });
      res.json(updated);
    } catch (err) {
      console.error("Reel like error:", err);
      res.status(500).json({ error: "Failed to toggle reel like" });
    }
  });

  app.post("/api/reels/:id/share", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Please sign in to share reels with your friends." });
      }
      const { recipients, note } = req.body || {};
      if (!Array.isArray(recipients) || recipients.length === 0) {
        return res.status(400).json({ error: "Select at least one recipient to share this reel." });
      }
      const result = shareReelToConnections(
        auth.profile.username,
        req.params.id,
        recipients.map(String),
        typeof note === "string" ? note : undefined
      );
      if ("error" in result) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({
        ok: true,
        sentCount: result.sentCount,
        chats: result.chats,
      });
    } catch (err) {
      console.error("Share reel error:", err);
      res.status(500).json({ error: "Failed to share reel" });
    }
  });

  // Chats & Messages routes
  app.get("/api/chats/friends", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const q = typeof req.query.q === "string" ? req.query.q.trim().replace(/^@+/, "").toLowerCase() : "";
      const meLower = auth?.profile.username.toLowerCase() || "";
      const all = listPublicDirectory().filter((u) => u.username.toLowerCase() !== meLower);
      const matches = q
        ? all.filter(
            (u) =>
              u.username.toLowerCase().includes(q) ||
              (u.fullName || "").toLowerCase().includes(q)
          )
        : all;
      res.json({ friends: matches.slice(0, 40) });
    } catch (err) {
      console.error("Search chat friends error:", err);
      res.status(500).json({ error: "Failed to search friends" });
    }
  });

  app.post("/api/chats/open", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { username, avatar } = req.body || {};
      if (typeof username !== "string" || !username.trim()) {
        return res.status(400).json({ error: "Friend username is required" });
      }
      const cleanUsername = username.trim().replace(/^@+/, "");
      if (cleanUsername.toLowerCase() === auth.profile.username.toLowerCase()) {
        return res.status(400).json({ error: "Cannot open a direct chat with yourself" });
      }
      const chat = openOrCreateDirectChat(
        cleanUsername,
        typeof avatar === "string" ? avatar : undefined
      );
      if (!chat) {
        return res.status(400).json({ error: "Unable to open chat for this user" });
      }
      res.json({ chat });
    } catch (err) {
      console.error("Open direct chat error:", err);
      res.status(500).json({ error: "Failed to open chat" });
    }
  });

  app.post("/api/chats/:id/messages", (req, res) => {
    try {
      const { id, text, sender, timestamp, type, snapImageUrl, snapCaption, snapDuration, snapStatus } = req.body || {};
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Message text is required" });
      }
      if (!isSafeMediaUrl(snapImageUrl)) {
        return res.status(400).json({ error: "Invalid snap media URL" });
      }
      const message = addChatMessage(req.params.id, {
        id: typeof id === "string" ? id : undefined,
        text: text.trim(),
        sender: sender === "them" ? "them" : "me",
        timestamp: typeof timestamp === "string" ? timestamp : undefined,
        type: type === "snap" ? "snap" : "text",
        snapImageUrl: typeof snapImageUrl === "string" ? snapImageUrl : undefined,
        snapCaption: typeof snapCaption === "string" ? snapCaption : undefined,
        snapDuration: typeof snapDuration === "number" ? snapDuration : undefined,
        snapStatus:
          snapStatus === "opened" || snapStatus === "replayed" || snapStatus === "unopened"
            ? snapStatus
            : undefined,
      });
      if (!message) return res.status(404).json({ error: "Chat not found" });
      res.status(201).json({ message });
    } catch (err) {
      console.error("Add message error:", err);
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  app.post("/api/chats/:id/messages/:msgId/toggle-save", (req, res) => {
    try {
      const updated = toggleMessageSave(req.params.id, req.params.msgId);
      if (!updated) return res.status(404).json({ error: "Message not found" });
      res.json(updated);
    } catch (err) {
      console.error("Toggle save message error:", err);
      res.status(500).json({ error: "Failed to toggle save message" });
    }
  });

  app.post("/api/chats/:id/messages/:msgId/snap-status", (req, res) => {
    try {
      const nextStatus = req.body?.snapStatus === "replayed" ? "replayed" : "opened";
      const updated = updateSnapStatus(req.params.id, req.params.msgId, nextStatus);
      if (!updated) return res.status(404).json({ error: "Snap message not found" });
      res.json(updated);
    } catch (err) {
      console.error("Snap status error:", err);
      res.status(500).json({ error: "Failed to update snap status" });
    }
  });

  app.post("/api/chats/:id/clear-unsaved", (req, res) => {
    try {
      clearUnsavedMessages(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      console.error("Clear unsaved error:", err);
      res.status(500).json({ error: "Failed to clear unsaved messages" });
    }
  });

  app.post("/api/chats/:id/mark-seen", (req, res) => {
    try {
      markOutgoingMessagesSeen(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      console.error("Mark seen error:", err);
      res.status(500).json({ error: "Failed to mark messages seen" });
    }
  });

  // Connections (Followers & Following) routes
  app.get("/api/connections", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.json({ connections: [] });
      }
      res.json({ connections: listConnections(auth.profile.username) });
    } catch (err) {
      console.error("List connections error:", err);
      res.status(500).json({ error: "Failed to load followers and following" });
    }
  });

  app.post("/api/connections/toggle-follow", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { username, fullName, avatar, isPrivate } = req.body || {};
      const cleanUsername = typeof username === "string" ? username.trim().replace(/^@+/, "") : "";
      if (!cleanUsername) {
        return res.status(400).json({ error: "Username is required" });
      }
      if (avatar !== undefined && !isSafeMediaUrl(avatar)) {
        return res.status(400).json({ error: "Invalid avatar URL" });
      }
      const result = toggleFollowConnection(auth.id, auth.profile.username, {
        username: cleanUsername,
        fullName: typeof fullName === "string" ? fullName : undefined,
        avatar: typeof avatar === "string" ? avatar : undefined,
        isPrivate: typeof isPrivate === "boolean" ? isPrivate : undefined,
      });
      if (!result) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.json({
        ...result,
        posts: listPosts(auth.profile.username),
        reels: listReels(auth.profile.username),
      });
    } catch (err) {
      console.error("Toggle follow connection error:", err);
      res.status(500).json({ error: "Failed to update follow status" });
    }
  });

  app.post("/api/connections/remove-follower", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { username } = req.body || {};
      const cleanUsername = typeof username === "string" ? username.trim().replace(/^@+/, "") : "";
      if (!cleanUsername) {
        return res.status(400).json({ error: "Username is required" });
      }
      const result = removeFollowerConnection(auth.id, auth.profile.username, cleanUsername);
      if (!result) {
        return res.status(404).json({ error: "Account not found" });
      }
      res.json({
        ...result,
        posts: listPosts(auth.profile.username),
        reels: listReels(auth.profile.username),
      });
    } catch (err) {
      console.error("Remove follower error:", err);
      res.status(500).json({ error: "Failed to remove follower" });
    }
  });

  // Notifications & Suggestions routes
  app.get("/api/notifications", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const notifications = listNotifications(auth?.profile.username || null);
      res.json({ notifications });
    } catch (err) {
      console.error("List notifications error:", err);
      res.status(500).json({ error: "Failed to load notifications" });
    }
  });

  app.post("/api/notifications/mark-read", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { notificationId } = req.body || {};
      const cleanId = typeof notificationId === "string" && notificationId.trim() ? notificationId.trim() : undefined;
      const notifications = markNotificationsRead(auth.profile.username, cleanId);
      res.json({ ok: true, notifications });
    } catch (err) {
      console.error("Mark notifications read error:", err);
      res.status(500).json({ error: "Failed to mark notifications as read" });
    }
  });

  app.post("/api/notifications/:id/follow-toggle", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const updated = toggleNotificationFollow(req.params.id, auth?.id, auth?.profile.username);
      if (!updated) return res.status(404).json({ error: "Notification not found" });
      res.json({
        ...updated,
        posts: listPosts(auth?.profile.username || null),
        reels: listReels(auth?.profile.username || null),
      });
    } catch (err) {
      console.error("Notification follow toggle error:", err);
      res.status(500).json({ error: "Failed to toggle follow back" });
    }
  });

  app.post("/api/suggestions/:id/follow-toggle", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      const updated = toggleSuggestionFollow(req.params.id, auth?.id, auth?.profile.username);
      if (!updated) return res.status(404).json({ error: "Suggestion not found" });
      res.json({
        ...updated,
        posts: listPosts(auth?.profile.username || null),
        reels: listReels(auth?.profile.username || null),
      });
    } catch (err) {
      console.error("Suggestion follow toggle error:", err);
      res.status(500).json({ error: "Failed to toggle follow" });
    }
  });

  // Highlights routes (authenticated + ownership enforced)
  app.post("/api/highlights", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { id, title, coverUrl, storyIds, mediaUrls } = req.body || {};
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "Highlight title is required" });
      }
      if (typeof coverUrl !== "string" || !coverUrl.trim() || !isSafeMediaUrl(coverUrl)) {
        return res.status(400).json({ error: "Valid highlight cover is required" });
      }
      const safeMediaUrls = Array.isArray(mediaUrls)
        ? mediaUrls.filter((u): u is string => typeof u === "string" && isSafeMediaUrl(u))
        : [];
      const safeStoryIds = Array.isArray(storyIds) ? storyIds.map(String) : [];

      const isEditing = typeof id === "string" && id.trim().length > 0;
      const saved = saveHighlight(auth.profile.username, {
        id: isEditing ? id : undefined,
        title: title.trim(),
        coverUrl,
        storyIds: safeStoryIds,
        mediaUrls: isEditing ? safeMediaUrls : [],
      });
      if (!saved) {
        return res.status(isEditing ? 404 : 400).json({
          error: isEditing ? "Highlight not found" : "Select at least one of your own stories",
        });
      }
      res.json({ highlight: saved });
    } catch (err) {
      console.error("Save highlight error:", err);
      res.status(500).json({ error: "Failed to save highlight" });
    }
  });

  app.delete("/api/highlights/:id", (req, res) => {
    try {
      const auth = getAccountByToken(extractBearerToken(req));
      if (!auth) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const deleted = deleteHighlight(req.params.id, auth.profile.username);
      if (!deleted) {
        return res.status(404).json({ error: "Highlight not found" });
      }
      res.json({ ok: true });
    } catch (err) {
      console.error("Delete highlight error:", err);
      res.status(500).json({ error: "Failed to delete highlight" });
    }
  });

  // App Owner Only Data Access routes (restricted to @m.s.patil_96k / Mohan Sawant)
  function requireOwnerUserSession(req: express.Request, res: express.Response): boolean {
    const auth = getAccountByToken(extractBearerToken(req));
    if (!auth || !isOwnerAccountUsername(auth.profile.username)) {
      res.status(403).json({
        error: "Access denied: Database access is restricted exclusively to @m.s.patil_96k.",
      });
      return false;
    }
    return true;
  }

  app.get("/api/owner/status", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const ownerToken = extractOwnerToken(req);
      res.json(getOwnerVaultStatus(ownerToken));
    } catch (err) {
      console.error("Owner status error:", err);
      res.status(500).json({ error: "Failed to check owner access status" });
    }
  });

  app.post("/api/owner/claim", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const { email, passcode } = req.body || {};
      if (typeof email !== "string" || typeof passcode !== "string") {
        return res.status(400).json({ error: "Owner email and passcode are required." });
      }
      const result = claimOwnerVault(email, passcode);
      if (!result.ok) {
        return res.status(result.status || 400).json({ error: result.error });
      }
      res.status(201).json({
        ok: true,
        ownerToken: result.ownerToken,
        status: getOwnerVaultStatus(result.ownerToken),
      });
    } catch (err) {
      console.error("Owner claim error:", err);
      res.status(500).json({ error: "Failed to set up owner access" });
    }
  });

  app.post("/api/owner/unlock", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const { email, passcode } = req.body || {};
      if (typeof email !== "string" || typeof passcode !== "string") {
        return res.status(400).json({ error: "Owner email and passcode are required." });
      }
      const result = unlockOwnerVault(email, passcode);
      if (!result.ok) {
        return res.status(result.status || 401).json({ error: result.error });
      }
      res.json({
        ok: true,
        ownerToken: result.ownerToken,
        status: getOwnerVaultStatus(result.ownerToken),
      });
    } catch (err) {
      console.error("Owner unlock error:", err);
      res.status(500).json({ error: "Failed to verify owner access" });
    }
  });

  app.post("/api/owner/lock", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const ownerToken = extractOwnerToken(req);
      revokeOwnerSession(ownerToken);
      res.json({ ok: true, status: getOwnerVaultStatus(null) });
    } catch (err) {
      console.error("Owner lock error:", err);
      res.status(500).json({ error: "Failed to lock owner access" });
    }
  });

  app.get("/api/owner/database", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const ownerToken = extractOwnerToken(req);
      if (!verifyOwnerToken(ownerToken)) {
        return res.status(403).json({
          error: "Access denied: Only app owner Mohan Sawant (@m.s.patil_96k) can view users database data.",
        });
      }
      res.json(getOwnerDatabaseOverview());
    } catch (err) {
      console.error("Owner database read error:", err);
      res.status(500).json({ error: "Failed to read database overview" });
    }
  });

  app.get("/api/owner/export", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const ownerToken = extractOwnerToken(req);
      if (!verifyOwnerToken(ownerToken)) {
        return res.status(403).json({
          error: "Access denied: Only app owner Mohan Sawant (@m.s.patil_96k) can export database data.",
        });
      }
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="chatmat-owner-database.json"');
      res.json(getOwnerFullDatabaseExport());
    } catch (err) {
      console.error("Owner database export error:", err);
      res.status(500).json({ error: "Failed to export database data" });
    }
  });

  app.post("/api/owner/store", (req, res) => {
    try {
      if (!requireOwnerUserSession(req, res)) return;
      const ownerAuth = getAccountByToken(extractBearerToken(req));
      if (!ownerAuth) {
        return res.status(403).json({
          error: "Access denied: Database access is restricted exclusively to @m.s.patil_96k.",
        });
      }
      const ownerToken = extractOwnerToken(req);
      if (!verifyOwnerToken(ownerToken)) {
        return res.status(403).json({
          error: "Access denied: Only app owner Mohan Sawant (@m.s.patil_96k) can store database records.",
        });
      }

      const body = req.body || {};
      const kind = typeof body.kind === "string" ? body.kind : "";
      const targetUsername =
        typeof body.username === "string" && body.username.trim()
          ? body.username.trim().replace(/^@+/, "").toLowerCase()
          : ownerAuth.profile.username;

      if (kind === "profile") {
        const avatar = typeof body.avatar === "string" ? body.avatar.trim() : undefined;
        const bio = typeof body.bio === "string" ? body.bio : undefined;
        if (avatar !== undefined && !isSafeMediaUrl(avatar)) {
          return res.status(400).json({ error: "Invalid profile photo URL or format." });
        }
        const updated = storeOwnerProfileData(targetUsername, { avatar, bio });
        if ("error" in updated) {
          return res.status(updated.status).json({ error: updated.error });
        }
        const viewer = ownerAuth.profile.username;
        return res.json({
          ok: true,
          overview: getOwnerDatabaseOverview(),
          updatedProfile: updated.profile,
          posts: listPosts(viewer),
          stories: listStories(viewer),
          reels: listReels(viewer),
        });
      }

      const accountInfo = getAccountSummaryByUsername(targetUsername);
      const userAvatar = accountInfo ? accountInfo.avatar : "";

      if (kind === "post") {
        const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
        if (!imageUrl || !isSafeMediaUrl(imageUrl)) {
          return res.status(400).json({ error: "Valid post photo or video URL/data is required." });
        }
        createPost({
          username: targetUsername,
          userAvatar,
          imageUrl,
          mediaType: body.mediaType === "video" ? "video" : "image",
          caption: typeof body.caption === "string" ? body.caption.trim() : "",
          location: typeof body.location === "string" && body.location.trim() ? body.location.trim() : undefined,
          accountId: accountInfo?.id,
        });
      } else if (kind === "reel") {
        const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";
        if (!mediaUrl || !isSafeMediaUrl(mediaUrl)) {
          return res.status(400).json({ error: "Valid reel video or photo URL/data is required." });
        }
        createReel({
          username: targetUsername,
          userAvatar,
          mediaUrl,
          caption: typeof body.caption === "string" ? body.caption.trim() : "",
          musicTrack: typeof body.musicTrack === "string" ? body.musicTrack.trim() : undefined,
        });
      } else if (kind === "story") {
        const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";
        if (!mediaUrl || !isSafeStoryMedia(mediaUrl)) {
          return res.status(400).json({ error: "Valid story image, video, or gradient is required." });
        }
        createStory({
          username: targetUsername,
          userAvatar,
          mediaUrl,
          mediaType:
            body.mediaType === "video" || body.mediaType === "gradient" ? body.mediaType : "image",
          caption: typeof body.caption === "string" && body.caption.trim() ? body.caption.trim().slice(0, 240) : undefined,
          audience: body.audience === "close_friends" ? "close_friends" : "everyone",
        });
      } else {
        return res.status(400).json({ error: "Unsupported database record kind." });
      }

      const viewer = ownerAuth.profile.username;
      return res.status(201).json({
        ok: true,
        overview: getOwnerDatabaseOverview(),
        posts: listPosts(viewer),
        stories: listStories(viewer),
        reels: listReels(viewer),
      });
    } catch (err) {
      console.error("Owner database store error:", err);
      res.status(500).json({ error: "Failed to store record in database." });
    }
  });

  // API endpoint for chatbot assistant
  app.post("/api/chat", async (req, res) => {
    try {
      const { message } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      if (!process.env.GEMINI_API_KEY) {
        console.warn("GEMINI_API_KEY environment variable is missing.");
        return res.json({
          reply:
            "I am ready to help, but your Gemini API Key is not set up! Configure it in Settings > Secrets to unlock live AI suggestions. In the meantime, keep creating stunning art! ✨",
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: message,
        config: {
          systemInstruction:
            "You are an inspiring, smart social media assistant named Gemini Assistant inside Chatmat, a creative social photo-sharing and messaging app. Help the user craft catchy captions, brainstorm travel coordinates, suggest photographic CSS filters, or propose popular hashtags. Keep your replies friendly, creative, very conversational, and strictly under 80 words.",
        },
      });

      const reply = response.text || "I am here to spark your creativity! ✨";
      res.json({ reply });
    } catch (err: any) {
      console.error("Gemini API Error:", err);
      res.status(500).json({ error: err.message || "Failed to generate AI response" });
    }
  });

  // Google Maps Platform server-side location proxy (avoids client CORS and protects API key)
  const getMapsApiKeys = () => {
    const raw = [
      process.env.GOOGLE_MAPS_API_KEY,
      process.env.VITE_GOOGLE_MAPS_API_KEY,
      process.env.MAPS_API_KEY,
    ];
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const k of raw) {
      const cleaned = typeof k === "string" ? k.trim() : "";
      if (
        !cleaned ||
        cleaned === "MY_GOOGLE_MAPS_API_KEY" ||
        cleaned.startsWith("MY_") ||
        seen.has(cleaned)
      ) {
        continue;
      }
      seen.add(cleaned);
      keys.push(cleaned);
    }
    return keys;
  };

  const getMapsApiKey = () => getMapsApiKeys()[0] || "";

  const isMapsQuotaExceeded = (status: number, payload: any) =>
    status === 429 || payload?.error?.status === "RESOURCE_EXHAUSTED";

  interface GeoAddressComponent {
    longText?: string;
    shortText?: string;
    types?: string[];
  }

  interface GeoResultItem {
    placeId?: string;
    formattedAddress?: string;
    addressComponents?: GeoAddressComponent[];
    types?: string[];
  }

  interface NearbyPlaceOption {
    id: string;
    name: string;
    subtitle: string;
    kind: "live" | "area" | "place";
  }

  function extractAreaCandidates(results: GeoResultItem[]) {
    const pickComponent = (types: string[]) => {
      for (const r of results) {
        const comps = Array.isArray(r.addressComponents) ? r.addressComponents : [];
        for (const c of comps) {
          const cTypes = Array.isArray(c.types) ? c.types : [];
          if (types.some((t) => cTypes.includes(t)) && c.longText) {
            return c.longText;
          }
        }
      }
      return "";
    };

    const neighborhood = pickComponent([
      "neighborhood",
      "sublocality_level_1",
      "sublocality_level_2",
      "sublocality",
    ]);
    const locality = pickComponent([
      "locality",
      "postal_town",
      "administrative_area_level_3",
      "administrative_area_level_2",
    ]);
    const adminArea = pickComponent(["administrative_area_level_1"]);
    const country = pickComponent(["country"]);
    const firstFormatted = results[0]?.formattedAddress || "";

    const primaryParts = [neighborhood || locality, locality && neighborhood !== locality ? locality : adminArea].filter(Boolean);
    const liveLocationName =
      primaryParts.length > 0
        ? primaryParts.join(", ")
        : firstFormatted || "";

    const areaOptions: NearbyPlaceOption[] = [];
    if (liveLocationName) {
      areaOptions.push({
        id: "area-live",
        name: liveLocationName,
        subtitle: "Your live location",
        kind: "live",
      });
    }
    if (locality && adminArea && `${locality}, ${adminArea}` !== liveLocationName) {
      areaOptions.push({
        id: "area-city",
        name: `${locality}, ${adminArea}`,
        subtitle: country || "City",
        kind: "area",
      });
    } else if (locality && locality !== liveLocationName) {
      areaOptions.push({
        id: "area-locality",
        name: locality,
        subtitle: adminArea || country || "City",
        kind: "area",
      });
    }

    return {
      liveLocationName,
      formattedAddress: firstFormatted,
      areaOptions,
    };
  }

  interface NearbyResolutionResult {
    ok: boolean;
    status?: number;
    error?: string;
    quotaExceeded?: boolean;
    liveLocationName?: string;
    formattedAddress?: string;
    humanReadableAddress?: string;
    nearbyLocations?: NearbyPlaceOption[];
  }

  async function resolveNearbyFromCoords(
    lat: number,
    lng: number,
    mapsApiKey: string,
    radiusMeters = 1500.0
  ): Promise<NearbyResolutionResult> {
    const geocodeUrl = new URL("https://geocode.googleapis.com/v4/geocode/location");
    geocodeUrl.searchParams.append("location.latitude", String(lat));
    geocodeUrl.searchParams.append("location.longitude", String(lng));
    geocodeUrl.searchParams.append("languageCode", "en");

    const geocodeDestinationsUrl = "https://geocode.googleapis.com/v4/geocode/destinations";
    const placesNearbyUrl = "https://places.googleapis.com/v1/places:searchNearby";

    const [geoRes, destRes, placesRes] = await Promise.all([
      fetch(geocodeUrl.toString(), {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsApiKey,
          "X-Goog-FieldMask":
            "results.placeId,results.formattedAddress,results.addressComponents,results.types",
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
        },
      }),
      fetch(geocodeDestinationsUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsApiKey,
          "X-Goog-FieldMask":
            "destinations.primary,destinations.containingPlaces,destinations.landmarks",
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
        },
        body: JSON.stringify({
          locationQuery: {
            location: {
              latitude: lat,
              longitude: lng,
            },
          },
          languageCode: "en",
        }),
      }).catch(() => null),
      fetch(placesNearbyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": mapsApiKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.shortFormattedAddress,places.formattedAddress,places.primaryTypeDisplayName",
          "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
        },
        body: JSON.stringify({
          maxResultCount: 12,
          rankPreference: "DISTANCE",
          languageCode: "en",
          locationRestriction: {
            circle: {
              center: { latitude: lat, longitude: lng },
              radius: radiusMeters,
            },
          },
        }),
      }),
    ]);

    const geoData: any = await geoRes.json().catch(() => ({}));
    const destData: any = destRes ? await destRes.json().catch(() => ({})) : {};
    const placesData: any = await placesRes.json().catch(() => ({}));

    if (
      isMapsQuotaExceeded(geoRes.status, geoData) ||
      (destRes && isMapsQuotaExceeded(destRes.status, destData)) ||
      isMapsQuotaExceeded(placesRes.status, placesData)
    ) {
      return {
        ok: false,
        status: 429,
        error: "Google Maps Platform quota reached.",
        quotaExceeded: true,
      };
    }

    const geoResults: GeoResultItem[] =
      geoRes.ok && Array.isArray(geoData?.results) ? geoData.results : [];
    const extracted = extractAreaCandidates(geoResults);

    const rawPlaces: any[] =
      placesRes.ok && Array.isArray(placesData?.places) ? placesData.places : [];

    if (!geoRes.ok && !placesRes.ok) {
      return {
        ok: false,
        status: 502,
        error:
          placesData?.error?.message ||
          geoData?.error?.message ||
          "Unable to resolve nearby locations from Google Maps Platform.",
      };
    }

    const seenNames = new Set<string>();
    const nearbyLocations: NearbyPlaceOption[] = [];

    for (const opt of extracted.areaOptions) {
      const key = opt.name.trim().toLowerCase();
      if (key && !seenNames.has(key)) {
        seenNames.add(key);
        nearbyLocations.push(opt);
      }
    }

    // Add full human-readable reverse-geocoded street address if distinct
    if (extracted.formattedAddress) {
      const addrKey = extracted.formattedAddress.trim().toLowerCase();
      if (addrKey && !seenNames.has(addrKey)) {
        seenNames.add(addrKey);
        nearbyLocations.push({
          id: "geo-formatted-address",
          name: extracted.formattedAddress,
          subtitle: "Exact street address",
          kind: "area",
        });
      }
    }

    // Include nearby landmarks & containing POIs returned by Geocoding API v4 destinations
    const destItems: any[] =
      destRes && destRes.ok && Array.isArray(destData?.destinations)
        ? destData.destinations
        : [];
    for (const dest of destItems) {
      const containing = Array.isArray(dest?.containingPlaces) ? dest.containingPlaces : [];
      for (const cp of containing) {
        const name =
          typeof cp?.displayName?.text === "string" ? cp.displayName.text.trim() : "";
        if (!name) continue;
        const key = name.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        nearbyLocations.push({
          id: `geo-contain-${nearbyLocations.length}`,
          name,
          subtitle:
            typeof cp?.primaryType === "string" && cp.primaryType
              ? cp.primaryType.replace(/_/g, " ")
              : "Nearby complex / area",
          kind: "place",
        });
      }

      const landmarks = Array.isArray(dest?.landmarks) ? dest.landmarks : [];
      for (const lm of landmarks) {
        const placeObj = lm?.place || {};
        const name =
          typeof placeObj?.displayName?.text === "string"
            ? placeObj.displayName.text.trim()
            : "";
        if (!name) continue;
        const key = name.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        const relation =
          typeof lm?.relationalDescription?.text === "string"
            ? lm.relationalDescription.text.trim()
            : "";
        const typeLabel =
          typeof placeObj?.primaryType === "string"
            ? placeObj.primaryType.replace(/_/g, " ")
            : "";
        nearbyLocations.push({
          id: `geo-lm-${nearbyLocations.length}`,
          name,
          subtitle: [relation || typeLabel || "Nearby landmark", placeObj?.formattedAddress]
            .filter(Boolean)
            .join(" · "),
          kind: "place",
        });
      }
    }

    for (const place of rawPlaces) {
      const displayName =
        typeof place?.displayName?.text === "string"
          ? place.displayName.text.trim()
          : "";
      if (!displayName) continue;
      const key = displayName.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);

      const category =
        typeof place?.primaryTypeDisplayName?.text === "string"
          ? place.primaryTypeDisplayName.text.trim()
          : "";
      const shortAddr =
        typeof place?.shortFormattedAddress === "string"
          ? place.shortFormattedAddress.trim()
          : typeof place?.formattedAddress === "string"
            ? place.formattedAddress.trim()
            : "";

      nearbyLocations.push({
        id: typeof place?.id === "string" && place.id ? place.id : `place-${nearbyLocations.length}`,
        name: displayName,
        subtitle: [category, shortAddr].filter(Boolean).join(" · ") || "Nearby POI",
        kind: "place",
      });
    }

    const fallbackLive =
      extracted.liveLocationName || extracted.formattedAddress || nearbyLocations[0]?.name || "";

    return {
      ok: true,
      liveLocationName: fallbackLive,
      formattedAddress: extracted.formattedAddress,
      humanReadableAddress: extracted.formattedAddress || fallbackLive,
      nearbyLocations,
    };
  }

  function extractPublicClientIp(req: express.Request): string | null {
    const candidates: string[] = [];
    const xff = req.headers["x-forwarded-for"];
    if (typeof xff === "string") {
      candidates.push(...xff.split(",").map((s) => s.trim()));
    } else if (Array.isArray(xff)) {
      for (const item of xff) {
        candidates.push(...String(item).split(",").map((s) => s.trim()));
      }
    }
    if (req.ip) candidates.push(req.ip);

    for (const raw of candidates) {
      const ip = raw.replace(/^::ffff:/i, "").trim();
      if (!ip) continue;
      if (
        ip === "127.0.0.1" ||
        ip === "::1" ||
        ip.startsWith("10.") ||
        ip.startsWith("192.168.") ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
        ip.startsWith("fc") ||
        ip.startsWith("fd") ||
        ip.startsWith("fe80:")
      ) {
        continue;
      }
      return ip;
    }
    return null;
  }

  async function resolveNearbyOpenStreetMapFallback(
    lat: number,
    lng: number,
    radiusMeters = 1500.0
  ): Promise<NearbyResolutionResult> {
    try {
      const nomUrl = new URL("https://nominatim.openstreetmap.org/reverse");
      nomUrl.searchParams.set("format", "jsonv2");
      nomUrl.searchParams.set("lat", String(lat));
      nomUrl.searchParams.set("lon", String(lng));
      nomUrl.searchParams.set("addressdetails", "1");
      nomUrl.searchParams.set("zoom", "18");

      const radius = Math.min(Math.max(Math.round(radiusMeters), 500), 5000);
      const overpassQuery = `[out:json][timeout:6];(node(around:${radius},${lat},${lng})[name];way(around:${radius},${lat},${lng})[name];);out center 25;`;

      const [nomRes, overRes] = await Promise.all([
        fetch(nomUrl.toString(), {
          headers: { "User-Agent": "ChatmatSocialApp/1.0" },
          signal: AbortSignal.timeout(5000),
        }),
        fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "ChatmatSocialApp/1.0",
          },
          body: `data=${encodeURIComponent(overpassQuery)}`,
          signal: AbortSignal.timeout(6000),
        }).catch(() => null),
      ]);

      const nomData: any = await nomRes.json().catch(() => ({}));
      const overData: any = overRes ? await overRes.json().catch(() => ({})) : {};

      const addr = nomData?.address || {};
      const area =
        addr.suburb ||
        addr.neighbourhood ||
        addr.quarter ||
        addr.city_district ||
        addr.village ||
        addr.town ||
        "";
      const city = addr.city || addr.town || addr.state_district || addr.county || "";
      const state = addr.state || "";
      const country = addr.country || "";
      const displayName = typeof nomData?.display_name === "string" ? nomData.display_name.trim() : "";

      const liveParts = [area || city, city && area !== city ? city : state].filter(Boolean);
      const liveLocationName = liveParts.join(", ") || displayName || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

      const seenNames = new Set<string>();
      const nearbyLocations: NearbyPlaceOption[] = [];

      const pushOption = (opt: NearbyPlaceOption) => {
        const key = opt.name.trim().toLowerCase();
        if (!key || seenNames.has(key)) return;
        seenNames.add(key);
        nearbyLocations.push(opt);
      };

      pushOption({
        id: "area-live",
        name: liveLocationName,
        subtitle: "Your live location",
        kind: "live",
      });

      if (city && state && `${city}, ${state}` !== liveLocationName) {
        pushOption({
          id: "area-city",
          name: `${city}, ${state}`,
          subtitle: country || "City",
          kind: "area",
        });
      }

      if (displayName && displayName !== liveLocationName) {
        pushOption({
          id: "geo-formatted-address",
          name: displayName,
          subtitle: "Full address",
          kind: "area",
        });
      }

      const elements: any[] = Array.isArray(overData?.elements) ? overData.elements : [];
      for (const el of elements) {
        const tags = el?.tags || {};
        const name = typeof tags.name === "string" ? tags.name.trim() : "";
        if (!name) continue;
        const kindTag =
          tags.amenity ||
          tags.shop ||
          tags.tourism ||
          tags.leisure ||
          tags.historic ||
          tags.building ||
          tags.place ||
          tags.highway ||
          "Nearby place";
        const cleanTag = String(kindTag).replace(/_/g, " ");
        const street = [tags["addr:street"], tags["addr:suburb"] || area || city]
          .filter(Boolean)
          .join(", ");
        pushOption({
          id: `osm-${el.type || "n"}-${el.id || nearbyLocations.length}`,
          name,
          subtitle: [cleanTag, street].filter(Boolean).join(" · "),
          kind: "place",
        });
        if (nearbyLocations.length >= 16) break;
      }

      return {
        ok: true,
        liveLocationName,
        formattedAddress: displayName || liveLocationName,
        humanReadableAddress: displayName || liveLocationName,
        nearbyLocations,
      };
    } catch {
      return {
        ok: false,
        status: 502,
        error: "Unable to resolve nearby locations.",
      };
    }
  }

  async function resolveNearbyWithKeysOrFallback(
    lat: number,
    lng: number,
    radiusMeters = 1500.0
  ): Promise<NearbyResolutionResult> {
    const keys = getMapsApiKeys();
    for (const key of keys) {
      const result = await resolveNearbyFromCoords(lat, lng, key, radiusMeters);
      if (result.ok || result.quotaExceeded) {
        return result;
      }
    }
    return resolveNearbyOpenStreetMapFallback(lat, lng, radiusMeters);
  }

  app.post("/api/location/nearby", async (req, res) => {
    try {
      const lat = Number(req.body?.lat);
      const lng = Number(req.body?.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({ error: "Valid latitude and longitude coordinates are required." });
      }

      const result = await resolveNearbyWithKeysOrFallback(lat, lng, 1500.0);
      if (!result.ok) {
        return res.status(result.status || 502).json({
          error: result.error || "Unable to resolve nearby locations.",
          ...(result.quotaExceeded ? { quotaExceeded: true } : {}),
        });
      }

      res.json({
        liveLocationName: result.liveLocationName || "",
        formattedAddress: result.formattedAddress || "",
        humanReadableAddress: result.humanReadableAddress || "",
        nearbyLocations: result.nearbyLocations || [],
      });
    } catch (err) {
      console.error("Location nearby lookup error:", err);
      res.status(500).json({ error: "Failed to detect nearby locations." });
    }
  });

  app.post("/api/location/approx", async (req, res) => {
    try {
      let lat: number | null = null;
      let lng: number | null = null;

      const clientIp = extractPublicClientIp(req);
      if (clientIp) {
        try {
          const ipRes = await fetch(`https://ipwho.is/${encodeURIComponent(clientIp)}`, {
            signal: AbortSignal.timeout(4000),
          });
          const ipData: any = await ipRes.json().catch(() => ({}));
          if (
            ipRes.ok &&
            ipData?.success !== false &&
            Number.isFinite(Number(ipData?.latitude)) &&
            Number.isFinite(Number(ipData?.longitude))
          ) {
            lat = Number(ipData.latitude);
            lng = Number(ipData.longitude);
          }
        } catch {
          // try secondary IP lookup
        }
      }

      if ((lat === null || lng === null) && clientIp) {
        try {
          const ipRes2 = await fetch(`https://ipapi.co/${encodeURIComponent(clientIp)}/json/`, {
            headers: { "User-Agent": "ChatmatSocialApp/1.0" },
            signal: AbortSignal.timeout(4000),
          });
          const ipData2: any = await ipRes2.json().catch(() => ({}));
          if (
            ipRes2.ok &&
            Number.isFinite(Number(ipData2?.latitude)) &&
            Number.isFinite(Number(ipData2?.longitude))
          ) {
            lat = Number(ipData2.latitude);
            lng = Number(ipData2.longitude);
          }
        } catch {
          // fall through
        }
      }

      if (lat === null || lng === null) {
        for (const key of getMapsApiKeys()) {
          const geoLocRes = await fetch(
            `https://www.googleapis.com/geolocation/v1/geolocate?key=${encodeURIComponent(key)}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
              },
              body: JSON.stringify({ considerIp: true }),
            }
          ).catch(() => null);
          if (!geoLocRes) continue;
          const geoLocData: any = await geoLocRes.json().catch(() => ({}));
          if (isMapsQuotaExceeded(geoLocRes.status, geoLocData)) {
            return res.status(429).json({
              error: "Google Maps Platform quota reached.",
              quotaExceeded: true,
            });
          }
          if (
            geoLocRes.ok &&
            Number.isFinite(Number(geoLocData?.location?.lat)) &&
            Number.isFinite(Number(geoLocData?.location?.lng))
          ) {
            lat = Number(geoLocData.location.lat);
            lng = Number(geoLocData.location.lng);
            break;
          }
        }
      }

      if (lat === null || lng === null) {
        return res.status(502).json({
          error: "Could not detect approximate location. Type your city or place name below.",
        });
      }

      const result = await resolveNearbyWithKeysOrFallback(lat, lng, 4000.0);
      if (!result.ok) {
        return res.status(result.status || 502).json({
          error: result.error || "Unable to estimate nearby locations.",
          ...(result.quotaExceeded ? { quotaExceeded: true } : {}),
        });
      }

      res.json({
        lat,
        lng,
        approximate: true,
        liveLocationName: result.liveLocationName || "",
        formattedAddress: result.formattedAddress || "",
        humanReadableAddress: result.humanReadableAddress || "",
        nearbyLocations: result.nearbyLocations || [],
      });
    } catch (err) {
      console.error("Approximate location lookup error:", err);
      res.status(500).json({ error: "Failed to estimate nearby locations." });
    }
  });

  app.get("/api/location/search", async (req, res) => {
    try {
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      if (q.length < 2) {
        return res.json({ places: [] });
      }

      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const hasCoords =
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180;

      const body: Record<string, unknown> = {
        textQuery: q,
        pageSize: 8,
        languageCode: "en",
      };
      if (hasCoords) {
        body.locationBias = {
          circle: {
            center: { latitude: lat, longitude: lng },
            radius: 15000.0,
          },
        };
      }

      for (const key of getMapsApiKeys()) {
        const placesRes = await fetch("https://places.googleapis.com/v1/places:searchText", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": key,
            "X-Goog-FieldMask":
              "places.id,places.displayName,places.shortFormattedAddress,places.formattedAddress,places.primaryTypeDisplayName",
            "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
          },
          body: JSON.stringify(body),
        });

        const data: any = await placesRes.json().catch(() => ({}));
        if (isMapsQuotaExceeded(placesRes.status, data)) {
          return res.status(429).json({
            error: "Google Maps Platform quota reached.",
            quotaExceeded: true,
          });
        }

        if (placesRes.ok) {
          const rawPlaces: any[] = Array.isArray(data?.places) ? data.places : [];
          const places: NearbyPlaceOption[] = rawPlaces
            .map((place, idx): NearbyPlaceOption | null => {
              const name =
                typeof place?.displayName?.text === "string"
                  ? place.displayName.text.trim()
                  : "";
              if (!name) return null;
              const category =
                typeof place?.primaryTypeDisplayName?.text === "string"
                  ? place.primaryTypeDisplayName.text.trim()
                  : "";
              const shortAddr =
                typeof place?.shortFormattedAddress === "string"
                  ? place.shortFormattedAddress.trim()
                  : typeof place?.formattedAddress === "string"
                    ? place.formattedAddress.trim()
                    : "";
              return {
                id: typeof place?.id === "string" && place.id ? place.id : `search-${idx}`,
                name,
                subtitle: [category, shortAddr].filter(Boolean).join(" · ") || "Place",
                kind: "place",
              };
            })
            .filter((x): x is NearbyPlaceOption => x !== null);

          return res.json({ places });
        }
      }

      // OpenStreetMap Nominatim search fallback if Google Maps keys are absent or invalid
      const nomSearch = new URL("https://nominatim.openstreetmap.org/search");
      nomSearch.searchParams.set("format", "jsonv2");
      nomSearch.searchParams.set("q", q);
      nomSearch.searchParams.set("limit", "8");
      nomSearch.searchParams.set("addressdetails", "1");

      const nomRes = await fetch(nomSearch.toString(), {
        headers: { "User-Agent": "ChatmatSocialApp/1.0" },
        signal: AbortSignal.timeout(5000),
      });
      const nomList: any = await nomRes.json().catch(() => []);
      const places: NearbyPlaceOption[] = Array.isArray(nomList)
        ? nomList
            .map((item, idx): NearbyPlaceOption | null => {
              const title =
                typeof item?.name === "string" && item.name.trim()
                  ? item.name.trim()
                  : typeof item?.display_name === "string"
                    ? item.display_name.split(",")[0].trim()
                    : "";
              if (!title) return null;
              const subtitle =
                typeof item?.display_name === "string" ? item.display_name.trim() : "Place";
              return {
                id: `osm-search-${item?.place_id || idx}`,
                name: title,
                subtitle,
                kind: "place",
              };
            })
            .filter((x): x is NearbyPlaceOption => x !== null)
        : [];

      res.json({ places });
    } catch (err) {
      console.error("Location search error:", err);
      res.status(500).json({ error: "Failed to search locations." });
    }
  });

  // Health check route
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  // Search Engine / Google Search Console routes
  app.get("/robots.txt", (req, res) => {
    const baseUrl =
      (process.env.APP_URL || "").trim().replace(/\/+$/, "") ||
      `${req.protocol}://${req.get("host") || "localhost:3000"}`;
    res
      .type("text/plain")
      .send(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get("/sitemap.xml", (req, res) => {
    const baseUrl =
      (process.env.APP_URL || "").trim().replace(/\/+$/, "") ||
      `${req.protocol}://${req.get("host") || "localhost:3000"}`;
    res.type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url>\n` +
        `    <loc>${baseUrl}/</loc>\n` +
        `    <changefreq>daily</changefreq>\n` +
        `    <priority>1.0</priority>\n` +
        `  </url>\n` +
        `</urlset>\n`
    );
  });

  // Vite development middleware integration or production static serving
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in DEVELOPMENT mode...");
    const hmrDisabled = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: "spa",
    });

    if (hmrDisabled) {
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const result = await vite.transformRequest("/@vite/client");
          if (!result) return next();
          const code = result.code
            .replace(
              "transport.connect(createHMRHandler(handleMessage));",
              "/* HMR WebSocket disabled */"
            )
            .replace(
              'throw new Error("send was called before connect");',
              "return;"
            )
            .replace(
              'throw new Error("invoke was called before connect");',
              "return;"
            );
          res.setHeader("Content-Type", "application/javascript");
          res.send(code);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    console.log("Starting server in PRODUCTION mode...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Real-Time WebSocket Signaling Server for Chat Audio & Video Calls (/ws/calls)
  interface CallSocket extends WebSocket {
    username?: string;
    fullName?: string;
    avatar?: string;
    isAlive?: boolean;
  }

  interface ActiveCallSession {
    callId: string;
    chatId: string;
    mode: "audio" | "video";
    callerUsername: string;
    callerFullName: string;
    callerAvatar: string;
    calleeUsername: string;
    status: "ringing" | "active";
    createdAt: number;
    startedAt?: number;
  }

  const connectedUsers = new Map<string, Set<CallSocket>>();
  const activeCalls = new Map<string, ActiveCallSession>();

  const sendToUser = (username: string, payload: unknown) => {
    const sockets = connectedUsers.get(username.trim().toLowerCase());
    if (!sockets) return false;
    const raw = JSON.stringify(payload);
    let delivered = false;
    for (const sock of sockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(raw);
        delivered = true;
      }
    }
    return delivered;
  };

  const broadcastPresence = (username: string, online: boolean) => {
    const raw = JSON.stringify({ type: "presence:update", username, online });
    for (const sockets of connectedUsers.values()) {
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(raw);
        }
      }
    }
  };

  const finalizeCallSession = (
    call: ActiveCallSession,
    status: "ended" | "missed" | "declined",
    endedBy: string
  ) => {
    if (!activeCalls.has(call.callId)) return;
    activeCalls.delete(call.callId);

    const durationSec =
      call.status === "active" && call.startedAt
        ? Math.max(1, Math.round((Date.now() - call.startedAt) / 1000))
        : 0;
    const finalStatus: "ended" | "missed" | "declined" =
      call.status === "active" ? "ended" : status;

    const payload = {
      type: "call:ended",
      callId: call.callId,
      chatId: call.chatId,
      reason: finalStatus,
      endedBy,
      durationSec,
      message: null,
    };

    sendToUser(call.callerUsername, payload);
    sendToUser(call.calleeUsername, payload);
  };

  const wss = new WebSocketServer({ server: httpServer, path: "/ws/calls" });

  wss.on("connection", (ws: CallSocket, req) => {
    try {
      const reqUrl = new URL(req.url || "/ws/calls", "http://localhost");
      let token = reqUrl.searchParams.get("token")?.trim() || null;
      if (!token && req.headers.cookie) {
        for (const part of req.headers.cookie.split(";")) {
          const idx = part.indexOf("=");
          if (idx === -1) continue;
          if (part.slice(0, idx).trim() === "chatmat_session") {
            token = decodeURIComponent(part.slice(idx + 1).trim());
            break;
          }
        }
      }

      const auth = getAccountByToken(token);
      if (!auth) {
        ws.close(4001, "Authentication required");
        return;
      }

      const canonicalUsername = auth.profile.username;
      const lowerUsername = canonicalUsername.toLowerCase();
      ws.username = canonicalUsername;
      ws.fullName = auth.profile.fullName;
      ws.avatar = auth.profile.avatar;
      ws.isAlive = true;

      let userSockets = connectedUsers.get(lowerUsername);
      const wasOffline = !userSockets || userSockets.size === 0;
      if (!userSockets) {
        userSockets = new Set<CallSocket>();
        connectedUsers.set(lowerUsername, userSockets);
      }
      userSockets.add(ws);

      ws.send(
        JSON.stringify({
          type: "presence:init",
          onlineUsers: Array.from(connectedUsers.keys()),
        })
      );

      if (wasOffline) {
        broadcastPresence(lowerUsername, true);
      }

      ws.on("pong", () => {
        ws.isAlive = true;
      });

      ws.on("message", (rawData) => {
        let msg: Record<string, any>;
        try {
          msg = JSON.parse(String(rawData));
        } catch {
          return;
        }
        if (!ws.username) return;
        const senderLower = ws.username.toLowerCase();

        if (msg.type === "call:invite") {
          const toUsername =
            typeof msg.toUsername === "string" ? msg.toUsername.trim().replace(/^@+/, "") : "";
          const chatId = typeof msg.chatId === "string" ? msg.chatId.trim() : "";
          const mode: "audio" | "video" = msg.mode === "video" ? "video" : "audio";
          const callId =
            typeof msg.callId === "string" && msg.callId.trim()
              ? msg.callId.trim().slice(0, 80)
              : `c_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

          if (!toUsername || toUsername.toLowerCase() === senderLower) {
            ws.send(
              JSON.stringify({
                type: "call:error",
                callId,
                error: "Choose another user to call.",
              })
            );
            return;
          }

          if (toUsername.toLowerCase() === "gemini_assistant") {
            ws.send(
              JSON.stringify({
                type: "call:error",
                callId,
                error: "Voice and video calling is available for friend chats.",
              })
            );
            return;
          }

          // Reject if peer is already on an active call
          const peerLower = toUsername.toLowerCase();
          for (const existing of activeCalls.values()) {
            if (
              existing.callerUsername.toLowerCase() === peerLower ||
              existing.calleeUsername.toLowerCase() === peerLower
            ) {
              ws.send(
                JSON.stringify({
                  type: "call:busy",
                  callId,
                  toUsername,
                })
              );
              return;
            }
          }

          const targetAccount = getAccountSummaryByUsername(toUsername);
          const session: ActiveCallSession = {
            callId,
            chatId,
            mode,
            callerUsername: ws.username,
            callerFullName: ws.fullName || ws.username,
            callerAvatar: ws.avatar || "",
            calleeUsername: toUsername,
            status: "ringing",
            createdAt: Date.now(),
          };
          activeCalls.set(callId, session);

          const calleeOnline = sendToUser(toUsername, {
            type: "call:incoming",
            callId,
            chatId,
            mode,
            fromUsername: ws.username,
            fromFullName: ws.fullName || ws.username,
            fromAvatar: ws.avatar || "",
          });

          ws.send(
            JSON.stringify({
              type: "call:ringing",
              callId,
              chatId,
              mode,
              toUsername,
              toAvatar: targetAccount?.avatar || "",
              calleeOnline,
            })
          );
          return;
        }

        const callId = typeof msg.callId === "string" ? msg.callId.trim() : "";
        if (!callId) return;
        const call = activeCalls.get(callId);
        if (!call) return;

        const isCaller = call.callerUsername.toLowerCase() === senderLower;
        const isCallee = call.calleeUsername.toLowerCase() === senderLower;
        if (!isCaller && !isCallee) return;

        const peerUsername = isCaller ? call.calleeUsername : call.callerUsername;

        if (msg.type === "call:accept" && isCallee) {
          call.status = "active";
          call.startedAt = Date.now();
          sendToUser(call.callerUsername, {
            type: "call:accepted",
            callId,
            byUsername: ws.username,
          });
          // Dismiss incoming ring on other tabs of the same callee
          const calleeSockets = connectedUsers.get(senderLower);
          if (calleeSockets) {
            const note = JSON.stringify({ type: "call:accepted-elsewhere", callId });
            for (const s of calleeSockets) {
              if (s !== ws && s.readyState === WebSocket.OPEN) {
                s.send(note);
              }
            }
          }
          return;
        }

        if (msg.type === "call:reject") {
          const reason = msg.reason === "busy" ? "missed" : "declined";
          finalizeCallSession(call, reason, ws.username);
          return;
        }

        if (msg.type === "call:end") {
          finalizeCallSession(call, call.status === "active" ? "ended" : "missed", ws.username);
          return;
        }

        if (msg.type === "call:offer" && msg.sdp) {
          sendToUser(peerUsername, {
            type: "call:offer",
            callId,
            sdp: msg.sdp,
            fromUsername: ws.username,
          });
          return;
        }

        if (msg.type === "call:answer" && msg.sdp) {
          sendToUser(peerUsername, {
            type: "call:answer",
            callId,
            sdp: msg.sdp,
            fromUsername: ws.username,
          });
          return;
        }

        if (msg.type === "call:ice" && msg.candidate) {
          sendToUser(peerUsername, {
            type: "call:ice",
            callId,
            candidate: msg.candidate,
            fromUsername: ws.username,
          });
          return;
        }

        if (msg.type === "call:media-state") {
          sendToUser(peerUsername, {
            type: "call:media-state",
            callId,
            muted: Boolean(msg.muted),
            cameraOff: Boolean(msg.cameraOff),
          });
        }
      });

      ws.on("close", () => {
        const set = connectedUsers.get(lowerUsername);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            connectedUsers.delete(lowerUsername);
            broadcastPresence(lowerUsername, false);
            for (const call of Array.from(activeCalls.values())) {
              if (
                call.callerUsername.toLowerCase() === lowerUsername ||
                call.calleeUsername.toLowerCase() === lowerUsername
              ) {
                finalizeCallSession(
                  call,
                  call.status === "active" ? "ended" : "missed",
                  canonicalUsername
                );
              }
            }
          }
        }
      });
    } catch (err) {
      console.error("WebSocket call signaling error:", err);
      ws.close(1011, "Internal signaling error");
    }
  });

  const wsHeartbeat = setInterval(() => {
    for (const sockets of connectedUsers.values()) {
      for (const sock of sockets) {
        if (sock.isAlive === false) {
          sock.terminate();
          continue;
        }
        sock.isAlive = false;
        sock.ping();
      }
    }
  }, 30000);

  wss.on("close", () => {
    clearInterval(wsHeartbeat);
  });

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
