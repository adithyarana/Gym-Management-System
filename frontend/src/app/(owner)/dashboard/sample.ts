// Relative days keep the same fictional records useful on every visit.
export const plans = ["Monthly", "Quarterly", "Half-yearly", "Yearly"];
export const fees = [1000, 2700, 5000, 9000];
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
export type Member = { name: string; plan: number; due: number; trial: boolean };
const first = "Aarav Priya Rohit Ananya Vikram Sneha Karan Meera Arjun Nisha Kabir Simran Rohan Neha Aditya Pooja Rahul Aisha Dev Isha".split(" ");
const last = "Sharma Patel Singh Rao Mehta Kumar Shah Gupta Verma Nair Kapoor Joshi Das Khan Yadav".split(" ");
const nameAt = (i: number) => first[i % first.length] + " " + last[(i + Math.floor(i / 20)) % last.length];

export const trials: Member[] = Array.from({ length: 12 }, (_, i) => ({
  name: nameAt(i + 250), plan: 0, due: i % 2, trial: true,
}));

