import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, RequestError } from "../lib/api";
import type { Book } from "../lib/types";
import { rupees } from "../lib/format";
import { Badge, Button, Card, Select, Spinner } from "../components/ui";
import { useAuth } from "../hooks/useAuth";

export function BookDetail() {
  const { id = "" } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [weeks, setWeeks] = useState(2);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    api.books
      .get(id)
      .then((data) => setBook(data as Book))
      .catch(() => setBook(null))
      .finally(() => setLoading(false));
  }, [id]);

  async function requestBorrow() {
    if (!user) {
      navigate("/login", { state: { from: `/books/${id}` } });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api.borrows.create({ bookId: id, weeks });
      navigate("/dashboard/borrows");
    } catch (error) {
      setMessage(error instanceof RequestError ? error.message : "Could not send that request.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Spinner />
      </div>
    );
  }

  if (!book) {
    return <p className="mx-auto max-w-6xl px-4 py-24 text-ink-500">That book does not exist.</p>;
  }

  const isOwner = user?.uid === book.ownerUid;
  const total = book.pricePerWeek * weeks + book.depositAmount;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <div className="flex aspect-[3/2] items-center justify-center overflow-hidden rounded-2xl bg-ink-100">
            {book.coverImageUrl ? (
              <img src={book.coverImageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="px-10 text-center font-serif text-2xl text-ink-400">
                {book.title}
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Badge $tone="good">{book.condition}</Badge>
            <Badge>{book.language}</Badge>
            {book.genres.map((genre) => (
              <Badge key={genre}>{genre}</Badge>
            ))}
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink-900">{book.title}</h1>
          <p className="mt-1 text-lg text-ink-500">{book.author}</p>
          <p className="mt-5 whitespace-pre-line leading-relaxed text-ink-600">
            {book.description}
          </p>
          {book.isbn && <p className="mt-4 text-sm text-ink-400">ISBN {book.isbn}</p>}
        </div>

        <Card className="h-fit p-6">
          <p className="text-2xl font-bold text-ink-900">
            {rupees(book.pricePerWeek)}
            <span className="text-base font-normal text-ink-400"> / week</span>
          </p>
          <p className="mt-1 text-sm text-ink-500">
            Refundable deposit {rupees(book.depositAmount)}
          </p>
          <p className="mt-4 text-sm text-ink-500">
            In {book.location.city}
            {book.location.pincode ? ` ${book.location.pincode}` : ""}
          </p>

          {book.status !== "available" ? (
            <p className="mt-6 rounded-xl bg-clay-100 px-4 py-3 text-sm text-clay-500">
              This book is out on loan right now.
            </p>
          ) : isOwner ? (
            <p className="mt-6 rounded-xl bg-ink-100 px-4 py-3 text-sm text-ink-500">
              This is your listing.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="weeks" className="mb-1 block text-sm font-semibold text-ink-600">
                  How long do you need it?
                </label>
                <Select
                  id="weeks"
                  value={weeks}
                  onChange={(event) => setWeeks(Number(event.target.value))}
                >
                  {[1, 2, 3, 4, 6, 8].map((value) => (
                    <option key={value} value={value}>
                      {value} {value === 1 ? "week" : "weeks"}
                    </option>
                  ))}
                </Select>
              </div>

              <dl className="space-y-1 border-t border-ink-100 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-500">Rent</dt>
                  <dd className="text-ink-900">{rupees(book.pricePerWeek * weeks)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-500">Deposit</dt>
                  <dd className="text-ink-900">{rupees(book.depositAmount)}</dd>
                </div>
                <div className="flex justify-between border-t border-ink-100 pt-2 font-semibold">
                  <dt>Payable on approval</dt>
                  <dd>{rupees(total)}</dd>
                </div>
              </dl>

              <Button $block onClick={requestBorrow} disabled={busy}>
                {busy ? "Sending…" : "Request to borrow"}
              </Button>
              <p className="text-xs text-ink-400">
                Nothing is charged until the owner approves.
              </p>
              {message && (
                <p role="alert" className="text-sm text-red-600">
                  {message}
                </p>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
