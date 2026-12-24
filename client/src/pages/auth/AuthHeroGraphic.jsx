import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// Mathematically generated concentric-arc polar grid inspired by the reference layout,
// rendered strictly in FlowDesk's flat deep-navy, primary-blue (#1868DB), sky-blue, and white palette.
const VIEW_W = 1100;
const VIEW_H = 920;
const CX = 980;
const CY = 1230;

// Concentric ring radii sweeping upward-left across the canvas
const RADII = [320, 480, 645, 815, 995, 1185, 1385];

// Radial angles (in degrees, standard SVG math: -90 is straight up, -180 is straight left)
const ANGLES = [-168, -153, -138, -123, -108, -93, -78, -63];

// Curated tile fills keyed by `${ringIndex}-${sectorIndex}`
// Upper-left cells stay open/wireframe so the editorial headline stays crisp and unobstructed.
const TILE_FILLS = {
  // Inner ring (bottom-right)
  '0-2': '#0E336B',
  '0-3': '#1868DB',
  '0-4': '#FFFFFF',
  '0-5': '#0A244D',
  '0-6': '#134A9E',

  // Ring 1
  '1-1': '#0B2752',
  '1-2': '#1868DB',
  '1-3': '#092044',
  '1-4': '#2E82F7',
  '1-5': '#FFFFFF',
  '1-6': '#134A9E',

  // Ring 2
  '2-0': '#E6F1FF',
  '2-1': '#0A244D',
  '2-2': '#0E336B',
  '2-3': '#6CB0FF',
  '2-4': '#0B2752',
  '2-5': '#1868DB',
  '2-6': '#2E82F7',

  // Ring 3 (dramatic diagonal focal sweep)
  '3-0': '#092044',
  '3-1': '#0E336B',
  '3-2': '#134A9E',
  '3-3': '#1868DB',
  '3-4': '#FFFFFF',
  '3-5': '#0B2752',
  '3-6': '#6CB0FF',

  // Ring 4 (right edge bright accent blocks + subtle upper-mid depth)
  '4-2': '#081D3D',
  '4-3': '#0E336B',
  '4-4': '#2E82F7',
  '4-5': '#092044',
  '4-6': '#E6F1FF',

  // Ring 5 (upper-right mosaic peaks)
  '5-3': '#0A244D',
  '5-4': '#134A9E',
  '5-5': '#2E82F7',
  '5-6': '#1868DB',
};

function polarToCartesian(r, deg) {
  const rad = (deg * Math.PI) / 180;
  return {
    x: CX + r * Math.cos(rad),
    y: CY + r * Math.sin(rad),
  };
}

function describeRingSector(rInner, rOuter, aStart, aEnd) {
  const p1 = polarToCartesian(rOuter, aStart);
  const p2 = polarToCartesian(rOuter, aEnd);
  const p3 = polarToCartesian(rInner, aEnd);
  const p4 = polarToCartesian(rInner, aStart);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export default function AuthHeroGraphic() {
  const tiles = useMemo(() => {
    const list = [];
    for (let rIdx = 0; rIdx < RADII.length - 1; rIdx += 1) {
      for (let aIdx = 0; aIdx < ANGLES.length - 1; aIdx += 1) {
        const key = `${rIdx}-${aIdx}`;
        const fill = TILE_FILLS[key] || null;
        const d = describeRingSector(
          RADII[rIdx],
          RADII[rIdx + 1],
          ANGLES[aIdx],
          ANGLES[aIdx + 1]
        );
        // Subtle deterministic stagger delay so the mosaic settles gracefully on mount
        const delayMs = ((rIdx * 3 + aIdx * 5) % 8) * 55;
        list.push({ key, d, fill, delayMs });
      }
    }
    return list;
  }, []);

  return (
    <div className="relative flex-1 overflow-hidden bg-[#061833] text-white min-h-[420px] lg:min-h-screen flex flex-col justify-start">
      {/* Full-bleed precision geometric polar-grid artwork */}
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMaxYMax slice"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full select-none"
      >
        {/* Subtle base wireframe arcs across the entire field */}
        {tiles.map((tile) =>
          tile.fill ? null : (
            <path
              key={`wire-${tile.key}`}
              d={tile.d}
              fill="none"
              stroke="rgba(124, 179, 255, 0.13)"
              strokeWidth="1.25"
            />
          )
        )}

        {/* Solid flat architectural accent tiles */}
        {tiles.map((tile) =>
          tile.fill ? (
            <path
              key={`fill-${tile.key}`}
              d={tile.d}
              fill={tile.fill}
              stroke="#061833"
              strokeWidth="2.5"
              className="fd-auth-tile"
              style={{ animationDelay: `${tile.delayMs}ms` }}
            />
          ) : null
        )}
      </svg>

      {/* Subtle dark legibility veil strictly behind top-left headline area */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 w-[62%] h-[58%]"
        style={{
          background:
            'radial-gradient(ellipse at top left, rgba(6, 24, 51, 0.88) 0%, rgba(6, 24, 51, 0.55) 48%, rgba(6, 24, 51, 0) 80%)',
        }}
      />

      {/* Editorial Copy (anchored top-left just like reference) */}
      <div className="relative z-10 max-w-md pt-10 px-8 pb-12 sm:pt-14 sm:px-14 lg:pt-20 lg:px-16">
        <h2 className="text-3xl sm:text-[2.35rem] font-bold tracking-tight leading-[1.14] text-white">
          Build faster and ship further with FlowDesk
        </h2>

        <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-white/80 max-w-[340px]">
          Organize multi-workspace teams, enforce role-based access, and keep every task view synchronized in real time.
        </p>

        <Link
          to="/features"
          className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-white group"
        >
          <span className="border-b border-white/75 pb-0.5 group-hover:border-white transition-colors">
            Explore FlowDesk
          </span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
    </div>
  );
}
