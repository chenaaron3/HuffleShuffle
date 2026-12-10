'use client';

import { todayJourneySteps } from '../landing-data';
import { GoogleSignInPanel } from './google-sign-in-panel';
import { JourneySection } from './journey-section';
import { LivePanel } from './live-panel';
import { RegisterPanel } from './register-panel';

/** How the app works today: sign in → reserve a seat → play live. No real money. */
export function HowItWorksTodaySection({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <JourneySection
      heading={
        <>
          Sign in. Reserve.
          <br />
          <span className="text-landing-gold">Play live.</span>
        </>
      }
      reduceMotion={reduceMotion}
      renderPanel={(step) => {
        switch (step.key) {
          case 'sign-in':
            return <GoogleSignInPanel reduceMotion={reduceMotion} />;
          case 'register':
            return <RegisterPanel reduceMotion={reduceMotion} />;
          default:
            return <LivePanel playChips reduceMotion={reduceMotion} />;
        }
      }}
      steps={todayJourneySteps}
    />
  );
}
