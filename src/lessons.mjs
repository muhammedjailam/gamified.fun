// =============================================================================
//  Gamified.fun — Curriculum data
//  Source: Al-Qāʿidah al-Baghdādiyyah (book pages 2–16, photographed in /pages)
//  Every Arabic item below is transcribed in the book's reading order
//  (right-to-left, top-to-bottom) with its harakat.
//  Repeating drill tables (pages 3–10) are produced by small pattern helpers that
//  were checked line-by-line against the printed pages.
// =============================================================================

// ---- Unicode harakat --------------------------------------------------------
export const F = 'َ';   // fatha  َ
export const K = 'ِ';   // kasra  ِ
export const D = 'ُ';   // damma  ُ
export const S = 'ْ';   // sukun  ْ
export const SH = 'ّ';  // shaddah ّ
export const FT = 'ً';  // fathatan ً
export const KT = 'ٍ';  // kasratan ٍ
export const DT = 'ٌ';  // dammatan ٌ

// Arabic letter names (used for the Alphabet lesson + text-to-speech "say" text)
export const LETTER_NAMES = {
  'ا': ['Alif', 'أَلِف'], 'ب': ['Baa', 'بَاء'], 'ت': ['Taa', 'تَاء'], 'ث': ['Thaa', 'ثَاء'],
  'ج': ['Jeem', 'جِيم'], 'ح': ['Ḥaa', 'حَاء'], 'خ': ['Khaa', 'خَاء'], 'د': ['Daal', 'دَال'],
  'ذ': ['Dhaal', 'ذَال'], 'ر': ['Raa', 'رَاء'], 'ز': ['Zaay', 'زَاي'], 'س': ['Seen', 'سِين'],
  'ش': ['Sheen', 'شِين'], 'ص': ['Ṣaad', 'صَاد'], 'ض': ['Ḍaad', 'ضَاد'], 'ط': ['Ṭaa', 'طَاء'],
  'ظ': ['Ẓaa', 'ظَاء'], 'ع': ['ʿAyn', 'عَيْن'], 'غ': ['Ghayn', 'غَيْن'], 'ف': ['Faa', 'فَاء'],
  'ق': ['Qaaf', 'قَاف'], 'ك': ['Kaaf', 'كَاف'], 'ل': ['Laam', 'لَام'], 'م': ['Meem', 'مِيم'],
  'ن': ['Noon', 'نُون'], 'ه': ['Haa', 'هَاء'], 'و': ['Waaw', 'وَاو'], 'لا': ['Laam-Alif', 'لَام أَلِف'],
  'ء': ['Hamzah', 'هَمْزَة'], 'ي': ['Yaa', 'يَاء'],
};

// Letter sequences exactly as the book orders them on each page.
// (The book places Haa before Waaw on pages 2–3, and Waaw before Haa from page 4 on.)
const BASE = ['ا','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن'];
const ORDER_HW = [...BASE, 'ه', 'و'];  // pages 2–3
const ORDER_WH = [...BASE, 'و', 'ه'];  // pages 4–10

// ---- helpers ----------------------------------------------------------------
const it = (ar, extra = {}) => ({ ar, ...extra });
const chunk = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
const range = (items) => {
  const first = items[0].key || items[0].ar, last = items[items.length - 1].key || items[items.length - 1].ar;
  return first === last ? first : `${first} – ${last}`;
};
/** Build rows of a letter drill, labelled by their letter range. */
const letterRows = (items, size) => chunk(items, size).map((r) => ({ label: range(r), items: r }));
const LAA_HAMZA = () => it('لَا ءَ', { key: 'لا', say: 'لَام أَلِف، هَمْزَة', note: 'Name the letters: Laam-Alif, Hamzah.' });

// ---- Page 2: single letters ---------------------------------------------------
const alphabetLines = [
  ['ا','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز'],
  ['س','ش','ص','ض','ط','ظ','ع','غ'],
  ['ف','ق','ك','ل','م','ن','ه','و','لا','ء','ي'],
];

// ---- Page 2–3: Fatha ----------------------------------------------------------
const fathaLines = [
  ['ا','ب','ت','ث','ج','ح','خ'],
  ['د','ذ','ر','ز','س','ش','ص','ض','ط'],
  ['ظ','ع','غ','ف','ق','ك','ل','م','ن','ه'],
  ['و','لا','ء','ي'],
];
const withFatha = (l) => (l === 'لا' ? 'لَا' : l + F);

// ---- Page 3: three harakat ---------------------------------------------------
const harakatItems = ORDER_HW.map((l) => it(`${l + F} ${l + K} ${l + D}`, { key: l }))
  .concat([LAA_HAMZA(), it(`ي${F} ي${K} ي${D}`, { key: 'ي' })]);

// ---- Page 3–4: tanween ---------------------------------------------------------
const tanweenItems = ORDER_WH.map((l) => it(`${l + FT} ${l + KT} ${l + DT}`, { key: l }))
  .concat([LAA_HAMZA(), it(`ي${FT} ي${KT} ي${DT}`, { key: 'ي' })]);

// ---- Page 4: Shaddah with Laa ---------------------------------------------------
const shaddahLaa = ORDER_WH.map((l) => it(`${l === 'ا' ? 'اَ' : l + F}ل${F}${SH}ا`, { key: l }))
  .concat([LAA_HAMZA(), it(`ي${F}ل${F}${SH}ا`, { key: 'ي' })]);

// ---- Page 4–5: Shaddah with Noon + Yaa ------------------------------------------
const shaddahNoon = ORDER_WH.map((l) => it(`${l + K}ن${K}${SH}ي${S}`, { key: l }))
  .concat([LAA_HAMZA(), it(`ي${K}ن${K}${SH}ي${S}`, { key: 'ي' })]);

// ---- Page 5–7: Madd & Leen with Noon (six patterns per letter) -----------------
//  Xَانَ  Xَوْنَ  Xُوْنَ  Xَيْنَ  Xِيْنَ  Xَانُ
const maddNoonSet = (l) => {
  if (l === 'ا') return ['آنَ', 'اَوْنَ', 'اُوْنَ', 'اَيْنَ', 'اِيْنَ', 'آنُ'];
  return [`${l + F}ان${F}`, `${l + F}و${S}ن${F}`, `${l + D}و${S}ن${F}`, `${l + F}ي${S}ن${F}`, `${l + K}ي${S}ن${F}`, `${l + F}ان${D}`];
};

// ---- Page 7–8: one long vowel / leen per letter (cycle āa, ū, aw, ī, ay) --------
const shortMadd = [
  'آ', 'بُوْ', 'تَوْ', 'ثِيْ', 'جَيْ', 'حَا', 'خُوْ', 'دَوْ', 'ذِيْ',
  'رَيْ', 'زَا', 'سُوْ', 'شَوْ', 'صِيْ', 'ضَيْ', 'طَا', 'ظُوْ',
  'عَوْ', 'غِيْ', 'فَيْ', 'قَا', 'كُوْ', 'لَوْ', 'مِيْ', 'نَيْ', 'وَا',
  'هُوْ', 'هِيْ', 'هٰٓؤُلَآءِ', 'يِيْ',
];

// ---- Page 8–10: ‑kum words (five patterns per letter) ---------------------------
//  Xَانَكُمْ  Xَيْنَكُمْ  Xِيْنَكُمْ  Xَوْنَكُمْ  Xُوْنَكُمْ
const KUM = `ك${D}م${S}`;
const kumSet = (l) => {
  if (l === 'ا') return ['آنَكُمْ', 'اَيْنَكُمْ', 'اِيْنَكُمْ', 'اَوْنَكُمْ', 'اُوْنَكُمْ'];
  return [`${l + F}ان${F}${KUM}`, `${l + F}ي${S}ن${F}${KUM}`, `${l + K}ي${S}ن${F}${KUM}`, `${l + F}و${S}ن${F}${KUM}`, `${l + D}و${S}ن${F}${KUM}`];
};

// ---- Page 10: Shaddah-Noon after Madd ------------------------------------------------
const maddShaddah = [
  'اَانَّ', 'بِيْنَّ', 'تُوْنَّ', 'ثَانَّ', 'جِيْنَّ', 'حُوْنَّ', 'خَانَّ',
  'دِيْنَّ', 'ذُوْنَّ', 'رَانَّ', 'زِيْنَّ', 'سُوْنَّ', 'شَانَّ', 'صِيْنَّ',
  'ضُوْنَّ', 'طَانَّ', 'ظِيْنَّ', 'عُوْنَّ', 'غَانَّ', 'فِيْنَّ', 'قُوْنَّ',
  'كَانَّ', 'لِيْنَّ', 'مُوْنَّ', 'نَانَّ', 'وِيْنَّ', 'هُوْنَّ', 'لَاءَ', 'يُوْنَّ',
];

const perLetterRows = (letters, setFn) => letters.map((l) => ({
  label: l,
  items: setFn(l).map((ar) => it(ar, { key: l })),
}));

// =============================================================================
//  THEMES — one world per lesson, each with 4 rotating biomes
//  layer types: dunes mountains peaks domes palms clouds islands arches trees cypress
//    coral kelp sea crystals books towers pines jungle lanterns icebergs hills rocks
//    columns boats rainbow aurora
//  ground types: sand grass tiles cloud seabed stone snow crystal moon wood beach
//  particle types: dust petals leaves fireflies bubbles sparkles snow embers pages motes
// =============================================================================
const L = (type, color, y, h, extra = {}) => ({ type, color, y, h, ...extra });

