import { redirect } from "next/navigation";
import { AuthForm } from "@/components/account/AuthForm";
import { getViewer, safeNext } from "@/lib/auth/session";

export const metadata = { title: "Create account" };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignupPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto max-w-sm space-y-5 py-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Create account</h1>
        <p className="text-sm text-muted">
          No email needed. Your username is never shown on posts. Keep your password
          somewhere safe: there&apos;s no reset yet.
        </p>
      </div>
      <AuthForm mode="signup" next={next} />
    </div>
  );
}
