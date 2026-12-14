import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { passwordProblem, genericError } from "@/lib/security";
import { PerryAvatar } from "./Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { usernameSchema } from "@/lib/security";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { KeyRound, Download, Ban, Loader2, AtSign, Trash2 } from "lucide-react";

interface Lite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  username_changed_at?: string | null;
}

const USERNAME_COOLDOWN_DAYS = 30;

export function AccountExtras({ me, peers }: { me: Lite; peers: Record<string, Lite> }) {
  const { lang } = usePerry();
  const navigate = useNavigate();
  const ar = lang === "ar";
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [uname, setUname] = useState(me.username);
  const [unameBusy, setUnameBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [blocked, setBlocked] = useState<string[]>([]);

  async function loadBlocked() {
    const { data } = await supabase
      .from("blocked_users")
      .select("blocked_id")
      .eq("blocker_id", me.id);
    setBlocked((data ?? []).map((r) => r.blocked_id));
  }
  useEffect(() => {
    void loadBlocked();
  }, [me.id]);

  const cooldownDaysLeft = (() => {
    if (!me.username_changed_at) return 0;
    const elapsed = Date.now() - new Date(me.username_changed_at).getTime();
    const left = USERNAME_COOLDOWN_DAYS * 86400000 - elapsed;
    return left > 0 ? Math.ceil(left / 86400000) : 0;
  })();

  async function changeUsername() {
    const parsed = usernameSchema.safeParse(uname);
    if (!parsed.success) {
      toast.error(
        ar
          ? "يجب أن يكون اسم المستخدم 3-24 حرفاً: أحرف/أرقام/شرطة سفلية فقط"
          : "Username must be 3–24 chars: letters/numbers/underscore only",
      );
      return;
    }
    if (cooldownDaysLeft > 0) {
      toast.error(
        ar
          ? `يمكنك تغيير اسم المستخدم مرة كل 30 يوماً — متبقي ${cooldownDaysLeft} يوم`
          : `Usernames can be changed once every 30 days — ${cooldownDaysLeft} day(s) left`,
      );
      return;
    }
    if (parsed.data === me.username) return;
    setUnameBusy(true);
    try {
      const { data: taken } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", parsed.data)
        .neq("id", me.id)
        .maybeSingle();
      if (taken) {
        toast.error(ar ? "اسم المستخدم محجوز" : "Username already taken");
        return;
      }
      const { error } = await supabase
        .from("profiles")
        .update({ username: parsed.data, username_changed_at: new Date().toISOString() })
        .eq("id", me.id);
      if (error) {
        if (error.message.includes("username_cooldown")) {
          toast.error(
            ar
              ? "يمكنك تغيير اسم المستخدم مرة كل 30 يوماً"
              : "Usernames can be changed once every 30 days",
          );
        } else if (error.code === "23505" || error.message.includes("duplicate")) {
          toast.error(ar ? "اسم المستخدم محجوز" : "Username already taken");
        } else {
          toast.error(genericError(lang));
        }
        return;
      }
      setUname(parsed.data);
      toast.success(ar ? "تم تغيير اسم المستخدم" : "Username changed");
    } catch {
      toast.error(genericError(lang));
    } finally {
      setUnameBusy(false);
    }
  }

  async function deleteAccount() {
    setBusy(true);
    const { error } = await supabase
      .from("profiles")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", me.id);
    setBusy(false);
    if (error) return toast.error(genericError(lang));
    await supabase.auth.signOut();
    void navigate({ to: "/chat" });
  }

  async function changePassword() {
    const problem = passwordProblem(pw, lang);
    if (problem) return toast.error(problem);
    if (pw !== pw2) return toast.error(ar ? "كلمتا السر غير متطابقتين" : "Passwords don't match");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast.error(genericError(lang));
    setPw("");
    setPw2("");
    toast.success(ar ? "تم تغيير كلمة السر" : "Password changed");
  }

  async function unblock(id: string) {
    const { error } = await supabase
      .from("blocked_users")
      .delete()
      .eq("blocker_id", me.id)
      .eq("blocked_id", id);
    if (error) return toast.error(genericError(lang));
    setBlocked((b) => b.filter((x) => x !== id));
    toast.success(ar ? "تم إلغاء الحظر" : "Unblocked");
  }

  async function exportData() {
    setExporting(true);
    try {
      const [profile, sent, received, stories, friends] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", me.id).maybeSingle(),
        supabase.from("messages").select("*").eq("sender_id", me.id),
        supabase.from("messages").select("*").eq("receiver_id", me.id),
        supabase.from("stories").select("*").eq("profile_id", me.id),
        supabase
          .from("friendships")
          .select("*")
          .or(`requester_id.eq.${me.id},addressee_id.eq.${me.id}`),
      ]);
      const blob = new Blob(
        [
          JSON.stringify(
            {
              exported_at: new Date().toISOString(),
              profile: profile.data,
              messages_sent: sent.data,
              messages_received: received.data,
              stories: stories.data,
              friendships: friends.data,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      );
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `perry-${me.username}-data.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast.error(genericError(lang));
    }
    setExporting(false);
  }

  const title =
    "px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground";
  const box = "overflow-hidden rounded-2xl border border-border bg-card";

  return (
    <>
      <div className="px-2 pb-4">
        <div className={title}>{ar ? "المحظورون" : "Blocked users"}</div>
        <div className={box}>
          {blocked.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-4 text-sm text-muted-foreground">
              <Ban className="h-4 w-4" />
              {ar ? "لا يوجد محظورون" : "No blocked users"}
            </div>
          ) : (
            <ul>
              {blocked.map((id) => {
                const p = peers[id];
                return (
                  <li key={id} className="flex items-center gap-3 px-3 py-2">
                    <PerryAvatar
                      name={p?.full_name || "?"}
                      avatarUrl={p?.avatar_url ?? null}
                      size="sm"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm">{p?.full_name || "—"}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full"
                      onClick={() => void unblock(id)}
                    >
                      {ar ? "إلغاء الحظر" : "Unblock"}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="px-2 pb-4">
        <div className={title}>{ar ? "الأمان والبيانات" : "Security & data"}</div>
        <div className={`${box} space-y-2 p-3`}>
          <div className="flex items-center gap-2 text-sm font-medium">
            <AtSign className="h-4 w-4" />
            {ar ? "تغيير اسم المستخدم" : "Change username"}
          </div>
          <Input
            value={uname}
            onChange={(e) => setUname(e.target.value)}
            autoComplete="username"
            spellCheck={false}
            disabled={cooldownDaysLeft > 0 || unameBusy}
          />
          {cooldownDaysLeft > 0 && (
            <p className="text-xs text-muted-foreground">
              {ar
                ? `التغيير التالي بعد ${cooldownDaysLeft} يوم (سياسة 30 يوماً)`
                : `Next change in ${cooldownDaysLeft} day(s) — 30-day policy`}
            </p>
          )}
          <Button
            className="w-full rounded-full"
            disabled={unameBusy || !uname || uname === me.username || cooldownDaysLeft > 0}
            onClick={() => void changeUsername()}
          >
            {unameBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            {ar ? "حفظ" : "Save"}
          </Button>
          <div className="border-t border-border pt-2" />
          <div className="flex items-center gap-2 text-sm font-medium">
            <KeyRound className="h-4 w-4" />
            {ar ? "تغيير كلمة السر" : "Change password"}
          </div>
          <Input
            type="password"
            autoComplete="new-password"
            placeholder={ar ? "كلمة السر الجديدة" : "New password"}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <Input
            type="password"
            autoComplete="new-password"
            placeholder={ar ? "تأكيد كلمة السر" : "Confirm password"}
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
          />
          <Button
            className="w-full rounded-full"
            disabled={busy || !pw}
            onClick={() => void changePassword()}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {ar ? "حفظ" : "Save"}
          </Button>
          <div className="border-t border-border pt-2">
            <Button
              variant="outline"
              className="w-full rounded-full"
              disabled={exporting}
              onClick={() => void exportData()}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {ar ? "تنزيل نسخة من بياناتي" : "Download my data"}
            </Button>
          </div>
        </div>
      </div>

      <div className="px-2 pb-4">
        <div className={title}>{ar ? "منطقة الخطر" : "Danger zone"}</div>
        <div className={`${box} space-y-2 p-3`}>
          <div className="flex items-center gap-2 text-sm font-medium text-destructive">
            <Trash2 className="h-4 w-4" />
            {ar ? "حذف الحساب" : "Delete account"}
          </div>
          <p className="text-xs text-muted-foreground">
            {ar
              ? "يُخفى حسابك وتسجيل الخروج تلقائياً. نزّل نسخة من بياناتك أولاً — لا يمكن التراجع عن هذا الإجراء."
              : "Your profile is hidden and you are signed out. Download your data first — this can't be undone."}
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="w-full rounded-full">
                <Trash2 className="h-4 w-4" />
                {ar ? "حذف الحساب" : "Delete account"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {ar ? "هل أنت متأكد من حذف الحساب؟" : "Delete your account?"}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {ar
                    ? "سيُخفى ملفك الشخصي ولن تظهر في البحث. سيتم تسجيل خروجك. نزّل بياناتك أولاً."
                    : "Your profile will be hidden and removed from search, and you will be signed out. Export your data first."}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{ar ? "إلغاء" : "Cancel"}</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => void deleteAccount()}
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {ar ? "نعم، احذف" : "Yes, delete"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </>
  );
}
