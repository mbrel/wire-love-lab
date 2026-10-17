import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { createFileRoute } from "@tanstack/react-router";
import posthog from "posthog-js";
import { useEffect, useRef, useState } from "react";
import ScrollMorphCanvas from "@/components/ScrollMorphCanvas";
import DrawCanvas from "@/components/DrawCanvas";
import PlayCanvas from "@/components/PlayCanvas";
import { HSVColorPicker } from "@/components/HSVColorPicker";
import { PortfolioFooter } from "@/components/PortfolioFooter";
import { DesignNote } from "@/components/DesignNote";
import { PortfolioHeader } from "@/components/PortfolioHeader";

/**
 * Slider drags fire onChange on every pixel of movement — capturing each one
 * would flood PostHog with noise. This throttles a named control to at most
 * one capture per window, always sending the last value once the window
 * closes, so usage is still visible without one event per pixel.
 */
function useThrottledCapture(windowMs = 400) {
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  return (event: string, properties: Record<string, unknown>) => {
    const key = event + JSON.stringify(Object.keys(properties));
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => posthog.capture(event, properties), windowMs);
  };
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Wire Lab · Interactive generative lines experiment" },
      {
        name: "description",
        content:
          "An interactive experiment exploring generative lines, motion and systems. Drag, draw and send signals through a living network of wires and nodes.",
      },
      { property: "og:title", content: "Wire Lab · Interactive generative lines experiment" },
      {
        property: "og:description",
        content:
          "An interactive experiment exploring generative lines, motion and systems. Drag, draw and send signals through a living network of wires and nodes.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://wirelab.martinaperez.com/og-image.png" },
      { property: "og:url", content: "https://wirelab.martinaperez.com/" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Wire Lab · Interactive generative lines experiment" },
      {
        name: "twitter:description",
        content:
          "An interactive experiment exploring generative lines, motion and systems. Drag, draw and send signals through a living network of wires and nodes.",
      },
      { name: "twitter:image", content: "https://wirelab.martinaperez.com/og-image.png" },
    ],
  }),
  component: Index,
});

