import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { PerryAvatar } from "./Avatar";
import { SHOP_ITEMS, frameColor } from "@/lib/shop";
import { ShoppingBag, Zap } from "lucide-react";
import { toast } from "sonner";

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
    nitro_until?: string | null;
  };
}) {
  const [coins, setCoins] = useState(me.coins ?? 100);
  const [owned, setOwned] = useState<Set<string>>(new Set(me.owned_items ?? []));
  const [equipped, setEquipped] = useState<string | null>(me.equipped_frame ?? null);
  const [nitroUntil, setNitroUntil] = useState<string | null>(me.nitro_until ?? null);
  const [busy, setBusy] = useState(false);

  const refreshFromDb = useCallback(() => {
    void supabase
      .from("profiles")
      .select("coins, owned_items, equipped_frame, nitro_until")
      .eq("id", me.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setCoins(data.coins ?? 0);
        setOwned(new Set(data.owned_items ?? []));
        setEquipped(data.equipped_frame);
        setNitroUntil(data.nitro_until);
      });
  }, [me.id]);

  useEffect(() => {
    if (open) refreshFromDb();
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

  async function toggleEquip(id: string) {
    const next = equipped === id ? null : id;
    const { error } = await supabase
      .from("profiles")
      .update({ equipped_frame: next })
      .eq("id", me.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    setEquipped(next);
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

          <div className="grid grid-cols-2 gap-2">
            {SHOP_ITEMS.map((item) => {
              const isOwned = owned.has(item.id);
              const isEquipped = equipped === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col items-center gap-2 rounded-xl border border-border p-3 text-center"
                >
                  <div
                    className="rounded-full p-[3px]"
                    style={{ boxShadow: `0 0 0 3px ${item.color}` }}
                  >
                    <PerryAvatar name={me.full_name} avatarUrl={me.avatar_url} size="sm" />
                  </div>
                  <span className="text-xs font-medium">{lang === "ar" ? item.ar : item.en}</span>
                  {isOwned ? (
                    <Button
                      size="sm"
                      variant={isEquipped ? "default" : "outline"}
                      className="h-7 w-full text-xs"
                      onClick={() => void toggleEquip(item.id)}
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
