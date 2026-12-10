/** Centered statement under the hero explaining why games are free. */
export function WhyFreeBand() {
  return (
    <section
      aria-labelledby="why-free-title"
      className="relative mx-auto flex max-w-7xl flex-col items-center gap-5 px-6 py-16 text-center sm:px-8 sm:py-24 lg:px-12"
    >
      <p className="text-xs uppercase tracking-[0.28em] text-landing-gold">Why it&apos;s free</p>
      <h2
        className="font-display text-4xl leading-[1.05] tracking-[-0.04em] text-[#f8e6af] sm:text-[52px]"
        id="why-free-title"
      >
        Free to play. <span className="text-landing-gold">Prizes on us.</span>
      </h2>
      <p className="max-w-[40rem] text-[17px] leading-relaxed text-slate-300">
        We&apos;re testing and growing our live online poker platform. No deposits, no buy-ins — any
        prizes are funded by HuffleShuffle, not by player wagers.
      </p>
    </section>
  );
}
