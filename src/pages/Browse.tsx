import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import type { Book, Paginated } from "../lib/types";
import { BookCard } from "../components/BookCard";
import { Button, Input, Select, Spinner } from "../components/ui";
import { EmptyState } from "../components/EmptyState";

const conditions = ["", "new", "good", "fair", "worn"];
const sorts = [
  { value: "recent", label: "Newest first" },
  { value: "relevance", label: "Best match" },
  { value: "price_asc", label: "Cheapest first" },
  { value: "price_desc", label: "Priciest first" },
];

export function Browse() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Paginated<Book> | null>(null);
  const [loading, setLoading] = useState(true);

  const page = Number(params.get("page") ?? 1);

  useEffect(() => {
    setLoading(true);
    const query = new URLSearchParams(params);
    if (!query.get("limit")) query.set("limit", "12");
    api.books
      .search(query)
      .then((result) => setData(result as Paginated<Book>))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [params]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setParams(next);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-ink-900">Browse books</h1>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          defaultValue={params.get("q") ?? ""}
          placeholder="Search"
          aria-label="Search"
          onKeyDown={(event) => {
            if (event.key === "Enter") update("q", (event.target as HTMLInputElement).value);
          }}
        />
        <Input
          defaultValue={params.get("city") ?? ""}
          placeholder="City"
          aria-label="City"
          onKeyDown={(event) => {
            if (event.key === "Enter") update("city", (event.target as HTMLInputElement).value);
          }}
        />
        <Select
          value={params.get("condition") ?? ""}
          aria-label="Condition"
          onChange={(event) => update("condition", event.target.value)}
        >
          {conditions.map((value) => (
            <option key={value} value={value}>
              {value === "" ? "Any condition" : value}
            </option>
          ))}
        </Select>
        <Select
          value={params.get("sort") ?? "recent"}
          aria-label="Sort"
          onChange={(event) => update("sort", event.target.value)}
        >
          {sorts.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
        <Button $variant="ghost" onClick={() => setParams(new URLSearchParams())}>
          Clear filters
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-24">
          <Spinner />
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="Nothing matched that"
            body="Try a broader search, or clear the filters and see everything on offer."
          />
        </div>
      ) : (
        <>
          <p className="mt-8 text-sm text-ink-400">
            {data.total} {data.total === 1 ? "book" : "books"}
          </p>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>

          {data.pages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-4">
              <Button
                $variant="ghost"
                disabled={page <= 1}
                onClick={() => update("page", String(page - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-ink-500">
                Page {data.page} of {data.pages}
              </span>
              <Button
                $variant="ghost"
                disabled={page >= data.pages}
                onClick={() => update("page", String(page + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
