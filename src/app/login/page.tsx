import { redirect } from "next/navigation";
import { AuthForm } from "@/components/account/AuthForm";
import { getViewer, safeNext } from "@/lib/auth/session";
import { GameScene } from "@/components/game/Dialogue";
import { randomCharacter } from "@/components/game/characters";
import { getLayout } from "@/lib/site/layout";

export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-8 py-6 md:grid-cols-[1fr_20rem]">
      <GameScene room="classroom" c={randomCharacter()} slot={(await getLayout()).scene}>
        Signing in is optional. You can post without an account. Signed in, your posts still
        show as Anonymous (or your name/tripcode), but you can find them all under My posts.
      </GameScene>
      <div className="space-y-4">
        <h1 className="font-pixel text-2xl uppercase">Sign in</h1>
        <AuthForm mode="signin" next={next} />
      </div>
    </div>
  );
}
