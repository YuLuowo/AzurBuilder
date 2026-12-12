"use client";

import { useEffect, useState } from "react";

interface NumberTickerProps {
  value: number;
  className?: string;
}

/** MagicUI 風格數字平滑滾動顯示（SSR 先出真實值以利 SEO） */
export function NumberTicker({ value, className }: NumberTickerProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (value <= 0) {
      setDisplay(0);
      return;
    }
    const duration = 420;
    const start = performance.now();
    const from = Math.floor(value * 0.72);
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className={className}>{display.toLocaleString("zh-TW")}</span>;
}
