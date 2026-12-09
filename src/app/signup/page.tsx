import { redirect } from "next/navigation";
import { AuthForm } from "@/components/account/AuthForm";
import { getViewer, safeNext } from "@/lib/auth/session";
import { GameScene } from "@/components/game/Dialogue";
import { randomCharacter } from "@/components/game/characters";
import { getLayout } from "@/lib/site/layout";

export const metadata = { title: "Create account", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignupPage({ searchParams }: Props) {
  const next = safeNext((await searchParams).next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-8 py-6 md:grid-cols-[1fr_20rem]">
      <GameScene room="lab" c={randomCharacter()} slot={(await getLayout()).scene}>
        No email needed. Your username is never shown on posts. Keep your password somewhere
        safe: there&apos;s no reset yet.
      </GameScene>
      <div className="space-y-4">
        <h1 className="font-pixel text-2xl uppercase">Create account</h1>
        <AuthForm mode="signup" next={next} />
      </div>
    </div>
  );
}
