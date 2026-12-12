import { cn } from "@/lib/utils";
import { useId } from "react";

interface DotPatternProps {
  width?: number;
  height?: number;
  cr?: number;
  className?: string;
}

/** MagicUI 風格低調工程藍圖點陣背景 */
export function DotPattern({ width = 20, height = 20, cr = 1, className }: DotPatternProps) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full fill-zinc-600/25",
        className,
      )}
    >
      <defs>
        <pattern
          id={id}
          width={width}
          height={height}
          patternUnits="userSpaceOnUse"
          patternContentUnits="userSpaceOnUse"
        >
          <circle cx={cr} cy={cr} r={cr} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" strokeWidth={0} fill={`url(#${id})`} />
    </svg>
  );
}
