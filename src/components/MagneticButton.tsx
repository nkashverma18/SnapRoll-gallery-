import React, { useEffect, useRef } from 'react';
import { springValue, styleEffect } from 'motion';
import { useSettings } from '../context/SettingsContext';

interface MagneticButtonProps {
  children: React.ReactNode;
  strength?: number;
  className?: string;
}

/**
 * Wraps high-priority interactive controls with restrained spring-based
 * pointer attraction powered by Motion's springValue + styleEffect.
 * Inert on touch devices, low-performance mode, or when disabled.
 */
export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  strength = 0.24,
  className = '',
}) => {
  const { effective } = useSettings();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const springsRef = useRef<{
    x: ReturnType<typeof springValue<number>>;
    y: ReturnType<typeof springValue<number>>;
  } | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || !effective.canMagneticBtn) return;

    const isFinePointer =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(pointer: fine)').matches;
    if (!isFinePointer) return;

    const x = springValue<number>(0, { stiffness: 260, damping: 20, mass: 0.9 });
    const y = springValue<number>(0, { stiffness: 260, damping: 20, mass: 0.9 });
    springsRef.current = { x, y };

    const cleanupEffect = styleEffect(el, { x, y });

    const maxOffset = 10 * effective.intensityScale;
    const effectiveStrength = strength * effective.intensityScale;

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = Math.max(-maxOffset, Math.min(maxOffset, (e.clientX - cx) * effectiveStrength));
      const dy = Math.max(-maxOffset, Math.min(maxOffset, (e.clientY - cy) * effectiveStrength));
      x.set(dx);
      y.set(dy);
    };

    const handleLeave = () => {
      x.set(0);
      y.set(0);
    };

    el.addEventListener('pointermove', handleMove);
    el.addEventListener('pointerleave', handleLeave);

    return () => {
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleLeave);
      cleanupEffect();
      el.style.transform = '';
      springsRef.current = null;
    };
  }, [effective.canMagneticBtn, effective.intensityScale, strength]);

  return (
    <div ref={wrapperRef} className={`inline-flex will-change-transform ${className}`}>
      {children}
    </div>
  );
};
