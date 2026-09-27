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
    <div className="relative min-h-screen">
      <ScrollMorphCanvas
        targetMorph={targetMorph}
        accentStructure={accentStructure}
        transitionSignal={transitionSignal}
        curvature={curvature}
      />


      <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <h1 className="mb-2 font-display text-3xl font-medium tracking-tight text-foreground md:text-4xl">
          Wire Lab
        </h1>
        <p className="mb-10 font-display text-sm italic text-muted-foreground">
          The homepage hero wires, unmodified — a sandbox for trying new visual language.
        </p>

        <div className="flex flex-col items-center gap-4">
          <label className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
            Morph ({targetMorph.toFixed(2)})
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={targetMorph}
              onChange={(e) => setTargetMorph(Number(e.target.value))}
              className="w-48 accent-accent"
            />
          </label>

          <label className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
            Curve ({curvature.toFixed(2)})
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={curvature}
              onChange={(e) => setCurvature(Number(e.target.value))}
              className="w-48 accent-accent"
            />
          </label>


          <button
            onClick={() => setAccentStructure((v) => !v)}
            className={`rounded-full border border-foreground/15 px-5 py-2 text-xs tracking-wide text-foreground transition-opacity hover:opacity-70 ${
              accentStructure ? "bg-foreground/5" : "bg-transparent"
            }`}
          >
            Accent structure: {accentStructure ? "on" : "off"}
          </button>

          <button
            onClick={() => setTransitionSignal((v) => v + 1)}
            className="rounded-full border border-foreground/15 px-5 py-2 text-xs tracking-wide text-foreground transition-opacity hover:opacity-70"
          >
            Fire ripple →
          </button>
        </div>
      </div>
    </div>
  );
}
