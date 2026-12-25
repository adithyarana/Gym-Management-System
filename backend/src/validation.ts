export const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
export const feeValid = (value: unknown) => (typeof value === "string" || typeof value === "number") && /^(0|[1-9]\d{0,7})(\.\d{1,2})?$/.test(String(value));
export function validDay(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString().slice(0,10) === value && value >= "0001-01-01";
}

