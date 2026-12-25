import "./globals.css";

export const metadata = { title: "Gym Desk" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body className="bg-[#f4f6f3] text-[#18342f] antialiased">{children}</body>
    </html>
  );
}