export const THEMES = {
  oasis: {
    name: 'Oasis Caravan', emoji: '🐪', ui: { primary: '#e9a23b', accent: '#2a7de1', deep: '#1d2b53' },
    hero: { wrap: '#e94f37', tunic: '#2a7de1', sash: '#ffc533', pants: '#f3e6cf', boots: '#7a4a2a', prop: 'lantern' },
    companion: { type: 'bird', kind: 'falcon', name: 'Golden Falcon', color: '#e0a030', wing: '#8a5a1a' },
    obstacle: { stone: '#c89a62', dark: '#8a6238', accent: '#2fb5a8', glow: '#7ff0ff', wood: '#9a6435', cloth: '#c0392b' },
    obstacles: ['ramp', 'whirl', 'river', 'carpet', 'pillar', 'gap'],
    biomes: [
      { name: 'Sunlit Oasis', sky: ['#4fb3ff', '#8fd3ff', '#fff1c9'], sun: { type: 'sun', color: '#fff6c2', y: 0.18 }, stars: 0,
        layers: [L('dunes', '#ebc98f', 0.6, 0.16), L('domes', '#d9a86a', 0.66, 0.22), L('palms', '#3c8f5a', 0.74, 0.26)],
        ground: { type: 'sand', color: '#f0cf8e', top: '#e3b56b' }, particles: { type: 'dust', color: '#fff3d0' }, rays: { color: '#fff7d6', a: 0.16 } },
      { name: 'Golden Sunset Dunes', sky: ['#5b3a8a', '#f0716a', '#ffc46b'], sun: { type: 'sun', color: '#ffdd80', y: 0.5 }, stars: 0.15,
        layers: [L('dunes', '#a8556a', 0.58, 0.18), L('dunes', '#d77a4f', 0.66, 0.16), L('palms', '#5a2c3a', 0.74, 0.24)],
        ground: { type: 'sand', color: '#e89a52', top: '#c96f3a' }, particles: { type: 'dust', color: '#ffd59a' }, rays: { color: '#ffb36b', a: 0.22 } },
      { name: 'Starlight Courtyard', sky: ['#0b1240', '#1f2a6b', '#3d3f8f'], sun: { type: 'moon', color: '#f4f1d0', y: 0.2 }, stars: 1,
        layers: [L('domes', '#141a4a', 0.6, 0.26), L('arches', '#1f275e', 0.7, 0.2), L('lanterns', '#ffcc66', 0.3, 0.1)],
        ground: { type: 'tiles', color: '#2c3478', top: '#454fa0' }, particles: { type: 'fireflies', color: '#ffe680' } },
      { name: 'Floating Cloud Sanctuary', sky: ['#7fb6ff', '#c7dcff', '#ffe9f3'], sun: { type: 'sun', color: '#fffbe6', y: 0.22 }, stars: 0,
        layers: [L('clouds', '#ffffff', 0.55, 0.2, { alpha: 0.7 }), L('islands', '#a6d3a0', 0.5, 0.2), L('clouds', '#f4f7ff', 0.72, 0.16)],
        ground: { type: 'cloud', color: '#ffffff', top: '#e6eeff' }, particles: { type: 'petals', color: '#ffc0d9' }, rays: { color: '#ffffff', a: 0.2 } },
    ],
  },
  cloudLibrary: {
    name: 'Floating Cloud Library', emoji: '📚', ui: { primary: '#6c8cff', accent: '#ff9f43', deep: '#24285e' },
    hero: { wrap: '#6c5ce7', tunic: '#00a8a8', sash: '#ffd166', pants: '#f1ecff', boots: '#4a3a6a', prop: 'book' },
    companion: { type: 'bird', kind: 'owl', name: 'Wise Owl', color: '#9b7653', wing: '#5e4632' },
    obstacle: { stone: '#d8cfee', dark: '#8f84b8', accent: '#ff9f43', glow: '#9ad8ff', wood: '#8e5b3a', cloth: '#6c5ce7' },
    obstacles: ['books', 'cloudHop', 'kite', 'rune', 'portal', 'chest'],
    biomes: [
      { name: 'Sky Library Morning', sky: ['#6ec3ff', '#b5e2ff', '#fff6e0'], sun: { type: 'sun', color: '#fffbe0', y: 0.2 }, stars: 0,
        layers: [L('clouds', '#ffffff', 0.5, 0.18, { alpha: 0.6 }), L('books', '#8e5b3a', 0.62, 0.22), L('islands', '#9fd8a0', 0.6, 0.16)],
        ground: { type: 'cloud', color: '#ffffff', top: '#e9f1ff' }, particles: { type: 'pages', color: '#fffdf2' }, rays: { color: '#fffbe6', a: 0.18 } },
      { name: 'Rainbow Bridge', sky: ['#8ad1ff', '#d6f0ff', '#ffffff'], sun: { type: 'sun', color: '#ffffff', y: 0.16 }, stars: 0,
        layers: [L('rainbow', '#ffffff', 0.7, 0.5), L('clouds', '#ffffff', 0.62, 0.18, { alpha: 0.8 }), L('islands', '#b8e6a8', 0.66, 0.18)],
        ground: { type: 'cloud', color: '#fdfdff', top: '#e4ecff' }, particles: { type: 'sparkles', color: '#fff6a8' } },
      { name: 'Reading Tower at Dusk', sky: ['#3b2e6e', '#8a5aa8', '#f6a77a'], sun: { type: 'sun', color: '#ffd29a', y: 0.52 }, stars: 0.3,
        layers: [L('towers', '#2c2050', 0.62, 0.34), L('books', '#5a3d6e', 0.66, 0.2), L('clouds', '#c79ad0', 0.74, 0.14)],
        ground: { type: 'cloud', color: '#e8d4f0', top: '#cbb0dc' }, particles: { type: 'pages', color: '#ffe9d0' }, rays: { color: '#ffc09a', a: 0.16 } },
      { name: 'Moonlit Archive', sky: ['#0d1033', '#22285e', '#41407a'], sun: { type: 'moon', color: '#eef0ff', y: 0.2 }, stars: 1,
        layers: [L('books', '#1c2050', 0.6, 0.26), L('clouds', '#3a3f78', 0.7, 0.16), L('lanterns', '#bfe3ff', 0.28, 0.1)],
        ground: { type: 'cloud', color: '#5a5f9a', top: '#454a85' }, particles: { type: 'fireflies', color: '#bfe3ff' } },
    ],
  },
  garden: {
    name: 'Royal Botanical Palace', emoji: '🌹', ui: { primary: '#2fae6a', accent: '#ff6f91', deep: '#173a2e' },
    hero: { wrap: '#ff6f91', tunic: '#2fae6a', sash: '#ffd447', pants: '#fff4e6', boots: '#6a4a2a', prop: 'flower' },
    companion: { type: 'bird', kind: 'hummingbird', name: 'Emerald Hummingbird', color: '#1fbf8f', wing: '#0f7a5a' },
    obstacle: { stone: '#e9d7b9', dark: '#b39470', accent: '#ff6f91', glow: '#b8ffcf', wood: '#8a5a32', cloth: '#d6336c' },
    obstacles: ['trampoline', 'lotus', 'log', 'bubble', 'chest', 'pillar'],
    biomes: [
      { name: 'Rose Garden', sky: ['#7cc8ff', '#c3e9ff', '#f2ffe8'], sun: { type: 'sun', color: '#fffbe0', y: 0.18 }, stars: 0,
        layers: [L('hills', '#9fd38a', 0.62, 0.14), L('cypress', '#3f8a4f', 0.68, 0.3), L('trees', '#4fa35a', 0.74, 0.24)],
        ground: { type: 'grass', color: '#6cc066', top: '#4f9e4c' }, particles: { type: 'petals', color: '#ff8fb1' }, rays: { color: '#fffbe0', a: 0.15 } },
      { name: 'Fountain Courtyard', sky: ['#5fb0f0', '#a8dcff', '#fff3df'], sun: { type: 'sun', color: '#fff8dc', y: 0.2 }, stars: 0,
        layers: [L('arches', '#f2dcc0', 0.6, 0.28), L('columns', '#e8cfae', 0.7, 0.24), L('trees', '#3f9a5c', 0.76, 0.2)],
        ground: { type: 'tiles', color: '#e9d7b9', top: '#d1b48d' }, particles: { type: 'petals', color: '#ffffff' } },
      { name: 'Twilight Orchard', sky: ['#45306e', '#c0608a', '#ffb27a'], sun: { type: 'sun', color: '#ffd59a', y: 0.55 }, stars: 0.25,
        layers: [L('hills', '#6a3f6e', 0.6, 0.16), L('trees', '#3a2a55', 0.68, 0.26), L('cypress', '#2c2045', 0.74, 0.3)],
        ground: { type: 'grass', color: '#4a5a3a', top: '#3a4a2e' }, particles: { type: 'leaves', color: '#ffcf6b' }, rays: { color: '#ffb27a', a: 0.18 } },
      { name: 'Lantern Night Garden', sky: ['#0a1a2e', '#16324a', '#24506a'], sun: { type: 'moon', color: '#f0f4e0', y: 0.18 }, stars: 1,
        layers: [L('arches', '#0f2638', 0.62, 0.26), L('trees', '#123048', 0.72, 0.22), L('lanterns', '#ffb347', 0.3, 0.1)],
        ground: { type: 'grass', color: '#1d3b34', top: '#16302a' }, particles: { type: 'fireflies', color: '#d4ff7a' } },
    ],
  },
  sea: {
    name: 'Deep-Sea Pearl Diving', emoji: '🐚', underwater: true, ui: { primary: '#14a7c9', accent: '#ffb84d', deep: '#06324a' },
    hero: { wrap: '#ffb84d', tunic: '#0e7fa8', sash: '#ff6b6b', pants: '#e6fbff', boots: '#2a4a5a', prop: 'pearl' },
    companion: { type: 'fish', kind: 'dolphin', name: 'Pearl Dolphin', color: '#7fb8d9', wing: '#4a86a8' },
    obstacle: { stone: '#5a8fa8', dark: '#2f5a70', accent: '#ff7f7f', glow: '#7ffff0', wood: '#7a5a3a', cloth: '#ff6b6b' },
    obstacles: ['spout', 'bubble', 'river', 'lotus', 'boulder', 'portal'],
    biomes: [
      { name: 'Sunlit Coral Reef', sky: ['#2cc3e0', '#1294c4', '#0b5f95'], sun: { type: 'none' }, stars: 0,
        layers: [L('coral', '#1a7fae', 0.62, 0.18), L('kelp', '#1e9e7a', 0.7, 0.3), L('coral', '#ff8a6b', 0.76, 0.16)],
        ground: { type: 'seabed', color: '#f2d6a2', top: '#ddb97e' }, particles: { type: 'bubbles', color: '#e0fbff' }, rays: { color: '#c8f8ff', a: 0.22 } },
      { name: 'Kelp Forest', sky: ['#119a94', '#0b6b70', '#06424f'], sun: { type: 'none' }, stars: 0,
        layers: [L('kelp', '#0b5a5e', 0.6, 0.4), L('kelp', '#167a5a', 0.7, 0.38), L('rocks', '#2f5a5a', 0.76, 0.12)],
        ground: { type: 'seabed', color: '#9fae8a', top: '#7f8f6a' }, particles: { type: 'bubbles', color: '#c0fff0' }, rays: { color: '#9fffe0', a: 0.16 } },
      { name: 'Pearl Grotto', sky: ['#2a4f8f', '#1c3570', '#101f4a'], sun: { type: 'none' }, stars: 0.2,
        layers: [L('rocks', '#1a2f60', 0.6, 0.22), L('crystals', '#3d5fa8', 0.68, 0.2), L('coral', '#7a5fd0', 0.76, 0.14)],
        ground: { type: 'seabed', color: '#c9b6e6', top: '#a894cc' }, particles: { type: 'sparkles', color: '#ffffff' }, rays: { color: '#b0c8ff', a: 0.12 } },
      { name: 'Glowing Abyss', sky: ['#061a33', '#041226', '#02070f'], sun: { type: 'none' }, stars: 0.6,
        layers: [L('kelp', '#0b2d40', 0.6, 0.36), L('coral', '#29f0d0', 0.72, 0.14, { glow: true }), L('rocks', '#071c2c', 0.78, 0.1)],
        ground: { type: 'seabed', color: '#13304a', top: '#0d2438' }, particles: { type: 'fireflies', color: '#5ff7ff' } },
    ],
  },
  space: {
    name: 'Star Observatory', emoji: '🔭', ui: { primary: '#7b6cff', accent: '#ffcf5a', deep: '#120a2e' },
    hero: { wrap: '#ffcf5a', tunic: '#4b3fd1', sash: '#ff7ab8', pants: '#e8e6ff', boots: '#2a2a4a', prop: 'telescope' },
    companion: { type: 'orb', kind: 'comet', name: 'Comet Sprite', color: '#9fd4ff', wing: '#ffffff' },
    obstacle: { stone: '#6b6f8f', dark: '#3a3d55', accent: '#ff7ab8', glow: '#9fd4ff', wood: '#5a4a6a', cloth: '#7b6cff' },
    obstacles: ['asteroids', 'portal', 'rune', 'hoop', 'bridge', 'boulder'],
    biomes: [
      { name: 'Observatory Hill at Dusk', sky: ['#1e2a6b', '#6a4a9a', '#f5a06b'], sun: { type: 'sun', color: '#ffd09a', y: 0.56 }, stars: 0.5,
        layers: [L('mountains', '#2b2752', 0.58, 0.2), L('towers', '#1d1a3d', 0.66, 0.3, { domeTop: true }), L('hills', '#2f3a5a', 0.74, 0.1)],
        ground: { type: 'stone', color: '#4a4f6a', top: '#3a3f58' }, particles: { type: 'motes', color: '#ffe0c0' } },
      { name: 'Nebula Drift', sky: ['#120a2e', '#3a1360', '#7a2a7a'], sun: { type: 'planet', color: '#ff9ad5', y: 0.24 }, stars: 1,
        layers: [L('clouds', '#7a3fa0', 0.45, 0.2, { alpha: 0.35 }), L('islands', '#3c2a5a', 0.55, 0.16), L('crystals', '#6a3a9a', 0.74, 0.16)],
        ground: { type: 'moon', color: '#5a4a7a', top: '#46385f' }, particles: { type: 'sparkles', color: '#ffd6f4' } },
      { name: 'Moon Surface', sky: ['#02030a', '#0a0f24', '#141c3a'], sun: { type: 'planet', color: '#4fa0ff', y: 0.22, ring: false, earth: true }, stars: 1,
        layers: [L('mountains', '#2a2e40', 0.6, 0.16), L('rocks', '#3a3f55', 0.74, 0.1)],
        ground: { type: 'moon', color: '#8a8fa3', top: '#6f7488' }, particles: { type: 'dust', color: '#c9cbd6' } },
      { name: 'Star Nursery', sky: ['#0b0630', '#2a0f5e', '#5a1f7a'], sun: { type: 'none' }, stars: 1,
        layers: [L('clouds', '#a050c0', 0.4, 0.26, { alpha: 0.3 }), L('crystals', '#a76ad9', 0.72, 0.2, { glow: true })],
        ground: { type: 'crystal', color: '#6b4fa8', top: '#58408f' }, particles: { type: 'sparkles', color: '#fff3a0' } },
    ],
  },
  crystal: {
    name: 'Crystal Caverns', emoji: '💎', ui: { primary: '#3fb6ff', accent: '#e07aff', deep: '#101f3a' },
    hero: { wrap: '#2fe0a0', tunic: '#3a5fd8', sash: '#e07aff', pants: '#e8f4ff', boots: '#3a2f4a', prop: 'lantern' },
    companion: { type: 'orb', kind: 'firefly', name: 'Glow Firefly', color: '#c6ff7a', wing: '#ffffff' },
    obstacle: { stone: '#4a6a90', dark: '#24395a', accent: '#e07aff', glow: '#6fd0ff', wood: '#6a4a3a', cloth: '#3a5fd8' },
    obstacles: ['pendulum', 'bridge', 'rune', 'gap', 'boulder', 'chest'],
    biomes: [
      { name: 'Crystal Caves', sky: ['#1b2a4a', '#2f4f7a', '#4f7fa8'], sun: { type: 'none' }, stars: 0.2,
        layers: [L('crystals', '#3a5f8f', 0.6, 0.28), L('rocks', '#24395a', 0.7, 0.18), L('crystals', '#6fd0ff', 0.76, 0.14, { glow: true })],
        ground: { type: 'crystal', color: '#3c5f8a', top: '#2d4a70' }, particles: { type: 'sparkles', color: '#cfefff' }, rays: { color: '#bfe6ff', a: 0.14 } },
      { name: 'Glowworm Grotto', sky: ['#06141c', '#0b2430', '#103a44'], sun: { type: 'none' }, stars: 0.9,
        layers: [L('rocks', '#0c2530', 0.6, 0.26), L('crystals', '#2fe0a0', 0.74, 0.14, { glow: true })],
        ground: { type: 'stone', color: '#1d3b40', top: '#163035' }, particles: { type: 'fireflies', color: '#9cffd0' } },
      { name: 'Underground Lake', sky: ['#0f2040', '#1a3a6a', '#2d5a8a'], sun: { type: 'none' }, stars: 0.3,
        layers: [L('crystals', '#2a4a7a', 0.58, 0.26), L('sea', '#3a7fc0', 0.7, 0.08), L('rocks', '#1c3050', 0.76, 0.12)],
        ground: { type: 'stone', color: '#2c4060', top: '#223450' }, particles: { type: 'motes', color: '#cfe8ff' }, rays: { color: '#9fd0ff', a: 0.1 } },
      { name: 'Geode Chamber', sky: ['#2a0f3a', '#5a1f6a', '#8a3f9a'], sun: { type: 'none' }, stars: 0.3,
        layers: [L('crystals', '#6a2f80', 0.58, 0.3), L('crystals', '#e07aff', 0.74, 0.16, { glow: true })],
        ground: { type: 'crystal', color: '#7a3f90', top: '#64307a' }, particles: { type: 'sparkles', color: '#ffd0ff' } },
    ],
  },
  bazaar: {
    name: 'Silk Road Caravan', emoji: '🏮', ui: { primary: '#e8743b', accent: '#2bb3a3', deep: '#2a1a3a' },
    hero: { wrap: '#2bb3a3', tunic: '#c0392b', sash: '#f6c445', pants: '#fbefd8', boots: '#5a3a1a', prop: 'lantern' },
    companion: { type: 'bird', kind: 'eagle', name: 'Desert Eagle', color: '#a0622a', wing: '#5a3416' },
    obstacle: { stone: '#d0a070', dark: '#8a5a30', accent: '#2bb3a3', glow: '#ffd27a', wood: '#8a4a22', cloth: '#c0392b' },
    obstacles: ['awning', 'tightrope', 'carpet', 'whirl', 'chest', 'pillar'],
    biomes: [
      { name: 'Lantern Bazaar', sky: ['#ff9a5a', '#ffc78a', '#fff0c8'], sun: { type: 'sun', color: '#fff0b0', y: 0.3 }, stars: 0,
        layers: [L('domes', '#c8743f', 0.6, 0.26), L('arches', '#e0a060', 0.7, 0.2), L('lanterns', '#ff5a5a', 0.3, 0.1)],
        ground: { type: 'tiles', color: '#d9a066', top: '#bf8650' }, particles: { type: 'dust', color: '#fff0c8' }, rays: { color: '#fff0c0', a: 0.18 } },
      { name: 'Spice Dunes', sky: ['#4aa8e8', '#9ad4f5', '#ffe6b0'], sun: { type: 'sun', color: '#fffbe0', y: 0.16 }, stars: 0,
        layers: [L('dunes', '#e0b070', 0.6, 0.16), L('rocks', '#c08850', 0.7, 0.14), L('palms', '#4a7a3a', 0.74, 0.24)],
        ground: { type: 'sand', color: '#f0c27a', top: '#d9a85e' }, particles: { type: 'dust', color: '#ffe6b0' }, rays: { color: '#fffbe0', a: 0.14 } },
      { name: 'Caravanserai Night', sky: ['#101838', '#26306a', '#4a4590'], sun: { type: 'moon', color: '#fff4d0', y: 0.2 }, stars: 1,
        layers: [L('domes', '#161c40', 0.6, 0.26), L('arches', '#20285a', 0.7, 0.2), L('lanterns', '#ffcc66', 0.3, 0.1)],
        ground: { type: 'sand', color: '#3a3a6a', top: '#2e2e58' }, particles: { type: 'fireflies', color: '#ffd27a' } },
      { name: 'Mountain Pass', sky: ['#6ab0e8', '#b0daf5', '#f0f8ff'], sun: { type: 'sun', color: '#ffffff', y: 0.16 }, stars: 0,
        layers: [L('peaks', '#8a9ab8', 0.56, 0.3), L('mountains', '#6a7a98', 0.66, 0.2), L('pines', '#3a6a5a', 0.74, 0.22)],
        ground: { type: 'stone', color: '#9a8a70', top: '#7f7058' }, particles: { type: 'leaves', color: '#d8b060' } },
    ],
  },
  islands: {
    name: 'Monsoon Islands', emoji: '🏝️', ui: { primary: '#10b5b5', accent: '#ff8a5c', deep: '#073b4c' },
    hero: { wrap: '#ff8a5c', tunic: '#10b5b5', sash: '#ffe066', pants: '#fffaf0', boots: '#6a4a2a', prop: 'kite' },
    companion: { type: 'fish', kind: 'turtle', name: 'Sea Turtle', color: '#4fb07a', wing: '#2f7a4f' },
    obstacle: { stone: '#d8c08a', dark: '#9a8458', accent: '#ff8a5c', glow: '#8ff8ff', wood: '#9a6a3a', cloth: '#ff8a5c' },
    obstacles: ['cannon', 'kite', 'zipline', 'spout', 'lotus', 'river'],
    biomes: [
      { name: 'Turquoise Lagoon', sky: ['#3fb8ff', '#8ee0ff', '#e8fbff'], sun: { type: 'sun', color: '#fffde8', y: 0.16 }, stars: 0,
        layers: [L('sea', '#2fd0d0', 0.62, 0.06), L('islands', '#5fbf6a', 0.62, 0.1, { sea: true }), L('palms', '#2f8a4a', 0.74, 0.28)],
        ground: { type: 'beach', color: '#fbe3b0', top: '#f0d08e' }, particles: { type: 'motes', color: '#ffffff' }, rays: { color: '#ffffff', a: 0.15 } },
      { name: 'Palm Atoll', sky: ['#2ea0f0', '#7fd0ff', '#d8f6ff'], sun: { type: 'sun', color: '#ffffff', y: 0.2 }, stars: 0,
        layers: [L('sea', '#1fb8d8', 0.6, 0.08), L('hills', '#4fb060', 0.66, 0.1), L('palms', '#277a3e', 0.74, 0.3)],
        ground: { type: 'beach', color: '#f8dca8', top: '#ecc888' }, particles: { type: 'leaves', color: '#8fd06a' } },
      { name: 'Sunset Dhoni Sea', sky: ['#3a2a6a', '#e0607a', '#ffb860'], sun: { type: 'sun', color: '#ffdd88', y: 0.56 }, stars: 0.2,
        layers: [L('sea', '#7a3a6a', 0.62, 0.1), L('boats', '#2a1a30', 0.64, 0.14), L('palms', '#3a1a2a', 0.74, 0.28)],
        ground: { type: 'beach', color: '#e8a070', top: '#cf8858' }, particles: { type: 'motes', color: '#ffd0a0' }, rays: { color: '#ffb860', a: 0.2 } },
      { name: 'Starry Beach', sky: ['#06102a', '#102050', '#1a3570'], sun: { type: 'moon', color: '#f0f6ff', y: 0.2 }, stars: 1,
        layers: [L('sea', '#0f2a5a', 0.62, 0.1), L('palms', '#081530', 0.74, 0.28)],
        ground: { type: 'beach', color: '#2a3a6a', top: '#22305a' }, particles: { type: 'fireflies', color: '#80f0ff' } },
    ],
  },
  phoenix: {
    name: 'Phoenix Sky Kingdom', emoji: '🔥', ui: { primary: '#ff6a2a', accent: '#ffd23f', deep: '#3a0f1a' },
    hero: { wrap: '#ffd23f', tunic: '#d1462f', sash: '#2a9df4', pants: '#fff3e0', boots: '#4a2a1a', prop: 'feather' },
    companion: { type: 'bird', kind: 'phoenix', name: 'Flame Phoenix', color: '#ff6a2a', wing: '#ffd23f' },
    obstacle: { stone: '#c08a6a', dark: '#7a4a3a', accent: '#ffd23f', glow: '#ffb050', wood: '#7a3a1a', cloth: '#d1462f' },
    obstacles: ['updraft', 'hoop', 'ramp', 'gap', 'rune', 'boulder'],
    biomes: [
      { name: 'Sunrise Cliffs', sky: ['#ff8a5a', '#ffc07a', '#fff0d0'], sun: { type: 'sun', color: '#fff3c0', y: 0.42 }, stars: 0,
        layers: [L('mountains', '#c06a5a', 0.58, 0.24), L('rocks', '#a0503a', 0.7, 0.16), L('trees', '#6a8a4a', 0.76, 0.18)],
        ground: { type: 'stone', color: '#c08a6a', top: '#a87256' }, particles: { type: 'embers', color: '#ffd08a' }, rays: { color: '#fff0c0', a: 0.2 } },
      { name: 'Cloud Castles', sky: ['#5aa0ff', '#a0d0ff', '#ffffff'], sun: { type: 'sun', color: '#ffffff', y: 0.18 }, stars: 0,
        layers: [L('clouds', '#ffffff', 0.5, 0.2, { alpha: 0.75 }), L('towers', '#e0e8ff', 0.6, 0.34), L('islands', '#a8dca0', 0.66, 0.14)],
        ground: { type: 'cloud', color: '#ffffff', top: '#e2eaff' }, particles: { type: 'sparkles', color: '#fff6a0' }, rays: { color: '#ffffff', a: 0.18 } },
      { name: 'Aurora Sky', sky: ['#05142a', '#0a3a4a', '#1a6a5a'], sun: { type: 'none' }, stars: 1,
        layers: [L('aurora', '#5affc0', 0.3, 0.3), L('peaks', '#0a2030', 0.62, 0.26), L('pines', '#08202a', 0.74, 0.22)],
        ground: { type: 'snow', color: '#3a5a6a', top: '#2e4a58' }, particles: { type: 'snow', color: '#e0f4ff' } },
      { name: 'Ember Heights', sky: ['#2a0a0a', '#6a1a1a', '#c04a1a'], sun: { type: 'sun', color: '#ff8a3a', y: 0.6 }, stars: 0.3,
        layers: [L('mountains', '#3a1010', 0.56, 0.28), L('rocks', '#2a0a0a', 0.72, 0.14)],
        ground: { type: 'stone', color: '#4a1a10', top: '#3a140c' }, particles: { type: 'embers', color: '#ffb050' }, rays: { color: '#ff8a3a', a: 0.14 } },
    ],
  },
  highlands: {
    name: 'Autumn Highlands', emoji: '🍁', ui: { primary: '#e0702a', accent: '#3a8fd8', deep: '#2a1a10' },
    hero: { wrap: '#3a8fd8', tunic: '#e0702a', sash: '#ffd166', pants: '#fff5e6', boots: '#5a3a1a', prop: 'kite' },
    companion: { type: 'bird', kind: 'robin', name: 'Red Robin', color: '#d0502a', wing: '#6a4a3a' },
    obstacle: { stone: '#b0a080', dark: '#6a5a40', accent: '#3a8fd8', glow: '#ffe07a', wood: '#8a5a2a', cloth: '#e0702a' },
    obstacles: ['leaves', 'kite', 'log', 'zipline', 'rope', 'gap'],
    biomes: [
      { name: 'Maple Valley', sky: ['#6ab8f0', '#b0dcf5', '#fff4e0'], sun: { type: 'sun', color: '#fff8d0', y: 0.2 }, stars: 0,
        layers: [L('hills', '#c8a050', 0.6, 0.16), L('trees', '#e0702a', 0.68, 0.24), L('trees', '#c0402a', 0.76, 0.2)],
        ground: { type: 'grass', color: '#a88a3a', top: '#8a702e' }, particles: { type: 'leaves', color: '#ff8a3a' }, rays: { color: '#fff4d0', a: 0.15 } },
      { name: 'Harvest Fields', sky: ['#7ac0f0', '#c0e4f8', '#fff8d8'], sun: { type: 'sun', color: '#ffffff', y: 0.18 }, stars: 0,
        layers: [L('hills', '#d8b860', 0.62, 0.12), L('hills', '#c09a40', 0.7, 0.1), L('trees', '#a0702a', 0.76, 0.18)],
        ground: { type: 'grass', color: '#d8b050', top: '#bf9a40' }, particles: { type: 'leaves', color: '#ffc040' } },
      { name: 'Misty River', sky: ['#a0b8c8', '#c8d8e0', '#e8eef0'], sun: { type: 'sun', color: '#ffffff', y: 0.24 }, stars: 0,
        layers: [L('mountains', '#8aa0b0', 0.58, 0.22), L('pines', '#5a7a80', 0.66, 0.2), L('sea', '#90b8d0', 0.72, 0.05)],
        ground: { type: 'grass', color: '#7a9a7a', top: '#648264' }, particles: { type: 'motes', color: '#ffffff' } },
      { name: 'Starry Meadow', sky: ['#0a1030', '#1a2050', '#2a3a6a'], sun: { type: 'moon', color: '#fff8e0', y: 0.2 }, stars: 1,
        layers: [L('hills', '#141c40', 0.62, 0.14), L('trees', '#101838', 0.72, 0.22)],
        ground: { type: 'grass', color: '#1a2a3a', top: '#142230' }, particles: { type: 'fireflies', color: '#fff080' } },
    ],
  },
  jungle: {
    name: 'Rainforest Canopy', emoji: '🦜', ui: { primary: '#1f9e4a', accent: '#ff5a3c', deep: '#0a2a1a' },
    hero: { wrap: '#ff5a3c', tunic: '#1f9e4a', sash: '#ffd23f', pants: '#f4ffe8', boots: '#5a3a1a', prop: 'map' },
    companion: { type: 'bird', kind: 'parrot', name: 'Scarlet Macaw', color: '#e02a2a', wing: '#2a6ae0' },
    obstacle: { stone: '#8a9a6a', dark: '#4a5a3a', accent: '#ff5a3c', glow: '#d0ff60', wood: '#7a4a22', cloth: '#ff5a3c' },
    obstacles: ['vine', 'trampoline', 'log', 'river', 'boulder', 'pillar'],
    biomes: [
      { name: 'Jungle River', sky: ['#5ac0e0', '#a0e0e8', '#e8fff0'], sun: { type: 'sun', color: '#fffde0', y: 0.16 }, stars: 0,
        layers: [L('jungle', '#2a7a5a', 0.6, 0.3), L('sea', '#3ab0c0', 0.7, 0.05), L('jungle', '#1f6a3f', 0.76, 0.24)],
        ground: { type: 'grass', color: '#3a8a3a', top: '#2e7030' }, particles: { type: 'leaves', color: '#80e060' }, rays: { color: '#fffde0', a: 0.18 } },
      { name: 'Waterfall Cliffs', sky: ['#4ab0d8', '#90d8f0', '#e0fff8'], sun: { type: 'sun', color: '#ffffff', y: 0.2 }, stars: 0,
        layers: [L('mountains', '#3a7a6a', 0.56, 0.3, { waterfall: true }), L('jungle', '#2a6a4a', 0.72, 0.22)],
        ground: { type: 'stone', color: '#5a7a5a', top: '#486648' }, particles: { type: 'motes', color: '#e0fff8' } },
      { name: 'Canopy Bridges', sky: ['#7ad0a0', '#b0e8c0', '#f0fff0'], sun: { type: 'sun', color: '#ffffe0', y: 0.18 }, stars: 0,
        layers: [L('jungle', '#3a8a5a', 0.56, 0.38), L('jungle', '#2a6a3a', 0.72, 0.3)],
        ground: { type: 'wood', color: '#8a5a3a', top: '#6e462c' }, particles: { type: 'leaves', color: '#a0f070' }, rays: { color: '#ffffe0', a: 0.2 } },
      { name: 'Firefly Night', sky: ['#041a14', '#0a2a20', '#14402a'], sun: { type: 'moon', color: '#f0ffe8', y: 0.18 }, stars: 0.5,
        layers: [L('jungle', '#06201a', 0.6, 0.34), L('jungle', '#041812', 0.74, 0.24)],
        ground: { type: 'grass', color: '#0f2a1a', top: '#0a2014' }, particles: { type: 'fireflies', color: '#d0ff60' } },
    ],
  },
  tundra: {
    name: 'Ice & Aurora Tundra', emoji: '❄️', ui: { primary: '#3a9ad8', accent: '#5affc0', deep: '#0a1a2a' },
    hero: { wrap: '#e94f6a', tunic: '#3a6ad8', sash: '#5affc0', pants: '#f4fbff', boots: '#3a3a5a', prop: 'lantern' },
    companion: { type: 'bird', kind: 'snowyowl', name: 'Snowy Owl', color: '#f0f4f8', wing: '#b8c4d0' },
    obstacle: { stone: '#b8d0e8', dark: '#6a8aa8', accent: '#5affc0', glow: '#c0f4ff', wood: '#6a5a4a', cloth: '#e94f6a' },
    obstacles: ['ice', 'snowman', 'ramp', 'boulder', 'bridge', 'gap'],
    biomes: [
      { name: 'Snowfields', sky: ['#8ac8f0', '#c8e8f8', '#f4fbff'], sun: { type: 'sun', color: '#ffffff', y: 0.18 }, stars: 0,
        layers: [L('peaks', '#c8d8e8', 0.56, 0.3), L('pines', '#3a6a7a', 0.7, 0.22)],
        ground: { type: 'snow', color: '#f4f8ff', top: '#dde8f6' }, particles: { type: 'snow', color: '#ffffff' }, rays: { color: '#ffffff', a: 0.14 } },
      { name: 'Glacier Bay', sky: ['#5aa8e0', '#a0d0f0', '#e8f8ff'], sun: { type: 'sun', color: '#ffffff', y: 0.2 }, stars: 0,
        layers: [L('sea', '#3a8ac0', 0.64, 0.08), L('icebergs', '#d8f0ff', 0.66, 0.2)],
        ground: { type: 'snow', color: '#eef6ff', top: '#d4e4f4' }, particles: { type: 'snow', color: '#ffffff' } },
      { name: 'Aurora Night', sky: ['#020d1f', '#062a3a', '#0a4a4a'], sun: { type: 'none' }, stars: 1,
        layers: [L('aurora', '#5affc0', 0.28, 0.32), L('peaks', '#0a1a2a', 0.6, 0.26), L('pines', '#061420', 0.72, 0.22)],
        ground: { type: 'snow', color: '#2a4a5a', top: '#203e4c' }, particles: { type: 'snow', color: '#d8f4ff' } },
      { name: 'Ice Palace', sky: ['#3a5aa8', '#7a9ae0', '#d0e0ff'], sun: { type: 'sun', color: '#ffffff', y: 0.22 }, stars: 0.2,
        layers: [L('towers', '#bcd4ff', 0.6, 0.36), L('crystals', '#e0f0ff', 0.72, 0.16, { glow: true })],
        ground: { type: 'crystal', color: '#c0d8f8', top: '#a8c4ec' }, particles: { type: 'sparkles', color: '#ffffff' }, rays: { color: '#e0f0ff', a: 0.16 } },
    ],
  },
  courtyard: {
    name: 'Garden of Lanterns', emoji: '🕌', ui: { primary: '#c8963e', accent: '#2a8f7a', deep: '#1a1a3a' },
    hero: { wrap: '#2a8f7a', tunic: '#f4f1e8', sash: '#c8963e', pants: '#e8e2d0', boots: '#6a4a2a', prop: 'lantern' },
    companion: { type: 'bird', kind: 'dove', name: 'Peace Dove', color: '#f4f4ff', wing: '#c8c8dc' },
    obstacle: { stone: '#e0c090', dark: '#a8865a', accent: '#2a8f7a', glow: '#ffe8a0', wood: '#8a5a32', cloth: '#2a8f7a' },
    obstacles: ['fountain', 'bell', 'pillar', 'lotus', 'chest', 'tightrope'],
    biomes: [
      { name: 'Andalusian Courtyard', sky: ['#5ab0f0', '#a8d8ff', '#fff4e0'], sun: { type: 'sun', color: '#fffbe6', y: 0.18 }, stars: 0,
        layers: [L('arches', '#e8c8a0', 0.62, 0.28), L('columns', '#dcbc94', 0.7, 0.24), L('cypress', '#3a7a4a', 0.76, 0.28)],
        ground: { type: 'tiles', color: '#e0c090', top: '#c8a878' }, particles: { type: 'petals', color: '#ffffff' }, rays: { color: '#fffbe6', a: 0.16 } },
      { name: 'Orange Grove', sky: ['#70c0f8', '#b8e0ff', '#fffbe8'], sun: { type: 'sun', color: '#ffffff', y: 0.2 }, stars: 0,
        layers: [L('hills', '#9ad080', 0.62, 0.12), L('trees', '#3a8a3a', 0.72, 0.24, { fruit: '#ff9a2a' })],
        ground: { type: 'grass', color: '#6ab060', top: '#58984e' }, particles: { type: 'leaves', color: '#9ad070' } },
      { name: 'Golden Hour Minarets', sky: ['#5a3a7a', '#e08a6a', '#ffd08a'], sun: { type: 'sun', color: '#ffe0a0', y: 0.52 }, stars: 0.2,
        layers: [L('domes', '#7a4a5a', 0.6, 0.3), L('arches', '#a06a5a', 0.7, 0.2), L('cypress', '#4a2a3a', 0.76, 0.26)],
        ground: { type: 'tiles', color: '#c08a60', top: '#a8744e' }, particles: { type: 'dust', color: '#ffe0a0' }, rays: { color: '#ffd08a', a: 0.2 } },
      { name: 'Lantern Night', sky: ['#0a1030', '#1a2050', '#2a2a60'], sun: { type: 'moon', color: '#fff8dc', y: 0.18 }, stars: 1,
        layers: [L('domes', '#0f1438', 0.6, 0.3), L('arches', '#151a40', 0.7, 0.2), L('lanterns', '#ffd070', 0.3, 0.1)],
        ground: { type: 'tiles', color: '#2a2f60', top: '#22274f' }, particles: { type: 'fireflies', color: '#ffe8a0' } },
    ],
  },
  voyage: {
    name: 'Ocean of Stories', emoji: '⛵', ui: { primary: '#2a8ad0', accent: '#ffb347', deep: '#0a1a3a' },
    hero: { wrap: '#ffb347', tunic: '#2a5ad0', sash: '#e94f37', pants: '#f8f4ea', boots: '#5a3a1a', prop: 'compass' },
    companion: { type: 'bird', kind: 'gull', name: 'Sea Albatross', color: '#ffffff', wing: '#6a7a8a' },
    obstacle: { stone: '#a89070', dark: '#6a5a40', accent: '#ffb347', glow: '#a0e8ff', wood: '#8a5a2a', cloth: '#f4f1e8' },
    obstacles: ['cannon', 'zipline', 'tightrope', 'rope', 'river', 'chest'],
    biomes: [
      { name: 'Calm Morning Sea', sky: ['#5ab8f8', '#a8dcff', '#f0faff'], sun: { type: 'sun', color: '#fffbe6', y: 0.2 }, stars: 0,
        layers: [L('sea', '#2a8ad0', 0.6, 0.1), L('islands', '#6aa070', 0.6, 0.08, { sea: true }), L('boats', '#5a3a2a', 0.64, 0.16)],
        ground: { type: 'wood', color: '#9a6a3a', top: '#7e562e' }, particles: { type: 'motes', color: '#ffffff' }, rays: { color: '#ffffff', a: 0.15 } },
      { name: 'Rainbow after Rain', sky: ['#7aa8d0', '#b8d8f0', '#ffffff'], sun: { type: 'sun', color: '#ffffff', y: 0.18 }, stars: 0,
        layers: [L('rainbow', '#ffffff', 0.68, 0.48), L('mountains', '#7a9ab0', 0.58, 0.16), L('sea', '#3a8ac0', 0.64, 0.1)],
        ground: { type: 'wood', color: '#8a5a32', top: '#704828' }, particles: { type: 'sparkles', color: '#ffffff' } },
      { name: 'Island Harbor', sky: ['#4ab0f0', '#90d8ff', '#e8ffff'], sun: { type: 'sun', color: '#ffffff', y: 0.2 }, stars: 0,
        layers: [L('hills', '#5aa060', 0.62, 0.12), L('boats', '#6a4a2a', 0.66, 0.16), L('palms', '#2f7a42', 0.74, 0.26)],
        ground: { type: 'beach', color: '#f4dca8', top: '#e4c88c' }, particles: { type: 'leaves', color: '#8ad06a' } },
      { name: 'Night of Guiding Stars', sky: ['#050d2a', '#0d1d4a', '#1a2d6a'], sun: { type: 'moon', color: '#f8f8ff', y: 0.2 }, stars: 1,
        layers: [L('sea', '#0a1a40', 0.62, 0.1), L('boats', '#050a20', 0.64, 0.16)],
        ground: { type: 'wood', color: '#3a2a3a', top: '#2e2030' }, particles: { type: 'sparkles', color: '#fff8c0' } },
    ],
  },
  celestial: {
    name: 'Celestial Gardens', emoji: '✨', ui: { primary: '#c89a2a', accent: '#7a5aff', deep: '#15154a' },
    hero: { wrap: '#ffd23f', tunic: '#7a5aff', sash: '#2fd0a0', pants: '#fffaf0', boots: '#4a3a5a', prop: 'star' },
    companion: { type: 'bird', kind: 'phoenix', name: 'Golden Phoenix', color: '#ffc030', wing: '#ff7a2a' },
    obstacle: { stone: '#e8d8b0', dark: '#a89060', accent: '#7a5aff', glow: '#fff0a0', wood: '#8a6a3a', cloth: '#7a5aff' },
    obstacles: ['stars', 'cloudHop', 'portal', 'hoop', 'carpet', 'bridge'],
    biomes: [
      { name: 'Golden Garden', sky: ['#ffd07a', '#ffe8b0', '#fffbe8'], sun: { type: 'sun', color: '#ffffff', y: 0.24 }, stars: 0,
        layers: [L('hills', '#a8d880', 0.62, 0.14), L('cypress', '#4a9a5a', 0.7, 0.3), L('trees', '#5ab060', 0.76, 0.22)],
        ground: { type: 'grass', color: '#7ac86a', top: '#64b058' }, particles: { type: 'petals', color: '#ffd0e0' }, rays: { color: '#ffffff', a: 0.22 } },
      { name: 'Rivers of Light', sky: ['#7ab0ff', '#c0d8ff', '#ffffff'], sun: { type: 'sun', color: '#ffffff', y: 0.2 }, stars: 0,
        layers: [L('clouds', '#ffffff', 0.5, 0.2, { alpha: 0.7 }), L('islands', '#b0e0a0', 0.56, 0.16), L('sea', '#8ad0ff', 0.7, 0.05)],
        ground: { type: 'cloud', color: '#ffffff', top: '#e6eeff' }, particles: { type: 'sparkles', color: '#fff6c0' }, rays: { color: '#ffffff', a: 0.2 } },
      { name: 'Palace of Wisdom', sky: ['#4a3a8a', '#9a6ac0', '#ffc8a0'], sun: { type: 'sun', color: '#ffe0b0', y: 0.5 }, stars: 0.3,
        layers: [L('domes', '#5a3a7a', 0.6, 0.3), L('arches', '#7a4a8a', 0.7, 0.2), L('lanterns', '#ffe08a', 0.3, 0.1)],
        ground: { type: 'tiles', color: '#8a6aa0', top: '#74588a' }, particles: { type: 'motes', color: '#ffe8c0' }, rays: { color: '#ffd0a0', a: 0.16 } },
      { name: 'Starlit Finale', sky: ['#05051f', '#15154a', '#2a1a6a'], sun: { type: 'moon', color: '#fffbe8', y: 0.18 }, stars: 1,
        layers: [L('aurora', '#a07aff', 0.3, 0.3), L('islands', '#2a2a6a', 0.52, 0.14), L('towers', '#1a1a4a', 0.66, 0.3)],
        ground: { type: 'crystal', color: '#3a2a7a', top: '#2e2266' }, particles: { type: 'fireflies', color: '#fff0a0' } },
    ],
  },
};

