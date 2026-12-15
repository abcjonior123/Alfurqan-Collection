import { ArrowLeft, ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function FloatingScrollTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 280);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Scroll back to top"
      title="Back to top"
      className="fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-deep)] text-[#F5D68E] border-2 border-[#C28E2B] shadow-lg flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C28E2B] focus-visible:ring-offset-2"
    >
      <ArrowUp className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}

interface SmartBackBarProps {
  label: string;
  onBack: () => void;
  className?: string;
}

export function SmartBackBar({ label, onBack, className = '' }: SmartBackBarProps) {
  const [showFloating, setShowFloating] = useState(false);
  const lastYRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    lastYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;

    const handleScroll = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        const currY = window.scrollY;
        const delta = lastYRef.current - currY;

        if (currY < 130) {
          setShowFloating(false);
        } else if (delta > 18) {
          // Distinct upward scroll while scrolled down
          setShowFloating(true);
        } else if (delta < -18) {
          // Distinct downward scroll
          setShowFloating(false);
        }
        lastYRef.current = currY;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={onBack}
        className={`inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--primary)] hover:text-[var(--primary-deep)] mb-6 cursor-pointer ${className}`}
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>{label}</span>
      </button>

      {showFloating && (
        <div className="fixed top-5 left-4 sm:left-8 z-40 animate-in fade-in slide-in-from-top-2 duration-200">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--primary-deep)] backdrop-blur-md border border-[#C28E2B] rounded-full shadow-lg cursor-pointer transition-transform hover:-translate-y-0.5 active:scale-95"
          >
            <ArrowLeft className="w-4 h-4 text-[#F5D68E]" aria-hidden="true" />
            <span>{label}</span>
          </button>
        </div>
      )}
    </>
  );
}
