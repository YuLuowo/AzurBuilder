"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

export function HomeSearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/ships?q=${encodeURIComponent(trimmed)}` : "/ships");
  };

  return (
    <form onSubmit={handleSubmit} className="flex w-full max-w-xl items-center gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜尋台服艦娘名稱、英文代號或編號（例：企業、花園、信濃）"
          className="h-10 border-zinc-800 bg-zinc-950/90 pl-9 text-sm"
        />
      </div>
      <Button type="submit" size="lg" className="h-10 shrink-0 px-4">
        搜尋
        <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </form>
  );
}
