'use client';

import { useEffect, useRef } from 'react';
import { UserAvatar } from '~/components/lobby/contact-dialog';
import { TOURNAMENT_TIMEZONE } from '~/server/db/schema';
import { api, type RouterOutputs } from '~/utils/api';

type Winner = RouterOutputs['tournament']['recentWinners'][number];

const dateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TOURNAMENT_TIMEZONE,
  month: 'short',
  day: 'numeric',
});

function WinnerCard({ winner, latest }: { winner: Winner; latest: boolean }) {
  return (
    <div
      className={`rounded-2xl border p-3.5 ${
        latest
          ? 'border-landing-gold/55 bg-[#1c160a] shadow-[0_0_40px_rgba(244,201,93,0.1)]'
          : 'border-white/10 bg-landing-surface'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 rounded-full border-2 border-landing-gold/50">
          <UserAvatar className="size-9 text-xs" image={winner.image} name={winner.winner} />
        </span>
        <p className="truncate font-display text-lg text-[#f8e6af]">{winner.winner}</p>
      </div>
      <p className="mt-2 line-clamp-2 text-[13px] leading-snug text-landing-muted">
        {winner.game ?? 'Tournament'}
      </p>
    </div>
  );
}

/**
 * Recent tournament winners on a horizontal timeline: oldest on the left, the
 * latest highlighted on the right, cards alternating above and below the line.
 * On narrow screens it scrolls sideways and starts at the latest winner.
 * Renders nothing until there is at least one winner to show.
 */
export function WinnersCircleSection() {
  const { data } = api.tournament.recentWinners.useQuery(undefined, {
    refetchOnWindowFocus: false,
    staleTime: 5 * 60_000,
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  // The query returns newest first; the timeline reads left to right.
  const winners = data ? [...data].reverse() : [];
  const count = winners.length;

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [count]);

  if (count === 0) return null;

  return (
    <section aria-labelledby="winners-title" className="relative pb-16 sm:pb-24" id="winners">
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <p className="mb-3 text-xs uppercase tracking-[0.28em] text-landing-gold">Winner&apos;s Circle</p>
        <h2
          className="mb-8 font-display text-3xl leading-tight tracking-[-0.04em] text-[#f8e6af] sm:text-5xl"
          id="winners-title"
        >
          The players who took it down.
        </h2>
      </div>

      <div className="overflow-x-auto pb-2" ref={scrollRef}>
        <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
          {/* Explicit minimum so narrow screens scroll instead of squeezing the cards. */}
          <div className="relative" style={{ minWidth: count * 176 + (count - 1) * 12 }}>
            <div aria-hidden="true" className="absolute inset-x-0 top-[169px] h-0.5 bg-landing-gold/45" />
            <ol
              className="relative grid gap-3"
              style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
            >
              {winners.map((w, i) => {
                const latest = i === count - 1;
                const above = i % 2 === 0;
                const card = <WinnerCard latest={latest} winner={w} />;
                return (
                  <li key={w.id} className="flex min-w-0 flex-col items-center">
                    <div className="flex h-[150px] w-full flex-col justify-end">{above ? card : null}</div>
                    <div className="flex h-10 items-center">
                      <span className="size-4 rounded-full border-4 border-landing-midnight bg-landing-gold shadow-[0_0_0_2px_var(--landing-gold)]" />
                    </div>
                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-landing-gold-bright">
                      {w.endedAt ? dateFormat.format(new Date(w.endedAt)) : ''}
                      {latest ? ' · latest' : ''}
                    </p>
                    <div className="w-full">{above ? null : card}</div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
