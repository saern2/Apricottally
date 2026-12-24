import Link from "next/link";

export default function NotFound() {
  return <div className="p-8"><h1 className="text-2xl font-semibold">This page could not be found.</h1><p className="mt-3">It may have been deleted, or your role may not include it. <Link className="font-semibold underline underline-offset-4" href="/admin">Go to the overview</Link></p></div>;
}
