import { useState } from 'react';

const GOAT_OUTLINE_PATH =
  'M118 96C104 98 92 112 70 140L42 176c-6 9-1 19 10 19l32-3c10 10 20 16 34 18 2 18 12 34 26 44l-4 96h-6v14h32l10-100c26 8 62 12 98 10 22-1 44-4 62-10l20 36-12 50h-8v14h32l24-68-4-28c28-20 46-52 46-88l20-30c3-6-4-11-9-6l-22 22c-14-10-36-14-62-14-50 0-96 10-142 8-22-1-36-8-46-22l-9-24z';

const GOAT_CUTS = [
  { id: 'head', name: 'Head', d: 'M0 40H176L178 170 120 215 0 215Z', at: [112, 160], q: 'head' },
  { id: 'shoulder', name: 'Shoulder', d: 'M176 40H258V300H130L120 215 178 170Z', at: [200, 214], q: 'shoulder' },
  { id: 'chops', name: 'Chops', d: 'M258 40H364V202H258Z', at: [311, 184], q: 'chops' },
  { id: 'ribs', name: 'Ribs', d: 'M258 202H364V300H258Z', at: [311, 238], q: 'ribs' },
  { id: 'leg', name: 'Leg', d: 'M364 40H600V300H364Z', at: [402, 216], q: 'leg' },
  { id: 'trotters', name: 'Paya', d: 'M0 300H600V420H0Z', at: [286, 362], q: 'paya' },
] as const;

const CUT_MATCHERS: Array<[RegExp, string]> = [
  [/head|brain/i, 'head'],
  [/paya|soup/i, 'trotters'],
  [/shoulder|curry|keema/i, 'shoulder'],
  [/chop|regular/i, 'chops'],
  [/rib|boti/i, 'ribs'],
  [/leg|boneless/i, 'leg'],
];

export function GoatCutChart({ onPick }: { onPick: (cutQuery: string) => void }) {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <div className="w-full">
      <svg
        className="goat-chart w-full max-w-[540px] mx-auto block"
        viewBox="20 70 520 310"
        role="group"
        aria-label="Mutton cuts diagram. Select a cut to browse matching products."
      >
        <defs>
          <clipPath id="mmc-goat-body">
            <path d={GOAT_OUTLINE_PATH} />
          </clipPath>
        </defs>
        <g clipPath="url(#mmc-goat-body)">
          {GOAT_CUTS.map((cut) => (
            <path
              key={cut.id}
              d={cut.d}
              className="cut"
              tabIndex={0}
              role="button"
              aria-label={`Browse ${cut.name} cuts`}
              onClick={() => onPick(cut.q)}
              onMouseEnter={() => setHovered(cut.id)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(cut.id)}
              onBlur={() => setHovered(null)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onPick(cut.q);
                }
              }}
            />
          ))}
        </g>
        <path d={GOAT_OUTLINE_PATH} className="outline" />
        <path
          className="detail"
          d="M118 98C106 66 130 40 168 46c-20 6-34 24-30 50M132 98c2-22 18-34 36-30-12 6-20 18-20 32M138 118c22-6 40 4 46 22-20 4-38-4-46-22z"
        />
        <circle cx="100" cy="132" r="5" fill="#5c0e13" />
        {GOAT_CUTS.map((cut) => (
          <text
            key={cut.id}
            x={cut.at[0]}
            y={cut.at[1]}
            textAnchor="middle"
            style={{
              fill:
                cut.id === 'trotters'
                  ? '#5c0e13'
                  : hovered === cut.id
                    ? '#fffdf9'
                    : '#5c0e13',
            }}
          >
            {cut.name}
          </text>
        ))}
      </svg>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-mmc-deep">
        {GOAT_CUTS.map((cut) => (
          <button
            key={cut.id}
            type="button"
            onClick={() => onPick(cut.q)}
            onMouseEnter={() => setHovered(cut.id)}
            onMouseLeave={() => setHovered(null)}
            className="border border-mmc-line bg-white/80 px-3 py-1.5 rounded-md hover:bg-mmc-red hover:text-white hover:border-mmc-red transition-colors cursor-pointer"
          >
            {cut.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CutPlaceholder({ name, cutKey }: { name: string; cutKey?: string }) {
  const matchedCut =
    cutKey || CUT_MATCHERS.find(([regex]) => regex.test(name))?.[1] || 'chops';
  const clipId = `mmc-cut-${name.replace(/\W+/g, '').toLowerCase()}`;

  return (
    <div className="goat-cut-thumb flex h-full w-full flex-col items-center justify-center bg-[#f6ecda] p-4 select-none">
      <svg
        viewBox="20 70 520 320"
        className="w-full max-w-[210px] h-auto"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={GOAT_OUTLINE_PATH} />
          </clipPath>
        </defs>
        <path d={GOAT_OUTLINE_PATH} className="ph-base" />
        <g clipPath={`url(#${clipId})`}>
          {GOAT_CUTS.filter((c) => c.id === matchedCut).map((c) => (
            <path key={c.id} d={c.d} className="ph-on" />
          ))}
        </g>
        <circle cx="100" cy="132" r="5" fill="#7c6854" />
      </svg>
      <span className="mt-1 text-[11px] font-medium uppercase tracking-wider text-mmc-mute">
        Freshly Cut to Order
      </span>
    </div>
  );
}
