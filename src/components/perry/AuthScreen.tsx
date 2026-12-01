import { motion, useMotionValue, useTransform, useReducedMotion } from "framer-motion";
import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { USERNAME_RE, usernameToEmail } from "@/lib/auth-helpers";
import { usePerry } from "@/lib/perry-context";
import {
  passwordProblem,
  sanitizeText,
  fullNameSchema,
  genericError,
} from "@/lib/security";
import {
  checkLoginAllowed,
  recordLoginAttempt,
  issueRecoveryCodes,
  resetWithRecoveryCode,
} from "@/lib/account.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "./ThemeToggle";
import { Loader2, ShieldCheck, Copy, Eye, EyeOff, UserRound, LockKeyhole, KeyRound, AtSign } from "lucide-react";
import perryLogo from "@/assets/perry-logo.jpeg.asset.json";
import { toast } from "sonner";

export function AuthScreen() {
  const { t, lang } = usePerry();
  const [mode, setMode] = useState<"signin" | "signup" | "recover">("signin");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [codes, setCodes] = useState<string[] | null>(null);

  const canLogin = useServerFn(checkLoginAllowed);
  const logAttempt = useServerFn(recordLoginAttempt);
  const mintCodes = useServerFn(issueRecoveryCodes);
  const doRecover = useServerFn(resetWithRecoveryCode);

  const ar = lang === "ar";
  const reducedMotion = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateY = useTransform(pointerX, [-0.5, 0.5], [-5, 5]);
  const rotateX = useTransform(pointerY, [-0.5, 0.5], [5, -5]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    if (!USERNAME_RE.test(u)) return toast.error(t("minUsername"));
    const pwProblem = passwordProblem(password, lang);
    if (pwProblem) return toast.error(pwProblem);
    setLoading(true);
    try {
      if (mode === "recover") {
        const res = await doRecover({
          data: { username: u, code: recoveryInput.trim().toUpperCase(), newPassword: password },
        });
        if (!res.ok) {
          toast.error(ar ? "الكود أو اسم المستخدم غير صحيح" : "Invalid username or recovery code");
          return;
        }
        toast.success(ar ? "تم تغيير كلمة السر، سجّل دخولك" : "Password updated — sign in now");
        setMode("signin");
        setPassword("");
        setRecoveryInput("");
        return;
      }

      if (mode === "signup") {
        const parsedName = fullNameSchema.safeParse(sanitizeText(fullName, 60));
        if (!parsedName.success) {
          toast.error(ar ? "اكتب اسمك بشكل صحيح" : "Please enter a valid name");
          return;
        }
        // Check existing profile by username (sample seed users are case-insensitive unique)
        const { data: existing } = await supabase
          .from("profiles")
          .select("id, auth_user_id")
          .ilike("username", u)
          .maybeSingle();
        if (existing?.auth_user_id) {
          toast.error(t("usernameTaken"));
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: usernameToEmail(u),
          password,
          options: {
            data: { username: u, full_name: parsedName.data },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) {
          toast.error(
            /password/i.test(error.message)
              ? ar
                ? "كلمة السر ضعيفة أو مسرّبة، اختار واحدة تانية"
                : "This password is too weak or has been leaked. Choose another."
              : genericError(lang),
          );
          return;
        }
        // If a seed profile already exists with this username (no auth_user_id), link it
        if (existing && !existing.auth_user_id && data.user) {
          await supabase
            .from("profiles")
            .update({ auth_user_id: data.user.id, full_name: parsedName.data })
            .eq("id", existing.id);
        }
        if (data.user) {
          try {
            const res = await mintCodes({ data: { authUserId: data.user.id } });
            if (res.codes.length) setCodes(res.codes);
          } catch {
            /* recovery codes unavailable — account still created */
          }
        }
      } else {
        // Fail-open: if the rate-limit service is unavailable (e.g. missing
        // server env vars on a custom host), don't block sign-in.
        let gate: { allowed: boolean; retryInMinutes: number } = {
          allowed: true,
          retryInMinutes: 15,
        };
        try {
          gate = await canLogin({ data: { identifier: u } });
        } catch {
          gate = { allowed: true, retryInMinutes: 15 };
        }
        if (!gate.allowed) {
          toast.error(
            ar
              ? `تم قفل الحساب مؤقتًا، جرّب بعد ${gate.retryInMinutes} دقيقة`
              : `Too many attempts. Try again in ${gate.retryInMinutes} minutes.`,
          );
          return;
        }
        const { error } = await supabase.auth.signInWithPassword({
          email: usernameToEmail(u),
          password,
        });
        try {
          await logAttempt({ data: { identifier: u, success: !error } });
        } catch {
          /* non-critical telemetry */
        }
        if (error) {
          toast.error(t("invalidCreds"));
          return;
        }
      }
    } catch {
      toast.error(genericError(lang));
    } finally {
      setLoading(false);
    }
  }

  if (codes) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">
              {ar ? "أكواد استرجاع الحساب" : "Account recovery codes"}
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {ar
              ? "احفظ الأكواد دي في مكان آمن. دي الطريقة الوحيدة لاسترجاع حسابك لو نسيت كلمة السر — مش هتظهر تاني، وكل كود يُستخدم مرة واحدة."
              : "Save these somewhere safe. They are the only way to recover your account if you forget your password. They will not be shown again, and each code works once."}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-3 font-mono text-sm">
            {codes.map((c) => (
              <span key={c} className="text-center tracking-widest">
                {c}
              </span>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 rounded-xl"
              onClick={() => {
                void navigator.clipboard.writeText(codes.join("\n"));
                toast.success(ar ? "تم النسخ" : "Copied");
              }}
            >
              <Copy className="me-2 h-4 w-4" />
              {ar ? "نسخ" : "Copy"}
            </Button>
            <Button type="button" className="flex-1 rounded-xl" onClick={() => setCodes(null)}>
              {ar ? "حفظتهم، كمّل" : "I saved them"}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="absolute end-4 top-4 z-10">
        <ThemeToggle />
      </div>

      <div className="relative z-10 w-full max-w-md auth-perspective">
        <div className="mb-8 text-center">
          <motion.div initial={reducedMotion ? false : { opacity: 0, y: -18, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 180, damping: 18 }} className="mx-auto mb-4 h-16 w-16 overflow-hidden rounded-3xl bg-card shadow-[var(--shadow-soft)]">
            <img src={perryLogo.url} alt={t("appName")} className="h-full w-full object-contain" />
          </motion.div>
          <h1 className="text-4xl font-bold tracking-tight">{t("appName")}<span className="sr-only"> — Fast, private bilingual chat</span></h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("tagline")}</p>
        </div>


        <motion.div className="auth-glass relative rounded-3xl border border-border bg-card/80 p-6 backdrop-blur-xl sm:p-8"
          style={{ rotateX: reducedMotion ? 0 : rotateX, rotateY: reducedMotion ? 0 : rotateY }}
          onPointerMove={(event) => {
            if (event.pointerType !== "mouse" || reducedMotion) return;
            const rect = event.currentTarget.getBoundingClientRect();
            pointerX.set((event.clientX - rect.left) / rect.width - 0.5);
            pointerY.set((event.clientY - rect.top) / rect.height - 0.5);
          }}
          onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
          <span className="auth-beam" aria-hidden="true" />
          <h2 className="text-xl font-semibold">
            {mode === "signin"
              ? t("welcomeBack")
              : mode === "signup"
                ? t("createAccount")
                : ar
                  ? "استرجاع الحساب"
                  : "Recover account"}
          </h2>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="fullName">{t("fullName")}</Label>
                <div className="relative">
                <UserRound aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="fullName"
                  className="auth-input ps-10"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="username">{t("username")}</Label>
              <div className="relative">
                <AtSign aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                id="username"
                  className="auth-input ps-10"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="layla"
                required
              />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t("password")}</Label>
              <div className="relative">
              <Input
                id="password"
                type={showPw ? "text" : "password"}
                className="auth-input ps-10 pe-10"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? (ar ? "إخفاء كلمة السر" : "Hide password") : ar ? "إظهار كلمة السر" : "Show password"}
                className="absolute inset-y-0 end-0 h-full w-10 text-muted-foreground hover:text-foreground"
              >
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              </div>
              {mode !== "signin" && (
                <p className="text-[11px] text-muted-foreground">
                  {ar
                    ? "10 أحرف على الأقل، حروف وأرقام"
                    : "At least 10 characters, letters and numbers"}
                </p>
              )}
            </div>

            {mode === "recover" && (
              <div className="space-y-1.5">
                <Label htmlFor="code">{ar ? "كود الاسترجاع" : "Recovery code"}</Label>
                <div className="relative">
                <KeyRound aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="code"
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value)}
                  placeholder="ABC-123"
                  className="auth-input ps-10 font-mono"
                  required
                />
              </div>
              </div>
            )}

            {mode === "signup" && (
              <p className="rounded-xl bg-muted p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                {ar
                  ? "تنبيه: الحساب بيتفتح باسم مستخدم فقط، فمفيش استرجاع بالإيميل. هتاخد أكواد استرجاع بعد التسجيل — احفظها."
                  : "Note: accounts use a username only, so there is no email recovery. You will receive recovery codes after signup — keep them safe."}
              </p>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="auth-submit h-11 w-full rounded-xl text-base font-medium shadow-[var(--shadow-soft)]"
              style={{ backgroundImage: "var(--gradient-primary)" }}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "recover" ? (
                ar ? "تعيين كلمة سر جديدة" : "Set new password"
              ) : mode === "signin" ? (
                t("signIn")
              ) : (
                t("signUp")
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signup" ? t("haveAccount") : t("noAccount")}{" "}
            <Button variant="link"
              type="button"
              onClick={() => setMode((m) => (m === "signup" ? "signin" : "signup"))}
              className="font-medium text-primary hover:underline"
            >
              {mode === "signup" ? t("signIn") : t("signUp")}
            </Button>
          </p>

          <p className="mt-2 text-center text-sm">
            <Button variant="link"
              type="button"
              onClick={() => setMode((m) => (m === "recover" ? "signin" : "recover"))}
              className="text-xs text-muted-foreground hover:underline"
            >
              {mode === "recover"
                ? ar
                  ? "رجوع لتسجيل الدخول"
                  : "Back to sign in"
                : ar
                  ? "نسيت كلمة السر؟ استخدم كود استرجاع"
                  : "Forgot password? Use a recovery code"}
            </Button>
          </p>
        </motion.div>
      </div>
    </div>
  );
}