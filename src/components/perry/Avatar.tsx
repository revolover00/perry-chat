import { avatarHue, initialsOf } from "@/lib/auth-helpers";
import { cn } from "@/lib/utils";

interface Props {
  name: string;
  online?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizes = {
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-14 w-14 text-base",
};

export function PerryAvatar({ name, online, size = "md", className }: Props) {
  const hue = avatarHue(name);
  const bg = `linear-gradient(135deg, oklch(0.7 0.14 ${hue}), oklch(0.55 0.18 ${(hue + 40) % 360}))`;
  return (
    <div className={cn("relative shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-full font-semibold text-white shadow-sm",
          sizes[size],
        )}
        style={{ backgroundImage: bg }}
      >
        {initialsOf(name)}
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