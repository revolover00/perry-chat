import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePerry, SKINS } from "@/lib/perry-context";
import { soundsEnabled, setSoundsEnabled } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PerryAvatar } from "./Avatar";
import { EmojiGlyph } from "@/lib/emoji-glyphs";
import { ChatThemePicker } from "./ChatThemePicker";
import { AccountExtras } from "./AccountExtras";
import type { UseFriends } from "@/lib/friends";
import {
  Moon,
  Sun,
  Languages,
  UserRound,
  PhoneCall,
  LogOut,
  Star,
  ShieldCheck,
  Palette,
  Wallpaper,
  Trophy,
  ShoppingBag,
  Volume2,
} from "lucide-react";
import { ShopSheet } from "./ShopSheet";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Lite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  bio?: string | null;
  allow_group_add?: string;
  preferred_language?: string;
  last_seen_visibility?: string;
  read_receipts_enabled?: boolean;
  friend_request_policy?: string;
  username_changed_at?: string | null;
  status?: string | null;
  status_emoji?: string | null;
  coins?: number;
  owned_items?: string[] | null;
  equipped_frame?: string | null;
  equipped_nameplate?: string | null;
  nitro_until?: string | null;
}

const STATUS_EMOJIS = [
  "☕",
  "🎮",
  "🎧",
  "📚",
  "🍕",
  "😴",
  "🏀",
  "🎬",
  "💼",
  "❤️",
  "🔥",
  "✅",
  "🎯",
  "✈️",
  "🛠️",
  "🌱",
];

interface Props {
  me: Lite;
  peers: Record<string, Lite>;
  friends: UseFriends;
  onEditProfile: () => void;
  onOpenCallLog: () => void;
  onOpenProfile: (pid: string) => void;
  onSignOut: () => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="px-2 pb-4">
      <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">{children}</div>
    </div>
  );
}

