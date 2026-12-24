import type { Metadata } from "next";
import AuthLayout from "@/app/admin/(auth)/layout";
import { LinkForm } from "@/app/admin/(auth)/forms";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false, follow: false } };
export const instant = false;

export default async function Page({ searchParams }: PageProps<"/auth/confirm">) {
  const { token_hash, type } = await searchParams;
  return (
    <div className="admin text-[17px] leading-relaxed">
      <AuthLayout>
        <h1 className="mb-6">{type === "invite" ? "Welcome" : "Reset your password"}</h1>
        <LinkForm token={String(token_hash ?? "")} type={String(type ?? "")} />
      </AuthLayout>
    </div>
  );
}
