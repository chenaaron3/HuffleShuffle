import { Check } from "lucide-react";
import { Fragment } from "react";
import {
  ContactForm,
  DialogCloseButton,
  dialogContentClassName,
} from "~/components/lobby/contact-dialog";
import type { LobbyTournament } from "~/components/lobby/tournament-card";
import { TutorialVideo } from "~/components/lobby/tutorial-video";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { formatTournamentTime } from "~/lib/tournament-schedule";
import { MAX_SEATS_PER_TABLE } from "~/server/db/schema";
import type { RouterOutputs } from "~/utils/api";

type ContactInfo = RouterOutputs["contact"]["get"];
export type OnboardingStep = "contact" | "tutorial" | "reserve";

const STEPS: { id: OnboardingStep; label: string }[] = [
  { id: "contact", label: "Contact" },
  { id: "tutorial", label: "How to play" },
  { id: "reserve", label: "Reserve a seat" },
];

const primaryButton =
  "min-h-11 flex-1 rounded-lg bg-gradient-to-r from-[#FFD700] via-[#F2C14E] to-[#D4AF37] px-6 py-3 font-medium text-black shadow-[0_0_30px_rgba(212,175,55,0.25)] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "min-h-11 rounded-lg border border-white/15 px-5 py-3 text-zinc-200 transition-colors hover:bg-white/5 hover:text-white";

