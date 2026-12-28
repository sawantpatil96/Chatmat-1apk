import React, { useEffect, useRef } from 'react';
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2
} from 'lucide-react';
import { ActiveCallUIState } from '../hooks/useChatCall';

interface CallOverlayProps {
  callState: ActiveCallUIState | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  onAccept: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onToggleSpeaker: () => void;
  onToggleMinimized: () => void;
}

function formatCallTimer(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function CallOverlay({
  callState,
  localStream,
  remoteStream,
  onAccept,
  onDecline,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onToggleSpeaker,
  onToggleMinimized
}: CallOverlayProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState?.cameraOff, callState?.minimized]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState?.minimized]);

  useEffect(() => {
    if (remoteAudioRef.current && callState) {
      remoteAudioRef.current.muted = !callState.speakerOn;
    }
  }, [callState?.speakerOn]);

  if (!callState) return null;

  const hasRemoteVideo = Boolean(
    remoteStream && remoteStream.getVideoTracks().some((t) => t.enabled && t.readyState === 'live')
  );
  const hasLocalVideo = Boolean(
    !callState.cameraOff &&
      localStream &&
      localStream.getVideoTracks().some((t) => t.enabled && t.readyState === 'live')
  );

  const peerInitial = (callState.peerUsername || '?').charAt(0).toUpperCase();

  // Hidden audio element so voice audio plays regardless of video element visibility
  const audioSink = (
    <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" aria-hidden="true" />
  );

  // Incoming Ringing Banner / Modal
  if (callState.direction === 'incoming' && callState.phase === 'ringing') {
    return (
      <>
        {audioSink}
        <div
          id="incoming-call-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`Incoming ${callState.mode} call from @${callState.peerUsername}`}
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-zinc-950 text-white border border-zinc-800 p-6 shadow-2xl space-y-6 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="h-24 w-24 rounded-full overflow-hidden border-2 border-zinc-700 bg-zinc-900 flex items-center justify-center">
                {callState.peerAvatar ? (
                  <img
                    src={callState.peerAvatar}
                    alt={callState.peerUsername}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-3xl font-bold text-zinc-200">{peerInitial}</span>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-zinc-400">
                  {callState.mode === 'video' ? 'Incoming video call' : 'Incoming voice call'}
                </p>
                <h2 className="text-xl font-bold tracking-tight text-white">
                  @{callState.peerUsername}
                </h2>
                {callState.peerFullName &&
                  callState.peerFullName.toLowerCase() !== callState.peerUsername.toLowerCase() && (
                    <p className="text-xs text-zinc-400">{callState.peerFullName}</p>
                  )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                id="incoming-call-decline-btn"
                onClick={onDecline}
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 whitespace-nowrap"
              >
                <PhoneOff className="h-4 w-4 shrink-0" />
                <span>Decline</span>
              </button>

              <button
                type="button"
                id="incoming-call-accept-btn"
                onClick={onAccept}
                className="min-h-[48px] px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 whitespace-nowrap"
              >
                {callState.mode === 'video' ? (
                  <Video className="h-4 w-4 shrink-0" />
                ) : (
                  <Phone className="h-4 w-4 shrink-0" />
                )}
                <span>Accept</span>
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Minimized Floating Bar
  if (callState.minimized) {
    return (
      <>
        {audioSink}
        <div
          id="minimized-call-bar"
          className="fixed bottom-20 md:bottom-5 right-4 z-[70] bg-zinc-950/95 backdrop-blur-lg text-white border border-zinc-800 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 max-w-xs"
        >
          <div className="h-10 w-10 rounded-full overflow-hidden bg-zinc-800 border border-zinc-700 flex items-center justify-center shrink-0">
            {callState.peerAvatar ? (
              <img
                src={callState.peerAvatar}
                alt={callState.peerUsername}
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="text-sm font-bold">{peerInitial}</span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate">@{callState.peerUsername}</p>
            <p className="text-[11px] text-zinc-400 tabular-nums truncate">
              {callState.phase === 'connected'
                ? formatCallTimer(callState.durationSec)
                : callState.statusNote || 'Calling...'}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              id="call-expand-btn"
              onClick={onToggleMinimized}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center text-white transition-colors cursor-pointer"
              aria-label="Expand call"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              id="minimized-call-end-btn"
              onClick={onEnd}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-red-600 hover:bg-red-500 flex items-center justify-center text-white transition-colors cursor-pointer"
              aria-label="End call"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </div>
        </div>
      </>
    );
  }

  // Full Active / Outgoing Call Overlay
  const statusDisplay =
    callState.phase === 'connected'
      ? formatCallTimer(callState.durationSec)
      : callState.statusNote || (callState.calleeOnline ? 'Ringing...' : 'Calling...');

  return (
    <>
      {audioSink}
      <div
        id="active-call-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={`Call with @${callState.peerUsername}`}
        className="fixed inset-0 z-[70] bg-zinc-950/95 backdrop-blur-xl flex flex-col justify-between text-white"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <p className="text-xs text-zinc-400">
              {callState.mode === 'video' ? 'Video call' : 'Voice call'}
            </p>
            <h2 className="text-base font-bold truncate">@{callState.peerUsername}</h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              id="call-status-timer"
              className="text-xs font-medium text-zinc-300 tabular-nums whitespace-nowrap"
            >
              {statusDisplay}
            </span>
            <button
              type="button"
              id="call-minimize-btn"
              onClick={onToggleMinimized}
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              aria-label="Minimize call"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Video / Avatar Stage */}
        <div className="relative flex-1 flex items-center justify-center overflow-hidden p-4">
          {callState.mode === 'video' && hasRemoteVideo && !callState.peerCameraOff ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              muted={!callState.speakerOn}
              className="w-full h-full max-w-4xl rounded-3xl object-cover bg-zinc-900 border border-white/10"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center gap-4 max-w-sm px-4">
              <div className="h-28 w-28 sm:h-32 sm:w-32 rounded-full overflow-hidden border-2 border-white/20 bg-zinc-900 flex items-center justify-center shadow-2xl">
                {callState.peerAvatar ? (
                  <img
                    src={callState.peerAvatar}
                    alt={callState.peerUsername}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-4xl font-bold text-zinc-200">{peerInitial}</span>
                )}
              </div>

              <div className="space-y-1.5">
                <h3 className="text-xl font-bold tracking-tight">@{callState.peerUsername}</h3>
                <p className="text-sm text-zinc-300 tabular-nums">{statusDisplay}</p>
                {callState.peerMuted && callState.phase === 'connected' && (
                  <p className="text-xs text-zinc-400">Microphone muted by @{callState.peerUsername}</p>
                )}
                {callState.mediaNotice && (
                  <p className="text-xs text-amber-300/90 pt-1">{callState.mediaNotice}</p>
                )}
              </div>
            </div>
          )}

          {/* Local Camera Self-View PiP */}
          {hasLocalVideo && (
            <div className="absolute top-4 right-4 sm:top-6 sm:right-6 w-28 sm:w-36 aspect-[3/4] rounded-2xl overflow-hidden border border-white/25 bg-zinc-900 shadow-2xl">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover -scale-x-100"
              />
            </div>
          )}
        </div>

        {/* Bottom Thumb-Zone Controls */}
        <div className="px-5 py-6 border-t border-white/10 bg-zinc-950/90 shrink-0">
          <div className="max-w-md mx-auto flex items-center justify-center gap-4 sm:gap-6">
            <button
              type="button"
              id="call-toggle-mute-btn"
              onClick={onToggleMute}
              className={`min-h-[52px] min-w-[52px] px-4 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 whitespace-nowrap ${
                callState.muted
                  ? 'bg-white text-zinc-950'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-white'
              }`}
              aria-label={callState.muted ? 'Unmute microphone' : 'Mute microphone'}
            >
              {callState.muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              <span className="text-[11px] font-medium">
                {callState.muted ? 'Unmute' : 'Mute'}
              </span>
            </button>

            <button
              type="button"
              id="call-toggle-camera-btn"
              onClick={onToggleCamera}
              className={`min-h-[52px] min-w-[52px] px-4 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 whitespace-nowrap ${
                callState.cameraOff
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                  : 'bg-white text-zinc-950'
              }`}
              aria-label={callState.cameraOff ? 'Turn camera on' : 'Turn camera off'}
            >
              {callState.cameraOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              <span className="text-[11px] font-medium">
                {callState.cameraOff ? 'Cam off' : 'Camera'}
              </span>
            </button>

            <button
              type="button"
              id="call-toggle-speaker-btn"
              onClick={onToggleSpeaker}
              className={`min-h-[52px] min-w-[52px] px-4 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 whitespace-nowrap ${
                callState.speakerOn
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-white'
                  : 'bg-white text-zinc-950'
              }`}
              aria-label={callState.speakerOn ? 'Mute call audio' : 'Unmute call audio'}
            >
              {callState.speakerOn ? (
                <Volume2 className="h-5 w-5" />
              ) : (
                <VolumeX className="h-5 w-5" />
              )}
              <span className="text-[11px] font-medium">
                {callState.speakerOn ? 'Speaker' : 'Muted'}
              </span>
            </button>

            <button
              type="button"
              id="call-end-btn"
              onClick={onEnd}
              className="min-h-[52px] min-w-[64px] px-5 rounded-2xl bg-red-600 hover:bg-red-500 text-white flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 whitespace-nowrap"
              aria-label="End call"
            >
              <PhoneOff className="h-5 w-5" />
              <span className="text-[11px] font-semibold">End</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
