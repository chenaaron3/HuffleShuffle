import {
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

type TutorialVariant = "desktop" | "mobile";

interface Tutorial {
  src: string;
  poster: string;
  /** Tailwind aspect-ratio class matching the video's dimensions. */
  aspect: string;
  /** Length in seconds; used until the video reports its own. */
  duration: number;
  /** Chapters in order; the first starts at 0. */
  chapters: { label: string; at: number }[];
}

const TUTORIALS: Record<TutorialVariant, Tutorial> = {
  desktop: {
    src: "/tutorial/tutorial-pc.mp4",
    poster: "/tutorial/tutorial-pc-poster.jpg",
    aspect: "aspect-[1280/530]",
    duration: 195,
    chapters: [
      { label: "Finding a game", at: 0 },
      { label: "Joining a table", at: 24 },
      { label: "Your seat and cards", at: 54 },
      { label: "Betting on your turn", at: 110 },
      { label: "Flop to showdown", at: 140 },
    ],
  },
  mobile: {
    src: "/tutorial/tutorial-mobile.mp4",
    poster: "/tutorial/tutorial-mobile-poster.jpg",
    aspect: "aspect-[1280/592]",
    duration: 118,
    chapters: [
      { label: "Finding a game", at: 0 },
      { label: "Joining a table", at: 16 },
      { label: "Rotating your phone", at: 29 },
      { label: "Betting on your turn", at: 65 },
      { label: "Flop to showdown", at: 85 },
    ],
  },
};

/**
 * Which walkthrough fits this device: the table uses its phone layout below
 * 1024px wide, so that is the cut-off here too. Desktop until measured.
 */
export function useTutorialVariant(): TutorialVariant {
  const [variant, setVariant] = useState<TutorialVariant>("desktop");
  useEffect(() => {
    setVariant(window.innerWidth < 1024 ? "mobile" : "desktop");
  }, []);
  return variant;
}

export function tutorialPoster(variant: TutorialVariant) {
  return TUTORIALS[variant].poster;
}

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

const controlButton =
  "grid size-9 shrink-0 place-items-center rounded-md text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#FFD700]";

/**
 * Walkthrough video (phone or computer recording, to match the device) with
 * its own controls drawn over the picture, YouTube-style: a scrubber split
 * into chapters, the current chapter named beside the time. The controls fade
 * out while playing and return on hover, focus or pause.
 * `onPlay` fires when playback starts.
 */
export function TutorialVideo({ onPlay }: { onPlay: () => void }) {
  const shellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const variant = useTutorialVariant();
  const tutorial = TUTORIALS[variant];
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(tutorial.duration);
  /** Time under the pointer while hovering or dragging the scrubber. */
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    setStarted(false);
    setPlaying(false);
    setTime(0);
    setDuration(tutorial.duration);
  }, [tutorial]);

  useEffect(() => {
    const onChange = () =>
      setFullscreen(document.fullscreenElement === shellRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const seek = (seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    const clamped = Math.min(Math.max(seconds, 0), duration);
    video.currentTime = clamped;
    setTime(clamped);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      setStarted(true);
      void video.play();
    } else {
      video.pause();
    }
  };

  const toggleFullscreen = () => {
    const shell = shellRef.current;
    const video = videoRef.current;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (shell?.requestFullscreen) {
      void shell.requestFullscreen();
    } else {
      // iPhone Safari can only fullscreen the video itself (native controls).
      (
        video as
          | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
          | null
      )?.webkitEnterFullscreen?.();
    }
  };

  const timeAt = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    const fraction = (clientX - rect.left) / rect.width;
    return Math.min(Math.max(fraction, 0), 1) * duration;
  };

  const segments = tutorial.chapters.map((chapter, i) => {
    const end = tutorial.chapters[i + 1]?.at ?? duration;
    const length = Math.max(end - chapter.at, 1);
    const filled = Math.min(Math.max((time - chapter.at) / length, 0), 1);
    return { ...chapter, length, filled };
  });
  const chapterAt = (seconds: number) =>
    segments[Math.max(0, segments.filter((s) => seconds >= s.at).length - 1)] ??
    segments[0]!;
  const shownTime = hoverTime ?? time;
  const shownChapter = chapterAt(shownTime);

  return (
    <div
      ref={shellRef}
      className="group/player relative overflow-hidden rounded-xl border border-white/10 bg-black"
    >
      <video
        key={variant}
        ref={videoRef}
        className={
          fullscreen
            ? "block h-full w-full object-contain"
            : `block w-full ${tutorial.aspect}`
        }
        playsInline
        poster={tutorial.poster}
        preload="none"
        src={tutorial.src}
        muted={muted}
        onClick={togglePlay}
        onPlay={() => {
          setPlaying(true);
          onPlay();
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          if (!dragging.current) setTime(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
      />

      {!started ? (
        <button
          type="button"
          aria-label="Play the walkthrough video"
          className="absolute inset-0 grid place-items-center bg-black/30 transition hover:bg-black/40 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#FFD700]"
          onClick={togglePlay}
        >
          <span className="grid size-16 place-items-center rounded-full bg-[#FFD700] text-black shadow-[0_0_40px_rgba(212,175,55,0.35)]">
            <Play aria-hidden className="ml-1 size-7 fill-current" />
          </span>
        </button>
      ) : null}

      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pt-8 pb-1 transition-opacity duration-200 group-focus-within/player:opacity-100 group-hover/player:opacity-100 ${
          playing ? "opacity-0" : "opacity-100"
        }`}
      >
        {/* Scrubber: one segment per chapter; drag or click anywhere to seek. */}
        <div
          ref={barRef}
          role="slider"
          tabIndex={0}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${formatTime(time)}, ${chapterAt(time).label}`}
          className="flex h-5 cursor-pointer touch-none items-center gap-[3px] focus-visible:outline-2 focus-visible:outline-[#FFD700]"
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            const t = timeAt(e.clientX);
            setHoverTime(t);
            setTime(t);
          }}
          onPointerMove={(e) => {
            const t = timeAt(e.clientX);
            setHoverTime(t);
            if (dragging.current) setTime(t);
          }}
          onPointerUp={(e) => {
            if (!dragging.current) return;
            dragging.current = false;
            seek(timeAt(e.clientX));
            if (e.pointerType !== "mouse") setHoverTime(null);
          }}
          onPointerCancel={() => {
            dragging.current = false;
            setHoverTime(null);
          }}
          onPointerLeave={() => {
            if (!dragging.current) setHoverTime(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") seek(time + 5);
            else if (e.key === "ArrowLeft") seek(time - 5);
            else return;
            e.preventDefault();
          }}
        >
          {segments.map((segment) => (
            <span
              key={segment.label}
              style={{ flexGrow: segment.length }}
              className={`block min-w-0 basis-0 overflow-hidden rounded-full bg-white/30 transition-[height] ${
                hoverTime !== null && shownChapter.label === segment.label
                  ? "h-1.5"
                  : "h-1"
              }`}
            >
              <span
                className="block h-full bg-[#FFD700]"
                style={{ width: `${segment.filled * 100}%` }}
              />
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1 text-sm text-white">
          <button
            type="button"
            className={controlButton}
            aria-label={playing ? "Pause" : "Play"}
            onClick={togglePlay}
          >
            {playing ? (
              <Pause aria-hidden className="size-4 fill-current" />
            ) : (
              <Play aria-hidden className="size-4 fill-current" />
            )}
          </button>
          <button
            type="button"
            className={controlButton}
            aria-label={muted ? "Unmute" : "Mute"}
            onClick={() => setMuted((m) => !m)}
          >
            {muted ? (
              <VolumeX aria-hidden className="size-4" />
            ) : (
              <Volume2 aria-hidden className="size-4" />
            )}
          </button>
          <span className="ml-1 shrink-0 tabular-nums">
            {formatTime(shownTime)}
            <span className="text-white/60"> / {formatTime(duration)}</span>
          </span>
          <span className="min-w-0 flex-1 truncate pl-2 text-white/80">
            <span aria-hidden>· </span>
            {shownChapter.label}
          </span>
          <button
            type="button"
            className={controlButton}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            onClick={toggleFullscreen}
          >
            {fullscreen ? (
              <Minimize aria-hidden className="size-4" />
            ) : (
              <Maximize aria-hidden className="size-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
