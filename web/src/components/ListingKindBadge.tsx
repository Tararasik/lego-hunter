const KIND_LABELS: Record<string, string> = {
  FULL_KIT: "",
  UNKNOWN: "Unclear",
  ACCESSORY: "Accessory",
  BOX_ONLY: "Box only",
  INSTRUCTIONS_ONLY: "Instructions",
  PART: "Part",
  PARTS_BY_WEIGHT: "By weight",
  LOT: "Lot",
};

export function ListingKindBadge({ value }: { value: string }) {
  const label = KIND_LABELS[value] ?? value;
  if (!label) return <span className="muted">—</span>;

  return (
    <span
      className="badge badge-kind"
      title={value}
    >
      {label}
    </span>
  );
}