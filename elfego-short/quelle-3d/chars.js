// Flat 2D cartoon characters -> standalone SVG strings (used as textures in the 3D scenes)
const K = '#111', SW = 8;

export function charSVG(o = {}) {
  const {
    skin = '#e3a46f', hair = '#111', hat = '#1b1b1b', band = '#7a5a2a',
    shirt = '#f4f0e6', vest = '#6b4528', neck = '#c8282b', pants = '#4a3b30',
    mouth = 'calm', brows = 'worry', armL = [-150, -190], armR = [150, -190],
    bandana = null, mustache = null, star = false, rifle = null, pistol = null, tilt = 0,
    eyeShift = 0, hatSize = 1, beard = null, hatTilt = 0, sweat = false,
  } = o;
  let g = `<g transform="rotate(${tilt})">`;
  // legs
  g += `<path d="M-28 -120 L-34 -14" stroke="${K}" stroke-width="32" stroke-linecap="round" fill="none"/>
        <path d="M28 -120 L34 -14" stroke="${K}" stroke-width="32" stroke-linecap="round" fill="none"/>
        <path d="M-28 -120 L-34 -14" stroke="${pants}" stroke-width="18" stroke-linecap="round" fill="none"/>
        <path d="M28 -120 L34 -14" stroke="${pants}" stroke-width="18" stroke-linecap="round" fill="none"/>
        <path d="M-62 -2 Q-62 -28 -32 -26 Q-6 -24 -10 -2 Z" fill="#2a1a10" stroke="${K}" stroke-width="${SW}" stroke-linejoin="round"/>
        <path d="M62 -2 Q62 -28 32 -26 Q6 -24 10 -2 Z" fill="#2a1a10" stroke="${K}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  // torso
  g += `<path d="M-72 -330 Q-84 -230 -60 -112 L60 -112 Q84 -230 72 -330 Z" fill="${shirt}" stroke="${K}" stroke-width="${SW}" stroke-linejoin="round"/>`;
  g += `<path d="M-72 -330 Q-84 -230 -60 -112 L-14 -112 L-14 -300 Z" fill="${vest}" stroke="${K}" stroke-width="${SW - 1}" stroke-linejoin="round"/>
        <path d="M72 -330 Q84 -230 60 -112 L14 -112 L14 -300 Z" fill="${vest}" stroke="${K}" stroke-width="${SW - 1}" stroke-linejoin="round"/>`;
  g += `<path d="M30 -330 Q42 -230 24 -112 L60 -112 Q84 -230 72 -330 Z" fill="#000" opacity="0.16"/>`;
  g += `<path d="M-52 -334 L52 -334 L0 -262 Z" fill="${neck}" stroke="${K}" stroke-width="${SW - 1}" stroke-linejoin="round"/>`;
  g += `<path d="M-30 -112 H30" stroke="#2a1a10" stroke-width="14"/><rect x="-12" y="-122" width="24" height="20" fill="#d9b54a" stroke="${K}" stroke-width="3"/>`;
  if (star) g += `<path d="M0 -14 l9 20 22 3 -16 15 5 22 -20 -11 -20 11 5 -22 -16 -15 22 -3 z" fill="#f4c542" stroke="${K}" stroke-width="3.5" transform="translate(40,-232) scale(0.9)"/>`;
  const arm = (side, tgt) => {
    const sxp = side * 68, syp = -308;
    const mx = (sxp + tgt[0]) / 2, my = (syp + tgt[1]) / 2 + 40;
    return `<path d="M${sxp} ${syp} Q${mx} ${my} ${tgt[0]} ${tgt[1]}" stroke="${K}" stroke-width="32" stroke-linecap="round" fill="none"/>
            <path d="M${sxp} ${syp} Q${mx} ${my} ${tgt[0]} ${tgt[1]}" stroke="${shirt}" stroke-width="18" stroke-linecap="round" fill="none"/>
            <circle cx="${tgt[0]}" cy="${tgt[1]}" r="20" fill="${skin}" stroke="${K}" stroke-width="5"/>`;
  };
  g += arm(-1, armL) + arm(1, armR);
  if (rifle) {
    const [x1, y1, x2, y2] = rifle;
    g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${K}" stroke-width="18" stroke-linecap="round"/>
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8a5a2a" stroke-width="9" stroke-linecap="round"/>
          <line x1="${x1 + (x2 - x1) * 0.45}" y1="${y1 + (y2 - y1) * 0.45}" x2="${x2}" y2="${y2}" stroke="#555" stroke-width="8" stroke-linecap="round"/>
          <circle cx="${armL[0]}" cy="${armL[1]}" r="20" fill="${skin}" stroke="${K}" stroke-width="5"/>
          <circle cx="${armR[0]}" cy="${armR[1]}" r="20" fill="${skin}" stroke="${K}" stroke-width="5"/>`;
  }
  if (pistol) {
    const [x, y, len, ang] = pistol;
    g += `<g transform="translate(${x},${y}) rotate(${ang})"><path d="M0 -10 L${len} -18 L${len + 4} 4 L24 16 L14 34 L-8 30 Z" fill="#666" stroke="${K}" stroke-width="6" stroke-linejoin="round"/></g>
          <circle cx="${armR[0]}" cy="${armR[1]}" r="20" fill="${skin}" stroke="${K}" stroke-width="5"/>`;
  }
  // head
  const HR = 134, HY = -450;
  g += `<circle cx="0" cy="${HY}" r="${HR}" fill="${skin}" stroke="${K}" stroke-width="${SW + 1}"/>`;
  g += `<path d="M30 ${HY - 128} A ${HR} ${HR} 0 0 1 20 ${HY + 132} A 150 150 0 0 0 30 ${HY - 128} Z" fill="#000" opacity="0.13"/>`;
  g += `<ellipse cx="-80" cy="${HY + 30}" rx="26" ry="16" fill="#e0603a" opacity="0.3"/><ellipse cx="80" cy="${HY + 30}" rx="26" ry="16" fill="#e0603a" opacity="0.3"/>`;
  g += `<path d="M-130 -500 L-152 -562 L-102 -522 L-96 -594 L-50 -538 L0 -604 L40 -538 L92 -594 L102 -522 L152 -558 L130 -500 Z" fill="${hair}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`;
  const ex = 44, ey = -452;
  g += `<circle cx="${-ex + eyeShift}" cy="${ey}" r="11" fill="${K}"/><circle cx="${ex + eyeShift}" cy="${ey}" r="11" fill="${K}"/>`;
  g += `<circle cx="${-ex + eyeShift + 3}" cy="${ey - 3}" r="3.5" fill="#fff"/><circle cx="${ex + eyeShift + 3}" cy="${ey - 3}" r="3.5" fill="#fff"/>`;
  if (mouth === 'drunk') {
    g = g.replace(/<circle cx="[^"]+" cy="-452" r="11" fill="#111"\/><circle cx="[^"]+" cy="-452" r="11" fill="#111"\/><circle[^>]*\/><circle[^>]*\/>$/, '');
    g += `<path d="M-62 -474 L-28 -430 M-28 -474 L-62 -430" stroke="${K}" stroke-width="8" stroke-linecap="round"/>
          <path d="M28 -474 L62 -430 M62 -474 L28 -430" stroke="${K}" stroke-width="8" stroke-linecap="round"/>
          <circle cx="0" cy="-424" r="24" fill="#e0564a" stroke="${K}" stroke-width="4"/>`;
  }
  g += ({
    worry: `<path d="M-74 -490 L-24 -474" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M74 -490 L24 -474" stroke="${K}" stroke-width="8" stroke-linecap="round"/>`,
    angry: `<path d="M-76 -474 L-22 -496" stroke="${K}" stroke-width="10" stroke-linecap="round"/><path d="M76 -474 L22 -496" stroke="${K}" stroke-width="10" stroke-linecap="round"/>`,
    calm: `<path d="M-74 -484 L-26 -488" stroke="${K}" stroke-width="8" stroke-linecap="round"/><path d="M74 -484 L26 -488" stroke="${K}" stroke-width="8" stroke-linecap="round"/>`,
    none: '',
  }[brows] || '');
  const m = {
    calm: `<path d="M-26 -386 Q0 -370 26 -386" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    worry: `<path d="M-32 -378 Q-14 -396 0 -380 Q14 -396 32 -378" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    shout: `<ellipse cx="0" cy="-380" rx="36" ry="30" fill="#5a1414" stroke="${K}" stroke-width="6"/><rect x="-24" y="-406" width="48" height="12" fill="#fff"/>`,
    smile: `<path d="M-42 -392 Q0 -350 42 -392" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    grit: `<rect x="-36" y="-396" width="72" height="24" rx="9" fill="#fff" stroke="${K}" stroke-width="6"/><path d="M-12 -396 V-372 M12 -396 V-372" stroke="${K}" stroke-width="3"/>`,
    tired: `<path d="M-26 -376 Q0 -392 26 -376" stroke="${K}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    none: '',
  }[mouth] || '';
  if (!bandana) g += m;
  if (mustache) g += `<path d="M-72 -402 Q-36 -444 0 -406 Q36 -444 72 -402 Q36 -382 0 -396 Q-36 -382 -72 -402 Z" fill="${mustache}" stroke="${K}" stroke-width="5" stroke-linejoin="round"/>`;
  if (beard) g += `<path d="M-120 -420 Q-110 -310 0 -300 Q110 -310 120 -420 Q60 -360 0 -372 Q-60 -360 -120 -420 Z" fill="${beard}" stroke="${K}" stroke-width="6" stroke-linejoin="round"/>`;
  if (bandana) g += `<path d="M-132 -432 Q0 -400 132 -432 Q122 -330 0 -318 Q-122 -330 -132 -432 Z" fill="${bandana}" stroke="${K}" stroke-width="${SW}" stroke-linejoin="round"/>
    <circle cx="0" cy="-380" r="6" fill="#000" opacity="0.18"/>`;
  if (sweat) g += `<path d="M110 -520 q14 24 0 36 q-14 -12 0 -36 z" fill="#8fd4ff" stroke="${K}" stroke-width="3"/>`;
  g += `<g transform="translate(0,-562) rotate(${hatTilt}) scale(${hatSize})">
    <path d="M-82 0 Q-88 -94 -50 -124 Q0 -140 50 -124 Q88 -94 82 0 Z" fill="${hat}" stroke="${K}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M-84 -18 Q0 8 84 -18 L84 -2 Q0 24 -84 -2 Z" fill="${band}" stroke="${K}" stroke-width="4"/>
    <path d="M-204 8 Q-122 -28 0 -16 Q122 -28 204 8 Q142 42 0 36 Q-142 42 -204 8 Z" fill="${hat}" stroke="${K}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M-60 -100 Q0 -130 60 -100" stroke="#fff" stroke-opacity="0.18" stroke-width="8" fill="none" stroke-linecap="round"/>
  </g>`;
  g += `</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="780" viewBox="-320 -750 640 780">${g}</svg>`;
}

