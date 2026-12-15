import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/use-me";
import { getCallToken } from "@/lib/livekit.functions";
import { playRingtone, playCallConnected, playCallEnded, playCallMissed } from "@/lib/sounds";
import { usePerry } from "@/lib/perry-context";
import { PerryAvatar } from "@/components/perry/Avatar";
import { Button } from "@/components/ui/button";
import { Room, RoomEvent, Track, type RemoteTrack } from "livekit-client";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Video as VideoIcon,
  PhoneIncoming,
} from "lucide-react";

type Kind = "audio" | "video";
type Phase = "loading" | "denied" | "ended" | "incoming" | "outgoing" | "in-call";

interface CallLogRow {
  id: string;
  caller_id: string;
  callee_id: string;
  kind: string;
  status: string;
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
}

interface Peer {
  id: string;
  full_name: string;
  avatar_url: string | null;
}

/**
 * Full-screen call surface at /calls/$callId (handoff item 6).
 *
 * Deep-linkable: opens an existing call log by id — answer a ringing call,
 * watch an outgoing ring, join the in-call HUD, or review a finished call.
 * It speaks the SAME signaling protocol as the in-chat CallManager overlay
 * (broadcast `call:{peerId}` events invite/accept/hangup + getCallToken for
 * LiveKit rooms) but runs its own instance: the overlay flow is untouched,
 * so a route bug can never break in-chat calling (see AGENTS.md).
 *
 * Leaving this page (back / route change) ends your side of the call.
 */
