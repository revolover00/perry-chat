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

// Master mute switch (persisted; default = on).
const MUTE_KEY = "perry_sounds_off";
export function soundsEnabled(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) !== "1";
  } catch {
    return true;
  }
}
export function setSoundsEnabled(v: boolean) {
  try {
    if (v) localStorage.removeItem(MUTE_KEY);
    else localStorage.setItem(MUTE_KEY, "1");
  } catch {
    /* ignore */
  }
}

/** Short two-note ping for incoming messages (WhatsApp-like). */
export function playMessageSound() {
  if (!soundsEnabled()) return;
  tone(880, 0.14, 0, "sine", 0.16);
  tone(1320, 0.18, 0.12, "sine", 0.14);
}

/** Bright tri-tone chime for notifications (friend requests, invites). */
export function playNotificationSound() {
  if (!soundsEnabled()) return;
  tone(988, 0.12, 0, "sine", 0.15);
  tone(1319, 0.12, 0.1, "sine", 0.15);
  tone(1568, 0.2, 0.2, "sine", 0.13);
}

/** Rising double-beep when a call connects. */
export function playCallConnected() {
  if (!soundsEnabled()) return;
  tone(587, 0.1, 0, "triangle", 0.16);
  tone(880, 0.16, 0.09, "triangle", 0.16);
}

/** Descending two-tone when a call ends normally. */
export function playCallEnded() {
  if (!soundsEnabled()) return;
  tone(740, 0.14, 0, "sine", 0.14);
  tone(494, 0.24, 0.13, "sine", 0.14);
}

/** Soft low blip for missed / declined / failed calls. */
export function playCallMissed() {
  if (!soundsEnabled()) return;
  tone(311, 0.16, 0, "triangle", 0.13);
  tone(233, 0.22, 0.14, "triangle", 0.12);
}

/** Soft confirmation for sent messages. */
export function playSendSound() {
  if (!soundsEnabled()) return;
  tone(660, 0.09, 0, "sine", 0.1);
}

/** Looping ringtone (returns stop fn). Use for outgoing/incoming calls. */
export function playRingtone(kind: "incoming" | "outgoing" = "incoming") {
  if (!soundsEnabled()) return () => {};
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
