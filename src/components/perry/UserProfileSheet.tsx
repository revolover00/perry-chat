import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { PerryAvatar } from "./Avatar";
import { StoryRing } from "./StoryRing";
import { SpotifyCard } from "./SpotifyCard";
import type { StoryRow } from "./StoriesBar";
import { formatLastSeen } from "@/lib/media-helpers";
import { frameColor } from "@/lib/shop";
import { Phone, Video, MessageCircle, Ban, Trash2, Star, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { FriendButton } from "./FriendButton";
import type { UseFriends } from "@/lib/friends";
import { cn } from "@/lib/utils";

interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  is_online: boolean;
  last_seen: string;
  last_seen_visibility?: string;
  bio?: string | null;
  spotify_track_url?: string | null;
  spotify_track_title?: string | null;
  spotify_track_artist?: string | null;
  spotify_track_image?: string | null;
  status?: string | null;
  status_emoji?: string | null;
  equipped_frame?: string | null;
  nitro_until?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  profileId: string | null;
  onOpenStories: (profileId: string) => void;
  onMessage?: () => void;
  onCall?: (kind: "audio" | "video") => void;
  meProfileId?: string | null;
  onDeleteConversation?: () => void;
  onBlockChange?: (blocked: boolean) => void;
  /** True when this person has an active close-friends story (green ring). */
  closeStory?: boolean;
  friends: UseFriends;
  t: (k: any) => string;
  lang: "en" | "ar";
}

