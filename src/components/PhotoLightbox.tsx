import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderInput,
  Heart,
  Info,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { FolderItem, PhotoItem } from '../types/gallery';
import { LiquidGlassButton, LiquidGlassSurface } from './LiquidGlass';

interface PhotoLightboxProps {
  photos: PhotoItem[];
  activeIndex: number;
  folders: FolderItem[];
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
  onToggleFavorite: (photoId: string) => void;
  onMoveToFolder: (photoId: string, folderId: string) => void;
  onDelete: (photoId: string) => void;
}

/**
 * Fullscreen media lightbox with keyboard/touch swipe navigation, zoom toggle,
 * favorite toggling, folder reassignment, and unboxed EXIF metadata panel.
 */
export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  photos,
  activeIndex,
  folders,
  onClose,
  onChangeIndex,
  onToggleFavorite,
  onMoveToFolder,
  onDelete,
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const photo = photos[activeIndex];
  const userFolders = folders.filter((f) => !f.isSystem);

  useEffect(() => {
    setZoomed(false);
  }, [activeIndex]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && activeIndex < photos.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeIndex, onChangeIndex, onClose, photos.length]);

  if (!photo) return null;

  const canPrev = activeIndex > 0;
  const canNext = activeIndex < photos.length - 1;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoomed || e.touches.length !== 1) return;
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (zoomed || !touchStartRef.current) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && canNext) onChangeIndex(activeIndex + 1);
      if (dx > 0 && canPrev) onChangeIndex(activeIndex - 1);
    }
  };

  const folderName =
    userFolders.find((f) => f.id === photo.folderId)?.name ?? 'Library';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={photo.title}
      className="fixed inset-0 z-50 flex flex-col bg-[#06070a]/96 text-white backdrop-blur-xl"
    >
      {/* Top chrome */}
      <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
            {photo.title}
          </h2>
          <p className="font-tabular truncate text-xs text-white/60">
            {activeIndex + 1} / {photos.length}
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            {photo.capturedAt}
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            {folderName}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <LiquidGlassButton
            size="icon"
            aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
            onClick={() => setZoomed((z) => !z)}
            className="border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            {zoomed ? <ZoomOut className="h-4 w-4" /> : <ZoomIn className="h-4 w-4" />}
          </LiquidGlassButton>
          <LiquidGlassButton
            size="icon"
            aria-label="Toggle photo details"
            aria-pressed={showInfo}
            onClick={() => setShowInfo((s) => !s)}
            className={`border-white/15 text-white hover:bg-white/20 ${
              showInfo ? 'bg-blue-600/80' : 'bg-white/10'
            }`}
          >
            <Info className="h-4 w-4" />
          </LiquidGlassButton>
          <LiquidGlassButton
            size="icon"
            aria-label="Close viewer"
            onClick={onClose}
            className="border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </LiquidGlassButton>
        </div>
      </div>

      {/* Main viewport */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-2 sm:px-14"
      >
        {canPrev && (
          <div className="absolute left-3 z-20 hidden sm:block sm:left-5">
            <LiquidGlassButton
              size="icon"
              aria-label="Previous photo"
              onClick={() => onChangeIndex(activeIndex - 1)}
              className="border-white/15 bg-white/10 text-white hover:bg-white/20"
            >
              <ChevronLeft className="h-5 w-5" />
            </LiquidGlassButton>
          </div>
        )}

        <img
          src={photo.src}
          alt={photo.title}
          referrerPolicy="no-referrer"
          onClick={() => setZoomed((z) => !z)}
          className={`max-h-[72dvh] max-w-full rounded-xl object-contain transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:max-h-[76dvh] ${
            zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'
          }`}
        />

        {canNext && (
          <div className="absolute right-3 z-20 hidden sm:block sm:right-5">
            <LiquidGlassButton
              size="icon"
              aria-label="Next photo"
              onClick={() => onChangeIndex(activeIndex + 1)}
              className="border-white/15 bg-white/10 text-white hover:bg-white/20"
            >
              <ChevronRight className="h-5 w-5" />
            </LiquidGlassButton>
          </div>
        )}
      </div>

      {/* Optional EXIF drawer */}
      {showInfo && (
        <div className="mx-auto mb-3 w-full max-w-2xl px-4">
          <LiquidGlassSurface className="rounded-2xl border-white/12 bg-white/[0.08] px-5 py-4 text-white">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs sm:grid-cols-4">
              <div>
                <p className="text-white/50">Camera</p>
                <p className="mt-0.5 truncate font-medium text-white">{photo.exif.camera}</p>
              </div>
              <div>
                <p className="text-white/50">Lens</p>
                <p className="mt-0.5 truncate font-medium text-white">{photo.exif.lens}</p>
              </div>
              <div>
                <p className="text-white/50">Exposure</p>
                <p className="font-tabular mt-0.5 truncate font-medium text-white">
                  {photo.exif.aperture} · {photo.exif.shutter} · ISO {photo.exif.iso}
                </p>
              </div>
              <div>
                <p className="text-white/50">Dimensions</p>
                <p className="font-tabular mt-0.5 truncate font-medium text-white">
                  {photo.exif.dimensions} · {photo.exif.sizeLabel}
                </p>
              </div>
            </div>
          </LiquidGlassSurface>
        </div>
      )}

      {/* Bottom action dock */}
      <div className="pb-safe flex flex-wrap items-center justify-center gap-2.5 px-4 pt-2 sm:pb-5">
        <LiquidGlassButton
          size="sm"
          onClick={() => onToggleFavorite(photo.id)}
          className={`border-white/15 bg-white/10 text-white hover:bg-white/20 ${
            photo.favorite ? 'text-rose-300' : ''
          }`}
        >
          <Heart className={`h-4 w-4 ${photo.favorite ? 'fill-current text-rose-400' : ''}`} />
          <span>{photo.favorite ? 'Favorited' : 'Favorite'}</span>
        </LiquidGlassButton>

        <label className="relative inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-white/20">
          <FolderInput className="h-4 w-4 shrink-0" />
          <span className="sr-only">Move to folder</span>
          <select
            value={photo.folderId}
            onChange={(e) => onMoveToFolder(photo.id, e.target.value)}
            className="cursor-pointer bg-transparent pr-1 text-xs font-medium text-white outline-none"
          >
            {userFolders.map((f) => (
              <option key={f.id} value={f.id} className="bg-slate-900 text-white">
                {f.name}
              </option>
            ))}
          </select>
        </label>

        <LiquidGlassButton
          size="sm"
          onClick={() => onDelete(photo.id)}
          className="border-white/15 bg-white/10 text-rose-200 hover:bg-rose-600/80 hover:text-white"
        >
          <Trash2 className="h-4 w-4" />
          <span>Delete</span>
        </LiquidGlassButton>
      </div>
    </div>
  );
};
