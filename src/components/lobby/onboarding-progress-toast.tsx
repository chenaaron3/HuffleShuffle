import { Check, X } from "lucide-react";

function Step({
  done,
  label,
  detail,
  onClick,
}: {
  done: boolean;
  label: string;
  /** Second line: what to do next, or what was done. */
  detail: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      {done ? (
        <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-[#FFD700] text-black">
          <Check aria-hidden className="size-2.5" strokeWidth={3.5} />
        </span>
      ) : (
        <span className="mt-0.5 size-4 shrink-0 rounded-full border border-zinc-500" />
      )}
      <span className="min-w-0">
        <span className="block text-sm font-medium text-white">
          {label}
          {done ? <span className="sr-only"> (done)</span> : null}
        </span>
        <span
          className={`block text-xs ${
            onClick
              ? "text-[#FFD700] underline-offset-4 group-hover:underline"
              : "text-zinc-400"
          }`}
        >
          {detail}
        </span>
      </span>
    </>
  );

  if (!onClick) {
    return <li className="flex items-start gap-2.5 py-1.5">{content}</li>;
  }
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="group flex w-full items-start gap-2.5 rounded py-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFD700]"
      >
        {content}
      </button>
    </li>
  );
}

/**
 * Small progress toast pinned to the corner of the lobby for players who have
 * not played yet: contact info, walkthrough, reserve a game. Every step says
 * what was done or what to do next. Dismissing hides it for this visit only.
 */
export function OnboardingProgressToast({
  tutorialSeen,
  reservation,
  onViewContact,
  onWatch,
  onDismiss,
}: {
  tutorialSeen: boolean;
  /** The game they hold a spot in (formatted time), or null if none yet. */
  reservation: { when: string; standby: boolean } | null;
  onViewContact: () => void;
  onWatch: () => void;
  onDismiss: () => void;
}) {
  const doneCount = 1 + Number(tutorialSeen) + Number(reservation !== null);
  return (
    <section
      aria-label="Getting started"
      className="animate-in fade-in slide-in-from-bottom-4 fixed inset-x-4 bottom-4 z-40 rounded-xl border border-white/10 bg-zinc-900 p-4 shadow-2xl shadow-black/60 duration-300 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-80"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-white">
          Getting started
          <span className="ml-2 font-normal text-zinc-400 tabular-nums">
            {doneCount} of 3
          </span>
        </p>
        <button
          type="button"
          aria-label="Hide getting started"
          onClick={onDismiss}
          className="-m-2 grid size-9 place-items-center rounded-md text-zinc-400 transition hover:bg-white/10 hover:text-white"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div
        className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10"
        aria-hidden
      >
        <div
          className="h-full rounded-full bg-[#FFD700] transition-[width] duration-500"
          style={{ width: `${(doneCount / 3) * 100}%` }}
        />
      </div>
      <ul className="mt-2 flex flex-col">
        <Step
          done
          label="Contact info"
          detail="View or change"
          onClick={onViewContact}
        />
        <Step
          done={tutorialSeen}
          label="Walkthrough"
          detail={tutorialSeen ? "Watch again" : "Watch how to play"}
          onClick={onWatch}
        />
        <Step
          done={reservation !== null}
          label="Reserve a game"
          detail={
            reservation
              ? `${reservation.standby ? "On standby for" : "Playing"} ${reservation.when}`
              : "Pick a game from the list"
          }
        />
      </ul>
    </section>
  );
}
