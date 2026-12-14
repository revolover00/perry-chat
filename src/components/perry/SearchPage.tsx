import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { useFriends } from "@/lib/friends";
import { useMe, type MeLite } from "@/lib/use-me";
import { PerryAvatar } from "./Avatar";
import { FriendButton } from "./FriendButton";
import { Input } from "@/components/ui/input";
import { ArrowLeft, ArrowRight, Loader2, Search } from "lucide-react";

export function SearchPage() {
  const { t, dir } = usePerry();
  const me = useMe();
  const friends = useFriends(me?.id ?? null, t as any);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<MeLite[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = q.trim().replace(/[%_\\]/g, "");
    if (!me || term.length < 2) {
      setResults([]);
      return;
    }
    setBusy(true);
    const h = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url, bio")
        .or(`username.ilike.%${term}%,full_name.ilike.%${term}%`)
        .neq("id", me.id)
        .is("deleted_at", null)
        .limit(30);
      setResults((data as MeLite[]) ?? []);
      setBusy(false);
    }, 250);
    return () => clearTimeout(h);
  }, [q, me]);

  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;
  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-2xl flex-col bg-background text-foreground">
      <header className="flex items-center gap-2 border-b border-border px-3 py-3">
        <Link
          to="/chat"
          aria-label={t("back")}
          className="grid h-9 w-9 place-items-center rounded-full hover:bg-accent"
        >
          <Back className="h-5 w-5" />
        </Link>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("searchUsers")}
            className="rounded-full ps-9"
          />
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-2">
        {busy && <Loader2 className="mx-auto mt-6 h-5 w-5 animate-spin text-primary" />}
        {!busy && q.trim().length >= 2 && results.length === 0 && (
          <p className="mt-10 text-center text-sm text-muted-foreground">{t("noResults")}</p>
        )}
        <ul className="space-y-1">
          {results.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-accent">
              <Link
                to="/profile/$userId"
                params={{ userId: p.id }}
                className="flex min-w-0 flex-1 items-center gap-3"
              >
                <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">@{p.username}</p>
                </div>
              </Link>
              <FriendButton friends={friends} pid={p.id} t={t as any} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
