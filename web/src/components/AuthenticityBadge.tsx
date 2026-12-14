const LABELS: Record<string, string> = {
  ORIGINAL: "Original",
  REPLICA: "Replica",
  UNKNOWN: "Unknown",
};

type AuthenticityBadgeProps = {
  value: string;
};

export function AuthenticityBadge({ value }: AuthenticityBadgeProps) {
  const key = value.toUpperCase();
  const slug = key.toLowerCase();
  const label = LABELS[key] ?? value;

  return (
    <span className={`badge badge-auth badge-auth--${slug}`}>
      {label}
    </span>
  );
}