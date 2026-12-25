import { Auto, Bike, Car } from './vehicles';

const windows = (x: number, y: number, cols: number, rows: number) => <path d={Array.from({ length: cols * rows }, (_, i) => (i * 7) % 5 ? `M${x + (i % cols) * 14} ${y + Math.floor(i / cols) * 18}h6v9h-6z` : '').join('')} fill="var(--s-window)" opacity=".55" />;
const Tree = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-5 0 -3-44h7L6 0z" fill="var(--s-near)" /><path d="M-58-52q-6-26 20-32 8-26 38-22 26-10 36 14 28 2 22 28 4 20-24 20h-70q-20 4-22-8z" fill="var(--s-tree)" /><path d="M-50-62q0-18 20-20 8-20 32-17 14-4 22 4-24 0-30 16-22 0-24 17z" fill="var(--s-tree-lit)" /></g>
);

/** Morning over Bengaluru: the Vidhana Soudha dome, the metro viaduct and a road with every kind of Navuka ride. */
export function CityScene({ className = '' }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`} aria-hidden>
      <svg viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs><linearGradient id="low" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--s-low)" stopOpacity="0" /><stop offset="1" stopColor="var(--s-low)" /></linearGradient></defs>
        <rect y="60" width="1600" height="260" fill="url(#low)" />
        <circle cx="800" cy="176" r="118" fill="var(--s-sun)" />
        {/* far towers */}
        <path d="M0 320V214h54v-40h46v60h40v-92h58v84h50v-50h62v70h44V150h30l14-26 14 26h16v96h58v-34h60v108zM1000 320V228h54v-72h52v40h40V108h60v92h50v-44h48v72h40v-96h64v70h46v-34h54v60h92v124z" fill="var(--s-far)" />
        {windows(150, 156, 3, 6)}{windows(1156, 122, 3, 7)}{windows(1346, 146, 3, 6)}
        {/* Vidhana Soudha */}
        <g fill="var(--s-mid)"><path d="M560 320v-66h110v-14h40v-22h180v22h40v14h110v66z" /><path d="M742 218v-22h116v22zM752 196q2-46 48-54 46 8 48 54zM796 116h8v28h-8z" /><path d="M590 254q0-20 18-24 18 4 18 24zM974 254q0-20 18-24 18 4 18 24zM690 240q0-16 14-19 14 3 14 19zM882 240q0-16 14-19 14 3 14 19z" /></g>
        <path d="M574 268h84v6h-84zM942 268h84v6h-84zM722 230h156v5H722z" fill="var(--s-far)" /><path d={Array.from({ length: 11 }, (_, i) => `M${726 + i * 14} 242h7v44h-7z`).join('') + Array.from({ length: 6 }, (_, i) => `M${578 + i * 14} 282h7v26h-7zM${946 + i * 14} 282h7v26h-7z`).join('')} fill="var(--s-window)" opacity=".5" />
        {/* metro */}
        <g><path d="M0 262h1600v14H0z" fill="var(--s-near)" /><path d={[60, 330, 1130, 1400].map((x) => `M${x} 276h44l-10 16v50h-24v-50z`).join('')} fill="var(--s-near)" />
          <path d="M1020 226h380q28 2 40 34h-420z" fill="#f4f7f7" /><path d="M1020 250h416l4 10h-420z" fill="#ffb02e" /><path d={Array.from({ length: 12 }, (_, i) => `M${1032 + i * 30} 233h20v11h-20z`).join('') + 'M1398 233h12q12 2 18 11h-30z'} fill="#17343a" /></g>
        <path d="M0 322q120-22 260-14t320 6 400-6 340 2 280-6v40H0z" fill="var(--s-tree)" />
        <Tree x={250} y={334} s={1.15} /><Tree x={468} y={334} s={.8} /><Tree x={1096} y={334} s={.85} /><Tree x={1300} y={334} s={1.2} /><Tree x={40} y={336} s={1} /><Tree x={1540} y={336} s={1.1} />
        <path d="M0 332h1600v88H0z" fill="var(--s-road)" /><path d="M0 332h1600v7H0z" fill="#8fa5a8" opacity=".5" /><path d="M0 382h1600" stroke="#ffb02e" strokeWidth="4" strokeDasharray="46 34" opacity=".8" />
        <g className="drive-in"><Bike load="box" x="180" y="244" width="160" height="141" /><Auto x="484" y="238" width="196" height="149" /><Car x="744" y="248" width="270" height="131" /><Bike x="1052" y="240" width="164" height="144" /><Car paint="#32454b" shade="#1d2d32" x="1296" y="252" width="262" height="127" /></g>
      </svg>
    </div>
  );
}
