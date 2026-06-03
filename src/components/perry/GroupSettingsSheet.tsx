import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PerryAvatar } from "./Avatar";
import { Shield, UserMinus, LogOut, Trash2, UserPlus, Loader2, Crown, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Profile {
  id: string; full_name: string; username: string; avatar_url: string | null;
}
interface MemberRow {
  id: string; group_id: string; profile_id: string; role: "admin" | "member";
  profile: Profile;
}
interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  groupId: string | null;
  meProfileId: string;
  onGroupDeleted: () => void;
  onLeft: () => void;
  t: (k: any) => string;
}

export function GroupSettingsSheet({ open, onOpenChange, groupId, meProfileId, onGroupDeleted, onLeft, t }: Props) {
  const [group, setGroup] = useState<{ id: string; name: string; description: string | null } | null>(null);
  const [editName, setEditName] = useState("");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [addResults, setAddResults] = useState<Profile[]>([]);

  const myRow = members.find((m) => m.profile_id === meProfileId);
  const iAmAdmin = myRow?.role === "admin";

  useEffect(() => {
    if (!open || !groupId) return;
    const gid = groupId;
    let cancel = false;
    void refresh();
    const ch = supabase.channel(`group-settings:${gid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${gid}` }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "groups", filter: `id=eq.${gid}` }, () => void refresh())
      .subscribe();
    async function refresh() {
      const [{ data: g }, { data: ms }] = await Promise.all([
        supabase.from("groups").select("id, name, description").eq("id", gid).maybeSingle(),
        supabase.from("group_members").select("id, group_id, profile_id, role").eq("group_id", gid),
      ]);
      if (cancel) return;
      setGroup((g as any) || null);
      setEditName(((g as any)?.name) || "");
      const ids = ((ms || []) as any[]).map((m) => m.profile_id);
      if (!ids.length) { setMembers([]); return; }
      const { data: profs } = await supabase.from("profiles").select("id, full_name, username, avatar_url").in("id", ids);
      const map = new Map<string, Profile>();
      ((profs || []) as Profile[]).forEach((p) => map.set(p.id, p));
      const rows: MemberRow[] = (ms as any[]).map((m) => ({ ...m, profile: map.get(m.profile_id)! })).filter((m) => m.profile);
      rows.sort((a, b) => (a.role === b.role ? a.profile.full_name.localeCompare(b.profile.full_name) : a.role === "admin" ? -1 : 1));
      setMembers(rows);
    }
    return () => { cancel = true; supabase.removeChannel(ch); };
  }, [open, groupId]);

  useEffect(() => {
    if (!adding) { setAddQuery(""); setAddResults([]); return; }
    const q = addQuery.trim();
    if (!q) { setAddResults([]); return; }
    const tm = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles").select("id, full_name, username, avatar_url")
        .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`).limit(15);
      const existing = new Set(members.map((m) => m.profile_id));
      setAddResults(((data || []) as Profile[]).filter((p) => !existing.has(p.id)));
    }, 200);
    return () => clearTimeout(tm);
  }, [addQuery, adding, members]);

  async function saveName() {
    if (!group || !iAmAdmin) return;
    const n = editName.trim();
    if (!n || n === group.name) return;
    setBusy(true);
    const { error } = await supabase.from("groups").update({ name: n }).eq("id", group.id);
    setBusy(false);
    if (error) toast.error(error.message);
  }

  async function promote(row: MemberRow) {
    const next = row.role === "admin" ? "member" : "admin";
    const { error } = await supabase.from("group_members").update({ role: next }).eq("id", row.id);
    if (error) toast.error(error.message);
  }

  async function remove(row: MemberRow) {
    const { error } = await supabase.from("group_members").delete().eq("id", row.id);
    if (error) toast.error(error.message);
  }

  async function leave() {
    if (!myRow) return;
    const { error } = await supabase.from("group_members").delete().eq("id", myRow.id);
    if (error) { toast.error(error.message); return; }
    onLeft(); onOpenChange(false);
  }

  async function deleteGroup() {
    if (!group) return;
    const { error } = await supabase.from("groups").delete().eq("id", group.id);
    if (error) { toast.error(error.message); return; }
    onGroupDeleted(); onOpenChange(false);
  }

  async function addMember(p: Profile) {
    if (!groupId) return;
    const { error } = await supabase.from("group_members").insert({
      group_id: groupId, profile_id: p.id, role: "member",
    });
    if (error) toast.error(error.message);
  }

  if (!group) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-md" />
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="text-start"><SheetTitle>{t("groupInfo")}</SheetTitle></SheetHeader>
        <div className="mt-4 flex flex-col gap-4">
          {iAmAdmin ? (
            <div className="flex gap-2">
              <Input value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={80} />
              <Button size="sm" disabled={busy || editName.trim() === group.name} onClick={saveName}>
                <Check className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="text-lg font-semibold">{group.name}</div>
          )}
          {group.description && <p className="text-sm text-muted-foreground">{group.description}</p>}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("members")} ({members.length})
              </div>
              {iAmAdmin && (
                <Button size="sm" variant="ghost" onClick={() => setAdding((a) => !a)}>
                  <UserPlus className="h-4 w-4" /> {t("addMembers")}
                </Button>
              )}
            </div>

            {adding && (
              <div className="mb-3 rounded-lg border border-border p-2">
                <Input value={addQuery} onChange={(e) => setAddQuery(e.target.value)} placeholder={t("searchUsers")} className="h-9" />
                <ul className="mt-2 max-h-40 overflow-y-auto">
                  {addResults.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => addMember(p)} className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-accent text-start">
                        <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm">{p.full_name}</div>
                          <div className="truncate text-xs text-muted-foreground">@{p.username}</div>
                        </div>
                        <UserPlus className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <ul className="flex flex-col gap-1">
              {members.map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                  <PerryAvatar name={m.profile.full_name} avatarUrl={m.profile.avatar_url} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">{m.profile.full_name}</span>
                      {m.role === "admin" && <Crown className="h-3 w-3 text-[oklch(0.78_0.17_85)]" />}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">@{m.profile.username}</div>
                  </div>
                  {iAmAdmin && m.profile_id !== meProfileId && (
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-7 w-7" title={m.role === "admin" ? t("dismissAdmin") : t("makeAdmin")} onClick={() => promote(m)}>
                        <Shield className={cn("h-4 w-4", m.role === "admin" && "text-primary")} />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" title={t("removeFromGroup")} onClick={() => remove(m)}>
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <Button variant="ghost" className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={leave}>
              <LogOut className="h-4 w-4" /> {t("leaveGroup")}
            </Button>
            {iAmAdmin && (
              <Button variant="ghost" className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={deleteGroup}>
                <Trash2 className="h-4 w-4" /> {t("deleteGroup")}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}