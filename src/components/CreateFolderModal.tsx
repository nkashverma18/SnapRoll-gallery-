import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LiquidGlassButton, LiquidGlassSurface } from './LiquidGlass';

interface CreateFolderModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string) => void;
}

/**
 * Clean bottom-sheet / centered modal for creating a persistent local photo folder.
 */
export const CreateFolderModal: React.FC<CreateFolderModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) {
      setName('');
      setDescription('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed, description.trim() || 'Custom collection');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create new folder"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <LiquidGlassSurface
          elevated
          className="rounded-t-[28px] p-6 sm:rounded-[28px]"
        >
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-slate-900/15 dark:bg-white/20 sm:hidden" />

          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              New Folder
            </h2>
            <LiquidGlassButton
              size="icon"
              aria-label="Close modal"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </LiquidGlassButton>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="folder-name-input"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Folder Name
              </label>
              <input
                id="folder-name-input"
                type="text"
                autoFocus
                maxLength={32}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Street Studies"
                className="w-full rounded-2xl border border-slate-900/12 bg-white/80 px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/55 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-black/30"
              />
            </div>

            <div>
              <label
                htmlFor="folder-desc-input"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Description
              </label>
              <input
                id="folder-desc-input"
                type="text"
                maxLength={64}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional note about this album"
                className="w-full rounded-2xl border border-slate-900/12 bg-white/80 px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/55 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-black/30"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <LiquidGlassButton type="button" onClick={onClose}>
                Cancel
              </LiquidGlassButton>
              <LiquidGlassButton
                type="submit"
                variant="primary"
                disabled={!name.trim()}
              >
                Create Folder
              </LiquidGlassButton>
            </div>
          </form>
        </LiquidGlassSurface>
      </div>
    </div>
  );
};
