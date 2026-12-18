import { h } from 'preact';
import { CHARS } from './world.js';

const SKIN = ['#efcfae', '#dcae86', '#c48d62', '#a06e48', '#7c5236'];
const HAIR = { k: '#1c1917', g: '#8e8a84', w: '#d8d4cc', s: '#55504a', b: '#4b3526' };
const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(Math.min(255, Math.max(0, v * f)))); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };

const HEAD = 'M60 96C60 56 79 44 100 44C121 44 140 56 140 96C140 131 122 154 100 154C78 154 60 131 60 96Z';
const SHADOW = 'M100 44C121 44 140 56 140 96C140 131 122 154 100 154C113 142 120 121 120 96C120 70 113 54 100 44Z';

function hairBack(style, c) {
  switch (style) {
    case 'long': return <path d="M54 100C50 52 74 36 100 36C126 36 150 52 146 100C148 140 152 170 146 196L54 196C48 170 52 140 54 100Z" fill={c} />;
    case 'wave': return <path d="M52 98C48 50 74 34 100 34C126 34 152 50 148 98C154 120 146 140 152 160C146 176 154 188 144 200L56 200C46 188 54 176 48 160C54 140 46 120 52 98Z" fill={c} />;
    case 'bob': return <path d="M54 100C50 52 74 36 100 36C126 36 150 52 146 100L148 150C138 156 130 150 128 140L72 140C70 150 62 156 52 150Z" fill={c} />;
    case 'bun': return <circle cx="100" cy="40" r="20" fill={c} />;
    case 'braid': return <path d="M134 110C150 130 148 160 140 196L128 196C134 165 136 135 126 118Z" fill={c} />;
    default: return null;
  }
}
function hairFront(style, c, g) {
  switch (style) {
    case 'short': return <path d="M58 94C55 56 76 40 100 40C125 40 145 56 142 94C139 76 128 66 100 64C73 65 62 76 58 94Z" fill={c} />;
    case 'side': return <path d="M57 98C52 56 74 38 102 38C128 38 147 56 143 96C140 78 134 70 120 66C104 70 82 64 72 74C64 80 60 88 57 98Z" fill={c} />;
    case 'curly': return <path d="M56 96C48 70 58 50 70 46C72 36 86 34 92 38C98 32 112 32 116 38C126 34 140 42 138 52C150 58 148 80 144 96C140 80 130 70 100 68C72 70 60 80 56 96Z" fill={c} />;
    case 'bald': return <g fill={c}><path d="M59 104C57 90 59 80 63 74L66 104Z" /><path d="M141 104C143 90 141 80 137 74L134 104Z" /></g>;
    case 'recede': return <g fill={c}><path d="M58 104C55 80 60 62 72 54L76 70C68 78 64 90 64 104Z" /><path d="M142 104C145 80 140 62 128 54L124 70C132 78 136 90 136 104Z" /></g>;
    case 'long': case 'wave': case 'bob': return <path d="M58 100C56 58 76 42 100 42C124 42 144 58 142 100C136 80 120 64 100 60C86 66 70 78 58 100Z" fill={c} />;
    case 'bun': case 'braid': return <path d="M58 96C56 56 76 42 100 42C124 42 144 56 142 96C138 76 122 62 100 60C78 62 62 76 58 96Z" fill={c} />;
    default: return null;
  }
}
function beard(style, c) {
  switch (style) {
    case 'mou': return <path d="M86 126C92 121 108 121 114 126C108 125 100 127 100 127C100 127 92 125 86 126Z" fill={c} stroke={c} stroke-width="3" stroke-linejoin="round" />;
    case 'stub': return <path d="M64 108C66 136 82 154 100 154C118 154 134 136 136 108C130 128 116 136 100 136C84 136 70 128 64 108Z" fill={c} opacity=".28" />;
    case 'trim': return <g fill={c}><path d="M66 112C68 138 84 156 100 156C116 156 132 138 134 112C128 130 116 140 100 140C84 140 72 130 66 112Z" opacity=".85" /><path d="M86 126C92 121 108 121 114 126L112 130C106 127 94 127 88 130Z" /></g>;
    case 'full': return <g fill={c}><path d="M62 106C62 146 80 168 100 168C120 168 138 146 138 106C132 128 120 138 112 138C108 134 92 134 88 138C80 138 68 128 62 106Z" /><path d="M85 127C92 120 108 120 115 127L113 131C106 127 94 127 87 131Z" /></g>;
    default: return null;
  }
}
function glasses(style) {
  const s = { fill: 'none', stroke: '#1a1a1a', 'stroke-width': 2.4 };
  if (style === 'rd') return <g {...s}><circle cx="84" cy="100" r="10" /><circle cx="116" cy="100" r="10" /><path d="M94 100h12M74 98l-12-3M126 98l12-3" /></g>;
  if (style === 'rect') return <g {...s}><rect x="72" y="93" width="23" height="15" rx="3" /><rect x="105" y="93" width="23" height="15" rx="3" /><path d="M95 99h10M72 98l-10-3M128 98l10-3" /></g>;
  if (style === 'half') return <g {...s}><path d="M72 101h23M72 101c0 8 4 10 11 10s12-2 12-10M105 101h23M105 101c0 8 4 10 11 10s12-2 12-10M95 101h10" /></g>;
  return null;
}
function attire(type, col, skin, acc) {
  const d = shade(col, 0.78), l = shade(col, 1.15);
  const body = 'M14 240C16 196 48 178 100 174C152 178 184 196 186 240Z';
  switch (type) {
    case 'kurta': return <g><path d={body} fill={col} /><path d="M86 166L100 178L114 166L114 172L100 186L86 172Z" fill={d} /><path d="M100 184V240" stroke={d} stroke-width="2" /><circle cx="100" cy="196" r="1.8" fill={d} /><circle cx="100" cy="210" r="1.8" fill={d} /></g>;
    case 'jacket': return <g><path d={body} fill={col} /><path d="M84 164H116V176C110 180 90 180 84 176Z" fill={d} /><path d="M100 178V240" stroke={d} stroke-width="2.5" />{[192, 206, 220, 234].map(y => <circle cx="100" cy={y} r="2.2" fill={l} />)}</g>;
    case 'suit': return <g><path d={body} fill={col} /><path d="M80 172L100 230L120 172Z" fill="#ecebe8" /><path d="M96 180L100 176L104 180L102 226L100 232L98 226Z" fill={acc === 'pin' ? '#7a2b2b' : shade(col, 0.6)} /><path d="M80 172L100 230L86 240L70 186ZM120 172L100 230L114 240L130 186Z" fill={d} />{acc === 'pin' && <circle cx="128" cy="200" r="3" fill="#c9a24a" />}</g>;
    case 'blazer': return <g><path d={body} fill={col} /><path d="M82 172L100 214L118 172Z" fill="#e6e2da" /><path d="M82 172L100 214L90 240L72 188ZM118 172L100 214L110 240L128 188Z" fill={d} /></g>;
    case 'sari': return <g><path d={body} fill={col} /><path d="M86 170C92 180 108 180 114 170L118 176C110 188 90 188 82 176Z" fill={d} /><path d="M40 194C70 214 120 186 150 178L186 240H110C90 224 60 214 40 194Z" fill={l} opacity=".9" /><path d="M40 194C70 214 120 186 150 178" stroke="#c9a24a" stroke-width="4" fill="none" /></g>;
    case 'shirt': return <g><path d={body} fill={col} /><path d="M82 168L100 190L94 200L78 178ZM118 168L100 190L106 200L122 178Z" fill={shade(col, 0.9)} /><path d="M100 190V240" stroke={shade(col, 0.82)} stroke-width="2" /></g>;
    case 'tee': return <g><path d={body} fill={col} /><path d="M84 168C90 180 110 180 116 168" stroke={d} stroke-width="5" fill="none" /></g>;
    case 'uniform': return <g><path d={body} fill={col} /><path d="M82 168L100 188L118 168L118 176L100 196L82 176Z" fill={d} /><rect x="30" y="190" width="34" height="8" rx="2" fill={d} /><rect x="136" y="190" width="34" height="8" rx="2" fill={d} /><rect x="120" y="206" width="26" height="20" rx="2" fill={d} /><rect x="56" y="206" width="22" height="6" fill="#9b2d2d" /><rect x="56" y="214" width="22" height="6" fill="#c9a24a" /></g>;
    case 'robe': return <g><path d={body} fill={col} /><path d="M84 168L100 184L116 168V176L100 192L84 176Z" fill="#f2f2f2" /><rect x="93" y="184" width="6" height="20" fill="#f7f7f7" /><rect x="101" y="184" width="6" height="20" fill="#f7f7f7" /></g>;
    case 'shawl': return <g><path d={body} fill={col} /><path d="M20 230C30 196 60 182 92 178L84 240H22ZM180 230C170 196 140 182 108 178L116 240H178Z" fill={shade(col, 1.2)} /><path d="M88 176L100 190L112 176" stroke={d} stroke-width="4" fill="none" /></g>;
    default: return <path d={body} fill={col} />;
  }
}

