import { ContactDialog } from "~/components/lobby/contact-dialog";
import { GettingStartedCard } from "~/components/lobby/getting-started-card";
import {
  OnboardingDialog,
  type OnboardingStep,
} from "~/components/lobby/onboarding-dialog";
import type { LobbyTournament } from "~/components/lobby/tournament-card";
import { useOnboardingProgress } from "~/hooks/use-onboarding-progress";
import { api } from "~/utils/api";

/** What the lobby can ask this component to show; null = nothing requested. */
export type OnboardingView = OnboardingStep | "edit-contact";

/**
 * Everything about getting a player set up, in one place: the first-run modal
 * (contact → tutorial → reserve), the getting-started card that follows it,
 * and the contact editor. Render it where the card should sit; the dialogs
 * are portals.
 *
 * The modal opens by itself only while contact info is missing. After that the
 * lobby opens things through `view` ("How to play", "Contact" in the menu) and
 * the card offers the rest until the player has played a game.
 */
export function LobbyOnboarding({
  view,
  onViewChange,
  isDealer,
  userId,
  userName,
  userImage,
  tournaments,
  busy,
  onRegister,
}: {
  view: OnboardingView | null;
  onViewChange: (view: OnboardingView | null) => void;
  isDealer: boolean;
  userId: string;
  userName: string;
  userImage?: string | null;
  tournaments: LobbyTournament[];
  busy: boolean;
  onRegister: (tournamentId: string) => void;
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

  if (!contactInfo) return null;

  const needsContact = contactInfo.contact === null;
  const isNewPlayer = !isDealer && status?.hasPlayed === false;
  const step: OnboardingStep | null = needsContact
    ? "contact"
    : view === "edit-contact"
      ? null
      : view;
  const showCard =
    isNewPlayer &&
    !needsContact &&
    progress.ready &&
    !progress.dismissed &&
    !(progress.tutorialSeen && status?.hasReserved);

  const saveContactToCache = (
    contact: NonNullable<typeof contactInfo.contact>,
  ) =>
    utils.contact.get.setData(undefined, (prev) =>
      prev ? { ...prev, contact } : prev,
    );

  return (
    <>
      {showCard ? (
        <GettingStartedCard
          tutorialSeen={progress.tutorialSeen}
          hasReserved={status?.hasReserved ?? false}
          onWatch={() => onViewChange("tutorial")}
          onReserve={() => onViewChange("reserve")}
          onDismiss={() => progress.update({ dismissed: true })}
        />
      ) : null}

      <OnboardingDialog
        step={step}
        onStepChange={onViewChange}
        guided={isNewPlayer}
        contactInfo={contactInfo}
        userName={userName}
        userImage={userImage}
        onContactSaved={(contact) => {
          // Dealers only need the contact step.
          onViewChange(isDealer ? null : "tutorial");
          saveContactToCache(contact);
        }}
        onTutorialSeen={() => {
          if (!progress.tutorialSeen) progress.update({ tutorialSeen: true });
        }}
        tournaments={tournaments}
        userId={userId}
        busy={busy}
        onRegister={onRegister}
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
