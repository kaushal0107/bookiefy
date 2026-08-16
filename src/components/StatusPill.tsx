import { Badge } from "./ui";
import type { BorrowStatus } from "../lib/types";

const tone: Record<BorrowStatus, "neutral" | "good" | "warn" | "bad"> = {
  requested: "warn",
  approved: "warn",
  active: "good",
  returned: "neutral",
  declined: "bad",
  cancelled: "neutral",
};

const label: Record<BorrowStatus, string> = {
  requested: "Awaiting owner",
  approved: "Payment due",
  active: "With borrower",
  returned: "Returned",
  declined: "Declined",
  cancelled: "Cancelled",
};

export function StatusPill({ status }: { status: BorrowStatus }) {
  return <Badge $tone={tone[status]}>{label[status]}</Badge>;
}
