import {
  ContactForm,
  DialogCloseButton,
  dialogContentClassName,
} from "~/components/lobby/contact-dialog";
import { TutorialVideo } from "~/components/lobby/tutorial-video";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import type { RouterOutputs } from "~/utils/api";

type ContactInfo = RouterOutputs["contact"]["get"];
export type OnboardingStep = "contact" | "tutorial";

/**
 * The two things a new player sees in the lobby, each as its own plain modal:
 * the welcome/contact form (cannot be dismissed until saved) and the "How to
 * play" walkthrough (reopened from the progress toast until their first game).
 */
export function OnboardingDialog({
  step,
  onStepChange,
  contactInfo,
  userName,
  userImage,
  onContactSaved,
  onTutorialSeen,
}: {
  /** null = closed */
  step: OnboardingStep | null;
  onStepChange: (step: OnboardingStep | null) => void;
  contactInfo: ContactInfo;
  userName: string;
  userImage?: string | null;
  onContactSaved: (contact: NonNullable<ContactInfo["contact"]>) => void;
  onTutorialSeen: () => void;
}) {
  const required = step === "contact";
  const blockDismiss = (e: Event) => {
    if (required) e.preventDefault();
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

        {step === "contact" ? (
          <>
            <DialogHeader className="mb-5 text-left">
              <DialogTitle className="text-xl font-semibold text-white">
                Welcome to HuffleShuffle
              </DialogTitle>
              <DialogDescription>
                How should we reach you about seats and game days?
              </DialogDescription>
            </DialogHeader>
            <ContactForm
              info={contactInfo}
              userName={userName}
              userImage={userImage}
              submitLabel="Save"
              onSaved={onContactSaved}
            />
          </>
        ) : null}

        {step === "tutorial" ? (
          <>
            <DialogHeader className="mb-5 pr-8 text-left">
              <DialogTitle className="text-xl font-semibold text-white">
                How to play
              </DialogTitle>
              <DialogDescription>
                A short walkthrough of the lobby, your seat and the betting
                controls. You can watch it again from “Getting started” in the
                corner of the lobby.
              </DialogDescription>
            </DialogHeader>
            <TutorialVideo onPlay={onTutorialSeen} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
