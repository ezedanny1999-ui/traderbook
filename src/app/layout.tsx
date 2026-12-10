import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TraderBook — talk your sales, know your profit",
  description:
    "A voice-first bookkeeping agent for small traders. Record sales and expenses by talking, and see every day whether you made money.",
};

export const viewport: Viewport = {
  themeColor: "#0f5132",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
