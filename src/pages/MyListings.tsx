import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { rupees } from "../lib/format";
import type { Book } from "../lib/types";
import { Badge, Button, Card, Spinner } from "../components/ui";
import { EmptyState } from "../components/EmptyState";

export function MyListings() {
  const [items, setItems] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    api.books
      .mine()
      .then((data) => setItems((data as { items: Book[] }).items))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  async function unlist(id: string) {
    setBusyId(id);
    try {
      await api.books.unlist(id);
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
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-ink-900">My listings</h1>
        <Link to="/list">
          <Button>List a book</Button>
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Nothing listed yet"
            body="Put a book on the shelf and start earning a little rent on it."
          />
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {items.map((book) => (
            <Card key={book.id} as="li" className="flex flex-wrap items-center gap-4 p-5">
              <div className="min-w-0 flex-1">
                <Link
                  to={`/books/${book.id}`}
                  className="text-lg font-semibold text-ink-900 hover:underline"
                >
                  {book.title}
                </Link>
                <p className="mt-1 text-sm text-ink-500">
                  {book.author} · {rupees(book.pricePerWeek)} / week
                </p>
              </div>
              <Badge
                $tone={
                  book.status === "available" ? "good" : book.status === "borrowed" ? "warn" : "neutral"
                }
              >
                {book.status}
              </Badge>
              {book.status !== "unlisted" && (
                <Button
                  $variant="ghost"
                  onClick={() => unlist(book.id)}
                  disabled={busyId === book.id || book.status === "borrowed"}
                >
                  Unlist
                </Button>
              )}
            </Card>
          ))}
        </ul>
      )}
    </div>
  );
}
