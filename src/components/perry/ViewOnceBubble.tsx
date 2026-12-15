import { useState } from "react";
import { cn } from "@/lib/utils";
import { SecureImg } from "./SecureMedia";
import { Eye, EyeOff } from "lucide-react";

export function ViewOnceBubble({
  msg,
  mine,
  groupStart,
  viewed,
  onOpen,
  t,
  lang,
}: {
  msg: { id: string; media_url: string | null; created_at: string };
  mine: boolean;
  groupStart: boolean;
  viewed: boolean;
  onOpen: (messageId: string) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
}) {
  // Media is only ever rendered in the session where the viewer taps it.
  const [justOpened, setJustOpened] = useState(false);
  const time = new Date(msg.created_at).toLocaleTimeString(lang === "ar" ? "ar" : "en", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const wrapper = cn(
    "animate-msg-in flex",
    mine ? "justify-end" : "justify-start",
    groupStart ? "mt-2" : "mt-0.5",
  );

  if (mine) {
    return (
      <div className={wrapper}>
        <div
          className={cn(
            "flex max-w-[78%] items-center gap-2 rounded-2xl px-3.5 py-2 text-sm",
            mine ? "bg-[var(--bubble-sent)] text-primary-foreground" : "bg-card",
          )}
        >
          {viewed ? (
            <>
              <EyeOff className="h-4 w-4" />
              <span>{t("viewOnceViewed")}</span>
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" />
              <span>{t("attachViewOnce")}</span>
            </>
          )}
          <span className="text-[10px] opacity-70">{time}</span>
        </div>
      </div>
    );
  }

  // Receiver
  if (justOpened && msg.media_url) {
    return (
      <div className={wrapper}>
        <div className="max-w-[78%] overflow-hidden rounded-2xl shadow-sm">
          <SecureImg url={msg.media_url} alt="" className="block max-h-80 w-full object-cover" />
        </div>
      </div>
    );
  }

  if (viewed) {
    return (
      <div className={wrapper}>
        <div className="flex max-w-[78%] items-center gap-2 rounded-2xl border border-dashed border-border bg-muted/40 px-3.5 py-2 text-sm text-muted-foreground">
          <EyeOff className="h-4 w-4" />
          <span>{t("viewOnceViewed")}</span>
          <span className="text-[10px] opacity-70">{time}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={wrapper}>
      <button
        type="button"
        onClick={() => {
          onOpen(msg.id);
          setJustOpened(true);
        }}
        className="flex max-w-[78%] cursor-pointer items-center gap-2 rounded-2xl border border-primary/40 bg-primary/10 px-3.5 py-3 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
      >
        <Eye className="h-4 w-4" />
        <span>{t("viewOnceTap")}</span>
      </button>
    </div>
  );
}
