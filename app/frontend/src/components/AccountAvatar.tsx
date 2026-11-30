import type { UserAccount } from "@/types";
import PersonAvatar from "./PersonAvatar";

export default function AccountAvatar({ account, size = 34 }: {
  account: Pick<UserAccount, "id" | "photo">;
  size?: number;
}) {
  if (!account.photo) return <PersonAvatar patientId={account.id} size={size} />;

  return <img src={account.photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" />;
}
