import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { uploadToBucket } from "@/lib/media-helpers";
import { fullNameSchema, bioSchema, sanitizeText, isSpotifyUrl } from "@/lib/security";
import { fetchSpotifyMeta } from "@/lib/spotify";
import { PerryAvatar } from "./Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
export interface EditableProfile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  bio?: string | null;
}
export function ProfileEditor({
  open,
  onOpenChange,
  me,
  userId,
  onUpdated,
  t,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  me: EditableProfile;
  userId: string;
  onUpdated: (p: EditableProfile) => void;
  t: (k: any) => string;
}) {
  const [name, setName] = useState(me.full_name);
  const [bio, setBio] = useState<string>((me as any).bio || "");
  const [spotify, setSpotify] = useState<string>((me as any).spotify_track_url || "");
  const { lang } = usePerry();
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setName(me.full_name);
      setBio((me as any).bio || "");
      setSpotify((me as any).spotify_track_url || "");
    }
  }, [open, me]);

  async function pickAvatar(file: File) {
    setSaving(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const { url } = await uploadToBucket(userId, file, ext, "avatar", "image");
      const { data, error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", me.id)
        .select()
        .single();
      if (error) throw error;
      onUpdated(data as EditableProfile);
      toast.success("✓");
    } catch (e: any) {
      toast.error(e?.message || "Upload failed");
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    setSaving(true);
    const parsedName = fullNameSchema.safeParse(sanitizeText(name, 60));
    const parsedBio = bioSchema.safeParse(sanitizeText(bio, 300));
    if (!parsedName.success || !parsedBio.success) {
      setSaving(false);
      toast.error(lang === "ar" ? "تحقق من الاسم والنبذة" : "Check your name and bio");
      return;
    }
    const updates: any = {
      full_name: parsedName.data,
      bio: parsedBio.data || null,
    };
    const trimmedSpotify = spotify.trim();
    if (trimmedSpotify !== ((me as any).spotify_track_url || "")) {
      if (!trimmedSpotify) {
        updates.spotify_track_url = null;
        updates.spotify_track_title = null;
        updates.spotify_track_artist = null;
        updates.spotify_track_image = null;
      } else {
        const meta = isSpotifyUrl(trimmedSpotify) ? await fetchSpotifyMeta(trimmedSpotify) : null;
        if (!meta) {
          toast.error("Invalid Spotify track URL");
          setSaving(false);
          return;
        }
        updates.spotify_track_url = trimmedSpotify;
        updates.spotify_track_title = meta.title;
        updates.spotify_track_artist = meta.artist;
        updates.spotify_track_image = meta.image;
      }
    }
    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", me.id)
      .select()
      .single();
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    onUpdated(data as EditableProfile);
    onOpenChange(false);
  }

  return (
    <section className="px-5 py-6">
      <h2 className="text-lg font-semibold">{t("editProfile")}</h2>
      <div className="flex flex-col items-center gap-4 py-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative rounded-full focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <PerryAvatar name={me.full_name} avatarUrl={me.avatar_url} size="lg" />
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70 text-foreground opacity-0 transition-opacity group-hover:opacity-100">
            <ImageIcon className="h-6 w-6" />
          </div>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void pickAvatar(f);
            e.target.value = "";
          }}
        />
        <div className="w-full">
          <label className="mb-1 block text-xs text-muted-foreground">{t("fullName")}</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="w-full">
          <label className="mb-1 block text-xs text-muted-foreground">{t("bio")}</label>
          <Input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} />
        </div>
        <div className="w-full">
          <label className="mb-1 block text-xs text-muted-foreground">{t("spotifyLink")}</label>
          <Input
            value={spotify}
            onChange={(e) => setSpotify(e.target.value)}
            placeholder="https://open.spotify.com/track/..."
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{t("spotifyHint")}</p>
        </div>
        <div className="w-full text-xs text-muted-foreground">@{me.username}</div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          {t("cancel")}
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} {t("save")}
        </Button>
      </div>
    </section>
  );
}
