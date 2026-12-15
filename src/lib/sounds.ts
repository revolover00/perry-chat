// Real audio files for notifications & calls (not synthesized in code).
// Sources + license: public/sounds/CREDITS.md (Mixkit Sound Effects Free License).
const FILES = {
  msg: "/sounds/msg.mp3",
  notify: "/sounds/notify.mp3",
  send: "/sounds/send.mp3",
  ringIn: "/sounds/ring-in.mp3",
  ringOut: "/sounds/ring-out.mp3",
  connect: "/sounds/call-connect.mp3",
  end: "/sounds/call-end.mp3",
  missed: "/sounds/call-missed.mp3",
} as const;

type SoundKey = keyof typeof FILES;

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

const cache = new Map<string, HTMLAudioElement>();

function getAudio(key: SoundKey, volume = 0.6): HTMLAudioElement {
  let a = cache.get(key);
  if (!a) {
    a = new Audio(FILES[key]);
    a.preload = "auto";
    cache.set(key, a);
  }
  a.volume = volume;
  return a;
}

/** Fire-and-forget one-shot (restarts if already playing). */
function oneShot(key: SoundKey, volume = 0.6) {
  if (!soundsEnabled()) return;
  try {
    const a = getAudio(key, volume);
    a.pause();
    a.currentTime = 0;
    void a.play().catch(() => {});
  } catch {
    /* ignore */
  }
}

/** Short two-note ping for incoming messages. */
export function playMessageSound() {
  oneShot("msg", 0.55);
}

/** Chime for notifications (friend requests, invites). */
export function playNotificationSound() {
  oneShot("notify", 0.6);
}

/** Soft confirmation for sent messages. */
export function playSendSound() {
  oneShot("send", 0.45);
}

/** Rising beep when a call connects. */
export function playCallConnected() {
  oneShot("connect", 0.65);
}

/** Tone when a call ends normally. */
export function playCallEnded() {
  oneShot("end", 0.6);
}

/** Soft alert for missed / declined / failed calls. */
export function playCallMissed() {
  oneShot("missed", 0.6);
}

/**
 * Looping ringtone (returns stop fn).
 * incoming = continuous loop; outgoing = repeating cadence.
 */
export function playRingtone(kind: "incoming" | "outgoing" = "incoming") {
  if (!soundsEnabled()) return () => {};
  let stopped = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let ring: HTMLAudioElement | null = null;
  try {
    ring = getAudio(kind === "incoming" ? "ringIn" : "ringOut", 0.7);
    ring.pause();
    ring.currentTime = 0;
    if (kind === "incoming") {
      ring.loop = true;
      void ring.play().catch(() => {});
    } else {
      const beat = () => {
        if (stopped || !ring) return;
        ring.currentTime = 0;
        void ring.play().catch(() => {});
      };
      beat();
      timer = setInterval(beat, 1600);
    }
  } catch {
    /* ignore */
  }
  return () => {
    stopped = true;
    if (timer) clearInterval(timer);
    if (ring) {
      try {
        ring.pause();
        ring.currentTime = 0;
        ring.loop = false;
      } catch {
        /* ignore */
      }
    }
  };
}

/** Unlock audio playback on the first user gesture (browser autoplay policy). */
export function primeAudio() {
  if (!soundsEnabled()) return;
  try {
    const a = getAudio("msg", 0);
    const p = a.play();
    if (p && typeof p.then === "function") {
      void p
        .then(() => {
          a.pause();
          a.currentTime = 0;
          a.volume = 0.55;
        })
        .catch(() => {});
    }
  } catch {
    /* ignore */
  }
}
