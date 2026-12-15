import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Phone, PhoneOff, Video, Mic, MicOff, VideoOff } from "lucide-react";
import { PerryAvatar } from "./Avatar";
import { toast } from "sonner";
import { playRingtone, playCallConnected, playCallEnded, playCallMissed } from "@/lib/sounds";
import { getCallToken } from "@/lib/livekit.functions";
import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";

interface MiniProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
}
type Kind = "audio" | "video";

type CallState =
  | { phase: "idle" }
  | { phase: "outgoing"; kind: Kind; peer: MiniProfile }
  | { phase: "incoming"; kind: Kind; from: MiniProfile }
  | { phase: "in-call"; kind: Kind; peer: MiniProfile };

interface Props {
  me: MiniProfile | null;
  pendingCall: { peer: MiniProfile; kind: Kind } | null;
  onCallHandled: () => void;
  t: (k: any) => string;
}

export function CallManager({ me, pendingCall, onCallHandled, t }: Props) {
  const [state, setState] = useState<CallState>({ phase: "idle" });
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [duration, setDuration] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const stopRingRef = useRef<(() => void) | null>(null);
  const callLogIdRef = useRef<string | null>(null);
  const startedAtRef = useRef<number>(0);
  const phaseRef = useRef<CallState["phase"]>("idle");

  useEffect(() => {
    phaseRef.current = state.phase;
  }, [state.phase]);

  function stopRing() {
    try {
      stopRingRef.current?.();
    } catch {
      /* swallow */
    }
    stopRingRef.current = null;
  }

  async function createCallLog(peerId: string, kind: Kind, asCaller: boolean) {
    if (!me) return;
    const { data } = await supabase
      .from("call_logs")
      .insert({
        caller_id: asCaller ? me.id : peerId,
        callee_id: asCaller ? peerId : me.id,
        kind,
        status: "ringing",
        duration_seconds: 0,
      })
      .select("id")
      .maybeSingle();
    callLogIdRef.current = (data as any)?.id ?? null;
  }

  async function finalizeCallLog(status: "completed" | "missed" | "declined" | "failed") {
    const id = callLogIdRef.current;
    if (!id) return;
    const dur = startedAtRef.current
      ? Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 0;
    await supabase
      .from("call_logs")
      .update({
        status,
        duration_seconds: dur,
        ended_at: new Date().toISOString(),
      })
      .eq("id", id);
    callLogIdRef.current = null;
    startedAtRef.current = 0;
  }

  function sendSignal(toId: string, type: string, data?: any) {
    if (!me) return;
    const ch = supabase.channel(`call:${toId}`);
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        ch.send({
          type: "broadcast",
          event: "signal",
          payload: { type, from: me.id, data },
        }).finally(() => {
          try {
            supabase.removeChannel(ch);
          } catch {
            /* swallow */
          }
        });
      }
    });
  }

  function attachRemote(track: RemoteTrack) {
    if (track.kind === Track.Kind.Video && remoteVideoRef.current) {
      track.attach(remoteVideoRef.current);
    } else if (track.kind === Track.Kind.Audio && remoteAudioRef.current) {
      track.attach(remoteAudioRef.current);
    }
  }

  async function joinRoom(peerId: string, kind: Kind) {
    const grant = await getCallToken({ data: { peerId, kind } });
    const room = new Room({ adaptiveStream: true, dynacast: true });
    roomRef.current = room;
    room
      .on(RoomEvent.TrackSubscribed, (track) => attachRemote(track))
      .on(RoomEvent.Disconnected, () => cleanup(false));
    await room.connect(grant.url, grant.token);
    await room.localParticipant.setMicrophoneEnabled(true);
    if (kind === "video") await room.localParticipant.setCameraEnabled(true);
    attachLocalVideo();
    return room;
  }

  function attachLocalVideo() {
    const room = roomRef.current;
    const el = localVideoRef.current;
    if (!room || !el) return;
    const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
    pub?.videoTrack?.attach(el);
  }

  function cleanup(notifyPeer = false) {
    const pid = peerIdRef.current;
    if (notifyPeer && pid) sendSignal(pid, "hangup");
    stopRing();
    const phase = phaseRef.current;
    const status: "completed" | "missed" | "declined" | "failed" =
      phase === "in-call"
        ? "completed"
        : phase === "incoming"
          ? notifyPeer
            ? "declined"
            : "missed"
          : phase === "outgoing"
            ? "missed"
            : "completed";
    try {
      if (status === "completed") playCallEnded();
      else if (status !== "declined") playCallMissed();
    } catch {
      /* swallow */
    }
    void finalizeCallLog(status);
    try {
      roomRef.current?.disconnect();
    } catch {
      /* swallow */
    }
    roomRef.current = null;
    peerIdRef.current = null;
    setMuted(false);
    setCamOff(false);
    setDuration(0);
    setState({ phase: "idle" });
  }

  // Listen on my own signaling channel
  useEffect(() => {
    if (!me) return;
    const ch = supabase.channel(`call:${me.id}`, { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "signal" }, async ({ payload }) => {
      const { type, from, data } = payload as any;
      if (type === "invite") {
        if (phaseRef.current !== "idle") {
          sendSignal(from, "hangup");
          return;
        }
        const { data: p } = await supabase
          .from("profiles")
          .select("id, full_name, avatar_url")
          .eq("id", from)
          .maybeSingle();
        if (!p) return;
        peerIdRef.current = from;
        stopRing();
        stopRingRef.current = playRingtone("incoming") ?? null;
        void createCallLog(from, data.kind, false);
        setState({ phase: "incoming", kind: data.kind, from: p as any });
      } else if (type === "accept") {
        stopRing();
        playCallConnected();
        startedAtRef.current = Date.now();
        setState((s) =>
          s.phase === "outgoing" ? { phase: "in-call", kind: s.kind, peer: s.peer } : s,
        );
      } else if (type === "hangup") {
        toast(t("callEnded"));
        cleanup(false);
      }
    }).subscribe();
    return () => {
      try {
        supabase.removeChannel(ch);
      } catch {
        /* swallow */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);

  // Outgoing trigger
  useEffect(() => {
    if (!pendingCall || !me) return;
    const { peer, kind } = pendingCall;
    onCallHandled();
    (async () => {
      try {
        peerIdRef.current = peer.id;
        setState({ phase: "outgoing", kind, peer });
        await joinRoom(peer.id, kind);
        sendSignal(peer.id, "invite", { kind });
        stopRingRef.current = playRingtone("outgoing") ?? null;
        void createCallLog(peer.id, kind, true);
      } catch (e: any) {
        toast.error(e?.message || "Could not start call. Check camera/mic permissions.");
        cleanup(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCall]);

  // Re-attach local preview when the layout changes
  useEffect(() => {
    attachLocalVideo();
  }, [state.phase]);

  // Duration timer
  useEffect(() => {
    if (state.phase !== "in-call") return;
    const i = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(i);
  }, [state.phase]);

  async function acceptCall() {
    if (state.phase !== "incoming") return;
    const { kind, from } = state;
    try {
      stopRing();
      const room = await joinRoom(from.id, kind);
      room.remoteParticipants.forEach((p) =>
        p.trackPublications.forEach((pub) => pub.track && attachRemote(pub.track as RemoteTrack)),
      );
      sendSignal(from.id, "accept");
      playCallConnected();
      startedAtRef.current = Date.now();
      setState({ phase: "in-call", kind, peer: from });
    } catch (e: any) {
      toast.error(e?.message || "Could not answer");
      cleanup(true);
    }
  }

  async function toggleMute() {
    const room = roomRef.current;
    if (!room) return;
    const next = !muted;
    await room.localParticipant.setMicrophoneEnabled(!next);
    setMuted(next);
  }
  async function toggleCam() {
    const room = roomRef.current;
    if (!room) return;
    const next = !camOff;
    await room.localParticipant.setCameraEnabled(!next);
    if (!next) attachLocalVideo();
    setCamOff(next);
  }

  if (state.phase === "idle") return null;

  const mm = String(Math.floor(duration / 60)).padStart(2, "0");
  const ss = String(duration % 60).padStart(2, "0");

  const person = state.phase === "incoming" ? state.from : state.peer;
  const isVideo = state.kind === "video";
  const pillBtn = "h-12 w-12 rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25";
  const endBtn =
    "h-14 w-14 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90";

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex flex-col text-white animate-in fade-in duration-300"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 30%, color-mix(in oklch, var(--primary) 55%, black), oklch(0.12 0.02 270))",
      }}
    >
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      <header className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <div className="truncate text-base font-semibold">{person.full_name}</div>
          <div className="text-xs opacity-75">
            {isVideo ? t("videoCall") : t("voiceCall")}
            {state.phase === "in-call" ? ` · ${mm}:${ss}` : ` · ${t("calling")}…`}
          </div>
        </div>
        {state.phase === "in-call" && (
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[oklch(0.75_0.18_145)]" /> LIVE
          </span>
        )}
      </header>

      <main className="relative flex flex-1 items-center justify-center p-4">
        {state.phase === "in-call" && isVideo ? (
          <div className="grid h-full w-full max-w-6xl gap-3 md:grid-cols-2">
            <div className="relative overflow-hidden rounded-3xl bg-black/60 ring-1 ring-white/10">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-3 start-3 rounded-full bg-black/50 px-3 py-1 text-xs">
                {person.full_name}
              </span>
            </div>
            <div className="relative hidden overflow-hidden rounded-3xl bg-black/60 ring-1 ring-white/10 md:block">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
              />
              <span className="absolute bottom-3 start-3 rounded-full bg-black/50 px-3 py-1 text-xs">
                {t("you") || "You"}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-5">
            <div
              className={
                state.phase === "in-call" ? "" : "rounded-full ring-4 ring-white/20 animate-pulse"
              }
            >
              <div className="scale-[2.2] p-6">
                <PerryAvatar name={person.full_name} avatarUrl={person.avatar_url} size="lg" />
              </div>
            </div>
            <div className="mt-8 text-2xl font-semibold">{person.full_name}</div>
            {state.phase === "outgoing" && isVideo && (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-48 -scale-x-100 rounded-2xl bg-black/40"
              />
            )}
          </div>
        )}
      </main>

      <footer className="flex justify-center px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3 rounded-full bg-black/40 px-4 py-3 ring-1 ring-white/10 backdrop-blur-xl">
          {state.phase === "incoming" && (
            <>
              <Button
                size="icon"
                onClick={() => cleanup(true)}
                className={endBtn}
                aria-label={t("endCall")}
              >
                <PhoneOff className="h-6 w-6" />
              </Button>
              <Button
                size="icon"
                onClick={acceptCall}
                aria-label={t("voiceCall")}
                className="h-14 w-14 rounded-full bg-[oklch(0.65_0.18_145)] text-white hover:bg-[oklch(0.6_0.18_145)]"
              >
                <Phone className="h-6 w-6" />
              </Button>
            </>
          )}
          {state.phase === "outgoing" && (
            <Button
              size="icon"
              onClick={() => cleanup(true)}
              className={endBtn}
              aria-label={t("endCall")}
            >
              <PhoneOff className="h-6 w-6" />
            </Button>
          )}
          {state.phase === "in-call" && (
            <>
              <Button size="icon" onClick={toggleMute} className={pillBtn} aria-pressed={muted}>
                {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              {isVideo && (
                <Button size="icon" onClick={toggleCam} className={pillBtn} aria-pressed={camOff}>
                  {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </Button>
              )}
              <Button
                size="icon"
                onClick={() => cleanup(true)}
                className={endBtn}
                aria-label={t("endCall")}
              >
                <PhoneOff className="h-6 w-6" />
              </Button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
