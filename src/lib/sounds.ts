// Lightweight WebAudio-based sound helpers (no asset files needed).
let ctx: AudioContext | null = null;
function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      const AC = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, dur: number, when = 0, type: OscillatorType = "sine", gain = 0.18) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = c.currentTime + when;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** Short two-note ping for incoming messages (WhatsApp-like). */
export function playMessageSound() {
  tone(880, 0.14, 0, "sine", 0.16);
  tone(1320, 0.18, 0.12, "sine", 0.14);
}

/** Soft confirmation for sent messages. */
export function playSendSound() {
  tone(660, 0.09, 0, "sine", 0.1);
}

/** Looping ringtone (returns stop fn). Use for outgoing/incoming calls. */
export function playRingtone(kind: "incoming" | "outgoing" = "incoming") {
  const c = ac();
  if (!c) return () => {};
  let stopped = false;
  const loop = () => {
    if (stopped) return;
    if (kind === "incoming") {
      // ring-ring pattern
      tone(520, 0.35, 0, "sine", 0.2);
      tone(660, 0.35, 0.4, "sine", 0.2);
    } else {
      // outgoing dialing beep
      tone(440, 0.5, 0, "sine", 0.12);
    }
    setTimeout(loop, kind === "incoming" ? 1600 : 1400);
  };
  loop();
  return () => {
    stopped = true;
  };
}

/** Quick unlock on first user gesture (some browsers require it). */
export function primeAudio() {
  ac();
}
