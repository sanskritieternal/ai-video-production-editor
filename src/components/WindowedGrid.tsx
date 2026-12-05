import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { visibleGridWindow, GRID_WINDOW_THRESHOLD } from '../services/gridWindow';

const scrollParent = (el: HTMLElement | null): HTMLElement | null => {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return node;
  }
  return null;
};

/**
 * A grid whose tiles are all the same height, of which only the rows near the visible part exist (padding keeps the scroll height).
 * Up to GRID_WINDOW_THRESHOLD items are rendered in full. The column count and the row height are read from the grid itself.
 */
function WindowedGrid<T>({ items, className, renderItem }: { items: T[]; className: string; renderItem: (item: T) => React.ReactNode }) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState({ columns: 4, rowHeight: 240, scrolledPast: 0, viewportHeight: 800 });
  const windowed = items.length > GRID_WINDOW_THRESHOLD;

  const measure = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const scroller = scrollParent(grid);
    const style = getComputedStyle(grid);
    const columns = Math.max(1, style.gridTemplateColumns.split(' ').filter(Boolean).length);
    // The row height is the distance between the tops of two tiles one row apart (tiles that are skipped off screen only have an estimated
    // height, so a single tile's own height would flip between the estimate and the real size).
    const kids = grid.children;
    const measured = kids.length > columns ? (kids[columns] as HTMLElement).offsetTop - (kids[0] as HTMLElement).offsetTop : 0;
    const gridTop = grid.getBoundingClientRect().top;
    const scrollerTop = scroller ? scroller.getBoundingClientRect().top : 0;
    const scrolledPast = Math.max(0, Math.round(scrollerTop - gridTop));
    const viewportHeight = scroller ? scroller.clientHeight : window.innerHeight;
    setView((previous) => {
      const rowHeight = measured > 40 && Math.abs(measured - previous.rowHeight) > 6 ? Math.round(measured) : previous.rowHeight;
      // A scroll of a few pixels does not change which rows exist: keep the old value so the page is not rendered for nothing.
      const scrollChanged = Math.abs(scrolledPast - previous.scrolledPast) >= Math.max(20, previous.rowHeight / 4);
      if (previous.columns === columns && previous.rowHeight === rowHeight && previous.viewportHeight === viewportHeight && !scrollChanged) return previous;
      return { columns, rowHeight, scrolledPast: scrollChanged ? scrolledPast : previous.scrolledPast, viewportHeight };
    });
  }, []);

  // Measured when the list changes and when the page scrolls or resizes, never on every render.
  useLayoutEffect(() => { if (windowed) measure(); }, [windowed, items.length, measure]);
  useEffect(() => {
    if (!windowed) return undefined;
    const grid = gridRef.current;
    const scroller = scrollParent(grid);
    let frame = 0;
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); }); };
    scroller?.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = typeof ResizeObserver === 'function' && scroller ? new ResizeObserver(schedule) : null;
    if (scroller) observer?.observe(scroller);
    schedule();
    return () => { scroller?.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); observer?.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, [windowed, measure]);

  const win = visibleGridWindow(items.length, view.columns, view.rowHeight, view.scrolledPast, view.viewportHeight);
  return (
    <div ref={gridRef} className={className} style={windowed ? { paddingTop: win.padTop, paddingBottom: win.padBottom } : undefined} data-windowed={windowed ? 'true' : undefined}>
      {items.slice(win.start, win.end).map(renderItem)}
    </div>
  );
}

export default WindowedGrid;
