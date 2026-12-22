import React, { useCallback, useEffect, useRef, useState } from 'react';
import { springValue, styleEffect } from 'motion';
import { FolderInput, Heart, Maximize2, Trash2, X } from 'lucide-react';
import { FolderItem, PhotoItem } from '../types/gallery';
import { useSettings } from '../context/SettingsContext';
import { OriginRect } from './SpringDraggablePhoto';
import { LiquidGlassButton, LiquidGlassSurface } from './LiquidGlass';

interface PhotoFocusOverlayProps {
  photo: PhotoItem | null;
  folders: FolderItem[];
  originRect?: OriginRect | null;
  initialPointer?: { x: number; y: number } | null;
  onClose: () => void;
  onDelete: (photoId: string) => void;
  onMoveToFolder: (photoId: string, folderId: string) => void;
  onToggleFavorite: (photoId: string) => void;
  onOpenLightbox: (photo: PhotoItem) => void;
}

function rubberBand(value: number, limit: number): number {
  const abs = Math.abs(value);
  if (abs <= limit) return value;
  const overflow = abs - limit;
  const damped = limit + overflow / (1 + overflow / (limit * 0.85));
  return value < 0 ? -damped : damped;
}

/**
 * Shared-element spring zoom focus overlay:
 * - Launches directly from the exact grid thumbnail rect where the user held
 * - Uses a very light 5%–10% background blur so gallery photos stay recognizable
 * - Supports free 360° circular spring dragging — never closes during spring play
 * - Springs smoothly back to its origin thumbnail when closed
 */
