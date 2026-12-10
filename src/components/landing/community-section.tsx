'use client';

import { communityQuotes, trustpilotUrl, type CommunityQuote } from './landing-data';

function QuoteCard({ quote, hidden = false }: { quote: CommunityQuote; hidden?: boolean }) {
  return (
    <li aria-hidden={hidden || undefined} className="mr-4 w-[min(340px,80vw)] shrink-0">
      <figure className="flex h-full min-h-[172px] flex-col justify-between gap-5 rounded-3xl border border-white/10 bg-landing-surface p-6">
        <blockquote className="text-base leading-relaxed text-slate-200">“{quote.quote}”</blockquote>
        <figcaption className="text-[13px] text-landing-muted">
          <span className="font-medium text-white">{quote.name}</span>
          {quote.detail ? ` · ${quote.detail}` : null}
        </figcaption>
      </figure>
    </li>
  );
}

/**
 * Player quotes as social proof: one row of cards on an endless horizontal
 * scroll that pauses on hover. With reduced motion it is a plain row the
 * visitor scrolls themselves. Renders nothing while `communityQuotes` is empty.
 */
export function CommunitySection({ reduceMotion }: { reduceMotion: boolean }) {
  if (communityQuotes.length === 0) return null;

  return (
    <section aria-labelledby="community-title" className="relative pb-16 pt-6 sm:pb-24" id="community">
      <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
        <p className="mb-3 text-xs uppercase tracking-[0.28em] text-landing-gold">Community</p>
        <h2
          className="mb-8 max-w-3xl font-display text-3xl leading-tight tracking-[-0.04em] text-[#f8e6af] sm:text-5xl"
          id="community-title"
        >
          What players say after their first game.
        </h2>
      </div>

      <div
        className={
          reduceMotion
            ? 'overflow-x-auto px-6 pb-2 sm:px-8 lg:px-12'
            : 'landing-ticker-shell overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]'
        }
      >
        <ul className={`flex w-max ${reduceMotion ? '' : 'landing-marquee'}`}>
          {communityQuotes.map((quote) => (
            <QuoteCard key={quote.quote} quote={quote} />
          ))}
          {/* Second copy makes the loop seamless; hidden from screen readers. */}
          {reduceMotion
            ? null
            : communityQuotes.map((quote) => <QuoteCard hidden key={`${quote.quote}-loop`} quote={quote} />)}
        </ul>
      </div>

      <div className="mx-auto mt-6 max-w-7xl px-6 sm:px-8 lg:px-12">
        <a
          className="inline-flex min-h-11 items-center text-sm text-landing-gold-bright underline-offset-4 hover:underline"
          href={trustpilotUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          Read all reviews on Trustpilot
        </a>
      </div>
    </section>
  );
}
