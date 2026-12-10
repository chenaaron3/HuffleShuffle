import { useState } from "react";
import { ContactDialog } from "~/components/lobby/contact-dialog";
import {
  OnboardingDialog,
  type OnboardingStep,
} from "~/components/lobby/onboarding-dialog";
import { OnboardingProgressToast } from "~/components/lobby/onboarding-progress-toast";
import type { LobbyTournament } from "~/components/lobby/tournament-card";
import { useOnboardingProgress } from "~/hooks/use-onboarding-progress";
import { formatTournamentTime } from "~/lib/tournament-schedule";
import { api } from "~/utils/api";

/** What the lobby can ask this component to show; null = nothing requested. */
export type OnboardingView = OnboardingStep | "edit-contact";

/**
 * Everything about getting a player set up, in one place: the welcome/contact
 * modal, the "How to play" modal, the corner progress toast and the contact
 * editor. Nothing here takes up page space: the dialogs are portals and the
 * toast is pinned to the viewport.
 *
 * The contact modal opens by itself while contact info is missing, and the
 * walkthrough follows once it is saved. After that the lobby opens things
 * through `view` ("Contact" in the menu, the toast's steps), and the toast stays
 * until the player has played a game.
 */
export function LobbyOnboarding({
  view,
  onViewChange,
  isDealer,
  userId,
  userName,
  userImage,
  tournaments,
}: {
  view: OnboardingView | null;
  onViewChange: (view: OnboardingView | null) => void;
  isDealer: boolean;
  userId: string;
  userName: string;
  userImage?: string | null;
  /** The lobby's game list, to show which game the player has reserved. */
  tournaments: LobbyTournament[];
}) {
  const utils = api.useUtils();
  const { data: contactInfo } = api.contact.get.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });
  const { data: status } = api.user.getOnboarding.useQuery(undefined, {
    enabled: !isDealer,
    refetchOnWindowFocus: false,
  });
  const progress = useOnboardingProgress(userId || undefined);
  // Hidden for this visit only; it is back on the next page load.
  const [toastHidden, setToastHidden] = useState(false);

  if (!contactInfo) return null;

  const needsContact = contactInfo.contact === null;
  const step: OnboardingStep | null = needsContact
    ? "contact"
    : view === "edit-contact"
      ? null
      : view;
  const showToast =
    !isDealer &&
    status?.hasPlayed === false &&
    !needsContact &&
    progress.ready &&
    !toastHidden;

  // First game in the list (soonest) that the player holds a spot in.
  const reservedGame = tournaments.find((t) =>
    t.registrations.some((r) => r.userId === userId),
  );
  const reservation = reservedGame
    ? {
        when: reservedGame.scheduledAt
          ? formatTournamentTime(reservedGame.scheduledAt)
          : "today",
        standby: !reservedGame.registrations.find((r) => r.userId === userId)
          ?.isSeated,
      }
    : null;

  const saveContactToCache = (
    contact: NonNullable<typeof contactInfo.contact>,
  ) =>
    utils.contact.get.setData(undefined, (prev) =>
      prev ? { ...prev, contact } : prev,
    );

  return (
    <>
      {showToast ? (
        <OnboardingProgressToast
          tutorialSeen={progress.tutorialSeen}
          reservation={reservation}
          onViewContact={() => onViewChange("edit-contact")}
          onWatch={() => onViewChange("tutorial")}
          onDismiss={() => setToastHidden(true)}
        />
      ) : null}

      <OnboardingDialog
        step={step}
        onStepChange={onViewChange}
        contactInfo={contactInfo}
        userName={userName}
        userImage={userImage}
        onContactSaved={(contact) => {
          // New players get the walkthrough next; dealers only need contact.
          onViewChange(isDealer ? null : "tutorial");
          saveContactToCache(contact);
        }}
        onTutorialSeen={() => {
          if (!progress.tutorialSeen) progress.markTutorialSeen();
        }}
      />

      <ContactDialog
        open={view === "edit-contact" && !needsContact}
        onOpenChange={(open) => onViewChange(open ? "edit-contact" : null)}
        info={contactInfo}
        userName={userName}
        userImage={userImage}
        onSaved={(contact) => {
          onViewChange(null);
          saveContactToCache(contact);
        }}
      />
    </>
  );
}
