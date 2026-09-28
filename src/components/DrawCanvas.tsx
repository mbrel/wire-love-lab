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

type Pt = { x: number; y: number };
type Stroke = { pts: Pt[]; dots: number[]; seed: number; done: number };
type Signal = { stroke: number; t: number };

const STEP = 5; // px between sampled points
const PAUSE_MS = 220; // holding still this long drops a dot

/**
 * Empty canvas where one continuous line follows the cursor. Pausing drops a
 * dot; once released, the line breathes like the core wire canvas.
 */
export default function DrawCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const state = useRef({
    strokes: [] as Stroke[],
    signals: [] as Signal[],
    ripple: null as null | { x: number; y: number; start: number },
    mouse: null as null | Pt,
    drawing: false,
    lastMove: 0,
  });

  useEffect(() => {
    const s = state.current;
    s.strokes = [];
    s.signals = [];
    s.ripple = null;
  }, [props.clearSignal]);

  useEffect(() => {
    const s = state.current;
    const st = s.strokes[s.strokes.length - 1];
    if (!props.transitionSignal || !st) return;
    const d = st.pts[st.dots[st.dots.length - 1] ?? 0]!;
    s.ripple = { x: d.x, y: d.y, start: performance.now() };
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
    const cur = () => s.strokes[s.strokes.length - 1];

    const down = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      s.drawing = true;
      s.lastMove = performance.now();
      s.strokes.push({ pts: [p], dots: [0], seed: Math.random() * 100, done: 0 });
    };
    const move = (e: PointerEvent) => {
      const p = pos(e);
      s.mouse = p;
      const st = cur();
      if (!s.drawing || !st) return;
      let last = st.pts[st.pts.length - 1]!;
      let d = Math.hypot(p.x - last.x, p.y - last.y);
      if (d < STEP) return;
      s.lastMove = performance.now();
      while (d >= STEP) {
        const t = STEP / d;
        last = { x: last.x + (p.x - last.x) * t, y: last.y + (p.y - last.y) * t };
        st.pts.push(last);
        d = Math.hypot(p.x - last.x, p.y - last.y);
      }
    };
    const up = () => {
      const st = cur();
      if (s.drawing && st) {
        const end = st.pts.length - 1;
        if (st.dots[st.dots.length - 1] !== end) st.dots.push(end);
        st.done = performance.now();
      }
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

    // Smooth a polyline with a moving average; softness widens the window.
    const smooth = (pts: Pt[], radius: number) => {
      if (radius < 1) return pts;
      return pts.map((_, i) => {
        if (i === 0 || i === pts.length - 1) return pts[i]!;
        let x = 0, y = 0, n = 0;
        for (let k = -radius; k <= radius; k++) {
          const q = pts[Math.min(pts.length - 1, Math.max(0, i + k))]!;
          x += q.x; y += q.y; n++;
        }
        return { x: x / n, y: y / n };
      });
    };

    const frame = (now: number) => {
      const p = propsRef.current;
      const r = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, r.width, r.height);
      const cs = getComputedStyle(document.documentElement);
      const fg = cs.getPropertyValue("--wire-foreground").trim() || "0 0% 40%";
      const ac = cs.getPropertyValue("--wire-accent").trim() || "215 100% 62%";
      const base = p.accentStructure ? ac : fg;
      const col = (c: string, a: number) => `hsl(${c} / ${a})`;

      // Pause detection: holding still while drawing drops a dot.
      const live = cur();
      if (s.drawing && live && now - s.lastMove > PAUSE_MS) {
        const end = live.pts.length - 1;
        if (live.dots[live.dots.length - 1] !== end) live.dots.push(end);
      }

      const ripple = s.ripple;
      const rippleR = ripple ? ((now - ripple.start) / 1000) * 200 : -1;
      if (ripple && rippleR > 600) s.ripple = null;
      const glow = (x: number, y: number) => {
        if (!ripple || rippleR < 0) return 0;
        const d = Math.abs(Math.hypot(x - ripple.x, y - ripple.y) - rippleR);
        return Math.max(0, 1 - d / 40) * Math.max(0, 1 - rippleR / 600);
      };

      // Compute the animated shape of each stroke.
      const shapes = s.strokes.map((st, si) => {
        const isLive = s.drawing && si === s.strokes.length - 1;
        const breathe = isLive ? 0 : Math.min(1, (now - st.done) / 900);
        const amp = (2 + p.morph * 9) * breathe;
        const src = smooth(st.pts, Math.round(p.curvature * 8));
        return src.map((q, i) => {
          const a = src[Math.max(0, i - 1)]!;
          const b = src[Math.min(src.length - 1, i + 1)]!;
          const dx = b.x - a.x, dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const w =
            Math.sin(now * 0.0011 + i * 0.07 + st.seed) * 0.7 +
            Math.sin(now * 0.0007 + i * 0.023 + st.seed * 2) * 0.3;
          let x = q.x + (-dy / len) * w * amp;
          let y = q.y + (dx / len) * w * amp;
          if (p.cursorPull && s.mouse && !s.drawing) {
            const md = Math.hypot(s.mouse.x - x, s.mouse.y - y);
            const f = Math.max(0, 1 - md / 120) * 0.35;
            x += (s.mouse.x - x) * f;
            y += (s.mouse.y - y) * f;
          }
          return { x, y };
        });
      });

      // The line
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(p.dash > 0.01 ? [10 - p.dash * 7, 1 + p.dash * 11] : []);
      for (const pts of shapes) {
        if (pts.length < 2) continue;
        const mid = pts[Math.floor(pts.length / 2)]!;
        const g = glow(mid.x, mid.y);
        ctx.strokeStyle = g > 0.05 ? col(ac, 0.5 + g * 0.5) : col(base, 0.6);
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length - 1; i++) {
          const a = pts[i]!, b = pts[i + 1]!;
          ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        const l = pts[pts.length - 1]!;
        ctx.lineTo(l.x, l.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Travelling signals run along the line.
      const finished = s.strokes.map((st, i) => i).filter((i) => shapes[i]!.length > 4 && !(s.drawing && i === s.strokes.length - 1));
      if (p.travellingSignals && finished.length) {
        if (now - lastSignal > 900) {
          lastSignal = now;
          s.signals.push({ stroke: finished[Math.floor(Math.random() * finished.length)]!, t: 0 });
        }
        s.signals = s.signals.filter((sg) => sg.t <= 1 && shapes[sg.stroke]);
        for (const sg of s.signals) {
          const pts = shapes[sg.stroke]!;
          sg.t += 3 / pts.length / 1.2;
          const q = pts[Math.min(pts.length - 1, Math.floor(sg.t * (pts.length - 1)))]!;
          ctx.fillStyle = col(ac, 0.95);
          ctx.beginPath();
          ctx.arc(q.x, q.y, 2.2 * p.dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      } else s.signals = [];

      // Dots where the cursor paused
      s.strokes.forEach((st, si) => {
        const pts = shapes[si]!;
        for (const di of st.dots) {
          const q = pts[di];
          if (!q) continue;
          const g = glow(q.x, q.y);
          ctx.fillStyle = g > 0.05 ? col(ac, 1) : col(base, 0.95);
          ctx.beginPath();
          ctx.arc(q.x, q.y, 2 * p.dotSize * (1 + g), 0, Math.PI * 2);
          ctx.fill();
        }
      });

      if (ripple && rippleR >= 0) {
        ctx.strokeStyle = col(ac, 0.35 * Math.max(0, 1 - rippleR / 600));
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, rippleR, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (s.strokes.length === 0) {
        ctx.fillStyle = col(fg, 0.5);
        ctx.font = "13px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Draw a line — pause to drop a dot", r.width / 2, r.height / 2);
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
