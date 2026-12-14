import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { PerryAvatar } from "./Avatar";
import { Loader2, Check } from "lucide-react";
import { generateInviteCode } from "@/lib/invite";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  meProfileId: string;
  onCreated: (groupId: string) => void;
  t: (k: any) => string;
}

export function GroupCreateDialog({ open, onOpenChange, meProfileId, onCreated, t }: Props) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [selected, setSelected] = useState<Profile[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) {
      setName("");
      setDesc("");
      setQuery("");
      setResults([]);
      setSelected([]);
      setBusy(false);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    const tm = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
        .limit(15);
      setResults(((data || []) as Profile[]).filter((p) => p.id !== meProfileId));
    }, 200);
    return () => clearTimeout(tm);
  }, [query, meProfileId]);

  function toggle(p: Profile) {
    setSelected((prev) =>
      prev.some((x) => x.id === p.id) ? prev.filter((x) => x.id !== p.id) : [...prev, p],
    );
  }

  async function create() {
    if (!name.trim()) {
      toast.error(t("groupName"));
      return;
    }
    setBusy(true);
    const { data: group, error } = await supabase
      .from("groups")
      .insert({
        name: name.trim(),
        description: desc.trim() || null,
        created_by: meProfileId,
        invite_code: generateInviteCode(),
      })
      .select()
      .single();
    if (error || !group) {
      setBusy(false);
      toast.error(error?.message || "Failed");
      return;
    }
    const rows = [
      { group_id: group.id, profile_id: meProfileId, role: "admin" as const },
      ...selected.map((s) => ({ group_id: group.id, profile_id: s.id, role: "member" as const })),
    ];
    const { error: mErr } = await supabase.from("group_members").insert(rows);
    setBusy(false);
    if (mErr) {
      toast.error(mErr.message);
      return;
    }
    // Fire-and-forget: notify each invited member (never blocks creation).
    for (const s of selected) {
      supabase
        .from("notifications")
        .insert({
          profile_id: s.id,
          actor_id: meProfileId,
          type: "group_invite",
          entity_id: group.id,
        })
        .then(({ error }) => {
          if (error) console.debug("notification insert skipped:", error.message);
        });
    }
    toast.success("✓");
    onCreated(group.id);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("createGroup")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("groupName")}
            maxLength={80}
          />
          <Textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder={t("groupDescription")}
            rows={2}
            maxLength={300}
          />
          <div className="border-t border-border pt-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("addMembers")}
            </div>
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchUsers")}
            />
            {selected.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => toggle(s)}
                    className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-1 text-xs text-primary hover:bg-primary/25"
                  >
                    {s.full_name} ×
                  </button>
                ))}
              </div>
            )}
            <ul className="mt-2 max-h-48 overflow-y-auto">
              {results.map((p) => {
                const isSel = selected.some((x) => x.id === p.id);
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => toggle(p)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-accent",
                        isSel && "bg-accent",
                      )}
                    >
                      <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm">{p.full_name}</div>
                        <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                      </div>
                      {isSel && <Check className="h-4 w-4 text-primary" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button onClick={create} disabled={busy || !name.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {t("createGroup")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
