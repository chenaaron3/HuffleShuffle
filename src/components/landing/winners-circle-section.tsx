'use client';

import { UserAvatar } from '~/components/lobby/contact-dialog';
import { TOURNAMENT_TIMEZONE } from '~/server/db/schema';
import { api, type RouterOutputs } from '~/utils/api';
import { runnerUpPrize, winnerPrize } from './landing-data';

type Game = RouterOutputs['tournament']['recentWinners'][number];

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: TOURNAMENT_TIMEZONE, ...options });
const dayFormat = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
const shortDayFormat = fmt({ month: 'short', day: 'numeric' });
const timeFormat = fmt({ hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const shortTimeFormat = fmt({ hour: 'numeric', minute: '2-digit' });

function playedAt(game: Game) {
  const at = game.scheduledAt ?? game.endedAt;
  return at ? new Date(at) : null;
}

/** Timeline dot, with the line running down to the next row unless it is the last. */
function Rail({ latest, last }: { latest: boolean; last: boolean }) {
  return (
    <div className="relative flex justify-center">
      {last ? null : (
        <span
          aria-hidden="true"
          className="absolute -bottom-6 top-3 w-px bg-gradient-to-b from-landing-gold/50 to-landing-gold/10"
        />
      )}
      <span
        aria-hidden="true"
        className={`relative mt-1 block size-[15px] shrink-0 rounded-full border-2 border-landing-gold bg-landing-midnight ${
          latest ? 'shadow-[0_0_0_4px_rgba(244,201,93,0.18),0_0_18px_rgba(244,201,93,0.7)]' : ''
        }`}
      />
    </div>
  );
}

/**
 * One game's result in two columns: names on the left and prizes on the right,
 * the winner as the heading and second place as the subheading beneath.
 * `big` is the featured latest game; otherwise a compact row.
 */
function Result({ game, big }: { game: Game; big: boolean }) {
  const name = game.winner ?? 'Player';
  const sub = big ? 'text-sm text-landing-muted' : 'text-xs text-landing-muted';
  return (
    <div className={`flex min-w-0 flex-1 items-start ${big ? 'gap-4' : 'gap-3'}`}>
      {big ? (
        <span className="shrink-0 rounded-full p-0.5 ring-2 ring-landing-gold/60">
          <UserAvatar className="size-14 text-lg" image={game.image} name={name} />
        </span>
      ) : (
        <UserAvatar className="size-6 text-[10px]" image={game.image} name={name} />
      )}
      <div className="min-w-0 flex-1">
        <p
          className={`truncate ${
            big ? 'font-display text-3xl tracking-[-0.03em] text-white' : 'text-[15px] font-medium text-white'
          }`}
        >
          {name}
        </p>
        {game.runnerUp ? (
          <p className={`truncate ${sub}`}>
            Runner-up <span className="text-slate-300">{game.runnerUp}</span>
          </p>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        <p
          className={`font-display tabular-nums text-landing-gold-bright ${
            big ? 'text-4xl leading-none tracking-[-0.04em]' : ''
          }`}
        >
          ${winnerPrize}
        </p>
        {game.runnerUp ? <p className={`tabular-nums ${big ? 'mt-1' : ''} ${sub}`}>${runnerUpPrize}</p> : null}
      </div>
    </div>
  );
}

/**
 * Recent games on a vertically scrollable timeline, newest first: the latest
 * winner gets a large stop at the top, earlier games are compact rows. Each
 * shows when it was played, the winner and (when known) second place, with prizes.
 * Renders nothing until there is at least one game to show.
 */
export function WinnersCircleSection() {
  const { data } = api.tournament.recentWinners.useQuery(undefined, {
    refetchOnWindowFocus: false,
    staleTime: 5 * 60_000,
  });

  const [latest, ...earlier] = data ?? [];
  if (!latest) return null;
  const latestAt = playedAt(latest);

  return (
    <section aria-labelledby="winners-title" className="relative pb-16 sm:pb-24" id="winners">
      <div className="mx-auto max-w-2xl px-6 sm:px-8">
        <div className="mb-8 text-center">
          <p className="mb-3 text-xs uppercase tracking-[0.28em] text-landing-gold">Winner&apos;s Circle</p>
          <h2 className="font-display text-3xl tracking-[-0.04em] text-[#f8e6af] sm:text-5xl" id="winners-title">
            The players who took it down.
          </h2>
        </div>

        {/* Solid panel so the page's travelling dealer chip passes behind the timeline, not through it. */}
        <div className="rounded-3xl border border-white/[0.08] bg-landing-midnight px-4 sm:px-6">
        <ol
          aria-label="Recent game results"
          className="max-h-[30rem] overflow-y-auto overscroll-contain py-5 pr-2 [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-28px),transparent)] [scrollbar-color:rgba(244,201,93,0.3)_transparent] [scrollbar-width:thin]"
          tabIndex={0}
        >
          <li className="grid grid-cols-[15px_minmax(0,1fr)] gap-x-5 pb-6">
            <Rail last={earlier.length === 0} latest />
            <div>
              <p className="mb-3 text-xs font-medium uppercase tracking-[0.16em] text-landing-muted">
                {latestAt ? (
                  <>
                    <span className="text-landing-gold-bright">{dayFormat.format(latestAt)}</span> ·{' '}
                    {timeFormat.format(latestAt)}
                  </>
                ) : null}
                <span className="ml-2 text-landing-gold-bright">Latest</span>
              </p>
              <div className="flex min-w-0">
                <Result big game={latest} />
              </div>
            </div>
          </li>
          {earlier.map((game, i) => {
            const at = playedAt(game);
            return (
              <li className="grid grid-cols-[15px_minmax(0,1fr)] gap-x-5 pb-6 last:pb-0" key={game.id}>
                <Rail last={i === earlier.length - 1} latest={false} />
                <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1">
                  <p
                    className="w-full shrink-0 whitespace-nowrap pt-1 text-xs uppercase tracking-[0.14em] text-landing-muted sm:w-[9.5rem]"
                    title={at ? timeFormat.format(at) : undefined}
                  >
                    {at ? (
                      <>
                        <span className="text-slate-300">{shortDayFormat.format(at)}</span> · {shortTimeFormat.format(at)}
                      </>
                    ) : null}
                  </p>
                  <Result big={false} game={game} />
                </div>
              </li>
            );
          })}
        </ol>
        </div>
      </div>
    </section>
  );
}
