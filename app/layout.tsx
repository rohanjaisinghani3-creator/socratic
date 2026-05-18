import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Socratic | Law School Study",
  description: "Search leading cases and practice cold calls with a professor-style study assistant."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