// Head Mapper blue, hsl(215 100% 62%)
const DEFAULT_ACCENT = "#3E8FFF";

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
  const progress = ((value - min) / (max - min)) * 100;

  return (
    <label
      className={`flex flex-col gap-2 text-xs text-muted-foreground ${disabled ? "opacity-50" : ""}`}
    >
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
        className="control-slider w-full disabled:cursor-not-allowed"
        style={{ "--slider-progress": `${progress}%` } as React.CSSProperties}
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

// Hue presets from the Brel tools colour generator (DIRECTION_SWATCHES),
// plus Head Mapper blue as the default.
const PRESETS: { name: string; hex: string }[] = [
  { name: "Head Mapper blue", hex: DEFAULT_ACCENT },
  { name: "Blue", hex: "#3B9CF6" },
  { name: "Teal", hex: "#00B5B7" },
  { name: "Green", hex: "#20B46B" },
  { name: "Lime", hex: "#77AB31" },
  { name: "Yellow", hex: "#AD9A00" },
  { name: "Orange", hex: "#DE7C00" },
  { name: "Red", hex: "#EA6A64" },
  { name: "Pink", hex: "#DF6AA6" },
  { name: "Purple", hex: "#A87EEB" },
  { name: "Neutral", hex: "#A49398" },
];

const DEFAULTS = {
  morph: 0.2,
  curvature: 0,
  dash: 0,
  dotSize: 1,
  color: DEFAULT_ACCENT,
  custom: false,
  cursorPull: true,
  accent: false,
  signals: true,
  ripples: false,
};

type Settings = typeof DEFAULTS;

type Preset = {
  name: string;
  values: Settings;
};

// Curated combinations. Each preset is named after the control it shows off,
// so the row at the top and the controls below use the same language.
const COMBO_PRESETS: Preset[] = [
  { name: "Default", values: { ...DEFAULTS } },
  {
    name: "Blueprint",
    values: { ...DEFAULTS, morph: 0.55, accent: true, signals: true },
  },
  {
    name: "Soft",
    values: {
      ...DEFAULTS,
      morph: 0.9,
      curvature: 0.75,
      dotSize: 1,
      signals: false,
      ripples: true,
      color: "#A87EEB",
    },
  },
  {
    name: "Draft",
    values: { ...DEFAULTS, morph: 0.45, dash: 0.6, accent: true, signals: true, color: "#00B5B7" },
  },
  {
    name: "Minimal",
    values: {
      ...DEFAULTS,
      morph: 0.1,
      dotSize: 0.7,
      cursorPull: false,
      signals: false,
      color: "#A49398",
    },
  },
];

/** Seconds each preset stays on screen during the idle tour. */
const TOUR_STEP_MS = 5500;
const TWEEN_MS = 1100;

function mixHex(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return (
    "#" +
    pa
      .map((v, i) =>
        Math.round(v + ((pb[i] ?? v) - v) * t)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** The preset the idle tour is on (index always in range). */
const tourPresetAt = (i: number) => COMBO_PRESETS[i % COMBO_PRESETS.length]!;

function Index() {
  const [targetMorph, setTargetMorph] = useState(DEFAULTS.morph);
  const [accentStructure, setAccentStructure] = useState(DEFAULTS.accent);
  const [transitionSignal, setTransitionSignal] = useState(0);
  const [curvature, setCurvature] = useState(DEFAULTS.curvature);
  const [dash, setDash] = useState(DEFAULTS.dash);
  const [dotSize, setDotSize] = useState(DEFAULTS.dotSize);
  const [color, setColor] = useState(DEFAULTS.color);
  const [custom, setCustom] = useState(DEFAULTS.custom);
  const [cursorPull, setCursorPull] = useState(DEFAULTS.cursorPull);
  const [signals, setSignals] = useState(DEFAULTS.signals);
  const [ripples, setRipples] = useState(DEFAULTS.ripples);
  const [mode, setMode] = useState<"canvas" | "draw" | "play">("canvas");
  const draw = mode === "draw";
  const [clearSignal, setClearSignal] = useState(0);
  const captureThrottled = useThrottledCapture();

  // ── Idle preset tour ──
  // Until the visitor does anything, the canvas walks through the presets
  // so the range is visible without hunting for it. The first gesture on the
  // canvas or the panel stops it on whatever is on screen.
  const reducedMotion =
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [touring, setTouring] = useState(!reducedMotion);
  const [tourIndex, setTourIndex] = useState(0);
  const tourStart = useRef(typeof performance !== "undefined" ? performance.now() : 0);
  const tweenFrame = useRef<number | null>(null);
  const tweenTarget = useRef<Settings | null>(null);
  const canvasInteracted = useRef(false);
  // Drives the on-canvas invitation, which stays until the first canvas gesture.
  const [canvasTouched, setCanvasTouched] = useState(false);
  // Read after mount: computing it during render made the server and a
  // phone disagree, a hydration error on touch devices.
  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    setIsTouch(window.matchMedia("(hover: none)").matches);
  }, []);

  const cornersValue = curvature;
  const cornersActive = cornersValue > 0.002;
  const signalsValue = signals && !cornersActive;

  // Current settings, used to highlight whichever preset matches exactly.
  const current: Settings = {
    morph: targetMorph,
    curvature,
    dash,
    dotSize,
    color,
    custom,
    cursorPull,
    accent: accentStructure,
    signals,
    ripples,
  };
  const activePreset =
    COMBO_PRESETS.find((p) =>
      (Object.keys(DEFAULTS) as (keyof Settings)[]).every((k) => {
        const a = p.values[k];
        const b = current[k];
        return typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 0.005 : a === b;
      }),
    )?.name ?? null;

  const applyValues = (values: Settings) => {
    setTargetMorph(values.morph);
    setCurvature(values.curvature);
    setDash(values.dash);
    setDotSize(values.dotSize);
    setColor(values.color);
    setCustom(values.custom);
    setCursorPull(values.cursorPull);
    setAccentStructure(values.accent);
    setSignals(values.signals);
    setRipples(values.ripples);
  };

  /** Apply a preset with eased colour, dash and dot size (morph and
      curvature already ease inside the canvas). */
  const animateTo = (values: Settings) => {
    if (tweenFrame.current) cancelAnimationFrame(tweenFrame.current);
    tweenTarget.current = values;
    const from = { color, dash, dotSize };
    setTargetMorph(values.morph);
    setCurvature(values.curvature);
    setCustom(values.custom);
    setCursorPull(values.cursorPull);
    setAccentStructure(values.accent);
    setSignals(values.signals);
    setRipples(values.ripples);
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / TWEEN_MS);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      setColor(mixHex(from.color, values.color, e));
      setDash(from.dash + (values.dash - from.dash) * e);
      setDotSize(from.dotSize + (values.dotSize - from.dotSize) * e);
      if (k < 1) tweenFrame.current = requestAnimationFrame(step);
      else {
        tweenFrame.current = null;
        setColor(values.color);
      }
    };
    tweenFrame.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (!touring) return;
    const id = window.setInterval(() => {
      setTourIndex((i) => {
        const next = (i + 1) % COMBO_PRESETS.length;
        animateTo(tourPresetAt(next).values);
        return next;
      });
    }, TOUR_STEP_MS);
    return () => window.clearInterval(id);
    // animateTo reads the latest state through its own closure on each tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touring]);

  /** Stop the tour on the first gesture, settling on the preset on screen. */
  const stopTour = (trigger: "canvas" | "controls") => {
    if (!touring) return;
    setTouring(false);
    if (tweenFrame.current) {
      cancelAnimationFrame(tweenFrame.current);
      tweenFrame.current = null;
      if (tweenTarget.current) applyValues(tweenTarget.current);
    }
    posthog.capture("wire_lab_tour_stopped", {
      preset: tourPresetAt(tourIndex).name,
      trigger,
      seconds: Math.round((performance.now() - tourStart.current) / 1000),
    });
  };

  /** First real gesture on the canvas, once per visit: the engagement signal. */
  const onCanvasGesture = () => {
    stopTour("canvas");
    if (canvasInteracted.current) return;
    canvasInteracted.current = true;
    setCanvasTouched(true);
    posthog.capture("wire_lab_canvas_interacted", {
      mode,
      preset: touring ? tourPresetAt(tourIndex).name : activePreset,
      during_tour: touring,
      seconds: Math.round((performance.now() - tourStart.current) / 1000),
    });
  };

  const resetAll = () => {
    applyValues(DEFAULTS);
    posthog.capture("wire_lab_reset");
  };

  const selectPreset = (preset: Preset) => {
    applyValues(preset.values);
    posthog.capture("wire_lab_preset_selected", { preset: preset.name });
  };

  const selectMode = (next: "canvas" | "draw" | "play") => {
    setMode(next);
    posthog.capture("wire_lab_mode_selected", { mode: next });
  };

  useEffect(() => {
    if (!ripples) return;
    setTransitionSignal((v) => v + 1);
    const id = window.setInterval(() => setTransitionSignal((v) => v + 1), 3000);
    return () => window.clearInterval(id);
  }, [ripples]);

  // Only the canvas colour changes; the panel keeps its own blue.
  useEffect(() => {
    document.documentElement.style.setProperty("--wire-accent", hexToHslTriplet(color));
  }, [color]);

  return (
    <div className="min-h-screen text-foreground" style={{ background: "var(--page-gradient)" }}>
      <PortfolioHeader />
      {/* Compact header (2026-10-17), same as the 3D headache map: the canvas
          starts right below a short title block and fits the screen. */}
      <div className="mx-auto max-w-6xl px-6 pt-2 pb-10">
        <header className="mb-5">
          <p className="font-['JetBrains_Mono',ui-monospace,monospace] text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            Design exploration
          </p>
          <h1 className="mt-1 font-display text-2xl font-medium leading-snug">Wire Lab</h1>

          <p className="mt-1.5 max-w-4xl text-[15px] leading-[1.6] text-muted-foreground">
            An interactive experiment exploring generative lines, motion and systems.
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-[1fr_260px]">
          <div
            onPointerMove={onCanvasGesture}
            onPointerDown={onCanvasGesture}
            className="relative aspect-square w-full overflow-hidden md:aspect-auto md:h-[clamp(440px,calc(100svh-200px),740px)]"
            style={{
              background:
                "radial-gradient(ellipse 75% 70% at 50% 45%, var(--canvas-surface) 0%, var(--canvas-surface-edge) 100%)",
              borderRadius: "1.5rem",
            }}
          >
            {!canvasTouched && mode === "canvas" && (
              <div
                className={`pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] backdrop-blur transition-colors duration-500 ${touring ? "" : "bg-background/80 text-muted-foreground"}`}
                style={
                  touring
                    ? {
                        background: "color-mix(in oklab, var(--accent) 10%, var(--background))",
                        borderColor: "color-mix(in oklab, var(--accent) 35%, transparent)",
                      }
                    : undefined
                }
                aria-live="polite"
              >
                {/* Demo state (2026-10-17): says a walkthrough is playing, in the
                    app's own "active" blue, with a live dot; back to the neutral
                    hint once the visitor takes over. */}
                {touring ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="demo-dot"
                      style={{ background: "var(--accent)" }}
                    />
                    <span className="font-medium" style={{ color: "var(--accent)" }}>
                      Demo
                    </span>
                    {tourPresetAt(tourIndex).name && (
                      <span className="text-foreground">· {tourPresetAt(tourIndex).name}</span>
                    )}
                    <span className="text-muted-foreground">
                      · {isTouch ? "touch" : "move"} to take over
                    </span>
                  </>
                ) : isTouch ? (
                  "Touch the canvas to play"
                ) : (
                  "Move over the canvas to play"
                )}
              </div>
            )}
            {mode === "play" ? (
              <>
                <PlayCanvas
                  morph={targetMorph}
                  accentStructure={accentStructure}
                  transitionSignal={transitionSignal}
                  resetSignal={clearSignal}
                  curvature={cornersValue}
                  dash={dash}
                  dotSize={dotSize}
                  cursorPull={cursorPull}
                />
                <button
                  type="button"
                  onClick={() => {
                    setClearSignal((v) => v + 1);
                    posthog.capture("wire_lab_new_shape_clicked");
                  }}
                  className="absolute right-4 top-4 rounded-full border bg-background/80 px-3 py-1 text-xs text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
                >
                  New shape
                </button>
              </>
            ) : draw ? (
              <>
                <DrawCanvas
                  morph={targetMorph}
                  accentStructure={accentStructure}
                  transitionSignal={transitionSignal}
                  clearSignal={clearSignal}
                  curvature={cornersValue}
                  dash={dash}
                  dotSize={dotSize}
                  cursorPull={cursorPull}
                  travellingSignals={signals}
                />
                <button
                  type="button"
                  onClick={() => {
                    setClearSignal((v) => v + 1);
                    posthog.capture("wire_lab_clear_clicked");
                  }}
                  className="absolute right-4 top-4 rounded-full border bg-background/80 px-3 py-1 text-xs text-muted-foreground backdrop-blur transition-colors hover:text-foreground"
                >
                  Clear
                </button>
              </>
            ) : (
              <ScrollMorphCanvas
                targetMorph={targetMorph}
                accentStructure={accentStructure}
                transitionSignal={transitionSignal}
                curvature={cornersValue}
                dash={dash}
                dotSize={dotSize}
                cursorPull={cursorPull}
                travellingSignals={signalsValue}
              />
            )}
          </div>

          <aside
            onPointerDownCapture={() => stopTour("controls")}
            onKeyDownCapture={() => stopTour("controls")}
            className="flex flex-col gap-5 self-start rounded-2xl border p-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">Controls</h2>
              <button
                type="button"
                onClick={resetAll}
                aria-label="Reset all controls"
                title="Reset all controls"
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <ArrowCounterClockwise size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-2 text-xs text-muted-foreground">
              <span>Presets</span>
              <div className="flex flex-wrap gap-1.5">
                {COMBO_PRESETS.map((preset) => {
                  const isActive = touring
                    ? tourPresetAt(tourIndex).name === preset.name
                    : activePreset === preset.name;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => selectPreset(preset)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                        isActive
                          ? "border-accent/40 bg-accent/15 text-accent"
                          : "hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {preset.name}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-col gap-2 border-t pt-3">
                <span>Mode</span>
                <div className="flex gap-1.5">
                  {[
                    { label: "Canvas", on: "canvas" as const },
                    { label: "Draw", on: "draw" as const },
                    { label: "Play", on: "play" as const },
                  ].map((m) => {
                    const isActive = mode === m.on;
                    return (
                      <button
                        key={m.label}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => selectMode(m.on)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                          isActive
                            ? "border-accent/40 bg-accent/15 text-accent"
                            : "hover:bg-secondary hover:text-foreground"
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                {draw && (
                  <span className="text-[11px]">
                    Draw one line; pause to drop a dot. It breathes when you let go.
                  </span>
                )}
                {mode === "play" && (
                  <span className="text-[11px]">
                    Drag from a dot and pass over every other dot to close the shape.
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-5 border-t pt-5">
              <Slider
                label="Morph"
                value={targetMorph}
                min={0}
                max={1}
                onChange={(v) => {
                  setTargetMorph(v);
                  captureThrottled("wire_lab_slider_changed", { control: "morph", value: v });
                }}
              />
              <Slider
                label="Softness"
                value={cornersValue}
                min={0}
                max={1}
                onChange={(v) => {
                  setCurvature(v);
                  captureThrottled("wire_lab_slider_changed", { control: "softness", value: v });
                }}
              />
              <Slider
                label="Dashed wires"
                value={dash}
                min={0}
                max={1}
                onChange={(v) => {
                  setDash(v);
                  captureThrottled("wire_lab_slider_changed", {
                    control: "dashed_wires",
                    value: v,
                  });
                }}
              />
              <Slider
                label="Dot size"
                value={dotSize}
                min={0.5}
                max={2}
                onChange={(v) => {
                  setDotSize(v);
                  captureThrottled("wire_lab_slider_changed", { control: "dot_size", value: v });
                }}
              />
            </div>

            <div className="flex flex-col gap-2 text-xs text-muted-foreground">
              <span>Colour</span>
              <div className="grid grid-cols-6 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    title={p.name}
                    aria-label={p.name}
                    onClick={() => {
                      setColor(p.hex);
                      setCustom(false);
                      posthog.capture("wire_lab_color_selected", { color: p.name });
                    }}
                    className={`aspect-square rounded-lg transition-all ${
                      !custom && color === p.hex
                        ? "ring-2 ring-foreground ring-offset-2"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: p.hex }}
                  />
                ))}
                <button
                  type="button"
                  title="Custom"
                  aria-label="Custom colour"
                  onClick={() => {
                    setCustom(true);
                    posthog.capture("wire_lab_color_selected", { color: "custom" });
                  }}
                  className={`aspect-square rounded-lg transition-all ${
                    custom ? "ring-2 ring-foreground ring-offset-2" : "hover:scale-105"
                  }`}
                  style={{
                    background: custom
                      ? color
                      : "conic-gradient(from 0deg, #FF4D4F, #FFB84D, #4DFF88, #4DE4FF, #4D79FF, #C24DFF, #FF4D4F)",
                  }}
                />
              </div>
              {custom && (
                <HSVColorPicker
                  value={color}
                  onChange={(v) => {
                    setColor(v);
                    captureThrottled("wire_lab_color_custom_adjusted", { value: v });
                  }}
                />
              )}
            </div>

            <div className="flex flex-col gap-4 border-t pt-4">
              <Toggle
                label="Cursor pulls wires"
                checked={cursorPull}
                onChange={(v) => {
                  setCursorPull(v);
                  posthog.capture("wire_lab_toggle_changed", { control: "cursor_pull", value: v });
                }}
              />
              <Toggle
                label="Accent structure"
                checked={accentStructure}
                onChange={(v) => {
                  setAccentStructure(v);
                  posthog.capture("wire_lab_toggle_changed", {
                    control: "accent_structure",
                    value: v,
                  });
                }}
              />
              <Toggle
                label="Travelling signals"
                checked={draw ? signals : signalsValue}
                onChange={(v) => {
                  setSignals(v);
                  posthog.capture("wire_lab_toggle_changed", {
                    control: "travelling_signals",
                    value: v,
                  });
                }}
                disabled={mode === "play" || (!draw && cornersActive)}
                hint={
                  mode === "play"
                    ? "Not used in Play."
                    : "Set Softness to 0 to use travelling signals."
                }
              />
              <Toggle
                label="Ripples"
                checked={ripples}
                onChange={(v) => {
                  setRipples(v);
                  posthog.capture("wire_lab_toggle_changed", { control: "ripples", value: v });
                }}
              />
            </div>
          </aside>
        </div>

        <DesignNote accent="var(--accent)">
          <p>
            Wire Lab grew out of my portfolio's hero, where lines travel between points to show a
            system organising itself. Here I opened up its rules, how much the wires bend, how
            signals travel and how the dots react to your cursor, to see how little it takes to
            change what a system feels like.
          </p>
        </DesignNote>
      </div>
      <PortfolioFooter />
    </div>
  );
}
