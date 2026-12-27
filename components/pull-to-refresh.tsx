"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, Loader2, RefreshCw } from "lucide-react";

const THRESHOLD_PX = 56;
const MAX_PULL_PX = 96;

export default function PullToRefresh({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const [pullY, setPullY] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function triggerRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setPullY(THRESHOLD_PX);
    try {
      window.dispatchEvent(new CustomEvent("ks-pull-refresh"));
      router.refresh();
      await new Promise((r) => setTimeout(r, 650));
    } finally {
      setRefreshing(false);
      setPullY(0);
    }
  }

  function isInteractiveTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(
      target.closest("input, textarea, select, option, button, a, label, [role='button']")
    );
  }

  function handleTouchStart(e: React.TouchEvent) {
    const el = containerRef.current;
    if (!el || refreshing || el.scrollTop > 2) return;
    if (e.touches.length !== 1) return;
    startYRef.current = e.touches[0].clientY;
    pullingRef.current = true;
    setIsPulling(true);
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!pullingRef.current || startYRef.current === null || refreshing) return;
    const el = containerRef.current;
    if (!el || el.scrollTop > 2) {
      pullingRef.current = false;
      setIsPulling(false);
      setPullY(0);
      return;
    }
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) {
      setPullY(Math.min(MAX_PULL_PX, delta * 0.45));
    } else {
      setPullY(0);
    }
  }

  function handleTouchEnd() {
    if (!pullingRef.current) return;
    pullingRef.current = false;
    setIsPulling(false);
    startYRef.current = null;
    if (pullY >= THRESHOLD_PX) {
      void triggerRefresh();
    } else {
      setPullY(0);
    }
  }

  function handlePointerDown(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || e.button !== 0 || refreshing) return;
    const el = containerRef.current;
    if (!el || el.scrollTop > 2 || isInteractiveTarget(e.target)) return;
    startYRef.current = e.clientY;
    pullingRef.current = true;
    setIsPulling(true);
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || !pullingRef.current || startYRef.current === null || refreshing) {
      return;
    }
    const delta = e.clientY - startYRef.current;
    if (delta > 10) {
      setPullY(Math.min(MAX_PULL_PX, (delta - 10) * 0.45));
    } else {
      setPullY(0);
    }
  }

  function handlePointerEnd(e: React.PointerEvent) {
    if (e.pointerType !== "mouse" || !pullingRef.current) return;
    pullingRef.current = false;
    setIsPulling(false);
    startYRef.current = null;
    if (pullY >= THRESHOLD_PX) {
      void triggerRefresh();
    } else {
      setPullY(0);
    }
  }

  const ready = pullY >= THRESHOLD_PX;

  return (
    <main
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className={className}
    >
      {pullY > 6 || refreshing ? (
        <div
          className="mb-3 flex justify-center transition-all duration-150"
          style={{ height: Math.max(refreshing ? 40 : 0, Math.min(46, pullY * 0.6)) }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-[#166534] shadow-sm">
            {refreshing ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Refreshing...</span>
              </>
            ) : ready ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 text-[#D98024]" />
                <span>Release to refresh</span>
              </>
            ) : (
              <>
                <ArrowDown className="h-3.5 w-3.5" />
                <span>Drag down to refresh</span>
              </>
            )}
          </div>
        </div>
      ) : null}

      <div
        style={{
          transform: pullY > 0 && !refreshing ? `translateY(${Math.min(28, pullY * 0.35)}px)` : undefined,
          transition: isPulling ? "none" : "transform 180ms ease-out",
        }}
      >
        {children}
      </div>
    </main>
  );
}
