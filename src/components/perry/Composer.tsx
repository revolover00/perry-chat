import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { Microphone, PaperPlaneRight, Translate } from "@phosphor-icons/react";
import { EmojiGlyph, splitEmojiSegments } from "@/lib/emoji-glyphs";

export interface ComposerHandle {
  appendText: (s: string) => void;
  setText: (s: string) => void;
  clear: () => void;
  focus: () => void;
}

interface Props {
  placeholder: string;
  sendLabel: string;
  micLabel: string;
  editing: boolean;
  onSend: (text: string) => void;
  onStartRecord: () => void;
  onTyping?: (on: boolean) => void;
  onTranslate?: (text: string) => Promise<string | null>;
  translateLabel?: string;
}

/** Computed font metrics of the input, as plain strings (getComputedStyle
 * values) — drives both the mirror's inline style and canvas measuring. */
type MirrorFont = {
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  fontStyle: string;
  letterSpacing: string;
  lineHeight: string;
};

export const Composer = forwardRef<ComposerHandle, Props>(function Composer(
  {
    placeholder,
    sendLabel,
    micLabel,
    editing,
    onSend,
    onStartRecord,
    onTyping,
    onTranslate,
    translateLabel,
  },
  ref,
) {
  const [value, setValue] = useState("");
  const [translating, setTranslating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const [font, setFont] = useState<MirrorFont | null>(null);
  const measureCache = useRef(new Map<string, number>());

  // The mirror layer must use the input's exact computed font (family,
  // size, weight, spacing, line-height) — re-read on resize so the md:
  // breakpoint size switch stays in lockstep with the invisible input.
  useEffect(() => {
    const read = () => {
      const el = inputRef.current;
      if (!el) return;
      const cs = getComputedStyle(el);
      setFont({
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        letterSpacing: cs.letterSpacing,
        lineHeight: cs.lineHeight,
      });
    };
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  // Native advance width of an emoji in the input's own font: the canvas
  // measures with the same engine + font the input renders with, so the
  // mirror glyph occupies exactly the space the (invisible) native glyph
  // would — text and caret after an emoji stay pixel-aligned.
  function measureEmoji(emoji: string): number {
    const fs = font?.fontSize ?? "16px";
    const key = `${fs}|${font?.fontFamily ?? ""}|${emoji}`;
    const hit = measureCache.current.get(key);
    if (hit !== undefined) return hit;
    let w = 0;
    try {
      const ctx = document.createElement("canvas").getContext("2d");
      if (ctx && font) {
        ctx.font = `${font.fontStyle || "normal"} ${font.fontWeight} ${fs} ${font.fontFamily}`;
        if ("letterSpacing" in ctx) {
          (ctx as unknown as { letterSpacing: string }).letterSpacing =
            font.letterSpacing || "normal";
        }
        w = ctx.measureText(emoji).width;
      }
    } catch {
      /* measurement is best-effort */
    }
    if (!(w > 0)) w = parseFloat(fs) * 1.2;
    measureCache.current.set(key, w);
    return w;
  }

  useImperativeHandle(
    ref,
    () => ({
      appendText: (s) => {
        setValue((v) => v + s);
        inputRef.current?.focus();
      },
      setText: (s) => {
        setValue(s);
        inputRef.current?.focus();
      },
      clear: () => setValue(""),
      focus: () => inputRef.current?.focus(),
    }),
    [],
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing && !value.trim()) return;
    onSend(value);
    setValue("");
    onTyping?.(false);
  }

  const hasText = value.trim().length > 0 || editing;

  return (
    <form onSubmit={submit} className="flex flex-1 items-center gap-2">
      <div className="relative min-w-0 flex-1">
        {/* Invisible-text input: form submit, Enter-to-send, typing
            indicators, focus and QA fill() all behave exactly as before. */}
        <Input
          ref={inputRef}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onTyping?.(e.target.value.length > 0);
          }}
          onBlur={() => onTyping?.(false)}
          onScroll={(e) => {
            if (mirrorRef.current) mirrorRef.current.scrollLeft = e.currentTarget.scrollLeft;
          }}
          placeholder={placeholder}
          className="h-11 w-full rounded-full px-4 text-transparent caret-foreground focus-visible:ring-2 focus-visible:ring-primary/50"
        />
        {/* Mirror: same content, same font, same padding — Apple emoji
            glyphs + text drawn over the invisible input. */}
        <div
          ref={mirrorRef}
          aria-hidden
          className="pointer-events-none absolute inset-px flex items-center overflow-hidden whitespace-pre rounded-full px-4"
          style={font ?? undefined}
        >
          {value ? (
            <div>
              {splitEmojiSegments(value).map((seg, i) =>
                seg.type === "text" ? (
                  <span key={`t${i}`}>{seg.value}</span>
                ) : (
                  <EmojiGlyph
                    key={`e${i}`}
                    emoji={seg.value}
                    className="inline-block"
                    style={{
                      width: measureEmoji(seg.value),
                      height: measureEmoji(seg.value),
                      verticalAlign: "-0.18em",
                    }}
                  />
                ),
              )}
            </div>
          ) : null}
        </div>
      </div>
      {onTranslate && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-10 w-10 shrink-0 rounded-full"
          aria-label={translateLabel ?? "Translate"}
          aria-busy={translating}
          title={translateLabel ?? "Translate"}
          disabled={!value.trim() || translating}
          onClick={async () => {
            if (!value.trim() || !onTranslate) return;
            setTranslating(true);
            try {
              const translated = await onTranslate(value);
              if (translated) {
                setValue(translated);
                onTyping?.(true);
                inputRef.current?.focus();
              }
            } finally {
              setTranslating(false);
            }
          }}
        >
          {translating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Translate className="h-4 w-4" weight="bold" />
          )}
        </Button>
      )}
      {hasText ? (
        <Button
          type="submit"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-full shadow-[var(--shadow-soft)]"
          style={{ backgroundImage: "var(--gradient-primary)" }}
          aria-label={sendLabel}
        >
          <PaperPlaneRight className="h-4 w-4 rtl-flip" weight="fill" />
        </Button>
      ) : (
        <Button
          type="button"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-full shadow-[var(--shadow-soft)]"
          style={{ backgroundImage: "var(--gradient-primary)" }}
          onClick={onStartRecord}
          aria-label={micLabel}
        >
          <Microphone className="h-4 w-4" weight="fill" />
        </Button>
      )}
    </form>
  );
});