function Row({
  icon,
  label,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  const inner = (
    <div className="flex w-full items-center gap-3 px-3 py-3 text-start">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{label}</span>
      {children}
    </div>
  );
  return onClick ? (
    <button onClick={onClick} className="w-full transition-colors hover:bg-accent">
      {inner}
    </button>
  ) : (
    <div>{inner}</div>
  );
}

export function SettingsPanel({
  me,
  peers,
  friends,
  onEditProfile,
  onOpenCallLog,
  onOpenProfile,
  onSignOut,
}: Props) {
  const { t, lang, setLang, theme, toggleTheme, skin, setSkin, chatTheme, setChatTheme } =
    usePerry();
  const [allowAdd, setAllowAdd] = useState(me.allow_group_add ?? "friends");
  const [lastSeen, setLastSeen] = useState(me.last_seen_visibility ?? "everyone");
  const [receiptsOn, setReceiptsOn] = useState(me.read_receipts_enabled !== false);
  const [requestPolicy, setRequestPolicy] = useState(me.friend_request_policy ?? "everyone");
  const [soundsOn, setSoundsOn] = useState(soundsEnabled());
  const [translationLanguage, setTranslationLanguage] = useState<"en" | "ar">(
    me.preferred_language === "ar" ? "ar" : "en",
  );
  const [savingTranslationLanguage, setSavingTranslationLanguage] = useState(false);
  const [statusText, setStatusText] = useState(me.status ?? "");
  const [statusEmoji, setStatusEmoji] = useState(me.status_emoji ?? "");
  const [shopOpen, setShopOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{ profile_id: string; total: number }[] | null>(
    null,
  );
  const [boardNames, setBoardNames] = useState<
    Record<string, { full_name: string; username: string; avatar_url: string | null }>
  >({});

  // Leaderboard: one RPC for counts, one profiles fetch for names.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = Array.from(new Set([me.id, ...Array.from(friends.friendIds)]));
      const { data } = await supabase.rpc("leaderboard_for", { ids });
      if (cancelled) return;
      const rows = ((data ?? []) as { profile_id: string; total: number }[]).slice(0, 10);
      setLeaderboard(rows);
      if (!rows.length) return;
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, full_name, username, avatar_url")
        .in(
          "id",
          rows.map((r) => r.profile_id),
        );
      if (cancelled) return;
      const map: Record<
        string,
        { full_name: string; username: string; avatar_url: string | null }
      > = {};
      ((profs ?? []) as Array<{ id: string } & (typeof map)[string]>).forEach((p) => {
        map[p.id] = p;
      });
      setBoardNames(map);
    })();
    return () => {
      cancelled = true;
    };
  }, [me.id, friends.friendIds]);

  async function saveStatus(next?: { text: string; emoji: string }) {
    const text = (next ? next.text : statusText).trim();
    const emoji = next ? next.emoji : statusEmoji;
    const { error } = await supabase
      .from("profiles")
      .update({ status: text || null, status_emoji: emoji || null } as any)
      .eq("id", me.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (next) {
      setStatusText(next.text);
      setStatusEmoji(next.emoji);
    }
    toast.success(t("saved"));
  }

  async function updateAllowAdd(value: string) {
    setAllowAdd(value);
    const { error } = await supabase
      .from("profiles")
      .update({ allow_group_add: value } as any)
      .eq("id", me.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("saved"));
  }

  async function updatePrivacy(
    field: "last_seen_visibility" | "read_receipts_enabled" | "friend_request_policy",
    value: string | boolean,
    apply: () => void,
  ) {
    apply();
    const { error } = await supabase
      .from("profiles")
      .update({ [field]: value } as any)
      .eq("id", me.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(t("saved"));
  }

  async function updateTranslationLanguage(value: "en" | "ar") {
    if (value === translationLanguage || savingTranslationLanguage) return;
    setSavingTranslationLanguage(true);
    const { error } = await supabase
      .from("profiles")
      .update({ preferred_language: value })
      .eq("id", me.id);
    setSavingTranslationLanguage(false);
    if (error) {
      toast.error(
        lang === "ar" ? "تعذر حفظ اللغة المفضلة." : "Couldn't save the preferred language.",
      );
      return;
    }
    setTranslationLanguage(value);
    toast.success(t("saved"));
  }

  const closeList = Array.from(friends.closeFriends);

  return (
    <div className="pb-8 pt-2">
      <div className="px-2 pb-4">
        <button
          onClick={onEditProfile}
          className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 text-start transition-colors hover:bg-accent"
        >
          <PerryAvatar name={me.full_name} avatarUrl={me.avatar_url} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{me.full_name}</div>
            <div className="truncate text-xs text-muted-foreground">@{me.username}</div>
          </div>
          <span className="text-xs text-primary">{t("editProfile")}</span>
        </button>
      </div>

      <Section title={t("appearance")}>
        <Row
          icon={theme === "dark" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          label={t("theme")}
        >
          <button
            onClick={toggleTheme}
            className="rounded-full bg-muted px-3 py-1 text-xs font-semibold"
          >
            {theme === "dark" ? t("dark") : t("light")}
          </button>
        </Row>
        <Row icon={<Volume2 className="h-4 w-4" />} label={t("soundEffects")}>
          <div className="flex gap-1">
            {([true, false] as const).map((v) => (
              <button
                key={String(v)}
                onClick={() => {
                  setSoundsEnabled(v);
                  setSoundsOn(v);
                }}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  soundsOn === v
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {v ? t("on") : t("off")}
              </button>
            ))}
          </div>
        </Row>
        <Row icon={<Languages className="h-4 w-4" />} label={t("language")}>
          <div className="flex gap-1">
            {(["ar", "en"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  lang === l
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {l === "ar" ? "العربية" : "English"}
              </button>
            ))}
          </div>
        </Row>
        <Row
          icon={<Languages className="h-4 w-4" />}
          label={lang === "ar" ? "لغة الترجمة" : "Translation language"}
        >
          <div className="flex gap-1">
            {(["en", "ar"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={translationLanguage === value ? "default" : "ghost"}
                disabled={savingTranslationLanguage}
                aria-pressed={translationLanguage === value}
                onClick={() => void updateTranslationLanguage(value)}
                className="h-8 px-3 text-xs"
              >
                {value === "ar" ? "العربية" : "English"}
              </Button>
            ))}
          </div>
        </Row>
        <Row icon={<Palette className="h-4 w-4" />} label={t("colorTheme")}>
          <div className="flex flex-wrap justify-end gap-1.5">
            {SKINS.map((s) => (
              <button
                key={s.id}
                onClick={() => setSkin(s.id)}
                title={lang === "ar" ? s.ar : s.en}
                aria-label={lang === "ar" ? s.ar : s.en}
                aria-pressed={skin === s.id}
                className={cn(
                  "h-7 w-7 rounded-full border-2 transition-transform hover:scale-110",
                  skin === s.id ? "border-foreground" : "border-transparent",
                )}
                style={{
                  backgroundImage: `linear-gradient(135deg, ${s.colors[0]}, ${s.colors[1]} 55%, ${s.colors[2]})`,
                }}
              />
            ))}
          </div>
        </Row>
        <div className="border-t border-border px-3 py-3">
          <div className="mb-2 flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
              <Wallpaper className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{t("chatTheme")}</div>
              <div className="truncate text-xs text-muted-foreground">{t("defaultWallpaper")}</div>
            </div>
          </div>
          <ChatThemePicker value={chatTheme} onChange={(c) => c && setChatTheme(c)} />
        </div>
      </Section>

      <Section title={t("status")}>
        <div className="space-y-3 px-3 py-3">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("status")}>
            {STATUS_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                role="radio"
                aria-checked={statusEmoji === emoji}
                onClick={() =>
                  void saveStatus({
                    text: statusText,
                    emoji: statusEmoji === emoji ? "" : emoji,
                  })
                }
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-lg text-lg transition-colors hover:bg-accent",
                  statusEmoji === emoji && "bg-accent ring-1 ring-primary",
                )}
              >
                <EmojiGlyph emoji={emoji} className="h-5 w-5" />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={statusText}
              onChange={(e) => setStatusText(e.target.value.slice(0, 40))}
              onKeyDown={(e) => {
                if (e.key === "Enter") void saveStatus();
              }}
              placeholder={t("statusPlaceholder")}
              maxLength={40}
              className="h-9 flex-1"
              aria-label={t("statusPlaceholder")}
            />
            <Button size="sm" className="h-9 shrink-0" onClick={() => void saveStatus()}>
              {t("save")}
            </Button>
            {(statusText || statusEmoji) && (
              <Button
                size="sm"
                variant="ghost"
                className="h-9 shrink-0"
                onClick={() => void saveStatus({ text: "", emoji: "" })}
              >
                {t("clearStatus")}
              </Button>
            )}
          </div>
        </div>
      </Section>

      <Section title={t("privacy")}>
        <Row icon={<ShieldCheck className="h-4 w-4" />} label={t("whoCanAddMe")}>
          <div className="flex gap-1">
            {(["anyone", "friends"] as const).map((v) => (
              <button
                key={v}
                onClick={() => void updateAllowAdd(v)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  allowAdd === v
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {v === "anyone" ? t("anyone") : t("friendsOnly")}
              </button>
            ))}
          </div>
        </Row>
        <Row icon={<ShieldCheck className="h-4 w-4" />} label={t("lastSeenPrivacy")}>
          <div className="flex gap-1">
            {(["everyone", "contacts", "nobody"] as const).map((v) => (
              <button
                key={v}
                onClick={() => void updatePrivacy("last_seen_visibility", v, () => setLastSeen(v))}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  lastSeen === v
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {v === "everyone" ? t("anyone") : v === "contacts" ? t("friendsOnly") : t("nobody")}
              </button>
            ))}
          </div>
        </Row>
        <Row icon={<ShieldCheck className="h-4 w-4" />} label={t("readReceipts")}>
          <div className="flex gap-1">
            {([true, false] as const).map((v) => (
              <button
                key={String(v)}
                onClick={() =>
                  void updatePrivacy("read_receipts_enabled", v, () => setReceiptsOn(v))
                }
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  receiptsOn === v
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {v ? t("receiptsOn") : t("receiptsOff")}
              </button>
            ))}
          </div>
        </Row>
        <Row icon={<ShieldCheck className="h-4 w-4" />} label={t("friendRequests")}>
          <div className="flex gap-1">
            {(["everyone", "nobody"] as const).map((v) => (
              <button
                key={v}
                onClick={() =>
                  void updatePrivacy("friend_request_policy", v, () => setRequestPolicy(v))
                }
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  requestPolicy === v
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {v === "everyone" ? t("anyone") : t("nobody")}
              </button>
            ))}
          </div>
        </Row>
        <Row icon={<UserRound className="h-4 w-4" />} label={t("friends")}>
          <span className="text-xs text-muted-foreground">{friends.friendIds.size}</span>
        </Row>
      </Section>

      <Section title={t("closeFriends")}>
        {closeList.length === 0 ? (
          <div className="px-3 py-4 text-sm text-muted-foreground">{t("noFriends")}</div>
        ) : (
          <ul>
            {closeList.map((pid) => {
              const p = peers[pid];
              return (
                <li key={pid} className="flex items-center gap-3 px-3 py-2">
                  <button onClick={() => onOpenProfile(pid)}>
                    <PerryAvatar
                      name={p?.full_name || "?"}
                      avatarUrl={p?.avatar_url ?? null}
                      size="sm"
                    />
                  </button>
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {p?.full_name || pid.slice(0, 8)}
                  </span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 rounded-full"
                    onClick={() => void friends.toggleCloseFriend(pid)}
                  >
                    <Star className="h-4 w-4 fill-[oklch(0.75_0.18_145)] text-[oklch(0.75_0.18_145)]" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <AccountExtras me={me} peers={peers} />

      <Section title={t("leaderboard")}>
        <div className="px-3 pb-3">
          {leaderboard === null && (
            <p className="px-1 py-2 text-sm text-muted-foreground">{t("loading")}</p>
          )}
          {leaderboard?.length === 0 && (
            <p className="px-1 py-2 text-sm text-muted-foreground">{t("leaderboardEmpty")}</p>
          )}
          {leaderboard?.map((row, i) => {
            const p = boardNames[row.profile_id];
            const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;
            return (
              <div
                key={row.profile_id}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-2 py-2",
                  row.profile_id === me.id && "bg-accent",
                )}
              >
                <span className="w-7 shrink-0 text-center text-sm font-semibold text-muted-foreground">
                  {medal ?? i + 1}
                </span>
                <PerryAvatar
                  name={p?.full_name ?? "?"}
                  avatarUrl={p?.avatar_url ?? null}
                  size="sm"
                />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {p?.full_name ?? "@" + (p?.username ?? "?")}
                  {row.profile_id === me.id && (
                    <span className="text-muted-foreground"> ({t("you")})</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {row.total} {t("leaderboardMessages")}
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title={t("shop")}>
        <Row
          icon={<ShoppingBag className="h-4 w-4" />}
          label={t("shop")}
          onClick={() => setShopOpen(true)}
        >
          <span className="text-xs text-muted-foreground">🪙 {me.coins ?? 100}</span>
        </Row>
      </Section>

      <ShopSheet
        open={shopOpen}
        onOpenChange={setShopOpen}
        t={t}
        lang={lang}
        me={{
          id: me.id,
          full_name: me.full_name,
          avatar_url: me.avatar_url,
          coins: me.coins,
          owned_items: me.owned_items ?? undefined,
          equipped_frame: me.equipped_frame,
          equipped_nameplate: me.equipped_nameplate,
          nitro_until: me.nitro_until,
        }}
      />

      <Section title={t("account")}>
        <Row
          icon={<PhoneCall className="h-4 w-4" />}
          label={t("callHistory")}
          onClick={onOpenCallLog}
        />
        <Row icon={<LogOut className="h-4 w-4" />} label={t("signOut")} onClick={onSignOut} />
      </Section>
    </div>
  );
}