function StepRail({ current }: { current: OnboardingStep }) {
  const currentIndex = STEPS.findIndex((s) => s.id === current);
  return (
    <ol className="mb-5 flex items-center gap-2.5 pr-8 text-[13px] font-medium">
      {STEPS.map((s, i) => (
        <Fragment key={s.id}>
          {i > 0 ? (
            <li aria-hidden className="h-px flex-1 bg-zinc-700" />
          ) : null}
          <li
            aria-current={i === currentIndex ? "step" : undefined}
            className={`flex items-center gap-1.5 whitespace-nowrap ${
              i <= currentIndex ? "text-[#FFD700]" : "text-zinc-400"
            }`}
          >
            {i < currentIndex ? (
              <Check aria-label="Done:" className="size-3.5" />
            ) : (
              <span>{i + 1}</span>
            )}
            {s.label}
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

function ReserveRow({
  tournament: t,
  userId,
  busy,
  onRegister,
}: {
  tournament: LobbyTournament;
  userId: string;
  busy: boolean;
  onRegister: () => void;
}) {
  const seatedCount = t.registrations.filter((r) => r.isSeated).length;
  const mine = t.registrations.find((r) => r.userId === userId);
  const isFull = seatedCount >= MAX_SEATS_PER_TABLE;
  const openSeats = MAX_SEATS_PER_TABLE - seatedCount;

  let action;
  if (mine?.isSeated) {
    action = (
      <p className="flex items-center gap-1.5 text-sm font-medium text-[#FFD700]">
        <Check aria-hidden className="size-4" /> Seat reserved
      </p>
    );
  } else if (mine) {
    action = (
      <p className="text-sm text-zinc-300">
        #{mine.position - MAX_SEATS_PER_TABLE} on standby
      </p>
    );
  } else if (t.status === "in_progress") {
    action = <p className="text-sm text-zinc-400">Game in progress</p>;
  } else {
    action = (
      <button
        type="button"
        disabled={busy}
        onClick={onRegister}
        className={
          isFull
            ? `${secondaryButton} px-4 py-2 text-sm`
            : "min-h-11 rounded-lg bg-[#F2C14E] px-4 py-2 text-sm font-medium text-black hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"
        }
      >
        {isFull ? "Join standby" : "Reserve seat"}
      </button>
    );
  }

  return (
    <li
      className={`flex items-center justify-between gap-4 rounded-xl border bg-zinc-900/60 p-4 ${
        mine ? "border-[#FFD700]/30" : "border-white/10"
      }`}
    >
      <div className="min-w-0">
        <p className="truncate text-xs tracking-wider text-zinc-400 uppercase">
          {t.scheduledAt ? formatTournamentTime(t.scheduledAt) : "Starting now"}
        </p>
        <p className="mt-1 truncate text-lg leading-tight font-semibold">
          {t.name}
        </p>
        <p className="mt-0.5 text-sm text-zinc-400">
          {isFull
            ? "Full · standby open"
            : `${openSeats} of ${MAX_SEATS_PER_TABLE} seats open`}
        </p>
      </div>
      <div className="shrink-0">{action}</div>
    </li>
  );
}

/**
 * First-run flow in the lobby: contact → tutorial → reserve a seat. The
 * contact step cannot be dismissed; the later steps can, and are then reachable
 * again from the getting-started card. With `guided` off (players who already
 * played) it only shows the tutorial, opened from "How to play".
 */
export function OnboardingDialog({
  step,
  onStepChange,
  guided,
  contactInfo,
  userName,
  userImage,
  onContactSaved,
  onTutorialSeen,
  tournaments,
  userId,
  busy,
  onRegister,
}: {
  /** null = closed */
  step: OnboardingStep | null;
  onStepChange: (step: OnboardingStep | null) => void;
  guided: boolean;
  contactInfo: ContactInfo;
  userName: string;
  userImage?: string | null;
  onContactSaved: (contact: NonNullable<ContactInfo["contact"]>) => void;
  onTutorialSeen: () => void;
  tournaments: LobbyTournament[];
  userId: string;
  busy: boolean;
  onRegister: (tournamentId: string) => void;
}) {
  const required = step === "contact";
  const blockDismiss = (e: Event) => {
    if (required) e.preventDefault();
  };
  const leaveTutorial = () => {
    onTutorialSeen();
    onStepChange(guided ? "reserve" : null);
  };

  return (
    <Dialog
      open={step !== null}
      onOpenChange={(next) => {
        if (!next && !required) onStepChange(null);
      }}
    >
      <DialogContent
        className={`${dialogContentClassName} sm:max-w-xl`}
        onEscapeKeyDown={blockDismiss}
        onPointerDownOutside={blockDismiss}
        onInteractOutside={blockDismiss}
      >
        {!required ? <DialogCloseButton /> : null}
        {guided && step ? <StepRail current={step} /> : null}

        {step === "contact" ? (
          <>
            <DialogHeader className="mb-5 text-left">
              <DialogTitle className="text-xl font-semibold text-white">
                Welcome to HuffleShuffle
              </DialogTitle>
              <DialogDescription>
                Three quick steps and you&apos;re at the table. First: how
                should we reach you about seats and game days?
              </DialogDescription>
            </DialogHeader>
            <ContactForm
              info={contactInfo}
              userName={userName}
              userImage={userImage}
              submitLabel="Save and continue"
              onSaved={onContactSaved}
            />
          </>
        ) : null}

        {step === "tutorial" ? (
          <>
            <DialogHeader className="mb-5 pr-8 text-left">
              <DialogTitle className="text-xl font-semibold text-white">
                See how a hand plays
              </DialogTitle>
              <DialogDescription>
                A short walkthrough of the lobby, your seat
                and the betting controls. You can rewatch it any time from the
                lobby.
              </DialogDescription>
            </DialogHeader>
            <TutorialVideo onPlay={onTutorialSeen} />
            {/* Outside the guided flow the close button is enough. */}
            {guided ? (
              <div className="mt-5 flex">
                <button
                  type="button"
                  className={primaryButton}
                  onClick={leaveTutorial}
                >
                  Continue
                </button>
              </div>
            ) : null}
          </>
        ) : null}

        {step === "reserve" ? (
          <>
            <DialogHeader className="mb-5 pr-8 text-left">
              <DialogTitle className="text-xl font-semibold text-white">
                You&apos;re set. Grab a seat.
              </DialogTitle>
              <DialogDescription>
                Games are free to enter. We&apos;ll reach out before the game
                starts.
              </DialogDescription>
            </DialogHeader>
            {tournaments.length > 0 ? (
              <ul className="flex flex-col gap-3">
                {tournaments.map((t) => (
                  <ReserveRow
                    key={t.id}
                    tournament={t}
                    userId={userId}
                    busy={busy}
                    onRegister={() => onRegister(t.id)}
                  />
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-white/10 bg-zinc-900/60 p-4 text-sm text-zinc-300">
                No games are scheduled right now. Someone will reach out to help
                you reserve a seat for the next one.
              </p>
            )}
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                className={`${secondaryButton} flex-1`}
                onClick={() => onStepChange(null)}
              >
                Go to the lobby
              </button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
