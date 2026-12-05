import Link from "next/link";
import { listBoards } from "@/lib/board/queries";
import { RelativeTime } from "@/components/board/RelativeTime";
import { Placed } from "@/components/game/Placed";
import { frameOf } from "@/components/game/layout";
import { getLayout } from "@/lib/site/layout";
import { Suit, SUITS } from "@/components/game/Suit";
import { randomCharacter } from "@/components/game/characters";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [boards, layout] = await Promise.all([listBoards(), getLayout()]);
  // Like the main menu's second page: a random character beside the cards.
  const c = randomCharacter();

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-xl border-[3px] border-black bg-[#0d1a3a] shadow-[4px_5px_0_rgba(0,0,0,0.35)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/game/title.webp"
          alt="I Wanna Be title art"
          width={1232}
          height={706}
          className="block aspect-[1232/706] max-h-[34rem] w-full object-cover object-top"
        />
        <div className="absolute inset-x-0 bottom-0 flex justify-end">
          <a
            href="#boards"
            className="slant-panel font-pixel py-3 pl-10 pr-6 text-lg uppercase text-white hover:text-accent-alt sm:text-2xl"
          >
            <span className="animate-pulse">Pick a board</span>
          </a>
        </div>
      </section>

      <section id="boards" className="scroll-mt-20 space-y-5">
        <div className="space-y-2">
          <h1 className="font-pixel text-2xl uppercase">The boards</h1>
          <p className="max-w-prose text-muted">
            The community board for I Wanna Be. Anonymous, image-first threads, no sign-up.
            Everything is archived, so last week&rsquo;s answer is still here next week.
          </p>
        </div>

        <div className="relative lg:min-h-[440px]">
          <Placed slot={layout.home} c={c} frame={frameOf("home")} className="hidden lg:block" />
          <ul className="relative max-w-3xl space-y-4 py-2">
            {boards.map((b, i) => (
              <li key={b.slug} style={{ marginLeft: `${i * 1.25}rem` }}>
                <Link
                  href={`/board/${b.slug}`}
                  className="game-card group relative block max-w-2xl rounded-xl border-[3px] border-black bg-card p-5 pr-20 text-card-ink shadow-[4px_5px_0_rgba(0,0,0,0.35)] focus-visible:outline-none"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h2 className={`font-pixel text-xl uppercase sm:text-2xl ${i % 2 ? "text-card-blue" : "text-card-ink"}`}>
                      {b.name}
                    </h2>
                    <span className="font-mono text-sm text-black/55">/{b.slug}/</span>
                  </div>
                  <p className="mt-1.5 text-sm text-black/70">{b.description}</p>
                  <p className="mt-3 flex flex-wrap gap-x-4 font-mono text-xs text-black/60">
                    <span><b className="text-black">{b.threadCount}</b> threads</span>
                    <span><b className="text-black">{b.postCount}</b> posts</span>
                    <span><b className="text-black">{b.postsToday}</b> today</span>
                    <span>
                      {b.lastBump ? (
                        <>last bump <RelativeTime iso={new Date(b.lastBump).toISOString()} /></>
                      ) : (
                        "no threads yet"
                      )}
                    </span>
                  </p>
                  <Suit
                    kind={SUITS[i % SUITS.length]}
                    className={`absolute right-5 top-1/2 h-10 w-10 -translate-y-1/2 ${i % 2 ? "text-black" : "text-card-blue"}`}
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
