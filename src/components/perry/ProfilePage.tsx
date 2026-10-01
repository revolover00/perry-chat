import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { usePerry } from "@/lib/perry-context";
import { useFriends } from "@/lib/friends";
import { useMe, type MeLite } from "@/lib/use-me";
import { PerryAvatar } from "./Avatar";
import { FriendButton } from "./FriendButton";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, Loader2, MessageCircle, Users } from "lucide-react";

export function ProfilePage({ userId }: { userId: string }) {
  const { t, dir, lang } = usePerry();
  const me = useMe();
  const friends = useFriends(me?.id ?? null, t as any);
  const [p, setP] = useState<MeLite | null | undefined>(undefined);
  const ar = lang === "ar";

  useEffect(() => {
    void supabase.from("profiles").select("id, full_name, username, avatar_url, bio")
      .eq("id", userId).maybeSingle().then(({ data }) => setP((data as MeLite) ?? null));
  }, [userId]);

  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;
  if (p === undefined || !me) {
    return <div className="flex h-[100dvh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }
  if (!p) {
    return <div className="flex h-[100dvh] flex-col items-center justify-center gap-3 text-muted-foreground">
      {ar ? "المستخدم غير موجود" : "User not found"}
      <Link to="/chat" className="text-primary hover:underline">{t("back")}</Link>
    </div>;
  }
  const isMe = p.id === me.id;
  const isFriend = friends.friendIds.has(p.id);
  const friendCount = isMe ? friends.friendIds.size : null;

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-2xl bg-background text-foreground">
      <div className="relative h-40" style={{ backgroundImage: "var(--gradient-primary)" }}>
        <Link to="/chat" aria-label={t("back")} className="absolute start-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-background/70 backdrop-blur hover:bg-background">
          <Back className="h-5 w-5" />
        </Link>
      </div>
      <div className="-mt-12 px-5">
        <div className="inline-block rounded-full bg-background p-1">
          <PerryAvatar name={p.full_name} avatarUrl={p.avatar_url} size="lg" />
        </div>
        <h1 className="mt-3 text-2xl font-bold">{p.full_name}</h1>
        <p className="text-sm text-muted-foreground">@{p.username}</p>
        {p.bio && <p className="mt-3 whitespace-pre-wrap text-sm">{p.bio}</p>}
        {friendCount !== null && (
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Users className="h-4 w-4" /> {friendCount} {ar ? "صديق" : "friends"}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {isMe ? (
            <Button asChild className="rounded-full"><Link to="/settings">{t("settings")}</Link></Button>
          ) : (
            <>
              <FriendButton friends={friends} pid={p.id} t={t as any} size="default" />
              {isFriend && (
                <Button asChild variant="secondary" className="rounded-full">
                  <Link to="/chat/$conversationId" params={{ conversationId: p.id }}>
                    <MessageCircle className="me-2 h-4 w-4" />{ar ? "مراسلة" : "Message"}
                  </Link>
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
