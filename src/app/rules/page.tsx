import Link from "next/link";
import { listBoards } from "@/lib/board/queries";
import { BOARD_RULES, ENFORCEMENT, SITE_RULES } from "@/lib/moderation/rules";

export const metadata = { title: "Rules", description: "Site-wide and per-board rules for the I Wanna Be Board, and what moderators do when a post breaks them." };
export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const boards = await listBoards();
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl uppercase">Board rules</h1>
        <p className="text-sm text-muted">
          Short version: keep it about the game, keep it legal, and don&apos;t be cruel to people.
        </p>
      </header>

      <section className="tbox relative p-5 pt-7">
        <span className="tbox-tag absolute -top-3.5 left-3">Everywhere</span>
        <ol className="space-y-3">
          {SITE_RULES.map((r, i) => (
            <li key={r.rule} className="flex gap-3">
              <span className="font-mono text-accent">{i + 1}.</span>
              <div>
                <p className="font-pixel text-sm uppercase">{r.rule}</p>
                <p className="text-sm text-muted">{r.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg uppercase">Each board</h2>
        <ul className="space-y-2">
          {boards.map((b) => (
            <li key={b.slug} className="tbox-thin p-3 text-sm">
              <Link href={`/board/${b.slug}`} className="font-mono text-accent hover:underline">
                /{b.slug}/
              </Link>{" "}
              <span className="text-muted">{BOARD_RULES[b.slug] ?? "General discussion about the game."}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg uppercase">How it&apos;s enforced</h2>
        <ul className="tbox-thin list-disc space-y-2 p-4 pl-8 text-sm text-muted">
          {ENFORCEMENT.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
