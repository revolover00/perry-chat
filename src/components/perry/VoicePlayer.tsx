import { useEffect, useMemo, useRef, useState } from "react";
import { Play, Pause, Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSignedUrl } from "./SecureMedia";

function fmt(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

// Deterministic pseudo-random bars from URL so each clip has stable shape
function bars(seed: string, n = 32): number[] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    h = (h * 1664525 + 1013904223) >>> 0;
    const r = (h % 1000) / 1000; // 0..1
    out.push(0.25 + r * 0.75); // 0.25..1
  }
  return out;
}

export function VoicePlayer({ src: storedSrc, mine }: { src: string; mine: boolean }) {
  const src = useSignedUrl(storedSrc) ?? "";
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [dur, setDur] = useState(0);
  const [cur, setCur] = useState(0);

  const shape = useMemo(() => bars(storedSrc, 34), [storedSrc]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCur(a.currentTime);
    const onLoaded = () => setDur(a.duration || 0);
    const onEnd = () => {
      setPlaying(false);
      setCur(0);
    };
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onLoaded);
    a.addEventListener("durationchange", onLoaded);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onLoaded);
      a.removeEventListener("durationchange", onLoaded);
      a.removeEventListener("ended", onEnd);
    };
  }, [src]);

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
    } else {
      void a.play();
      setPlaying(true);
    }
  };

  const progress = dur > 0 ? cur / dur : 0;
  const activeIdx = Math.floor(progress * shape.length);

  const onSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audioRef.current;
    if (!a || !dur) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    a.currentTime = ratio * dur;
    setCur(a.currentTime);
  };

  return (
    <div className="flex items-center gap-2.5 min-w-[220px]">
      <button
        type="button"
        onClick={toggle}
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors",
          mine
            ? "bg-[var(--bubble-sent-foreground)]/15 text-[var(--bubble-sent-foreground)] hover:bg-[var(--bubble-sent-foreground)]/25"
            : "bg-primary text-primary-foreground hover:bg-primary/90",
        )}
        aria-label={playing ? "Pause" : "Play"}
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
      </button>

      <div className="flex flex-1 flex-col gap-1">
        <div
          onClick={onSeek}
          className="flex h-7 cursor-pointer items-center gap-[2px]"
          role="slider"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          {shape.map((h, i) => (
            <span
              key={i}
              style={{ height: `${Math.round(h * 100)}%` }}
              className={cn(
                "w-[2.5px] rounded-full transition-colors",
                i <= activeIdx
                  ? mine
                    ? "bg-[var(--bubble-sent-foreground)]"
                    : "bg-primary"
                  : mine
                    ? "bg-[var(--bubble-sent-foreground)]/35"
                    : "bg-foreground/25",
              )}
            />
          ))}
        </div>
        <div
          className={cn(
            "flex items-center gap-1 text-[11px] tabular-nums",
            mine ? "text-[var(--bubble-sent-foreground)]/80" : "text-muted-foreground",
          )}
        >
          <Mic className="h-3 w-3 opacity-70" />
          <span>{fmt(playing || cur > 0 ? cur : dur)}</span>
        </div>
      </div>

      <audio ref={audioRef} src={src} preload="metadata" className="hidden" />
    </div>
  );
}
