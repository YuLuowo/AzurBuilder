import sharp from "sharp";

const TTF_USER_AGENT =
  "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1";

/**
 * 動態向 Google Fonts 請求僅包含卡片所需字元的 Noto Sans TC TTF 子集（約 15~30 KB），
 * 確保 Satori (next/og) 渲染繁體中文零缺字且回應極快。
 */
export async function loadNotoSansTcSubset(
  text: string,
  weight: 500 | 700 = 700,
): Promise<ArrayBuffer | null> {
  try {
    const uniqueChars = Array.from(new Set(text.replace(/\s+/g, ""))).join("");
    if (!uniqueChars) return null;

    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@${weight}&text=${encodeURIComponent(uniqueChars)}`;
    const cssRes = await fetch(cssUrl, {
      headers: { "User-Agent": TTF_USER_AGENT },
    });
    if (!cssRes.ok) return null;

    const css = await cssRes.text();
    const fontUrlMatch = css.match(
      /src:\s*url\(([^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/i,
    );
    const fontUrl = fontUrlMatch?.[1]?.replace(/['"]/g, "");
    if (!fontUrl) return null;

    const fontRes = await fetch(fontUrl);
    if (!fontRes.ok) return null;
    return await fontRes.arrayBuffer();
  } catch {
    return null;
  }
}

/**
 * 將 Cloudflare R2 上的 WebP 圖片即時轉為 PNG Data URI 供 Satori (next/og) 渲染
 */
export async function fetchImageAsPngDataUri(
  url: string | null | undefined,
  resize?: { width: number; height: number; fit?: "cover" | "contain" },
): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const raw = Buffer.from(await res.arrayBuffer());
    let pipeline = sharp(raw);
    if (resize) {
      pipeline = pipeline.resize({
        width: resize.width,
        height: resize.height,
        fit: resize.fit ?? "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      });
    }
    const pngBuffer = await pipeline.png({ compressionLevel: 6 }).toBuffer();
    return `data:image/png;base64,${pngBuffer.toString("base64")}`;
  } catch {
    return null;
  }
}