export function Portrait({ id, size, dim }) {
  const c = CHARS[id];
  if (!c) return null;
  const [g, sk, hair, hc, bd, gl, att, col, acc, age] = c.p.split(' ');
  const skin = SKIN[+sk - 1], hcol = HAIR[hc] || HAIR.k, dark = shade(skin, 0.84);
  const brow = hc === 'w' || hc === 'g' ? shade(hcol, 0.7) : hcol;
  return (
    <svg viewBox="0 0 200 240" class={'portrait' + (dim ? ' dim' : '')} style={size ? { width: size, height: size * 1.2 } : null} aria-label={c.n}>
      {hairBack(hair, hcol)}
      <rect x="85" y="138" width="30" height="44" fill={dark} />
      {attire(att, col, skin, acc)}
      {acc === 'scarf' && <path d="M24 236C40 200 70 184 100 182C130 184 160 200 176 236C150 214 124 206 100 206C76 206 50 214 24 236Z" fill="#8c7a5a" opacity=".9" />}
      <ellipse cx="59" cy="102" rx="7" ry="11" fill={dark} />
      <ellipse cx="141" cy="102" rx="7" ry="11" fill={dark} />
      <path d={HEAD} fill={skin} />
      <path d={SHADOW} fill="#000" opacity=".09" />
      {age === 'o' && <g stroke={shade(skin, 0.72)} stroke-width="1.6" fill="none" opacity=".7"><path d="M84 72q16-4 32 0M86 78q14-3 28 0M80 124q-2 8 3 14M120 124q2 8-3 14" /></g>}
      {hairFront(hair, hcol)}
      <path d="M76 88q8-5 16-1M108 87q8-4 16 1" stroke={brow} stroke-width="3.2" fill="none" stroke-linecap="round" />
      <ellipse cx="84" cy="100" rx="4" ry="3.2" fill="#231a14" />
      <ellipse cx="116" cy="100" rx="4" ry="3.2" fill="#231a14" />
      <path d="M100 102q-4 12 -5 16q5 3 10 0" stroke={shade(skin, 0.7)} stroke-width="2" fill="none" stroke-linecap="round" />
      <path d={g === 'f' ? 'M90 132q10 6 20 0q-10 3 -20 0Z' : 'M90 132q10 4 20 0'} stroke={shade(skin, 0.55)} fill={g === 'f' ? shade(skin, 0.72) : 'none'} stroke-width="2.4" stroke-linecap="round" />
      {beard(bd, hcol)}
      {glasses(gl)}
      {acc === 'bindi' && <circle cx="100" cy="84" r="2.6" fill="#a3242b" />}
      {acc === 'earrings' && <g fill="#c9a24a"><circle cx="58" cy="116" r="3.5" /><circle cx="142" cy="116" r="3.5" /></g>}
      {acc === 'cap' && <g><path d="M60 68C64 40 136 40 140 68C120 60 80 60 60 68Z" fill="#f4f1ea" /><path d="M60 68C80 60 120 60 140 68L140 73C120 65 80 65 60 73Z" fill="#dcd6c8" /><path d="M100 41V62" stroke="#d6cfbf" stroke-width="2" /></g>}
      {acc === 'peak' && <g><path d="M58 74C60 48 140 48 142 74Z" fill="#4a5238" /><path d="M56 74H144L150 82C120 78 80 78 50 82Z" fill="#2a2e22" /><circle cx="100" cy="62" r="5" fill="#c9a24a" /></g>}
    </svg>
  );
}