export function UserProfileSheet({
  open,
  onOpenChange,
  profileId,
  onOpenStories,
  onMessage,
  onCall,
  meProfileId,
  onDeleteConversation,
  onBlockChange,
  closeStory,
  friends,
  t,
  lang,
}: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [blocked, setBlocked] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  async function submitReport() {
    if (reportBusy || !profileId || !meProfileId || profileId === meProfileId) return;
    setReportBusy(true);
    const { error } = await supabase.from("reports").insert({
      reporter_id: meProfileId,
      reported_id: profileId,
      reason: reportReason,
      details: reportDetails.trim() || null,
    });
    setReportBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("reportSubmitted"));
    setReporting(false);
    setReportDetails("");
  }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !profileId) {
      setProfile(null);
      setStories([]);
      setBlocked(false);
      return;
    }
    let mounted = true;
    (async () => {
      const [{ data: p }, { data: s }, { data: b }] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", profileId).maybeSingle(),
        supabase
          .from("stories")
          .select("*")
          .eq("profile_id", profileId)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: true }),
        meProfileId
          ? supabase
              .from("blocked_users")
              .select("id")
              .eq("blocker_id", meProfileId)
              .eq("blocked_id", profileId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (!mounted) return;
      setProfile((p as Profile) || null);
      setStories((s as StoryRow[]) || []);
      setBlocked(!!b);
    })();
    return () => {
      mounted = false;
    };
  }, [open, profileId, meProfileId]);

  async function toggleBlock() {
    if (!meProfileId || !profileId || busy) return;
    setBusy(true);
    if (blocked) {
      const { error } = await supabase
        .from("blocked_users")
        .delete()
        .eq("blocker_id", meProfileId)
        .eq("blocked_id", profileId);
      setBusy(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      setBlocked(false);
      onBlockChange?.(false);
      toast.success("✓");
    } else {
      const { error } = await supabase.from("blocked_users").insert({
        blocker_id: meProfileId,
        blocked_id: profileId,
      });
      setBusy(false);
      if (error) {
        toast.error(error.message);
        return;
      }
      setBlocked(true);
      onBlockChange?.(true);
      toast.success("✓");
    }
  }

  if (!profile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto" />
      </Sheet>
    );
  }

  const isMe = meProfileId === profile.id;
  const isFriend = friends.statusWith(profile.id) === "friends";
  const isClose = friends.closeFriends.has(profile.id);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-3xl">
        <SheetHeader className="text-start">
          <SheetTitle>{t("profile")}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col items-center gap-3 py-4">
          <StoryRing
            hasStory={stories.length > 0}
            close={closeStory || stories.some((s: any) => s.audience === "close")}
            size="lg"
            onClick={stories.length > 0 ? () => onOpenStories(profile.id) : undefined}
          >
            {(() => {
              const fc = frameColor(profile.equipped_frame);
              return (
                <span
                  className="inline-block rounded-full"
                  style={fc ? { boxShadow: `0 0 0 3px ${fc}` } : undefined}
                >
                  <PerryAvatar name={profile.full_name} avatarUrl={profile.avatar_url} size="lg" />
                </span>
              );
            })()}
          </StoryRing>
          <div className="text-center">
            <div className="text-lg font-semibold">{profile.full_name}</div>
            <div className="text-sm text-muted-foreground">@{profile.username}</div>
            {(profile.status || profile.status_emoji) && (
              <div className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-xs text-foreground">
                {profile.status_emoji && <span aria-hidden>{profile.status_emoji}</span>}
                <span className="truncate">{profile.status}</span>
              </div>
            )}
            {(isMe || isFriend) &&
              (isMe || (profile.last_seen_visibility ?? "everyone") !== "nobody") && (
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {profile.is_online
                    ? t("online")
                    : `${t("lastSeen")} ${formatLastSeen(profile.last_seen, lang)}`}
                </div>
              )}
          </div>
          {profile.bio && (
            <p className="max-w-sm whitespace-pre-wrap rounded-xl bg-muted/40 px-3 py-2 text-center text-sm">
              {profile.bio}
            </p>
          )}

          {!isMe && meProfileId && (
            <div className="flex items-center gap-2">
              <FriendButton friends={friends} pid={profile.id} t={t} />
              {isFriend && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="rounded-full"
                  onClick={() => void friends.toggleCloseFriend(profile.id)}
                >
                  <Star
                    className={cn(
                      "h-4 w-4",
                      isClose && "fill-[oklch(0.75_0.18_145)] text-[oklch(0.75_0.18_145)]",
                    )}
                  />
                  {isClose ? t("removeCloseFriend") : t("addCloseFriend")}
                </Button>
              )}
            </div>
          )}

          <div className="mt-1 flex items-center gap-2">
            {onMessage && (isMe || isFriend) && (
              <Button variant="secondary" size="sm" className="rounded-full" onClick={onMessage}>
                <MessageCircle className="h-4 w-4" /> {t("chats")}
              </Button>
            )}
            {onCall && isFriend && (
              <>
                <Button
                  variant="secondary"
                  size="icon"
                  className="rounded-full"
                  onClick={() => onCall("audio")}
                >
                  <Phone className="h-4 w-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="rounded-full"
                  onClick={() => onCall("video")}
                >
                  <Video className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
          {!isMe && !isFriend && (
            <p className="text-xs text-muted-foreground">{t("needFriendToMessage")}</p>
          )}

          {profile.spotify_track_url && (
            <div className="mt-2 w-full max-w-sm">
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("nowPlaying")}
              </div>
              <SpotifyCard
                url={profile.spotify_track_url}
                title={profile.spotify_track_title}
                artist={profile.spotify_track_artist}
                image={profile.spotify_track_image}
              />
            </div>
          )}

          {meProfileId && meProfileId !== profile.id && (
            <div className="mt-4 flex w-full max-w-sm flex-col gap-2 border-t border-border pt-4">
              {onDeleteConversation && (
                <Button
                  variant="ghost"
                  className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={onDeleteConversation}
                >
                  <Trash2 className="h-4 w-4" /> {t("deleteConversation")}
                </Button>
              )}
              <Button
                variant="ghost"
                className="justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={busy}
                onClick={toggleBlock}
              >
                <Ban className="h-4 w-4" /> {blocked ? t("unblockUser") : t("blockUser")}
              </Button>
            </div>
          )}

          {profile.id !== meProfileId && (
            <div className="mt-2 border-t border-border pt-3">
              {!reporting ? (
                <Button
                  variant="ghost"
                  className="justify-start text-muted-foreground hover:text-destructive"
                  onClick={() => setReporting(true)}
                >
                  <Flag className="h-4 w-4" /> {t("reportUser")}
                </Button>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["spam", "Spam", "سبام"],
                        ["harassment", "Harassment", "تنمر"],
                        ["impersonation", "Impersonation", "انتحال هوية"],
                        ["inappropriate", "Inappropriate content", "محتوى غير لائق"],
                        ["other", "Other", "أخرى"],
                      ] as const
                    ).map(([v, en, ar]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setReportReason(v)}
                        className={
                          reportReason === v
                            ? "rounded-full bg-destructive px-2.5 py-1 text-xs font-medium text-destructive-foreground"
                            : "rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground"
                        }
                      >
                        {lang === "ar" ? ar : en}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder={lang === "ar" ? "تفاصيل (اختياري)…" : "Details (optional)…"}
                  />
                  <div className="flex gap-2">
                    <Button size="sm" disabled={reportBusy} onClick={() => void submitReport()}>
                      {t("submitReport")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setReporting(false)}>
                      {t("cancel")}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
