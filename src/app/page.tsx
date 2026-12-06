import { getTrendingThread, listBoards, type TrendingThread } from "@/lib/board/queries";
import { RelativeTime } from "@/components/board/RelativeTime";
import { Suit, SUITS } from "@/components/game/Suit";
import { Placed } from "@/components/game/Placed";
import { frameOf } from "@/components/game/layout";
import { randomCharacter } from "@/components/game/characters";
import { getLayout } from "@/lib/site/layout";
import { TrackedLink } from "@/components/Tracked";

export const dynamic = "force-dynamic";

// Everything fits in one screen on desktop: the viewport minus the header (~3.7rem) and
// main's vertical padding (3rem).
export default async function HomePage() {
  const [boards, trending, layout] = await Promise.all([listBoards(), getTrendingThread(), getLayout()]);
  // Like the main menu's second page: a random character beside the cards.
  const c = randomCharacter();

  return (
    <div className="flex flex-col gap-5 lg:h-[calc(100dvh-7rem)] lg:min-h-[30rem]">
      {/* The title art as a band, with the crisp logo over it. */}
      <section
        className="relative h-[clamp(7rem,21vh,12rem)] shrink-0 overflow-hidden rounded-xl border-[3px] border-black bg-[#0d1a3a] bg-cover shadow-[4px_5px_0_rgba(0,0,0,0.35)]"
        style={{ backgroundImage: "url(/game/title.webp)", backgroundPosition: "100% 42%" }}
        aria-label="I Wanna Be"
      >
        <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#081330] from-30% via-[#081330]/75 via-55% to-transparent" />
        <div className="relative flex h-full items-center gap-5 px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/game/logo.png" alt="I Wanna Be" className="h-[82%] w-auto drop-shadow-[4px_4px_0_rgba(0,0,0,0.5)]" />
          <p className="font-pixel pixel-outline hidden text-lg uppercase leading-snug text-white md:block">
            The community
            <br />
            board
          </p>
        </div>
      </section>

      <section className="relative grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:pr-[15rem]">
        <Placed slot={layout.home} c={c} frame={frameOf("home")} className="z-40 hidden xl:block" />

        <div className="min-h-0 space-y-3">
          <div>
            <h1 className="text-lg uppercase">The boards</h1>
            <p className="text-sm text-muted">Anonymous, image-first threads. No sign-up.</p>
          </div>
          <ul className="space-y-3 py-1">
            {boards.map((b, i) => (
              <li key={b.slug} style={{ marginLeft: `${i * 1}rem` }}>
                <TrackedLink
                  href={`/board/${b.slug}`}
                  event="board_click"
                  params={{ board: b.slug, position: i + 1 }}
                  className="game-card group relative block rounded-xl border-[3px] border-black bg-card px-4 py-3 pr-16 text-card-ink shadow-[4px_5px_0_rgba(0,0,0,0.35)] focus-visible:outline-none"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <h2 className={`text-base uppercase sm:text-lg ${i % 2 ? "text-card-blue" : "text-card-ink"}`}>{b.name}</h2>
                    <span className="font-mono text-xs text-black/55">/{b.slug}/</span>
                  </div>
                  <p className="line-clamp-1 text-sm text-black/75">{b.description}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-[0.68rem] text-black/60">
                    <span><b className="text-black">{b.threadCount}</b> threads</span>
                    <span><b className="text-black">{b.postsToday}</b> today</span>
                    <span>
                      {b.lastBump ? <>bump <RelativeTime iso={new Date(b.lastBump).toISOString()} /></> : "empty"}
                    </span>
                  </p>
                  <Suit
                    kind={SUITS[i % SUITS.length]}
                    className={`absolute right-4 top-1/2 h-8 w-8 -translate-y-1/2 ${i % 2 ? "text-black" : "text-card-blue"}`}
                  />
                </TrackedLink>
              </li>
            ))}
          </ul>
        </div>

        <Trending t={trending} />
      </section>
    </div>
  );
}

/** The site's hottest thread, emphasized: a glowing textbox with a "Trending" name tag. */
function Trending({ t }: { t: TrendingThread | null }) {
  if (!t) {
    return (
      <div className="tbox relative order-first mt-4 self-start p-4 pt-5 text-sm lg:order-none">
        <span className="tbox-tag absolute -top-3.5 left-3">Trending</span>
        No threads yet. Pick a board and start the first one.
      </div>
    );
  }
  const hot = t.recent > 0;
  const title = t.subject || t.opBody.split("\n")[0] || `Thread No.${t.opNo}`;
  return (
    <TrackedLink
      href={`/board/${t.boardSlug}/thread/${t.opNo}`}
      event="featured_click"
      params={{ board: t.boardSlug, thread: t.opNo, trending: hot }}
      className="tbox trending-glow group relative order-first mt-4 flex lg:order-none min-h-0 flex-col gap-2 self-start p-4 pt-6 transition-transform hover:-translate-y-1 lg:max-h-full"
    >
      <span className="tbox-tag absolute -top-4 left-3 !text-sm">{hot ? "★ Trending" : "Latest thread"}</span>
      {t.thumbUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={t.thumbUrl} alt="" className="max-h-36 min-h-0 w-full shrink rounded border-2 border-white/60 object-cover" />
      )}
      <p className="font-mono text-[0.68rem] text-accent">/{t.boardSlug}/ · No.{t.opNo}</p>
      <h2 className="line-clamp-2 text-base uppercase leading-snug">{title}</h2>
      {t.subject && t.opBody && <p className="line-clamp-3 whitespace-pre-line text-sm text-muted">{t.opBody}</p>}
      <p className="font-mono text-[0.68rem] text-faint">
        {hot && <span className="text-accent-alt">{t.recent} new today · </span>}
        {t.replyCount} replies · {t.imageCount} images · <RelativeTime iso={t.lastBumpedAt} />
      </p>
      <span className="btn-primary mt-1 self-start">Join thread ▸</span>
    </TrackedLink>
  );
}
