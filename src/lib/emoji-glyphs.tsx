import { useState } from "react";

/**
 * Sent messages and everywhere else render emoji as the SAME Apple-style
 * images the picker uses (emoji-datasource via jsdelivr — the exact CDN
 * emoji-picker-react defaults to), so what you pick is what you see:
 * consistent art on every platform, Telegram-style, instead of the OS
 * font's "plain" glyphs.
 */
const EMOJI_IMG_BASE = "https://cdn.jsdelivr.net/npm/emoji-datasource-apple/img/apple/64/";
const EMOJI_SEQ_RE =
  /(?:[\u{1f1e6}-\u{1f1ff}]{2}|[#*0-9]\ufe0f?\u20e3|(?:\p{Extended_Pictographic}|\p{Emoji_Presentation})(?:(?:\u200d(?:\p{Extended_Pictographic}|\p{Emoji_Presentation}))|(?:\ufe0f|\ufe0e|[\u{1f3fb}-\u{1f3ff}]|[\u{e0020}-\u{e007f}]))*)+/dgu;

/** Inline glyph sizing for secondary surfaces (previews, statuses, chips). */
export const EMOJI_SM = "mx-0.5 inline-block h-[1.15em] w-[1.15em] align-[-0.2em]";

function emojiFileName(emoji: string): string {
  return [...emoji].map((c) => (c.codePointAt(0) ?? 0).toString(16)).join("-") + ".png";
}

export function EmojiGlyph({ emoji, className }: { emoji: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className={className}>{emoji}</span>;
  return (
    <img
      src={EMOJI_IMG_BASE + emojiFileName(emoji)}
      alt={emoji}
      draggable={false}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

/** Splits text into plain segments + emoji image glyphs (picker-matched art). */
export function renderEmojiText(text: string, imgClass: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(EMOJI_SEQ_RE)) {
    const i = m.index ?? 0;
    if (i > last) nodes.push(<span key={`t${last}`}>{text.slice(last, i)}</span>);
    nodes.push(<EmojiGlyph key={`e${i}`} emoji={m[0]} className={imgClass} />);
    last = i + m[0].length;
  }
  if (last < text.length) nodes.push(<span key={`t${last}`}>{text.slice(last)}</span>);
  return nodes;
}
