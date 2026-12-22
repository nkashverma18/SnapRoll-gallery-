import React from 'react';
import { Download, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { LiquidGlassButton } from './LiquidGlass';

interface SettingsViewProps {
  totalPhotos: number;
  uploadedCount: number;
  folderCount: number;
  connectedFolderName: string | null;
  onConnectFolder: () => void;
  onDisconnectFolder: () => void;
  onClearUploads: () => void;
  onResetLibrary: () => void;
}

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}) => {
  return (
    <div
      className={`flex items-center justify-between gap-4 py-4 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className="block cursor-pointer text-sm font-medium text-[var(--text-primary)]"
        >
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed ${
          checked
            ? 'bg-[#0a66ff] dark:bg-blue-500'
            : 'bg-slate-900/15 dark:bg-white/18'
        }`}
      >
        <span
          className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            checked ? 'translate-x-6' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
};

/**
 * Full persistent Animation, Display, and Local Storage settings panel.
 * Every control maps directly to live state persisted in localStorage.
 */
export const SettingsView: React.FC<SettingsViewProps> = ({
  totalPhotos,
  uploadedCount,
  folderCount,
  connectedFolderName,
  onConnectFolder,
  onDisconnectFolder,
  onClearUploads,
  onResetLibrary,
}) => {
  const { settings, effective, theme, setTheme, updateSetting, resetSettings } =
    useSettings();

  const motionDisabled =
    !settings.masterEnabled ||
    (settings.respectSystemReducedMotion && effective.systemReducedMotion);

  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Customize motion physics, glass refraction, and local library storage. All changes save automatically on this device.
          </p>
        </div>

        <LiquidGlassButton size="sm" onClick={resetSettings}>
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Defaults</span>
        </LiquidGlassButton>
      </div>

      {/* Appearance */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-900/[0.08] pb-3 dark:border-white/[0.1]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Appearance
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex min-h-[56px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
              theme === 'light'
                ? 'border-[#0a66ff] bg-[#0a66ff]/[0.08] text-[#0a66ff]'
                : 'border-slate-900/10 bg-white/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/10 dark:bg-white/[0.03]'
            }`}
          >
            <Sun className="h-4 w-4" />
            <span>Light</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex min-h-[56px] cursor-pointer items-center justify-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
              theme === 'dark'
                ? 'border-blue-500 bg-blue-500/15 text-blue-400'
                : 'border-slate-900/10 bg-white/60 text-[var(--text-secondary)] hover:text-[var(--text-primary)] dark:border-white/10 dark:bg-white/[0.03]'
            }`}
          >
            <Moon className="h-4 w-4" />
            <span>Dark</span>
          </button>
        </div>
      </section>

      {/* Motion & Effects */}
      <section>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-900/[0.08] pb-3 dark:border-white/[0.1]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Animation Settings
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            System reduced motion: {effective.systemReducedMotion ? 'Enabled' : 'Off'}
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            Reduced transparency: {effective.systemReducedTransparency ? 'Enabled' : 'Off'}
          </p>
        </div>

        <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.08]">
          <ToggleRow
            id="setting-master"
            label="Enable all animations"
            description="Master toggle for all decorative and interactive motion across the gallery."
            checked={settings.masterEnabled}
            onChange={(val) => updateSetting('masterEnabled', val)}
          />

          <ToggleRow
            id="setting-system-motion"
            label="Respect device reduced motion"
            description="Automatically pause decorative animations when the OS prefers reduced motion."
            checked={settings.respectSystemReducedMotion}
            onChange={(val) => updateSetting('respectSystemReducedMotion', val)}
          />

          <ToggleRow
            id="setting-low-perf"
            label="Low-performance mode"
            description="Disables live canvas fields, blur refraction, and continuous orbit loops for battery savings."
            checked={settings.lowPerformanceMode}
            onChange={(val) => updateSetting('lowPerformanceMode', val)}
          />

          <ToggleRow
            id="setting-glass"
            label="Liquid glass effects"
            description="Translucent refraction, highlights, and depth on navigation and primary controls."
            checked={settings.liquidGlassEnabled}
            disabled={settings.lowPerformanceMode || effective.systemReducedTransparency}
            onChange={(val) => updateSetting('liquidGlassEnabled', val)}
          />

          <ToggleRow
            id="setting-mag-bg"
            label="Magnetic background field"
            description="Subtle directional field lines that react gently to pointer and touch proximity."
            checked={settings.magneticBackgroundEnabled}
            disabled={motionDisabled || settings.lowPerformanceMode}
            onChange={(val) => updateSetting('magneticBackgroundEnabled', val)}
          />

          <ToggleRow
            id="setting-mag-btn"
            label="Magnetic button interactions"
            description="Restrained spring attraction toward pointer on key action buttons (desktop pointers)."
            checked={settings.magneticButtonsEnabled}
            disabled={motionDisabled || settings.lowPerformanceMode}
            onChange={(val) => updateSetting('magneticButtonsEnabled', val)}
          />

          <ToggleRow
            id="setting-spring-drag"
            label="Spring drag animations"
            description="Long-press any photo in Grid view to pull it with spring physics before releasing back."
            checked={settings.springDragEnabled}
            disabled={motionDisabled}
            onChange={(val) => updateSetting('springDragEnabled', val)}
          />

          <ToggleRow
            id="setting-orbit"
            label="Circular image animation"
            description="Smooth looping orbital showcase using your current local gallery photographs."
            checked={settings.circularOrbitEnabled}
            disabled={motionDisabled || settings.lowPerformanceMode}
            onChange={(val) => updateSetting('circularOrbitEnabled', val)}
          />

          {/* Intensity Slider */}
          <div className={`py-5 ${motionDisabled ? 'opacity-50' : ''}`}>
            <div className="mb-3 flex items-center justify-between gap-4">
              <label
                htmlFor="setting-intensity"
                className="text-sm font-medium text-[var(--text-primary)]"
              >
                Animation intensity
              </label>
              <span className="font-tabular text-xs font-medium text-[var(--text-secondary)]">
                {settings.intensity}%
              </span>
            </div>
            <input
              id="setting-intensity"
              type="range"
              min={30}
              max={100}
              step={5}
              value={settings.intensity}
              disabled={motionDisabled}
              onChange={(e) => updateSetting('intensity', Number(e.target.value))}
              className="gallery-slider w-full"
            />
            <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Subtle</span>
              <span>Balanced</span>
              <span>Expressive</span>
            </div>
          </div>
        </div>
      </section>

      {/* Local Storage Summary */}
      <section className="space-y-4">
        <div className="border-b border-slate-900/[0.08] pb-3 dark:border-white/[0.1]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Local Storage
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--text-secondary)]">
          <span>
            <strong className="font-tabular font-semibold text-[var(--text-primary)]">
              {totalPhotos}
            </strong>{' '}
            photos
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-tabular font-semibold text-[var(--text-primary)]">
              {uploadedCount}
            </strong>{' '}
            local files
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-tabular font-semibold text-[var(--text-primary)]">
              {folderCount}
            </strong>{' '}
            folders
          </span>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Connected folder:{' '}
          <span className="font-medium text-[var(--text-primary)]">
            {connectedFolderName || 'None connected'}
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <LiquidGlassButton variant="primary" size="sm" onClick={onConnectFolder}>
            <span>{connectedFolderName ? 'Change Local Folder' : 'Allow Local Folder'}</span>
          </LiquidGlassButton>

          {connectedFolderName && (
            <LiquidGlassButton size="sm" onClick={onDisconnectFolder}>
              <span>Disconnect Folder</span>
            </LiquidGlassButton>
          )}

          <LiquidGlassButton
            size="sm"
            onClick={onClearUploads}
            disabled={uploadedCount === 0}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Local Files</span>
          </LiquidGlassButton>

          <LiquidGlassButton size="sm" onClick={onResetLibrary}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restore Default Library</span>
          </LiquidGlassButton>
        </div>
      </section>

      {/* Export / Download ZIPs */}
      <section className="space-y-4">
        <div className="border-b border-slate-900/[0.08] pb-3 dark:border-white/[0.1]">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Download ZIP
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Download the native Android Studio Kotlin project (with AndroidManifest.xml and MediaStore), the APK-ready static build, or the web source code.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="./downloads/snap-gallery-android-kotlin.zip"
            download="snap-gallery-android-kotlin.zip"
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full border border-white/25 bg-violet-600/92 px-4 py-2 text-xs font-medium text-white shadow-[0_8px_24px_rgba(124,58,237,0.28)] backdrop-blur-md transition-colors hover:bg-violet-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Android Kotlin ZIP</span>
          </a>

          <a
            href="./downloads/snap-gallery-apk-ready.zip"
            download="snap-gallery-apk-ready.zip"
            className="liquid-glass-surface inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-slate-900/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:hover:border-white/25"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Web APK-Ready ZIP</span>
          </a>

          <a
            href="./downloads/snap-gallery-github-source.zip"
            download="snap-gallery-github-source.zip"
            className="liquid-glass-surface inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-slate-900/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:hover:border-white/25"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Web Source ZIP</span>
          </a>
        </div>
      </section>
    </div>
  );
};
