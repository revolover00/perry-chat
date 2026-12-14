import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { uploadToBucket, UploadRejected } from "@/lib/media-helpers";
import { uploadErrorMessage } from "@/lib/security";
import { toast } from "sonner";
import {
  Image as ImageIcon,
  Film,
  Type,
  Loader2,
  Globe,
  Users,
  UserMinus,
  Star,
  Check,
} from "lucide-react";
import { PerryAvatar } from "./Avatar";
import { cn } from "@/lib/utils";
import type { UseFriends } from "@/lib/friends";

const BG_COLORS = [
  "oklch(0.55 0.2 30)",
  "oklch(0.55 0.2 250)",
  "oklch(0.55 0.2 150)",
  "oklch(0.5 0.2 320)",
  "oklch(0.4 0.15 60)",
  "oklch(0.25 0.05 260)",
];

type Audience = "public" | "friends" | "friends_except" | "close";

interface Lite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  meProfileId: string;
  authUserId: string;
  friends: UseFriends;
  t: (k: any) => string;
}

export function StoryComposer({ open, onOpenChange, meProfileId, authUserId, friends, t }: Props) {
  const [mode, setMode] = useState<"choose" | "text">("choose");
  const [text, setText] = useState("");
  const [bg, setBg] = useState(BG_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [audience, setAudience] = useState<Audience>("friends");
  const [excluded, setExcluded] = useState<Set<string>>(() => new Set());
  const [friendProfiles, setFriendProfiles] = useState<Lite[]>([]);
  const imgRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const ids = Array.from(friends.friendIds);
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
      if (mounted && data) setFriendProfiles(data as Lite[]);
    })();
    return () => {
      mounted = false;
    };
  }, [open, friends.friendIds]);

  function reset() {
    setMode("choose");
    setText("");
    setBg(BG_COLORS[0]);
    setSaving(false);
    setAudience("friends");
    setExcluded(new Set());
  }

  async function saveExclusions(storyId: string) {
    if (audience !== "friends_except" || excluded.size === 0) return;
    await supabase
      .from("story_excluded_viewers")
      .insert(Array.from(excluded).map((pid) => ({ story_id: storyId, profile_id: pid })));
  }

  async function uploadMedia(file: File, kind: "image" | "video") {
    setSaving(true);
    try {
      const ext = (file.name.split(".").pop() || (kind === "image" ? "jpg" : "mp4")).toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, "story", kind);
      const { data, error } = await supabase
        .from("stories")
        .insert({
          profile_id: meProfileId,
          media_url: url,
          media_type: kind,
          audience,
        })
        .select()
        .single();
      if (error) throw error;
      await saveExclusions((data as any).id);
      toast.success("✓");
      reset();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(
        e instanceof UploadRejected
          ? uploadErrorMessage(e.reason, "en", kind)
          : e?.message || "Upload failed",
      );
    } finally {
      setSaving(false);
    }
  }

  async function postText() {
    if (!text.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from("stories")
      .insert({
        profile_id: meProfileId,
        media_type: "text",
        text_content: text.trim(),
        bg_color: bg,
        audience,
      })
      .select()
      .single();
    if (error) {
      setSaving(false);
      toast.error(error.message);
      return;
    }
    await saveExclusions((data as any).id);
    setSaving(false);
    reset();
    onOpenChange(false);
  }

  const AUDIENCES: { key: Audience; label: string; icon: any }[] = [
    { key: "friends", label: t("audienceFriends"), icon: Users },
    { key: "close", label: t("audienceClose"), icon: Star },
    { key: "friends_except", label: t("audienceExcept"), icon: UserMinus },
    { key: "public", label: t("audiencePublic"), icon: Globe },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("addStory")}</DialogTitle>
        </DialogHeader>

        <div className="pb-1">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("storyAudience")}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {AUDIENCES.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setAudience(key)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-start text-sm transition-colors",
                  audience === key
                    ? "border-primary bg-primary/10 text-primary"
                    : "hover:bg-accent",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
          {audience === "public" && (
            <p className="mt-2 text-[11px] text-muted-foreground">{t("publicStoryHint")}</p>
          )}
          {audience === "friends_except" && (
            <div className="mt-2 rounded-xl border border-border p-2">
              <div className="mb-1 text-[11px] text-muted-foreground">{t("hideFrom")}</div>
              <ul className="max-h-40 overflow-y-auto">
                {friendProfiles.map((p) => {
                  const on = excluded.has(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setExcluded((s) => {
                            const n = new Set(s);
                            if (n.has(p.id)) n.delete(p.id);
                            else n.add(p.id);
                            return n;
                          })
                        }
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start hover:bg-accent"
                      >
                        <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm">{p.full_name}</span>
                        {on && <Check className="h-4 w-4 text-primary" />}
                      </button>
                    </li>
                  );
                })}
                {friendProfiles.length === 0 && (
                  <li className="px-2 py-2 text-xs text-muted-foreground">{t("noFriends")}</li>
                )}
              </ul>
            </div>
          )}
        </div>

        {mode === "choose" ? (
          <div className="grid grid-cols-3 gap-3 py-2">
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => imgRef.current?.click()}
              disabled={saving}
            >
              <ImageIcon className="h-6 w-6" /> {t("addPhoto")}
            </Button>
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => vidRef.current?.click()}
              disabled={saving}
            >
              <Film className="h-6 w-6" /> {t("addVideo")}
            </Button>
            <Button
              variant="outline"
              className="h-24 flex-col gap-2"
              onClick={() => setMode("text")}
              disabled={saving}
            >
              <Type className="h-6 w-6" /> {t("addText")}
            </Button>
            <input
              ref={imgRef}
              type="file"
              hidden
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadMedia(f, "image");
                e.target.value = "";
              }}
            />
            <input
              ref={vidRef}
              type="file"
              hidden
              accept="video/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadMedia(f, "video");
                e.target.value = "";
              }}
            />
            {saving && (
              <div className="col-span-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> ...
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 py-2">
            <div
              className="flex min-h-[180px] items-center justify-center rounded-xl p-6 text-center text-lg font-semibold text-white"
              style={{ background: bg }}
            >
              {text || "..."}
            </div>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={200}
              rows={3}
              placeholder={t("addText")}
            />
            <div className="flex flex-wrap gap-2">
              {BG_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBg(c)}
                  className="h-7 w-7 rounded-full ring-2 ring-transparent transition focus:outline-none"
                  style={{
                    background: c,
                    boxShadow: c === bg ? "0 0 0 2px var(--primary)" : undefined,
                  }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setMode("choose")}>
                {t("cancel")}
              </Button>
              <Button onClick={postText} disabled={saving || !text.trim()}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("send")}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
