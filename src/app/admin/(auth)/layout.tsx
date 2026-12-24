import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-mist p-5">
      <main className="w-full max-w-md bg-white p-7 sm:p-10">
        <p className="mb-8 flex items-center gap-3 font-head text-2xl font-bold"><Logo /></p>
        {children}
      </main>
    </div>
  );
}
