import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Mic } from "lucide-react";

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
}

export const Composer = forwardRef<ComposerHandle, Props>(function Composer(
  { placeholder, sendLabel, micLabel, editing, onSend, onStartRecord, onTyping },
  ref,
) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({
    appendText: (s) => { setValue((v) => v + s); inputRef.current?.focus(); },
    setText: (s) => { setValue(s); inputRef.current?.focus(); },
    clear: () => setValue(""),
    focus: () => inputRef.current?.focus(),
  }), []);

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
        onChange={(e) => { setValue(e.target.value); onTyping?.(e.target.value.length > 0); }}
        onBlur={() => onTyping?.(false)}
        placeholder={placeholder}
        className="h-11 flex-1 rounded-full border-0 bg-muted px-4 focus-visible:ring-2 focus-visible:ring-primary"
      />
      {hasText ? (
        <Button type="submit" size="icon"
          className="h-11 w-11 shrink-0 rounded-full shadow-[var(--shadow-soft)]"
          style={{ backgroundImage: "var(--gradient-primary)" }} aria-label={sendLabel}>
          <Send className="h-4 w-4 rtl-flip" />
        </Button>
      ) : (
        <Button type="button" size="icon"
          className="h-11 w-11 shrink-0 rounded-full shadow-[var(--shadow-soft)]"
          style={{ backgroundImage: "var(--gradient-primary)" }}
          onClick={onStartRecord} aria-label={micLabel}>
          <Mic className="h-4 w-4" />
        </Button>
      )}
    </form>
  );
});