export const CHAR_W = 640, CHAR_H = 780, FEET_OFFSET = 30 / 780; // feet at y=0 of viewBox -> 30 units above bottom

const HATS = ['#6b4a2a', '#2f2f3a', '#8a6a3a', '#3b2a22', '#5a3a22', '#7a6a4a'];
const SHIRTS = ['#c9b48a', '#8f6a4a', '#9aa6b5', '#b0584a', '#6a8a6a', '#d8c8a8'];
const SKINS = ['#e3a46f', '#d9936a', '#f0b784', '#c98a5e'];
const NECKS = ['#c8282b', '#2f6fb0', '#c8a02b', '#6a8a4a'];

export const ELFEGO = {
  hat: '#1b1b1b', band: '#7a5a2a', star: true, hatSize: 1.08, skin: '#e3a46f', hair: '#111',
};

export function cowboy(i, extra = {}) {
  return {
    skin: SKINS[i % 4], hat: HATS[i % 6], band: '#222', shirt: SHIRTS[(i * 5) % 6], vest: '#4a3a2a', neck: NECKS[i % 4],
    mouth: 'grit', brows: 'angry', armL: [140, -250], armR: [95, -225], rifle: [45, -215, 285, -310],
    bandana: i % 3 === 0 ? ['#b33', '#2f6fb0', '#6a4a8a'][i % 3] || '#b33' : null,
    mustache: i % 4 === 1 ? '#3a2a1a' : (i % 4 === 2 ? '#c43a1a' : null),
    tilt: ((i * 7) % 9) - 4, hatTilt: ((i * 5) % 11) - 5, ...extra,
  };
}
