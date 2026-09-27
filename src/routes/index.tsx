import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import ScrollMorphCanvas from "@/components/ScrollMorphCanvas";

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

function Index() {
  const [targetMorph, setTargetMorph] = useState(0.2);
  const [accentStructure, setAccentStructure] = useState(false);
  const [transitionSignal, setTransitionSignal] = useState(0);
  const [curvature, setCurvature] = useState(0);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <main className="relative flex-1 overflow-hidden">
        <ScrollMorphCanvas
          targetMorph={targetMorph}
          accentStructure={accentStructure}
          transitionSignal={transitionSignal}
          curvature={curvature}
        />
      </main>

      <aside className="flex w-72 shrink-0 flex-col gap-8 border-l border-border bg-card px-6 py-8">
        <div>
          <h1 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Wire Lab
          </h1>
          <p className="mt-1 font-display text-sm italic text-muted-foreground">
            A sandbox for trying new visual language.
          </p>
        </div>

        <div className="flex flex-col gap-6">
          <label className="flex flex-col gap-2 text-xs text-muted-foreground">
            <span className="flex justify-between">
              <span>Morph</span>
              <span className="tabular-nums">{targetMorph.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={targetMorph}
              onChange={(e) => setTargetMorph(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </label>

          <label className="flex flex-col gap-2 text-xs text-muted-foreground">
            <span className="flex justify-between">
              <span>Curve</span>
              <span className="tabular-nums">{curvature.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={curvature}
              onChange={(e) => setCurvature(Number(e.target.value))}
              className="w-full accent-accent"
            />
          </label>

          <button
            onClick={() => setAccentStructure((v) => !v)}
            aria-pressed={accentStructure}
            className={`rounded-full border px-5 py-2 text-xs tracking-wide transition-colors ${
              accentStructure
                ? "border-accent bg-accent text-accent-foreground"
                : "border-foreground/15 bg-transparent text-foreground hover:bg-foreground/5"
            }`}
          >
            Accent structure: {accentStructure ? "on" : "off"}
          </button>

          <button
            onClick={() => setTransitionSignal((v) => v + 1)}
            className="rounded-full border border-foreground/15 px-5 py-2 text-xs tracking-wide text-foreground transition-colors hover:bg-foreground/5"
          >
            Fire ripple →
          </button>
        </div>
      </aside>
    </div>
  );
}
