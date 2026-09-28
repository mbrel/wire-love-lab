import { useEffect, useRef } from "react";

type Props = {
  morph: number;
  curvature: number;
  dash: number;
  dotSize: number;
  accentStructure: boolean;
  cursorPull: boolean;
  travellingSignals: boolean;
  transitionSignal: number;
  clearSignal: number;
};

type Node = { x: number; y: number; born: number };
type Edge = { a: number; b: number };
type Signal = { edge: number; t: number; dir: 1 | -1 };

const SPACING = 26;

/** Empty canvas where dragging drops dots joined by wires, styled by the panel controls. */
export default function DrawCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const state = useRef({
    nodes: [] as Node[],
    edges: [] as Edge[],
    signals: [] as Signal[],
    ripple: null as null | { x: number; y: number; start: number },
    mouse: null as null | { x: number; y: number },
    drawing: false,
    last: -1,
  });

  useEffect(() => {
    const s = state.current;
    s.nodes = [];
    s.edges = [];
    s.signals = [];
    s.ripple = null;
    s.last = -1;
  }, [props.clearSignal]);

  useEffect(() => {
    const s = state.current;
    if (!props.transitionSignal || s.nodes.length === 0) return;
    const n = s.nodes[s.last >= 0 ? s.last : s.nodes.length - 1]!;
    s.ripple = { x: n.x, y: n.y, start: performance.now() };
  }, [props.transitionSignal]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const s = state.current;
    let raf = 0;
    let lastSignal = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const addNode = (x: number, y: number) => {
      const p = propsRef.current;
      const idx = s.nodes.length;
      s.nodes.push({ x, y, born: performance.now() });
      if (s.last >= 0) s.edges.push({ a: s.last, b: idx });
      // Morph adds extra links to nearby dots, building a web.
      const extra = Math.round(p.morph * 3);
      if (extra > 0) {
        const near = s.nodes
          .map((n, i) => ({ i, d: Math.hypot(n.x - x, n.y - y) }))
          .filter((o) => o.i !== idx && o.i !== s.last && o.d < 90 + p.morph * 60)
          .sort((a, b) => a.d - b.d)
          .slice(0, extra);
        for (const o of near) s.edges.push({ a: o.i, b: idx });
      }
      s.last = idx;
    };

    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      s.drawing = true;
      s.last = -1;
      const p = pos(e);
      addNode(p.x, p.y);
    };
    const move = (e: PointerEvent) => {
      const p = pos(e);
      s.mouse = p;
      if (!s.drawing || s.last < 0) return;
      const l = s.nodes[s.last]!;
      const d = Math.hypot(p.x - l.x, p.y - l.y);
      if (d >= SPACING) {
        const steps = Math.floor(d / SPACING);
        for (let i = 1; i <= steps; i++) {
          const cur = s.nodes[s.last]!;
          const t = SPACING / Math.hypot(p.x - cur.x, p.y - cur.y);
          addNode(cur.x + (p.x - cur.x) * t, cur.y + (p.y - cur.y) * t);
        }
      }
    };
    const up = () => {
      s.drawing = false;
    };
    const leave = () => {
      s.mouse = null;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", leave);

    const frame = (now: number) => {
      const p = propsRef.current;
      const r = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, r.width, r.height);
      const cs = getComputedStyle(document.documentElement);
      const fg = cs.getPropertyValue("--wire-foreground").trim() || "0 0% 40%";
      const ac = cs.getPropertyValue("--wire-accent").trim() || "215 100% 62%";
      const base = p.accentStructure ? ac : fg;
      const col = (c: string, a: number) => `hsl(${c} / ${a})`;

      const ripple = s.ripple;
      const rippleR = ripple ? ((now - ripple.start) / 1000) * 200 : -1;
      if (ripple && rippleR > 600) s.ripple = null;
      const glow = (x: number, y: number) => {
        if (!ripple || rippleR < 0) return 0;
        const d = Math.abs(Math.hypot(x - ripple.x, y - ripple.y) - rippleR);
        return Math.max(0, 1 - d / 40) * Math.max(0, 1 - rippleR / 600);
      };

      const ctrl = (a: Node, b: Node) => {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        let cx = mx + (-dy / len) * len * 0.35 * p.curvature;
        let cy = my + (dx / len) * len * 0.35 * p.curvature;
        if (p.cursorPull && s.mouse && !s.drawing) {
          const md = Math.hypot(s.mouse.x - mx, s.mouse.y - my);
          const f = Math.max(0, 1 - md / 140) * 0.5;
          cx += (s.mouse.x - cx) * f;
          cy += (s.mouse.y - cy) * f;
        }
        return { cx, cy };
      };

      // Wires
      ctx.lineWidth = 1;
      ctx.setLineDash(p.dash > 0.01 ? [10 - p.dash * 7, 1 + p.dash * 11] : []);
      for (const e of s.edges) {
        const a = s.nodes[e.a]!;
        const b = s.nodes[e.b]!;
        const { cx, cy } = ctrl(a, b);
        const g = glow((a.x + b.x) / 2, (a.y + b.y) / 2);
        ctx.strokeStyle = g > 0.05 ? col(ac, 0.5 + g * 0.5) : col(base, 0.55);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(cx, cy, b.x, b.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Travelling signals
      if (p.travellingSignals && s.edges.length) {
        if (now - lastSignal > 600) {
          lastSignal = now;
          s.signals.push({ edge: Math.floor(Math.random() * s.edges.length), t: 0, dir: 1 });
        }
        s.signals = s.signals.filter((sg) => sg.edge < s.edges.length && sg.t <= 1);
        for (const sg of s.signals) {
          sg.t += 0.025;
          if (sg.t > 1) {
            const end = s.edges[sg.edge]!.b;
            const next = s.edges.findIndex((e) => e.a === end);
            if (next >= 0) {
              sg.edge = next;
              sg.t = 0;
            }
          }
          const e = s.edges[sg.edge];
          if (!e || sg.t > 1) continue;
          const a = s.nodes[e.a]!;
          const b = s.nodes[e.b]!;
          const { cx, cy } = ctrl(a, b);
          const t = sg.t;
          const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * cx + t * t * b.x;
          const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * cy + t * t * b.y;
          ctx.fillStyle = col(ac, 0.95);
          ctx.beginPath();
          ctx.arc(x, y, 2.2 * p.dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      } else s.signals = [];

      // Dots
      for (const n of s.nodes) {
        const age = Math.min(1, (now - n.born) / 250);
        const g = glow(n.x, n.y);
        ctx.fillStyle = g > 0.05 ? col(ac, 1) : col(base, 0.9);
        ctx.beginPath();
        ctx.arc(n.x, n.y, 1.5 * p.dotSize * (0.4 + age * 0.6) * (1 + g), 0, Math.PI * 2);
        ctx.fill();
      }

      // Ripple ring
      if (ripple && rippleR >= 0) {
        ctx.strokeStyle = col(ac, 0.35 * Math.max(0, 1 - rippleR / 600));
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, rippleR, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (s.nodes.length === 0) {
        ctx.fillStyle = col(fg, 0.5);
        ctx.font = "13px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Click and drag to draw", r.width / 2, r.height / 2);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full cursor-crosshair touch-none" />;
}
