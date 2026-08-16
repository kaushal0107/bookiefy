import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import type { Book, Paginated } from "../lib/types";
import { BookCard } from "../components/BookCard";
import { Button, Input, Spinner } from "../components/ui";

export function Home() {
  const [recent, setRecent] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [term, setTerm] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    api.books
      .search(new URLSearchParams({ limit: "6", sort: "recent" }))
      .then((data) => setRecent((data as Paginated<Book>).items))
      .catch(() => setRecent([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-leaf-600">
            Peer to peer lending
          </p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight tracking-tight text-ink-900 sm:text-5xl">
            The book you want is on a shelf down the road.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-500">
            Borrow from people nearby for a few rupees a week. Pay a refundable deposit,
            return it by the due date, get the deposit back.
          </p>

          <form
            className="mt-8 flex max-w-lg gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              navigate(`/books?q=${encodeURIComponent(term)}`);
            }}
          >
            <Input
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              placeholder="Search by title, author or tag"
              aria-label="Search books"
            />
            <Button type="submit">Search</Button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-semibold text-ink-900">Recently listed</h2>
          <Link to="/books" className="text-sm font-medium text-leaf-600 hover:underline">
            Browse everything
          </Link>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
