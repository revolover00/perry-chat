import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PerryAvatar } from "./Avatar";
import {
  Shield,
  UserMinus,
  LogOut,
  Trash2,
  UserPlus,
  Crown,
  Check,
  Image as ImageIcon,
  Copy,
  Link2,
} from "lucide-react";
import { generateInviteCode, inviteLinkFor } from "@/lib/invite";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { uploadToBucket } from "@/lib/media-helpers";
import type { UseFriends } from "@/lib/friends";

interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
}
interface MemberRow {
  id: string;
  group_id: string;
  profile_id: string;
  role: "admin" | "member";
  profile: Profile;
}
interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  groupId: string | null;
  meProfileId: string;
  authUserId: string;
  friends: UseFriends;
  onGroupDeleted: () => void;
  onLeft: () => void;
  t: (k: any) => string;
}

export function GroupSettingsSheet({
  open,
  onOpenChange,
  groupId,
  meProfileId,
  authUserId,
  friends,
  onGroupDeleted,
  onLeft,
  t,
}: Props) {
  const [group, setGroup] = useState<{
    id: string;
    name: string;
    description: string | null;
    avatar_url: string | null;
    who_can_send: string;
    who_can_add: string;
    invite_code?: string | null;
  } | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [friendProfiles, setFriendProfiles] = useState<Profile[]>([]);
  const avatarRef = useRef<HTMLInputElement>(null);

  const myRow = members.find((m) => m.profile_id === meProfileId);
  const iAmAdmin = myRow?.role === "admin";

  useEffect(() => {
    if (!open || !groupId) return;
    const gid = groupId;
    let cancel = false;
    void refresh();
    const ch = supabase
      .channel(`group-settings:${gid}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${gid}` },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "groups", filter: `id=eq.${gid}` },
        () => void refresh(),
      )
      .subscribe();
    async function refresh() {
      const [{ data: g }, { data: ms }] = await Promise.all([
        supabase
          .from("groups")
          .select("id, name, description, avatar_url, who_can_send, who_can_add, invite_code")
          .eq("id", gid)
          .maybeSingle(),
        supabase.from("group_members").select("id, group_id, profile_id, role").eq("group_id", gid),
      ]);
      if (cancel) return;
      setGroup((g as any) || null);
      setEditName((g as any)?.name || "");
      setEditDesc((g as any)?.description || "");
      const ids = ((ms || []) as any[]).map((m) => m.profile_id);
      if (!ids.length) {
        setMembers([]);
        return;
      }
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in("id", ids);
      const map = new Map<string, Profile>();
      ((profs || []) as Profile[]).forEach((p) => map.set(p.id, p));
      const rows: MemberRow[] = (ms as any[])
        .map((m) => ({ ...m, profile: map.get(m.profile_id)! }))
        .filter((m) => m.profile);
      rows.sort((a, b) =>
        a.role === b.role
          ? a.profile.full_name.localeCompare(b.profile.full_name)
          : a.role === "admin"
            ? -1
            : 1,
      );
      setMembers(rows);
    }
    return () => {
      cancel = true;
      supabase.removeChannel(ch);
    };
  }, [open, groupId]);

  useEffect(() => {
    if (!adding) {
      setFriendProfiles([]);
      return;
    }
    const ids = Array.from(friends.friendIds).filter(
      (id) => !members.some((m) => m.profile_id === id),
    );
    if (!ids.length) {
      setFriendProfiles([]);
      return;
    }
    let mounted = true;
    void (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in("id", ids);
      if (mounted && data) setFriendProfiles(data as Profile[]);
    })();
    return () => {
      mounted = false;
    };
  }, [adding, members, friends.friendIds]);

  async function saveInfo() {
    if (!group || !iAmAdmin) return;
    const n = editName.trim();
    if (!n) return;
    setBusy(true);
    const { error } = await supabase
      .from("groups")
      .update({ name: n, description: editDesc.trim() || null })
      .eq("id", group.id);
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("✓");
  }

  async function updateSetting(patch: { who_can_send?: string; who_can_add?: string }) {
    if (!group || !iAmAdmin) return;
    const { error } = await supabase.from("groups").update(patch).eq("id", group.id);
    if (error) toast.error(error.message);
  }

  async function createInvite() {
    if (!group || !iAmAdmin) return;
    const code = generateInviteCode();
    const { error } = await supabase
      .from("groups")
      .update({ invite_code: code })
      .eq("id", group.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setGroup((g) => (g ? { ...g, invite_code: code } : g));
  }

  async function revokeInvite() {
    if (!group || !iAmAdmin) return;
    const { error } = await supabase
      .from("groups")
      .update({ invite_code: null })
      .eq("id", group.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setGroup((g) => (g ? { ...g, invite_code: null } : g));
  }

  async function copyInvite() {
    if (!group?.invite_code) return;
    try {
      await navigator.clipboard.writeText(inviteLinkFor(group.invite_code));
      toast.success(t("copied"));
    } catch {
      toast.error(t("inviteInvalid"));
    }
  }

  async function pickAvatar(file: File) {
    if (!group || !iAmAdmin) return;
    setBusy(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, "group", "image");
      const { error } = await supabase
        .from("groups")
        .update({ avatar_url: url })
        .eq("id", group.id);
      if (error) throw error;
      toast.success("✓");
    } catch (e: any) {
      toast.error(e?.message || "Upload failed");
    } finally {
      setBusy(false);
    }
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
    if (error) {
      toast.error(error.message);
      return;
    }
    onLeft();
    onOpenChange(false);
  }

  async function deleteGroup() {
    if (!group) return;
    const { error } = await supabase.from("groups").delete().eq("id", group.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    onGroupDeleted();
    onOpenChange(false);
  }

  async function addMember(p: Profile) {
    if (!groupId) return;
    const { error } = await supabase.from("group_members").insert({
      group_id: groupId,
      profile_id: p.id,
      role: "member",
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    // Fire-and-forget: notify the added member (never blocks the add).
    supabase
      .from("notifications")
      .insert({ profile_id: p.id, actor_id: meProfileId, type: "group_invite", entity_id: groupId })
      .then(({ error: nErr }) => {
        if (nErr) console.debug("notification insert skipped:", nErr.message);
      });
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
        <SheetHeader className="text-start">
          <SheetTitle>{t("groupInfo")}</SheetTitle>
        </SheetHeader>
        <div className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => iAmAdmin && avatarRef.current?.click()}
              className="group relative rounded-full focus:outline-none"
            >
              <PerryAvatar name={group.name} avatarUrl={group.avatar_url} size="lg" />
              {iAmAdmin && (
                <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}
            </button>
            <input
              ref={avatarRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void pickAvatar(f);
                e.target.value = "";
              }}
            />
          </div>

          {iAmAdmin ? (
            <div className="flex flex-col gap-2">
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                maxLength={80}
                placeholder={t("groupName")}
              />
              <Textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                maxLength={300}
                rows={2}
                placeholder={t("groupDescription")}
              />
              <Button size="sm" className="self-end" disabled={busy} onClick={saveInfo}>
                <Check className="h-4 w-4" /> {t("save")}
              </Button>
            </div>
          ) : (
            <div className="text-center">
              <div className="text-lg font-semibold">{group.name}</div>
              {group.description && (
                <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
              )}
            </div>
          )}

          {iAmAdmin && (
            <div className="flex flex-col gap-3 rounded-xl border border-border p-3">
              <div>
                <div className="mb-1 text-xs font-semibold text-muted-foreground">
                  {t("whoCanSend")}
                </div>
                <div className="flex gap-2">
                  {(["all", "admins"] as const).map((v) => (
                    <Button
                      key={v}
                      size="sm"
                      variant={group.who_can_send === v ? "default" : "outline"}
                      className="rounded-full"
                      onClick={() => void updateSetting({ who_can_send: v })}
                    >
                      {v === "all" ? t("everyone") : t("adminsOnly")}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold text-muted-foreground">
                  {t("whoCanAdd")}
                </div>
                <div className="flex gap-2">
                  {(["all", "admins"] as const).map((v) => (
                    <Button
                      key={v}
                      size="sm"
                      variant={group.who_can_add === v ? "default" : "outline"}
                      className="rounded-full"
                      onClick={() => void updateSetting({ who_can_add: v })}
                    >
                      {v === "all" ? t("everyone") : t("adminsOnly")}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {iAmAdmin && (
            <div className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <div className="text-xs font-semibold text-muted-foreground">{t("inviteLink")}</div>
              {group.invite_code ? (
                <>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={inviteLinkFor(group.invite_code)}
                      className="h-9 flex-1 text-xs"
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label={t("inviteLink")}
                    />
                    <Button size="sm" className="h-9 shrink-0" onClick={() => void copyInvite()}>
                      <Copy className="h-4 w-4" /> {t("copyLink")}
                    </Button>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8"
                      onClick={() => void createInvite()}
                    >
                      {t("regenerateInvite")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8"
                      onClick={() => void revokeInvite()}
                    >
                      {t("revokeInvite")}
                    </Button>
                  </div>
                </>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  className="self-start"
                  onClick={() => void createInvite()}
                >
                  <Link2 className="h-4 w-4" /> {t("createInvite")}
                </Button>
              )}
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("members")} ({members.length})
              </div>
              {(iAmAdmin || group.who_can_add === "all") && (
                <Button size="sm" variant="ghost" onClick={() => setAdding((a) => !a)}>
                  <UserPlus className="h-4 w-4" /> {t("addMembers")}
                </Button>
              )}
            </div>

            {adding && (
              <div className="mb-3 rounded-lg border border-border p-2">
                <div className="px-1 pb-1 text-[11px] text-muted-foreground">{t("friends")}</div>
                <ul className="mt-2 max-h-40 overflow-y-auto">
                  {friendProfiles.length === 0 && (
                    <li className="px-2 py-2 text-xs text-muted-foreground">{t("noFriends")}</li>
                  )}
                  {friendProfiles.map((p) => (
                    <li key={p.id}>
                      <button
                        onClick={() => addMember(p)}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-accent text-start"
                      >
                        <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm">{p.full_name}</div>
                          <div className="truncate text-xs text-muted-foreground">
                            @{p.username}
                          </div>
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
                  <PerryAvatar
                    name={m.profile.full_name}
                    avatarUrl={m.profile.avatar_url}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">{m.profile.full_name}</span>
                      {m.role === "admin" && (
                        <Crown className="h-3 w-3 text-[oklch(0.78_0.17_85)]" />
                      )}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      @{m.profile.username}
                    </div>
                  </div>
                  {iAmAdmin && m.profile_id !== meProfileId && (
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title={m.role === "admin" ? t("dismissAdmin") : t("makeAdmin")}
                        onClick={() => promote(m)}
                      >
                        <Shield className={cn("h-4 w-4", m.role === "admin" && "text-primary")} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        title={t("removeFromGroup")}
                        onClick={() => remove(m)}
                      >
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <Button
              variant="ghost"
              className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={leave}
            >
              <LogOut className="h-4 w-4" /> {t("leaveGroup")}
            </Button>
            {iAmAdmin && (
              <Button
                variant="ghost"
                className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={deleteGroup}
              >
                <Trash2 className="h-4 w-4" /> {t("deleteGroup")}
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
