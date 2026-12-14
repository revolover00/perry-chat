import { avatarHue, initialsOf } from "@/lib/auth-helpers";
import { cn } from "@/lib/utils";
import { SecureImg } from "./SecureMedia";

interface Props {
  name: string;
  online?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  avatarUrl?: string | null;
}

const sizes = {
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-20 w-20 text-xl",
};

export function PerryAvatar({ name, online, size = "md", className, avatarUrl }: Props) {
  // Fallback avatars derive from the active skin's primary colour so they
  // always match the selected theme; the name only shifts the hue slightly.
  const shift = (avatarHue(name) % 40) - 20;
  const bg =
    `linear-gradient(135deg, oklch(from var(--primary) calc(l + 0.08) c calc(h + ${shift})), ` +
    `oklch(from var(--primary) calc(l - 0.06) c calc(h + ${shift + 24})))`;

  return (
    <div className={cn("relative shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full font-semibold text-white shadow-sm",
          sizes[size],
        )}
        style={avatarUrl ? undefined : { backgroundImage: bg }}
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
