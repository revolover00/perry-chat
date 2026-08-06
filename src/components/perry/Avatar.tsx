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
  const hue = avatarHue(name);
  const bg = `linear-gradient(135deg, oklch(0.7 0.14 ${hue}), oklch(0.55 0.18 ${(hue + 40) % 360}))`;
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