import { useState, type CSSProperties, type ReactNode } from "react";

/**
 * Emoji rendering across the whole app: Apple emoji <img> tags from the
 * emoji-datasource (same version the bundled picker shows), with graceful
 * fallback to the OS glyph if a codepoint combination isn't on the CDN.
 */

/**
 * Emoji-datasource (same CDN the bundled emoji picker loads its images
 * from, so a picked emoji and a sent emoji render identically) — kept in
 * sync with the picker's own "emoji-datasource-apple" dependency version.
 */
const EMOJI_IMG_BASE = "https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/";

/** One emoji *sequence* per match — deliberately no outer `+`: adjacent
 * emoji (😀🎉, 👍🏽👍🏽, 🇺🇸🇪🇬) must match separately, otherwise they merge
 * into one bogus CDN filename (1f600-1f389.png → 404 → plain text). */
const EMOJI_SEQ_RE =
  /(?:[\p{RI}\p{RI}]{2}|[#*0-9]\ufe0f?\u20e3|(?:\p{Extended_Pictographic}|[☀-➿])(?:(?:\u200d(?:\p{Extended_Pictographic}|[☀-➿]))|(?:[\ufe0f\ufe0e]|[\u{1f3fb}-\u{1f3ff}]|[\u{e0020}-\u{e007f}]))*)/dgu;

/** File name of an emoji on the CDN: hex code points, zero-padded to at
 * least 4 digits (`a9-fe0f.png` is 404, `00a9-fe0f.png` is the real one). */
function emojiFileName(emoji: string): string {
  return (
    [...emoji].map((c) => (c.codePointAt(0) ?? 0).toString(16).padStart(4, "0")).join("-") + ".png"
  );
}

/**
 * Second-chance file name for text written without U+FE0F (☀ → `2600.png`
 * → 404 → the datasource's real name is `2600-fe0f.png`; keycap `#⃣`
 * without VS16 → `0023-fe0f-20e3.png`). Inserts `fe0f` after BMP
 * pictographs / keycap digits that don't already have one; returns null
 * when there is nothing to change (nothing to retry → straight to the
 * plain-OS-glyph fallback).
 */
function altEmojiFileName(emoji: string): string | null {
  const cps = [...emoji].map((c) => c.codePointAt(0) ?? 0);
  const out: number[] = [];
  let changed = false;
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    out.push(cp);
    const next = cps[i + 1];
    const isBmpBase =
      cp < 0x10000 && cp !== 0x200d && cp !== 0xfe0f && cp !== 0xfe0e && cp !== 0x20e3;
    if (isBmpBase && next !== 0xfe0f) {
      out.push(0xfe0f);
      changed = true;
    }
  }
  if (!changed) return null;
  return out.map((n) => n.toString(16).padStart(4, "0")).join("-") + ".png";
}

export function EmojiGlyph({
  emoji,
  className,
  style,
}: {
  emoji: string;
  className?: string;
  style?: CSSProperties;
}) {
  // stage 0 = CDN name as parsed; stage 1 = fe0f-injected retry; stage 2 =
  // give up → plain OS glyph. Reset when the emoji itself changes.
  const [state, setState] = useState({ emoji, stage: 0 });
  if (state.emoji !== emoji) setState({ emoji, stage: 0 });

  const alt = altEmojiFileName(emoji);
  const src =
    state.stage === 0 ? EMOJI_IMG_BASE + emojiFileName(emoji) : alt ? EMOJI_IMG_BASE + alt : null;

  if (!src)
    return (
      <span className={className} style={style}>
        {emoji}
      </span>
    );

  return (
    <img
      key={src}
      src={src}
      alt={emoji}
      draggable={false}
      loading="lazy"
      decoding="async"
      className={className}
      style={style}
      onError={() => setState((s) => ({ ...s, stage: s.stage + 1 }))}
    />
  );
}

/** One text or emoji piece produced by {@link splitEmojiSegments}. */
export type EmojiSegment = { type: "text"; value: string } | { type: "emoji"; value: string };

/** Split text into plain-text and single-emoji segments (CDN-renderable). */
export function splitEmojiSegments(text: string): EmojiSegment[] {
  const segments: EmojiSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(EMOJI_SEQ_RE)) {
    const i = m.index ?? 0;
    if (i > last) segments.push({ type: "text", value: text.slice(last, i) });
    segments.push({ type: "emoji", value: m[0] });
    last = i + m[0].length;
  }
  if (last < text.length) segments.push({ type: "text", value: text.slice(last) });
  return segments;
}

/** Text with each emoji sequence swapped for its CDN image (with OS-glyph
 * fallback), plain text preserved. */
export function renderEmojiText(text: string, imgClass?: string): ReactNode {
  return splitEmojiSegments(text).map((seg, i) =>
    seg.type === "text" ? (
      <span key={`t${i}`}>{seg.value}</span>
    ) : (
      <EmojiGlyph key={`e${i}`} emoji={seg.value} className={imgClass} />
    ),
  );
}

/** Default sizing class for inline chat emoji (messages, previews). */
export const EMOJI_SM = "inline-block h-[1.15em] align-[-0.3em] mx-0.5";
