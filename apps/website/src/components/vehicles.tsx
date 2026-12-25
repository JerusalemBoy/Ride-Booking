/** Original drawings, side on and facing right. The light comes from the upper left. */
const INK = '#10262b', GLASS = '#cfe9ea', TYRE = '#16262a', PLATE = '#ffd24a';

const Wheel = ({ x, y, r }: { x: number; y: number; r: number }) => <g><circle cx={x} cy={y} r={r} fill={TYRE} /><circle cx={x} cy={y} r={r * .58} fill="#c7d3d4" /><circle cx={x} cy={y} r={r * .2} fill={TYRE} /></g>;
const Shadow = ({ x, y, w }: { x: number; y: number; w: number }) => <ellipse cx={x} cy={y} rx={w} ry="7" fill="#000" opacity=".28" />;
type Art = React.ComponentProps<'svg'>;

export const Auto = (p: Art) => (
  <svg viewBox="0 0 250 190" aria-hidden {...p}>
    <Shadow x={124} y={180} w={112} />
    <path d="M56 50h112l14 58-18 40H56z" fill="#17343a" />
    {/* passenger, then driver */}
    <path d="M62 128V98q2-14 18-14t18 14v30z" fill="#e4572e" /><circle cx="81" cy="69" r="12" fill="#8a5a3c" /><path d="M68 68q0-15 14-15 12 0 12 11-10 1-13-3-3 6-7 6v14q-6-3-6-13z" fill={INK} />
    <path d="M118 130v-28q2-14 16-14t17 14v28z" fill="#a98b53" /><path d="m142 100 32 12" stroke="#a98b53" strokeWidth="9" strokeLinecap="round" /><circle cx="136" cy="73" r="12" fill="#7a4a2e" /><path d="M123 72q0-15 13-15 13 0 12 12l-9-4-6 6-3 10q-7-2-7-9z" fill={INK} />
    {/* lower body */}
    <path d="M20 108h84l8 32h44q8 0 11-9l9-31h26q13 3 16 18l5 26q-4 5-12 5-8-17-26-12-14 4-18 21H90q-3-26-30-26-26 0-30 26l-14-6z" fill="#1c7a4f" />
    <path d="M18 128h90l4 12h44q8 0 11-9l55-1 1 14q-4 5-12 5-8-17-26-12-14 4-18 21H90q-3-26-30-26-26 0-30 26l-14-6z" fill="#12593a" />
    {/* canopy */}
    <path d="M18 112l4-60q3-27 32-29l98-3q20 0 26 15l5 15-117 2q-8 1-8 9l-4 51z" fill="#ffc62b" /><path d="M18 112l3-40 36 3-3 37z" fill="#e3a214" /><path d="M30 38q8-11 24-12l96-3" stroke="#ffe394" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M181 50l21 52h-24l-14-52z" fill={GLASS} opacity=".9" /><path d="m178 40 25 62" stroke="#ffc62b" strokeWidth="6" strokeLinecap="round" /><path d="m176 56 14 36" stroke="#fff" strokeWidth="4" opacity=".7" strokeLinecap="round" />
    <circle cx="217" cy="119" r="7" fill="#fff3cf" stroke={INK} strokeWidth="3" /><rect x="112" y="142" width="34" height="11" rx="2" fill={PLATE} />
    <Wheel x={60} y={158} r={21} /><Wheel x={201} y={159} r={20} /><path d="M176 148q6-20 26-20 18 0 24 16" stroke="#1c7a4f" strokeWidth="7" fill="none" strokeLinecap="round" />
  </svg>
);

export const Car = ({ paint = '#f4f7f7', shade = '#bccbcd', ...p }: Art & { paint?: string; shade?: string }) => (
  <svg viewBox="0 0 330 160" aria-hidden {...p}>
    <Shadow x={165} y={150} w={152} />
    <path d="M14 118q-5-30 18-36l42-9q28-38 68-42h54q32 1 64 40l38 9q20 6 19 28l-2 14z" fill={paint} />
    <path d="M13 104h304l-2 18H15q-2-8-2-18z" fill={shade} />
    <path d="M91 73q22-29 52-31h15v31zM167 42h28q23 1 46 31h-74z" fill="#17343a" /><path d="M101 73q18-24 42-26l-19 26zM180 73l16-29q9 1 17 6l-13 23z" fill={GLASS} opacity=".55" />
    {/* passenger in the back, driver in front */}
    <circle cx="138" cy="60" r="9" fill="#8a5a3c" /><path d="M126 73q2-7 12-7t12 7z" fill="#ffb02e" /><circle cx="201" cy="60" r="9" fill="#7a4a2e" /><path d="M189 73q2-7 12-7t12 7z" fill="#fff" />
    <path d="M162 43v76M91 76q-8 20-4 43M243 76q4 18-2 43" stroke={shade} strokeWidth="2.5" fill="none" /><path d="M108 86h14M172 86h14" stroke={INK} strokeWidth="4" strokeLinecap="round" opacity=".6" />
    <path d="M40 78q26-8 52-10" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
    <path d="m288 84 22 6q4 5 4 11l-18-3z" fill="#ffe9ae" /><path d="M17 88h14v12H14z" fill="#d6402b" /><path d="M247 70l12-3 3 9-13 1z" fill={paint} stroke={INK} strokeWidth="2" /><rect x="284" y="111" width="30" height="10" rx="2" fill={PLATE} />
    <Wheel x={78} y={122} r={26} /><Wheel x={256} y={122} r={26} />
  </svg>
);

