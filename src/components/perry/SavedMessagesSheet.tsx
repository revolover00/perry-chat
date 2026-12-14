import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Bookmark, Image as ImageIcon } from "lucide-react";

interface SavedRow {
  id: string;
  message_id: string;
  content: string;
  message_type: string;
  created_at: string;
  sender_id: string;
  receiver_id: string;
}

export function SavedMessagesSheet({
  open,
  onOpenChange,
  t,
  lang,
  meId,
  onOpenChat,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
  meId: string;
  onOpenChat: (peerId: string) => void;
}) {
  const [rows, setRows] = useState<SavedRow[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("saved_messages")
        .select(
          "id, message_id, created_at, message:messages!inner(id, content, message_type, created_at, sender_id, receiver_id)",
        )
        .eq("profile_id", meId)
        .order("created_at", { ascending: false })
        .limit(50);
      if (cancelled) return;
      const list = (data ?? [])
        .map((r: any) => {
          const m = r.message;
          if (!m) return null;
          return {
            id: r.id,
            message_id: r.message_id,
            content: m.content ?? "",
            message_type: m.message_type ?? "text",
            created_at: m.created_at,
            sender_id: m.sender_id,
            receiver_id: m.receiver_id,
          } as SavedRow;
        })
        .filter(Boolean) as SavedRow[];
      setRows(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, meId]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={lang === "ar" ? "left" : "right"}
        className="flex w-full max-w-sm flex-col"
      >
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 fill-current" /> {t("savedMessages")}
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {rows === null && <p className="py-4 text-sm text-muted-foreground">{t("loading")}</p>}
          {rows?.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">{t("noSavedMessages")}</p>
          )}
          {rows?.map((r) => {
            const other = r.sender_id === meId ? r.receiver_id : r.sender_id;
            const preview =
              r.message_type === "image"
                ? "📷"
                : r.message_type === "video"
                  ? "🎬"
                  : r.message_type === "voice"
                    ? "🎙️"
                    : r.message_type === "audio"
                      ? "🎵"
                      : r.message_type === "gif"
                        ? "GIF"
                        : r.message_type === "file"
                          ? `📎 ${r.content || "file"}`
                          : r.content;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onOpenChat(other);
                  onOpenChange(false);
                }}
                className="mb-2 flex w-full items-start gap-3 rounded-xl border border-border bg-card px-3 py-3 text-start transition-colors hover:bg-accent"
              >
                <ImageIcon className="mt-0.5 hidden h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{preview}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString(lang === "ar" ? "ar" : "en")}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="border-t border-border px-4 py-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => onOpenChange(false)}
          >
            {t("close")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
