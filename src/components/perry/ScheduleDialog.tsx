import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Clock, X } from "lucide-react";
import { toast } from "sonner";

interface PendingRow {
  id: string;
  content: string;
  scheduled_at: string;
}

export function ScheduleDialog({
  open,
  onOpenChange,
  t,
  lang,
  meId,
  peerId,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
  meId: string;
  peerId: string;
}) {
  const [text, setText] = useState("");
  const [when, setWhen] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<PendingRow[] | null>(null);

  const loadPending = useCallback(() => {
    void supabase
      .from("scheduled_messages")
      .select("id, content, scheduled_at")
      .eq("sender_id", meId)
      .eq("receiver_id", peerId)
      .is("sent_at", null)
      .order("scheduled_at", { ascending: true })
      .then(({ data }) => setPending(data ?? []));
  }, [meId, peerId]);

  useEffect(() => {
    if (open) loadPending();
  }, [open, loadPending]);

  const min = new Date(Date.now() + 60_000);
  const minLocal = new Date(min.getTime() - min.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);

  async function schedule() {
    const trimmed = text.trim();
    if (!trimmed || !when) return;
    const at = new Date(when);
    if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      toast.error(lang === "ar" ? "اختار وقت في المستقبل" : "Pick a future time");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("scheduled_messages").insert({
      sender_id: meId,
      receiver_id: peerId,
      content: trimmed.slice(0, 4000),
      message_type: "text",
      scheduled_at: at.toISOString(),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${t("scheduleSet")} — ${at.toLocaleString(lang === "ar" ? "ar" : "en")}`);
    setText("");
    setWhen("");
    loadPending();
  }

  async function cancel(id: string) {
    const { error } = await supabase
      .from("scheduled_messages")
      .delete()
      .eq("id", id)
      .is("sent_at", null);
    if (error) {
      toast.error(error.message);
      return;
    }
    loadPending();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-4 w-4" /> {t("scheduleMsg")}
          </DialogTitle>
        </DialogHeader>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={4000}
          rows={3}
          placeholder={t("typeMessage")}
        />
        <Input
          type="datetime-local"
          value={when}
          min={minLocal}
          onChange={(e) => setWhen(e.target.value)}
          aria-label={t("scheduleWhen")}
        />
        <Button disabled={busy || !text.trim() || !when} onClick={() => void schedule()}>
          {t("scheduleMsg")}
        </Button>

        <div className="text-xs font-semibold text-muted-foreground">
          {t("schedulePending")} ({pending?.length ?? 0})
        </div>
        {pending?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("scheduleEmpty")}</p>
        )}
        {pending?.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-2 rounded-lg border border-border px-2 py-1.5"
          >
            <span className="min-w-0 flex-1 truncate text-sm">{p.content}</span>
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {new Date(p.scheduled_at).toLocaleString(lang === "ar" ? "ar" : "en")}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              onClick={() => void cancel(p.id)}
              aria-label={t("cancel")}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ))}
      </DialogContent>
    </Dialog>
  );
}
