export const nextDate = (date: string): string | undefined => {
  if (!date) return undefined;

  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return undefined;
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString().slice(0, 10);
};

export const previousDate = (date: string): string | undefined => {
  if (!date) return undefined;

  const parsed = new Date(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return undefined;
  parsed.setUTCDate(parsed.getUTCDate() - 1);
  return parsed.toISOString().slice(0, 10);
};

// Imported years stay editable without passing partial dates to a native date input.
export const profileDateProps = (value: string, bounds: { min?: string; max?: string }) =>
  /^\d{1,4}$/.test(value)
    ? { type: "number", min: bounds.min?.slice(0, 4) ?? "1000", max: bounds.max?.slice(0, 4) ?? "9999" }
    : { type: "date", ...bounds };