function CallPage() {
  const { callId } = Route.useParams();
  const navigate = useNavigate();
  const me = useMe();
  const { t, lang } = usePerry();

  const [phase, setPhase] = useState<Phase>("loading");
  const [log, setLog] = useState<CallLogRow | null>(null);
  const [peer, setPeer] = useState<Peer | null>(null);
  const [kind, setKind] = useState<Kind>("audio");
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [duration, setDuration] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const phaseRef = useRef<Phase>("loading");
  const meIdRef = useRef<string | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const logIdRef = useRef<string | null>(null);
  const startedAtRef = useRef(0);
  const stopRingRef = useRef<(() => void) | null>(null);
  const joinedRef = useRef(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  /* ---------------- load call log + peer ---------------- */

  useEffect(() => {
    if (!me) return;
    let cancelled = false;
    (async () => {
      const { data: row } = await supabase
        .from("call_logs")
        .select("*")
        .eq("id", callId)
        .maybeSingle();
      if (cancelled) return;
      if (!row) {
        setPhase("denied");
        return;
      }
      const r = row as CallLogRow;
      const myId = me.id;
      if (r.caller_id !== myId && r.callee_id !== myId) {
        setPhase("denied");
        return;
      }
      const otherId = r.caller_id === myId ? r.callee_id : r.caller_id;
      const { data: p } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .eq("id", otherId)
        .maybeSingle();
      if (cancelled) return;
      setLog(r);
      setKind(r.kind === "video" ? "video" : "audio");
      peerIdRef.current = otherId;
      logIdRef.current = r.id;
      setPeer((p as Peer) ?? { id: otherId, full_name: "…", avatar_url: null });
      if (r.ended_at) {
        setDuration(r.duration_seconds ?? 0);
        setPhase("ended");
      } else if (r.caller_id === myId) {
        setPhase("outgoing");
      } else {
        setPhase("incoming");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [callId, me]);

  /* ---------------- signaling (same protocol as CallManager) ---------------- */

  function sendSignal(toId: string, type: string, data?: unknown) {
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

  async function finalize(status: "completed" | "missed" | "declined" | "failed") {
    try {
      if (status === "completed") playCallEnded();
      else if (status !== "declined") playCallMissed();
    } catch {
      /* swallow */
    }
    const id = logIdRef.current;
    if (!id) return;
    const dur = startedAtRef.current
      ? Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 0;
    const { data } = await supabase
      .from("call_logs")
      .update({
        status,
        duration_seconds: dur,
        ended_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (data) setLog(data as CallLogRow);
    setDuration(dur);
    logIdRef.current = null;
    startedAtRef.current = 0;
  }

  function stopRing() {
    try {
      stopRingRef.current?.();
    } catch {
      /* swallow */
    }
    stopRingRef.current = null;
  }

  function attachRemote(track: RemoteTrack) {
    if (track.kind === Track.Kind.Video && remoteVideoRef.current) {
      track.attach(remoteVideoRef.current);
    } else if (track.kind === Track.Kind.Audio && remoteAudioRef.current) {
      track.attach(remoteAudioRef.current);
    }
  }

  function attachLocalVideo() {
    const room = roomRef.current;
    const el = localVideoRef.current;
    if (!room || !el) return;
    const pub = room.localParticipant.getTrackPublication(Track.Source.Camera);
    pub?.videoTrack?.attach(el);
  }

  async function joinRoom(peerId: string, k: Kind) {
    if (joinedRef.current && roomRef.current) return roomRef.current;
    joinedRef.current = true;
    try {
      const grant = await getCallToken({ data: { peerId, kind: k } });
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      room
        .on(RoomEvent.TrackSubscribed, (track) => attachRemote(track))
        .on(RoomEvent.Disconnected, () => {
          if (phaseRef.current === "in-call") void remoteHangup();
        });
      await room.connect(grant.url, grant.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      if (k === "video") await room.localParticipant.setCameraEnabled(true);
      // pick up tracks the peer already published
      room.remoteParticipants.forEach((p) =>
        p.trackPublications.forEach((pub) => pub.track && attachRemote(pub.track as RemoteTrack)),
      );
      attachLocalVideo();
      return room;
    } catch (e) {
      joinedRef.current = false;
      throw e;
    }
  }

  async function remoteHangup() {
    stopRing();
    toast(t("callEnded"));
    await finalize(phaseRef.current === "in-call" ? "completed" : "missed");
    try {
      roomRef.current?.disconnect();
    } catch {
      /* swallow */
    }
    roomRef.current = null;
    setPhase("ended");
  }

  /* listener: keep alive across phase changes (protocol mirrors CallManager) */
  useEffect(() => {
    if (!me) return;
    const ch = supabase.channel(`call:${me.id}`, { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "signal" }, async ({ payload }) => {
      const { type } = payload as { type: string };
      if (type === "hangup") {
        void remoteHangup();
      } else if (type === "accept" && phaseRef.current === "outgoing") {
        stopRing();
        playCallConnected();
        startedAtRef.current = startedAtRef.current || Date.now();
        setPhase("in-call");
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

  /* outgoing: ring the peer (log already exists — we are the caller) */
  useEffect(() => {
    if (phase !== "outgoing" || !peerIdRef.current || joinedRef.current) return;
    const pid = peerIdRef.current;
    (async () => {
      try {
        await joinRoom(pid, kind);
        sendSignal(pid, "invite", { kind });
        stopRingRef.current = playRingtone("outgoing") ?? null;
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Could not start call";
        toast.error(msg);
        void finishAs("failed");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  /* incoming: ring until accept/decline */
  useEffect(() => {
    if (phase !== "incoming") return;
    stopRingRef.current = playRingtone("incoming") ?? null;
    return () => stopRing();
  }, [phase]);

  /* duration timer */
  useEffect(() => {
    if (phase !== "in-call") return;
    const i = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(i);
  }, [phase]);

  /* re-attach local preview when the surface changes */
  useEffect(() => {
    attachLocalVideo();
  }, [phase]);

  /* leaving the page ends your side of the call */
  useEffect(() => {
    return () => {
      stopRing();
      const p = phaseRef.current;
      if (p === "in-call" || p === "outgoing" || p === "incoming") {
        const pid = peerIdRef.current;
        if (pid) sendSignal(pid, "hangup");
        void finalize(p === "in-call" ? "completed" : "missed");
      }
      try {
        roomRef.current?.disconnect();
      } catch {
        /* swallow */
      }
      roomRef.current = null;
      joinedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- actions ---------------- */

  async function finishAs(status: "completed" | "missed" | "declined" | "failed") {
    stopRing();
    await finalize(status);
    try {
      roomRef.current?.disconnect();
    } catch {
      /* swallow */
    }
    roomRef.current = null;
    joinedRef.current = false;
    setPhase("ended");
  }

  async function acceptCall() {
    if (phase !== "incoming" || !peerIdRef.current) return;
    const pid = peerIdRef.current;
    try {
      stopRing();
      await joinRoom(pid, kind);
      sendSignal(pid, "accept");
      playCallConnected();
      startedAtRef.current = Date.now();
      setPhase("in-call");
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Could not answer";
      toast.error(msg);
      void finishAs("failed");
    }
  }

  async function hangUp() {
    if (!peerIdRef.current) return;
    sendSignal(peerIdRef.current, "hangup");
    await finishAs(
      phase === "in-call" ? "completed" : phase === "incoming" ? "declined" : "missed",
    );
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

  /* ---------------- render ---------------- */

  const mm = String(Math.floor(duration / 60)).padStart(2, "0");
  const ss = String(duration % 60).padStart(2, "0");
  const isVideo = kind === "video";
  const pillBtn = "h-12 w-12 rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25";
  const endBtn =
    "h-14 w-14 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90";

  const statusLabel =
    log?.status === "completed"
      ? t("callCompleted")
      : log?.status === "declined"
        ? t("callDeclined")
        : log?.status === "failed"
          ? t("callFailed")
          : t("callMissed");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={peer?.full_name ? `${t("voiceCall")} — ${peer.full_name}` : "Call"}
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="fixed inset-0 z-[100] flex flex-col text-white"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 30%, color-mix(in oklch, var(--primary) 45%, var(--surface-dark)), var(--surface-dark))",
      }}
    >
      <audio ref={remoteAudioRef} autoPlay className="hidden" />

      {/* header */}
      <header className="flex items-center justify-between gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => void navigate({ to: "/chat" })}
          aria-label={t("backToChats")}
          className="rounded-full text-white hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-5 w-5 rtl:-scale-x-100" />
        </Button>
        <div className="min-w-0 flex-1 text-center">
          {peer && <div className="truncate text-base font-semibold">{peer.full_name}</div>}
          <div className="text-xs opacity-75">
            {phase === "in-call"
              ? `${isVideo ? t("videoCall") : t("voiceCall")} · ${mm}:${ss}`
              : phase === "outgoing"
                ? `${t("calling")}…`
                : phase === "incoming"
                  ? t("incomingCall")
                  : phase === "ended"
                    ? `${statusLabel} · ${mm}:${ss}`
                    : ""}
          </div>
        </div>
        {phase === "in-call" && (
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs ring-1 ring-white/10">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--online)]" />
            LIVE
          </span>
        )}
        {phase !== "in-call" && <span className="w-10" aria-hidden />}
      </header>

      <main className="relative flex flex-1 items-center justify-center overflow-hidden p-4">
        {phase === "loading" && (
          <div className="flex flex-col items-center gap-3 opacity-80">
            <Loader2 className="h-8 w-8 animate-spin" />
            <span className="text-sm">{t("loading")}</span>
          </div>
        )}

        {phase === "denied" && (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
              <PhoneIncoming className="h-7 w-7 opacity-80" />
            </div>
            <h1 className="text-xl font-semibold">{t("callNoAccess")}</h1>
            <p className="text-sm text-white/70">{t("callNoAccessHint")}</p>
            <Button
              onClick={() => void navigate({ to: "/chat" })}
              className="rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary)]/90"
            >
              {t("backToChats")}
            </Button>
          </div>
        )}

        {phase === "ended" && (
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            {peer && (
              <div className="scale-[1.6] p-4">
                <PerryAvatar name={peer.full_name} avatarUrl={peer.avatar_url} size="lg" />
              </div>
            )}
            <div className="mt-6 rounded-2xl bg-black/30 px-6 py-4 ring-1 ring-white/10">
              <div className="text-sm uppercase tracking-widest opacity-60">{statusLabel}</div>
              <div className="mt-1 font-mono text-3xl font-semibold tabular-nums">
                {mm}:{ss}
              </div>
            </div>
            <Button
              onClick={() => void navigate({ to: "/chat" })}
              className="mt-2 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary)]/90"
            >
              {t("backToChats")}
            </Button>
          </div>
        )}

        {(phase === "incoming" || phase === "outgoing") && peer && (
          <div className="flex flex-col items-center gap-5">
            <div className="rounded-full ring-4 ring-white/20 animate-pulse">
              <div className="scale-[2.2] p-6">
                <PerryAvatar name={peer.full_name} avatarUrl={peer.avatar_url} size="lg" />
              </div>
            </div>
            <div className="mt-8 text-2xl font-semibold">{peer.full_name}</div>
            <div className="text-sm text-white/70">
              {phase === "outgoing"
                ? `${t("calling")}…`
                : `${t("incomingCall")} · ${isVideo ? t("videoCall") : t("voiceCall")}`}
            </div>
            {phase === "outgoing" && isVideo && (
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-44 -scale-x-100 rounded-2xl bg-black/40 ring-1 ring-white/10"
              />
            )}
          </div>
        )}

        {phase === "in-call" && (
          <div className="grid h-full w-full max-w-6xl gap-3 md:grid-cols-2">
            <div className="relative min-h-[40vh] overflow-hidden rounded-3xl bg-black/50 ring-1 ring-white/10">
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="h-full w-full object-cover"
              />
              {!isVideo && peer && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="scale-[1.8]">
                    <PerryAvatar name={peer.full_name} avatarUrl={peer.avatar_url} size="lg" />
                  </div>
                </div>
              )}
              {peer && (
                <span className="absolute bottom-3 start-3 rounded-full bg-black/50 px-3 py-1 text-xs ring-1 ring-white/10">
                  {peer.full_name}
                </span>
              )}
            </div>
            {isVideo && (
              <div className="relative hidden min-h-[40vh] overflow-hidden rounded-3xl bg-black/50 ring-1 ring-white/10 md:block">
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
                <span className="absolute bottom-3 start-3 rounded-full bg-black/50 px-3 py-1 text-xs ring-1 ring-white/10">
                  {t("you")}
                </span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* controls */}
      <footer className="flex justify-center px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-3 rounded-full bg-black/40 px-4 py-3 ring-1 ring-white/10 backdrop-blur-xl">
          {phase === "incoming" && (
            <>
              <Button
                size="icon"
                onClick={() => void hangUp()}
                className={endBtn}
                aria-label={t("endCall")}
              >
                <PhoneOff className="h-6 w-6" />
              </Button>
              <Button
                size="icon"
                onClick={() => void acceptCall()}
                aria-label={t("acceptCall")}
                className="h-14 w-14 rounded-full bg-[var(--online)] text-white hover:bg-[var(--online)]/90"
              >
                <Phone className="h-6 w-6" />
              </Button>
            </>
          )}
          {phase === "outgoing" && (
            <Button
              size="icon"
              onClick={() => void hangUp()}
              className={endBtn}
              aria-label={t("cancelCall")}
            >
              <PhoneOff className="h-6 w-6" />
            </Button>
          )}
          {phase === "in-call" && (
            <>
              <Button
                size="icon"
                onClick={() => void toggleMute()}
                className={pillBtn}
                aria-pressed={muted}
                aria-label={t("mute")}
              >
                {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              {isVideo && (
                <Button
                  size="icon"
                  onClick={() => void toggleCam()}
                  className={pillBtn}
                  aria-pressed={camOff}
                  aria-label={t("toggleVideo")}
                >
                  {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                </Button>
              )}
              <Button
                size="icon"
                onClick={() => void hangUp()}
                className={endBtn}
                aria-label={t("endCall")}
              >
                <PhoneOff className="h-6 w-6" />
              </Button>
            </>
          )}
          {(phase === "loading" || phase === "denied" || phase === "ended") && (
            <span className="px-2 text-sm text-white/50">
              <VideoIcon className="mr-2 inline h-4 w-4 opacity-0" aria-hidden />
              {t("voiceCall")}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}

export const Route = createFileRoute("/calls/$callId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Call — Perry" },
      { name: "description", content: "Perry Connect full-screen call." },
    ],
  }),
  component: CallPage,
});
