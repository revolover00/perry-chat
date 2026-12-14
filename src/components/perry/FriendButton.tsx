import { Button } from "@/components/ui/button";
import { UserPlus, Clock, Check, UserCheck } from "lucide-react";
import type { UseFriends } from "@/lib/friends";

export function FriendButton({
  friends,
  pid,
  t,
  size = "sm",
}: {
  friends: UseFriends;
  pid: string;
  t: (k: any) => string;
  size?: "sm" | "default";
}) {
  const status = friends.statusWith(pid);
  const row = friends.rowWith(pid);

  if (status === "friends") {
    return (
      <Button
        variant="secondary"
        size={size}
        className="rounded-full"
        onClick={() => void friends.removeFriendByProfile(pid)}
      >
        <UserCheck className="h-4 w-4" /> {t("friendsSince")}
      </Button>
    );
  }
  if (status === "outgoing") {
    return (
      <Button
        variant="ghost"
        size={size}
        className="rounded-full"
        onClick={() => row && void friends.removeFriendship(row.id)}
      >
        <Clock className="h-4 w-4" /> {t("cancelRequest")}
      </Button>
    );
  }
  if (status === "incoming") {
    return (
      <Button
        size={size}
        className="rounded-full"
        onClick={() => row && void friends.acceptRequest(row.id)}
      >
        <Check className="h-4 w-4" /> {t("accept")}
      </Button>
    );
  }
  return (
    <Button size={size} className="rounded-full" onClick={() => void friends.sendRequest(pid)}>
      <UserPlus className="h-4 w-4" /> {t("addFriend")}
    </Button>
  );
}
