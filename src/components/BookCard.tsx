import { Link } from "react-router-dom";
import { Badge, Card } from "./ui";
import { rupees } from "../lib/format";
import type { Book } from "../lib/types";

const conditionTone = {
  new: "good",
  good: "good",
  fair: "warn",
  worn: "neutral",
} as const;

export function BookCard({ book }: { book: Book }) {
  return (
    <Card $interactive as="article" className="overflow-hidden">
      <Link to={`/books/${book.id}`} className="block">
        <div className="flex aspect-[3/2] items-center justify-center bg-ink-100">
          {book.coverImageUrl ? (
            <img
              src={book.coverImageUrl}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="px-6 text-center font-serif text-lg text-ink-400">{book.title}</span>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-semibold leading-snug text-ink-900">{book.title}</h3>
            <Badge $tone={conditionTone[book.condition]}>{book.condition}</Badge>
          </div>
          <p className="mt-1 text-sm text-ink-500">{book.author}</p>
          <div className="mt-3 flex items-baseline justify-between">
            <p className="text-sm font-semibold text-ink-900">
              {rupees(book.pricePerWeek)}
              <span className="font-normal text-ink-400"> / week</span>
            </p>
            <p className="text-xs text-ink-400">{book.location.city}</p>
          </div>
          {book.status !== "available" && (
            <p className="mt-2 text-xs font-medium text-clay-500">Currently on loan</p>
          )}
        </div>
      </Link>
    </Card>
  );
}
