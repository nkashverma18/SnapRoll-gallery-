import React from 'react';
import { Images, ShieldCheck } from 'lucide-react';
import { LiquidGlassButton, LiquidGlassSurface } from './LiquidGlass';

interface StoragePermissionPromptProps {
  hasSavedHandle: boolean;
  isScanning: boolean;
  errorMessage?: string | null;
  onGrantAccess: () => void;
  onReconnectSaved: () => void;
  onContinueWithout: () => void;
}

/**
 * Clean single-tap permission card resembling a native mobile gallery
 * "Allow All File Access" prompt. Disappears permanently once granted.
 */
export const StoragePermissionPrompt: React.FC<StoragePermissionPromptProps> = ({
  hasSavedHandle,
  isScanning,
  errorMessage,
  onGrantAccess,
  onReconnectSaved,
  onContinueWithout,
}) => {
  return (
    <div className="mx-auto my-6 max-w-md">
      <LiquidGlassSurface elevated refract className="rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-600/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
            <Images className="h-7 w-7" />
          </div>

          <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {hasSavedHandle ? 'Restore Photo Access' : 'Allow All Photo Access'}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {hasSavedHandle
              ? 'Tap once to restore instant access to your device photos.'
              : 'Grant access once so Snap Gallery can automatically find and display your photos smoothly without lag.'}
          </p>

          <div className="mt-3 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span>Private &amp; on-device · Loads progressively</span>
          </div>

          {errorMessage && (
            <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMessage}
            </p>
          )}

          <div className="mt-6 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:justify-center">
            <LiquidGlassButton
              variant="primary"
              disabled={isScanning}
              onClick={hasSavedHandle ? onReconnectSaved : onGrantAccess}
              className="w-full sm:w-auto"
            >
              {isScanning ? 'Loading Photos...' : 'Allow All Access'}
            </LiquidGlassButton>

            {!hasSavedHandle && (
              <button
                type="button"
                onClick={onContinueWithout}
                className="min-h-[44px] cursor-pointer whitespace-nowrap px-4 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                Not Now
              </button>
            )}
          </div>
        </div>
      </LiquidGlassSurface>
    </div>
  );
};
