import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PerryAvatar } from "./Avatar";
import { StoryRing } from "./StoryRing";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { prefetchMedia } from "@/lib/media-helpers";

export interface StoryRow {
  id: string;
  profile_id: string;
  media_url: string | null;
  media_type: string;
  caption: string | null;
  bg_color: string | null;
  text_content: string | null;
  created_at: string;
  expires_at: string;
  audience?: string;
}

export interface ProfileLite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
}

interface Props {
  me: ProfileLite;
  peers: Record<string, ProfileLite>;
  closeFriendOwners?: Set<string>;
  onAdd: () => void;
  onOpen: (profileId: string, order: string[]) => void;
  t: (k: any) => string;
}

export function StoriesBar({ me, peers, closeFriendOwners, onAdd, onOpen, t }: Props) {
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [seenIds, setSeenIds] = useState<Set<string>>(new Set());
  const [extraPeers, setExtraPeers] = useState<Record<string, ProfileLite>>({});

  useEffect(() => {
    let mounted = true;
    async function load() {
      const { data } = await supabase
        .from("stories")
        .select("*")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (mounted && data) {
        // Public stories live on the profile only — they never show in the bar.
        const visible = (data as StoryRow[]).filter(
          (s) => s.profile_id === me.id || s.audience !== "public",
        );
        setStories(visible);
        // Warm the first story of every owner so opening feels instant.
        const firstPerOwner = new Map<string, StoryRow>();
        for (const s of [...visible].reverse()) firstPerOwner.set(s.profile_id, s);
        void prefetchMedia(
          Array.from(firstPerOwner.values()).map((s) => ({ url: s.media_url, type: s.media_type })),
        );
      }
      const { data: views } = await supabase
        .from("story_views")
        .select("story_id")
        .eq("viewer_id", me.id);
      if (mounted && views) setSeenIds(new Set(views.map((v: any) => v.story_id)));
      // Fetch unknown profiles
      if (mounted && data) {
        const known = new Set([me.id, ...Object.keys(peers)]);
        const missing = Array.from(new Set((data as StoryRow[]).map((s) => s.profile_id))).filter(
          (id) => !known.has(id),
        );
        if (missing.length) {
          const { data: profs } = await supabase
            .from("profiles")
            .select("id, full_name, username, avatar_url")
            .in("id", missing);
          if (mounted && profs) {
            const map: Record<string, ProfileLite> = {};
            profs.forEach((p: any) => (map[p.id] = p));
            setExtraPeers(map);
          }
        }
      }
    }
    void load();
    const ch = supabase
      .channel("stories-bar")
      .on("postgres_changes", { event: "*", schema: "public", table: "stories" }, () => void load())
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "story_views", filter: `viewer_id=eq.${me.id}` },
        () => void load(),
      )
      .subscribe();
    return () => {
      mounted = false;
      supabase.removeChannel(ch);
    };
  }, [me.id]);

  // Group by profile, ordered by latest activity, but always show "me" first
  const grouped = new Map<string, StoryRow[]>();
  for (const s of stories) {
    if (!grouped.has(s.profile_id)) grouped.set(s.profile_id, []);
    grouped.get(s.profile_id)!.push(s);
  }
  const mineList = grouped.get(me.id) ?? [];
  const otherIds = Array.from(grouped.keys())
    .filter((id) => id !== me.id)
    .sort((a, b) => {
      const aT = grouped.get(a)![0].created_at;
      const bT = grouped.get(b)![0].created_at;
      return bT.localeCompare(aT);
    });

  function isAllSeen(list: StoryRow[]) {
    return list.every((s) => seenIds.has(s.id));
  }

  const storyOrder = [...(mineList.length > 0 ? [me.id] : []), ...otherIds];

  const allPeers: Record<string, ProfileLite> = { ...extraPeers, ...peers };

  // A green ring means the story is shared with close friends only.
  const closeOwners = new Set<string>(
    stories.filter((s) => s.audience === "close").map((s) => s.profile_id),
  );
  void closeFriendOwners;

  // Roving arrow-key navigation across the story rail.
  function onRailKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-story-item]"),
    );
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const forward = rtl ? e.key === "ArrowLeft" : e.key === "ArrowRight";
    const next = items[idx + (forward ? 1 : -1)];
    if (next) {
      e.preventDefault();
      next.focus();
    }
  }

  return (
    <div
      className="scrollbar-thin overflow-x-auto border-b border-border px-3 py-3"
      role="group"
      aria-label={t("storiesLabel")}
      onKeyDown={onRailKeyDown}
    >
      <ul className="flex list-none items-end gap-3 p-0">
        {/* My story / add */}
        <li>
          <button
            data-story-item
            onClick={() => (mineList.length > 0 ? onOpen(me.id, storyOrder) : onAdd())}
            aria-label={
              mineList.length > 0 ? `${t("yourStory")} — ${mineList.length}` : t("addStory")
            }
            className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <div className="relative">
              <StoryRing
                hasStory={mineList.length > 0}
                seen={mineList.length > 0 && isAllSeen(mineList)}
                size="sm"
              >
                <PerryAvatar name={me.full_name} avatarUrl={me.avatar_url} size="sm" />
              </StoryRing>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onAdd();
                }}
                role="presentation"
                aria-hidden="true"
                className="absolute -bottom-0.5 -end-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-card bg-primary text-primary-foreground"
              >
                <Plus className="h-3 w-3" />
              </span>
            </div>
            <div className="w-full truncate text-center text-[11px] text-foreground/80">
              {t("yourStory")}
            </div>
          </button>
        </li>

        {otherIds.map((pid) => {
          const list = grouped.get(pid)!;
          const peer = allPeers[pid];
          if (!peer) return null;
          const seen = isAllSeen(list);
          return (
            <li key={pid}>
              <button
                data-story-item
                onClick={() => onOpen(pid, storyOrder)}
                aria-label={`${t("openStoryOf")} ${peer.full_name} — ${seen ? t("seenLabel") : t("newLabel")}`}
                className={cn(
                  "flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl focus:outline-none",
                  "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                )}
              >
                <StoryRing hasStory seen={seen} close={closeOwners.has(pid)} size="sm">
                  <PerryAvatar name={peer.full_name} avatarUrl={peer.avatar_url} size="sm" />
                </StoryRing>
                <div className="w-full truncate text-center text-[11px] text-foreground/80">
                  {peer.full_name.split(" ")[0]}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
