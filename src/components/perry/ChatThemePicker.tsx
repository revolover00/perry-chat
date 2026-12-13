import { CHAT_THEMES, usePerry, type ChatTheme } from "@/lib/perry-context";
import { cn } from "@/lib/utils";

interface Props {
  /** Currently selected wallpaper. */
  value: ChatTheme | null;
  onChange: (c: ChatTheme | null) => void;
  /** Show a "use default" option (per-chat pickers only). */
  allowDefault?: boolean;
}

export function ChatThemePicker({ value, onChange, allowDefault }: Props) {
  const { lang, t } = usePerry();

  return (
    <div className="flex flex-wrap gap-2">
      {allowDefault && (
        <button
          onClick={() => onChange(null)}
          aria-pressed={value === null}
          className={cn(
            "rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors",
            value === null
              ? "border-primary bg-primary/10 text-primary"
              : "border-border text-muted-foreground hover:bg-accent",
          )}
        >
          {t("useDefault")}
        </button>
      )}
      {CHAT_THEMES.map((c) => (
        <button
          key={c.id}
          onClick={() => onChange(c.id)}
          title={lang === "ar" ? c.ar : c.en}
          aria-label={lang === "ar" ? c.ar : c.en}
          aria-pressed={value === c.id}
          className={cn(
            "h-11 w-14 overflow-hidden rounded-xl border-2 transition-transform hover:scale-105",
            value === c.id ? "border-primary" : "border-border",
          )}
          style={{ background: c.swatch, backgroundColor: "var(--muted)" }}
        >
          <span className="sr-only">{lang === "ar" ? c.ar : c.en}</span>
        </button>
      ))}
    </div>
  );
}
