import { Check, Play, X } from "lucide-react";
import {
  tutorialPoster,
  useTutorialVariant,
} from "~/components/lobby/tutorial-video";

function ChecklistItem({
  done,
  label,
  onClick,
}: {
  done: boolean;
  label: string;
  onClick?: () => void;
}) {
  const marker = done ? (
    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#FFD700] text-black">
      <Check aria-hidden className="size-3" strokeWidth={3} />
    </span>
  ) : (
    <span className="size-5 shrink-0 rounded-full border border-zinc-400" />
  );

  if (done || !onClick) {
    return (
      <li className="flex min-h-8 items-center gap-2.5 text-sm text-zinc-400">
        {marker}
        {label}
        {done ? <span className="sr-only">(done)</span> : null}
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-8 items-center gap-2.5 rounded text-left text-sm text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD700]"
      >
        {marker}
        {label}
      </button>
    </li>
  );
}

/**
 * Sits at the top of the lobby after the first-run modal, until the player has
 * played a game, finishes the list, or dismisses it.
 */
export function GettingStartedCard({
  tutorialSeen,
  hasReserved,
  onWatch,
  onReserve,
  onDismiss,
}: {
  tutorialSeen: boolean;
  hasReserved: boolean;
  onWatch: () => void;
  onReserve: () => void;
  onDismiss: () => void;
}) {
  const variant = useTutorialVariant();
  return (
    <section
      aria-labelledby="getting-started-title"
      className="relative mb-6 flex flex-col gap-5 rounded-2xl border border-[#FFD700]/25 bg-[#121006] p-5 sm:flex-row sm:items-center"
    >
      <button
        type="button"
        aria-label="Play the walkthrough video"
        onClick={onWatch}
        className="group relative block w-full shrink-0 overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD700] sm:w-64"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- small static poster */}
        <img
          src={tutorialPoster(variant)}
          alt=""
          className="block aspect-video w-full object-cover"
        />
        <span className="absolute inset-0 grid place-items-center bg-black/30 transition group-hover:bg-black/40">
          <span className="grid size-12 place-items-center rounded-full bg-[#FFD700] text-black">
            <Play aria-hidden className="ml-0.5 size-5 fill-current" />
          </span>
        </span>
      </button>

      <div className="min-w-0 flex-1 pr-8">
        <h2 id="getting-started-title" className="text-lg font-semibold">
          New here? Get ready for your first game
        </h2>
        <ul className="mt-3 flex flex-col gap-1.5">
          <ChecklistItem done label="Contact info saved" />
          <ChecklistItem
            done={tutorialSeen}
            label="Watch the short walkthrough"
            onClick={onWatch}
          />
          <ChecklistItem
            done={hasReserved}
            label="Reserve your first seat"
            onClick={onReserve}
          />
        </ul>
      </div>

      <button
        type="button"
        aria-label="Dismiss getting started"
        onClick={onDismiss}
        className="absolute top-2 right-2 grid size-11 place-items-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white"
      >
        <X aria-hidden className="size-4" />
      </button>
    </section>
  );
}
