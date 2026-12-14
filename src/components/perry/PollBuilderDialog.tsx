import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, X } from "lucide-react";

export function PollBuilderDialog({
  open,
  onOpenChange,
  t,
  lang,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
  onCreate: (poll: { q: string; o: string[] }) => void;
}) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState<string[]>(["", ""]);
  const valid = q.trim().length > 0 && opts.filter((o) => o.trim()).length >= 2;

  function reset() {
    setQ("");
    setOpts(["", ""]);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(b) => {
        onOpenChange(b);
        if (!b) reset();
      }}
    >
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("createPoll")}</DialogTitle>
        </DialogHeader>
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={200}
          placeholder={t("pollQuestion")}
        />
        <div className="flex flex-col gap-2">
          {opts.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                value={o}
                onChange={(e) =>
                  setOpts((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))
                }
                maxLength={100}
                placeholder={`${t("pollOption")} ${i + 1}`}
              />
              {opts.length > 2 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  onClick={() => setOpts((prev) => prev.filter((_, j) => j !== i))}
                  aria-label={t("delete")}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
        {opts.length < 4 && (
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setOpts((p) => [...p, ""])}
          >
            <Plus className="h-4 w-4" /> {t("addOption")}
          </Button>
        )}
        <Button
          disabled={!valid}
          onClick={() => {
            onCreate({ q: q.trim(), o: opts.map((o) => o.trim()).filter(Boolean) });
            reset();
          }}
        >
          {t("send")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
