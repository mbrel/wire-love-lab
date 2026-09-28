// @ts-nocheck -- vendored canvas animation ported verbatim from the wire-lab repo;
// it predates this project's stricter indexed-access checks. Keep as-is.
import { useEffect, useRef } from 'react';

// ─── Constants ───
const NODE_COUNT = 36;
const COLS = 6;
const ROWS = 6;

function seededRandom(seed: number) {
  let s = seed;
  return () => { s = (s * 16807 + 0) % 2147483647; return (s - 1) / 2147483646; };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const hsla = (hsl: string, alpha: number) => {
  const parts = hsl.split(/\s+/);
  if (parts.length < 3) return `hsla(0,0%,50%,${alpha})`;
  return `hsla(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
};

// ─── Signal propagation types ───
interface SignalWave {
  sourceNode: number;
  startTime: number;
  // BFS distances: node index → graph distance from source
  distances: Map<number, number>;
  // Which edges set this belongs to
  edges: [number, number][];
  baseIdx: number; // offset for node indices in the edge set
}

// BFS from a source node over an edge list (local indices)
function bfsDistances(source: number, edges: [number, number][], nodeCount: number): Map<number, number> {
  const adj = new Map<number, number[]>();
  for (const [a, b] of edges) {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  }
  const dist = new Map<number, number>();
  dist.set(source, 0);
  const queue = [source];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const d = dist.get(cur)!;
    for (const nb of (adj.get(cur) || [])) {
      if (!dist.has(nb)) {
        dist.set(nb, d + 1);
        queue.push(nb);
      }
    }
  }
  return dist;
}

// Signal propagation speed: seconds per graph hop
const SIGNAL_HOP_TIME = 0.45;
// How long a signal stays active
const SIGNAL_LIFETIME = 4.5;
// How often new signals fire (seconds)
const SIGNAL_INTERVAL = 3.5;

// ─── Shape definitions ───
// Each project gets 12 nodes (indices 0-11, 12-23, 24-35)

// Sense: network / constellation of nodes and lines
const SENSE: [number, number][] = [
  [0, -30], [-24, -14], [24, -14], [-36, 8], [-12, 8], [12, 8],
  [36, 8], [0, -8], [-18, 18], [18, 18], [-28, 30], [28, 30],
];

// Surveys: circular / radial arrangement
const SURVEY: [number, number][] = (() => {
  const pts: [number, number][] = [];
  // Outer ring (8 nodes)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    pts.push([Math.cos(a) * 28, Math.sin(a) * 28]);
  }
  // Inner ring (4 nodes)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 - Math.PI / 4;
    pts.push([Math.cos(a) * 12, Math.sin(a) * 12]);
  }
  return pts;
})();

// Commerce: rectangular / grid arrangement
const COMMERCE: [number, number][] = [
  [-28, -20], [-8, -20], [12, -20], [32, -20],
  [-28, 0], [-8, 0], [12, 0], [32, 0],
  [-28, 20], [-8, 20], [12, 20], [32, 20],
];

// Sense connection pairs (network-style)
const SENSE_EDGES: [number, number][] = [
  [0, 1], [0, 2], [0, 7], [1, 3], [1, 4], [2, 5], [2, 6],
  [7, 4], [7, 5], [4, 8], [5, 9], [3, 10], [6, 11], [8, 10], [9, 11],
];

// Survey connection pairs (circular)
const SURVEY_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
  [8, 9], [9, 10], [10, 11], [11, 8],
  [0, 8], [2, 9], [4, 10], [6, 11],
];

// Commerce connection pairs (rectangular grid)
const COMMERCE_EDGES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [8, 9], [9, 10], [10, 11],
  [0, 4], [4, 8], [1, 5], [5, 9], [2, 6], [6, 10], [3, 7], [7, 11],
];

// Pain network dots
const PAIN: [number, number][] = [
  [0, -35], [28, -12], [-22, -3], [14, 18], [-8, 32], [22, 42], [-26, 46],
];

// Pain connection pairs (progressive)
const PAIN_EDGES: [number, number][] = [
  [0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [2, 3], [4, 5],
];

// Closing: intentional structural positions around the quote
// Positions are fractions of vw/vh, centered on the closing section
// Only a handful of nodes remain visible; the rest fade to nothing
const CLOSING_STRUCTURAL_NODES = new Set([0, 5, 11, 17, 22, 28, 33, 35]);
const CLOSING_OFFSETS: [number, number][] = [
  // node 0 — top-left frame
  [-0.28, -0.18],
  // nodes 1-4 — faded out (off-screen drift)
  [-0.42, -0.35], [0.44, -0.38], [-0.48, 0.36], [0.46, 0.34],
  // node 5 — top-right frame
  [0.30, -0.14],
  // nodes 6-10
  [-0.36, -0.28], [0.38, -0.30], [-0.40, 0.28], [0.42, 0.32], [-0.34, 0.26],
  // node 11 — left of quote
  [-0.32, 0.02],
  // nodes 12-16
  [0.35, -0.22], [-0.38, -0.20], [0.40, 0.24], [-0.44, 0.30], [0.36, 0.28],
  // node 17 — right of quote
  [0.28, 0.06],
  // nodes 18-21
  [-0.30, -0.24], [0.32, -0.26], [-0.36, 0.22], [0.38, 0.20],
  // node 22 — bottom-left
  [-0.24, 0.16],
  // nodes 23-27
  [0.26, -0.18], [-0.28, -0.16], [0.30, 0.18], [-0.32, 0.20], [0.34, 0.22],
  // node 28 — bottom-right
  [0.22, 0.20],
  // nodes 29-32
  [-0.26, -0.14], [0.28, -0.12], [-0.30, 0.14], [0.32, 0.16],
  // node 33 — far left accent
  [-0.18, -0.08],
  // nodes 34
  [0.20, -0.10],
  // node 35 — far right accent
  [0.16, 0.12],
];

// Structural edges for the closing section — just a few calm framing lines
const CLOSING_EDGES: [number, number][] = [
  [0, 5],    // top horizontal
  [0, 11],   // left vertical
  [5, 17],   // right vertical
  [11, 22],  // lower-left
  [17, 28],  // lower-right
  [33, 11],  // inner accent left
  [17, 35],  // inner accent right
];

const SHAPES = [SENSE, SURVEY, COMMERCE];
const SHAPE_EDGES = [SENSE_EDGES, SURVEY_EDGES, COMMERCE_EDGES];

// ─── Component ───

interface Props {
  targetMorph: number;
  accentStructure: boolean;
  transitionSignal: number;
  curvature?: number;
  dash?: number;
  dotSize?: number;
  cursorPull?: boolean;
  travellingSignals?: boolean;
}

const ScrollMorphCanvas = ({ targetMorph, accentStructure, transitionSignal, curvature = 0, dash = 0, dotSize = 1, cursorPull = true, travellingSignals = true }: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);

  // Node arrays
  const nx = useRef(new Float64Array(NODE_COUNT));
  const ny = useRef(new Float64Array(NODE_COUNT));
  const ng = useRef(new Float64Array(NODE_COUNT)); // glow

  // Hero base positions
  const chaosX = useRef(new Float64Array(NODE_COUNT));
  const chaosY = useRef(new Float64Array(NODE_COUNT));
  const gridX = useRef(new Float64Array(NODE_COUNT));
  const gridY = useRef(new Float64Array(NODE_COUNT));
  const chaosPolys = useRef<number[][]>([]);
  const orderPolys = useRef<number[][]>([]);

  // Props refs
  const morphTarget = useRef(targetMorph);
  const morphCurrent = useRef(targetMorph);
  const accentOn = useRef(accentStructure);
  const signal = useRef(transitionSignal);
  const time = useRef(0);
  const rippleT = useRef(-10);
  const rippleO = useRef({ x: 0, y: 0 });
  // Wire curvature (0 = straight, 1 = fully bowed); eased toward the target each frame
  const curveTarget = useRef(curvature);
  const curveCurrent = useRef(curvature);
  const dashRef = useRef(dash);
  const dotRef = useRef(dotSize);
  const pullRef = useRef(cursorPull);
  const sigOnRef = useRef(travellingSignals);

  // Signal propagation system
  const signals = useRef<SignalWave[]>([]);
  const lastSignalTime = useRef(-10);
  const signalSeed = useRef(0);
  // Per-node displacement from signal waves (nudge x, nudge y, decay)
  const nudgeX = useRef(new Float64Array(NODE_COUNT));
  const nudgeY = useRef(new Float64Array(NODE_COUNT));
  // Per-node "activation" from signal (0–1, decays)
  const nodeActivation = useRef(new Float64Array(NODE_COUNT));
  // Reorganization offsets (applied subtly after signals)
  const reorgX = useRef(new Float64Array(NODE_COUNT));
  const reorgY = useRef(new Float64Array(NODE_COUNT));

  // Cursor perturbation — hero only, before any scroll. Mirrors the signal
  // system's nudge/decay approach: nudgeX/nudgeY already decay each frame,
  // so nodes settle back on their own once the cursor stops moving, no
  // separate "settle" logic needed.
  const mouseX = useRef(-9999);
  const mouseY = useRef(-9999);
  const prevMouseX = useRef(-9999);
  const prevMouseY = useRef(-9999);
  const reducedMotion = useRef(false);

  // Scroll idle tracking for vagalume extra pain nodes
  const lastScrollY = useRef(0);
  const lastScrollTime = useRef(0);
  const idleDuration = useRef(0); // how long scroll has been idle (seconds)
  const extraPainNodes = useRef<{ x: number; y: number; birth: number; intensity: number; seed: number }[]>([]);

  useEffect(() => { morphTarget.current = targetMorph; }, [targetMorph]);
  useEffect(() => { accentOn.current = accentStructure; }, [accentStructure]);
  useEffect(() => { curveTarget.current = curvature; }, [curvature]);
  useEffect(() => { dashRef.current = dash; }, [dash]);
  useEffect(() => { dotRef.current = dotSize; }, [dotSize]);
  useEffect(() => { pullRef.current = cursorPull; }, [cursorPull]);
  useEffect(() => { sigOnRef.current = travellingSignals; }, [travellingSignals]);
  useEffect(() => {
    if (transitionSignal !== signal.current) {
      signal.current = transitionSignal;
      rippleT.current = time.current;
      const i = (transitionSignal * 4) % NODE_COUNT;
      rippleO.current = { x: nx.current[i], y: ny.current[i] };
    }
  }, [transitionSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = 0, vh = 0;

    const init = () => {
      const dpr = window.devicePixelRatio || 1;
      vw = canvas.parentElement?.clientWidth || window.innerWidth;
      vh = canvas.parentElement?.clientHeight || window.innerHeight;
      canvas.width = vw * dpr;
      canvas.height = vh * dpr;
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const rand = seededRandom(42);
      const m = 60, iW = vw - m * 2, iH = vh - m * 2;
      const sx = iW / (COLS - 1), sy = iH / (ROWS - 1);

      for (let i = 0; i < NODE_COUNT; i++) {
        const col = i % COLS, row = Math.floor(i / COLS);
        gridX.current[i] = m + sx * col;
        gridY.current[i] = m + sy * row;
        chaosX.current[i] = m + rand() * iW;
        chaosY.current[i] = m + rand() * iH;
        nx.current[i] = chaosX.current[i];
        ny.current[i] = chaosY.current[i];
      }

      // Chaos polygons
      const cp: number[][] = [];
      const used = new Set<string>();
      for (let p = 0; p < 14; p++) {
        const sz = 3 + Math.floor(rand() * 4);
        const idx = [Math.floor(rand() * NODE_COUNT)];
        for (let s = 1; s < sz; s++) {
          let n = Math.floor(rand() * NODE_COUNT), a = 0;
          while (idx.includes(n) && a < 20) { n = Math.floor(rand() * NODE_COUNT); a++; }
          if (!idx.includes(n)) idx.push(n);
        }
        if (idx.length >= 3) {
          const key = [...idx].sort().join(',');
          if (!used.has(key)) { used.add(key); cp.push(idx); }
        }
      }
      chaosPolys.current = cp;

      // Order polygons
      const op: number[][] = [];
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS - 1; c++) {
          const tl = r * COLS + c, tr = tl + 1, bl = tl + COLS, br = bl + 1;
          if ((r + c) % 3 === 0) op.push([tl, tr, br, bl]);
          else if ((r + c) % 3 === 1 && c < COLS - 2 && r < ROWS - 2) op.push([tl, tr + COLS, bl + COLS + 1, bl]);
        }
      }
      orderPolys.current = op;
    };

    init();
    window.addEventListener('resize', init);

    reducedMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onMouseMove = (e: MouseEvent) => {
      { const b = canvas.getBoundingClientRect(); mouseX.current = e.clientX - b.left; mouseY.current = e.clientY - b.top; }
    };
    // Touch equivalent — same nX/nY drag physics, no separate mobile logic
    // needed. Deliberately not calling preventDefault: the finger keeps
    // scrolling normally, and the existing heroBlend > 0.99 gate already
    // switches the effect off the moment real scrolling starts, the same
    // way it does for mouse + desktop scroll. Passive listener so it never
    // competes with the browser's own scroll handling.
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      { const b = canvas.getBoundingClientRect(); mouseX.current = t.clientX - b.left; mouseY.current = t.clientY - b.top; }
    };
    if (!reducedMotion.current) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('touchmove', onTouchMove, { passive: true });
    }

    let lastTs = 0;

    // ─── Scroll phase: 0 = hero, 1 = projects, 2 = vagalume, 3 = notes, 4 = closing ───
    const getPhase = (): number => {
      const sy = window.scrollY;
      const el = (id: string) => document.getElementById(id);
      const hero = el('section-hero');
      const proj = el('section-projects');
      const vag = el('section-vagalume');
      const notes = el('section-notes');
      const clos = el('section-closing');
      if (!hero || !proj || !vag || !clos) return 0;

      const hEnd = hero.offsetTop + hero.offsetHeight;
      const pStart = proj.offsetTop;
      const pEnd = proj.offsetTop + proj.offsetHeight;
      const vStart = vag.offsetTop;
      const vEnd = vag.offsetTop + vag.offsetHeight;
      const nStart = notes ? notes.offsetTop : vEnd;
      const nEnd = notes ? notes.offsetTop + notes.offsetHeight : vEnd;
      const cStart = clos.offsetTop;

      // Phase 0→1
      if (sy < hEnd - vh * 0.5) return 0;
      if (sy < pStart - vh * 0.2) {
        return clamp01((sy - (hEnd - vh * 0.5)) / (pStart - vh * 0.2 - (hEnd - vh * 0.5)));
      }
      if (sy < pEnd - vh * 0.6) return 1;
      // Phase 1→2
      if (sy < vStart - vh * 0.1) {
        return 1 + clamp01((sy - (pEnd - vh * 0.6)) / (vStart - vh * 0.1 - (pEnd - vh * 0.6)));
      }
      if (sy < vEnd - vh * 0.5) return 2;
      // Phase 2→3
      if (notes) {
        if (sy < nStart - vh * 0.1) {
          return 2 + clamp01((sy - (vEnd - vh * 0.5)) / (nStart - vh * 0.1 - (vEnd - vh * 0.5)));
        }
        if (sy < nEnd - vh * 0.5) return 3;
        // Phase 3→4
        if (sy < cStart) {
          return 3 + clamp01((sy - (nEnd - vh * 0.5)) / (cStart - (nEnd - vh * 0.5)));
        }
        return 4;
      }
      // Fallback (no notes section): 2→4 straight to closing
      if (sy < cStart) {
        return 2 + 2 * clamp01((sy - (vEnd - vh * 0.5)) / (cStart - (vEnd - vh * 0.5)));
      }
      return 4;
    };

    // ─── Main loop ───
    const draw = (ts: number) => {
      const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
      lastTs = ts;
      time.current += dt;
      const t = time.current;

      vw = canvas.parentElement?.clientWidth || window.innerWidth;
      vh = canvas.parentElement?.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, vw, vh);

      const X = nx.current, Y = ny.current, G = ng.current;
      const phase = getPhase();
      const heroBlend = clamp01(1 - phase * 4); // 1 → 0 as phase 0 → 0.25
      const scrollBlend = 1 - heroBlend;
      const isMobile = vw < 768;

      // ─── Scroll idle detection for vagalume extra pain nodes ───
      const curScrollY = window.scrollY;
      if (Math.abs(curScrollY - lastScrollY.current) > 1) {
        lastScrollY.current = curScrollY;
        lastScrollTime.current = t;
        idleDuration.current = 0;
      } else {
        idleDuration.current = t - lastScrollTime.current;
      }

      const inVagalume = phase >= 1.8 && phase <= 2.7;
      const epn = extraPainNodes.current;

      // Spawn new pain nodes when idle in vagalume (max 12)
      if (inVagalume && idleDuration.current > 0.8 && epn.length < 12) {
        const spawnInterval = 1.2 + epn.length * 0.4; // slower as more appear
        const timeSinceLastSpawn = epn.length === 0
          ? idleDuration.current - 0.8
          : t - epn[epn.length - 1].birth;
        if (timeSinceLastSpawn > spawnInterval) {
          const vEl = document.getElementById('section-vagalume');
          const vR = vEl?.getBoundingClientRect();
          const vcx = vR ? (isMobile ? vR.left + vR.width * 0.5 : vR.left + vR.width * 0.65) : vw * 0.65;
          const vcy = vR ? vR.top + vR.height * 0.35 : vh * 0.35;
          const seed = (epn.length * 7 + 13) % 100;
          const angle = (seed / 100) * Math.PI * 2;
          const rad = 40 + (seed % 60);
          epn.push({
            x: vcx + Math.cos(angle) * rad,
            y: vcy + Math.sin(angle) * rad,
            birth: t,
            intensity: 0,
            seed,
          });
        }
      }

      // Clear extra pain nodes when leaving vagalume or scrolling resumes
      if (!inVagalume || idleDuration.current < 0.3) {
        // Fade out by reducing intensity; remove when gone
        for (let ei = epn.length - 1; ei >= 0; ei--) {
          epn[ei].intensity -= dt * 0.8;
          if (epn[ei].intensity <= 0) epn.splice(ei, 1);
        }
      } else {
        // Grow intensity of existing extra pain nodes
        for (const ep of epn) {
          const age = t - ep.birth;
          ep.intensity = Math.min(1, ep.intensity + dt * 0.3);
          // Drift slowly
          ep.x += Math.sin(t * 0.3 + ep.seed) * dt * 4;
          ep.y += Math.cos(t * 0.25 + ep.seed * 1.3) * dt * 3;
        }
      }

      const css = getComputedStyle(document.documentElement);
      const accent = css.getPropertyValue('--wire-accent').trim();
      const useAccent = accentOn.current;
      // accent structure on = the whole drawing takes the chosen colour
      const fg = useAccent ? accent : css.getPropertyValue('--wire-foreground').trim();

      // ─── Signal propagation system ───
      const sigs = signals.current;
      const nAct = nodeActivation.current;
      const nX = nudgeX.current;
      const nY = nudgeY.current;
      const rX = reorgX.current;
      const rY = reorgY.current;

      // Determine which edge set is active based on phase
      let activeEdges: [number, number][] | null = null;
      let activeBaseIdx = 0;
      let activeNodeCount = 0;

      if (phase < 0.25) {
        // Hero: use all nodes with proximity connections (no fixed edges for signal)
        // Build proximity edges on the fly for hero
        activeEdges = [];
        for (let i = 0; i < NODE_COUNT; i++) {
          for (let j = i + 1; j < NODE_COUNT; j++) {
            const dx = X[i] - X[j], dy = Y[i] - Y[j];
            if (Math.sqrt(dx * dx + dy * dy) < 120) {
              activeEdges.push([i, j]);
            }
          }
        }
        activeBaseIdx = 0;
        activeNodeCount = NODE_COUNT;
      } else if (phase <= 1.5) {
        // Projects: use shape edges for the dominant group
        const dominantGroup = phase < 1 ? Math.round(phase * 2) % 3 : Math.floor(Math.random() * 3);
        activeEdges = SHAPE_EDGES[dominantGroup];
        activeBaseIdx = dominantGroup * 12;
        activeNodeCount = 12;
      } else if (phase <= 2.5) {
        // Vagalume: pain edges
        activeEdges = PAIN_EDGES;
        activeBaseIdx = 0;
        activeNodeCount = 7;
      }

      // Fire new signals periodically
      if (sigOnRef.current && activeEdges && activeEdges.length > 0 && t - lastSignalTime.current > SIGNAL_INTERVAL) {
        lastSignalTime.current = t;
        signalSeed.current++;
        const localSource = signalSeed.current % activeNodeCount;
        const distances = bfsDistances(localSource, activeEdges, activeNodeCount);
        sigs.push({
          sourceNode: localSource + activeBaseIdx,
          startTime: t,
          distances,
          edges: activeEdges,
          baseIdx: activeBaseIdx,
        });
      }

      // Update signals: compute activation and nudges
      for (let si = sigs.length - 1; si >= 0; si--) {
        const sig = sigs[si];
        const age = t - sig.startTime;
        if (age > SIGNAL_LIFETIME) {
          sigs.splice(si, 1);
          continue;
        }

        // For each node in this signal's network, compute activation
        for (const [localIdx, dist] of sig.distances) {
          const globalIdx = localIdx + sig.baseIdx;
          if (globalIdx >= NODE_COUNT) continue;

          const arrivalTime = dist * SIGNAL_HOP_TIME;
          const timeSinceArrival = age - arrivalTime;

          if (timeSinceArrival > 0 && timeSinceArrival < 1.5) {
            // Activation: quick rise, slow decay
            const activation = timeSinceArrival < 0.3
              ? timeSinceArrival / 0.3
              : Math.max(0, 1 - (timeSinceArrival - 0.3) / 1.2);
            nAct[globalIdx] = Math.max(nAct[globalIdx], activation);

            // Nudge: push node away from signal source, proportional to activation
            if (timeSinceArrival < 0.6) {
              const srcIdx = sig.sourceNode;
              const dx = X[globalIdx] - X[srcIdx];
              const dy = Y[globalIdx] - Y[srcIdx];
              const d = Math.sqrt(dx * dx + dy * dy) || 1;
              const pushStrength = activation * 3;
              nX[globalIdx] += (dx / d) * pushStrength * dt;
              nY[globalIdx] += (dy / d) * pushStrength * dt;
            }
          }

          // After signal passes, apply subtle reorganization offset
          if (timeSinceArrival > 1.0 && timeSinceArrival < 1.5) {
            const reorgT = (timeSinceArrival - 1.0) / 0.5;
            const seed = (globalIdx * 31 + Math.floor(sig.startTime * 10)) % 100;
            const angle = (seed / 100) * Math.PI * 2;
            const strength = (1 - reorgT) * 0.3;
            rX[globalIdx] += Math.cos(angle) * strength * dt * 8;
            rY[globalIdx] += Math.sin(angle) * strength * dt * 8;
          }
        }
      }

      // Decay nudges and reorg offsets
      for (let i = 0; i < NODE_COUNT; i++) {
        nAct[i] *= (1 - dt * 2.5);
        if (nAct[i] < 0.005) nAct[i] = 0;
        nX[i] *= (1 - dt * 1.8);
        nY[i] *= (1 - dt * 1.8);
        rX[i] *= (1 - dt * 0.5);
        rY[i] *= (1 - dt * 0.5);
      }

      // Hero morph
      morphCurrent.current += (morphTarget.current - morphCurrent.current) * Math.min(0.6 * dt, 0.04);
      const mT = clamp01(morphCurrent.current);
      const driftAmt = Math.max(0, 1 - mT);

      // ─── Cursor perturbation (hero only, before any scroll) ───
      // Drag, not repel: nearby nodes get carried along the cursor's own
      // velocity (how far it moved since last frame), like they're being
      // towed rather than pushed off to the side. A still cursor drags
      // nothing, even if a node sits right on top of it. Reuses the signal
      // system's nX/nY arrays, which already decay every frame above — so
      // as soon as the cursor stops moving, nodes settle back on their own
      // with the same damping already tuned for signal nudges.
      if (pullRef.current && !reducedMotion.current && heroBlend > 0.99 && mouseX.current > -1000) {
        const CURSOR_RADIUS = 170;
        const DRAG_STRENGTH = 0.9;
        const mvx = prevMouseX.current > -1000 ? mouseX.current - prevMouseX.current : 0;
        const mvy = prevMouseY.current > -1000 ? mouseY.current - prevMouseY.current : 0;
        if (mvx !== 0 || mvy !== 0) {
          for (let i = 0; i < NODE_COUNT; i++) {
            const dx = X[i] - mouseX.current;
            const dy = Y[i] - mouseY.current;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < CURSOR_RADIUS) {
              const falloff = 1 - d / CURSOR_RADIUS;
              const drag = falloff * falloff * DRAG_STRENGTH;
              nX[i] += mvx * drag;
              nY[i] += mvy * drag;
            }
          }
        }
        prevMouseX.current = mouseX.current;
        prevMouseY.current = mouseY.current;
      } else {
        // Out of hero (or reduced motion): drop the velocity trail so
        // returning to hero later doesn't read a stale jump as a drag.
        prevMouseX.current = mouseX.current;
        prevMouseY.current = mouseY.current;
      }

      // Ripple
      const rAge = t - rippleT.current;
      const rActive = rAge >= 0 && rAge < 3;
      const rR = rAge * 200;
      const rO = rippleO.current;

      // ─── Curvature: rounds every corner (border-radius style); 0 = sharp, 1 = fully rounded ───
      curveCurrent.current += (curveTarget.current - curveCurrent.current) * Math.min(1, dt * 4);
      const cv = curveCurrent.current;
      const cvOn = cv > 0.002;
      ctx.lineJoin = cvOn ? 'round' : 'miter';
      ctx.lineCap = cvOn ? 'round' : 'butt';
      // ─── Dashed wires: 0 = solid, 1 = widely spaced technical dashes ───
      const dsh = dashRef.current;
      const dshOn = dsh > 0.01;
      // dash length shrinks and the gap grows as the control rises
      const dashPattern: number[] = dshOn ? [10 - dsh * 7, 1 + dsh * 11] : [];
      const applyDash = () => ctx.setLineDash(dashPattern);
      const clearDash = () => ctx.setLineDash([]);
      applyDash();
      // moveTo + straight segment
      const wire = (x1: number, y1: number, x2: number, y2: number) => {
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      };
      // continue an existing path
      const wireTo = (_x1: number, _y1: number, x2: number, y2: number) => {
        ctx.lineTo(x2, y2);
      };
      // closed polygon with corners rounded by the curvature control
      const roundPoly = (idx: number[]) => {
        const n = idx.length;
        if (!cvOn) {
          ctx.moveTo(X[idx[0]], Y[idx[0]]);
          for (let j = 1; j < n; j++) wireTo(X[idx[j - 1]], Y[idx[j - 1]], X[idx[j]], Y[idx[j]]);
          ctx.closePath();
          return;
        }
        const a0 = idx[n - 1], b0 = idx[0];
        ctx.moveTo((X[a0] + X[b0]) / 2, (Y[a0] + Y[b0]) / 2);
        for (let j = 0; j < n; j++) {
          const pv = idx[(j - 1 + n) % n], c = idx[j], nx2 = idx[(j + 1) % n];
          const l1 = Math.hypot(X[c] - X[pv], Y[c] - Y[pv]);
          const l2 = Math.hypot(X[nx2] - X[c], Y[nx2] - Y[c]);
          const rad = cv * Math.min(0.22 * Math.min(l1, l2), 16); // capped so shapes keep their corners
          ctx.arcTo(X[c], Y[c], (X[c] + X[nx2]) / 2, (Y[c] + Y[nx2]) / 2, rad);
        }
        ctx.closePath();
      };

      // ─── Compute targets & update nodes ───
      for (let i = 0; i < NODE_COUNT; i++) {
        // Hero target (always computed for blending)
        const hdx = Math.sin(t * 0.4 + i * 1.7) * 10 * driftAmt;
        const hdy = Math.cos(t * 0.35 + i * 2.3) * 8 * driftAmt;
        const hx = lerp(chaosX.current[i] + hdx, gridX.current[i], mT);
        const hy = lerp(chaosY.current[i] + hdy, gridY.current[i], mT);

        // Ambient drift (always active, provides slow movement when scroll stops)
        const ambScale = (phase > 1.3 && phase < 2.8 && i < 7) ? 2.5
          : (phase > 3.5) ? 4  // visible calm drift in closing
          : (phase > 2.7 && phase < 3.8) ? 2  // notes: middle tier
          : 1;
        const ambSpeed = phase > 3.5 ? 0.4 : (phase > 2.7 ? 0.3 : 0.2);
        const ambX = Math.sin(t * ambSpeed + i * 1.3) * 3 * ambScale;
        const ambY = Math.cos(t * (ambSpeed * 0.75) + i * 2.1) * 2.5 * ambScale;

        // Scroll target
        let sx = hx, sy2 = hy;

        if (phase > 0) {
          const getProjectPos = (): [number, number] => {
            const pEl = document.getElementById('section-projects');
            const pR = pEl?.getBoundingClientRect();
            const group = Math.floor(i / 12);
            const li = i % 12;
            const offs = SHAPES[group]?.[li] || [0, 0];
            const scale = isMobile ? 1.0 : 1.3;
            let cx: number, cy: number;
            if (pR) {
              cx = isMobile ? pR.left + pR.width * 0.5 : pR.left + pR.width * 0.58;
              const sp = pR.height / 4;
              cy = pR.top + sp * (0.8 + group * 1.05);
            } else {
              cx = vw * 0.58;
              cy = vh * (0.25 + group * 0.28);
            }
            return [cx + offs[0] * scale, cy + offs[1] * scale];
          };

          const getVagalumePos = (): [number, number] => {
            const vEl = document.getElementById('section-vagalume');
            const vR = vEl?.getBoundingClientRect();
            const vcx = vR ? (isMobile ? vR.left + vR.width * 0.5 : vR.left + vR.width * 0.65) : vw * 0.65;
            const vcy = vR ? vR.top + vR.height * 0.35 : vh * 0.35;
            const sc = isMobile ? 2.0 : 2.5;
            if (i < 7) {
              return [vcx + PAIN[i][0] * sc, vcy + PAIN[i][1] * sc];
            }
            const angle = (i / NODE_COUNT) * Math.PI * 2 + i * 0.5;
            const rad = 60 + (i % 7) * 22;
            return [vcx + Math.cos(angle) * rad, vcy + Math.sin(angle) * rad];
          };

          const getClosingPos = (): [number, number] => {
            const cEl = document.getElementById('section-closing');
            const cR = cEl?.getBoundingClientRect();
            const ccx = cR ? cR.left + cR.width * 0.5 : vw * 0.5;
            const ccy = cR ? cR.top + cR.height * 0.5 : vh * 0.5;
            return [ccx + CLOSING_OFFSETS[i][0] * vw, ccy + CLOSING_OFFSETS[i][1] * vh];
          };

          const getNotesPos = (): [number, number] => {
            const nEl = document.getElementById('section-notes');
            const nR = nEl?.getBoundingClientRect();
            const ncx = nR ? (isMobile ? nR.left + nR.width * 0.5 : nR.left + nR.width * 0.72) : vw * 0.72;
            const ncy = nR ? nR.top + nR.height * 0.5 : vh * 0.5;
            if (i < 7) {
              const sc = isMobile ? 1.1 : 1.3; // distilled: half of vagalume
              return [ncx + PAIN[i][0] * sc, ncy + PAIN[i][1] * sc];
            }
            // Outer nodes: settle toward an early, softer version of closing positions
            return [ncx + CLOSING_OFFSETS[i][0] * vw * 0.6, ncy + CLOSING_OFFSETS[i][1] * vh * 0.6];
          };

          if (phase <= 1) {
            const p = clamp01(phase);
            const [px, py] = getProjectPos();
            sx = lerp(hx, px, p);
            sy2 = lerp(hy, py, p);
          } else if (phase <= 2) {
            const p = clamp01(phase - 1);
            const [px, py] = getProjectPos();
            const [vx, vy] = getVagalumePos();
            sx = lerp(px, vx, p);
            sy2 = lerp(py, vy, p);
          } else if (phase <= 3) {
            const p = clamp01(phase - 2);
            const [vx, vy] = getVagalumePos();
            const [nxp, nyp] = getNotesPos();
            sx = lerp(vx, nxp, p);
            sy2 = lerp(vy, nyp, p);
          } else {
            const p = clamp01(phase - 3);
            const [nxp, nyp] = getNotesPos();
            const [cx, cy] = getClosingPos();
            sx = lerp(nxp, cx, p);
            sy2 = lerp(nyp, cy, p);
          }
        }

        // Blend hero and scroll
        const tx = lerp(sx, hx, heroBlend);
        const ty = lerp(sy2, hy, heroBlend);

        // Add ambient drift + signal nudge + reorganization
        const finalX = tx + ambX * Math.max(scrollBlend, 0.3) + nX[i] + rX[i];
        const finalY = ty + ambY * Math.max(scrollBlend, 0.3) + nY[i] + rY[i];

        if (heroBlend > 0.99) {
          // In hero: apply nudges directly for signal visibility
          X[i] = tx + nX[i] + rX[i];
          Y[i] = ty + nY[i] + rY[i];
        } else {
          const spd = Math.min(phase > 3.5 ? dt * 8 : dt * 3.5, 0.12);
          X[i] += (finalX - X[i]) * spd;
          Y[i] += (finalY - Y[i]) * spd;
        }

        // Glow (ripple + signal activation)
        if (rActive && heroBlend > 0.3) {
          const dx = X[i] - rO.x, dy = Y[i] - rO.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (Math.abs(d - rR) < 40) G[i] = Math.max(G[i], 1 - Math.abs(d - rR) / 40);
        }
        // Blend signal activation into glow (pushes toward active signal tier)
        G[i] = Math.max(G[i], nAct[i] * 0.9);
        G[i] *= (1 - dt * 1.5);
        if (G[i] < 0.01) G[i] = 0;
      }

      // ─── Draw: Hero polygons (fade with heroBlend) ───
      if (heroBlend > 0.01) {
        // Chaos polygons
        const cOp = (1 - mT) * 0.22 * heroBlend;
        if (cOp > 0.005) {
          ctx.lineWidth = 0.6;
          for (let cp = 0; cp < chaosPolys.current.length; cp++) {
            const idx = chaosPolys.current[cp];
            if (idx.length < 3) continue;
            const mg = Math.max(...idx.map(j => G[j]));
            ctx.strokeStyle = (useAccent && cp % 3 === 0) ? hsla(accent, cOp * 1.6) : (useAccent && mg > 0.05) ? hsla(accent, cOp * (0.5 + mg * 0.5)) : hsla(fg, cOp);
            ctx.beginPath();
            roundPoly(idx);
            ctx.stroke();
          }
        }

        // Order polygons
        const oOp = mT * 0.28 * heroBlend;
        if (oOp > 0.005) {
          ctx.lineWidth = 0.5;
          for (let p = 0; p < orderPolys.current.length; p++) {
            const idx = orderPolys.current[p];
            if (idx.length < 3) continue;
            const mg = Math.max(...idx.map(j => G[j]));
            const isS = useAccent && (p % 3 === 0);
            const ta = Math.min(1, (isS ? 1 : 0) + (useAccent ? mg : 0));
            ctx.strokeStyle = ta > 0.02 ? hsla(accent, oOp * (0.4 + ta * 0.5)) : hsla(fg, oOp);
            ctx.beginPath();
            roundPoly(idx);
            ctx.stroke();
          }
        }

        // Mid-transition proximity
        const midOp = Math.sin(mT * Math.PI) * 0.08 * heroBlend;
        if (midOp > 0.005) {
          ctx.lineWidth = 0.3;
          for (let i = 0; i < NODE_COUNT; i++) {
            for (let j = i + 1; j < NODE_COUNT; j++) {
              const dx = X[i] - X[j], dy = Y[i] - Y[j];
              const d = Math.sqrt(dx * dx + dy * dy);
              if (d < 80) {
                const eg = Math.max(G[i], G[j]);
                ctx.strokeStyle = (useAccent && eg > 0.05) ? hsla(accent, midOp + eg * 0.12) : hsla(fg, midOp);
                ctx.beginPath(); wire(X[i], Y[i], X[j], Y[j]); ctx.stroke();
              }
            }
          }
        }

        // Ripple ring
        if (rActive) {
          const ro = Math.max(0, 0.08 * (1 - rAge / 3)) * heroBlend;
          if (ro > 0.003) {
            ctx.strokeStyle = hsla(accent, ro);
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.arc(rO.x, rO.y, rR, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // ─── Draw: Project-specific structural edges ───
      if (scrollBlend > 0.01 && phase >= 0.3 && phase < 2.5) {
        const projAlpha = phase <= 1 ? clamp01((phase - 0.3) / 0.5) : clamp01(1 - (phase - 1) * 1.5);

        if (projAlpha > 0.01) {
          ctx.lineWidth = 0.6;
          for (let g = 0; g < 3; g++) {
            const edges = SHAPE_EDGES[g];
            const baseIdx = g * 12;
            const edgeOp = projAlpha * 0.28 * scrollBlend; // base lines ~25-30%

            for (const [a, b] of edges) {
              const ai = baseIdx + a, bi = baseIdx + b;
              if (ai >= NODE_COUNT || bi >= NODE_COUNT) continue;
              ctx.strokeStyle = hsla(accent, edgeOp);
              ctx.beginPath();
              wire(X[ai], Y[ai], X[bi], Y[bi]);
              ctx.stroke();
            }
          }

          // Subtle cross-group connections (3 thin lines between groups)
          if (projAlpha > 0.1) {
            ctx.lineWidth = 0.3;
            const crossOp = projAlpha * 0.15 * scrollBlend; // cross-group slightly subtler
            ctx.strokeStyle = hsla(accent, crossOp);
            // Group 0 → 1
            ctx.beginPath(); wire(X[11], Y[11], X[12], Y[12]); ctx.stroke();
            // Group 1 → 2
            ctx.beginPath(); wire(X[23], Y[23], X[24], Y[24]); ctx.stroke();
            // Group 0 → 2
            ctx.beginPath(); wire(X[6], Y[6], X[30], Y[30]); ctx.stroke();
          }
        }
      }

      // ─── Draw: Vagalume pain connections (thinned out in notes phase) ───
      if (phase > 1.3 && phase < 3.6) {
        // Fade in during vagalume, thin to a residual skeleton through notes, gone by closing
        const painConnAlpha = phase <= 2
          ? clamp01((phase - 1.5) / 0.4)
          : phase <= 3
            ? lerp(1, 0.45, clamp01(phase - 2))  // notes: dim to ~45% (residual skeleton)
            : clamp01(1 - (phase - 3.2) * 2.5) * 0.45; // fade out by closing

        if (painConnAlpha > 0.01) {
          ctx.lineWidth = 0.7;
          for (const [a, b] of PAIN_EDGES) {
            if (a >= NODE_COUNT || b >= NODE_COUNT) continue;
            ctx.strokeStyle = hsla(accent, painConnAlpha * 0.25);
            ctx.beginPath();
            wire(X[a], Y[a], X[b], Y[b]);
            ctx.stroke();
          }
        }

        // Outer node proximity connections — only visible while in vagalume, off in notes
        if (painConnAlpha > 0.05 && phase < 2.7) {
          const outerAlpha = clamp01(1 - Math.max(0, phase - 2.4) * 4);
          ctx.lineWidth = 0.4;
          for (let i = 7; i < NODE_COUNT; i++) {
            for (let j = i + 1; j < NODE_COUNT; j++) {
              const dx = X[i] - X[j], dy = Y[i] - Y[j];
              const d = Math.sqrt(dx * dx + dy * dy);
              if (d < 70) {
                ctx.strokeStyle = hsla(accent, painConnAlpha * 0.15 * (1 - d / 70) * outerAlpha);
                ctx.beginPath(); wire(X[i], Y[i], X[j], Y[j]); ctx.stroke();
              }
            }
          }
        }
      }

      // ─── Draw: Extra pain nodes (idle-spawned) ───
      if (epn.length > 0) {
        for (const ep of epn) {
          const sz = 1.5 + ep.intensity * 3.5;
          const op = ep.intensity * 0.45;
          // Node
          ctx.fillStyle = hsla(accent, op);
          ctx.beginPath();
          ctx.arc(ep.x, ep.y, sz, 0, Math.PI * 2);
          ctx.fill();
          // Halo
          if (ep.intensity > 0.3) {
            ctx.fillStyle = hsla(accent, ep.intensity * 0.06);
            ctx.beginPath();
            ctx.arc(ep.x, ep.y, sz + 10, 0, Math.PI * 2);
            ctx.fill();
          }
          // Connect to nearest main pain node
          let minD = Infinity, nearest = 0;
          for (let pi = 0; pi < 7; pi++) {
            const dx = X[pi] - ep.x, dy = Y[pi] - ep.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            if (d < minD) { minD = d; nearest = pi; }
          }
          if (minD < 150 && ep.intensity > 0.2) {
            ctx.strokeStyle = hsla(accent, ep.intensity * 0.12);
            ctx.lineWidth = 0.4;
            ctx.beginPath();
            wire(ep.x, ep.y, X[nearest], Y[nearest]);
            ctx.stroke();
          }
        }
      }

      // ─── Draw: Signal edge pulses ───
      for (const sig of sigs) {
        const age = t - sig.startTime;
        for (const [a, b] of sig.edges) {
          const ai = a + sig.baseIdx, bi = b + sig.baseIdx;
          if (ai >= NODE_COUNT || bi >= NODE_COUNT) continue;
          const distA = sig.distances.get(a) ?? 99;
          const distB = sig.distances.get(b) ?? 99;
          const minDist = Math.min(distA, distB);
          const edgeArrival = minDist * SIGNAL_HOP_TIME;
          const edgeProgress = (age - edgeArrival) / SIGNAL_HOP_TIME;

          // Draw traveling pulse segment along this edge
          if (edgeProgress > -0.2 && edgeProgress < 1.5) {
            const pulseStart = clamp01(edgeProgress);
            const pulseEnd = clamp01(edgeProgress + 0.4);
            if (pulseEnd > pulseStart) {
              const x1 = X[ai], y1 = Y[ai], x2 = X[bi], y2 = Y[bi];
              // Direction: from lower-distance node to higher
              const forward = distA <= distB;
              const sx1 = forward ? lerp(x1, x2, pulseStart) : lerp(x2, x1, pulseStart);
              const sy1 = forward ? lerp(y1, y2, pulseStart) : lerp(y2, y1, pulseStart);
              const sx2 = forward ? lerp(x1, x2, pulseEnd) : lerp(x2, x1, pulseEnd);
              const sy2 = forward ? lerp(y1, y2, pulseEnd) : lerp(y2, y1, pulseEnd);

              const pulseAlpha = (1 - Math.abs(edgeProgress - 0.5)) * 0.85; // active signal 80-100%
              ctx.strokeStyle = hsla(accent, pulseAlpha);
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(sx1, sy1);
              ctx.lineTo(sx2, sy2);
              ctx.stroke();
            }
          }
        }
      }

      // ─── Draw: Closing structural lines ───
      if (phase > 3.5) {
        const closeT = clamp01((phase - 3.5) * 2);
        const lineAlpha = closeT * 0.28;
        if (lineAlpha > 0.003) {
          ctx.lineWidth = 0.7;
          for (const [a, b] of CLOSING_EDGES) {
            if (a >= NODE_COUNT || b >= NODE_COUNT) continue;
            // Only draw if both nodes are structural
            if (!CLOSING_STRUCTURAL_NODES.has(a) || !CLOSING_STRUCTURAL_NODES.has(b)) continue;
            ctx.strokeStyle = hsla(accent, lineAlpha);
            ctx.beginPath();
            wire(X[a], Y[a], X[b], Y[b]);
            ctx.stroke();
          }
        }
      }

      // ─── Draw: Node tapers (thick core beside each dot, thinning along the wire) ───
      // Filled wedges (not round-capped strokes) so overlapping tapers at a node
      // merge into a soft core instead of a starburst.
      const tr = trailRef.current;
      if (tr > 0.01 && activeEdges) {
        for (const [a, b] of activeEdges) {
          for (const [p, q] of [[a, b], [b, a]]) {
            const dx = X[q] - X[p], dy = Y[q] - Y[p];
            const d = Math.hypot(dx, dy);
            if (d < 1) continue;
            const ux = dx / d, uy = dy / d;
            const px = -uy, py = ux; // perpendicular
            const L = Math.min(d * 0.5, 10 + tr * 26);
            const w0 = (0.5 + tr * 1.7) * dotRef.current; // half-width at the dot
            const w1 = 0.12; // half-width at the tip (nearly a point)
            const col = (useAccent && G[p] > 0.05) || (useAccent && p % 4 === 0) ? accent : fg;
            ctx.fillStyle = hsla(col, 0.16 + 0.3 * tr);
            ctx.beginPath();
            ctx.moveTo(X[p] + px * w0, Y[p] + py * w0);
            ctx.lineTo(X[p] + ux * L + px * w1, Y[p] + uy * L + py * w1);
            ctx.lineTo(X[p] + ux * L - px * w1, Y[p] + uy * L - py * w1);
            ctx.lineTo(X[p] - px * w0, Y[p] - py * w0);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // ─── Draw: Nodes ───
      const closeFade = phase > 3.5 ? 1 - clamp01((phase - 3.5) * 2) * 0.7 : 1;
      const closeStructFade = phase > 3.5 ? clamp01((phase - 3.5) * 2) : 0;

      for (let i = 0; i < NODE_COUNT; i++) {
        const isStructural = CLOSING_STRUCTURAL_NODES.has(i);
        const nodeFade = isStructural ? (1 - closeStructFade * 0.1) : closeFade;
        const baseR = 1.5 * dotRef.current;
        const baseOp = 0.50 * nodeFade; // nodes at 50% opacity

        // Hero-mode styled nodes
        if (heroBlend > 0.3) {
          const isKey = useAccent && (i % 4 === 0);
          const glow = G[i];
          if (glow > 0.05 || isKey) {
            const ai = Math.max(glow, isKey ? 1 : 0);
            const sz = baseR * (1 + glow * 0.8 + (isKey ? 0.4 : 0));
            ctx.fillStyle = hsla(accent, (baseOp + ai * 0.45) * heroBlend); // active glow toward 80-100%
            ctx.beginPath();
            ctx.arc(X[i], Y[i], sz, 0, Math.PI * 2);
            ctx.fill();
            if (glow > 0.2) {
              ctx.strokeStyle = hsla(accent, glow * 0.15 * heroBlend);
              ctx.lineWidth = 0.3;
              ctx.beginPath();
              ctx.arc(X[i], Y[i], sz + 4, 0, Math.PI * 2);
              ctx.stroke();
            }
            continue;
          }
        }

        // Scroll-mode / default nodes
        // Pain styling only in vagalume phase (1.5–2.5), fades out before closing
        const isPainPhase = phase > 1.5 && phase < 2.5 && i < 7;
        const painI = isPainPhase ? clamp01((phase - 1.5) * 2) * clamp01(1 - (phase - 2.2) * 3.3) : 0;
        const r = baseR + painI * 2.5;
        const op = baseOp + painI * 0.35;

        // Blend fill between fg (hero) and accent (scroll)
        const fgOp = (0.1 + mT * 0.2) * heroBlend;
        const acOp = op * scrollBlend;

        if (fgOp > acOp) {
          ctx.fillStyle = hsla(fg, fgOp * nodeFade);
        } else {
          ctx.fillStyle = hsla(accent, Math.max(fgOp, acOp) * nodeFade);
        }

        ctx.beginPath();
        ctx.arc(X[i], Y[i], r, 0, Math.PI * 2);
        ctx.fill();

        // Pain glow halo (only during vagalume, fades before closing)
        if (painI > 0.3) {
          ctx.fillStyle = hsla(accent, painI * 0.08);
          ctx.beginPath();
          ctx.arc(X[i], Y[i], r + 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener('resize', init);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 z-0 pointer-events-none" />;
};

export default ScrollMorphCanvas;