// =============================================================================
//  CHARACTERS — a different explorer for every lesson (5 girls, 5 boys, 5 animals)
//  kind: boy | girl | animal.  look: appearance used in every image prompt.
//  headwear: what the head part must include.  hand/foot: limb-end wording.
//  tail: animals only — generated as a separate swaying part (tailW = drawn width).
// =============================================================================
const CHARACTERS = {
  oasis: { kind: 'boy', name: 'Yusuf', pronoun: 'he',
    look: 'a cheerful young explorer child (about 8 years old, warm light-brown skin, big friendly dark eyes, rosy cheeks)', headwear: 'head wrap tied at the back' },
  cloudLibrary: { kind: 'girl', name: 'Maryam', pronoun: 'she',
    look: 'a cheerful bright-eyed young girl (about 8 years old, medium brown skin, big friendly brown eyes, rosy cheeks, round glasses)', headwear: 'hijab' },
  garden: { kind: 'animal', name: 'Nura', pronoun: 'she', species: 'rabbit', tailW: 15,
    look: 'a cute anthropomorphic young rabbit girl (soft cream-and-white fur, long upright ears, pink nose, big friendly eyes) standing upright on two legs like a child', headwear: 'flower-patterned bandana tied around the neck', tail: 'a small round fluffy white cotton-ball rabbit tail' },
  sea: { kind: 'animal', name: 'Zaki', pronoun: 'he', species: 'sea otter',
    look: 'a cute anthropomorphic young sea otter boy (glossy brown fur, pale cream face, little whiskers, big friendly eyes) standing upright on two legs like a child', headwear: 'bandana tied around the head', tail: 'a thick tapered brown sea-otter tail' },
  space: { kind: 'girl', name: 'Aisha', pronoun: 'she',
    look: 'a curious smiling young girl (about 8 years old, light olive skin, big friendly hazel eyes, rosy cheeks)', headwear: 'hijab' },
  crystal: { kind: 'boy', name: 'Idris', pronoun: 'he',
    look: 'a brave grinning young boy (about 8 years old, deep brown skin, short curly black hair, big friendly dark eyes)', headwear: 'small rounded kufi cap' },
  bazaar: { kind: 'animal', name: 'Faris', pronoun: 'he', species: 'fennec fox',
    look: 'a cute anthropomorphic young fennec fox boy (sandy golden fur, very large pointed ears, white muzzle, big friendly eyes) standing upright on two legs like a child', headwear: 'short scarf wrapped around the neck', tail: 'a big bushy sandy fennec-fox tail with a darker tip' },
  islands: { kind: 'girl', name: 'Huda', pronoun: 'she',
    look: 'a joyful sunny young girl (about 8 years old, warm tan skin, big friendly dark eyes, freckles, rosy cheeks)', headwear: 'hijab' },
  phoenix: { kind: 'boy', name: 'Hamza', pronoun: 'he',
    look: 'an energetic smiling young boy (about 8 years old, fair skin with rosy cheeks, wavy auburn hair peeking out, big friendly green eyes)', headwear: 'turban with a small feather pin' },
  highlands: { kind: 'animal', name: 'Rumi', pronoun: 'he', species: 'red panda',
    look: 'a cute anthropomorphic young red panda (russet-red fur, white face markings, dark legs, round ears, big friendly eyes) standing upright on two legs like a child', headwear: 'knitted scarf around the neck', tail: 'a long fluffy ringed red-panda tail with cream and russet stripes' },
  jungle: { kind: 'girl', name: 'Safiya', pronoun: 'she',
    look: 'an adventurous smiling young girl (about 8 years old, rich dark-brown skin, big friendly dark eyes, rosy cheeks)', headwear: 'hijab' },
  tundra: { kind: 'animal', name: 'Barq', pronoun: 'he', species: 'polar bear cub',
    look: 'a cute anthropomorphic polar bear cub (fluffy white fur, small round ears, black button nose, big friendly eyes) standing upright on two legs like a child', headwear: 'warm knitted scarf around the neck', tail: null },
  courtyard: { kind: 'boy', name: 'Bilal', pronoun: 'he',
    look: 'a calm kind-faced young boy (about 8 years old, dark brown skin, big gentle dark eyes, warm smile)', headwear: 'white kufi cap' },
  voyage: { kind: 'girl', name: 'Zaynab', pronoun: 'she',
    look: 'a confident cheerful young girl (about 8 years old, light-brown skin, big friendly amber eyes, rosy cheeks)', headwear: 'hijab' },
  celestial: { kind: 'boy', name: 'Ilyas', pronoun: 'he',
    look: 'a dreamy smiling young boy (about 8 years old, medium-brown skin, big starry dark eyes, rosy cheeks)', headwear: 'turban' },
};
Object.entries(CHARACTERS).forEach(([k, c]) => { if (THEMES[k]) THEMES[k].hero.char = c; });

