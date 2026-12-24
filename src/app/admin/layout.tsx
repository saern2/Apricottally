import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Apricot Tally admin" }, robots: { index: false, follow: false } };
// Admin pages depend on who is signed in, so they are always built for the request.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <div className="admin min-h-dvh text-[17px] leading-relaxed">{children}</div>;
}
