import { avatarHue, initialsOf } from "@/lib/auth-helpers";
import { frameColor, isDeco } from "@/lib/shop";
import { cn } from "@/lib/utils";
import { SecureImg } from "./SecureMedia";

/** Animated Nitro-style overlays drawn around the avatar (SVG, zero assets). */
function DecoOverlay({ kind }: { kind: string }) {
  const cls = "pointer-events-none absolute -inset-[11%] z-[5] overflow-visible";
  if (kind === "deco_orbit") {
    return (
      <svg viewBox="0 0 100 100" className={cls} aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="#fbbf24"
          strokeOpacity="0.35"
          strokeWidth="1.5"
          strokeDasharray="4 7"
        />
        <g className="deco-spin">
          <circle cx="50" cy="5" r="3.4" fill="#fbbf24" />
          <circle cx="95" cy="50" r="2.4" fill="#fde68a" />
          <circle cx="50" cy="95" r="2.8" fill="#f59e0b" />
          <circle cx="5" cy="50" r="2.2" fill="#fde68a" />
        </g>
      </svg>
    );
  }
  if (kind === "deco_hearts") {
    const heart =
      "M12 21s-7-4.6-9.3-8.4C.7 9.4 2.4 5.5 6 5c2.2-.3 4 .8 6 3 2-2.2 3.8-3.3 6-3 3.6.5 5.3 4.4 3.3 7.6C19 16.4 12 21 12 21z";
    return (
      <svg viewBox="0 0 100 100" className={cls} aria-hidden="true">
        {[
          { x: 22, delay: "0s", fill: "#fb7185" },
          { x: 50, delay: "0.8s", fill: "#f43f5e" },
          { x: 78, delay: "1.6s", fill: "#fda4af" },
        ].map((h, i) => (
          <g key={i} transform={`translate(${h.x - 14} 46) scale(1.2)`}>
            <path
              d={heart}
              fill={h.fill}
              className="deco-rise"
              style={{ animationDelay: h.delay }}
            />
          </g>
        ))}
      </svg>
    );
  }
  if (kind === "deco_nitro") {
    return (
      <svg viewBox="0 0 100 100" className={cls} aria-hidden="true">
        <defs>
          <linearGradient id="nitro-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5865f2" />
            <stop offset="1" stopColor="#eb459e" />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r="46"
          fill="none"
          stroke="url(#nitro-g)"
          strokeWidth="3.5"
          className="deco-neon"
        />
        <g className="deco-spin" style={{ animationDuration: "5s" }}>
          <circle cx="50" cy="2" r="3" fill="#eb459e" />
          <circle cx="98" cy="50" r="2.2" fill="#5865f2" />
          <circle cx="2" cy="50" r="2.2" fill="#5865f2" />
        </g>
      </svg>
    );
  }
  if (kind === "deco_flame") {
    const flame =
      "M50 96c-7 0-12-5-12-12 0-6 5-9 6-16 2 4 4 6 7 7-2-8 1-16 7-22-1 7 2 11 6 16 4 5 6 9 6 15 0 7-5 12-12 12z";
    return (
      <svg viewBox="0 0 100 100" className={cls} aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="#f97316"
          strokeOpacity="0.55"
          strokeWidth="2.5"
          strokeDasharray="10 6"
        />
        <path
          d={flame}
          fill="#f97316"
          className="deco-flicker"
          transform="translate(38 30) scale(0.9)"
        />
        <path
          d={flame}
          fill="#fbbf24"
          className="deco-flicker"
          style={{ animationDelay: "0.3s" }}
          transform="translate(44 38) scale(0.55)"
        />
      </svg>
    );
  }
  if (kind === "deco_galaxy") {
    const stars = [
      { x: 18, y: 14, r: 2.6, d: "0s" },
      { x: 82, y: 18, r: 2, d: "0.4s" },
      { x: 12, y: 62, r: 1.8, d: "0.8s" },
      { x: 88, y: 66, r: 2.4, d: "1.2s" },
      { x: 50, y: 4, r: 2.2, d: "0.6s" },
      { x: 50, y: 96, r: 2, d: "1s" },
      { x: 4, y: 36, r: 1.6, d: "1.4s" },
      { x: 96, y: 40, r: 1.8, d: "0.2s" },
    ];
    return (
      <svg viewBox="0 0 100 100" className={cls} aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="#a78bfa"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {stars.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill="#c4b5fd"
            className="deco-twinkle"
            style={{ animationDelay: s.d }}
          />
        ))}
      </svg>
    );
  }
  if (kind === "deco_jet") {
    const flame =
      "M50 96c-6 0-10-4-10-10 0-5 4-8 5-14 2 3 3 5 6 6-1-7 2-13 6-18-1 6 2 9 5 13 4 4 6 8 6 13 0 6-4 10-10 10z";
    return (
      <svg viewBox="0 0 100 100" className={cls} aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeOpacity="0.85"
        />
        <path
          d={flame}
          fill="#0ea5e9"
          className="deco-flicker"
          transform="translate(38 28) scale(1)"
        />
        <path
          d={flame}
          fill="#38bdf8"
          className="deco-flicker"
          style={{ animationDelay: "0.25s" }}
          transform="translate(43 36) scale(0.7)"
        />
        <path
          d={flame}
          fill="#e0f2fe"
          className="deco-flicker"
          style={{ animationDelay: "0.5s" }}
          transform="translate(47 44) scale(0.4)"
        />
      </svg>
    );
  }
  return null;
}

interface Props {
  name: string;
  online?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  avatarUrl?: string | null;
  /** Equipped shop frame item id (e.g. "frame_gold"). */
  frame?: string | null;
}

const sizes = {
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-20 w-20 text-xl",
};

export function PerryAvatar({ name, online, size = "md", className, avatarUrl, frame }: Props) {
  // Fallback avatars derive from the active skin's primary colour so they
  // always match the selected theme; the name only shifts the hue slightly.
  const shift = (avatarHue(name) % 40) - 20;
  const bg =
    `linear-gradient(135deg, oklch(from var(--primary) calc(l + 0.08) c calc(h + ${shift})), ` +
    `oklch(from var(--primary) calc(l - 0.06) c calc(h + ${shift + 24})))`;
  const frameHue = frameColor(frame);
  const deco = isDeco(frame) ? frame! : null;

  return (
    <div className={cn("relative shrink-0", className)}>
      {deco && <DecoOverlay kind={deco} />}
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full font-semibold text-white shadow-sm",
          sizes[size],
        )}
        style={{
          ...(avatarUrl ? {} : { backgroundImage: bg }),
          ...(frameHue
            ? {
                boxShadow: `0 0 0 2px var(--card), 0 0 0 4px ${frameHue}, 0 0 14px ${frameHue}66`,
              }
            : {}),
        }}
      >
        {avatarUrl ? (
          <SecureImg url={avatarUrl} cached alt={name} className="h-full w-full object-cover" />
        ) : (
          initialsOf(name)
        )}
      </div>
      {online !== undefined && (
        <span
          className={cn(
            "absolute bottom-0 end-0 z-10 h-3 w-3 rounded-full border-2 border-card",
            online ? "bg-[var(--online)] pulse-dot" : "bg-muted-foreground/40",
          )}
        />
      )}
    </div>
  );
}
