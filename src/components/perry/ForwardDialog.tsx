import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PerryAvatar } from "./Avatar";
import { Send } from "lucide-react";

export interface ForwardTarget {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
}

export function ForwardDialog({
  open,
  onOpenChange,
  t,
  lang,
  targets,
  onForward,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
  targets: ForwardTarget[];
  onForward: (peerId: string) => void;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return targets;
    return targets.filter(
      (p) => p.full_name.toLowerCase().includes(s) || p.username.toLowerCase().includes(s),
    );
  }, [q, targets]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("forwardTo")}</DialogTitle>
        </DialogHeader>
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={lang === "ar" ? "ابحث عن صديق…" : "Search friends…"}
          className="h-9"
        />
        <div className="max-h-72 overflow-y-auto">
          {filtered.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">{t("noFriendsYet")}</p>
          )}
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onForward(p.id)}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-start transition-colors hover:bg-accent"
            >
              <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.full_name}</span>
                <span className="block truncate text-xs text-muted-foreground">@{p.username}</span>
              </span>
              <Send className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