/** A commuter motorcycle, with a passenger or a parcel behind the rider. */
export const Bike = ({ load = 'person', helmet = '#ffb02e', ...p }: Art & { load?: 'person' | 'box'; helmet?: string }) => (
  <svg viewBox="0 0 250 220" aria-hidden {...p}>
    <Shadow x={125} y={210} w={104} />
    <Wheel x={54} y={174} r={33} /><Wheel x={198} y={174} r={33} />
    <path d="m198 174-26-66" stroke="#9fb1b4" strokeWidth="8" strokeLinecap="round" /><path d="M54 174l52 2 34-6" stroke="#6f8488" strokeWidth="9" strokeLinecap="round" fill="none" /><path d="M96 144h46l8 26-20 12h-26z" fill="#50666a" /><path d="M104 154h34M106 163h36" stroke="#8ea2a5" strokeWidth="3" />
    <path d="M38 132q30-10 60-2l46-4 20-12 12 12-26 22H92q-28-2-54-16z" fill="#0b5563" /><path d="M118 118q28-16 52-4l-6 18-44 6z" fill="#1597a8" /><path d="M126 119q18-9 36-5" stroke="#8fdde6" strokeWidth="4" fill="none" strokeLinecap="round" />
    <path d="M38 124h84q4 8-2 12H46q-8-4-8-12z" fill={INK} /><path d="M176 112q18-4 20 10t-14 14z" fill="#0b5563" /><circle cx="190" cy="124" r="7" fill="#fff3cf" /><path d="M168 134q30-6 50 14" stroke="#0b5563" strokeWidth="7" fill="none" strokeLinecap="round" /><path d="m172 108-8-18 14-4" stroke={INK} strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {load === 'box' ? <g><path d="M28 62h62v62H28z" fill="#ffb02e" /><path d="M28 104h62v20H28z" fill="#e0901a" /><path d="M52 62h14v62H52z" fill="#fff" opacity=".85" /><path d="M28 62h62" stroke="#ffd68c" strokeWidth="4" /></g> : <g>
      <path d="m66 116 30 14 4 34" stroke="#2b4c7e" strokeWidth="16" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M62 122q-6-46 14-52 18 2 18 20l-4 34z" fill="#e4572e" /><path d="m80 84 22 14 14-4" stroke="#c9441e" strokeWidth="11" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="80" cy="48" r="17" fill="#f4f7f7" /><path d="M84 40h14l-1 14H84z" fill="#17343a" /><path d="M66 42q5-10 15-10" stroke="#fff" strokeWidth="3" fill="none" />
    </g>}
    <path d="m108 116 38 10-10 42 12 4" stroke="#23363b" strokeWidth="17" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d="M98 122q0-50 28-56 20 4 14 26l-12 32z" fill="#f4f7f7" /><path d="M98 122q0-12 2-22l30 14-2 10z" fill="#c9d8d9" /><path d="m128 80 22 20 22-10" stroke="#dfe9e9" strokeWidth="12" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="136" cy="44" r="19" fill={helmet} /><path d="M140 35h16l-1 16h-15z" fill="#17343a" /><path d="M121 38q6-11 17-10" stroke="#fff" opacity=".6" strokeWidth="4" fill="none" strokeLinecap="round" />
  </svg>
);

export type VehicleKind = 'bike' | 'auto' | 'economy' | 'premium' | 'electric' | 'intercity' | 'parcel';
/** `onMarigold` gives the rider a helmet that stands out from that background. */
export function Vehicle({ kind, onMarigold, ...p }: Art & { kind: string; onMarigold?: boolean }) {
  if (kind === 'bike') return <Bike {...(onMarigold ? { helmet: '#0b5563' } : {})} {...p} />;
  if (kind === 'parcel') return <Bike load="box" {...p} />;
  if (kind === 'auto') return <Auto {...p} />;
  const paint = { premium: ['#32454b', '#1d2d32'], electric: ['#3db7a5', '#23877a'], intercity: ['#e8c37a', '#b98f3f'] }[kind] ?? ['#f4f7f7', '#bccbcd'];
  return <Car paint={paint[0]} shade={paint[1]} {...p} />;
}
