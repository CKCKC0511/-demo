"use client";

import { useEffect, useState } from "react";

interface Props {
  startedAt: number; // 生成开始时间戳（Date.now()）
  elapsedMs?: number; // 完成后传入固定用时；未传则实时计时
}

function fmt(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export default function GenTimer({ startedAt, elapsedMs }: Props) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (elapsedMs !== undefined) return; // 已结束，不再计时
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, [elapsedMs]);

  const ms = elapsedMs !== undefined ? elapsedMs : Math.max(0, now - startedAt);
  const done = elapsedMs !== undefined;

  return (
    <span className={`gen-timer${done ? " done" : ""}`}>
      {done ? `用时 ${fmt(ms)}` : `${fmt(ms)}`}
    </span>
  );
}
