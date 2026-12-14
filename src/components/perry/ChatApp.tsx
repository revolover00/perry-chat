import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthScreen } from "./AuthScreen";
import { ChatLayout } from "./ChatLayout";
import { Onboarding } from "./Onboarding";
import { Loader2 } from "lucide-react";

interface ObProfile {
  id: string;
  full_name: string;
  avatar_url: string | null;
  onboarding_completed_at: string | null;
}

export function ChatApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [ob, setOb] = useState<ObProfile | "done" | null>(null);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => {
      void supabase.realtime.setAuth(s?.access_token ?? null);
      setSession(s);
    });
    supabase.auth.getSession().then(({ data }) => {
      void supabase.realtime.setAuth(data.session?.access_token ?? null);
      setSession(data.session);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Onboarding gate: new accounts (null flag) see the wizard once.
  // Pre-migration the column doesn't exist → query errors → treated as
  // "done", so the app never bricks before the migration is applied.
  useEffect(() => {
    if (!session) {
      setOb(null);
      return;
    }
    let cancelled = false;
    void supabase
      .from("profiles")
      .select("id, full_name, avatar_url, onboarding_completed_at")
      .eq("auth_user_id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          setOb("done");
          return;
        }
        const p = data as ObProfile;
        setOb(p.onboarding_completed_at ? "done" : p);
      });
    return () => {
      cancelled = true;
    };
  }, [session]);

  if (!ready || (session && ob === null)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!session) return <AuthScreen />;
  if (ob && ob !== "done") {
    return (
      <Onboarding
        profileId={ob.id}
        authUserId={session.user.id}
        initialName={ob.full_name}
        initialAvatar={ob.avatar_url}
        onDone={() => setOb("done")}
      />
    );
  }
  return <ChatLayout userId={session.user.id} />;
}
