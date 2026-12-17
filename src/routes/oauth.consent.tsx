import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/**
 * OAuth 2.1 consent screen (Supabase Auth "OAuth Server").
 *
 * When an MCP client (Claude, Cursor, ...) starts an authorization flow,
 * Supabase redirects the browser to Site URL + /oauth/consent with an
 * `authorization_id`. This page:
 *   1. signs the user in if there is no session (inline form),
 *   2. fetches client + scope details via supabase.auth.oauth,
 *   3. approves or denies and hands the browser back to the client.
 */

type ConsentDetails = {
  authorization_id: string;
  redirect_uri: string;
  client: { name?: string; logo_uri?: string; client_uri?: string; [k: string]: unknown };
  user: { id: string; email: string };
  scope: string;
};

const SCOPE_LABELS: Record<string, string> = {
  openid: "Confirm your identity",
  email: "See your email address",
  profile: "See your name and profile",
  offline_access: "Stay connected between sign-ins",
};

function scopeChips(scope: string): Array<{ value: string; label: string }> {
  return scope
    .split(/\s+/)
    .filter(Boolean)
    .map((value) => ({ value, label: SCOPE_LABELS[value] ?? value }));
}

export const Route = createFileRoute("/oauth/consent")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { authorization_id?: string } => ({
    authorization_id:
      typeof search.authorization_id === "string" ? search.authorization_id : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Connect account — Perry Chat" },
      { name: "description", content: "Authorize an app to use your Perry Chat account." },
    ],
  }),
  component: ConsentPage,
});

function ConsentPage() {
  const { authorization_id } = Route.useSearch();
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [details, setDetails] = useState<ConsentDetails | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const fetchedRef = useRef(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) setSession(next);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session || !authorization_id || fetchedRef.current) return;
    fetchedRef.current = true;
    let active = true;
    (async () => {
      const { data, error: err } =
        await supabase.auth.oauth.getAuthorizationDetails(authorization_id);
      if (!active) return;
      if (err || !data) {
        setError(
          err?.message ??
            "This authorization request is invalid or has expired. Start the connection again from the app that asked for it.",
        );
        return;
      }
      if ("authorization_id" in data) {
        setDetails(data);
      } else {
        setRedirecting(true);
        window.location.assign(data.redirect_url);
      }
    })();
    return () => {
      active = false;
    };
  }, [session, authorization_id]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setSigningIn(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setSigningIn(false);
    if (err) setError(err.message);
  }

  async function decide(approve: boolean) {
    if (!authorization_id) return;
    setBusy(true);
    setError("");
    try {
      const { data, error: err } = approve
        ? await supabase.auth.oauth.approveAuthorization(authorization_id, {
            skipBrowserRedirect: true,
          })
        : await supabase.auth.oauth.denyAuthorization(authorization_id, {
            skipBrowserRedirect: true,
          });
      if (err || !data?.redirect_url) {
        throw new Error(err?.message ?? "Could not complete the request. It may have expired.");
      }
      setRedirecting(true);
      window.location.assign(data.redirect_url);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  if (!authorization_id) {
    return (
      <Shell>
        <p className="text-sm text-destructive">
          Missing authorization request. Start the connection again from the app that asked for
          access.
        </p>
      </Shell>
    );
  }

  if (!sessionReady) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </Shell>
    );
  }

  if (!session) {
    return (
      <Shell>
        <div className="space-y-1 text-center">
          <h1 className="text-lg font-semibold">Sign in to continue</h1>
          <p className="text-sm text-muted-foreground">
            An app wants to connect to your Perry Chat account.
          </p>
        </div>
        <form onSubmit={signIn} className="space-y-3">
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <input
            type="password"
            required
            autoComplete="current-password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={signingIn}
            className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
          >
            {signingIn ? "Signing in…" : "Sign in"}
          </button>
        </form>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </Shell>
    );
  }

  if (redirecting) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">Redirecting…</p>
      </Shell>
    );
  }

  if (!details) {
    return (
      <Shell>
        <p className="text-sm text-muted-foreground">{error || "Loading the request…"}</p>
        {error ? (
          <p className="text-sm text-muted-foreground">
            Go back to the app and start the connection again.
          </p>
        ) : null}
      </Shell>
    );
  }

  const clientName = details.client?.name || "An application";
  const host = safeHost(details.redirect_uri);

  return (
    <Shell>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <svg viewBox="0 0 24 24" className="h-6 w-6 text-primary" aria-hidden="true">
            <path
              fill="currentColor"
              d="M12 2a5 5 0 0 1 5 5v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1V7a5 5 0 0 1 5-5Zm3 8V7a3 3 0 1 0-6 0v3h6Z"
            />
          </svg>
        </div>
        <div>
          <h1 className="text-lg font-semibold">Connect account</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{clientName}</span>
            {host ? (
              <>
                {" "}
                (<span className="font-mono text-xs">{host}</span>)
              </>
            ) : null}{" "}
            wants to access your Perry Chat account signed in as{" "}
            <span className="font-medium text-foreground">{details.user.email}</span>.
          </p>
        </div>
      </div>

      <ul className="space-y-2 rounded-xl border bg-muted/30 p-3">
        {scopeChips(details.scope).map((s) => (
          <li key={s.value} className="flex items-start gap-2 text-sm">
            <svg
              viewBox="0 0 20 20"
              className="mt-0.5 h-4 w-4 shrink-0 text-primary"
              aria-hidden="true"
            >
              <path fill="currentColor" d="M8.2 13.6 4.8 10.2l1.4-1.4 2 2 5.6-5.6 1.4 1.4-7 7Z" />
            </svg>
            <span>{s.label}</span>
          </li>
        ))}
        <li className="flex items-start gap-2 text-sm text-muted-foreground">
          <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
            <path
              fill="currentColor"
              d="M10 2a5 5 0 0 1 5 5v2h.5A1.5 1.5 0 0 1 17 10.5v6A1.5 1.5 0 0 1 15.5 18h-11A1.5 1.5 0 0 1 3 16.5v-6A1.5 1.5 0 0 1 4.5 9H5V7a5 5 0 0 1 5-5Zm3 7V7a3 3 0 1 0-6 0v3h6Z"
            />
          </svg>
          <span>Runs with your account only — it can see and send what you can.</span>
        </li>
      </ul>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => decide(false)}
          className="flex-1 rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => decide(true)}
          className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {busy ? "Working…" : "Allow"}
        </button>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-6 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
            P
          </span>
          <span className="text-sm font-semibold">Perry Chat</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function safeHost(uri: string): string {
  try {
    return new URL(uri).host;
  } catch {
    return "";
  }
}
