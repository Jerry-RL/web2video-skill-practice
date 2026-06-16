const STATUS_STYLES: Record<string, string> = {
  draft: "bg-zinc-700/50 text-zinc-300",
  running: "bg-sky-500/15 text-sky-300",
  delivered: "bg-emerald-500/15 text-emerald-300",
  failed: "bg-red-500/15 text-red-300",
  review: "bg-amber-500/15 text-amber-300",
};

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge = ({ status }: StatusBadgeProps) => (
  <span
    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
      STATUS_STYLES[status] ?? "bg-zinc-700/50 text-zinc-400"
    }`}
  >
    {status}
  </span>
);
