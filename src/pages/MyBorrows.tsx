import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, RequestError } from "../lib/api";
import { payForBorrow } from "../lib/checkout";
import { formatDate, daysUntil, rupees } from "../lib/format";
import type { BorrowRequest } from "../lib/types";
import { Button, Card, Spinner } from "../components/ui";
import { StatusPill } from "../components/StatusPill";
import { EmptyState } from "../components/EmptyState";
import { useAuth } from "../hooks/useAuth";

export function MyBorrows() {
  const { user } = useAuth();
  const [items, setItems] = useState<BorrowRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    api.borrows
      .mine()
      .then((data) => setItems((data as { items: BorrowRequest[] }).items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  async function pay(request: BorrowRequest) {
    if (!user) return;
    setBusyId(request.id);
    setNotice(null);
    try {
      const result = await payForBorrow(request.id, {
        name: user.displayName,
        email: user.email,
      });
      setNotice(result.paid ? "Payment received." : (result.reason ?? null));
      load();
    } catch (error) {
      setNotice(error instanceof RequestError ? error.message : "Could not start checkout.");
    } finally {
      setBusyId(null);
    }
  }

  async function cancel(id: string) {
    setBusyId(id);
    try {
      await api.borrows.cancel(id);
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
      <h1 className="text-3xl font-bold tracking-tight text-ink-900">My borrows</h1>

      {notice && (
        <p role="status" className="mt-4 rounded-xl bg-leaf-50 px-4 py-3 text-sm text-leaf-600">
          {notice}
        </p>
      )}

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No borrows yet"
            body="Find a book you want and send the owner a request."
            action={
              <Link to="/books">
                <Button>Browse books</Button>
              </Link>
            }
          />
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {items.map((request) => {
            const due = daysUntil(request.due_date);
            return (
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
                      {rupees(request.rent_amount)} rent + {rupees(request.deposit_amount)} deposit
                    </p>
                  </div>
                  <StatusPill status={request.status} />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-ink-400">Requested</dt>
                    <dd className="text-ink-700">{formatDate(request.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-400">Due back</dt>
                    <dd className="text-ink-700">{formatDate(request.due_date)}</dd>
                  </div>
                  {request.status === "active" && due !== null && (
                    <div>
                      <dt className="text-ink-400">Time left</dt>
                      <dd className={due < 0 ? "font-semibold text-red-600" : "text-ink-700"}>
                        {due < 0 ? `${Math.abs(due)} days overdue` : `${due} days`}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-5 flex flex-wrap gap-2">
                  {request.status === "approved" && (
                    <Button onClick={() => pay(request)} disabled={busyId === request.id}>
                      {busyId === request.id
                        ? "Opening…"
                        : `Pay ${rupees(request.rent_amount + request.deposit_amount)}`}
                    </Button>
                  )}
                  {(request.status === "requested" || request.status === "approved") && (
                    <Button
                      $variant="danger"
                      onClick={() => cancel(request.id)}
                      disabled={busyId === request.id}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </ul>
      )}
    </div>
  );
}
