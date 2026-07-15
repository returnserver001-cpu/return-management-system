import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Return Management System",
  description: "Delivery and collections return management portal",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}