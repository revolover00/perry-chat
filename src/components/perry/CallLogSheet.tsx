import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PerryAvatar } from "./Avatar";
import { Button } from "@/components/ui/button";
import {
  Phone,
  Video,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Loader2,
  Trash2,
} from "lucide-react";
import { formatLastSeen } from "@/lib/media-helpers";
import { useNavigate } from "@tanstack/react-router";

interface MiniProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
}
interface CallLog {
  id: string;
  caller_id: string;
  callee_id: string;
  kind: "audio" | "video" | string;
  status: "completed" | "missed" | "declined" | "failed" | "ringing" | string;
  duration_seconds: number;
  started_at: string;
  ended_at: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  me: MiniProfile | null;
  lang: "en" | "ar";
  t: (k: any) => string;
  onCall?: (peer: MiniProfile, kind: "audio" | "video") => void;
}

function fmtDur(s: number) {
  if (!s) return "0:00";
  const m = Math.floor(s / 60),
    ss = s % 60;
  return `${m}:${String(ss).padStart(2, "0")}`;
}

export function CallLogSheet({ open, onOpenChange, me, lang, t, onCall }: Props) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<CallLog[]>([]);
  const [peers, setPeers] = useState<Record<string, MiniProfile>>({});
  const [loading, setLoading] = useState(false);

  async function load() {
    if (!me) return;
    setLoading(true);
    const { data } = await supabase
      .from("call_logs")
      .select("*")
      .or(`caller_id.eq.${me.id},callee_id.eq.${me.id}`)
      .order("started_at", { ascending: false })
      .limit(100);
    const logs = (data ?? []) as CallLog[];
    setRows(logs);
    const ids = Array.from(
      new Set(logs.flatMap((l) => [l.caller_id, l.callee_id]).filter((id) => id !== me.id)),
    );
    if (ids.length) {
      const { data: ps } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", ids);
      const m: Record<string, MiniProfile> = {};
      (ps ?? []).forEach((p: any) => {
        m[p.id] = p;
      });
      setPeers(m);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (!open || !me) return;
    void load();
    const ch = supabase
      .channel(`calllogs:${me.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "call_logs" }, () => {
        void load();
      })
      .subscribe();
    return () => {
      try {
        supabase.removeChannel(ch);
      } catch {
        /* swallow */
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, me?.id]);

  async function remove(id: string) {
    setRows((r) => r.filter((x) => x.id !== id));
    await supabase.from("call_logs").delete().eq("id", id);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="px-5 pt-5">
          <SheetTitle>{t("callHistory")}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-2 py-3">
          {loading && rows.length === 0 ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
              {t("noCalls")}
            </div>
          ) : (
            <ul className="space-y-1">
              {rows.map((r) => {
                const outgoing = r.caller_id === me?.id;
                const peerId = outgoing ? r.callee_id : r.caller_id;
                const peer = peers[peerId];
                const missed = r.status === "missed" || r.status === "declined";
                const Icon = missed ? PhoneMissed : outgoing ? PhoneOutgoing : PhoneIncoming;
                return (
                  <li
                    key={r.id}
                    role="link"
                    tabIndex={0}
                    className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted/50 focus-visible:bg-muted/50"
                    onClick={() => {
                      onOpenChange(false);
                      void navigate({ to: "/calls/$callId", params: { callId: r.id } });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenChange(false);
                        void navigate({ to: "/calls/$callId", params: { callId: r.id } });
                      }
                    }}
                  >
                    <PerryAvatar
                      name={peer?.full_name ?? "?"}
                      avatarUrl={peer?.avatar_url ?? null}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{peer?.full_name ?? "—"}</div>
                      <div
                        className={`flex items-center gap-1.5 text-xs ${missed ? "text-destructive" : "text-muted-foreground"}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{outgoing ? t("outgoing") : t("incoming")}</span>
                        <span>·</span>
                        <span>{formatLastSeen(r.started_at, lang)}</span>
                        {!missed && r.duration_seconds > 0 && (
                          <>
                            <span>·</span>
                            <span>{fmtDur(r.duration_seconds)}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {peer && onCall && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 rounded-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCall(peer, r.kind === "video" ? "video" : "audio");
                          onOpenChange(false);
                        }}
                        aria-label={r.kind === "video" ? t("videoCall") : t("voiceCall")}
                      >
                        {r.kind === "video" ? (
                          <Video className="h-4 w-4" />
                        ) : (
                          <Phone className="h-4 w-4" />
                        )}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full opacity-0 group-hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        void remove(r.id);
                      }}
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
