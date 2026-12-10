import { useEffect, useRef } from 'react';

interface SnowCanvasProps {
  intensity?: 'normal' | 'celebration';
}

interface Flake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  opacity: number;
  gold: boolean;
  swayPhase: number;
}

export function SnowCanvas({ intensity = 'normal' }: SnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isMobile = width < 768;
    const count = reducedMotion
      ? 24
      : intensity === 'celebration'
        ? isMobile
          ? 70
          : 120
        : isMobile
          ? 42
          : 78;

    const flakes: Flake[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.9 + Math.random() * (intensity === 'celebration' ? 2.6 : 2.1),
      speedY: 0.35 + Math.random() * (intensity === 'celebration' ? 1.05 : 0.75),
      speedX: (Math.random() - 0.5) * 0.35,
      opacity: 0.22 + Math.random() * 0.58,
      gold: idx % (intensity === 'celebration' ? 5 : 9) === 0,
      swayPhase: Math.random() * Math.PI * 2,
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let tick = 0;

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      tick += 0.012;

      for (const f of flakes) {
        if (!reducedMotion) {
          f.y += f.speedY;
          f.x += f.speedX + Math.sin(tick + f.swayPhase) * 0.25;

          if (f.y > height + 8) {
            f.y = -8;
            f.x = Math.random() * width;
          }
          if (f.x > width + 8) f.x = -8;
          if (f.x < -8) f.x = width + 8;
        }

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = f.gold
          ? `rgba(223, 192, 138, ${f.opacity * 0.85})`
          : `rgba(246, 242, 234, ${f.opacity})`;
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
