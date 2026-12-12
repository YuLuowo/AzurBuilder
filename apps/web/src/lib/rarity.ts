/**
 * 碧藍航線官方 / Wiki 稀有度配色樣式工具
 * N=灰 / R=藍 / SR=紫 / SSR=金 / UR=彩皮虹彩漸層
 */

export function getRarityFrameClass(rarity: number): string {
  switch (rarity) {
    case 6:
      return "ur-frame";
    case 5:
      return "border border-amber-400/70";
    case 4:
      return "border border-purple-400/65";
    case 3:
      return "border border-sky-400/60";
    default:
      return "border border-zinc-700";
  }
}

export function getRarityTextClass(rarity: number): string {
  switch (rarity) {
    case 6:
      return "ur-text font-bold";
    case 5:
      return "text-amber-300";
    case 4:
      return "text-purple-300";
    case 3:
      return "text-sky-300";
    default:
      return "text-zinc-400";
  }
}
