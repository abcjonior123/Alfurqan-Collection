import { useEffect, useRef, useState, type ReactNode } from 'react';

interface StickyHorizontalScrollProps {
  children: ReactNode;
  className?: string;
}

/**
 * Keeps horizontal table scrolling accessible from ANY vertical position on the page:
 * renders a synchronized `position: sticky; bottom: 0` horizontal scrollbar runner
 * docked to the bottom of the viewport while browsing wide tables, preventing users
 * from having to scroll down to the bottom of a 200-row table just to scroll horizontally.
 */
export default function StickyHorizontalScroll({
  children,
  className = '',
}: StickyHorizontalScrollProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const bottomBarRef = useRef<HTMLDivElement>(null);
  const [scrollWidth, setScrollWidth] = useState(0);
  const [needsScroll, setNeedsScroll] = useState(false);
  const syncingRef = useRef(false);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const measure = () => {
      const sw = el.scrollWidth;
      const cw = el.clientWidth;
      setScrollWidth(sw);
      setNeedsScroll(sw > cw + 8);
    };

    measure();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro) {
      ro.observe(el);
      if (el.firstElementChild) {
        ro.observe(el.firstElementChild);
      }
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [children]);

  const syncFrom = (source: HTMLDivElement | null) => {
    if (!source || syncingRef.current) return;
    syncingRef.current = true;
    const targetLeft = source.scrollLeft;
    const other = source === contentRef.current ? bottomBarRef.current : contentRef.current;
    if (other && Math.abs(other.scrollLeft - targetLeft) > 1) {
      other.scrollLeft = targetLeft;
    }
    requestAnimationFrame(() => {
      syncingRef.current = false;
    });
  };

  return (
    <div className={`relative ${className}`}>
      <div
        ref={contentRef}
        onScroll={() => syncFrom(contentRef.current)}
        className="overflow-x-auto no-scrollbar"
      >
        {children}
      </div>

      {needsScroll && (
        <div
          ref={bottomBarRef}
          onScroll={() => syncFrom(bottomBarRef.current)}
          aria-label="Sticky horizontal table scroll bar"
          title="Drag horizontally to scroll table columns"
          className="sticky bottom-2 z-30 overflow-x-auto overflow-y-hidden h-5 mx-1 mt-2 rounded-full bg-[#F5E7BC] border border-[#C28E2B] shadow-md gold-scrollbar"
        >
          <div style={{ width: `${scrollWidth}px`, height: '1px' }} />
        </div>
      )}
    </div>
  );
}
