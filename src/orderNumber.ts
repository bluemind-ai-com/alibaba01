export function displayOrderNumber(number: number | string | null | undefined, reference: string) {
  return number == null ? reference : `#${String(number).padStart(2, "0")}`;
}
