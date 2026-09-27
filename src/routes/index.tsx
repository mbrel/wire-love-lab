import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import ScrollMorphCanvas from "@/components/ScrollMorphCanvas";
import { HSVColorPicker } from "@/components/HSVColorPicker";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wire Lab — an interactive wire & node canvas" },
      {
        name: "description",
        content:
          "Wire Lab is a sandbox for the wire and node canvas: drag the cursor, morph the structure, and fire signal ripples.",
      },
      { property: "og:title", content: "Wire Lab — an interactive wire & node canvas" },
      {
        property: "og:description",
        content:
          "Drag the cursor, morph the structure, and fire signal ripples through an animated wire and node canvas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

// Martina's portfolio blue, hsl(213 100% 65%)
const DEFAULT_ACCENT = "#4DA0FF";

function hexToHslTriplet(hex: string) {
  const m = hex.replace("#", "");
  const r = parseInt(m.slice(0, 2), 16) / 255;
  const g = parseInt(m.slice(2, 4), 16) / 255;
  const b = parseInt(m.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <label className={`flex flex-col gap-2 text-xs text-muted-foreground ${disabled ? "opacity-50" : ""}`}>
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="tabular-nums">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        className="w-full accent-accent disabled:cursor-not-allowed"
      />
      {disabled && hint && <span className="text-[11px]">{hint}</span>}
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  hint?: string;
}) {
  return (
    <div className={`flex flex-col gap-1 ${disabled ? "opacity-50" : ""}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="flex items-center justify-between text-xs text-muted-foreground disabled:cursor-not-allowed"
      >
        <span className={checked ? "text-foreground" : ""}>{label}</span>
        <span
          aria-hidden
          className={`relative h-5 w-9 rounded-full transition-colors ${checked ? "bg-accent" : "bg-border"}`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-background shadow-sm transition-all ${
              checked ? "left-[18px]" : "left-0.5"
            }`}
          />
        </span>
      </button>
      {disabled && hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}

function Index() {
  const [targetMorph, setTargetMorph] = useState(0.2);
  const [accentStructure, setAccentStructure] = useState(false);
  const [transitionSignal, setTransitionSignal] = useState(0);
  const [curvature, setCurvature] = useState(0);
  const [trail, setTrail] = useState(0);
  const [dotSize, setDotSize] = useState(1);
  const [color, setColor] = useState(DEFAULT_ACCENT);
  const [cursorPull, setCursorPull] = useState(true);
  const [ripples, setRipples] = useState(false);

  // Ripples glow in the accent colour and read poorly on rounded shapes,
  // so they need accent on and force sharp corners while running.
  const ripplesOn = ripples && accentStructure;
  const cornersValue = ripplesOn ? 0 : curvature;

  useEffect(() => {
    if (!ripplesOn) return;
    setTransitionSignal((v) => v + 1);
    const id = window.setInterval(() => setTransitionSignal((v) => v + 1), 3000);
    return () => window.clearInterval(id);
  }, [ripplesOn]);

  useEffect(() => {
    const t = hexToHslTriplet(color);
    const root = document.documentElement.style;
    root.setProperty("--wire-accent", t);
    root.setProperty("--accent", `hsl(${t})`);
    root.setProperty("--ring", `hsl(${t})`);
  }, [color]);

  return (
    <div className="min-h-screen text-foreground" style={{ background: "var(--page-gradient)" }}>
      <div className="mx-auto max-w-6xl px-6 py-10">
        <header className="mb-6">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Wire Lab · spike</p>
          <h1 className="mt-2 text-2xl font-medium tracking-tight">Wire and node canvas</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Move your cursor over the canvas to tug the wires. Use the panel to try new visual language.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-[1fr_260px]">
          <div
            className="relative aspect-square w-full overflow-hidden md:aspect-auto md:h-[calc(100vh-11rem)]"
            style={{
              background:
                "radial-gradient(ellipse 75% 70% at 50% 45%, var(--canvas-surface) 0%, var(--canvas-surface-edge) 100%)",
              borderRadius: "1.5rem",
            }}
          >
            <ScrollMorphCanvas
              targetMorph={targetMorph}
              accentStructure={accentStructure}
              transitionSignal={transitionSignal}
              curvature={cornersValue}
              trail={trail}
              dotSize={dotSize}
              cursorPull={cursorPull}
            />
          </div>

          <aside className="flex flex-col gap-5 self-start rounded-2xl border p-4">
            <h2 className="text-sm font-medium">Controls</h2>

            <Slider label="Morph" value={targetMorph} min={0} max={1} onChange={setTargetMorph} />
            <Slider
              label="Rounded corners"
              value={cornersValue}
              min={0}
              max={1}
              onChange={setCurvature}
              disabled={ripplesOn}
              hint="Turn off ripples to round the corners."
            />
            <Slider label="Fading trail" value={trail} min={0} max={1} onChange={setTrail} />
            <Slider label="Dot size" value={dotSize} min={0.5} max={2} onChange={setDotSize} />

            <div className="flex flex-col gap-2 text-xs text-muted-foreground">
              <span className="flex justify-between">
                <span>Colour</span>
                <button
                  type="button"
                  onClick={() => setColor(DEFAULT_ACCENT)}
                  className="underline decoration-muted-foreground/40 underline-offset-2 hover:text-foreground"
                >
                  Reset
                </button>
              </span>
              <HSVColorPicker value={color} onChange={setColor} />
            </div>

            <div className="flex flex-col gap-4 border-t pt-4">
              <Toggle label="Cursor pulls wires" checked={cursorPull} onChange={setCursorPull} />
              <Toggle label="Accent structure" checked={accentStructure} onChange={setAccentStructure} />
              <Toggle
                label="Ripples"
                checked={ripplesOn}
                onChange={setRipples}
                disabled={!accentStructure}
                hint="Needs Accent structure on."
              />
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
