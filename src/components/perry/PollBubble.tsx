import { cn } from "@/lib/utils";

export interface PollData {
  q: string;
  o: string[];
}

export interface PollVote {
  message_id: string;
  profile_id: string;
  option_index: number;
}

export function parsePoll(content: string): PollData | null {
  try {
    const d = JSON.parse(content) as PollData;
    if (d && typeof d.q === "string" && Array.isArray(d.o) && d.o.length >= 2) return d;
    return null;
  } catch {
    return null;
  }
}

export function PollBubble({
  msg,
  mine,
  groupStart,
  meId,
  votes,
  onVote,
  t,
  lang,
}: {
  msg: { id: string; content: string };
  mine: boolean;
  groupStart: boolean;
  meId: string;
  votes: PollVote[];
  onVote: (messageId: string, optionIndex: number) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
}) {
  const poll = parsePoll(msg.content);
  if (!poll) {
    return (
      <div
        className={cn(
          "flex",
          mine ? "justify-end" : "justify-start",
          groupStart ? "mt-2" : "mt-0.5",
        )}
      >
        <div className="max-w-[78%] rounded-2xl border border-border bg-card px-3.5 py-2 text-sm">
          {msg.content}
        </div>
      </div>
    );
  }
  const myVote = votes.find((v) => v.profile_id === meId);
  const total = votes.length;

  return (
    <div
      className={cn(
        "animate-msg-in flex",
        mine ? "justify-end" : "justify-start",
        groupStart ? "mt-2" : "mt-0.5",
      )}
    >
      <div className="w-full max-w-[78%] rounded-2xl border border-border bg-card px-3.5 py-3">
        <div className="mb-2 text-sm font-semibold">
          <span className="me-1.5">📊</span>
          {poll.q}
        </div>
        <div className="flex flex-col gap-1.5">
          {poll.o.map((opt, i) => {
            const count = votes.filter((v) => v.option_index === i).length;
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            const chosen = myVote?.option_index === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => onVote(msg.id, i)}
                className="relative overflow-hidden rounded-lg border border-border px-3 py-2 text-start text-sm transition-colors hover:bg-accent/60"
              >
                <span
                  className={cn(
                    "absolute inset-y-0 start-0 transition-all",
                    chosen ? "bg-primary/25" : "bg-muted",
                  )}
                  style={{ width: `${pct}%` }}
                  aria-hidden
                />
                <span className="relative flex items-center justify-between gap-2">
                  <span className={cn("truncate", chosen && "font-semibold")}>
                    {chosen ? "✓ " : ""}
                    {opt}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {pct}% · {count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 text-[11px] text-muted-foreground">
          {total} {lang === "ar" ? "صوت" : total === 1 ? "vote" : "votes"}
        </div>
      </div>
    </div>
  );
}
