export function formatPrice(value) {
  if (value === null || value === undefined || value === "") return "";
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  const rounded = Number(number.toFixed(3));
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(3);
}
