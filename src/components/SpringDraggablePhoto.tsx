import React, { useEffect, useRef, useState } from 'react';
import { springValue, styleEffect } from 'motion';
import { Heart, ImageOff } from 'lucide-react';
import { PhotoItem } from '../types/gallery';
import { useSettings } from '../context/SettingsContext';

export interface OriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SpringDraggablePhotoProps {
  photo: PhotoItem;
  compact?: boolean;
  onOpen: (photo: PhotoItem) => void;
  onHoldFocus: (
    photo: PhotoItem,
    pointer: { x: number; y: number },
    originRect: OriginRect
  ) => void;
  onToggleFavorite: (photoId: string) => void;
}

const HOLD_TO_FOCUS_MS = 230;
const SCROLL_CANCEL_PX = 8;

/**
 * Clean square gallery tile matching modern phone gallery apps (iPhone Photos).
 * Holding zooms the photo directly from its exact grid position into the center
 * blurred focus overlay while keeping single-finger scrolling completely smooth.
 */
export const SpringDraggablePhoto: React.FC<SpringDraggablePhotoProps> = ({
  photo,
  compact = false,
  onOpen,
  onHoldFocus,
  onToggleFavorite,
}) => {
  const { effective } = useSettings();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const scaleRef = useRef<ReturnType<typeof springValue<number>> | null>(null);

  const gestureRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    timer: number | null;
    triggeredFocus: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    timer: null,
    triggeredFocus: false,
  });

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !effective.canAnimate) return;

    const scale = springValue<number>(1, { stiffness: 320, damping: 24, mass: 0.9 });
    scaleRef.current = scale;
    const cleanup = styleEffect(el, { scale });

    return () => {
      if (gestureRef.current.timer !== null) {
        window.clearTimeout(gestureRef.current.timer);
      }
      cleanup();
      el.style.transform = '';
      scaleRef.current = null;
    };
  }, [effective.canAnimate]);

  const clearTimer = () => {
    if (gestureRef.current.timer !== null) {
      window.clearTimeout(gestureRef.current.timer);
      gestureRef.current.timer = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button[data-fav-btn="true"]')) return;

    clearTimer();
    const startX = e.clientX;
    const startY = e.clientY;
    gestureRef.current = {
      pointerId: e.pointerId,
      startX,
      startY,
      timer: null,
      triggeredFocus: false,
    };

    scaleRef.current?.set(0.96);

    gestureRef.current.timer = window.setTimeout(() => {
      gestureRef.current.triggeredFocus = true;
      scaleRef.current?.set(1);

      const rect = cardRef.current?.getBoundingClientRect();
      const originRect: OriginRect = rect
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
        : {
            left: startX - 60,
            top: startY - 60,
            width: 120,
            height: 120,
          };

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(14);
        } catch {
          // Ignore if vibration blocked
        }
      }

      onHoldFocus(photo, { x: startX, y: startY }, originRect);
    }, HOLD_TO_FOCUS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;

    if (!g.triggeredFocus) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.hypot(dx, dy) > SCROLL_CANCEL_PX) {
        clearTimer();
        scaleRef.current?.set(1);
        g.pointerId = null;
      }
    }
  };

  const handlePointerFinish = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;
    clearTimer();
    scaleRef.current?.set(1);
    g.pointerId = null;

    if (g.triggeredFocus) {
      window.setTimeout(() => {
        gestureRef.current.triggeredFocus = false;
      }, 180);
    }
  };

  return (
    <div
      ref={cardRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerFinish}
      onPointerCancel={handlePointerFinish}
      onContextMenu={(e) => e.preventDefault()}
      className="group relative will-change-transform"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          if (gestureRef.current.triggeredFocus) return;
          onOpen(photo);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(photo);
          }
        }}
        aria-label={`View ${photo.title}. Hold to zoom and focus.`}
        className={`relative block aspect-square w-full cursor-pointer overflow-hidden bg-slate-200 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:bg-slate-800 ${
          compact ? 'rounded-[8px]' : 'rounded-[14px]'
        }`}
      >
        {imgError ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-200 to-slate-300 p-2 text-center text-slate-600 dark:from-slate-800 dark:to-slate-900 dark:text-slate-400">
            <ImageOff className="h-5 w-5 opacity-70" />
            {!compact && <span className="truncate text-[10px] font-medium">{photo.title}</span>}
          </div>
        ) : (
          <img
            src={photo.src}
            alt={photo.title}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setImgError(true)}
            className="h-full w-full select-none object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
        )}

        {!compact && (
          <button
            type="button"
            data-fav-btn="true"
            aria-label={
              photo.favorite
                ? `Remove ${photo.title} from favorites`
                : `Add ${photo.title} to favorites`
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(photo.id);
            }}
            className={`absolute bottom-1.5 right-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full backdrop-blur-md transition-[opacity,transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white ${
              photo.favorite
                ? 'bg-black/45 text-rose-400 opacity-100'
                : 'bg-black/30 text-white/90 opacity-0 hover:bg-black/50 group-hover:opacity-100 group-focus-visible:opacity-100'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${photo.favorite ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>
    </div>
  );
};
