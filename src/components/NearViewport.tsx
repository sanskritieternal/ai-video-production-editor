import React, { useEffect, useRef, useState } from 'react';

type NearViewportProps = {
  children: React.ReactNode;
  /** The box keeps its place in the layout, so give it the size of what it will hold. */
  className?: string;
  /** How far outside the visible part the box still counts as near. */
  rootMargin?: string;
};

/**
 * Draws its children only while the box is near the visible part of its scroll area or of the page, and takes them away again when it
 * has scrolled far out of sight (APP-947).
 *
 * A list of project pictures and clips used to put one <img> or <video> in the page for every asset. Each picture is the full-size original
 * (about 2,700 px wide, 16 MB once decoded), shown as a thumbnail of 60 to 360 px, so a project with 200 assets held 2.7 GB of decoded pictures
 * on every page that listed them, and the browser only gave that memory back at its next garbage collection.
 */
export const NearViewport: React.FC<NearViewportProps> = ({ children, className = 'w-full h-full', rootMargin = '240px' }) => {
  const box = useRef<HTMLDivElement | null>(null);
  // Without IntersectionObserver (older shells, a test renderer) show everything, as before.
  const [near, setNear] = useState<boolean>(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const element = box.current;
    if (!element || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (latest) setNear(latest.isIntersecting);
    }, { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [rootMargin]);

  return <div ref={box} className={className}>{near ? children : null}</div>;
};

export default NearViewport;
