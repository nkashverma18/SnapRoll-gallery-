import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { PhotoItem } from '../types/gallery';
import { useSettings } from '../context/SettingsContext';
import { LiquidGlassButton } from './LiquidGlass';

interface CircularOrbitShowcaseProps {
  photos: PhotoItem[];
  onSelectPhoto: (photo: PhotoItem) => void;
  variant?: 'compact' | 'expanded';
}

/**
 * Smooth looping circular image showcase powered exclusively by real gallery
 * photos. Updates compositor-only transforms in requestAnimationFrame and
 * pauses cleanly on user hover, visibility change, or disabled animation settings.
 */
export const CircularOrbitShowcase: React.FC<CircularOrbitShowcaseProps> = ({
  photos,
  onSelectPhoto,
  variant = 'expanded',
}) => {
  const { effective } = useSettings();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const angleRef = useRef(0);
  const pausedRef = useRef(false);
  const dragRef = useRef<{ active: boolean; lastX: number; moved: boolean }>({
    active: false,
    lastX: 0,
    moved: false,
  });

  const [isPaused, setIsPaused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Use up to 8 real library images for clean ring legibility
  const orbitPhotos = useMemo(() => photos.slice(0, 8), [photos]);
  const count = orbitPhotos.length;

  useEffect(() => {
    pausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    if (count === 0) return;

    const radiusX = variant === 'expanded' ? 235 : 145;
    const radiusY = variant === 'expanded' ? 88 : 42;
    const speedRadPerSec = (0.28 * Math.max(0.35, effective.intensityScale));

    const layoutAtAngle = (baseAngle: number) => {
      const stageWidth = stageRef.current?.clientWidth || 640;
      const responsiveScale = Math.min(1, stageWidth / (variant === 'expanded' ? 680 : 460));
      const rx = radiusX * Math.max(0.55, responsiveScale);
      const ry = radiusY * Math.max(0.58, responsiveScale);

      let frontIdx = 0;
      let bestDepth = -Infinity;

      for (let i = 0; i < count; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;

        const theta = baseAngle + (i / count) * Math.PI * 2;
        const x = Math.sin(theta) * rx;
        const y = Math.cos(theta) * ry;
        const depth = (Math.cos(theta) + 1) * 0.5; // 0 = back, 1 = front

        if (depth > bestDepth) {
          bestDepth = depth;
          frontIdx = i;
        }

        const scale = 0.66 + depth * 0.38;
        const opacity = 0.42 + depth * 0.58;
        const zIndex = Math.round(depth * 100);

        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
      }

      return frontIdx;
    };

    // Place initial positions synchronously so first frame is never stacked
    const initialFront = layoutAtAngle(angleRef.current);
    setActiveIndex(initialFront);

    if (!effective.canCircularOrbit) return;

    let rafId: number | null = null;
    let lastTime = performance.now();
    let lastReportedFront = initialFront;
    let hidden = document.hidden;

    const onVisibility = () => {
      hidden = document.hidden;
      lastTime = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onResize = () => {
      layoutAtAngle(angleRef.current);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (!hidden && !pausedRef.current && !dragRef.current.active) {
        angleRef.current += speedRadPerSec * dt;
      }

      const front = layoutAtAngle(angleRef.current);
      if (front !== lastReportedFront) {
        lastReportedFront = front;
        setActiveIndex(front);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [count, effective.canCircularOrbit, effective.intensityScale, variant]);

  if (count === 0) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-3xl border border-slate-900/8 bg-white/60 p-8 text-center text-sm text-[var(--text-secondary)] dark:border-white/10 dark:bg-white/[0.03]">
        Add photos to your library to populate the circular orbit showcase.
      </div>
    );
  }

  const featured = orbitPhotos[activeIndex % count];
  const cardSize =
    variant === 'expanded'
      ? 'h-40 w-32 sm:h-52 sm:w-40 md:h-60 md:w-48'
      : 'h-28 w-24 sm:h-32 sm:w-28';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    if (Math.abs(dx) > 4) dragRef.current.moved = true;
    dragRef.current.lastX = e.clientX;
    angleRef.current += dx * 0.008;
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <section
      aria-label="Circular gallery showcase"
      className={`relative overflow-hidden rounded-[28px] border border-slate-900/[0.07] bg-white/55 dark:border-white/[0.09] dark:bg-white/[0.025] ${
        variant === 'expanded' ? 'px-5 py-8 sm:px-8 sm:py-10' : 'px-4 py-6 sm:px-6'
      }`}
    >
      {/* Subtle orbital ring guide */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-900/[0.06] dark:border-white/[0.07] ${
          variant === 'expanded'
            ? 'h-[190px] w-[300px] sm:h-[210px] sm:w-[460px] md:w-[540px]'
            : 'h-[104px] w-[240px] sm:h-[112px] sm:w-[320px]'
        }`}
      />

      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
            {variant === 'expanded' ? 'Orbital Showcase' : 'Library Reel'}
          </h2>
          <p className="truncate text-xs text-[var(--text-secondary)]">
            {featured.title}
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            {featured.location}
          </p>
        </div>

        <LiquidGlassButton
          size="icon"
          aria-label={isPaused ? 'Resume orbit animation' : 'Pause orbit animation'}
          onClick={() => setIsPaused((p) => !p)}
          disabled={!effective.canCircularOrbit}
        >
          {isPaused || !effective.canCircularOrbit ? (
            <Play className="h-4 w-4" />
          ) : (
            <Pause className="h-4 w-4" />
          )}
        </LiquidGlassButton>
      </div>

      {/* Interactive orbital stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onMouseEnter={() => {
          if (effective.canCircularOrbit) pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = isPaused;
        }}
        className={`relative mx-auto flex w-full cursor-grab items-center justify-center select-none active:cursor-grabbing ${
          variant === 'expanded' ? 'h-[310px] sm:h-[380px] md:h-[420px]' : 'h-[180px] sm:h-[210px]'
        }`}
      >
        {orbitPhotos.map((photo, idx) => (
          <button
            key={photo.id}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            type="button"
            onClick={() => {
              if (!dragRef.current.moved) {
                onSelectPhoto(photo);
              }
            }}
            aria-label={`Open ${photo.title}`}
            className={`group absolute left-1/2 top-1/2 overflow-hidden rounded-2xl bg-slate-200 shadow-[0_18px_40px_rgba(15,23,42,0.18)] ring-1 ring-white/50 transition-shadow duration-200 will-change-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 dark:bg-slate-800 dark:shadow-[0_22px_48px_rgba(0,0,0,0.52)] dark:ring-white/15 ${
              variant === 'expanded'
                ? '-ml-16 -mt-20 sm:-ml-20 sm:-mt-26 md:-ml-24 md:-mt-30'
                : '-ml-12 -mt-14 sm:-ml-14 sm:-mt-16'
            } ${cardSize}`}
          >
            <img
              src={photo.src}
              alt={photo.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              draggable={false}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/65 via-black/20 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
            />
          </button>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
        <span className="truncate">
          {effective.canCircularOrbit
            ? 'Drag horizontally to rotate · Tap any photo to inspect'
            : 'Circular animation paused by display preferences'}
        </span>
        <span className="font-tabular shrink-0">
          {activeIndex + 1} / {count}
        </span>
      </div>
    </section>
  );
};
