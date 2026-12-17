"use client";

import { useEffect, useRef } from "react";

/**
 * A figure that counts up from zero when it first appears, so a panel full of
 * numbers reads as having just arrived. The text is written straight to the
 * node on each frame: no re-render per frame. With reduced motion, or when
 * the value is zero, it shows the final figure at once.
 */
export default function RollingNumber({
  value,
  format,
  duration = 700,
  className,
}: {
  value: number;
  /** Turns the running value into text; defaults to the plain number. */
  format?: (value: number) => string;
  duration?: number;
  className?: string;
}) {
  const node = useRef<HTMLSpanElement>(null);
  const show = format ?? ((n: number) => String(Math.round(n)));
  const final = show(value);

  useEffect(() => {
    const el = node.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || value === 0) {
      el.textContent = final;
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      // Out-quart: fast at first, settling on the figure.
      const eased = 1 - Math.pow(1 - progress, 4);
      el.textContent = progress < 1 ? show(value * eased) : final;
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // show is rebuilt each render; the figure only restarts when the value does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return (
    <span ref={node} className={className}>
      {final}
    </span>
  );
}
