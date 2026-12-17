const SIZE_CLASSES = {
  xs: {
    dot: "h-1.5 w-1.5",
    text: "text-xs",
    gap: "gap-1.5",
  },
  sm: {
    dot: "h-2 w-2",
    text: "text-sm",
    gap: "gap-1.5",
  },
  md: {
    dot: "h-2.5 w-2.5",
    text: "text-base",
    gap: "gap-2",
  },
} as const;

/**
 * Clean "pid:0" active-status alt mark for Process Zero (Concept 11).
 */
export function PidZeroMark({
  size = "sm",
  framed = false,
  className = "",
}: {
  size?: keyof typeof SIZE_CLASSES;
  framed?: boolean;
  className?: string;
}) {
  const s = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center font-mono font-semibold tracking-tight leading-none ${s.gap} ${s.text} ${
        framed ? "border border-hair bg-paper px-2 py-1" : ""
      } ${className}`}
      aria-label="pid:0"
    >
      <span aria-hidden="true" className={`shrink-0 bg-success ${s.dot}`} />
      <span>
        <span className="text-ink">pid</span>
        <span className="text-mute">:</span>
        <span className="text-accent-text">0</span>
      </span>
    </span>
  );
}
