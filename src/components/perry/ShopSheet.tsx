import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { PerryAvatar } from "./Avatar";
import { SHOP_ITEMS, frameColor, nameplateStyle, type ShopItem } from "@/lib/shop";
import { ShoppingBag, Zap } from "lucide-react";
import { toast } from "sonner";
import { uploadToBucket } from "@/lib/media-helpers";
import { cn } from "@/lib/utils";
import { useRef } from "react";

export function ShopSheet({
  open,
  onOpenChange,
  t,
  lang,
  me,
}: {
  open: boolean;
  onOpenChange: (b: boolean) => void;
  t: (k: any) => string;
  lang: "en" | "ar";
  me: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    coins?: number;
    owned_items?: string[] | null;
    equipped_frame?: string | null;
    equipped_nameplate?: string | null;
    nitro_until?: string | null;
  };
}) {
  const [coins, setCoins] = useState(me.coins ?? 100);
  const [owned, setOwned] = useState<Set<string>>(new Set(me.owned_items ?? []));
  const [equipped, setEquipped] = useState<string | null>(me.equipped_frame ?? null);
  const [equippedNp, setEquippedNp] = useState<string | null>(me.equipped_nameplate ?? null);
  const [tab, setTab] = useState<ShopItem["kind"]>("frame");
  const [nitroUntil, setNitroUntil] = useState<string | null>(me.nitro_until ?? null);
  const [busy, setBusy] = useState(false);
  const [emojiList, setEmojiList] = useState<string[]>([]);
  const emojiInputRef = useRef<HTMLInputElement>(null);

  function loadEmoji() {
    void supabase
      .from("custom_emoji")
      .select("url")
      .eq("profile_id", me.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setEmojiList(data.map((r) => r.url));
      });
  }

  async function uploadEmoji(file: File) {
    try {
      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const { url } = await uploadToBucket(me.id, file, ext, "emoji", "image");
      const { error } = await supabase.from("custom_emoji").insert({ profile_id: me.id, url });
      if (error) {
        toast.error(error.message.includes("limit") ? t("emojiLimit") : error.message);
        return;
      }
      loadEmoji();
    } catch (e: any) {
      toast.error(e?.message ?? (lang === "ar" ? "حدث خطأ" : "Something went wrong"));
    }
  }

  async function removeEmoji(url: string) {
    const { error } = await supabase
      .from("custom_emoji")
      .delete()
      .eq("profile_id", me.id)
      .eq("url", url);
    if (error) {
      toast.error(error.message);
      return;
    }
    loadEmoji();
  }

  const refreshFromDb = useCallback(() => {
    void supabase
      .from("profiles")
      .select("coins, owned_items, equipped_frame, equipped_nameplate, nitro_until")
      .eq("id", me.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setCoins(data.coins ?? 0);
        setOwned(new Set(data.owned_items ?? []));
        setEquipped(data.equipped_frame);
        setEquippedNp(data.equipped_nameplate);
        setNitroUntil(data.nitro_until);
      });
  }, [me.id]);

  useEffect(() => {
    if (open) {
      refreshFromDb();
      loadEmoji();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, refreshFromDb]);

  async function buy(id: string, price: number) {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("purchase_item", { _item: id, _price: price });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data) {
      toast.error(t("notEnoughCoins"));
      return;
    }
    setOwned((prev) => new Set(prev).add(id));
    setCoins((c) => c - price);
    toast.success("✓");
  }

  async function toggleEquip(item: ShopItem) {
    const isNp = item.kind === "nameplate";
    const current = isNp ? equippedNp : equipped;
    const next = current === item.id ? null : item.id;
    const patch = isNp ? { equipped_nameplate: next } : { equipped_frame: next };
    const { error } = await supabase.from("profiles").update(patch).eq("id", me.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (isNp) setEquippedNp(next);
    else setEquipped(next);
  }

  async function activateNitro() {
    if (busy) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("activate_nitro");
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (data) setNitroUntil(data);
    refreshFromDb();
    toast.success(t("nitroActive"));
  }

  const nitroActive = !!nitroUntil && new Date(nitroUntil).getTime() > Date.now();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={lang === "ar" ? "left" : "right"}
        className="flex w-full max-w-sm flex-col"
      >
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" /> {t("shop")}
          </SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <div className="mb-3 flex items-center justify-between rounded-xl border border-border px-3 py-2">
            <span className="text-sm font-semibold">🪙 {coins}</span>
            <div
              className="rounded-full p-[3px]"
              style={{
                boxShadow: equipped ? `0 0 0 3px ${frameColor(equipped) ?? "transparent"}` : "none",
              }}
            >
              <PerryAvatar name={me.full_name} avatarUrl={me.avatar_url} size="sm" />
            </div>
          </div>

          <div className="mb-4 rounded-xl border border-primary/40 bg-primary/5 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Zap className="h-4 w-4 text-primary" /> Nitro
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {nitroActive
                ? `${t("nitroActive")} — ${new Date(nitroUntil!).toLocaleDateString(lang === "ar" ? "ar" : "en")}`
                : lang === "ar"
                  ? "فعّل Nitro وخد 500 عملة + شارة لمدة 30 يوم (تجريبي)"
                  : "Activate Nitro for 500 coins + badge for 30 days (demo)"}
            </p>
            {!nitroActive && (
              <Button
                size="sm"
                className="mt-2"
                disabled={busy}
                onClick={() => void activateNitro()}
              >
                <Zap className="h-4 w-4" /> {t("nitroActivate")}
              </Button>
            )}
          </div>

          <div className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("customEmoji")}
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            {emojiList.map((url) => (
              <span key={url} className="relative">
                <img src={url} alt="" className="h-10 w-10 rounded-full object-cover" />
                <button
                  type="button"
                  aria-label={t("delete")}
                  onClick={() => void removeEmoji(url)}
                  className="absolute -end-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-destructive text-[10px] text-destructive-foreground"
                >
                  ✕
                </button>
              </span>
            ))}
            {emojiList.length < 12 && (
              <button
                type="button"
                onClick={() => emojiInputRef.current?.click()}
                className="grid h-10 w-10 place-items-center rounded-full border border-dashed border-border text-muted-foreground hover:bg-accent"
                aria-label={t("emojiUpload")}
              >
                +
              </button>
            )}
            <input
              ref={emojiInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadEmoji(f);
                e.target.value = "";
              }}
            />
          </div>

          <div className="mb-3 flex gap-1.5">
            {(
              [
                ["frame", lang === "ar" ? "الإطارات" : "Frames"],
                ["deco", lang === "ar" ? "الزخارف" : "Decorations"],
                ["nameplate", lang === "ar" ? "لوحات الاسم" : "Nameplates"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  tab === k
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {SHOP_ITEMS.filter((item) => item.kind === tab).map((item) => {
              const isOwned = owned.has(item.id);
              const isEquipped =
                item.kind === "nameplate" ? equippedNp === item.id : equipped === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-center gap-2 rounded-xl border border-border p-3 text-center"
                >
                  {item.kind === "deco" ? (
                    <PerryAvatar
                      name={me.full_name}
                      avatarUrl={me.avatar_url}
                      size="sm"
                      frame={item.id}
                    />
                  ) : item.kind === "nameplate" ? (
                    <span
                      className="rounded-md px-2 py-1 text-[11px] font-bold text-white shadow-sm"
                      style={{ background: nameplateStyle(item.id) ?? item.color }}
                    >
                      {me.full_name}
                    </span>
                  ) : (
                    <div
                      className="rounded-full p-[3px]"
                      style={{
                        boxShadow: `0 0 0 3px ${item.color}${
                          item.price >= 150 ? `, 0 0 16px ${item.color}aa` : ""
                        }`,
                      }}
                    >
                      <PerryAvatar name={me.full_name} avatarUrl={me.avatar_url} size="sm" />
                    </div>
                  )}
                  <span className="text-xs font-medium">{lang === "ar" ? item.ar : item.en}</span>
                  {isOwned ? (
                    <Button
                      size="sm"
                      variant={isEquipped ? "default" : "outline"}
                      className="h-7 w-full text-xs"
                      onClick={() => void toggleEquip(item)}
                    >
                      {isEquipped ? t("unequip") : t("equip")}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 w-full text-xs"
                      disabled={busy || coins < item.price}
                      onClick={() => void buy(item.id, item.price)}
                    >
                      🪙 {item.price}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