// =============================================================================
//  LESSONS
// =============================================================================
export const LESSONS = [
  // ---------------------------------------------------------------- 1
  {
    num: 1, slug: 'alphabet', theme: 'oasis', pages: '2',
    titleEn: 'The Arabic Alphabet', titleAr: 'اَلْحُرُوْفُ الْمُفْرَدَةُ',
    blurb: 'Meet all 29 letters by name, just as they stand on page 2.',
    rule: 'Read each letter by its NAME: Alif, Baa, Taa… Watch the dots — ب ت ث have the same shape and differ only by their dots.',
    mode: 'letters',
    sections: [{
      label: 'Page 2', rows: alphabetLines.map((line, i) => ({
        label: `Line ${i + 1}: ${line[0]} – ${line[line.length - 1]}`,
        items: line.map((l) => it(l, { key: l, say: LETTER_NAMES[l][1] })),
      })),
    }],
  },
  // ---------------------------------------------------------------- 2
  {
    num: 2, slug: 'fatha', theme: 'cloudLibrary', pages: '2–3',
    titleEn: 'Fatha — the “a” sound', titleAr: 'اَلْفَتْحَةُ',
    blurb: 'Every letter with a Fatha (Zabar): اَ بَ تَ …',
    rule: 'A small slanted stroke ABOVE the letter is a Fatha (Zabar). Open the mouth and read a short “a”: بَ = ba. One quick beat — do not stretch it.',
    sections: [{
      label: 'Pages 2–3', rows: fathaLines.map((line, i) => ({
        label: `Line ${i + 1}: ${withFatha(line[0])} – ${withFatha(line[line.length - 1])}`,
        items: line.map((l) => it(withFatha(l), { key: l })),
      })),
    }],
  },
  // ---------------------------------------------------------------- 3
  {
    num: 3, slug: 'three-harakat', theme: 'garden', pages: '3',
    titleEn: 'Fatha, Kasra & Damma', titleAr: 'اَلْحَرَكَاتُ الثَّلَاثُ',
    blurb: 'Each letter read three ways: بَ بِ بُ = ba · bi · bu.',
    rule: 'Fatha above = “a”, Kasra below = “i”, Damma (a tiny Waaw) above = “u”. Read each letter three ways, short and crisp: بَ بِ بُ = ba bi bu.',
    sections: [{ label: 'Page 3', rows: letterRows(harakatItems, 6) }],
  },
  // ---------------------------------------------------------------- 4
  {
    num: 4, slug: 'tanween', theme: 'sea', pages: '3–4',
    titleEn: 'Tanween — the hidden Noon', titleAr: 'اَلتَّنْوِيْنُ',
    blurb: 'Double vowels: بً بٍ بٌ = ban · bin · bun.',
    rule: 'Two Fathas = “an”, two Kasras = “in”, two Dammas = “un”. Tanween adds a soft hidden Noon: بً بٍ بٌ = ban bin bun.',
    sections: [
      { label: 'Page 3', rows: letterRows(tanweenItems.slice(0, 6), 6) },
      { label: 'Page 4', rows: letterRows(tanweenItems.slice(6), 6) },
    ],
  },
  // ---------------------------------------------------------------- 5
  {
    num: 5, slug: 'shaddah-laa', theme: 'space', pages: '4',
    titleEn: 'Shaddah with Laa', titleAr: 'اَلتَّشْدِيْدُ مَعَ لَا',
    blurb: 'The Shaddah doubles the Laam: بَلَّا = bal-laa.',
    rule: 'Shaddah ( ّ ) means the letter is read TWICE: first with a stop, then with its vowel. بَلَّا = bal-lā. The Alif after Laam stretches “lā” for 2 counts.',
    sections: [{ label: 'Page 4', rows: letterRows(shaddahLaa, 6) }],
  },
  // ---------------------------------------------------------------- 6
  {
    num: 6, slug: 'shaddah-noon', theme: 'crystal', pages: '4–5',
    titleEn: 'Shaddah on Noon — Ghunnah', titleAr: 'اَلنُّوْنُ الْمُشَدَّدَةُ',
    blurb: 'Hum the doubled Noon through the nose: بِنِّيْ = bin-nee.',
    rule: 'A Noon with Shaddah always has GHUNNAH: hum through the nose for 2 counts. بِنِّيْ = bin-nī. The Yaa after Kasra stretches “ī” for 2 counts.',
    sections: [{ label: 'Pages 4–5', rows: letterRows(shaddahNoon, 6) }],
  },
  // ---------------------------------------------------------------- 7
  {
    num: 7, slug: 'madd-leen-noon', theme: 'bazaar', pages: '5–7',
    titleEn: 'Madd & Leen with Noon', titleAr: 'اَلْمَدُّ وَاللِّيْنُ',
    blurb: 'Six patterns for every letter: آنَ اَوْنَ اُوْنَ اَيْنَ اِيْنَ آنُ.',
    rule: 'Six patterns per letter: āna · awna · ūna · ayna · īna · ānu. MADD letters (ا after Fatha, و after Damma, ي after Kasra) stretch 2 counts. LEEN (وْ or يْ after Fatha) is soft and short: “aw”, “ay”.',
    sections: [
      { label: 'Page 5 · ا – خ', rows: perLetterRows(['ا','ب','ت','ث','ج','ح','خ'], maddNoonSet) },
      { label: 'Page 6 · د – ف', rows: perLetterRows(['د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف'], maddNoonSet) },
      { label: 'Page 7 · ق – ي', rows: [
        ...perLetterRows(['ق','ك','ل','م','ن','و','ه'], maddNoonSet),
        { label: 'لا ء · ي', items: [LAA_HAMZA(), ...maddNoonSet('ي').map((ar) => it(ar, { key: 'ي' }))] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 8
  {
    num: 8, slug: 'long-vowels', theme: 'islands', pages: '7–8',
    titleEn: 'Long Vowels & Leen Sounds', titleAr: 'حُرُوْفُ الْمَدِّ وَاللِّيْنِ',
    blurb: 'One stretch per letter: آ بُوْ تَوْ ثِيْ جَيْ …',
    rule: 'Five sounds rotate through the letters: ā (Alif) · ū (Waaw after Damma) · aw (Leen) · ī (Yaa after Kasra) · ay (Leen). Madd = stretch 2 counts; Leen = smooth and short.',
    sections: [
      { label: 'Pages 7–8', rows: [
        { label: 'Line 1: آ – ذِيْ', items: shortMadd.slice(0, 9).map((ar) => it(ar)) },
        { label: 'Line 2: رَيْ – ظُوْ', items: shortMadd.slice(9, 17).map((ar) => it(ar)) },
        { label: 'Line 3: عَوْ – وَا', items: shortMadd.slice(17, 26).map((ar) => it(ar)) },
        { label: 'Page 8: هُوْ – يِيْ', items: shortMadd.slice(26).map((ar) => it(ar)) },
      ] },
      { label: 'Qurʾān practice', rows: [
        { label: 'مَلِكِ النَّاسِ', items: [
          it('مَلِكِ النَّاسِ', { meaning: 'The King of mankind (Sūrat an-Nās 114:2)' }),
          it('اِلٰهِ النَّاسِ', { meaning: 'The God of mankind (Sūrat an-Nās 114:3)' }),
        ] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 9
  {
    num: 9, slug: 'kum-words', theme: 'phoenix', pages: '8–10',
    titleEn: 'Reading Words with ‑kum', titleAr: 'كَلِمَاتٌ بِـ كُمْ',
    blurb: 'Five patterns per letter: آنَكُمْ اَيْنَكُمْ اِيْنَكُمْ اَوْنَكُمْ اُوْنَكُمْ.',
    rule: 'Each word ends in ‑kum (كُمْ): the Meem has Sukoon, so close the lips firmly. Read the long vowel first, then glide into “‑na‑kum”: بَانَكُمْ = bā-na-kum.',
    sections: [
      { label: 'Page 8 · ا – ذ', rows: perLetterRows(['ا','ب','ت','ث','ج','ح','خ','د','ذ'], kumSet) },
      { label: 'Page 9 · ر – ف', rows: perLetterRows(['ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف'], kumSet) },
      { label: 'Page 10 · ق – ي', rows: [
        ...perLetterRows(['ق','ك','ل','م','ن','و','ه'], kumSet),
        { label: 'لا ء · ي', items: [LAA_HAMZA(), ...kumSet('ي').map((ar) => it(ar, { key: 'ي' }))] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 10
  {
    num: 10, slug: 'ghunnah-after-madd', theme: 'highlands', pages: '10',
    titleEn: 'Madd then Ghunnah', titleAr: 'اَلْمَدُّ مَعَ النُّوْنِ الْمُشَدَّدَةِ',
    blurb: 'Stretch, then hum: بِيْنَّ تُوْنَّ ثَانَّ …',
    rule: 'Stretch the long vowel, then land on the Noon with Shaddah and hum it through the nose (Ghunnah, 2 counts): ثَانَّ = thā-nn(a).',
    sections: [
      { label: 'Page 10', rows: [
        { label: 'Line 1: اَانَّ – خَانَّ', items: maddShaddah.slice(0, 7).map((ar) => it(ar)) },
        { label: 'Line 2: دِيْنَّ – صِيْنَّ', items: maddShaddah.slice(7, 14).map((ar) => it(ar)) },
        { label: 'Line 3: ضُوْنَّ – قُوْنَّ', items: maddShaddah.slice(14, 21).map((ar) => it(ar)) },
        { label: 'Line 4: كَانَّ – يُوْنَّ', items: maddShaddah.slice(21).map((ar) => it(ar, ar === 'لَاءَ' ? { say: 'لَام أَلِف، هَمْزَة', note: 'Name the letters: Laam-Alif, Hamzah.' } : {})) },
        { label: 'مِنْ شَرِّ الْوَسْوَاسِ', items: [it('مِنْ شَرِّ الْوَسْوَاسِ', { meaning: 'From the evil of the whisperer (Sūrat an-Nās 114:4)' })] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 11
  {
    num: 11, slug: 'lesson-6-madd', theme: 'jungle', pages: '11',
    titleEn: 'Lesson 6 — Madd with Alif, Waaw & Yaa', titleAr: 'اَلدَّرْسُ السَّادِسُ: اَلْمَدُّ بِالْأَلِفِ وَالْوَاوِ وَالْيَاءِ',
    blurb: 'Spell it, then join it: بَ ا عَ → جَاعَ …',
    rule: 'Spelled rows: say each piece, then blend. Alif after Fatha, Waaw after Damma and Yaa after Kasra are MADD letters — stretch them 2 counts: قَامَ = qā-ma, يَقُوْمُ = ya-qū-mu, قِيْلَ = qī-la.',
    sections: [
      { label: 'Madd with Alif', rows: [
        { label: 'Spelled', items: [
          it('بَ ا عَ', { join: 'بَاعَ', meaning: 'he sold' }), it('صَ ا مَ', { join: 'صَامَ', meaning: 'he fasted' }),
          it('عَ ا دَ', { join: 'عَادَ', meaning: 'he returned' }), it('سَ ا رَ', { join: 'سَارَ', meaning: 'he travelled' }),
        ] },
        { label: 'Joined', items: [
          it('جَاعَ', { meaning: 'he became hungry' }), it('فَازَ', { meaning: 'he succeeded' }),
          it('قَامَ', { meaning: 'he stood up' }), it('سَادَ', { meaning: 'he led' }),
        ] },
      ] },
      { label: 'Madd with Waaw', rows: [
        { label: 'Spelled', items: [
          it('يَ صُ و نُ', { join: 'يَصُوْنُ', meaning: 'he protects' }), it('يَ قُ و مُ', { join: 'يَقُوْمُ', meaning: 'he stands' }),
          it('يَ ثُ و بُ', { join: 'يَثُوْبُ', meaning: 'he returns' }), it('يَ عُ و لُ', { join: 'يَعُوْلُ', meaning: 'he provides for' }),
        ] },
        { label: 'Joined', items: [
          it('يَدُوْمُ', { meaning: 'it lasts' }), it('يَعُوْدُ', { meaning: 'he comes back' }),
          it('يَجُوْزُ', { meaning: 'it is allowed' }), it('يَلُوْمُ', { meaning: 'he blames' }), it('يَفُوْزُ', { meaning: 'he wins' }),
        ] },
      ] },
      { label: 'Madd with Yaa', rows: [
        { label: 'Spelled', items: [
          it('قِ ي لَ', { join: 'قِيْلَ', meaning: 'it was said' }), it('بِ ي عَ', { join: 'بِيْعَ', meaning: 'it was sold' }),
          it('سِ ي قَ', { join: 'سِيْقَ', meaning: 'he was led' }), it('زِ ي دَ', { join: 'زِيْدَ', meaning: 'it was increased' }),
        ] },
        { label: 'Joined', items: [
          it('عِيْلَ'), it('زِيْغَ', { meaning: 'it swerved' }), it('شِيْدَ', { meaning: 'it was built high' }), it('نِيْطَ', { meaning: 'it was hung / entrusted' }),
        ] },
      ] },
      { label: 'Joining letters · وَصْلُ الْحُرُوْفِ', rows: [
        { label: 'Sayings', items: [
          it('مَا نَقَصَ مَالٌ مِّنْ صَدَقَةٍ', { meaning: 'Wealth never decreases because of charity.' }),
          it('اَلصَّبْرُ مِفْتَاحُ الْفَرَجِ', { meaning: 'Patience is the key to relief.' }),
          it('وَقِيْلَ ادْخُلُوا الْجَنَّةَ', { meaning: 'And it was said: “Enter Paradise.”' }),
        ] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 12
  {
    num: 12, slug: 'lesson-7-shaddah', theme: 'tundra', pages: '12',
    titleEn: 'Lesson 7 — Shaddah with Fatha, Damma & Kasra', titleAr: 'اَلدَّرْسُ السَّابِعُ: اَلشَّدَّةُ',
    blurb: 'Doubled letters inside real words: كَلَّمَ يَرُشُّ عَبِّرْ …',
    rule: 'Shaddah = say the letter twice: once stopped (with Sukoon), once with its vowel. كَلَّمَ = kal-la-ma. A final Sukoon ( ْ ) means stop the letter cleanly: نَظِّفْ = naẓ-ẓif.',
    sections: [
      { label: 'Shaddah with Fatha', rows: [
        { label: 'Spelled', items: [
          it('كَ لَّ مَ', { join: 'كَلَّمَ', meaning: 'he spoke to' }), it('صَ فَّ قَ', { join: 'صَفَّقَ', meaning: 'he clapped' }),
          it('لَ طَّ فَ', { join: 'لَطَّفَ', meaning: 'he made gentle' }), it('عَ رَّ بَ', { join: 'عَرَّبَ', meaning: 'he put into Arabic' }),
        ] },
        { label: 'Joined', items: [
          it('هَدَّمَ', { meaning: 'he demolished' }), it('رَتَّبَ', { meaning: 'he arranged' }),
          it('نَظَّفَ', { meaning: 'he cleaned' }), it('مَهَّدَ', { meaning: 'he prepared' }),
        ] },
      ] },
      { label: 'Shaddah with Damma', rows: [
        { label: 'Spelled', items: [
          it('يَ رُ شُّ', { join: 'يَرُشُّ', meaning: 'he sprinkles' }), it('يَ عُ دُّ', { join: 'يَعُدُّ', meaning: 'he counts' }),
          it('يَ لِ بُّ', { join: 'يَلِبُّ' }), it('يَ حِ لُّ', { join: 'يَحِلُّ', meaning: 'it becomes allowed' }),
        ] },
        { label: 'Joined', items: [
          it('يَحِجُّ'), it('يَكِنُّ', { meaning: 'he shelters' }),
          it('يَ وَ دُّ', { join: 'يَوَدُّ', meaning: 'he wishes' }), it('يَلُفُّ', { meaning: 'he wraps' }),
        ] },
      ] },
      { label: 'Shaddah with Kasra + Sukoon', rows: [
        { label: 'Spelled', items: [
          it('عَ بِّ رْ', { join: 'عَبِّرْ', meaning: 'express!' }), it('نَ ظِّ فْ', { join: 'نَظِّفْ', meaning: 'clean!' }),
          it('رَ تِّ بْ', { join: 'رَتِّبْ', meaning: 'arrange!' }), it('قَ دِّ مْ', { join: 'قَدِّمْ', meaning: 'put forward!' }),
        ] },
        { label: 'Joined', items: [
          it('طَهِّرْ', { meaning: 'purify!' }), it('سَهِّلْ', { meaning: 'make easy!' }),
          it('عَظِّمْ', { meaning: 'honour!' }), it('رَكِّبْ', { meaning: 'assemble!' }),
        ] },
      ] },
      { label: 'Joining letters · وَصْلُ الْحُرُوْفِ', rows: [
        { label: 'The polite student', items: [
          it('اَلتِّلْمِيْذُ الْمُهَذَّبُ', { meaning: 'The well-mannered student' }),
          it('يُنَظِّفُ وَجْهَهٗ', { meaning: 'cleans his face' }),
          it('وَيُقَلِّمُ اَظَافِرَهٗ', { meaning: 'and trims his nails' }),
          it('وَيُرَتِّبُ كُتُبَهٗ', { meaning: 'and arranges his books' }),
          it('وَيُصَلِّيْ فَرْضَهٗ', { meaning: 'and prays his obligatory prayer' }),
          it('وَيُطِيْعُ وَالِدَيْهِ', { meaning: 'and obeys his parents' }),
          it('وَيَعْبُدُ رَبَّهٗ', { meaning: 'and worships his Lord' }),
          it('وَيَحْمَدُ خَالِقَهٗ', { meaning: 'and praises his Creator' }),
        ] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 13
  {
    num: 13, slug: 'iman', theme: 'courtyard', pages: '13',
    titleEn: 'Joined Words & the Declarations of Faith', titleAr: 'صِفَاتُ الْإِيْمَانِ',
    blurb: 'Real phrases plus Īmān Mujmal, Īmān Mufaṣṣal and the Kalimah.',
    rule: 'Read phrase by phrase, joining the words smoothly. Watch for Allah’s name: after Fatha or Damma the Laam is heavy (Allāh), after Kasra it is light (billāhi).',
    sections: [
      { label: 'Joined words', rows: [
        { label: 'Line 1–2', items: [
          it('ذَاكُنَّ'), it('فَذٰلِكُنَّ', { meaning: 'so that is (the one)…' }),
          it('مَنْ ذَا الَّذِيْ', { meaning: 'who is it that…' }), it('يَشْفَعُ عِنْدَهٗٓ', { meaning: 'intercedes with Him' }),
          it('اِلَّا بِاِذْنِهٖ', { meaning: 'except by His permission' }),
        ] },
        { label: 'Line 2–4', items: [
          it('وَالّٰٓئِيْ', { meaning: 'and those (women) who' }), it('قَالَ', { meaning: 'he said' }), it('قَالُوْا', { meaning: 'they said' }),
          it('قَالَتْ', { meaning: 'she said' }), it('لَسْتَ عَلَيْهِمْ', { meaning: 'you are not over them' }),
        ] },
      ] },
      { label: 'Īmān Mujmal · اِجْمَالًا', rows: [
        { label: 'صِفَاتُ الْاِيْمَانِ اِجْمَالًا', items: [
          it('اٰمَنْتُ بِاللّٰهِ', { meaning: 'I believe in Allah' }),
          it('كَمَا هُوَ بِاَسْمَآئِهٖ وَصِفَاتِهٖ', { meaning: 'as He is, with His Names and Attributes,' }),
          it('وَقَبِلْتُ جَمِيْعَ اَحْكَامِهٖ وَاَرْكَانِهٖ', { meaning: 'and I accept all His commands and pillars.' }),
        ] },
      ] },
      { label: 'Īmān Mufaṣṣal · تَفْصِيْلًا', rows: [
        { label: 'صِفَاتُ الْاِيْمَانِ تَفْصِيْلًا', items: [
          it('اٰمَنْتُ بِاللّٰهِ', { meaning: 'I believe in Allah,' }),
          it('وَمَلٰٓئِكَتِهٖ وَكُتُبِهٖ وَرُسُلِهٖ', { meaning: 'His angels, His books and His messengers,' }),
          it('وَالْيَوْمِ الْاٰخِرِ', { meaning: 'and the Last Day,' }),
          it('وَالْقَدْرِ خَيْرِهٖ وَشَرِّهٖ مِنَ اللّٰهِ تَعَالٰى', { meaning: 'and that destiny, its good and bad, is from Allah the Exalted,' }),
          it('وَالْبَعْثِ بَعْدَ الْمَوْتِ حَقٌّ', { meaning: 'and resurrection after death is true.' }),
        ] },
        { label: 'Kalimah', items: [
          it('لَآ اِلٰهَ اِلَّا اللّٰهُ', { meaning: 'There is no god but Allah,' }),
          it('مُحَمَّدٌ رَّسُوْلُ اللّٰهِ', { meaning: 'Muhammad is the Messenger of Allah.' }),
        ] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 14
  {
    num: 14, slug: 'quran-prophets', theme: 'voyage', pages: '14–15',
    titleEn: 'Qurʾānic Reading — The Prophets', titleAr: 'اِنَّآ اَوْحَيْنَآ اِلَيْكَ',
    blurb: 'Sūrat an-Nisāʾ 4:163–164, then Inna-words and command verbs.',
    rule: 'Read slowly with Tajweed: stretch the Madd, hum every Noon/Meem with Shaddah, and notice small signs like the little Meem (ۢ) of Iqlāb. Hamzat al-Waṣl (ا without a mark) is skipped when joining.',
    sections: [
      { label: 'An-Nisāʾ 4:163–164', rows: [
        { label: 'Lines 1–3', items: [
          it('اِنَّآ اَوْحَيْنَآ اِلَيْكَ', { meaning: 'Indeed, We have revealed to you' }),
          it('كَمَآ اَوْحَيْنَآ اِلٰى نُوْحٍ', { meaning: 'as We revealed to Nūḥ' }),
          it('وَّالنَّبِيّٖنَ مِنْۢ بَعْدِهٖ', { meaning: 'and the prophets after him.' }),
          it('وَاَوْحَيْنَآ اِلٰٓى اِبْرٰهِيْمَ', { meaning: 'And We revealed to Ibrāhīm,' }),
        ] },
        { label: 'Lines 3–6', items: [
          it('وَاِسْمٰعِيْلَ وَاِسْحٰقَ', { meaning: 'Ismāʿīl and Isḥāq,' }),
          it('وَيَعْقُوْبَ وَالْاَسْبَاطِ', { meaning: 'Yaʿqūb and the Descendants,' }),
          it('وَعِيْسٰى وَاَيُّوْبَ', { meaning: 'ʿĪsā and Ayyūb,' }),
          it('وَيُوْنُسَ وَهٰرُوْنَ وَسُلَيْمٰنَ', { meaning: 'Yūnus, Hārūn and Sulaymān,' }),
          it('وَاٰتَيْنَا دَاوٗدَ زَبُوْرًا', { meaning: 'and to Dāwūd We gave the Zabūr.' }),
          it('وَرُسُلًا قَدْ قَصَصْنٰهُمْ عَلَيْكَ', { meaning: 'And messengers whom We have told you about.' }),
        ] },
      ] },
      { label: 'Inna & pronouns', rows: [
        { label: 'اِنَّ + pronoun', items: [
          it('اِنَّهٗ', { meaning: 'indeed he' }), it('اِنَّهُمَا', { meaning: 'indeed they two' }), it('اِنَّهُمْ', { meaning: 'indeed they' }),
          it('اِنَّهَا', { meaning: 'indeed she' }), it('اِنَّهُنَّ', { meaning: 'indeed they (f.)' }), it('اِنَّكَ', { meaning: 'indeed you' }),
          it('اِنَّكُمَا', { meaning: 'indeed you two' }),
        ] },
        { label: 'More pronouns', items: [
          it('اِنَّكُمْ', { meaning: 'indeed you all' }), it('اِنَّكِ', { meaning: 'indeed you (f.)' }), it('اِنَّكُمَا', { meaning: 'indeed you two' }),
          it('اِنَّكُنَّ', { meaning: 'indeed you all (f.)' }), it('اِنِّيْ', { meaning: 'indeed I' }), it('اَنَا', { meaning: 'I' }),
          it('اُولٰٓئِكَ', { meaning: 'those' }), it('اُولٰٓئِكُمَا', { meaning: 'those (to you two)' }), it('اُولٰٓئِكُمْ', { meaning: 'those (to you all)' }),
          it('جَعَلْنَا', { meaning: 'We made' }),
        ] },
      ] },
      { label: 'Command verbs', rows: [
        { label: 'Hamzat al-Waṣl', items: [
          it('اِفْعَلُوْا', { meaning: 'do!' }), it('اِحْفَظُوْا', { meaning: 'guard / memorise!' }), it('وَاَطِيْعُوْا', { meaning: 'and obey!' }),
          it('اُقْتُلُوْا', { note: 'Command verb starting with Hamzat al-Waṣl read with Damma.' }), it('اُنْصُرُوْا', { meaning: 'help!' }),
          it('اَنْصِتُوْا', { meaning: 'listen quietly!' }), it('وَاسْمَعُوْا', { meaning: 'and listen!' }),
        ] },
        { label: 'Phrases', items: [
          it('وَاتْرُكُوا الْمُشْرِكِيْنَ', { meaning: 'and leave the idolaters' }), it('فِيْ نَارِ جَهَنَّمَ', { meaning: 'in the fire of Hell' }),
          it('خَالِدُوْنَ', { meaning: 'abiding forever' }), it('وَخَالِدِيْنَ', { meaning: 'and abiding forever' }),
        ] },
      ] },
    ],
  },
  // ---------------------------------------------------------------- 15
  {
    num: 15, slug: 'wisdom-and-completion', theme: 'celestial', pages: '15–16',
    titleEn: 'Words of Wisdom & Completing the Qāʿidah', titleAr: 'وَتَمَّتْ كَلِمَتُ رَبِّكَ',
    blurb: 'Istafʿala verbs, wise sayings, closing āyāt and the Abjad.',
    rule: 'Long words: break them into syllables, then join: اِسْتَغْفِرُوْا = is-tagh-fi-rū. Remember Qalqalah: ق ط ب ج د with Sukoon get a small bounce.',
    sections: [
      { label: 'Page 15 words', rows: [
        { label: 'Hope', items: [
          it('لَا تَقْنَطُوْا', { meaning: 'do not despair' }), it('مِنْ رَّحْمَةِ اللّٰهِ', { meaning: 'of the mercy of Allah' }),
          it('مِنَ الْعَابِدِيْنَ', { meaning: 'among the worshippers' }),
        ] },
        { label: 'اِسْتَفْعَلَ words', items: [
          it('اِسْتَحْفِظُوْا', { meaning: 'they were entrusted to guard' }), it('اَدْيَانَكُمْ', { meaning: 'your religions' }),
          it('يَسْتَبْشِرُوْنَ', { meaning: 'they rejoice' }), it('اِنَّ رَبَّكُمْ', { meaning: 'indeed your Lord' }),
          it('اِسْتَغْفِرُوْا', { meaning: 'seek forgiveness!' }), it('قَبْلَكُمْ', { meaning: 'before you' }),
          it('اِسْتَنْصِرُوْا', { meaning: 'ask for help!' }), it('اِسْتَطْعِمُوْا', { meaning: 'ask for food!' }),
          it('سَتُغْلَبُوْنَ', { meaning: 'you will be overcome' }), it('اِنْ كُنْتُمْ', { meaning: 'if you are' }),
          it('ظَاهِرِيْنَ', { meaning: 'prevailing' }),
        ] },
      ] },
      { label: 'Wise sayings', rows: [
        { label: 'Wisdom', items: [
          it('اَلتَّوَاضُعُ مَعَ الْمُتَوَاضِعِيْنَ', { meaning: 'Humility with the humble,' }),
          it('وَالتَّكَبُّرُ مَعَ الْمُتَكَبِّرِيْنَ', { meaning: 'and firmness with the arrogant.' }),
          it('اَلْعِلْمُ حَسَنٌ', { meaning: 'Knowledge is beautiful,' }), it('وَالْجَهْلُ قُبْحٌ', { meaning: 'and ignorance is ugly.' }),
          it('اَلذِّكْرُ نُوْرٌ', { meaning: 'Remembrance of Allah is light,' }), it('وَالْغَفْلَةُ ظُلُمَاتٌ', { meaning: 'and heedlessness is darkness.' }),
          it('وَاللّٰهُ اَعْلَمُ بِالصَّوَابِ', { meaning: 'And Allah knows best what is right.' }),
        ] },
      ] },
      { label: 'Closing āyāt', rows: [
        { label: 'Al-Anʿām 6:115', items: [
          it('وَتَمَّتْ كَلِمَتُ رَبِّكَ صِدْقًا', { meaning: 'The word of your Lord has been fulfilled in truth' }),
          it('وَّعَدْلًا لَّا مُبَدِّلَ لِكَلِمٰتِهٖ', { meaning: 'and justice. None can change His words,' }),
          it('وَهُوَ السَّمِيْعُ الْعَلِيْمُ', { meaning: 'and He is the All-Hearing, the All-Knowing.' }),
        ] },
        { label: 'Aṣ-Ṣāffāt 37:180–182', items: [
          it('سُبْحٰنَ رَبِّكَ رَبِّ الْعِزَّةِ', { meaning: 'Glory be to your Lord, the Lord of Honour,' }),
          it('عَمَّا يَصِفُوْنَ', { meaning: 'above what they describe.' }),
          it('وَسَلٰمٌ عَلَى الْمُرْسَلِيْنَ', { meaning: 'And peace be upon the messengers,' }),
          it('وَالْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِيْنَ', { meaning: 'and all praise is for Allah, Lord of the worlds.' }),
          it('تَمَّتْ', { meaning: 'Completed!' }),
        ] },
      ] },
      { label: 'Abjad', rows: [
        { label: 'اَبْجَدْ', items: [
          it('اَبْجَدْ'), it('هَوَّزْ'), it('حُطِّيْ'), it('كَلِمَنْ'),
          it('سَعْفَصْ'), it('قَرَشَتْ'), it('ثَخَّذْ'), it('ضَظَّغْ'),
          it('تَمَّتِ الْقَاعِدَةُ الْبَغْدَادِيَّةُ', { meaning: 'The Baghdādī Qāʿidah is complete!' }),
        ] },
      ] },
    ],
  },
];

/** Resolve a lesson into flat items with stable ids, plus section/row indexes. */
export function resolveLesson(lesson) {
  const id = 'L' + String(lesson.num).padStart(2, '0');
  let n = 0;
  const items = [];
  const sections = lesson.sections.map((sec, si) => ({
    label: sec.label,
    rows: sec.rows.map((row, ri) => {
      const ids = row.items.map((item) => {
        n += 1;
        const iid = `${id}-${String(n).padStart(3, '0')}`;
        items.push({ id: iid, s: si, r: ri, ...item });
        return iid;
      });
      return { label: row.label, ids };
    }),
  }));
  return {
    id, num: lesson.num, slug: lesson.slug, file: `lesson-${String(lesson.num).padStart(2, '0')}-${lesson.slug}.html`,
    titleEn: lesson.titleEn, titleAr: lesson.titleAr, blurb: lesson.blurb, rule: lesson.rule, pages: lesson.pages,
    mode: lesson.mode || 'reading', themeKey: lesson.theme, sections, items,
  };
}
