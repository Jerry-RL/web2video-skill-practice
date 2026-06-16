interface CheckItem {
  label: string;
  done?: boolean;
}

interface ReviewChecklistProps {
  items: CheckItem[];
}

export const ReviewChecklist = ({ items }: ReviewChecklistProps) => (
  <ul className="space-y-2">
    {items.map((item) => (
      <li
        key={item.label}
        className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2.5 text-sm text-[var(--text-muted)]"
      >
        <span
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
            item.done !== false
              ? "bg-emerald-500/20 text-emerald-400"
              : "bg-zinc-700 text-zinc-500"
          }`}
          aria-hidden
        >
          ✓
        </span>
        {item.label}
      </li>
    ))}
  </ul>
);
