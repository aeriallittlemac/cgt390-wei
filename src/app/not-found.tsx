import Link from "next/link";
import { GameScene } from "@/components/game/Dialogue";
import { randomCharacter } from "@/components/game/characters";
import { getLayout } from "@/lib/site/layout";

export default async function NotFound() {
  const layout = await getLayout();
  return (
    <div className="mx-auto max-w-2xl space-y-5 py-6">
      <h1 className="font-pixel text-2xl uppercase">Not found</h1>
      <GameScene room="office" c={randomCharacter()} slot={layout.scene}>
        There&apos;s nothing here. The thread may have been deleted or archived, or the link is
        wrong.{" "}
        <Link href="/" className="text-[#b9d3f7] underline">Back to the boards</Link>
      </GameScene>
    </div>
  );
}