export const PhotoFocusOverlay: React.FC<PhotoFocusOverlayProps> = ({
  photo,
  folders,
  originRect,
  initialPointer,
  onClose,
  onDelete,
  onMoveToFolder,
  onToggleFavorite,
  onOpenLightbox,
}) => {
  const { effective } = useSettings();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imageCardRef = useRef<HTMLDivElement | null>(null);
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  const springRef = useRef<{
    x: ReturnType<typeof springValue<number>>;
    y: ReturnType<typeof springValue<number>>;
    rotate: ReturnType<typeof springValue<number>>;
    scale: ReturnType<typeof springValue<number>>;
  } | null>(null);

  const originOffsetRef = useRef<{ dx: number; dy: number; scale: number }>({
    dx: 0,
    dy: 0,
    scale: 0.3,
  });

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    moved: boolean;
    fromInitialHold: boolean;
    lastInteractionAt: number;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    moved: false,
    fromInitialHold: false,
    lastInteractionAt: 0,
  });

  const userFolders = folders.filter((f) => !f.isSystem);

  // Smooth spring return back to the exact grid slot on close
  const requestAnimatedClose = useCallback(() => {
    if (isClosing) return;
    const s = springRef.current;
    if (s && effective.canAnimate && originRect) {
      setIsClosing(true);
      setShowMoveMenu(false);
      s.x.set(originOffsetRef.current.dx);
      s.y.set(originOffsetRef.current.dy);
      s.rotate.set(0);
      s.scale.set(originOffsetRef.current.scale);
      window.setTimeout(() => {
        setIsClosing(false);
        onClose();
      }, 240);
    } else {
      onClose();
    }
  }, [effective.canAnimate, isClosing, onClose, originRect]);

  useEffect(() => {
    setShowMoveMenu(false);
    setIsClosing(false);
  }, [photo?.id]);

  useEffect(() => {
    if (!photo) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestAnimatedClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [photo, requestAnimatedClose]);

  // Initialize shared-element spring starting right from the held card's exact screen coordinates
  useEffect(() => {
    if (!photo) return;
    const el = imageCardRef.current;
    if (!el) return;

    const targetRect = el.getBoundingClientRect();
    let startDx = 0;
    let startDy = 0;
    let startScale = 0.85;

    if (originRect && targetRect.width > 0 && targetRect.height > 0) {
      const originCx = originRect.left + originRect.width * 0.5;
      const originCy = originRect.top + originRect.height * 0.5;
      const targetCx = targetRect.left + targetRect.width * 0.5;
      const targetCy = targetRect.top + targetRect.height * 0.5;
      startDx = originCx - targetCx;
      startDy = originCy - targetCy;
      startScale = Math.max(
        0.18,
        Math.min(1, originRect.width / Math.max(1, targetRect.width))
      );
    }

    originOffsetRef.current = { dx: startDx, dy: startDy, scale: startScale };

    const x = springValue<number>(effective.canAnimate ? startDx : 0, {
      stiffness: 240,
      damping: 22,
      mass: 0.95,
    });
    const y = springValue<number>(effective.canAnimate ? startDy : 0, {
      stiffness: 240,
      damping: 22,
      mass: 0.95,
    });
    const rotate = springValue<number>(0, {
      stiffness: 210,
      damping: 18,
      mass: 0.9,
    });
    const scale = springValue<number>(effective.canAnimate ? startScale : 1, {
      stiffness: 260,
      damping: 22,
      mass: 0.95,
    });

    springRef.current = { x, y, rotate, scale };
    const cleanup = styleEffect(el, { x, y, rotate, scale });

    // Fly smoothly from exact held thumbnail position to center of viewport
    requestAnimationFrame(() => {
      x.set(0);
      y.set(0);
      scale.set(1);
    });

    if (initialPointer) {
      dragRef.current = {
        active: true,
        pointerId: null,
        startX: initialPointer.x,
        startY: initialPointer.y,
        moved: false,
        fromInitialHold: true,
        lastInteractionAt: Date.now(),
      };
    }

    const onGlobalMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d.active || !d.fromInitialHold) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (Math.hypot(dx, dy) > 5) {
        d.moved = true;
        const intensity = effective.canSpringDrag
          ? Math.max(0.5, effective.intensityScale)
          : 0.4;
        const bx = rubberBand(dx * intensity, 220);
        const by = rubberBand(dy * intensity, 200);
        x.set(bx);
        y.set(by);
        rotate.set(Math.max(-14, Math.min(14, bx * 0.045)));
        scale.set(1.03);
        setIsDragging(true);
      }
    };

    const onGlobalUp = () => {
      const d = dragRef.current;
      if (!d.fromInitialHold) return;
      d.active = false;
      d.fromInitialHold = false;
      d.lastInteractionAt = Date.now();
      setIsDragging(false);
      // Spring smoothly back to center — never closes when using spring animation
      x.set(0);
      y.set(0);
      rotate.set(0);
      scale.set(1);
    };

    window.addEventListener('pointermove', onGlobalMove, { passive: true });
    window.addEventListener('pointerup', onGlobalUp, { passive: true });
    window.addEventListener('pointercancel', onGlobalUp, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onGlobalMove);
      window.removeEventListener('pointerup', onGlobalUp);
      window.removeEventListener('pointercancel', onGlobalUp);
      cleanup();
      el.style.transform = '';
      springRef.current = null;
    };
  }, [effective.canAnimate, effective.canSpringDrag, effective.intensityScale, initialPointer, originRect, photo]);

  if (!photo) return null;

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (isClosing) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      fromInitialHold: false,
      lastInteractionAt: Date.now(),
    };
    setIsDragging(true);
    springRef.current?.scale.set(1.04);

    try {
      imageCardRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || d.fromInitialHold || d.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 4) d.moved = true;

    const s = springRef.current;
    if (!s) return;

    const intensity = effective.canSpringDrag
      ? Math.max(0.5, effective.intensityScale)
      : 0.45;
    const bx = rubberBand(dx * intensity, 220);
    const by = rubberBand(dy * intensity, 200);
    s.x.set(bx);
    s.y.set(by);
    s.rotate.set(Math.max(-14, Math.min(14, bx * 0.045)));
  };

  const handleCardPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (d.fromInitialHold || d.pointerId !== e.pointerId) return;
    e.stopPropagation();

    try {
      imageCardRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // Safe fallback
    }

    d.active = false;
    d.pointerId = null;
    d.lastInteractionAt = Date.now();
    setIsDragging(false);

    // Spring back to center and remain open
    const s = springRef.current;
    if (s) {
      s.x.set(0);
      s.y.set(0);
      s.rotate.set(0);
      s.scale.set(1);
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const elapsedSinceDrag = Date.now() - dragRef.current.lastInteractionAt;
    if (
      e.target === stageRef.current &&
      !dragRef.current.active &&
      !dragRef.current.moved &&
      elapsedSinceDrag > 340
    ) {
      requestAnimatedClose();
    }
    dragRef.current.moved = false;
  };

  return (
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Focused photo: ${photo.title}`}
      onClick={handleBackdropClick}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-5 transition-opacity duration-200 sm:p-8 ${
        isClosing ? 'opacity-0' : 'opacity-100'
      } bg-white/15 dark:bg-black/22`}
      style={{
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
      }}
    >
      {/* Top Done bar */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 pt-5 transition-opacity duration-150 sm:px-8 ${
          isClosing ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="pointer-events-auto rounded-full bg-white/75 px-4 py-1.5 backdrop-blur-md dark:bg-slate-900/75">
          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {photo.title}
          </p>
        </div>

        <div className="pointer-events-auto">
          <LiquidGlassButton size="sm" onClick={requestAnimatedClose}>
            <X className="h-4 w-4" />
            <span>Done</span>
          </LiquidGlassButton>
        </div>
      </div>

      {/* Centered spring-animated image zooming out from the held tile's exact spot */}
      <div
        ref={imageCardRef}
        onPointerDown={handleCardPointerDown}
        onPointerMove={handleCardPointerMove}
        onPointerUp={handleCardPointerEnd}
        onPointerCancel={handleCardPointerEnd}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-30 select-none will-change-transform touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div className="relative overflow-hidden rounded-[26px] bg-slate-900 shadow-[0_26px_70px_rgba(15,23,42,0.34)] ring-1 ring-white/55 dark:shadow-[0_30px_80px_rgba(0,0,0,0.68)] dark:ring-white/25">
          <img
            src={photo.src}
            alt={photo.title}
            referrerPolicy="no-referrer"
            draggable={false}
            className="block max-h-[58dvh] max-w-[88vw] object-contain sm:max-h-[62dvh] sm:max-w-[72vw] md:max-w-[580px]"
          />
        </div>
      </div>

      {/* Move, Delete, Save, View dock */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-40 mt-6 flex w-full max-w-md flex-col items-center gap-2.5 transition-opacity duration-150 ${
          isClosing ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {showMoveMenu && (
          <LiquidGlassSurface elevated className="w-full rounded-[22px] p-3">
            <p className="mb-2 px-2 text-xs font-medium text-[var(--text-secondary)]">
              Move to folder
            </p>
            <div className="flex flex-wrap gap-2">
              {userFolders.map((folder) => {
                const isCurrent = folder.id === photo.folderId;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      onMoveToFolder(photo.id, folder.id);
                      setShowMoveMenu(false);
                    }}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center whitespace-nowrap rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-violet-500 ${
                      isCurrent
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-900/[0.06] text-[var(--text-primary)] hover:bg-slate-900/[0.12] dark:bg-white/[0.12] dark:hover:bg-white/[0.2]'
                    }`}
                  >
                    {folder.name}
                  </button>
                );
              })}
            </div>
          </LiquidGlassSurface>
        )}

        <LiquidGlassSurface elevated refract className="rounded-full p-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onToggleFavorite(photo.id)}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors hover:bg-slate-900/[0.06] focus-visible:outline-2 focus-visible:outline-violet-500 dark:hover:bg-white/[0.12] ${
                photo.favorite ? 'text-rose-500 dark:text-rose-400' : 'text-[var(--text-primary)]'
              }`}
            >
              <Heart className={`h-4 w-4 ${photo.favorite ? 'fill-current' : ''}`} />
              <span>{photo.favorite ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMoveMenu((s) => !s)}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-violet-500 ${
                showMoveMenu
                  ? 'bg-violet-600 text-white'
                  : 'text-[var(--text-primary)] hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.12]'
              }`}
            >
              <FolderInput className="h-4 w-4" />
              <span>Move</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenLightbox(photo);
                onClose();
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-slate-900/[0.06] focus-visible:outline-2 focus-visible:outline-violet-500 dark:hover:bg-white/[0.12]"
              aria-label="Open full viewer"
            >
              <Maximize2 className="h-4 w-4" />
              <span className="hidden sm:inline">View</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onDelete(photo.id);
                onClose();
              }}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-4 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-600 hover:text-white focus-visible:outline-2 focus-visible:outline-rose-500 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
};
