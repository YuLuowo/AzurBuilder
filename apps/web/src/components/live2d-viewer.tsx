"use client";

import { Button } from "@/components/ui/button";
import { fetchSkinVoices } from "@/lib/api";
import {
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface Live2dViewerProps {
  modelUrl: string;
  skinId: number;
  shipName: string;
  skinName: string;
  /** 容器高度 class（預設 h-[520px]） */
  heightClassName?: string;
  /** 是否顯示完整動作清單工具列（預設 true） */
  showMotionBar?: boolean;
}

interface PixiLive2dRuntime {
  Application: new (opts: Record<string, unknown>) => PixiAppLike;
  live2d: {
    Live2DModel: {
      from: (url: string, opts?: Record<string, unknown>) => Promise<Live2dModelLike>;
    };
    MotionPriority?: {
      NONE: number;
      IDLE: number;
      NORMAL: number;
      FORCE: number;
    };
    HitAreaFrames?: new () => PixiDisplayObjectLike & { visible: boolean };
  };
}

interface PixiAppLike {
  stage: {
    addChild: (child: unknown) => void;
    removeChild: (child: unknown) => void;
  };
  renderer: {
    resize: (width: number, height: number) => void;
  };
  destroy: (removeView?: boolean, stageOptions?: Record<string, unknown>) => void;
}

interface PixiDisplayObjectLike {
  visible?: boolean;
}

interface Live2dModelLike {
  width: number;
  height: number;
  x: number;
  y: number;
  anchor: { set: (x: number, y: number) => void };
  scale: { set: (s: number) => void; x: number; y: number };
  interactive: boolean;
  buttonMode: boolean;
  on: (event: string, fn: (...args: unknown[]) => void) => void;
  addChild: (child: unknown) => void;
  motion: (group: string, index?: number, priority?: number) => Promise<boolean> | undefined;
  destroy: (opts?: Record<string, unknown>) => void;
  internalModel?: {
    motionManager?: {
      definitions?: Record<string, unknown[]>;
      groups?: { idle?: string };
    };
  };
}

declare global {
  interface Window {
    Live2DCubismCore?: unknown;
    PIXI?: PixiLive2dRuntime;
  }
}

const SCRIPT_URLS = {
  cubismCore: "https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js",
  pixi: "https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js",
  live2dDisplay: "https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/cubism4.min.js",
  live2dExtra: "https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/extra.min.js",
};

let runtimePromise: Promise<PixiLive2dRuntime> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[data-l2d-src="${src}"]`);
    if (existing) {
      if (existing.getAttribute("data-loaded") === "true") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`載入失敗：${src}`)), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.setAttribute("data-l2d-src", src);
    script.onload = () => {
      script.setAttribute("data-loaded", "true");
      resolve();
    };
    script.onerror = () => reject(new Error(`無法載入 Live2D 執行環境：${src}`));
    document.head.appendChild(script);
  });
}

function ensureLive2dRuntime(): Promise<PixiLive2dRuntime> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("僅支援瀏覽器環境"));
  }
  if (window.PIXI?.live2d?.Live2DModel && window.Live2DCubismCore) {
    return Promise.resolve(window.PIXI);
  }
  if (!runtimePromise) {
    runtimePromise = (async () => {
      await loadScript(SCRIPT_URLS.cubismCore);
      await loadScript(SCRIPT_URLS.pixi);
      await loadScript(SCRIPT_URLS.live2dDisplay);
      try {
        await loadScript(SCRIPT_URLS.live2dExtra);
      } catch {
        // extra.min.js (HitAreaFrames) 屬選配，失敗不影響主模型渲染
      }
      if (!window.PIXI?.live2d?.Live2DModel) {
        throw new Error("Live2D SDK 初始化失敗");
      }
      return window.PIXI;
    })().catch((err) => {
      runtimePromise = null;
      throw err;
    });
  }
  return runtimePromise;
}

const MOTION_LABELS: Record<string, string> = {
  login: "登入",
  home: "回港",
  idle: "待機",
  main_1: "主畫面 1",
  main_2: "主畫面 2",
  main_3: "主畫面 3",
  touch_head: "摸頭",
  touch_body: "觸摸",
  touch_special: "特殊觸摸",
  touch_drag: "拖曳互動",
  wedding: "誓約",
  mail: "郵件",
  mission: "任務",
  complete: "任務完成",
  effect: "特效演出",
};

const MOTION_TO_VOICE_KEYS: Record<string, string[]> = {
  login: ["login"],
  home: ["home"],
  main_1: ["main_1"],
  main_2: ["main_2"],
  main_3: ["main_3"],
  touch_head: ["headtouch", "touch"],
  touch_body: ["touch"],
  touch_special: ["touch2"],
  wedding: ["propose"],
  mail: ["mail"],
  mission: ["mission"],
  complete: ["mission_complete"],
};

const MOTION_PRIORITY_ORDER = [
  "login",
  "home",
  "main_1",
  "main_2",
  "main_3",
  "touch_head",
  "touch_body",
  "touch_special",
  "wedding",
  "mail",
  "mission",
  "complete",
  "idle",
];

const BG_PRESETS = [
  { key: "studio", label: "暗黑攝影棚", className: "bg-[#09090b]" },
  {
    key: "port",
    label: "夜間港區",
    className: "bg-gradient-to-b from-[#0b1222] via-[#0e172a] to-[#090b12]",
  },
  {
    key: "ocean",
    label: "深海微光",
    className: "bg-gradient-to-b from-[#0a1929] via-[#0b1f33] to-[#07111c]",
  },
  {
    key: "light",
    label: "淺灰背板",
    className: "bg-gradient-to-b from-zinc-200 to-zinc-300",
  },
];

function cleanVoiceText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/\|nil$/gi, "").trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function Live2dViewer({
  modelUrl,
  skinId,
  shipName,
  skinName,
  heightClassName = "h-[520px]",
  showMotionBar = true,
}: Live2dViewerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const modelRef = useRef<Live2dModelLike | null>(null);
  const hitFramesRef = useRef<(PixiDisplayObjectLike & { visible: boolean }) | null>(null);
  const baseScaleRef = useRef(1);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    moved: false,
  });

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [motions, setMotions] = useState<string[]>([]);
  const [activeMotion, setActiveMotion] = useState<string | null>(null);
  const [zoomPct, setZoomPct] = useState(100);
  const [showHitAreas, setShowHitAreas] = useState(false);
  const [bgKey, setBgKey] = useState("port");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [voiceLines, setVoiceLines] = useState<Record<string, unknown>>({});
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const voiceLinesRef = useRef<Record<string, unknown>>({});
  voiceLinesRef.current = voiceLines;

  // 預載此換裝的台服繁體中文語音台詞，讓動作與台詞字幕同步
  useEffect(() => {
    let active = true;
    setVoiceLines({});
    setSubtitle(null);
    void fetchSkinVoices(skinId).then((data) => {
      if (!active || !data) return;
      const merged = { ...(data.lines ?? {}), ...(data.extraLines ?? {}) };
      setVoiceLines(merged);
      const loginLine = cleanVoiceText(merged.login) ?? cleanVoiceText(merged.main_1);
      if (loginLine) setSubtitle(loginLine);
    });
    return () => {
      active = false;
    };
  }, [skinId]);

  const showSubtitleForMotion = useCallback((motionKey: string) => {
    const lines = voiceLinesRef.current;
    const candidates = MOTION_TO_VOICE_KEYS[motionKey] ?? [motionKey];
    for (const key of candidates) {
      const text = cleanVoiceText(lines[key]);
      if (text) {
        setSubtitle(text);
        return;
      }
    }
  }, []);

  const applyTransform = useCallback(() => {
    const model = modelRef.current;
    const stage = stageRef.current;
    if (!model || !stage) return;
    const w = stage.clientWidth || 600;
    const h = stage.clientHeight || 500;
    const s = baseScaleRef.current * zoomRef.current;
    model.scale.set(s);
    model.x = w / 2 + panRef.current.x;
    model.y = h / 2 + panRef.current.y;
  }, []);

  const fitModelToStage = useCallback(() => {
    const model = modelRef.current;
    const stage = stageRef.current;
    if (!model || !stage) return;
    const w = stage.clientWidth || 600;
    const h = stage.clientHeight || 500;
    // 先取未縮放尺寸
    const curScale = model.scale.x || 1;
    const naturalW = model.width / curScale;
    const naturalH = model.height / curScale;
    if (naturalW > 0 && naturalH > 0) {
      baseScaleRef.current = Math.min(w / naturalW, h / naturalH) * 0.94;
    }
    applyTransform();
  }, [applyTransform]);

  const triggerMotion = useCallback(
    (motionKey: string) => {
      const model = modelRef.current;
      if (!model) return;
      const forcePriority = window.PIXI?.live2d?.MotionPriority?.FORCE ?? 3;
      setActiveMotion(motionKey);
      showSubtitleForMotion(motionKey);
      try {
        void model.motion(motionKey, 0, forcePriority);
      } catch {
        // ignore motion playback edge errors
      }
    },
    [showSubtitleForMotion],
  );

  // 初始化 PixiJS + 載入 Live2D 模型
  useEffect(() => {
    let cancelled = false;
    let app: PixiAppLike | null = null;
    let loadedModel: Live2dModelLike | null = null;
    let observer: ResizeObserver | null = null;

    setStatus("loading");
    setErrorMsg(null);
    setMotions([]);
    setActiveMotion(null);
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoomPct(100);

    const mount = async () => {
      try {
        const PIXI = await ensureLive2dRuntime();
        if (cancelled) return;

        const stage = stageRef.current;
        const canvas = canvasRef.current;
        if (!stage || !canvas) return;

        const width = Math.max(300, stage.clientWidth);
        const height = Math.max(300, stage.clientHeight);

        app = new PIXI.Application({
          view: canvas,
          width,
          height,
          transparent: true,
          backgroundAlpha: 0,
          antialias: true,
          autoDensity: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
        });

        loadedModel = await PIXI.live2d.Live2DModel.from(modelUrl, {
          autoInteract: true,
          autoUpdate: true,
        });

        if (cancelled) {
          loadedModel.destroy({ children: true, texture: true, baseTexture: true });
          app.destroy(false, { children: true, texture: true, baseTexture: true });
          return;
        }

        loadedModel.anchor.set(0.5, 0.5);
        loadedModel.interactive = true;
        loadedModel.buttonMode = true;
        app.stage.addChild(loadedModel);
        modelRef.current = loadedModel;

        // 選配：互動熱區外框（預設隱藏，使用者可切換顯示）
        if (PIXI.live2d.HitAreaFrames) {
          const frames = new PIXI.live2d.HitAreaFrames();
          frames.visible = false;
          loadedModel.addChild(frames);
          hitFramesRef.current = frames;
        }

        // 讀取所有可用動作清單
        const defs = loadedModel.internalModel?.motionManager?.definitions ?? {};
        const keys = Object.keys(defs).filter((k) => {
          const list = defs[k];
          return Array.isArray(list) && list.length > 0;
        });
        keys.sort((a, b) => {
          const ia = MOTION_PRIORITY_ORDER.indexOf(a);
          const ib = MOTION_PRIORITY_ORDER.indexOf(b);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return a.localeCompare(b);
        });
        setMotions(keys);

        // 設定預設待機動作
        if (loadedModel.internalModel?.motionManager?.groups && keys.includes("idle")) {
          loadedModel.internalModel.motionManager.groups.idle = "idle";
        }

        // 點擊 HitArea 觸發對應動作與台詞
        loadedModel.on("hit", (hitAreasRaw: unknown) => {
          const hitAreas = Array.isArray(hitAreasRaw) ? hitAreasRaw : [];
          const firstArea = typeof hitAreas[0] === "string" ? hitAreas[0] : null;
          if (firstArea && keys.includes(firstArea)) {
            triggerMotion(firstArea);
          }
        });

        fitModelToStage();

        // 初次進場播放登入動作（若無則待機）
        const initialMotion = keys.includes("login")
          ? "login"
          : keys.includes("idle")
            ? "idle"
            : (keys[0] ?? null);
        if (initialMotion) {
          setActiveMotion(initialMotion);
          showSubtitleForMotion(initialMotion);
          const forcePriority = PIXI.live2d.MotionPriority?.FORCE ?? 3;
          void loadedModel.motion(initialMotion, 0, forcePriority);
        }

        // 響應容器尺寸變化（包含全螢幕切換）
        observer = new ResizeObserver(() => {
          if (!app || !stageRef.current) return;
          const nw = Math.max(300, stageRef.current.clientWidth);
          const nh = Math.max(300, stageRef.current.clientHeight);
          app.renderer.resize(nw, nh);
          fitModelToStage();
        });
        observer.observe(stage);

        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : "Live2D 模型載入失敗，請稍後再試");
        setStatus("error");
      }
    };

    void mount();

    return () => {
      cancelled = true;
      observer?.disconnect();
      hitFramesRef.current = null;
      modelRef.current = null;
      try {
        loadedModel?.destroy({ children: true, texture: true, baseTexture: true });
      } catch {
        // ignore
      }
      try {
        app?.destroy(false, { children: true, texture: true, baseTexture: true });
      } catch {
        // ignore
      }
    };
  }, [modelUrl, fitModelToStage, triggerMotion, showSubtitleForMotion]);

  // 切換熱區外框顯示
  useEffect(() => {
    if (hitFramesRef.current) {
      hitFramesRef.current.visible = showHitAreas;
    }
  }, [showHitAreas]);

  // 監聽全螢幕狀態
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handleZoom = (delta: number) => {
    const next = Math.max(0.45, Math.min(2.6, zoomRef.current + delta));
    zoomRef.current = next;
    setZoomPct(Math.round(next * 100));
    applyTransform();
  };

  const handleResetView = () => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoomPct(100);
    fitModelToStage();
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (status !== "ready") return;
    e.preventDefault();
    handleZoom(e.deltaY < 0 ? 0.12 : -0.12);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (status !== "ready") return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: panRef.current.x,
      origY: panRef.current.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      panRef.current = {
        x: dragRef.current.origX + dx,
        y: dragRef.current.origY + dy,
      };
      applyTransform();
    }
  };

  const handlePointerUp = () => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    // 若使用者純點擊（非拖曳）且無專屬 HitArea 觸發，保底隨機輪播一個互動動作
    if (!wasMoved && status === "ready" && motions.length > 0 && !hitFramesRef.current) {
      const interactable = motions.filter((m) =>
        ["touch_head", "touch_body", "touch_special", "main_1", "main_2", "main_3"].includes(m),
      );
      const pool = interactable.length > 0 ? interactable : motions;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) triggerMotion(pick);
    }
  };

  const toggleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void wrapperRef.current.requestFullscreen();
    }
  };

  const bgClass = useMemo(
    () => BG_PRESETS.find((b) => b.key === bgKey)?.className ?? BG_PRESETS[1]!.className,
    [bgKey],
  );

  return (
    <div
      ref={wrapperRef}
      className="flex flex-col overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950"
    >
      {/* Top Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/90 bg-zinc-950/95 px-3 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded bg-amber-400/90 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950">
            LIVE2D
          </span>
          <span className="truncate font-medium text-zinc-100">
            {shipName} · {skinName}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {/* Background Preset Pills */}
          <div className="mr-1 hidden items-center gap-1 sm:flex">
            {BG_PRESETS.map((b) => (
              <button
                key={b.key}
                type="button"
                onClick={() => setBgKey(b.key)}
                className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                  bgKey === b.key
                    ? "border-zinc-400 bg-zinc-100 font-medium text-zinc-950"
                    : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setShowHitAreas((v) => !v)}
            title="切換顯示點擊熱區"
          >
            {showHitAreas ? (
              <Eye className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">熱區</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => handleZoom(-0.15)}
            title="縮小"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <span className="w-10 text-center font-mono text-[11px] text-zinc-400">{zoomPct}%</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={() => handleZoom(0.15)}
            title="放大"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={handleResetView}
            title="重設視角"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={toggleFullscreen}
            title={isFullscreen ? "退出全螢幕" : "全螢幕檢視"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* Interactive WebGL Stage */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          dragRef.current.active = false;
        }}
        className={`relative w-full select-none overflow-hidden ${isFullscreen ? "flex-1" : heightClassName} ${bgClass} cursor-grab active:cursor-grabbing`}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Loading Overlay */}
        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-zinc-950/75 backdrop-blur-xs">
            <Loader2 className="h-7 w-7 animate-spin text-amber-300" />
            <p className="text-xs font-medium text-zinc-200">正在載入 Live2D 模型與高解析材質...</p>
            <p className="text-[11px] text-zinc-500">材質檔約 5–12 MB，首次載入需數秒</p>
          </div>
        )}

        {/* Error Overlay */}
        {status === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-zinc-950/85 p-6 text-center">
            <p className="text-sm font-medium text-rose-300">Live2D 預覽載入失敗</p>
            <p className="max-w-md text-xs text-zinc-400">{errorMsg}</p>
          </div>
        )}

        {/* Hint Pill */}
        {status === "ready" && (
          <div className="pointer-events-none absolute top-2.5 left-3 rounded-full border border-zinc-800/80 bg-zinc-950/70 px-2.5 py-0.5 text-[10px] text-zinc-400 backdrop-blur-xs">
            移動游標視線跟隨 · 點擊角色互動 · 拖曳移動 · 滾輪縮放
          </div>
        )}

        {/* Synchronized TW Dialogue Subtitle */}
        {status === "ready" && subtitle && (
          <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex justify-center">
            <div className="max-w-2xl rounded-lg border border-zinc-700/70 bg-zinc-950/82 px-4 py-2 text-center text-xs leading-relaxed text-zinc-100 shadow-lg backdrop-blur-md">
              <span className="mr-1.5 font-semibold text-amber-300">{shipName}：</span>
              {subtitle}
            </div>
          </div>
        )}
      </div>

      {/* Motion Trigger Bar */}
      {showMotionBar && motions.length > 0 && (
        <div className="border-t border-zinc-800/90 bg-zinc-950/95 px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-zinc-500">
            <span>動作觸發（{motions.length} 組動畫）</span>
            {activeMotion && (
              <span className="font-mono text-amber-300">
                播放中：{MOTION_LABELS[activeMotion] ?? activeMotion}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {motions.map((m) => {
              const active = activeMotion === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => triggerMotion(m)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors ${
                    active
                      ? "border-amber-400/70 bg-amber-400/15 font-medium text-amber-200"
                      : "border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
                  }`}
                >
                  <Play className="h-2.5 w-2.5" />
                  {MOTION_LABELS[m] ?? m}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
