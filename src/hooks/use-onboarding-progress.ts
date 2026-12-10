import { useCallback, useEffect, useState } from "react";

interface OnboardingProgress {
  tutorialSeen: boolean;
  dismissed: boolean;
}

const EMPTY: OnboardingProgress = { tutorialSeen: false, dismissed: false };

/**
 * Onboarding progress that only matters until the player's first game, so it
 * is kept in this browser (localStorage, per user) rather than in the database.
 * `ready` is false until the stored value has been read on the client.
 */
export function useOnboardingProgress(userId: string | undefined) {
  const key = userId ? `huffle:onboarding:${userId}` : null;
  const [progress, setProgress] = useState<OnboardingProgress>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!key) return;
    try {
      const stored = window.localStorage.getItem(key);
      setProgress(
        stored ? { ...EMPTY, ...(JSON.parse(stored) as object) } : EMPTY,
      );
    } catch {
      setProgress(EMPTY);
    }
    setReady(true);
  }, [key]);

  const update = useCallback(
    (patch: Partial<OnboardingProgress>) => {
      setProgress((prev) => {
        const next = { ...prev, ...patch };
        try {
          if (key) window.localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // Private mode or storage full: keep it for this visit only.
        }
        return next;
      });
    },
    [key],
  );

  return { ...progress, ready, update };
}