/* ---------- scene backgrounds (flat 2D) ---------- */
const FLAG = (x, y, s = 1) => <g transform={`translate(${x} ${y}) scale(${s})`}><rect x="-3" y="0" width="6" height="260" fill="#5d4a2e" /><path d="M3 6H120V82H3Z" fill="#efe6d2" /><path d="M3 6H34V82H3Z" fill="#7a2730" /><circle cx="78" cy="44" r="14" fill="#c8963e" /></g>;
const BG = {
  office: () => <g><rect width="1600" height="900" fill="#28323c" /><rect y="560" width="1600" height="340" fill="#3a2c22" />{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <rect x={i * 200 + 8} y="580" width="184" height="300" fill="#43342a" />)}<rect x="560" y="120" width="420" height="400" fill="#8aa3b5" />{Array.from({ length: 18 }, (_, i) => <rect x="560" y={128 + i * 22} width="420" height="9" fill="#5f7686" />)}<rect x="550" y="110" width="440" height="420" fill="none" stroke="#1d242b" stroke-width="16" /><rect x="1120" y="100" width="380" height="460" fill="#2a221c" />{[0, 1, 2, 3].map(r => Array.from({ length: 12 }, (_, i) => <rect x={1134 + i * 30} y={120 + r * 110} width={22} height={80 - (i * 7 + r * 5) % 22} transform={`translate(0 ${(i * 7 + r * 5) % 22})`} fill={['#6b4a3a', '#3f5a4a', '#8a7a5a', '#4a4a6a', '#7a3a3a'][(i + r) % 5]} />))}{FLAG(300, 300)}<rect y="760" width="1600" height="140" fill="#21170f" /></g>,
  hall: () => <g><rect width="1600" height="900" fill="#5a4636" /><rect y="640" width="1600" height="260" fill="#3b2a20" /><path d="M640 900L720 640H880L960 900Z" fill="#7a2730" />{[120, 420, 1120, 1420].map(x => <g><rect x={x - 40} y="140" width="80" height="500" fill="#c9b79a" /><rect x={x - 54} y="120" width="108" height="30" fill="#d8c8aa" /></g>)}<path d="M560 640V300C560 180 1040 180 1040 300V640Z" fill="#3a2c22" /><path d="M600 640V310C600 220 1000 220 1000 310V640Z" fill="#c9a24a" opacity=".25" /><circle cx="800" cy="120" r="70" fill="#f2d898" opacity=".35" /><circle cx="800" cy="120" r="30" fill="#f8e7b8" opacity=".7" />{FLAG(760, 360, 0.9)}</g>,
  home: () => <g><rect width="1600" height="900" fill="#4a3a30" /><rect y="620" width="1600" height="280" fill="#2e241d" /><rect x="980" y="140" width="360" height="380" fill="#1a2433" />{[0, 1, 2].map(i => <circle cx={1040 + i * 110} cy={200 + (i % 2) * 60} r="3" fill="#f0e6c0" />)}<rect x="970" y="130" width="380" height="400" fill="none" stroke="#2b211b" stroke-width="18" /><circle cx="360" cy="300" r="240" fill="#f2c27a" opacity=".16" /><path d="M320 300h80l-20-70h-40Z" fill="#e8c890" /><rect x="356" y="300" width="8" height="300" fill="#2a1f18" /><path d="M120 640Q120 560 200 560H760Q840 560 840 640V760H120Z" fill="#6a3b34" /></g>,
  mountain: () => <g><rect width="1600" height="900" fill="#9fb1bd" /><path d="M0 520L260 260L420 400L640 150L860 420L1040 230L1300 460L1600 280V900H0Z" fill="#6e7f8a" /><path d="M640 150L700 220L660 230L620 200ZM260 260L310 310L280 320L240 290ZM1040 230L1090 280L1050 290L1010 270Z" fill="#eef1f2" /><path d="M0 640L300 520L600 620L900 500L1200 620L1600 520V900H0Z" fill="#4c5a52" />{Array.from({ length: 16 }, (_, i) => <path d={`M${i * 105 + 20} 760l30-90l30 90Z`} fill="#2f3a33" />)}<rect y="780" width="1600" height="120" fill="#2a2f2a" /></g>,
  dinner: () => <g><rect width="1600" height="900" fill="#1f1d24" /><rect x="200" y="120" width="1200" height="380" fill="#0f1a2a" />{Array.from({ length: 40 }, (_, i) => <circle cx={220 + (i * 137) % 1160} cy={380 + (i * 53) % 90} r="3" fill={i % 3 ? '#e8c37a' : '#9fc0d8'} />)}<rect x="200" y="430" width="1200" height="70" fill="#0a1220" />{[200, 600, 1000, 1400].map(x => <rect x={x - 10} y="110" width="20" height="400" fill="#2c2830" />)}<circle cx="800" cy="70" r="110" fill="#f0d08a" opacity=".18" /><rect y="640" width="1600" height="260" fill="#3a2a24" /><rect x="300" y="620" width="1000" height="40" fill="#efe6d6" /></g>,
  field: () => <g><rect width="1600" height="900" fill="#d9c39a" /><circle cx="1200" cy="220" r="90" fill="#f2dfb0" /><path d="M0 520H1600V900H0Z" fill="#a8885a" />{Array.from({ length: 30 }, (_, i) => <path d={`M${(i * 211) % 1600} ${560 + (i * 37) % 320}l${40 + i % 30} ${10 - i % 20}l${20} ${30}`} stroke="#7a5f3a" stroke-width="3" fill="none" />)}<path d="M200 520v-120M200 440l-40-40M200 460l40-50M1380 520v-90M1380 460l30-30" stroke="#5a4630" stroke-width="10" fill="none" /></g>,
  border: () => <g><rect width="1600" height="900" fill="#c7d2da" /><path d="M0 480L300 220L560 380L820 160L1100 360L1340 240L1600 400V900H0Z" fill="#e9eef1" /><path d="M0 600L400 480L800 560L1200 470L1600 580V900H0Z" fill="#b9c4c9" />{[0, 1, 2, 3, 4].map(i => <path d={`M${1040 + i * 70} 520l30-50l30 50Z`} fill="#6b6f5a" />)}{FLAG(300, 360, 0.7)}</g>,
  street: () => <g><rect width="1600" height="900" fill="#b9a993" />{[0, 1, 2, 3, 4, 5, 6].map(i => <rect x={i * 240} y={160 + (i % 3) * 50} width="220" height="500" fill={['#8a7864', '#7a6a58', '#968470'][i % 3]} />)}<rect x="300" y="420" width="420" height="70" fill="#7a2730" /><rect x="900" y="400" width="360" height="70" fill="#efe6d2" />{Array.from({ length: 70 }, (_, i) => <g fill={['#3a3029', '#4a3c32', '#2e2722'][i % 3]}><circle cx={(i * 97) % 1640 - 20} cy={640 + (i % 5) * 40} r="26" /><rect x={(i * 97) % 1640 - 46} y={664 + (i % 5) * 40} width="52" height="200" rx="20" /></g>)}</g>,
  press: () => <g><rect width="1600" height="900" fill="#e4e0d8" /><rect y="600" width="1600" height="300" fill="#bdb6aa" />{[0, 1, 2, 3].map(i => <g><rect x={120 + i * 380} y="420" width="300" height="160" fill="#cfc8bb" /><rect x={160 + i * 380} y="330" width="140" height="90" fill="#2e3338" /><path d={`M${270 + i * 380} 0V200`} stroke="#555" stroke-width="2" /><path d={`M${240 + i * 380} 200h60l-10 20h-40Z`} fill="#333" /></g>)}{Array.from({ length: 8 }, (_, i) => <rect x={100 + i * 180} y="80" width="140" height="8" fill="#9a9488" />)}</g>,
  bank: () => <g><rect width="1600" height="900" fill="#d6d1c8" /><path d="M200 260L800 80L1400 260Z" fill="#c2bbae" />{[300, 520, 740, 960, 1180].map(x => <rect x={x} y="280" width="70" height="420" fill="#e8e4dc" />)}<rect x="200" y="700" width="1200" height="40" fill="#b5ada0" />{Array.from({ length: 22 }, (_, i) => <g fill="#4a4038"><circle cx={140 + i * 64} cy={770} r="18" /><rect x={122 + i * 64} y="786" width="36" height="120" rx="14" /></g>)}</g>,
  night: () => <g><rect width="1600" height="900" fill="#141820" />{Array.from({ length: 14 }, (_, i) => <rect x={i * 120 - 20} y={360 + (i * 47) % 200} width="110" height="600" fill={['#1e2430', '#242b38', '#1a1f29'][i % 3]} />)}{Array.from({ length: 60 }, (_, i) => <rect x={(i * 131) % 1600} y={420 + (i * 71) % 300} width="10" height="14" fill="#e8c37a" opacity=".6" />)}<circle cx="1180" cy="560" r="220" fill="#c85a2a" opacity=".18" /><path d="M1100 560C1120 420 1180 380 1160 260C1220 340 1260 420 1230 560Z" fill="#4a4a50" opacity=".5" /></g>,
  court: () => <g><rect width="1600" height="900" fill="#cfc6b4" /><path d="M300 300L800 120L1300 300Z" fill="#b9ae98" /><rect x="300" y="300" width="1000" height="30" fill="#e2d9c6" />{[360, 520, 680, 840, 1000, 1160].map(x => <rect x={x} y="330" width="60" height="380" fill="#ece5d6" />)}<rect x="260" y="710" width="1080" height="50" fill="#b3a88f" /><rect y="760" width="1600" height="140" fill="#8f856e" /></g>,
  parl: () => <g><rect width="1600" height="900" fill="#2c3a30" />{[0, 1, 2, 3, 4, 5].map(i => <path d={`M${100 + i * 70} 900A${700 - i * 70} ${520 - i * 60} 0 0 1 ${1500 - i * 70} 900`} fill="none" stroke={i % 2 ? '#3f5a46' : '#4d6b52'} stroke-width="46" />)}<rect x="740" y="300" width="120" height="200" fill="#5a4636" /><circle cx="800" cy="260" r="40" fill="#c9a24a" opacity=".5" /></g>
};
export function SceneBg({ bg }) {
  const f = BG[bg] || BG.office;
  return <svg class="scenebg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{f()}<rect width="1600" height="900" fill="url(#vig)" /><defs><radialGradient id="vig" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0" /><stop offset="100%" stop-color="#000" stop-opacity=".6" /></radialGradient></defs></svg>;
}

/* ---------- parliament hemicycle ---------- */
export function Hemicycle({ seats, order, colors, total, w, majority }) {
  const rows = total > 400 ? 12 : 8;
  const pts = [];
  const R0 = 0.35, R1 = 1;
  const rs = Array.from({ length: rows }, (_, i) => R0 + (R1 - R0) * i / (rows - 1));
  const tl = rs.reduce((a, b) => a + b, 0);
  let made = 0;
  rs.forEach((r, i) => {
    const n = i === rows - 1 ? total - made : Math.round(total * r / tl);
    made += n;
    for (let k = 0; k < n; k++) { const a = Math.PI * (1 - (k + 0.5) / n); pts.push([r * Math.cos(a), r * Math.sin(a), a]); }
  });
  pts.sort((a, b) => b[2] - a[2]);
  const cols = [];
  for (const p of order) for (let i = 0; i < (seats[p] || 0); i++) cols.push(colors[p]);
  const dot = 0.62 / rows / 2.2;
  return <svg viewBox="-1.05 -1.05 2.1 1.12" style={w ? { width: w } : null} class="hemi">{pts.map((p, i) => <circle cx={p[0]} cy={-p[1]} r={dot} fill={cols[i] || '#333'} />)}<text x="0" y="-0.03" text-anchor="middle" font-size=".11" fill="#ece6d8" font-family="var(--serif)">{majority}</text></svg>;
}
