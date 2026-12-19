import { Book as BookIcon } from "lucide-react";
import type { Book } from "../types";

interface BookCardProps {
  book: Book;
  onSelect: (id: number) => void;
}

export function BookCard({ book, onSelect }: BookCardProps) {
  return (
    <button
      onClick={() => onSelect(book.id)}
      className="group flex flex-col overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-left transition-colors hover:border-zinc-400 dark:hover:border-zinc-600"
    >
      <div className="flex h-44 w-full items-center justify-center overflow-hidden border-b border-zinc-100 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950">
        {book.cover_url ? (
          <img
            src={book.cover_url}
            alt={book.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <BookIcon className="h-8 w-8 text-zinc-400" />
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-block rounded border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
              {book.category ?? "Uncategorized"}
            </span>
            {book.publication_year && (
              <span className="font-mono text-xs text-zinc-500">{book.publication_year}</span>
            )}
          </div>
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-zinc-900 dark:text-zinc-100 group-hover:underline">
            {book.title}
          </h3>
          <p className="mt-1 line-clamp-1 text-xs text-zinc-600 dark:text-zinc-400">
            {book.author ?? "Unknown author"}
          </p>
        </div>

        <div className="mt-3 border-t border-zinc-100 dark:border-zinc-800 pt-2.5 flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>{book.isbn ? `ISBN ${book.isbn}` : "No ISBN"}</span>
          <span>ID #{book.id}</span>
        </div>
      </div>
    </button>
  );
}
