import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

interface UseSlowAutoSliderOptions {
  containerRef: RefObject<HTMLElement | null>;
  enabled?: boolean;
  /** Gentle glide speed in pixels per second (default: 24 px/s — serene, readable across desktop/tablet/mobile) */
  speedPxPerSec?: number;
  /** Optional dependency trigger (e.g. item count or active filter) */
  resetKey?: string | number;
}

export function useSlowAutoSlider({
  containerRef,
  enabled = true,
  speedPxPerSec = 24,
  resetKey,
}: UseSlowAutoSliderOptions) {
  const [userInteracted, setUserInteracted] = useState(false);
  const directionRef = useRef<1 | -1>(1);
  const pauseUntilRef = useRef<number>(0);
  const accumRef = useRef<number>(0);

  const stopAutoSlide = useCallback(() => {
    setUserInteracted((prev) => {
      if (prev) return prev;
      const el = containerRef.current;
      if (el) {
        // Restore natural CSS snap/smooth scrolling for manual control
        el.style.scrollSnapType = '';
        el.style.scrollBehavior = '';
      }
      return true;
    });
  }, [containerRef]);

  // Reset direction cleanly when the list resets (e.g. filter changes) without forcing restart if user interacted
  useEffect(() => {
    directionRef.current = 1;
    accumRef.current = 0;
    pauseUntilRef.current = performance.now() + 900;
  }, [resetKey]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled || userInteracted) {
      if (el) {
        el.style.scrollSnapType = '';
        el.style.scrollBehavior = '';
      }
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    // Listen directly for real user interaction to pause permanently for manual control
    const handleUserTouchOrWheel = () => {
      stopAutoSlide();
    };

    el.addEventListener('pointerdown', handleUserTouchOrWheel, { passive: true });
    el.addEventListener('touchstart', handleUserTouchOrWheel, { passive: true });
    el.addEventListener('wheel', handleUserTouchOrWheel, { passive: true });

    // Disable CSS snap & smooth behavior during gentle frame-by-frame rAF glide
    el.style.scrollSnapType = 'none';
    el.style.scrollBehavior = 'auto';

    let rafId = 0;
    let lastTs = performance.now();
    pauseUntilRef.current = lastTs + 800;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const node = containerRef.current;
      if (!node) return;

      const maxScroll = node.scrollWidth - node.clientWidth;
      if (maxScroll > 12 && now >= pauseUntilRef.current) {
        accumRef.current += speedPxPerSec * dt * directionRef.current;
        const step = Math.trunc(accumRef.current);
        if (step !== 0) {
          accumRef.current -= step;
          const nextLeft = node.scrollLeft + step;
          if (nextLeft >= maxScroll - 1) {
            node.scrollLeft = maxScroll;
            directionRef.current = -1;
            accumRef.current = 0;
            pauseUntilRef.current = now + 1100;
          } else if (nextLeft <= 0) {
            node.scrollLeft = 0;
            directionRef.current = 1;
            accumRef.current = 0;
            pauseUntilRef.current = now + 1100;
          } else {
            node.scrollLeft = nextLeft;
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('pointerdown', handleUserTouchOrWheel);
      el.removeEventListener('touchstart', handleUserTouchOrWheel);
      el.removeEventListener('wheel', handleUserTouchOrWheel);
      el.style.scrollSnapType = '';
      el.style.scrollBehavior = '';
    };
  }, [containerRef, enabled, speedPxPerSec, userInteracted, stopAutoSlide, resetKey]);

  const scrollByStep = useCallback(
    (direction: 'prev' | 'next', ratio = 0.72) => {
      stopAutoSlide();
      const el = containerRef.current;
      if (!el) return;
      const step = Math.max(280, Math.round(el.clientWidth * ratio));
      el.scrollBy({
        left: direction === 'next' ? step : -step,
        behavior: 'smooth',
      });
    },
    [containerRef, stopAutoSlide]
  );

  return {
    userInteracted,
    stopAutoSlide,
    scrollByStep,
  };
}
