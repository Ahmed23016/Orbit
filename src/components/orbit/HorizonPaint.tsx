import { mix, moonPath, SKY_STOPS, type LandLayer, type ScenePaint } from "@/lib/orbit/horizon";

type PaintDefsProps = {
  /** Unique per drawing; the gradients are named `${id}sky`, `${id}glow` and so on. */
  id: string;
  paint: ScenePaint;
  horizon: number;
  /** Where the sky's colours end; the horizon when left out. */
  fade?: number;
  sunColor: string;
  land: LandLayer[];
};

/** The gradients every horizon drawing uses: sky, sunlight, ground, water and land. */
export function PaintDefs({ id, paint, horizon, fade = horizon, sunColor, land }: PaintDefsProps) {
  const { colors, ground, haze, dark } = paint;
  const front = land[land.length - 1];
  return (
    <>
      <linearGradient id={`${id}sky`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={fade}>
        {SKY_STOPS.map((stop, index) => (
          <stop key={stop} offset={stop} stopColor={colors[index]} />
        ))}
      </linearGradient>
      <radialGradient id={`${id}glow`}>
        <stop offset="0" stopColor={sunColor} stopOpacity="0.62" />
        <stop offset="0.22" stopColor={sunColor} stopOpacity="0.27" />
        <stop offset="0.55" stopColor={sunColor} stopOpacity="0.08" />
        <stop offset="1" stopColor={sunColor} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}ground`} x2="0" y2="1">
        <stop offset="0" stopColor={mix(haze, ground, dark ? 0.8 : 0.62)} />
        <stop offset="1" stopColor={ground} />
      </linearGradient>
      <linearGradient id={`${id}sea`} x2="0" y2="1">
        <stop offset="0" stopColor={mix(mix(colors[1], haze, 0.55), ground, dark ? 0.42 : 0.12)} />
        <stop offset="0.45" stopColor={mix(colors[1], ground, dark ? 0.66 : 0.6)} />
        <stop offset="1" stopColor={ground} />
      </linearGradient>
      {land.map((layer, index) => (
        <linearGradient
          key={layer.depth}
          id={`${id}land${index}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          x2="0"
          y1={horizon - layer.top}
          y2={horizon}
        >
          <stop offset="0" stopColor={layer === front ? ground : paint.land(layer.depth)} />
          {/* Mist gathers at the foot of each range. */}
          <stop offset="1" stopColor={layer === front ? ground : mix(paint.land(layer.depth), haze, 0.32)} />
        </linearGradient>
      ))}
    </>
  );
}

/**
 * The hills or mountains, farthest first. `offsets` repeats them side by side; each range is laid out
 * in full before the next one, so no far range shows through where two copies meet.
 */
export function LandShapes({
  id,
  paint,
  land,
  offsets = [0],
}: {
  id: string;
  paint: ScenePaint;
  land: LandLayer[];
  offsets?: number[];
}) {
  return (
    <>
      {land.map((layer, index) => (
        <g key={layer.depth}>
          {offsets.map((offset, copy) => (
            <g key={copy} transform={offset ? `translate(${offset.toFixed(2)} 0)` : undefined}>
              <path d={layer.path} fill={`url(#${id}land${index})`} />
              {layer.shade ? <path d={layer.shade} fill={paint.shade(layer.depth)} opacity="0.75" /> : null}
            </g>
          ))}
        </g>
      ))}
    </>
  );
}

/** The moon in its real phase. */
export function MoonDisc({
  id,
  x,
  y,
  radius,
  phase,
  south,
  opacity,
}: {
  id: string;
  x: number;
  y: number;
  radius: number;
  phase: number;
  /** Seen from the southern hemisphere the lit side is on the other side. */
  south: boolean;
  opacity: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity}>
      <circle r={radius * 6} fill={`url(#${id}glow)`} opacity="0.3" />
      <circle r={radius} fill="#fff" opacity="0.1" />
      <path d={moonPath(phase, radius)} fill="#f1f0ea" transform={south ? "rotate(180)" : undefined} />
    </g>
  );
}
