type Props = {
  label: string;
  values: readonly string[];
  selected: string[];
  onChange: (next: string[]) => void;
};

export function FilterCheckboxes({
  label,
  values,
  selected,
  onChange,
}: Props) {
  function toggle(value: string) {
    const set = new Set(selected);
    if (set.has(value)) {
      set.delete(value);
    } else {
      set.add(value);
    }
    const next = [...set];
    if (next.length === 0) return;
    onChange(next);
  }

  return (
    <fieldset className="filter-fieldset">
      <legend>{label}</legend>
      <div className="filter-options">
        {values.map((value) => (
          <label key={value} className="filter-check">
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={() => toggle(value)}
            />
            {value}
          </label>
        ))}
      </div>
    </fieldset>
  );
}