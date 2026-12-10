import { useCallback, useEffect, useState } from "react";

/**
 * Whether this player has watched the walkthrough. It only matters until
 * their first game, so it is kept in this browser (localStorage, per user)
 * rather than in the database.
 * `ready` is false until the stored value has been read on the client.
 */
export function useOnboardingProgress(userId: string | undefined) {
  const key = userId ? `huffle:onboarding:${userId}` : null;
  const [tutorialSeen, setTutorialSeen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!key) return;
    try {
      const stored = window.localStorage.getItem(key);
      const parsed = stored
        ? (JSON.parse(stored) as { tutorialSeen?: boolean })
        : null;
      setTutorialSeen(parsed?.tutorialSeen === true);
    } catch {
      setTutorialSeen(false);
    }
    setReady(true);
  }, [key]);

  const markTutorialSeen = useCallback(() => {
    setTutorialSeen(true);
    try {
      if (key) {
        window.localStorage.setItem(
          key,
          JSON.stringify({ tutorialSeen: true }),
        );
      }
    } catch {
      // Private mode or storage full: keep it for this visit only.
    }
  }, [key]);

  return { tutorialSeen, ready, markTutorialSeen };
}
