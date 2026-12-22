import React, { useEffect, useRef, useState } from 'react';
import { springValue, styleEffect } from 'motion';
import { FolderOpen, Images, Orbit, SlidersHorizontal } from 'lucide-react';
import { AppTab } from '../types/gallery';
import { useSettings } from '../context/SettingsContext';
import { LiquidGlassSurface } from './LiquidGlass';

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'library', label: 'Images', icon: Images },
  { id: 'orbit', label: 'Orbit', icon: Orbit },
  { id: 'albums', label: 'Folders', icon: FolderOpen },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
];

/**
 * Floating slideable Liquid Glass bottom hotbar.
 * Supports both quick tapping AND holding + sliding left/right with spring
 * physics to scrub smoothly across Images, Orbit, Folders, and Settings.
 */
export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  const { effective } = useSettings();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLDivElement | null>(null);

  const [isSliding, setIsSliding] = useState(false);
  const [previewTab, setPreviewTab] = useState<AppTab>(activeTab);

  const springRef = useRef<{
    x: ReturnType<typeof springValue<number>>;
    scale: ReturnType<typeof springValue<number>>;
  } | null>(null);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    moved: boolean;
    slotWidth: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    moved: false,
    slotWidth: 80,
  });

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((i) => i.id === activeTab)
  );
  const displayTab = isSliding ? previewTab : activeTab;

  // Bind Motion springValue + styleEffect to the floating active lens
  useEffect(() => {
    const pill = pillRef.current;
    const track = trackRef.current;
    if (!pill || !track) return;

    const slotWidth = track.clientWidth / NAV_ITEMS.length;
    dragRef.current.slotWidth = slotWidth;

    const x = springValue<number>(activeIndex * slotWidth, {
      stiffness: 340,
      damping: 26,
      mass: 0.9,
    });
    const scale = springValue<number>(1, {
      stiffness: 380,
      damping: 24,
      mass: 0.85,
    });

    springRef.current = { x, scale };
    const cleanup = styleEffect(pill, { x, scale });

    const onResize = () => {
      const nextSlot = track.clientWidth / NAV_ITEMS.length;
      dragRef.current.slotWidth = nextSlot;
      if (!dragRef.current.active) {
        x.set(activeIndex * nextSlot);
      }
    };
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      cleanup();
      springRef.current = null;
    };
    // Intentionally initialize once and sync position in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Snap spring lens smoothly whenever activeTab changes externally
  useEffect(() => {
    const track = trackRef.current;
    const s = springRef.current;
    if (!track || !s || dragRef.current.active) return;

    const slotWidth = track.clientWidth / NAV_ITEMS.length;
    dragRef.current.slotWidth = slotWidth;
    s.x.set(activeIndex * slotWidth);
    s.scale.set(1);
    setPreviewTab(activeTab);
  }, [activeIndex, activeTab]);

  const computeIndexFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return activeIndex;
    const rect = track.getBoundingClientRect();
    const slotWidth = rect.width / NAV_ITEMS.length;
    const clampedX = Math.max(0, Math.min(rect.width - slotWidth, clientX - rect.left - slotWidth * 0.5));
    const nearestIdx = Math.max(
      0,
      Math.min(NAV_ITEMS.length - 1, Math.round(clampedX / slotWidth))
    );
    return { clampedX, slotWidth, nearestIdx };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const track = trackRef.current;
    if (!track) return;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
      slotWidth: track.clientWidth / NAV_ITEMS.length,
    };

    try {
      track.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }

    const pos = computeIndexFromClientX(e.clientX);
    if (typeof pos !== 'number') {
      springRef.current?.scale.set(effective.canAnimate ? 1.07 : 1);
      setPreviewTab(NAV_ITEMS[pos.nearestIdx].id);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    if (!d.moved && Math.abs(e.clientX - d.startX) > 6) {
      d.moved = true;
      setIsSliding(true);
    }

    const pos = computeIndexFromClientX(e.clientX);
    if (typeof pos === 'number') return;

    if (effective.canAnimate) {
      springRef.current?.x.set(pos.clampedX);
      springRef.current?.scale.set(1.09);
    } else {
      springRef.current?.x.set(pos.nearestIdx * pos.slotWidth);
    }

    const targetTab = NAV_ITEMS[pos.nearestIdx].id;
    setPreviewTab(targetTab);
    onSelectTab(targetTab);
  };

  const handlePointerFinish = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    try {
      trackRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }

    const pos = computeIndexFromClientX(e.clientX);
    if (typeof pos !== 'number') {
      const chosen = NAV_ITEMS[pos.nearestIdx].id;
      springRef.current?.x.set(pos.nearestIdx * pos.slotWidth);
      springRef.current?.scale.set(1);
      onSelectTab(chosen);
      setPreviewTab(chosen);
    }

    d.active = false;
    d.pointerId = null;
    d.moved = false;
    setIsSliding(false);
  };

  return (
    <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-3 sm:pb-4">
      <nav
        aria-label="Primary hotbar navigation"
        className="pointer-events-auto w-full max-w-[380px] select-none"
      >
        <LiquidGlassSurface
          elevated
          refract
          className="rounded-full p-1.5 shadow-[0_14px_40px_rgba(15,23,42,0.16)] dark:shadow-[0_18px_46px_rgba(0,0,0,0.58)]"
        >
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerFinish}
            onPointerCancel={handlePointerFinish}
            className="relative grid touch-none grid-cols-4 items-center"
          >
            {/* Spring-animated sliding Liquid Glass active lens */}
            <div
              ref={pillRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/4 rounded-full bg-violet-500/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_4px_14px_rgba(124,58,237,0.14)] will-change-transform dark:bg-violet-400/[0.2] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_6px_16px_rgba(0,0,0,0.35)]"
            />

            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = displayTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative z-10 flex min-h-[50px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-violet-500 ${
                    active
                      ? 'text-violet-600 dark:text-violet-300'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" />
                  <span className="text-[10px] font-semibold leading-none tracking-tight">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </LiquidGlassSurface>
      </nav>
    </div>
  );
};
