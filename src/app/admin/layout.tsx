import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s, admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
