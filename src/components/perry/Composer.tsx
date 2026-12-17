import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { Microphone, PaperPlaneRight, Translate } from "@phosphor-icons/react";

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
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          onTyping?.(e.target.value.length > 0);
        }}
        onBlur={() => onTyping?.(false)}
        placeholder={placeholder}
        className="h-11 min-w-0 flex-1 rounded-full px-4 focus-visible:ring-2 focus-visible:ring-primary/50"
      />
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
