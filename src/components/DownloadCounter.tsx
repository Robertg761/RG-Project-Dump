"use client";

import { animate } from "framer-motion";
import { Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function AnimatedNumber({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prevRef = useRef(value);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const from = prevRef.current;
    prevRef.current = value;

    if (from === value) {
      node.textContent = value.toLocaleString();
      return;
    }

    const controls = animate(from, value, {
      duration: 1.1,
      ease: "easeOut",
      onUpdate(current) {
        node.textContent = Math.round(current).toLocaleString();
      },
    });

    return () => controls.stop();
  }, [value]);

  return <span ref={ref}>{value.toLocaleString()}</span>;
}

export function DownloadCounter({
  repo,
  initialCount,
}: {
  repo: string;
  initialCount: number | null;
}) {
  const [count, setCount] = useState<number | null>(initialCount);

  useEffect(() => {
    let active = true;

    async function poll() {
      try {
        // Server route, not api.github.com directly: it uses the site's token
        // and one CDN-cached result serves everyone.
        const res = await fetch(`/api/downloads/${encodeURIComponent(repo)}/`, {
          cache: "no-store",
        });
        if (!res.ok) return;

        const data: unknown = await res.json();
        const next = (data as { total?: unknown } | null)?.total;
        // null means the upstream read failed — keep whatever we already have.
        if (typeof next !== "number" || !Number.isFinite(next) || next < 0) {
          return;
        }

        if (!active) return;
        setCount((current) => {
          // A zero from a degraded response must never wipe a known-good total.
          if (next === 0 && (current ?? 0) > 0) return current;
          return next;
        });
      } catch {
        // Keep the current value on network error.
      }
    }

    // When the server render came back without a count, fetch straight away so
    // the badge can still appear instead of staying hidden.
    const initialTimer = setTimeout(poll, initialCount === null ? 0 : 4000);
    const interval = setInterval(poll, 30 * 60 * 1000);

    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [repo, initialCount]);

  if (count === null) return null;

  return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm">
      <Download size={16} className="text-emerald-400" />
      <span className="text-white font-semibold">
        <AnimatedNumber value={count} />
      </span>
      <span className="text-white/70">Downloads</span>
      <span
        className="relative flex h-2 w-2 ml-1"
        title="Live — updates automatically"
      >
        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
    </div>
  );
}
