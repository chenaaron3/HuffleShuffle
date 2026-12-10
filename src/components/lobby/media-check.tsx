import { Check, Mic, TriangleAlert, Video } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type DeviceState = "checking" | "ok" | "blocked" | "missing" | "error";
type Problem = Exclude<DeviceState, "checking" | "ok">;

function stateFromError(error: unknown): DeviceState {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "blocked";
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "missing";
  }
  // NotReadableError (in use by another app) and anything unexpected.
  return "error";
}

type Platform =
  | "in-app"
  | "ios-safari"
  | "ios-other"
  | "android"
  | "mac-safari"
  | "firefox"
  | "desktop";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const ios =
    /iPhone|iPad|iPod/.test(ua) ||
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  // Browsers built into social apps usually cannot use the camera at all.
  if (/FBAN|FBAV|Instagram|Line\/|TikTok|Snapchat|Twitter/i.test(ua)) {
    return "in-app";
  }
  if (ios) return /CriOS|FxiOS|EdgiOS/.test(ua) ? "ios-other" : "ios-safari";
  if (ua.includes("Android")) return "android";
  if (ua.includes("Firefox")) return "firefox";
  if (ua.includes("Safari") && !/Chrome|Chromium|Edg/.test(ua)) {
    return "mac-safari";
  }
  return "desktop";
}

/** Plain-language steps for getting past a browser block, per device. */
function unblockSteps(platform: Platform, site: string): string[] {
  switch (platform) {
    case "in-app":
      return [
        "You opened this inside another app, which cannot use your camera.",
        "Tap the menu (usually ⋯ in a corner) and choose “Open in browser”.",
        "Join the table again from there.",
      ];
    case "ios-safari":
      return [
        "Tap the button at the left end of the address bar (on some phones it looks like “aA”).",
        "Tap “Website Settings”.",
        "Set Camera and Microphone to “Allow”, then tap Done.",
      ];
    case "ios-other":
      return [
        "Open the Settings app on your phone.",
        "Scroll down and tap the name of the browser you are using.",
        "Turn on Camera and Microphone, then come back here.",
      ];
    case "android":
      return [
        "Tap the small icon to the left of the web address at the top.",
        "Tap “Permissions”.",
        "Turn on Camera and Microphone.",
      ];
    case "mac-safari":
      return [
        "In the menu bar at the very top of the screen, click “Safari”.",
        `Click “Settings for ${site}…”.`,
        "Set Camera and Microphone to “Allow”.",
      ];
    case "firefox":
      return [
        "Click the small icon to the left of the web address at the top.",
        "Click the ✕ next to the blocked Camera and Microphone.",
        "Press the button below and choose “Allow”.",
      ];
    case "desktop":
      return [
        "Click the small icon to the left of the web address at the top of this window.",
        "Turn on Camera and Microphone.",
        "Come back here. It should start by itself.",
      ];
  }
}

function problemHelp(
  problem: Problem,
  devices: string,
  platform: Platform,
): { title: string; steps: string[] } {
  if (platform === "in-app") {
    return {
      title: "Open this page in your regular browser",
      steps: unblockSteps(platform, ""),
    };
  }
  if (problem === "blocked") {
    return {
      title: `Your browser is not letting us use your ${devices}`,
      steps: unblockSteps(platform, window.location.hostname),
    };
  }
  if (problem === "missing") {
    return {
      title: `We could not find a ${devices}`,
      steps: [
        "If it is a separate device, check that it is plugged in.",
        "If you are on a computer without one, try joining from your phone instead.",
        "Press “Try again” below.",
      ],
    };
  }
  return {
    title: `Your ${devices} would not start`,
    steps: [
      "Close other apps that may be using it, such as Zoom, FaceTime or Teams.",
      "If your camera has a cover, slide it open.",
      "Press “Try again” below.",
    ],
  };
}

const primaryButton =
  "min-h-11 w-full rounded-md bg-[#FFD700] px-4 py-2.5 text-sm font-semibold text-black hover:bg-[#ffe34d]";

