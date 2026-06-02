import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Phone, PhoneOff, Video, Mic, MicOff, VideoOff } from "lucide-react";
import { PerryAvatar } from "./Avatar";
import { toast } from "sonner";
import { playRingtone } from "@/lib/sounds";

interface MiniProfile { id: string; full_name: string; avatar_url: string | null }
type Kind = "audio" | "video";

type CallState =
  | { phase: "idle" }
  | { phase: "outgoing"; kind: Kind; peer: MiniProfile }
  | { phase: "incoming"; kind: Kind; from: MiniProfile; offer: RTCSessionDescriptionInit }
  | { phase: "in-call"; kind: Kind; peer: MiniProfile };

interface Props {
  me: MiniProfile | null;
  pendingCall: { peer: MiniProfile; kind: Kind } | null;
  onCallHandled: () => void;
  t: (k: any) => string;
}

const ICE: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export function CallManager({ me, pendingCall, onCallHandled, t }: Props) {
  const [state, setState] = useState<CallState>({ phase: "idle" });
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [duration, setDuration] = useState(0);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerIdRef = useRef<string | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const stopRingRef = useRef<(() => void) | null>(null);
  const callLogIdRef = useRef<string | null>(null);
  const startedAtRef = useRef<number>(0);

  function stopRing() {
    try { stopRingRef.current?.(); } catch {}
    stopRingRef.current = null;
  }

  async function createCallLog(peerId: string, kind: Kind, asCaller: boolean) {
    if (!me) return;
    const { data } = await supabase.from("call_logs").insert({
      caller_id: asCaller ? me.id : peerId,
      callee_id: asCaller ? peerId : me.id,
      kind,
      status: "ringing",
      duration_seconds: 0,
    }).select("id").maybeSingle();
    callLogIdRef.current = (data as any)?.id ?? null;
  }

  async function finalizeCallLog(status: "completed" | "missed" | "declined" | "failed") {
    const id = callLogIdRef.current;
    if (!id) return;
    const dur = startedAtRef.current
      ? Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000))
      : 0;
    await supabase.from("call_logs").update({
      status,
      duration_seconds: dur,
      ended_at: new Date().toISOString(),
    }).eq("id", id);
    callLogIdRef.current = null;
    startedAtRef.current = 0;
  }

  function sendSignal(toId: string, type: string, data?: any) {
    if (!me) return;
    const ch = supabase.channel(`call:${toId}`);
    ch.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        ch.send({ type: "broadcast", event: "signal", payload: { type, from: me.id, data } })
          .finally(() => { try { supabase.removeChannel(ch); } catch {} });
      }
    });
  }

  function attachStreams() {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }

  function cleanup(notifyPeer = false) {
    const pid = peerIdRef.current;
    if (notifyPeer && pid) sendSignal(pid, "hangup");
    stopRing();
    // Finalize log based on current phase
    setState((s) => {
      const status =
        s.phase === "in-call" ? "completed"
        : s.phase === "incoming" ? (notifyPeer ? "declined" : "missed")
        : s.phase === "outgoing" ? (notifyPeer ? "completed" : "missed")
        : "completed";
      void finalizeCallLog(status as any);
      return { phase: "idle" };
    });
    try { pcRef.current?.close(); } catch {}
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    localStreamRef.current = null;
    peerIdRef.current = null;
    pendingIceRef.current = [];
    setMuted(false); setCamOff(false); setDuration(0);
  }

  function createPc(peerId: string) {
    const pc = new RTCPeerConnection(ICE);
    pc.onicecandidate = (e) => {
      if (e.candidate) sendSignal(peerId, "ice", e.candidate.toJSON());
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = stream;
    };
    pcRef.current = pc;
    return pc;
  }

  async function getMedia(kind: Kind) {
    // Use relaxed constraints — fixed width/height fails on many devices ("Could not start video source").
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: kind === "video" ? { facingMode: "user" } : false,
      });
    } catch (e: any) {
      // Retry with even simpler constraints
      if (kind === "video") {
        try {
          return await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        } catch {}
        // Last resort: audio-only fallback
        toast.error("Camera unavailable — switching to voice");
        return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
      throw e;
    }
  }

  // Listen on my own channel
  useEffect(() => {
    if (!me) return;
    const ch = supabase.channel(`call:${me.id}`, { config: { broadcast: { self: false } } });
    ch.on("broadcast", { event: "signal" }, async ({ payload }) => {
      const { type, from, data } = payload as any;
      if (type === "offer") {
        const { data: p } = await supabase.from("profiles")
          .select("id, full_name, avatar_url").eq("id", from).maybeSingle();
        if (!p) return;
        peerIdRef.current = from;
        // Incoming ringtone + log
        stopRing();
        stopRingRef.current = playRingtone("incoming") ?? null;
        void createCallLog(from, data.kind, false);
        setState({ phase: "incoming", kind: data.kind, from: p as any, offer: data.sdp });
      } else if (type === "answer") {
        if (pcRef.current) {
          try { await pcRef.current.setRemoteDescription(data); } catch {}
          for (const c of pendingIceRef.current) {
            try { await pcRef.current.addIceCandidate(c); } catch {}
          }
          pendingIceRef.current = [];
        }
        stopRing();
        startedAtRef.current = Date.now();
        setState((s) => s.phase === "outgoing"
          ? { phase: "in-call", kind: s.kind, peer: s.peer } : s);
      } else if (type === "ice") {
        if (pcRef.current?.remoteDescription) {
          try { await pcRef.current.addIceCandidate(data); } catch {}
        } else {
          pendingIceRef.current.push(data);
        }
      } else if (type === "hangup") {
        toast(t("callEnded"));
        cleanup(false);
      }
    }).subscribe();
    return () => { try { supabase.removeChannel(ch); } catch {} };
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
        const stream = await getMedia(kind);
        localStreamRef.current = stream;
        const pc = createPc(peer.id);
        stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal(peer.id, "offer", { kind, sdp: offer });
        stopRingRef.current = playRingtone("outgoing") ?? null;
        void createCallLog(peer.id, kind, true);
        setState({ phase: "outgoing", kind, peer });
      } catch (e: any) {
        toast.error(e?.message || "Could not start call. Check camera/mic permissions.");
        cleanup(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCall]);

  // Attach local video when phase changes
  useEffect(() => { attachStreams(); }, [state.phase]);

  // Duration timer
  useEffect(() => {
    if (state.phase !== "in-call") return;
    const i = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(i);
  }, [state.phase]);

  async function acceptCall() {
    if (state.phase !== "incoming") return;
    const { kind, from, offer } = state;
    try {
      stopRing();
      const stream = await getMedia(kind);
      localStreamRef.current = stream;
      const pc = createPc(from.id);
      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sendSignal(from.id, "answer", answer);
      for (const c of pendingIceRef.current) {
        try { await pc.addIceCandidate(c); } catch {}
      }
      pendingIceRef.current = [];
      startedAtRef.current = Date.now();
      setState({ phase: "in-call", kind, peer: from });
    } catch (e: any) {
      toast.error(e?.message || "Could not answer");
      cleanup(true);
    }
  }

  function toggleMute() {
    const s = localStreamRef.current; if (!s) return;
    const next = !muted;
    s.getAudioTracks().forEach((tr) => (tr.enabled = !next));
    setMuted(next);
  }
  function toggleCam() {
    const s = localStreamRef.current; if (!s) return;
    const next = !camOff;
    s.getVideoTracks().forEach((tr) => (tr.enabled = !next));
    setCamOff(next);
  }

  if (state.phase === "idle") return null;

  const mm = String(Math.floor(duration / 60)).padStart(2, "0");
  const ss = String(duration % 60).padStart(2, "0");

  return (
    <Dialog open onOpenChange={(o) => !o && cleanup(true)}>
      <DialogContent className="max-w-md overflow-hidden border-0 p-0">
        <div className="flex flex-col items-center gap-4 px-6 py-8 text-primary-foreground"
          style={{ backgroundImage: "var(--gradient-primary)" }}>

          {state.phase === "incoming" && (
            <>
              <div className="text-xs uppercase tracking-widest opacity-80">
                {state.kind === "video" ? t("videoCall") : t("voiceCall")}
              </div>
              <PerryAvatar name={state.from.full_name} avatarUrl={state.from.avatar_url} size="lg" />
              <div className="text-xl font-semibold">{state.from.full_name}</div>
              <div className="text-sm opacity-80">{t("calling")}…</div>
              <div className="mt-2 flex gap-4">
                <Button size="icon" onClick={() => cleanup(true)}
                  className="h-14 w-14 rounded-full bg-red-500 text-white hover:bg-red-600"
                  aria-label={t("endCall")}>
                  <PhoneOff className="h-6 w-6" />
                </Button>
                <Button size="icon" onClick={acceptCall}
                  className="h-14 w-14 rounded-full bg-green-500 text-white hover:bg-green-600"
                  aria-label={t("voiceCall")}>
                  <Phone className="h-6 w-6" />
                </Button>
              </div>
            </>
          )}

          {state.phase === "outgoing" && (
            <>
              <div className="text-xs uppercase tracking-widest opacity-80">
                {state.kind === "video" ? t("videoCall") : t("voiceCall")}
              </div>
              <PerryAvatar name={state.peer.full_name} avatarUrl={state.peer.avatar_url} size="lg" />
              <div className="text-xl font-semibold">{state.peer.full_name}</div>
              <div className="text-sm opacity-80">{t("calling")}…</div>
              {state.kind === "video" && (
                <video ref={localVideoRef} autoPlay playsInline muted
                  className="w-40 rounded-lg bg-black/30" />
              )}
              <Button size="icon" onClick={() => cleanup(true)}
                className="h-14 w-14 rounded-full bg-red-500 text-white hover:bg-red-600"
                aria-label={t("endCall")}>
                <PhoneOff className="h-6 w-6" />
              </Button>
            </>
          )}

          {state.phase === "in-call" && (
            <>
              <div className="text-xs uppercase tracking-widest opacity-80">
                {state.kind === "video" ? t("videoCall") : t("voiceCall")} · {mm}:{ss}
              </div>
              {state.kind === "video" ? (
                <div className="relative w-full">
                  <video ref={remoteVideoRef} autoPlay playsInline
                    className="aspect-video w-full rounded-lg bg-black" />
                  <video ref={localVideoRef} autoPlay playsInline muted
                    className="absolute bottom-2 end-2 w-24 rounded-lg border-2 border-white/40 bg-black" />
                </div>
              ) : (
                <>
                  <PerryAvatar name={state.peer.full_name} avatarUrl={state.peer.avatar_url} size="lg" />
                  <div className="text-xl font-semibold">{state.peer.full_name}</div>
                  <video ref={remoteVideoRef} autoPlay playsInline className="hidden" />
                </>
              )}
              <div className="mt-2 flex items-center gap-3">
                <Button size="icon" variant="secondary" onClick={toggleMute}
                  className="h-12 w-12 rounded-full">
                  {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </Button>
                {state.kind === "video" && (
                  <Button size="icon" variant="secondary" onClick={toggleCam}
                    className="h-12 w-12 rounded-full">
                    {camOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                  </Button>
                )}
                <Button size="icon" onClick={() => cleanup(true)}
                  className="h-14 w-14 rounded-full bg-red-500 text-white hover:bg-red-600"
                  aria-label={t("endCall")}>
                  <PhoneOff className="h-6 w-6" />
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}