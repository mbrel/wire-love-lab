import { useEffect, useRef } from "react";

type Props = {
  morph: number;
  curvature: number;
  dash: number;
  dotSize: number;
  accentStructure: boolean;
  cursorPull: boolean;
  transitionSignal: number;
  resetSignal: number;
};

type Pt = { x: number; y: number };

const SNAP = 18; // px: how close the cursor must pass to catch a dot

/**
 * Play mode: a shape of dots appears. Drag from any dot and pass over the
 * others to connect them all in one line. When every dot is joined the
 * shape breathes like the core canvas. No travelling signals here.
 */
export default function PlayCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const state = useRef({
    dots: [] as (Pt & { seed: number })[],
    path: [] as number[],
    mouse: null as null | Pt,
    dragging: false,
    done: 0,
    ripple: null as null | { x: number; y: number; start: number },
    w: 0,
    h: 0,
  });

  const newShape = () => {
    const s = state.current;
    const m = propsRef.current.morph;
    // Complexity grows with Morph: more dots and more intricate silhouettes.
    const n = 6 + Math.round(m * 12) + Math.floor(Math.random() * 2);
    const cx = s.w / 2, cy = s.h / 2;
    const R = Math.min(s.w, s.h) * 0.36;
    const rot = Math.random() * Math.PI * 2;
    const kinds = m < 0.3 ? ["ring", "star"] : ["ring", "star", "rose", "rose"];
    const kind = kinds[Math.floor(Math.random() * kinds.length)]!;
    const lobes = 2 + Math.floor(Math.random() * 3);
    const order = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
    s.dots = order.map((i) => {
      const t = (i / n) * Math.PI * 2;
      const a = rot + t;
      let r: number;
      if (kind === "star") r = R * (i % 2 ? 0.5 : 1) * (0.9 + Math.random() * 0.1);
      else if (kind === "rose") r = R * (0.35 + 0.65 * Math.abs(Math.cos((lobes * t) / 2)));
      else r = R * (0.6 + Math.random() * 0.4);
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, seed: Math.random() * 100 };
    });
    s.path = [];
    s.done = 0;
    s.dragging = false;
    s.ripple = null;
  };

  useEffect(() => {
    if (state.current.w) newShape();
  }, [props.resetSignal]);

  useEffect(() => {
    const s = state.current;
    if (!props.transitionSignal || !s.dots.length) return;
    const d = s.dots[s.path[s.path.length - 1] ?? 0]!;
    s.ripple = { x: d.x, y: d.y, start: performance.now() };
  }, [props.transitionSignal]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const s = state.current;
    let raf = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = r.width * dpr;
      canvas.height = r.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const first = !s.w;
      s.w = r.width;
      s.h = r.height;
      if (first) newShape();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const pos = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const hit = (p: Pt) =>
      s.dots.findIndex((d, i) => !s.path.includes(i) && Math.hypot(d.x - p.x, d.y - p.y) < SNAP);

    const down = (e: PointerEvent) => {
      if (s.done) return;
      const p = pos(e);
      const last = s.path[s.path.length - 1];
      // Continue from the last dot, or start fresh on any dot.
      if (last !== undefined && Math.hypot(s.dots[last]!.x - p.x, s.dots[last]!.y - p.y) < SNAP) {
        s.dragging = true;
      } else {
        const i = s.dots.findIndex((d) => Math.hypot(d.x - p.x, d.y - p.y) < SNAP);
        if (i < 0) return;
        s.path = [i];
        s.dragging = true;
      }
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const p = pos(e);
      s.mouse = p;
      if (!s.dragging) return;
      const i = hit(p);
      if (i >= 0) {
        s.path.push(i);
        if (s.path.length === s.dots.length) {
          s.path.push(s.path[0]!); // close the shape
          s.done = performance.now();
          s.dragging = false;
          s.ripple = { x: s.dots[i]!.x, y: s.dots[i]!.y, start: s.done };
        }
      }
    };
    const up = () => {
      s.dragging = false;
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
      ctx.clearRect(0, 0, s.w, s.h);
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

      // Breathing once complete
      const breathe = s.done ? Math.min(1, (now - s.done) / 900) : 0;
      const amp = (3 + p.morph * 10) * breathe;
      const pts = s.dots.map((d) => {
        let x = d.x + Math.sin(now * 0.0011 + d.seed) * amp;
        let y = d.y + Math.cos(now * 0.0009 + d.seed * 1.7) * amp;
        if (p.cursorPull && s.mouse && !s.dragging) {
          const md = Math.hypot(s.mouse.x - x, s.mouse.y - y);
          const f = Math.max(0, 1 - md / 120) * 0.3;
          x += (s.mouse.x - x) * f;
          y += (s.mouse.y - y) * f;
        }
        return { x, y };
      });

      // Connected line, corners softened by curvature
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash(p.dash > 0.01 ? [10 - p.dash * 7, 1 + p.dash * 11] : []);
      const line = s.path.map((i) => pts[i]!);
      if (s.dragging && s.mouse && line.length) line.push(s.mouse);
      if (line.length > 1) {
        const closed = !!s.done;
        const mid = line[Math.floor(line.length / 2)]!;
        const g = glow(mid.x, mid.y);
        ctx.strokeStyle = g > 0.05 || closed ? col(ac, 0.55 + g * 0.45) : col(base, 0.6);
        ctx.beginPath();
        const k = p.curvature * 0.5;
        ctx.moveTo(line[0]!.x, line[0]!.y);
        for (let i = 1; i < line.length; i++) {
          const a = line[i]!;
          const nx = line[i + 1];
          if (k > 0.01 && nx) {
            const ax = a.x + (line[i - 1]!.x - a.x) * k, ay = a.y + (line[i - 1]!.y - a.y) * k;
            const bx = a.x + (nx.x - a.x) * k, by = a.y + (nx.y - a.y) * k;
            ctx.lineTo(ax, ay);
            ctx.quadraticCurveTo(a.x, a.y, bx, by);
          } else ctx.lineTo(a.x, a.y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Completion payoff: surge pulses race both ways, lattice reveals, nodes bloom.
      const SURGE = 1600;
      const n = s.dots.length;
      const t = s.done ? (now - s.done) / SURGE : -1;
      const bloom = new Array(n).fill(0);
      if (s.done && s.path.length > n) {
        const ring = s.path.slice(0, n).map((i) => pts[i]!);
        // Lattice chords
        const la = Math.min(1, Math.max(0, (t - 0.5) / 1)) * 0.22;
        if (la > 0) {
          ctx.strokeStyle = col(ac, la);
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          const skips = n >= 8 ? [2, Math.floor(n / 2)] : [Math.floor(n / 2)];
          for (let k = 0; k < n; k++)
            for (const sk of skips) {
              const b = ring[(k + sk) % n]!;
              ctx.moveTo(ring[k]!.x, ring[k]!.y);
              ctx.lineTo(b.x, b.y);
            }
          ctx.stroke();
        }
        const at = (f: number) => {
          const u = (((f % 1) + 1) % 1) * n;
          const k = Math.floor(u), a = ring[k % n]!, b = ring[(k + 1) % n]!, q = u - k;
          return { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q };
        };
        if (t >= 0 && t < 1) {
          for (const dir of [1, -1]) {
            for (let j = 0; j < 8; j++) {
              const f = dir > 0 ? t - j * 0.012 : 1 - t + j * 0.012;
              const q = at(f);
              ctx.fillStyle = col(ac, (1 - j / 8) * 0.9);
              ctx.beginPath();
              ctx.arc(q.x, q.y, (3.2 - j * 0.3) * p.dotSize, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        s.path.slice(0, n).forEach((di, k) => {
          const f = k / n;
          const hits = [s.done + f * SURGE, s.done + (1 - f) * SURGE];
          bloom[di] = Math.max(...hits.map((h) => (now >= h ? Math.max(0, 1 - (now - h) / 600) : 0)));
        });
      }

      // Dots: hollow until caught, filled once connected
      pts.forEach((q, i) => {
        const caught = s.path.includes(i);
        const g = glow(q.x, q.y);
        const b = bloom[i] ?? 0;
        const r = 3 * p.dotSize * (1 + g + b * 0.8);
        if (b > 0.01) {
          ctx.strokeStyle = col(ac, b * 0.5);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(q.x, q.y, r + (1 - b) * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
        if (caught) {
          ctx.fillStyle = g > 0.05 || s.done ? col(ac, 1) : col(base, 0.95);
          ctx.fill();
        } else {
          const pulse = 0.5 + 0.3 * Math.sin(now * 0.004 + i);
          ctx.strokeStyle = col(base, pulse);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      });

      if (ripple && rippleR >= 0) {
        ctx.strokeStyle = col(ac, 0.35 * Math.max(0, 1 - rippleR / 600));
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, rippleR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = col(fg, 0.6);
      ctx.font = "13px Inter, sans-serif";
      ctx.textAlign = "center";
      const caught = Math.min(s.path.length, s.dots.length);
      const msg = s.done
        ? "Circuit closed · try New shape"
        : s.path.length
          ? `${caught} / ${s.dots.length} dots connected`
          : "Drag from a dot and connect them all";
      ctx.fillText(msg, s.w / 2, s.h - 24);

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

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full cursor-pointer touch-none" />;
}
