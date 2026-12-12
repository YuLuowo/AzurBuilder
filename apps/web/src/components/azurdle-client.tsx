"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  ARMOR_TYPE_MAP,
  HULL_TYPE_FALLBACK_MAP,
  RARITY_MAP,
  type ShipListItem,
  getNationalityName,
} from "@azurbuilder/core";
import { Check, Copy, RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface Props {
  allShips: ShipListItem[];
}

function getTaipeiDateKey(): string {
  const now = new Date();
  const utc8 = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return utc8.toISOString().slice(0, 10);
}

function seededIndex(seedStr: string, length: number): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % Math.max(1, length);
}

interface DailyStorage {
  date: string;
  guessIds: number[];
  solved: boolean;
  streak: number;
  lastWonDate: string | null;
}

const STORAGE_KEY = "azurbuilder_azurdle_v1";

export function AzurdleClient({ allShips }: Props) {
  const [dateKey] = useState(() => getTaipeiDateKey());
  const [mode, setMode] = useState<"daily" | "practice">("daily");
  const [practiceTarget, setPracticeTarget] = useState<ShipListItem | null>(null);

  const [dailyGuesses, setDailyGuesses] = useState<number[]>([]);
  const [practiceGuesses, setPracticeGuesses] = useState<number[]>([]);
  const [streak, setStreak] = useState(0);
  const [lastWonDate, setLastWonDate] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [showHint, setShowHint] = useState(false);

  // 每日題目優先選取一般／科研本家艦船（排除冷門聯動），練習模式涵蓋全部艦船
  const dailyPool = useMemo(() => {
    const standard = allShips.filter((s) => s.handbookType === 0 || s.handbookType === 2);
    return standard.length > 0 ? standard : allShips;
  }, [allShips]);

  const shipById = useMemo(() => {
    return new Map(allShips.map((s) => [s.groupId, s]));
  }, [allShips]);

  const dailyTarget = useMemo(() => {
    if (dailyPool.length === 0) return null;
    const idx = seededIndex(`azurdle-tw-${dateKey}`, dailyPool.length);
    return dailyPool[idx] ?? null;
  }, [dailyPool, dateKey]);

  // 載入 localStorage 每日紀錄
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as DailyStorage;
      setStreak(saved.streak ?? 0);
      setLastWonDate(saved.lastWonDate ?? null);
      if (saved.date === dateKey && Array.isArray(saved.guessIds)) {
        setDailyGuesses(saved.guessIds);
      }
    } catch {
      // ignore
    }
  }, [dateKey]);

  const activeTarget = mode === "daily" ? dailyTarget : practiceTarget;
  const activeGuessIds = mode === "daily" ? dailyGuesses : practiceGuesses;

  const solved = Boolean(activeTarget && activeGuessIds.includes(activeTarget.groupId));

  const guessedShips = useMemo(() => {
    return activeGuessIds
      .map((id) => shipById.get(id))
      .filter((s): s is ShipListItem => Boolean(s))
      .reverse();
  }, [activeGuessIds, shipById]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || solved) return [];
    return allShips
      .filter((s) => {
        if (activeGuessIds.includes(s.groupId)) return false;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.englishName?.toLowerCase().includes(q) ?? false) ||
          String(s.indexId).includes(q)
        );
      })
      .slice(0, 8);
  }, [allShips, query, activeGuessIds, solved]);

  const submitGuess = (ship: ShipListItem) => {
    if (!activeTarget || solved || activeGuessIds.includes(ship.groupId)) return;
    const nextIds = [...activeGuessIds, ship.groupId];
    setQuery("");

    if (mode === "daily") {
      setDailyGuesses(nextIds);
      const isWin = ship.groupId === activeTarget.groupId;
      let nextStreak = streak;
      let nextLastWon = lastWonDate;
      if (isWin && lastWonDate !== dateKey) {
        nextStreak = streak + 1;
        nextLastWon = dateKey;
        setStreak(nextStreak);
        setLastWonDate(nextLastWon);
      }
      try {
        const record: DailyStorage = {
          date: dateKey,
          guessIds: nextIds,
          solved: isWin,
          streak: nextStreak,
          lastWonDate: nextLastWon,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
      } catch {
        // ignore
      }
    } else {
      setPracticeGuesses(nextIds);
    }
  };

  const startPractice = () => {
    if (allShips.length === 0) return;
    const randomShip = allShips[Math.floor(Math.random() * allShips.length)] ?? allShips[0]!;
    setPracticeTarget(randomShip);
    setPracticeGuesses([]);
    setShowHint(false);
    setMode("practice");
  };

  const handleCopyShare = () => {
    if (!activeTarget) return;
    const header =
      mode === "daily"
        ? `AzurBuilder 每日猜艦娘 ${dateKey} — ${activeGuessIds.length} 次命中！`
        : `AzurBuilder 猜艦娘練習 — ${activeGuessIds.length} 次命中！`;

    const lines = activeGuessIds.map((id) => {
      const g = shipById.get(id);
      if (!g) return "";
      const c1 = g.nationality === activeTarget.nationality ? "🟩" : "⬜";
      const c2 = g.hullType === activeTarget.hullType ? "🟩" : "⬜";
      const c3 =
        g.rarity === activeTarget.rarity ? "🟩" : g.rarity < activeTarget.rarity ? "🔼" : "🔽";
      const c4 = g.armorType === activeTarget.armorType ? "🟩" : "⬜";
      const c5 = g.hasRetrofit === activeTarget.hasRetrofit ? "🟩" : "⬜";
      const c6 =
        g.indexId === activeTarget.indexId ? "🟩" : g.indexId < activeTarget.indexId ? "🔼" : "🔽";
      return `${c1}${c2}${c3}${c4}${c5}${c6}`;
    });

    const text = [header, ...lines, "https://azurbuilder.com/games/azurdle"].join("\n");
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!activeTarget) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400">
        艦船題庫載入失敗，請重新整理頁面。
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Mode & Stats Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === "daily" ? "default" : "outline"}
            onClick={() => {
              setMode("daily");
              setShowHint(false);
            }}
          >
            每日挑戰 ({dateKey})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "practice" ? "default" : "outline"}
            onClick={startPractice}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {mode === "practice" ? "換一題練習" : "無限練習模式"}
          </Button>
        </div>

        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <span>
            已猜次數：<strong className="font-mono text-zinc-100">{activeGuessIds.length}</strong>
          </span>
          {mode === "daily" && (
            <span>
              每日連勝：<strong className="font-mono text-amber-300">{streak}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Win Banner */}
      {solved && (
        <Card className="border-emerald-500/40 bg-emerald-950/20">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-md bg-zinc-950 ${getRarityFrameClass(activeTarget.rarity)}`}
              >
                {getAssetUrl(activeTarget.iconPath) && (
                  <img
                    src={getAssetUrl(activeTarget.iconPath) ?? ""}
                    alt={activeTarget.name}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div>
                <div className="text-xs font-medium text-emerald-300">
                  恭喜答對！共使用 {activeGuessIds.length} 次猜測
                </div>
                <div className={`text-lg font-bold ${getRarityTextClass(activeTarget.rarity)}`}>
                  {activeTarget.name}
                </div>
                <div className="text-xs text-zinc-400">
                  {getNationalityName(activeTarget.nationality)} ·{" "}
                  {HULL_TYPE_FALLBACK_MAP[activeTarget.hullType]?.nameTw} · No.
                  {activeTarget.indexId}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={handleCopyShare}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "已複製無雷戰績！" : "複製戰績分享"}
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href={`/ships/${activeTarget.groupId}`}>查看艦船圖鑑</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search & Guess Input */}
      {!solved && (
        <Card className="border-zinc-800 bg-zinc-900/60">
          <CardContent className="space-y-3 p-4">
            <div className="relative">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && suggestions[0]) {
                    e.preventDefault();
                    submitGuess(suggestions[0]);
                  }
                }}
                placeholder="輸入台服艦船名稱開始猜測（例：企業、拉菲、赤城、俾斯麥、紐澤西）..."
                className="h-10 bg-zinc-950 text-sm"
              />
              {suggestions.length > 0 && (
                <div className="absolute right-0 left-0 z-20 mt-1 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 shadow-xl">
                  {suggestions.map((ship) => {
                    const icon = getAssetUrl(ship.iconPath);
                    return (
                      <button
                        key={ship.groupId}
                        type="button"
                        onClick={() => submitGuess(ship)}
                        className="flex w-full items-center gap-2.5 border-b border-zinc-800/70 px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-zinc-900"
                      >
                        <div
                          className={`h-8 w-8 shrink-0 overflow-hidden rounded bg-zinc-900 ${getRarityFrameClass(ship.rarity)}`}
                        >
                          {icon && (
                            <img
                              src={icon}
                              alt={ship.name}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-medium ${getRarityTextClass(ship.rarity)}`}>
                            {ship.name}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            {getNationalityName(ship.nationality)} ·{" "}
                            {HULL_TYPE_FALLBACK_MAP[ship.hullType]?.nameTw} ·{" "}
                            {RARITY_MAP[ship.rarity]?.shortCode}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-zinc-600">#{ship.indexId}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {activeGuessIds.length >= 5 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {showHint ? (
                  <div className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                    提示：目標船名首字為「<strong>{activeTarget.name.slice(0, 1)}</strong>」
                    {activeTarget.englishName
                      ? `，英文代號首字母「${activeTarget.englishName.slice(0, 1)}」`
                      : ""}
                    ，共 {activeTarget.name.length} 字。
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-amber-300"
                    onClick={() => setShowHint(true)}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    猜滿 5 次了，解鎖首字提示
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Guess History Table */}
      <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/40">
        <table className="w-full min-w-[640px] border-collapse text-center text-xs">
          <thead>
            <tr className="border-b border-zinc-800 bg-zinc-950/80 text-zinc-400">
              <th className="px-3 py-2.5 text-left">艦船</th>
              <th className="px-3 py-2.5">陣營</th>
              <th className="px-3 py-2.5">艦種</th>
              <th className="px-3 py-2.5">稀有度</th>
              <th className="px-3 py-2.5">裝甲</th>
              <th className="px-3 py-2.5">改造</th>
              <th className="px-3 py-2.5">圖鑑編號</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {guessedShips.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-zinc-500">
                  還沒有任何猜測紀錄——在上方搜尋並選擇第一艘艦船開始推理吧！
                </td>
              </tr>
            ) : (
              guessedShips.map((g) => {
                const icon = getAssetUrl(g.iconPath);
                const nationMatch = g.nationality === activeTarget.nationality;
                const hullMatch = g.hullType === activeTarget.hullType;
                const rarityMatch = g.rarity === activeTarget.rarity;
                const armorMatch = g.armorType === activeTarget.armorType;
                const retroMatch = g.hasRetrofit === activeTarget.hasRetrofit;
                const indexMatch = g.indexId === activeTarget.indexId;

                const cellCls = (ok: boolean) =>
                  ok
                    ? "bg-emerald-500/20 text-emerald-200 font-semibold border border-emerald-500/30"
                    : "bg-zinc-900/80 text-zinc-400 border border-zinc-800";

                return (
                  <tr key={g.groupId}>
                    <td className="px-3 py-2 text-left">
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-9 w-9 shrink-0 overflow-hidden rounded bg-zinc-950 ${getRarityFrameClass(g.rarity)}`}
                        >
                          {icon && (
                            <img src={icon} alt={g.name} className="h-full w-full object-cover" />
                          )}
                        </div>
                        <span className={`font-medium ${getRarityTextClass(g.rarity)}`}>
                          {g.name}
                        </span>
                      </div>
                    </td>
                    <td className="p-1.5">
                      <div className={`rounded px-2 py-2 ${cellCls(nationMatch)}`}>
                        {getNationalityName(g.nationality)}
                      </div>
                    </td>
                    <td className="p-1.5">
                      <div className={`rounded px-2 py-2 ${cellCls(hullMatch)}`}>
                        {HULL_TYPE_FALLBACK_MAP[g.hullType]?.nameTw}
                      </div>
                    </td>
                    <td className="p-1.5">
                      <div className={`rounded px-2 py-2 ${cellCls(rarityMatch)}`}>
                        {RARITY_MAP[g.rarity]?.shortCode}
                        {!rarityMatch && (
                          <span className="ml-1 font-bold text-amber-300">
                            {g.rarity < activeTarget.rarity ? "↑" : "↓"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-1.5">
                      <div className={`rounded px-2 py-2 ${cellCls(armorMatch)}`}>
                        {ARMOR_TYPE_MAP[g.armorType]?.shortCode}
                      </div>
                    </td>
                    <td className="p-1.5">
                      <div className={`rounded px-2 py-2 ${cellCls(retroMatch)}`}>
                        {g.hasRetrofit ? "可改造" : "無改造"}
                      </div>
                    </td>
                    <td className="p-1.5">
                      <div className={`rounded px-2 py-2 font-mono ${cellCls(indexMatch)}`}>
                        #{g.indexId}
                        {!indexMatch && (
                          <span className="ml-1 font-bold text-amber-300">
                            {g.indexId < activeTarget.indexId ? "↑" : "↓"}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-zinc-500">
        <span className="flex items-center gap-1.5">
          <Badge className="bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/20">綠格</Badge>
          完全吻合
        </span>
        <span className="flex items-center gap-1.5">
          <Badge variant="secondary">↑ / ↓</Badge>
          目標的稀有度或圖鑑編號更高（↑）或更低（↓）
        </span>
      </div>
    </div>
  );
}
