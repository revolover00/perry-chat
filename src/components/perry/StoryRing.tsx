import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface Props {
  hasStory?: boolean;
  seen?: boolean;
  close?: boolean;
  size?: "sm" | "md" | "lg";
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

const pad = { sm: "p-[2px]", md: "p-[2.5px]", lg: "p-[3px]" };

export function StoryRing({
  hasStory,
  seen,
  close,
  size = "md",
  onClick,
  children,
  className,
}: Props) {
  if (!hasStory) {
    return onClick ? (
      <button
        type="button"
        onClick={onClick}
        className={cn("rounded-full focus:outline-none", className)}
      >
        {children}
      </button>
    ) : (
      <div className={className}>{children}</div>
    );
  }
  const ring = seen
    ? "bg-muted-foreground/40"
    : close
      ? "bg-[oklch(0.75_0.18_145)]"
      : "bg-[conic-gradient(from_180deg,oklch(0.7_0.18_30),oklch(0.65_0.2_300),oklch(0.7_0.18_180),oklch(0.7_0.18_30))]";
  const inner = <div className={cn("rounded-full bg-background", pad[size])}>{children}</div>;
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full focus:outline-none focus:ring-2 focus:ring-primary",
        pad[size],
        ring,
        className,
      )}
    >
      {inner}
    </button>
  ) : (
    <div className={cn("rounded-full", pad[size], ring, className)}>{inner}</div>
  );
}
