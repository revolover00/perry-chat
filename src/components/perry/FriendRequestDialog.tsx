import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PerryAvatar } from "./Avatar";
import { UserPlus, Loader2 } from "lucide-react";

interface Lite {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  bio?: string | null;
}

interface Props {
  open: boolean;
  profile: Lite | null;
  onOpenChange: (o: boolean) => void;
  onSend: (message: string) => Promise<void>;
  t: (k: any) => string;
}

export function FriendRequestDialog({ open, profile, onOpenChange, onSend, t }: Props) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open) {
      setMessage("");
      setSending(false);
    }
  }, [open, profile?.id]);

  if (!profile) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("addFriend")}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-1 text-center">
          <PerryAvatar name={profile.full_name} avatarUrl={profile.avatar_url} size="lg" />
          <div>
            <div className="text-base font-semibold">{profile.full_name}</div>
            <div className="text-xs text-muted-foreground">@{profile.username}</div>
          </div>
          {profile.bio && <p className="text-xs text-muted-foreground">{profile.bio}</p>}
          <Input
            value={message}
            maxLength={200}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t("optionalMessage")}
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button
            disabled={sending}
            onClick={async () => {
              setSending(true);
              await onSend(message);
              setSending(false);
              onOpenChange(false);
            }}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {t("sendRequest")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
