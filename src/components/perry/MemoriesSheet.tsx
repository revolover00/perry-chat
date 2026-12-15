import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { History } from "lucide-react";

interface MemoryRow {
  message_id: string;
  peer_id: string;
  content: string;
  message_type: string;
  media_url: string | null;
  sent_at: string;
}

export function MemoriesSheet({
  open,
  onOpenChange,
  t,
  lang,
  onOpenChat,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
  onOpenChat: (peerId: string) => void;
}) {
  const [rows, setRows] = useState<MemoryRow[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const now = new Date();
    void supabase
      .rpc("memories_on", { _day: now.getDate(), _month: now.getMonth() + 1 })
      .then(({ data }) => {
        if (!cancelled) setRows(((data ?? []) as MemoryRow[]) ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={lang === "ar" ? "left" : "right"}
        className="flex w-full max-w-sm flex-col"
      >
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <History className="h-4 w-4" /> {t("memories")}
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {rows === null && <p className="py-4 text-sm text-muted-foreground">{t("loading")}</p>}
          {rows?.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">{t("noMemories")}</p>
          )}
          {rows?.map((r) => {
            const preview =
              r.message_type === "image"
                ? "📷"
                : r.message_type === "gif"
                  ? "GIF"
                  : r.message_type === "sticker"
                    ? r.content
                    : r.content;
            return (
              <button
                key={r.message_id}
                type="button"
                onClick={() => {
                  onOpenChat(r.peer_id);
                  onOpenChange(false);
                }}
                className="mb-2 flex w-full items-start gap-3 rounded-xl border border-border bg-card px-3 py-3 text-start transition-colors hover:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{preview}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {new Date(r.sent_at).toLocaleDateString(lang === "ar" ? "ar" : "en", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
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
