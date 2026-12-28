import { useState, useEffect, useRef, useCallback } from 'react';
import { Message, UserProfile } from '../types';

export type CallPhase = 'ringing' | 'connecting' | 'connected' | 'ended';

export interface ActiveCallUIState {
  callId: string;
  chatId: string;
  peerUsername: string;
  peerFullName?: string;
  peerAvatar: string;
  mode: 'audio' | 'video';
  direction: 'outgoing' | 'incoming';
  phase: CallPhase;
  calleeOnline: boolean;
  muted: boolean;
  cameraOff: boolean;
  speakerOn: boolean;
  peerMuted: boolean;
  peerCameraOff: boolean;
  durationSec: number;
  minimized: boolean;
  statusNote?: string;
  mediaNotice?: string;
}

interface UseChatCallOptions {
  currentUser: UserProfile | null;
  authToken: string | null;
  onCallMessageLogged: (chatId: string, message: Message) => void;
  onRequireSignIn: () => void;
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
];

export function useChatCall({
  currentUser,
  authToken,
  onCallMessageLogged,
  onRequireSignIn
}: UseChatCallOptions) {
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [callState, setCallState] = useState<ActiveCallUIState | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callBannerError, setCallBannerError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const callStateRef = useRef<ActiveCallUIState | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const durationTimerRef = useRef<number | null>(null);
  const ringToneTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const endedTimerRef = useRef<number | null>(null);
  const pendingInviteRef = useRef<Record<string, unknown> | null>(null);
  const onCallLoggedRef = useRef(onCallMessageLogged);
  onCallLoggedRef.current = onCallMessageLogged;

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const stopRingTone = useCallback(() => {
    if (ringToneTimerRef.current !== null) {
      window.clearInterval(ringToneTimerRef.current);
      ringToneTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore close errors
      }
      audioCtxRef.current = null;
    }
  }, []);

  const startRingTone = useCallback(
    (direction: 'outgoing' | 'incoming') => {
      stopRingTone();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        const playPulse = () => {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') return;
          if (audioCtxRef.current.state === 'suspended') {
            audioCtxRef.current.resume().catch(() => {});
          }
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(direction === 'incoming' ? 523.25 : 440, now);
          if (direction === 'incoming') {
            osc.frequency.setValueAtTime(659.25, now + 0.16);
          }
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.045, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.4);
        };

        playPulse();
        ringToneTimerRef.current = window.setInterval(playPulse, 2200);
      } catch {
        // ignore Web Audio restrictions
      }
    },
    [stopRingTone]
  );

  const cleanupMediaAndPeer = useCallback(() => {
    stopRingTone();
    pendingInviteRef.current = null;
    if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      localStreamRef.current = null;
      setLocalStream(null);
    }
    remoteStreamRef.current = null;
    setRemoteStream(null);
    pendingIceRef.current = [];
  }, [stopRingTone]);

  const acquireLocalMedia = useCallback(async (mode: 'audio' | 'video') => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return {
        stream: null as MediaStream | null,
        cameraOff: mode === 'audio',
        notice: 'Browser media devices unavailable — call signaling active.'
      };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return { stream, cameraOff: mode === 'audio', notice: undefined };
    } catch {
      if (mode === 'video') {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          return {
            stream: audioOnly,
            cameraOff: true,
            notice: 'Camera unavailable — connected with audio only.'
          };
        } catch {
          return {
            stream: null,
            cameraOff: true,
            notice: 'Microphone and camera access denied — signaling only.'
          };
        }
      }
      return {
        stream: null,
        cameraOff: true,
        notice: 'Microphone access denied — signaling only.'
      };
    }
  }, []);

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const createPeerConnection = useCallback(
    (callId: string) => {
      if (pcRef.current) {
        try {
          pcRef.current.close();
        } catch {
          // ignore
        }
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      pcRef.current = pc;

      const remote = new MediaStream();
      remoteStreamRef.current = remote;
      setRemoteStream(remote);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          if (localStreamRef.current) {
            pc.addTrack(track, localStreamRef.current);
          }
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWs({
            type: 'call:ice',
            callId,
            candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate
          });
        }
      };

      pc.ontrack = (event) => {
        const incoming = event.streams?.[0];
        if (incoming) {
          remoteStreamRef.current = incoming;
          setRemoteStream(incoming);
        } else if (event.track) {
          remote.addTrack(event.track);
          setRemoteStream(new MediaStream(remote.getTracks()));
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setCallState((prev) => (prev && prev.callId === callId ? { ...prev, phase: 'connected' } : prev));
        }
      };

      return pc;
    },
    [sendWs]
  );

  // Duration counter while call is connected
  useEffect(() => {
    if (callState?.phase === 'connected') {
      if (durationTimerRef.current !== null) {
        window.clearInterval(durationTimerRef.current);
      }
      durationTimerRef.current = window.setInterval(() => {
        setCallState((prev) =>
          prev && prev.phase === 'connected' ? { ...prev, durationSec: prev.durationSec + 1 } : prev
        );
      }, 1000);
    } else if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }

    return () => {
      if (durationTimerRef.current !== null) {
        window.clearInterval(durationTimerRef.current);
        durationTimerRef.current = null;
      }
    };
  }, [callState?.phase]);

  // WebSocket signaling lifecycle
  useEffect(() => {
    if (!currentUser || !authToken) {
      setOnlineUsers(new Set());
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      return;
    }

    let closedByEffect = false;
    let retryDelay = 1500;

    const connect = () => {
      if (closedByEffect) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/calls?token=${encodeURIComponent(authToken)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        retryDelay = 1500;
        const queued = pendingInviteRef.current;
        if (queued && ws.readyState === WebSocket.OPEN && callStateRef.current?.callId === queued.callId) {
          ws.send(JSON.stringify(queued));
          pendingInviteRef.current = null;
        }
      };

      ws.onmessage = async (event) => {
        let msg: Record<string, any>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        if (msg.type === 'presence:init' && Array.isArray(msg.onlineUsers)) {
          setOnlineUsers(new Set(msg.onlineUsers.map((u: string) => String(u).toLowerCase())));
          return;
        }

        if (msg.type === 'presence:update' && typeof msg.username === 'string') {
          const uname = msg.username.toLowerCase();
          setOnlineUsers((prev) => {
            const next = new Set(prev);
            if (msg.online) {
              next.add(uname);
            } else {
              next.delete(uname);
            }
            return next;
          });
          setCallState((prev) =>
            prev && prev.peerUsername.toLowerCase() === uname
              ? { ...prev, calleeOnline: Boolean(msg.online) }
              : prev
          );
          return;
        }

        if (msg.type === 'call:ringing') {
          setCallState((prev) =>
            prev && prev.callId === msg.callId
              ? {
                  ...prev,
                  calleeOnline: Boolean(msg.calleeOnline),
                  statusNote: msg.calleeOnline
                    ? 'Ringing...'
                    : `Ringing @${msg.toUsername} (currently offline)`
                }
              : prev
          );
          return;
        }

        if (msg.type === 'call:incoming') {
          if (callStateRef.current && callStateRef.current.phase !== 'ended') {
            sendWs({ type: 'call:reject', callId: msg.callId, reason: 'busy' });
            return;
          }
          if (endedTimerRef.current !== null) {
            window.clearTimeout(endedTimerRef.current);
            endedTimerRef.current = null;
          }
          startRingTone('incoming');
          setCallState({
            callId: String(msg.callId),
            chatId: String(msg.chatId || ''),
            peerUsername: String(msg.fromUsername),
            peerFullName: msg.fromFullName ? String(msg.fromFullName) : undefined,
            peerAvatar: String(msg.fromAvatar || ''),
            mode: msg.mode === 'video' ? 'video' : 'audio',
            direction: 'incoming',
            phase: 'ringing',
            calleeOnline: true,
            muted: false,
            cameraOff: msg.mode !== 'video',
            speakerOn: true,
            peerMuted: false,
            peerCameraOff: msg.mode !== 'video',
            durationSec: 0,
            minimized: false,
            statusNote: msg.mode === 'video' ? 'Incoming video call' : 'Incoming voice call'
          });
          return;
        }

        if (msg.type === 'call:accepted') {
          const active = callStateRef.current;
          if (!active || active.callId !== msg.callId) return;
          stopRingTone();
          setCallState((prev) =>
            prev
              ? {
                  ...prev,
                  phase: 'connected',
                  statusNote: 'Connecting audio & video...'
                }
              : prev
          );
          try {
            const pc = createPeerConnection(active.callId);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendWs({
              type: 'call:offer',
              callId: active.callId,
              sdp: offer
            });
          } catch (err) {
            console.error('WebRTC offer error:', err);
          }
          return;
        }

        if (msg.type === 'call:accepted-elsewhere') {
          const active = callStateRef.current;
          if (active && active.callId === msg.callId) {
            cleanupMediaAndPeer();
            setCallState(null);
          }
          return;
        }

        if (msg.type === 'call:offer' && msg.sdp) {
          const active = callStateRef.current;
          if (!active || active.callId !== msg.callId) return;
          try {
            const pc = pcRef.current || createPeerConnection(active.callId);
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            while (pendingIceRef.current.length > 0) {
              const cand = pendingIceRef.current.shift();
              if (cand) await pc.addIceCandidate(new RTCIceCandidate(cand));
            }
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            sendWs({
              type: 'call:answer',
              callId: active.callId,
              sdp: answer
            });
            setCallState((prev) =>
              prev && prev.callId === active.callId ? { ...prev, phase: 'connected' } : prev
            );
          } catch (err) {
            console.error('WebRTC offer handling error:', err);
          }
          return;
        }

        if (msg.type === 'call:answer' && msg.sdp) {
          const active = callStateRef.current;
          if (!active || active.callId !== msg.callId || !pcRef.current) return;
          try {
            await pcRef.current.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            while (pendingIceRef.current.length > 0) {
              const cand = pendingIceRef.current.shift();
              if (cand) await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
            }
          } catch (err) {
            console.error('WebRTC answer handling error:', err);
          }
          return;
        }

        if (msg.type === 'call:ice' && msg.candidate) {
          const active = callStateRef.current;
          if (!active || active.callId !== msg.callId) return;
          if (pcRef.current && pcRef.current.remoteDescription) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.candidate));
            } catch {
              // ignore transient ICE error
            }
          } else {
            pendingIceRef.current.push(msg.candidate);
          }
          return;
        }

        if (msg.type === 'call:media-state') {
          setCallState((prev) =>
            prev && prev.callId === msg.callId
              ? {
                  ...prev,
                  peerMuted: Boolean(msg.muted),
                  peerCameraOff: Boolean(msg.cameraOff)
                }
              : prev
          );
          return;
        }

        if (msg.type === 'call:busy') {
          cleanupMediaAndPeer();
          setCallBannerError(`@${msg.toUsername} is currently on another call.`);
          setCallState(null);
          return;
        }

        if (msg.type === 'call:error') {
          cleanupMediaAndPeer();
          setCallBannerError(msg.error || 'Could not place call.');
          setCallState(null);
          return;
        }

        if (msg.type === 'call:ended') {
          if (msg.message && msg.chatId) {
            onCallLoggedRef.current(String(msg.chatId), msg.message as Message);
          }
          const active = callStateRef.current;
          if (active && active.callId === msg.callId) {
            cleanupMediaAndPeer();
            const label =
              msg.reason === 'declined'
                ? 'Call declined'
                : msg.reason === 'missed'
                  ? 'Call cancelled'
                  : 'Call ended';
            setCallState((prev) =>
              prev && prev.callId === msg.callId
                ? { ...prev, phase: 'ended', statusNote: label }
                : prev
            );
            endedTimerRef.current = window.setTimeout(() => {
              setCallState((prev) => (prev && prev.callId === msg.callId ? null : prev));
            }, 1400);
          }
        }
      };

      ws.onclose = () => {
        if (closedByEffect) return;
        reconnectTimerRef.current = window.setTimeout(() => {
          retryDelay = Math.min(8000, retryDelay * 1.5);
          connect();
        }, retryDelay);
      };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (endedTimerRef.current !== null) {
        window.clearTimeout(endedTimerRef.current);
        endedTimerRef.current = null;
      }
      cleanupMediaAndPeer();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [authToken, currentUser?.username, cleanupMediaAndPeer, createPeerConnection, sendWs, startRingTone, stopRingTone]);

  const startCall = useCallback(
    async (params: { chatId: string; username: string; avatar: string; mode: 'audio' | 'video' }) => {
      setCallBannerError(null);
      if (!currentUser || !authToken) {
        onRequireSignIn();
        return;
      }
      if (params.username.toLowerCase() === 'gemini_assistant') {
        setCallBannerError('Voice and video calling is only available with friends.');
        return;
      }
      if (callStateRef.current && callStateRef.current.phase !== 'ended') {
        setCallState((prev) => (prev ? { ...prev, minimized: false } : prev));
        return;
      }

      const callId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const isOnline = onlineUsers.has(params.username.toLowerCase());

      if (endedTimerRef.current !== null) {
        window.clearTimeout(endedTimerRef.current);
        endedTimerRef.current = null;
      }

      setCallState({
        callId,
        chatId: params.chatId,
        peerUsername: params.username,
        peerAvatar: params.avatar,
        mode: params.mode,
        direction: 'outgoing',
        phase: 'ringing',
        calleeOnline: isOnline,
        muted: false,
        cameraOff: params.mode !== 'video',
        speakerOn: true,
        peerMuted: false,
        peerCameraOff: params.mode !== 'video',
        durationSec: 0,
        minimized: false,
        statusNote: isOnline ? 'Ringing...' : `Ringing @${params.username} (offline)`
      });

      startRingTone('outgoing');

      const media = await acquireLocalMedia(params.mode);
      if (media.notice) {
        setCallState((prev) =>
          prev && prev.callId === callId
            ? { ...prev, cameraOff: media.cameraOff, mediaNotice: media.notice }
            : prev
        );
      }

      const invitePayload = {
        type: 'call:invite',
        callId,
        chatId: params.chatId,
        toUsername: params.username,
        mode: params.mode
      };
      const sent = sendWs(invitePayload);

      if (!sent) {
        const wsState = wsRef.current?.readyState;
        if (wsState === WebSocket.CONNECTING) {
          pendingInviteRef.current = invitePayload;
        } else {
          cleanupMediaAndPeer();
          setCallState(null);
          setCallBannerError('Connecting to call service... please try again in a moment.');
        }
      }
    },
    [acquireLocalMedia, authToken, cleanupMediaAndPeer, currentUser, onRequireSignIn, onlineUsers, sendWs, startRingTone]
  );

  const acceptCall = useCallback(async () => {
    const active = callStateRef.current;
    if (!active || active.direction !== 'incoming') return;
    stopRingTone();

    setCallState((prev) =>
      prev && prev.callId === active.callId
        ? { ...prev, phase: 'connected', statusNote: 'Connecting...' }
        : prev
    );

    const media = await acquireLocalMedia(active.mode);
    if (media.notice) {
      setCallState((prev) =>
        prev && prev.callId === active.callId
          ? { ...prev, cameraOff: media.cameraOff, mediaNotice: media.notice }
          : prev
      );
    }

    createPeerConnection(active.callId);
    sendWs({
      type: 'call:accept',
      callId: active.callId
    });
  }, [acquireLocalMedia, createPeerConnection, sendWs, stopRingTone]);

  const declineCall = useCallback(() => {
    const active = callStateRef.current;
    if (!active) return;
    sendWs({
      type: 'call:reject',
      callId: active.callId,
      reason: 'declined'
    });
    cleanupMediaAndPeer();
    setCallState(null);
  }, [cleanupMediaAndPeer, sendWs]);

  const endCall = useCallback(() => {
    const active = callStateRef.current;
    if (!active) return;
    sendWs({
      type: 'call:end',
      callId: active.callId
    });
    cleanupMediaAndPeer();
    setCallState(null);
  }, [cleanupMediaAndPeer, sendWs]);

  const toggleMute = useCallback(() => {
    setCallState((prev) => {
      if (!prev) return prev;
      const nextMuted = !prev.muted;
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !nextMuted;
        });
      }
      sendWs({
        type: 'call:media-state',
        callId: prev.callId,
        muted: nextMuted,
        cameraOff: prev.cameraOff
      });
      return { ...prev, muted: nextMuted };
    });
  }, [sendWs]);

  const toggleCamera = useCallback(async () => {
    const current = callStateRef.current;
    if (!current) return;
    const nextOff = !current.cameraOff;

    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      if (videoTracks.length > 0) {
        videoTracks.forEach((t) => {
          t.enabled = !nextOff;
        });
      } else if (!nextOff && navigator.mediaDevices?.getUserMedia) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
          const camTrack = camStream.getVideoTracks()[0];
          if (camTrack && localStreamRef.current) {
            localStreamRef.current.addTrack(camTrack);
            setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
            if (pcRef.current) {
              pcRef.current.addTrack(camTrack, localStreamRef.current);
            }
          }
        } catch {
          return;
        }
      }
    }

    setCallState((prev) => {
      if (!prev) return prev;
      sendWs({
        type: 'call:media-state',
        callId: prev.callId,
        muted: prev.muted,
        cameraOff: nextOff
      });
      return { ...prev, cameraOff: nextOff };
    });
  }, [sendWs]);

  const toggleSpeaker = useCallback(() => {
    setCallState((prev) => (prev ? { ...prev, speakerOn: !prev.speakerOn } : prev));
  }, []);

  const toggleMinimized = useCallback(() => {
    setCallState((prev) => (prev ? { ...prev, minimized: !prev.minimized } : prev));
  }, []);

  return {
    onlineUsers,
    callState,
    localStream,
    remoteStream,
    callBannerError,
    dismissCallBannerError: () => setCallBannerError(null),
    startCall,
    acceptCall,
    declineCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleSpeaker,
    toggleMinimized
  };
}
