import Link from "next/link";
import { Logo } from "@/components/logo";
import { requireStaff } from "@/lib/auth";
import { logout } from "../(auth)/actions";
import { Nav } from "./nav";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { me } = await requireStaff();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-white focus:p-3">Skip to content</a>
      <header className="bg-navy text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto [&_:focus-visible]:outline-white">
        <Link href="/admin" className="flex items-center gap-3 px-5 pt-5 pb-3 font-head text-[22px] font-bold lg:pt-7 lg:pb-6"><Logo /></Link>
        <Nav owner={me.role === "owner"} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#3a4c6b] px-5 py-3 text-base lg:mt-auto lg:block lg:py-5">
          <p className="mr-auto font-semibold">{me.name}<span className="font-normal text-[#c6d1e2]">, {me.role}</span></p>
          <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href="/admin/security">Password and sign-in</Link>
          <form action={logout} className="lg:block"><button className="min-h-11 cursor-pointer underline underline-offset-4">Sign out</button></form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl px-5 py-8 lg:px-12 lg:py-12">{children}</main>
    </div>
  );
}
