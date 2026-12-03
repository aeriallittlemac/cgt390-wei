import { redirect } from "next/navigation";
import { AuthForm } from "@/components/account/AuthForm";
import { getViewer, safeNext } from "@/lib/auth/session";

export const metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto max-w-sm space-y-5 py-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
        <p className="text-sm text-muted">
          Optional. You can post without an account. Signed in, your posts still show as
          Anonymous (or your name/tripcode), but you can find them all under My posts.
        </p>
      </div>
      <AuthForm mode="signin" next={next} />
    </div>
  );
}