/**
 * Pre-join camera and microphone check, written for people who have never set
 * these up: it explains the browser pop-up before it appears, shows a mirrored
 * preview and a live microphone level when things work, and gives numbered,
 * device-specific steps when they do not.
 * `onReadyChange(true)` once both are working. Devices are released on unmount.
 */
export function MediaCheck({
  onReadyChange,
}: {
  onReadyChange: (ready: boolean) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const levelRef = useRef<HTMLSpanElement>(null);
  const [camera, setCamera] = useState<DeviceState>("checking");
  const [mic, setMic] = useState<DeviceState>("checking");
  const [stream, setStream] = useState<MediaStream | null>(null);
  // 0 = not asked yet (intro shown); each increment asks the browser again.
  const [attempt, setAttempt] = useState(0);
  const [showIntro, setShowIntro] = useState(false);
  const [platform, setPlatform] = useState<Platform>("desktop");
  const start = useCallback(() => setAttempt((n) => n + 1), []);

  // Already allowed on an earlier visit: skip the intro and start right away.
  // Otherwise explain the pop-up first, so it is not a surprise.
  useEffect(() => {
    setPlatform(detectPlatform());
    let cancelled = false;
    const query = (name: string) =>
      navigator.permissions
        .query({ name: name as PermissionName })
        .then((status) => status.state);
    void (async () => {
      try {
        const states = await Promise.all([
          query("camera"),
          query("microphone"),
        ]);
        if (cancelled) return;
        // "denied" also starts, so the fix-it steps show straight away.
        if (states.every((s) => s === "granted") || states.includes("denied")) {
          start();
          return;
        }
      } catch {
        // Permission state not available in this browser.
      }
      if (!cancelled) setShowIntro(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [start]);

  // Ask for both at once (one browser pop-up); if that fails, ask separately
  // to find out which device is the problem.
  useEffect(() => {
    if (attempt === 0) return;
    let cancelled = false;
    const opened: MediaStream[] = [];
    const stopAll = () =>
      opened.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    const open = async (constraints: MediaStreamConstraints) => {
      const s = await navigator.mediaDevices.getUserMedia(constraints);
      opened.push(s);
      return s;
    };

    void (async () => {
      setShowIntro(false);
      setCamera("checking");
      setMic("checking");
      setStream(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamera("error");
        setMic("error");
        return;
      }
      try {
        const both = await open({ video: true, audio: true });
        if (cancelled) return;
        setStream(both);
        setCamera("ok");
        setMic("ok");
        return;
      } catch {
        // fall through to the per-device checks
      }
      const [video, audio] = await Promise.allSettled([
        open({ video: true }),
        open({ audio: true }),
      ]);
      if (cancelled) return;
      setCamera(
        video.status === "fulfilled" ? "ok" : stateFromError(video.reason),
      );
      setMic(
        audio.status === "fulfilled" ? "ok" : stateFromError(audio.reason),
      );
      setStream(
        new MediaStream([
          ...(video.status === "fulfilled" ? video.value.getTracks() : []),
          ...(audio.status === "fulfilled" ? audio.value.getTracks() : []),
        ]),
      );
    })().finally(() => {
      // Unmounted mid-prompt: release whatever was granted afterwards.
      if (cancelled) stopAll();
    });

    return () => {
      cancelled = true;
      stopAll();
    };
  }, [attempt]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream, camera]);

  // Live microphone level, written straight to the DOM to avoid re-rendering
  // sixty times a second.
  useEffect(() => {
    if (!stream || mic !== "ok" || stream.getAudioTracks().length === 0) return;
    const context = new AudioContext();
    void context.resume();
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample - 128) / 128);
      }
      if (levelRef.current) {
        levelRef.current.style.width = `${Math.min(peak * 250, 100)}%`;
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      void context.close();
    };
  }, [stream, mic]);

  const ready = camera === "ok" && mic === "ok";
  useEffect(() => {
    onReadyChange(ready);
  }, [ready, onReadyChange]);

  const checking = camera === "checking" || mic === "checking";
  const blocked = camera === "blocked" || mic === "blocked";

  // A page cannot lift a browser block itself, but it can notice the moment
  // the player allows access in the browser's own settings and re-check.
  useEffect(() => {
    if (!blocked || !navigator.permissions) return;
    let cancelled = false;
    const statuses: PermissionStatus[] = [];
    for (const name of ["camera", "microphone"]) {
      navigator.permissions
        .query({ name: name as PermissionName })
        .then((status) => {
          if (cancelled) return;
          status.addEventListener("change", start);
          statuses.push(status);
        })
        .catch(() => undefined); // not queryable in this browser
    }
    return () => {
      cancelled = true;
      statuses.forEach((s) => s.removeEventListener("change", start));
    };
  }, [blocked, start]);

  // --- Before asking ------------------------------------------------------
  if (attempt === 0) {
    if (!showIntro) return <div className="mt-4 h-40" aria-hidden />;
    return (
      <div className="mt-4 text-center">
        <div className="mx-auto flex w-fit gap-2 text-[#FFD700]">
          <span className="grid size-12 place-items-center rounded-full bg-[#FFD700]/10">
            <Video aria-hidden className="size-6" />
          </span>
          <span className="grid size-12 place-items-center rounded-full bg-[#FFD700]/10">
            <Mic aria-hidden className="size-6" />
          </span>
        </div>
        <p className="mt-4 text-base text-zinc-100">
          Your browser will show a small pop-up asking for permission.
        </p>
        <p className="mt-1 text-base font-semibold text-white">
          Press “Allow” when it appears.
        </p>
        <button
          type="button"
          className={`${primaryButton} mt-5`}
          onClick={start}
        >
          Turn on camera and microphone
        </button>
      </div>
    );
  }

  // --- Waiting for the pop-up ---------------------------------------------
  if (checking) {
    return (
      <div className="mt-4 grid aspect-video max-h-56 w-full place-items-center rounded-md bg-zinc-900 px-6 text-center">
        <div>
          <p className="text-base font-semibold text-white">
            Look for a pop-up near the top of your screen
          </p>
          <p className="mt-1 text-sm text-zinc-300">Press “Allow”.</p>
        </div>
      </div>
    );
  }

  // --- Something is not working -------------------------------------------
  if (!ready) {
    const failing = [
      camera !== "ok" ? "camera" : null,
      mic !== "ok" ? "microphone" : null,
    ]
      .filter(Boolean)
      .join(" and ");
    // One set of steps at a time: a block first, since fixing it re-checks.
    const problem: Problem = blocked
      ? "blocked"
      : camera === "missing" || mic === "missing"
        ? "missing"
        : "error";
    const help = problemHelp(problem, failing, platform);
    const working =
      camera === "ok" ? "camera" : mic === "ok" ? "microphone" : null;
    return (
      <div className="mt-4">
        <div className="flex items-start gap-2.5">
          <TriangleAlert
            aria-hidden
            className="mt-0.5 size-5 shrink-0 text-amber-300"
          />
          <p className="text-base font-semibold text-white">{help.title}</p>
        </div>
        <ol className="mt-3 flex flex-col gap-2.5">
          {help.steps.map((step, i) => (
            <li key={step} className="flex gap-3 text-sm text-zinc-200">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-semibold text-white">
                {i + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        {working ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-zinc-400">
            <Check aria-hidden className="size-4 text-emerald-400" />
            Your {working} is working.
          </p>
        ) : null}
        {platform === "in-app" ? null : (
          <button
            type="button"
            className={`${primaryButton} mt-4`}
            onClick={start}
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  // --- Both working -------------------------------------------------------
  return (
    <div className="mt-4">
      <div className="relative mx-auto aspect-video max-h-56 overflow-hidden rounded-md bg-zinc-900">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="h-full w-full -scale-x-100 object-cover"
        />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Mic aria-hidden className="size-5 shrink-0 text-zinc-300" />
        <span
          className="block h-2 flex-1 overflow-hidden rounded-full bg-white/10"
          aria-hidden
        >
          <span
            ref={levelRef}
            className="block h-full w-0 rounded-full bg-emerald-400 transition-[width] duration-75"
          />
        </span>
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm text-zinc-200">
        <Check aria-hidden className="size-4 shrink-0 text-emerald-400" />
        You are all set if you can see yourself and the green bar moves when you
        talk.
      </p>
    </div>
  );
}
