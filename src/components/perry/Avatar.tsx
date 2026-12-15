import { avatarHue, initialsOf } from "@/lib/auth-helpers";
import { frameColor } from "@/lib/shop";
import { cn } from "@/lib/utils";
import { SecureImg } from "./SecureMedia";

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

  return (
    <div className={cn("relative shrink-0", className)}>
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
          <SecureImg url={avatarUrl} alt={name} className="h-full w-full object-cover" />
        ) : (
          initialsOf(name)
        )}
      </div>
      {online !== undefined && (
        <span
          className={cn(
            "absolute bottom-0 end-0 h-3 w-3 rounded-full border-2 border-card",
            online ? "bg-[var(--online)] pulse-dot" : "bg-muted-foreground/40",
          )}
        />
      )}
    </div>
  );
}
