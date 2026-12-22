import React, { useRef } from 'react';
import { motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { FolderItem } from '../types/gallery';
import { useSettings } from '../context/SettingsContext';

interface FolderCarouselProps {
  folders: FolderItem[];
  activeFolderId: string;
  counts: Record<string, number>;
  onSelectFolder: (folderId: string) => void;
  onOpenCreateFolder: () => void;
}

/**
 * Frosted capsule folder switcher inspired by modern iOS/OneUI galleries.
 * Horizontally slideable with spring-animated white active pill.
 */
export const FolderCarousel: React.FC<FolderCarouselProps> = ({
  folders,
  activeFolderId,
  counts,
  onSelectFolder,
  onOpenCreateFolder,
}) => {
  const { effective } = useSettings();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const handleSelect = (id: string, target: HTMLButtonElement | null) => {
    onSelectFolder(id);
    if (target && scrollRef.current) {
      target.scrollIntoView({
        behavior: effective.canAnimate ? 'smooth' : 'auto',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  return (
    <div
      className={`rounded-full border p-1 ${
        effective.canGlass
          ? 'border-white/80 bg-white/48 shadow-[0_8px_24px_rgba(76,62,128,0.06)] backdrop-blur-xl dark:border-white/12 dark:bg-white/[0.06]'
          : 'border-slate-900/10 bg-white/85 dark:border-white/12 dark:bg-slate-900/80'
      }`}
    >
      <div
        ref={scrollRef}
        role="tablist"
        aria-label="Photo folders"
        className="no-scrollbar flex snap-x snap-mandatory items-center gap-1 overflow-x-auto"
      >
        {folders.map((folder) => {
          const active = folder.id === activeFolderId;
          const count = counts[folder.id] ?? 0;

          return (
            <button
              key={folder.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={(e) => handleSelect(folder.id, e.currentTarget)}
              className={`relative inline-flex min-h-[40px] flex-1 shrink-0 snap-center cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${
                active
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active &&
                (effective.canAnimate ? (
                  <motion.span
                    layoutId="activeFolderCapsule"
                    transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.85 }}
                    className="absolute inset-0 rounded-full bg-white shadow-[0_4px_14px_rgba(76,62,128,0.1)] dark:bg-white/18 dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)]"
                  />
                ) : (
                  <span className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-white/18" />
                ))}
              <span className="relative z-10">{folder.name}</span>
              <span className="font-tabular relative z-10 text-xs text-[var(--text-secondary)]/70">
                {count}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenCreateFolder}
          aria-label="New folder"
          title="New folder"
          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full px-2.5 text-[var(--text-secondary)] transition-colors hover:bg-white/60 hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:hover:bg-white/10"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
