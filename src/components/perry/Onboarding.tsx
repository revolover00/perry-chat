import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerry, SKINS } from "@/lib/perry-context";
import { uploadToBucket, UploadRejected } from "@/lib/media-helpers";
import { fullNameSchema, sanitizeText, genericError } from "@/lib/security";
import { PerryAvatar } from "./Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Loader2,
  BellRing,
  Sparkles,
  UserRound,
} from "lucide-react";
import perryLogo from "@/assets/perry-logo.webp";

interface Props {
  /** profiles.id (not auth id) — used for the profile updates. */
  profileId: string;
  /** auth user id — storage folder owner for avatar uploads. */
  authUserId: string;
  initialName: string;
  initialAvatar: string | null;
  onDone: () => void;
}

const STEP_COUNT = 4;

export function Onboarding({ profileId, authUserId, initialName, initialAvatar, onDone }: Props) {
  const { t, lang, setLang, theme, toggleTheme, skin, setSkin } = usePerry();
  const ar = lang === "ar";
  const reducedMotion = useReducedMotion();

  const [step, setStep] = useState(0);
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<string | null>(initialAvatar);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function finish() {
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ onboarding_completed_at: new Date().toISOString() })
      .eq("id", profileId);
    setBusy(false);
    if (error) {
      // Wizard must not brick the app: log and continue either way.
      console.error("onboarding flag failed", error);
    }
    onDone();
  }

  async function saveProfilePatch(patch: {
    full_name?: string;
    avatar_url?: string;
    onboarding_completed_at?: string;
  }) {
    const { error } = await supabase.from("profiles").update(patch).eq("id", profileId);
    if (error) toast.error(genericError(lang));
    return !error;
  }

  async function onAvatarFile(file: File) {
    setBusy(true);
    try {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const { url } = await uploadToBucket(authUserId, file, ext, "avatar", "image");
      const ok = await saveProfilePatch({ avatar_url: url });
      if (ok) {
        setAvatar(url);
        toast.success(ar ? "تم تحديث الصورة" : "Photo updated");
      }
    } catch (e) {
      if (e instanceof UploadRejected) {
        toast.error(
          ar ? "الصورة غير مناسبة (حجم أو نوع غير مدعوم)" : "Image rejected (size or type)",
        );
      } else {
        toast.error(genericError(lang));
      }
    } finally {
      setBusy(false);
    }
  }

  async function nextFromProfile() {
    const parsed = fullNameSchema.safeParse(sanitizeText(name, 60));
    if (!parsed.success) {
      toast.error(ar ? "اكتب اسمك بشكل صحيح" : "Please enter a valid name");
      return;
    }
    if (parsed.data !== initialName) {
      const ok = await saveProfilePatch({ full_name: parsed.data });
      if (!ok) return;
    }
    setStep((s) => s + 1);
  }

  const stepLabels = [
    ar ? "مرحباً" : "Welcome",
    ar ? "صورتك" : "Your photo",
    ar ? "شكل التطبيق" : "Your look",
    ar ? "الإشعارات" : "Notifications",
  ];

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-10"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 50% 0%, color-mix(in oklch, var(--primary) 18%, transparent), transparent 60%)",
      }}
    >
      {/* step indicator */}
      <div className="mb-6 flex items-center gap-2" aria-label={`${step + 1} / ${STEP_COUNT}`}>
        {stepLabels.map((label, i) => (
          <span
            key={label}
            aria-hidden
            className={
              i === step
                ? "h-2 w-8 rounded-full bg-primary transition-all"
                : i < step
                  ? "h-2 w-2 rounded-full bg-primary/50"
                  : "h-2 w-2 rounded-full bg-muted"
            }
          />
        ))}
      </div>

      <motion.div
        key={step}
        initial={reducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 24 }}
        className="w-full max-w-md rounded-3xl border border-border bg-card/80 p-6 shadow-[var(--shadow-soft)] backdrop-blur-xl sm:p-8"
      >
        {/* Step 0 — welcome */}
        {step === 0 && (
          <div className="text-center">
            <div className="mx-auto mb-4 h-16 w-16 overflow-hidden rounded-3xl">
              <img
                src={perryLogo}
                alt=""
                width={256}
                height={256}
                loading="eager"
                decoding="async"
                className="h-full w-full object-contain"
              />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">
              {ar
                ? `أهلاً${initialName ? ` ${initialName}` : ""}!`
                : `Welcome${initialName ? `, ${initialName}` : ""}!`}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("tagline")}</p>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              {ar
                ? "أربع خطوات سريعة تخلّصنا نظّم لك حسابك — تقريب دقيقتين."
                : "Four quick steps to set up your account — about two minutes."}
            </p>
            <Button
              className="mt-6 h-11 w-full rounded-xl"
              style={{ backgroundImage: "var(--gradient-primary)" }}
              onClick={() => setStep(1)}
            >
              {ar ? "يلا نبدأ" : "Let's go"}
              <ArrowRight className="ms-2 h-4 w-4 rtl:-scale-x-100" />
            </Button>
          </div>
        )}

        {/* Step 1 — photo + name */}
        {step === 1 && (
          <div>
            <h2 className="text-xl font-semibold">{stepLabels[1]}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {ar
                ? "صورة واضحة وباسمك الحقيقي يخلي أصحابك يلقوك بسهولة."
                : "A clear photo and your real name help friends find you."}
            </p>
            <div className="mt-6 flex flex-col items-center gap-4">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                aria-label={ar ? "اختيار صورة" : "Choose photo"}
                className="group relative rounded-full p-1 ring-2 ring-primary/40 transition hover:ring-primary"
              >
                <PerryAvatar
                  name={name || "?"}
                  avatarUrl={avatar}
                  size="lg"
                  className="h-24 w-24"
                />
                <span className="absolute bottom-1 end-1 grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onAvatarFile(f);
                  e.target.value = "";
                }}
              />
              <div className="w-full space-y-1.5">
                <Label htmlFor="ob-name">{t("fullName")}</Label>
                <div className="relative">
                  <UserRound
                    aria-hidden
                    className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    id="ob-name"
                    className="ps-10"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              </div>
            </div>
            <div className="mt-6 flex gap-2">
              <Button variant="ghost" onClick={() => setStep(0)} aria-label={ar ? "رجوع" : "Back"}>
                <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
              </Button>
              <Button
                className="h-11 flex-1 rounded-xl"
                style={{ backgroundImage: "var(--gradient-primary)" }}
                onClick={() => void nextFromProfile()}
              >
                {ar ? "التالي" : "Continue"}
                <ArrowRight className="ms-2 h-4 w-4 rtl:-scale-x-100" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2 — language + skin + theme */}
        {step === 2 && (
          <div>
            <h2 className="text-xl font-semibold">{stepLabels[2]}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {ar
                ? "اختر لغتك وهوية الألوان — تقدر تغيّرها في أي وقت من الإعدادات."
                : "Pick your language and color identity — change any of it later in Settings."}
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("language")}
                </div>
                <div className="flex gap-1">
                  {(["ar", "en"] as const).map((l) => (
                    <button
                      key={l}
                      onClick={() => setLang(l)}
                      aria-pressed={lang === l}
                      className={
                        lang === l
                          ? "flex-1 rounded-full bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                          : "flex-1 rounded-full bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground"
                      }
                    >
                      {l === "ar" ? "العربية" : "English"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("colorTheme")}
                </div>
                <div className="flex flex-wrap gap-2">
                  {SKINS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setSkin(s.id)}
                      title={lang === "ar" ? s.ar : s.en}
                      aria-label={lang === "ar" ? s.ar : s.en}
                      aria-pressed={skin === s.id}
                      className={
                        skin === s.id
                          ? "h-9 w-9 rounded-full border-2 border-foreground transition-transform hover:scale-110"
                          : "h-9 w-9 rounded-full border-2 border-transparent transition-transform hover:scale-110"
                      }
                      style={{
                        backgroundImage: `linear-gradient(135deg, ${s.colors[0]}, ${s.colors[1]} 55%, ${s.colors[2]})`,
                      }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("theme")}
                </div>
                <button
                  onClick={toggleTheme}
                  className="rounded-full bg-muted px-4 py-2 text-xs font-semibold"
                >
                  {theme === "dark" ? t("dark") : t("light")}
                </button>
              </div>
            </div>

            <div className="mt-6 flex gap-2">
              <Button variant="ghost" onClick={() => setStep(1)} aria-label={ar ? "رجوع" : "Back"}>
                <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
              </Button>
              <Button
                className="h-11 flex-1 rounded-xl"
                style={{ backgroundImage: "var(--gradient-primary)" }}
                onClick={() => setStep(3)}
              >
                {ar ? "التالي" : "Continue"}
                <ArrowRight className="ms-2 h-4 w-4 rtl:-scale-x-100" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3 — notifications + finish */}
        {step === 3 && (
          <div className="text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary">
              <BellRing className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-semibold">{stepLabels[3]}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {ar
                ? "فعّل الإشعارات عشان تعرف لما حد يبعتلك رسالة أو يكلّمك — تقدر تطفّيها من المتصفح في أي وقت."
                : "Turn on notifications so you never miss a message or call — you can mute them from the browser anytime."}
            </p>
            <Button
              className="mt-6 h-11 w-full rounded-xl"
              variant={
                typeof Notification !== "undefined" && Notification.permission === "granted"
                  ? "secondary"
                  : "default"
              }
              style={
                typeof Notification !== "undefined" && Notification.permission === "granted"
                  ? undefined
                  : { backgroundImage: "var(--gradient-primary)" }
              }
              onClick={() => {
                if (typeof Notification === "undefined") return;
                void Notification.requestPermission();
              }}
            >
              {typeof Notification !== "undefined" && Notification.permission === "granted" ? (
                <>
                  <Check className="me-2 h-4 w-4" />
                  {ar ? "الإشعارات مفعّلة" : "Notifications on"}
                </>
              ) : ar ? (
                "تفعيل الإشعارات"
              ) : (
                "Enable notifications"
              )}
            </Button>
            <Button
              className="mt-3 h-11 w-full rounded-xl"
              disabled={busy}
              onClick={() => void finish()}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Sparkles className="me-2 h-4 w-4" />
                  {ar ? "ابدأ الدردشة" : "Start chatting"}
                </>
              )}
            </Button>
            <button
              onClick={() => void finish()}
              className="mt-3 text-xs text-muted-foreground underline-offset-4 hover:underline"
            >
              {ar ? "تخطى للآن" : "Skip for now"}
            </button>
          </div>
        )}
      </motion.div>

      {/* step caption */}
      <p className="mt-4 text-xs text-muted-foreground">
        {stepLabels[step]} · {step + 1}/{STEP_COUNT}
      </p>
    </div>
  );
}
