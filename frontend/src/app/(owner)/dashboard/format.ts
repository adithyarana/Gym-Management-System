export const colours = ["#109775", "#9277ee", "#ffb451", "#5ca6ef"];
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export function dateLabel(today: string, offset: number, full = false) {
  const date = new Date(today + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toLocaleDateString("en-IN", {
    day: "numeric", month: full ? "long" : "short", timeZone: "UTC",
    ...(full && { weekday: "long", year: "numeric" }),
  });
}
