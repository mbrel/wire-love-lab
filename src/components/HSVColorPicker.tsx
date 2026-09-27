import { useState, useRef, useCallback, useEffect } from "react";

// ─── HSV ↔ RGB ↔ HEX helpers ───

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60)       { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else              { r1 = c; b1 = x; }
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const r1 = r / 255, g1 = g / 255, b1 = b / 255;
  const max = Math.max(r1, g1, b1), min = Math.min(r1, g1, b1);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r1) h = 60 * (((g1 - b1) / d) % 6);
    else if (max === g1) h = 60 * ((b1 - r1) / d + 2);
    else h = 60 * ((r1 - g1) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace("#", "");
  return [
    parseInt(m.substring(0, 2), 16),
    parseInt(m.substring(2, 4), 16),
    parseInt(m.substring(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

// ─── Component ───

interface HSVColorPickerProps {
  value: string;           // current hex e.g. "#3366FF"
  onChange: (hex: string) => void;
}

export function HSVColorPicker({ value, onChange }: HSVColorPickerProps) {
  const [rgb, setRgb] = useState<[number, number, number]>(() => hexToRgb(value));
  const [hsv, setHsv] = useState<[number, number, number]>(() => rgbToHsv(...hexToRgb(value)));

  // Sync external value changes
  useEffect(() => {
    const r = hexToRgb(value);
    setRgb(r);
    setHsv(rgbToHsv(...r));
  }, [value]);

  const emit = useCallback(
    (h: number, s: number, v: number) => {
      const newRgb = hsvToRgb(h, s, v);
      setHsv([h, s, v]);
      setRgb(newRgb);
      onChange(rgbToHex(...newRgb));
    },
    [onChange],
  );

  // ── Saturation / Value panel ──
  const svRef = useRef<HTMLDivElement>(null);
  const draggingSV = useRef(false);

  const updateSV = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svRef.current?.getBoundingClientRect();
      if (!rect) return;
      const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
      emit(hsv[0], s, v);
    },
    [hsv, emit],
  );

  const onSVPointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      draggingSV.current = true;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      updateSV(e.clientX, e.clientY);
    },
    [updateSV],
  );

  const onSVPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!draggingSV.current) return;
      updateSV(e.clientX, e.clientY);
    },
    [updateSV],
  );

  const onSVPointerUp = useCallback(() => {
    draggingSV.current = false;
  }, []);

  // ── Hue slider ──
  const hueRef = useRef<HTMLDivElement>(null);
  const draggingHue = useRef(false);

  const updateHue = useCallback(
    (clientX: number) => {
      const rect = hueRef.current?.getBoundingClientRect();
      if (!rect) return;
      const h = Math.max(0, Math.min(359.99, ((clientX - rect.left) / rect.width) * 360));
      emit(h, hsv[1], hsv[2]);
    },
    [hsv, emit],
  );

  const onHuePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      draggingHue.current = true;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      updateHue(e.clientX);
    },
    [updateHue],
  );

  const onHuePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!draggingHue.current) return;
      updateHue(e.clientX);
    },
    [updateHue],
  );

  const onHuePointerUp = useCallback(() => {
    draggingHue.current = false;
  }, []);

  // ── RGB input handler ──
  const handleRgbChange = useCallback(
    (channel: 0 | 1 | 2, val: string) => {
      const n = Math.max(0, Math.min(255, parseInt(val) || 0));
      const newRgb: [number, number, number] = [...rgb];
      newRgb[channel] = n;
      const newHsv = rgbToHsv(...newRgb);
      setRgb(newRgb);
      setHsv(newHsv);
      onChange(rgbToHex(...newRgb));
    },
    [rgb, onChange],
  );

  const hueColor = `hsl(${hsv[0]}, 100%, 50%)`;

  return (
    <div className="space-y-4">
      {/* SV panel */}
      <div
        ref={svRef}
        className="relative w-full cursor-crosshair touch-none select-none"
        style={{
          height: "200px",
          backgroundColor: hueColor,
          backgroundImage:
            "linear-gradient(to right, #fff, transparent), linear-gradient(to top, #000, transparent)",
          borderRadius: "2px",
        }}
        onPointerDown={onSVPointerDown}
        onPointerMove={onSVPointerMove}
        onPointerUp={onSVPointerUp}
      >
        {/* Thumb */}
        <div
          className="absolute pointer-events-none"
          style={{
            left: `${hsv[1] * 100}%`,
            top: `${(1 - hsv[2]) * 100}%`,
            width: 14,
            height: 14,
            borderRadius: "50%",
            border: "2px solid #fff",
            boxShadow: "0 0 0 1px rgba(0,0,0,0.3), inset 0 0 0 1px rgba(0,0,0,0.2)",
            transform: "translate(-50%, -50%)",
          }}
        />
      </div>

      {/* Hue bar */}
      <div
        ref={hueRef}
        className="relative w-full cursor-pointer touch-none select-none"
        style={{
          height: "14px",
          borderRadius: "7px",
          background:
            "linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)",
        }}
        onPointerDown={onHuePointerDown}
        onPointerMove={onHuePointerMove}
        onPointerUp={onHuePointerUp}
      >
        <div
          className="absolute pointer-events-none"
          style={{
            left: `${(hsv[0] / 360) * 100}%`,
            top: "50%",
            width: 16,
            height: 16,
            borderRadius: "50%",
            border: "2px solid #fff",
            boxShadow: "0 0 0 1px rgba(0,0,0,0.25)",
            transform: "translate(-50%, -50%)",
          }}
        />
      </div>

      {/* Bottom row: preview + RGB inputs + hex */}
      <div className="flex items-center gap-2">
        {/* Color preview circle */}
        <div
          className="shrink-0"
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            backgroundColor: rgbToHex(...rgb),
            border: "1px solid var(--border)",
          }}
        />

        {/* RGB inputs */}
        {(["R", "G", "B"] as const).map((ch, i) => (
          <div key={ch} className="flex flex-col items-center gap-0.5">
            <span className="text-[10px] text-foreground/50 uppercase">{ch}</span>
            <input
              type="number"
              min={0}
              max={255}
              value={rgb[i as 0 | 1 | 2]}
              onChange={(e) => handleRgbChange(i as 0 | 1 | 2, e.target.value)}
              className="w-10 bg-transparent text-center font-mono text-xs text-foreground outline-none"
              style={{
                border: "1px solid var(--border)",
                borderRadius: "2px",
                padding: "3px 0",
              }}
            />
          </div>
        ))}

        {/* Hex display */}
        <span className="font-mono text-[10px] text-foreground/65 ml-auto">
          {rgbToHex(...rgb)}
        </span>
      </div>
    </div>
  );
}
