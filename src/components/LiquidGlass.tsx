import React, { useCallback, useId, useRef, useState } from 'react';
import { useSettings } from '../context/SettingsContext';

/**
 * Shared hidden SVG refraction filter definition for Liquid Glass surfaces.
 * Uses subtle fractal displacement only on capable browsers while gracefully
 * falling back to backdrop-filter blur and inner specular borders.
 */
export const LiquidGlassFilterDefs: React.FC = () => {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      className="pointer-events-none fixed -top-full -left-full"
    >
      <defs>
        <filter
          id="snap-liquid-refraction"
          x="-15%"
          y="-15%"
          width="130%"
          height="130%"
          filterUnits="objectBoundingBox"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.018"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="2" result="softNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="softNoise"
            scale="10"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
};

interface LiquidGlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  elevated?: boolean;
  refract?: boolean;
}

/**
 * Selective Liquid Glass container for floating navigation bars, sheets,
 * and key chrome overlays. Automatically falls back when Liquid Glass is
 * disabled, in low-performance mode, or under reduced-transparency settings.
 */
export const LiquidGlassSurface: React.FC<LiquidGlassSurfaceProps> = ({
  children,
  className = '',
  elevated = false,
  refract = false,
  ...rest
}) => {
  const { effective } = useSettings();
  const useGlass = effective.canGlass;

  return (
    <div
      className={`relative overflow-hidden ${
        useGlass ? 'liquid-glass-surface' : 'liquid-glass-solid-fallback'
      } ${elevated ? 'shadow-xl' : ''} ${className}`}
      {...rest}
    >
      {useGlass && refract && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-35"
          style={{
            backdropFilter: 'blur(12px) saturate(180%)',
            WebkitBackdropFilter: 'blur(12px) saturate(180%)',
            filter: 'url(#snap-liquid-refraction)',
          }}
        />
      )}
      {useGlass && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent dark:via-white/35"
        />
      )}
      <div className="relative z-10 h-full w-full">{children}</div>
    </div>
  );
};

export interface LiquidGlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'glass' | 'primary' | 'danger';
  size?: 'sm' | 'md' | 'icon';
  children: React.ReactNode;
}

/**
 * Liquid Glass button with pointer-reactive specular highlight, accessible
 * focus ring, minimum 44px touch targets on mobile, and reduced-transparency fallback.
 */
export const LiquidGlassButton: React.FC<LiquidGlassButtonProps> = ({
  variant = 'glass',
  size = 'md',
  className = '',
  children,
  disabled,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const { effective } = useSettings();
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [sheen, setSheen] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });
  const gradId = useId();

  const handleMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerMove?.(e);
      if (!effective.canGlass || !effective.canAnimate || disabled) return;
      const el = btnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setSheen({ x, y, active: true });
    },
    [disabled, effective.canAnimate, effective.canGlass, onPointerMove]
  );

  const handleLeave = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerLeave?.(e);
      setSheen((prev) => ({ ...prev, active: false }));
    },
    [onPointerLeave]
  );

  const sizeClasses =
    size === 'icon'
      ? 'min-h-[44px] min-w-[44px] h-11 w-11 rounded-full p-0'
      : size === 'sm'
      ? 'min-h-[40px] px-4 py-2 text-xs rounded-full'
      : 'min-h-[44px] px-5 py-2.5 text-sm rounded-full';

  const variantClasses = (() => {
    if (variant === 'primary') {
      return effective.canGlass
        ? 'bg-violet-600/92 hover:bg-violet-600 text-white border border-white/25 backdrop-blur-md shadow-[0_8px_24px_rgba(124,58,237,0.28),inset_0_1px_0_rgba(255,255,255,0.42)]'
        : 'bg-violet-600 hover:bg-violet-700 text-white border border-transparent shadow-sm';
    }
    if (variant === 'danger') {
      return effective.canGlass
        ? 'bg-rose-600/90 hover:bg-rose-600 text-white border border-white/20 backdrop-blur-md shadow-[0_8px_22px_rgba(225,29,72,0.25),inset_0_1px_0_rgba(255,255,255,0.3)]'
        : 'bg-rose-600 hover:bg-rose-700 text-white border border-transparent shadow-sm';
    }
    return effective.canGlass
      ? 'liquid-glass-surface text-[var(--text-primary)] hover:border-slate-900/18 dark:hover:border-white/25'
      : 'liquid-glass-solid-fallback text-[var(--text-primary)] hover:bg-slate-100 dark:hover:bg-slate-800';
  })();

  return (
    <button
      ref={btnRef}
      type={rest.type ?? 'button'}
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      data-glass-id={gradId}
      className={`group relative inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap font-medium tracking-[-0.01em] transition-[transform,box-shadow,background-color,border-color,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 ${sizeClasses} ${variantClasses} ${className}`}
      {...rest}
    >
      {effective.canGlass && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: sheen.active ? 0.55 * effective.intensityScale : 0,
            background: `radial-gradient(circle at ${sheen.x}% ${sheen.y}%, rgba(255,255,255,0.65), transparent 62%)`,
          }}
        />
      )}
      {effective.canGlass && variant === 'glass' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/35"
        />
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
        {children}
      </span>
    </button>
  );
};
