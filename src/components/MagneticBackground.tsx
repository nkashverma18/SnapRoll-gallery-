import React, { useEffect, useRef } from 'react';
import { useSettings } from '../context/SettingsContext';

interface FieldNode {
  bx: number;
  by: number;
  angle: number;
  currentAngle: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Lightweight, pointer-reactive magnetic field background rendered on a single
 * DPR-capped canvas. Uses sparse directional dipoles that align smoothly toward
 * pointer or touch proximity without interfering with scrolling or GPU budgets.
 */
export const MagneticBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { effective, theme } = useSettings();

  useEffect(() => {
    if (!effective.canMagneticBg) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let nodes: FieldNode[] = [];
    let rafId: number | null = null;
    let isHidden = document.hidden;

    const pointer = {
      x: -9999,
      y: -9999,
      active: false,
      idleTime: 0,
    };

    const buildGrid = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isMobile = width < 768;
      const spacing = isMobile ? 64 : 78;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;

      nodes = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * spacing + (r % 2 === 0 ? 0 : spacing * 0.5) - spacing * 0.25;
          const by = r * spacing - spacing * 0.25;
          const baseAngle = Math.sin(c * 0.45 + r * 0.35) * 0.35;
          nodes.push({
            bx,
            by,
            angle: baseAngle,
            currentAngle: baseAngle,
            offsetX: 0,
            offsetY: 0,
          });
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      pointer.idleTime = 0;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onVisibility = () => {
      isHidden = document.hidden;
    };

    const onResize = () => {
      buildGrid();
    };

    buildGrid();
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    const scale = effective.intensityScale;
    const isDark = theme === 'dark';
    const baseColor = isDark ? [148, 163, 184] : [15, 23, 42];
    const accentColor = isDark ? [96, 165, 250] : [10, 102, 255];

    const startTime = performance.now();

    const tick = (now: number) => {
      if (!isHidden) {
        const t = (now - startTime) * 0.00045;
        ctx.clearRect(0, 0, width, height);

        const radius = (width < 768 ? 190 : 260) * (0.7 + 0.3 * scale);
        const radiusSq = radius * radius;
        const maxPull = 12 * scale;

        if (!pointer.active) {
          pointer.idleTime += 1;
        }

        ctx.lineCap = 'round';

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const ambientAngle =
            n.angle + Math.sin(t + n.bx * 0.004 + n.by * 0.003) * 0.4 * scale;

          let targetAngle = ambientAngle;
          let targetX = 0;
          let targetY = 0;
          let influence = 0;

          if (pointer.active || pointer.idleTime < 90) {
            const dx = pointer.x - n.bx;
            const dy = pointer.y - n.by;
            const distSq = dx * dx + dy * dy;
            if (distSq < radiusSq && distSq > 4) {
              const dist = Math.sqrt(distSq);
              influence = (1 - dist / radius);
              influence = influence * influence;
              targetAngle = Math.atan2(dy, dx);
              const pull = influence * maxPull;
              targetX = (dx / dist) * pull;
              targetY = (dy / dist) * pull;
            }
          }

          // Shortest-angle smooth interpolation
          let diff = targetAngle - n.currentAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          n.currentAngle += diff * 0.09;
          n.offsetX += (targetX - n.offsetX) * 0.1;
          n.offsetY += (targetY - n.offsetY) * 0.1;

          const px = n.bx + n.offsetX;
          const py = n.by + n.offsetY;
          const halfLen = 5 + influence * 7 * scale;
          const cos = Math.cos(n.currentAngle) * halfLen;
          const sin = Math.sin(n.currentAngle) * halfLen;

          const r = Math.round(baseColor[0] + (accentColor[0] - baseColor[0]) * influence);
          const g = Math.round(baseColor[1] + (accentColor[1] - baseColor[1]) * influence);
          const b = Math.round(baseColor[2] + (accentColor[2] - baseColor[2]) * influence);
          const alpha = (isDark ? 0.1 : 0.085) + influence * (isDark ? 0.34 : 0.28) * scale;

          ctx.strokeStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
          ctx.lineWidth = 1 + influence * 0.65;
          ctx.beginPath();
          ctx.moveTo(px - cos, py - sin);
          ctx.lineTo(px + cos, py + sin);
          ctx.stroke();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [effective.canMagneticBg, effective.intensityScale, theme]);

  if (!effective.canMagneticBg) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 opacity-95"
    />
  );
};
