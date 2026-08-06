import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { uploadToBucket, UploadRejected } from "@/lib/media-helpers";
import { uploadErrorMessage } from "@/lib/security";
import { toast } from "sonner";
import { Image as ImageIcon, Film, Type, Loader2 } from "lucide-react";

const BG_COLORS = [
  "oklch(0.55 0.2 30)",
  "oklch(0.55 0.2 250)",
  "oklch(0.55 0.2 150)",
  "oklch(0.5 0.2 320)",
  "oklch(0.4 0.15 60)",
  "oklch(0.25 0.05 260)",
];

interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  meProfileId: string;
  authUserId: string;
  t: (k: any) => string;
}

export function StoryComposer({ open, onOpenChange, meProfileId, authUserId, t }: Props) {
  const [mode, setMode] = useState<"choose" | "text">("choose");
  const [text, setText] = useState("");
  const [bg, setBg] = useState(BG_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const imgRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLInputElement>(null);

  function reset() {
    setMode("choose"); setText(""); setBg(BG_COLORS[0]); setSaving(false);
  }

  async function uploadMedia(file: File, kind: "image" | "video") {
    setSaving(true);
    try {
      const ext = (file.name.split(".").pop() || (kind === "image" ? "jpg" : "mp4")).toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, "story", kind);
      const { error } = await supabase.from("stories").insert({
        profile_id: meProfileId, media_url: url, media_type: kind,
      });
      if (error) throw error;
      toast.success("✓");
      reset();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(
        e instanceof UploadRejected
          ? uploadErrorMessage(e.reason, "en", kind)
          : "Upload failed",
      );
    } finally {
      setSaving(false);
    }
  }

  async function postText() {
    if (!text.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("stories").insert({
      profile_id: meProfileId, media_type: "text", text_content: text.trim(), bg_color: bg,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    reset();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("addStory")}</DialogTitle>
        </DialogHeader>
        {mode === "choose" ? (
          <div className="grid grid-cols-3 gap-3 py-2">
            <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => imgRef.current?.click()} disabled={saving}>
              <ImageIcon className="h-6 w-6" /> {t("addPhoto")}
            </Button>
            <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => vidRef.current?.click()} disabled={saving}>
              <Film className="h-6 w-6" /> {t("addVideo")}
            </Button>
            <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => setMode("text")} disabled={saving}>
              <Type className="h-6 w-6" /> {t("addText")}
            </Button>
            <input ref={imgRef} type="file" hidden accept="image/*"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadMedia(f, "image"); e.target.value = ""; }} />
            <input ref={vidRef} type="file" hidden accept="video/*"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadMedia(f, "video"); e.target.value = ""; }} />
            {saving && <div className="col-span-3 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> ...</div>}
          </div>
        ) : (
          <div className="flex flex-col gap-3 py-2">
            <div
              className="flex min-h-[180px] items-center justify-center rounded-xl p-6 text-center text-lg font-semibold text-white"
              style={{ background: bg }}
            >
              {text || "..."}
            </div>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={200} rows={3}
              placeholder={t("addText")} />
            <div className="flex flex-wrap gap-2">
              {BG_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => setBg(c)}
                  className="h-7 w-7 rounded-full ring-2 ring-transparent transition focus:outline-none"
                  style={{ background: c, boxShadow: c === bg ? "0 0 0 2px var(--primary)" : undefined }} />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setMode("choose")}>{t("cancel")}</Button>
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