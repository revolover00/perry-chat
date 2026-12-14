import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { AuthScreen } from "@/components/perry/AuthScreen";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

type OAuthApi = {
  getAuthorizationDetails: (
    id: string,
  ) => Promise<{ data: any; error: { message: string } | null }>;
  approveAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
  denyAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
};
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export const Route = createFileRoute("/.preview/oauth/consent")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s.authorization_id === "string" ? s.authorization_id : "",
  }),
  head: () => ({
    meta: [
      { title: "Connect an app — Perry" },
      { name: "description", content: "Approve an AI assistant to use Perry on your behalf." },
      { property: "og:title", content: "Connect an app — Perry" },
      {
        property: "og:description",
        content: "Approve an AI assistant to use Perry on your behalf.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Consent,
});

function Consent() {
  const { authorization_id } = Route.useSearch();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [details, setDetails] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !authorization_id) return;
    void (async () => {
      const { data, error } = await oauth().getAuthorizationDetails(authorization_id);
      if (error) {
        setError(error.message);
        return;
      }
      const immediate = data?.redirect_url ?? data?.redirect_to;
      if (immediate && !data?.client) {
        window.location.href = immediate;
        return;
      }
      setDetails(data);
    })();
  }, [session, authorization_id]);

  async function decide(approve: boolean) {
    setBusy(true);
    const { data, error } = approve
      ? await oauth().approveAuthorization(authorization_id)
      : await oauth().denyAuthorization(authorization_id);
    if (error) {
      setBusy(false);
      setError(error.message);
      return;
    }
    const target = data?.redirect_url ?? data?.redirect_to;
    if (!target) {
      setBusy(false);
      setError("No redirect returned.");
      return;
    }
    window.location.href = target;
  }

  if (!authorization_id)
    return (
      <Center>
        <p>Missing authorization request.</p>
      </Center>
    );
  if (!ready)
    return (
      <Center>
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </Center>
    );
  if (!session) return <AuthScreen />;

  const name = details?.client?.name ?? "an app";
  return (
    <Center>
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <h1 className="text-lg font-semibold">Connect {name} to your Perry account</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This lets {name} read your friends and chats and send messages as you.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {!details && !error ? (
          <Loader2 className="mx-auto mt-4 h-5 w-5 animate-spin text-primary" />
        ) : (
          <div className="mt-5 flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              disabled={busy}
              onClick={() => void decide(false)}
            >
              Deny
            </Button>
            <Button
              className="flex-1"
              disabled={busy || !details}
              onClick={() => void decide(true)}
            >
              Approve
            </Button>
          </div>
        )}
      </div>
    </Center>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      {children}
    </div>
  );
}
