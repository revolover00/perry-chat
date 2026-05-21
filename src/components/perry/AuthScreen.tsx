import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { USERNAME_RE, usernameToEmail } from "@/lib/auth-helpers";
import { usePerry } from "@/lib/perry-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "./ThemeToggle";
import { MessageCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function AuthScreen() {
  const { t } = usePerry();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    if (!USERNAME_RE.test(u)) return toast.error(t("minUsername"));
    if (password.length < 6) return toast.error(t("minPassword"));
    setLoading(true);
    try {
      if (mode === "signup") {
        if (!fullName.trim()) return toast.error(t("fullName"));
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
            data: { username: u, full_name: fullName.trim() },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        // If a seed profile already exists with this username (no auth_user_id), link it
        if (existing && !existing.auth_user_id && data.user) {
          await supabase
            .from("profiles")
            .update({ auth_user_id: data.user.id, full_name: fullName.trim() })
            .eq("id", existing.id);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: usernameToEmail(u),
          password,
        });
        if (error) {
          toast.error(t("invalidCreds"));
          return;
        }
      }
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, color-mix(in oklab, var(--primary) 30%, transparent), transparent 60%)",
        }}
      />
      <div className="absolute end-4 top-4 z-10">
        <ThemeToggle />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl text-primary-foreground shadow-[var(--shadow-soft)]"
            style={{ backgroundImage: "var(--gradient-primary)" }}
          >
            <MessageCircle className="h-8 w-8" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight">{t("appName")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("tagline")}</p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-soft)] sm:p-8">
          <h2 className="text-xl font-semibold">
            {mode === "signin" ? t("welcomeBack") : t("createAccount")}
          </h2>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="fullName">{t("fullName")}</Label>
                <Input
                  id="fullName"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="username">{t("username")}</Label>
              <Input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="layla"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">{t("password")}</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="h-11 w-full rounded-xl text-base font-medium shadow-[var(--shadow-soft)]"
              style={{ backgroundImage: "var(--gradient-primary)" }}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "signin" ? (
                t("signIn")
              ) : (
                t("signUp")
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? t("noAccount") : t("haveAccount")}{" "}
            <button
              type="button"
              onClick={() => setMode((m) => (m === "signin" ? "signup" : "signin"))}
              className="font-medium text-primary hover:underline"
            >
              {mode === "signin" ? t("signUp") : t("signIn")}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}