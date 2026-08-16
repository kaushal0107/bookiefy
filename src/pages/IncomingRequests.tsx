import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { formatDate, rupees } from "../lib/format";
import type { BorrowRequest } from "../lib/types";
import { Button, Card, Spinner } from "../components/ui";
import { StatusPill } from "../components/StatusPill";
import { EmptyState } from "../components/EmptyState";

export function IncomingRequests() {
  const [items, setItems] = useState<BorrowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    api.borrows
      .incoming()
      .then((data) => setItems((data as { items: BorrowRequest[] }).items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  async function act(id: string, action: "approve" | "decline" | "markReturned") {
    setBusyId(id);
    try {
      await api.borrows[action](id);
      load();
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-900">Requests for your books</h1>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No requests yet"
            body="When somebody asks to borrow one of your books, it will show up here."
            action={
              <Link to="/list">
                <Button>List a book</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {items.map((request) => (
            <Card key={request.id} as="li" className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    to={`/books/${request.book_id}`}
                    className="text-lg font-semibold text-ink-900 hover:underline"
                  >
                    {request.book_title}
                  </Link>
                  <p className="mt-1 text-sm text-ink-500">
                    {rupees(request.rent_amount)} rent, due {formatDate(request.due_date)}
                  </p>
                </div>
                <StatusPill status={request.status} />
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {request.status === "requested" && (
                  <>
                    <Button onClick={() => act(request.id, "approve")} disabled={busyId === request.id}>
                      Approve
                    </Button>
                    <Button
                      $variant="danger"
                      onClick={() => act(request.id, "decline")}
                      disabled={busyId === request.id}
                    >
                      Decline
                    </Button>
                  </>
                )}
                {request.status === "approved" && (
                  <p className="text-sm text-ink-500">Waiting for the borrower to pay.</p>
                )}
                {request.status === "active" && (
                  <Button
                    onClick={() => act(request.id, "markReturned")}
                    disabled={busyId === request.id}
                  >
                    Mark returned and refund deposit
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </ul>
      )}
    </div>
  );
}
