import type { Metadata, Viewport } from "next";
import { Mona_Sans } from "next/font/google";
import { profile } from "@/content/profile";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const mona = Mona_Sans({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-mona",
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: `${profile.name}, ${profile.role}`,
    template: `%s, ${profile.name}`,
  },
  description: profile.description,
  openGraph: { type: "website", siteName: profile.name, locale: "en" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#06080c",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={mona.variable}
      // The browser's own default, spelled out. Otherwise React may take it away during a change of pages, and
      // Chrome then draws nothing of a page that opens further down until the change is over.
      style={{ viewTransitionName: "root" }}
    >
      <body className="font-sans">{children}</body>
    </html>
  );
}
