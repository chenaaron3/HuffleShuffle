import { useRouter } from "next/router";
import { useState } from "react";
import { MediaCheck } from "~/components/lobby/media-check";
import {
  MediaConsentField,
  MediaConsentSummary,
} from "~/components/media-consent-field";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { api, type RouterOutputs } from "~/utils/api";
import { generateRsaKeyPairForTable } from "~/utils/crypto";

/** Chips deducted from wallet and seated stack when a player joins from the lobby. */
const DEFAULT_JOIN_CHIPS = 1000;

const secondaryButton =
  "rounded-md px-4 py-2 text-sm text-zinc-300 hover:bg-white/10 disabled:pointer-events-none disabled:opacity-50";
const primaryButton =
  "rounded-md bg-white px-4 py-2 text-sm font-medium text-black hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50";

type Consent = RouterOutputs["user"]["getConsent"];

/**
 * The player's way into a table, in two steps: display name and recording
 * permissions, then a camera/microphone check. Joining saves the name and
 * consent, takes the seat and navigates to the table.
 *
 * Open while `tableId` is set. `onJoinFailed` lets the lobby refresh its list.
 */
export function JoinTableDialog({
  tableId,
  defaultName,
  onClose,
  onJoinFailed,
}: {
  tableId: string | null;
  defaultName: string;
  onClose: () => void;
  onJoinFailed: () => void;
}) {
  // Fetched here rather than in the steps so it is ready before the first open.
  const { data: consent, refetch: refetchConsent } =
    api.user.getConsent.useQuery(undefined, { refetchOnWindowFocus: false });
  // Covers the whole join (save -> keygen -> join -> navigation) so the dialog
  // can't be dismissed, and doesn't flicker, between async steps.
  const [pending, setPending] = useState(false);

  return (
    <Dialog
      open={!!tableId}
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        className="mx-4 max-h-[min(90vh,calc(100%-2rem))] overflow-y-auto sm:mx-auto"
        onPointerDownOutside={(e) => {
          if (pending) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (pending) e.preventDefault();
        }}
      >
        {tableId ? (
          // Mounted per open, so every open starts from a clean first step.
          <JoinSteps
            tableId={tableId}
            defaultName={defaultName}
            consent={consent}
            refetchConsent={async () => (await refetchConsent()).data}
            pending={pending}
            onPendingChange={setPending}
            onJoinFailed={onJoinFailed}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function JoinSteps({
  tableId,
  defaultName,
  consent,
  refetchConsent,
  pending,
  onPendingChange,
  onJoinFailed,
}: {
  tableId: string;
  defaultName: string;
  consent: Consent | undefined;
  refetchConsent: () => Promise<Consent | undefined>;
  pending: boolean;
  onPendingChange: (pending: boolean) => void;
  onJoinFailed: () => void;
}) {
  const router = useRouter();
  const [step, setStep] = useState<"details" | "media">("details");
  const [displayName, setDisplayName] = useState(defaultName);
  const [recordingChecked, setRecordingChecked] = useState(false);
  const [socialMediaChoice, setSocialMediaChoice] = useState<boolean | null>(
    null,
  );
  const [mediaReady, setMediaReady] = useState(false);

  const submitConsentMutation = api.user.submitConsent.useMutation();
  const updateDisplayNameMutation = api.user.updateDisplayName.useMutation();
  const joinMutation = api.table.join.useMutation();

  const needsConsent = consent?.recordingConsent !== true;
  const consentComplete = recordingChecked && socialMediaChoice !== null;

  const join = async () => {
    const name = displayName.trim();
    if (!name) return;
    onPendingChange(true);
    try {
      if (needsConsent && socialMediaChoice !== null) {
        await submitConsentMutation.mutateAsync({
          socialMediaConsent: socialMediaChoice,
        });
      }
      await updateDisplayNameMutation.mutateAsync({ displayName: name });
      const { publicKeyPem } = await generateRsaKeyPairForTable(tableId);
      const joined = await joinMutation.mutateAsync({
        tableId,
        buyIn: DEFAULT_JOIN_CHIPS,
        userPublicKey: publicKeyPem,
      });
      // Stay open (and pending) until navigation completes so the lobby
      // doesn't flash back into view.
      await router.push(`/table/${joined.tableId}`);
    } catch (err) {
      console.error(err);
      onPendingChange(false);
      onJoinFailed();
      const latestConsent = await refetchConsent();
      if (latestConsent && !latestConsent.recordingConsent) {
        setRecordingChecked(false);
        setSocialMediaChoice(null);
        setStep("details");
        return;
      }
      alert(err instanceof Error ? err.message : "Failed to join table");
    }
  };

  if (step === "details") {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Join table</DialogTitle>
          <DialogDescription>
            Your display name is saved to your profile and shown at your seat.
          </DialogDescription>
        </DialogHeader>
        <label className="mt-4 block text-sm text-zinc-300">
          Display name
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 ring-0 outline-none"
            autoComplete="username"
            autoFocus
            maxLength={255}
          />
        </label>
        {needsConsent ? (
          <MediaConsentField
            recordingConsent={recordingChecked}
            onRecordingConsentChange={setRecordingChecked}
            socialMediaConsent={socialMediaChoice}
            onSocialMediaConsentChange={setSocialMediaChoice}
          />
        ) : consent ? (
          <MediaConsentSummary
            recordingConsent={consent.recordingConsent}
            socialMediaConsent={consent.socialMediaConsent}
          />
        ) : null}
        <div className="mt-6 flex justify-end gap-2">
          <DialogClose asChild>
            <button type="button" className={secondaryButton}>
              Cancel
            </button>
          </DialogClose>
          <button
            type="button"
            className={primaryButton}
            disabled={!displayName.trim() || (needsConsent && !consentComplete)}
            onClick={() => setStep("media")}
          >
            Continue
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Check your camera and microphone</DialogTitle>
        <DialogDescription>
          Everyone at the table can see and hear each other, so both need to be
          working before you sit down.
        </DialogDescription>
      </DialogHeader>
      <MediaCheck onReadyChange={setMediaReady} />
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          className={secondaryButton}
          disabled={pending}
          onClick={() => setStep("details")}
        >
          Back
        </button>
        <button
          type="button"
          className={primaryButton}
          disabled={pending || !mediaReady}
          onClick={() => void join()}
        >
          {pending ? "Joining…" : "Join"}
        </button>
      </div>
    </>
  );
}
