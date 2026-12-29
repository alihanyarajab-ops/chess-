import React, { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Minimize2,
  Maximize2,
  X,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { db } from '../firebase/config';
import { Language } from '../types/chess';

interface OnlineVideoPanelProps {
  gameId: string;
  myUid: string;
  isWhite: boolean;
  opponentName: string;
  enableCamera: boolean;
  enableMic: boolean;
  lang: Language;
  onClose?: () => void;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export const OnlineVideoPanel: React.FC<OnlineVideoPanelProps> = ({
  gameId,
  myUid,
  isWhite,
  opponentName,
  enableCamera,
  enableMic,
  lang,
  onClose,
}) => {
  const isAr = lang === 'ar';
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const processedIdsRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  const [camOn, setCamOn] = useState(enableCamera);
  const [micOn, setMicOn] = useState(enableMic);
  const [minimized, setMinimized] = useState(false);
  const [connState, setConnState] = useState<'connecting' | 'connected' | 'waiting' | 'error'>(
    'connecting'
  );
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const rtcCol = collection(db, 'games', gameId, 'rtc');

    const sendSignal = async (
      type: 'offer' | 'answer' | 'candidate' | 'hangup',
      payloadObj: unknown
    ) => {
      try {
        const serialized = JSON.stringify(payloadObj);
        if (!serialized || serialized.length > 3950) return;
        await addDoc(rtcCol, {
          fromUid: myUid,
          type,
          payload: serialized,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Ignore transient signaling errors
      }
    };

    const flushPendingIce = async (pc: RTCPeerConnection) => {
      const queued = [...pendingIceRef.current];
      pendingIceRef.current = [];
      for (const ice of queued) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(ice));
        } catch {
          // ignore stale candidate
        }
      }
    };

    const setup = async () => {
      const pc = new RTCPeerConnection(RTC_CONFIG);
      pcRef.current = pc;

      pc.onicecandidate = (e) => {
        if (e.candidate && !cancelled) {
          void sendSignal('candidate', e.candidate.toJSON());
        }
      };

      pc.ontrack = (e) => {
        const stream = e.streams[0];
        if (!stream || cancelled) return;
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = stream;
        }
        setHasRemoteStream(true);
        setConnState('connected');
      };

      pc.onconnectionstatechange = () => {
        if (cancelled) return;
        if (pc.connectionState === 'connected') {
          setConnState('connected');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setConnState('waiting');
        }
      };

      // Acquire local camera/microphone only for tracks the user explicitly opted into
      if ((enableCamera || enableMic) && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: enableCamera ? { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' } : false,
            audio: enableMic
              ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
              : false,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (localVideoRef.current && enableCamera) {
            localVideoRef.current.srcObject = stream;
          }
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        } catch {
          if (!cancelled) {
            setCamOn(false);
            setMicOn(false);
            setMediaError(
              isAr
                ? 'تعذّر الوصول إلى الكاميرا أو المايك — تأكد من منح الإذن في المتصفح.'
                : 'Could not access camera/mic — check browser permissions.'
            );
          }
        }
      } else if (!navigator.mediaDevices?.getUserMedia) {
        setMediaError(
          isAr
            ? 'المتصفح الحالي لا يدعم الكاميرا أو الميكروفون.'
            : 'Camera and microphone are not supported in this browser.'
        );
      }

      if (cancelled) return;

      // Ensure receive transceivers exist so even one-sided opt-in can see/hear the opponent
      if (!pc.getTransceivers().some((t) => t.sender.track?.kind === 'video')) {
        pc.addTransceiver('video', { direction: enableCamera ? 'sendrecv' : 'recvonly' });
      }
      if (!pc.getTransceivers().some((t) => t.sender.track?.kind === 'audio')) {
        pc.addTransceiver('audio', { direction: enableMic ? 'sendrecv' : 'recvonly' });
      }

      // Listen for opponent WebRTC signaling docs
      const q = query(rtcCol, orderBy('createdAt', 'asc'));
      const unsub = onSnapshot(
        q,
        async (snap) => {
          for (const change of snap.docChanges()) {
            if (change.type !== 'added') continue;
            const docId = change.doc.id;
            if (processedIdsRef.current.has(docId)) continue;
            processedIdsRef.current.add(docId);

            const data = change.doc.data() as {
              fromUid?: string;
              type?: 'offer' | 'answer' | 'candidate' | 'hangup';
              payload?: string;
            };
            if (!data.fromUid || data.fromUid === myUid || !data.type || !data.payload) continue;

            try {
              const parsed = JSON.parse(data.payload);
              if (data.type === 'offer' && !isWhite) {
                await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                await flushPendingIce(pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await sendSignal('answer', answer);
              } else if (data.type === 'answer' && isWhite) {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(parsed));
                  await flushPendingIce(pc);
                }
              } else if (data.type === 'candidate') {
                if (pc.remoteDescription) {
                  await pc.addIceCandidate(new RTCIceCandidate(parsed));
                } else {
                  pendingIceRef.current.push(parsed);
                }
              } else if (data.type === 'hangup') {
                setHasRemoteStream(false);
                setConnState('waiting');
              }
            } catch {
              // ignore malformed signaling packet
            }
          }
        },
        () => {
          if (!cancelled) setConnState('error');
        }
      );

      // White initiates the WebRTC offer
      if (isWhite) {
        try {
          setConnState('waiting');
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await sendSignal('offer', offer);
        } catch {
          if (!cancelled) setConnState('error');
        }
      } else {
        setConnState('waiting');
      }

      return () => {
        unsub();
      };
    };

    let cleanupSub: (() => void) | undefined;
    void setup().then((fn) => {
      cleanupSub = fn;
    });

    return () => {
      cancelled = true;
      cleanupSub?.();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      // Best-effort cleanup of signaling docs created by this user
      void getDocs(rtcCol)
        .then((snap) => {
          snap.forEach((d) => {
            if (d.data().fromUid === myUid) {
              void deleteDoc(d.ref).catch(() => {});
            }
          });
        })
        .catch(() => {});
    };
  }, [gameId, myUid, isWhite, enableCamera, enableMic, isAr]);

  const toggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length === 0) return;
    const next = !camOn;
    videoTracks.forEach((t) => {
      t.enabled = next;
    });
    setCamOn(next);
  };

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) return;
    const next = !micOn;
    audioTracks.forEach((t) => {
      t.enabled = next;
    });
    setMicOn(next);
  };

  const hasVideoTrack = Boolean(localStreamRef.current?.getVideoTracks().length || enableCamera);
  const hasAudioTrack = Boolean(localStreamRef.current?.getAudioTracks().length || enableMic);

  return (
    <div className="bg-[#0d0d12] border border-white/10 rounded-lg overflow-hidden">
      {/* Header Bar */}
      <div className="px-3 py-2 bg-[#09090d] border-b border-white/5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Video className="w-4 h-4 text-[#e4e4e7] shrink-0" />
          <span className="text-xs font-extrabold text-white truncate">
            {isAr ? 'الكاميرا والصوت المباشر' : 'Live Video & Audio'}
          </span>
          {connState === 'connected' ? (
            <span className="text-[10px] font-bold text-[#f4f4f5] shrink-0">
              {isAr ? 'متصل' : 'Live'}
            </span>
          ) : connState === 'error' ? (
            <span className="text-[10px] font-bold text-[#ff8784] shrink-0">
              {isAr ? 'غير متاح' : 'Offline'}
            </span>
          ) : (
            <Loader2 className="w-3 h-3 animate-spin text-[#a1a1aa] shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            aria-label={minimized ? (isAr ? 'توسيع' : 'Expand') : isAr ? 'تصغير' : 'Minimize'}
            className="p-1.5 rounded bg-[#121218] hover:bg-[#16161c] text-[#a1a1aa] cursor-pointer"
          >
            {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Close'}
              className="p-1.5 rounded bg-[#121218] hover:bg-[#ca3431]/25 text-[#a1a1aa] hover:text-[#ff8784] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {!minimized && (
        <div className="p-2.5 space-y-2.5">
          {mediaError && (
            <div className="flex items-center gap-2 text-[11px] font-bold text-[#f4f4f5] bg-[#e6912c]/15 border border-[#e6912c]/35 rounded-md p-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{mediaError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {/* Opponent Stream */}
            <div className="relative aspect-[4/3] rounded-md overflow-hidden bg-[#1a1917] border border-white/10">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              {!hasRemoteStream && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center bg-[#1a1917]">
                  <VideoOff className="w-5 h-5 text-[#6e6b66] mb-1" />
                  <span className="text-[10px] font-bold text-[#a1a1aa] truncate max-w-full">
                    {isAr ? `بانتظار ${opponentName}` : `Waiting for ${opponentName}`}
                  </span>
                </div>
              )}
              <span className="absolute bottom-1 start-1 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-bold text-white truncate max-w-[90%]">
                {opponentName}
              </span>
            </div>

            {/* Local Stream (mirrored) */}
            <div className="relative aspect-[4/3] rounded-md overflow-hidden bg-[#1a1917] border border-white/10">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover scale-x-[-1] ${!camOn ? 'opacity-0' : ''}`}
              />
              {!camOn && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center bg-[#1a1917]">
                  <VideoOff className="w-5 h-5 text-[#6e6b66] mb-1" />
                  <span className="text-[10px] font-bold text-[#a1a1aa]">
                    {isAr ? 'الكاميرا مغلقة' : 'Camera off'}
                  </span>
                </div>
              )}
              <span className="absolute bottom-1 start-1 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-bold text-[#f5d98a]">
                {isAr ? 'أنت' : 'You'}
              </span>
            </div>
          </div>

          {/* Live Controls */}
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={!hasAudioTrack || !localStreamRef.current?.getAudioTracks().length}
              onClick={toggleMic}
              className={`flex-1 py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 border cursor-pointer disabled:opacity-40 ${
                micOn
                  ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/45 text-[#f5d98a]'
                  : 'bg-[#ca3431]/20 border-[#ca3431]/40 text-[#ff8784]'
              }`}
            >
              {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span>{micOn ? (isAr ? 'المايك يعمل' : 'Mic On') : isAr ? 'مكتوم' : 'Muted'}</span>
            </button>

            <button
              type="button"
              disabled={!hasVideoTrack || !localStreamRef.current?.getVideoTracks().length}
              onClick={toggleCam}
              className={`flex-1 py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 border cursor-pointer disabled:opacity-40 ${
                camOn
                  ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/45 text-[#f5d98a]'
                  : 'bg-[#ca3431]/20 border-[#ca3431]/40 text-[#ff8784]'
              }`}
            >
              {camOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
              <span>{camOn ? (isAr ? 'الكاميرا تعمل' : 'Cam On') : isAr ? 'مغلقة' : 'Cam Off'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
