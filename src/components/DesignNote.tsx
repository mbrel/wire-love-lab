import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";

/**
 * "Design note" (2026-10-17): the same pattern as the three-minute rule in
 * Martina's portfolio article and the notes on Brel Tools. A box on a faint
 * dot grid, a thin bulb in a ring and a mono label; the first time it
 * scrolls into view a short line travels once around the border and the
 * bulb lights in the app's accent. Content: the maker's decisions in first
 * person, two or three sentences, not instructions.
 */
export function DesignNote({ accent, children }: { accent: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setLit(true);
          obs.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const mix = (pct: number) => `color-mix(in oklab, ${accent} ${pct}%, transparent)`;
  const ink = (pct: number) => `color-mix(in oklab, var(--foreground) ${pct}%, transparent)`;

  return (
    <aside
      ref={ref}
      className="relative mt-16 max-w-2xl rounded-2xl px-6 py-6 sm:px-7"
      style={{
        border: `1px solid ${ink(10)}`,
        backgroundImage: `radial-gradient(${ink(12)} 0.8px, transparent 0.8px)`,
        backgroundSize: "14px 14px",
        backgroundPosition: "7px 7px",
      }}
    >
      <svg
        width="100%"
        height="100%"
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          rx={16}
          ry={16}
          fill="none"
          stroke={accent}
          strokeWidth={1.5}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="12 88"
          strokeDashoffset={100}
          className={lit ? "design-note-trace" : ""}
          style={{ opacity: 0 }}
        />
      </svg>
      <div className="mb-4 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid shrink-0 place-items-center"
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            background: "var(--background)",
            border: `1px solid ${lit ? mix(45) : ink(14)}`,
            boxShadow: lit ? `0 0 0 4px ${mix(8)}` : "0 0 0 4px transparent",
            transition: "border-color 600ms ease 900ms, box-shadow 600ms ease 900ms",
          }}
        >
          <Lightbulb
            size={17}
            strokeWidth={1.4}
            style={{
              color: lit ? accent : ink(60),
              fill: lit ? mix(14) : "transparent",
              transition: "color 600ms ease 900ms, fill 600ms ease 900ms",
            }}
          />
        </span>
        <span className="font-['JetBrains_Mono',ui-monospace,monospace] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
          Design note
        </span>
      </div>
      <div className="space-y-4 text-[15px] leading-[1.6] text-foreground/80">{children}</div>
    </aside>
  );
}
