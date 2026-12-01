export const CFG = {
  boil: true,       // line jitter, redrawn ~8x a second
  recoil: 20,       // how far a cut stem snaps back
  density: 1,       // 0.5 sparse … 1.6 lush
  flyEvery: 9000,   // average ms between butterflies arriving on their own (0.6x to 1.4x)
  lineHeight: 1.4,  // space between lines, in type sizes
  showHint: true,
};

export const FONT = '"Fraunces", Georgia, serif';

export const FONT_OPTIONS = [
  {
    id: 'fraunces',
    label: 'Fraunces',
    family: '"Fraunces", Georgia, serif',
    category: 'Organic Botanical',
    sub: 'Soft & Curvaceous',
    googleFont: 'Fraunces:opsz,wght@9..144,600;9..144,700',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    family: '"Playfair Display", Georgia, serif',
    category: 'Refined Editorial',
    sub: 'Elegant Classic',
    googleFont: 'Playfair+Display:wght@600;700',
  },
  {
    id: 'cormorant',
    label: 'Cormorant Garamond',
    family: '"Cormorant Garamond", Garamond, serif',
    category: 'Delicate Manuscript',
    sub: 'Graceful & Literary',
    googleFont: 'Cormorant+Garamond:wght@600;700',
  },
  {
    id: 'lora',
    label: 'Lora',
    family: '"Lora", Georgia, serif',
    category: 'Calligraphic Serif',
    sub: 'Flowing & Natural',
    googleFont: 'Lora:wght@600;700',
  },
  {
    id: 'jakarta',
    label: 'Jakarta Sans',
    family: '"Plus Jakarta Sans", system-ui, sans-serif',
    category: 'Modern Geometric',
    sub: 'Crisp & Minimal',
    googleFont: 'Plus+Jakarta+Sans:wght@600;700',
  },
];

export const DEFAULT_FONT_ID = 'fraunces';

export function getFontFamilyString(fontId) {
  const opt = FONT_OPTIONS.find((f) => f.id === fontId);
  return opt ? opt.family : FONT_OPTIONS[0].family;
}

export const WEATHER_MODES = [
  { id: 'petals', label: 'Petal Drift', sub: 'Falling blossoms' },
  { id: 'fireflies', label: 'Fireflies', sub: 'Glowing light orbs' },
  { id: 'off', label: 'Off', sub: 'Calm air' },
];

export const GARDEN_TOOLS = [
  { id: 'type', label: 'Type', tip: 'Type to grow vines' },
  { id: 'water', label: 'Water', tip: 'Shower water drops' },
  { id: 'sun', label: 'Sunbeam', tip: 'Attract stems to light' },
  { id: 'prune', label: 'Prune', tip: 'Snip individual flowers' },
];

export const PRESETS = [
  { id: 'breathe', label: 'Breathe', sub: 'Slow sway · 3s', T: 3000 },
  { id: 'grow', label: 'Grow & wither', sub: 'Bloom, then back · 6s', T: 6000 },
  { id: 'typed', label: 'Typed', sub: 'Type, cut, repeat · 5s', T: 5000 },
  { id: 'wind', label: 'Gust', sub: 'Wind sweeps through · 4s', T: 4000 },
  { id: 'reach', label: 'Reach', sub: 'Stems follow a light · 6s', T: 6000 },
  { id: 'scatter', label: 'Scatter', sub: 'Random bloom, fade · 6s', T: 6000 },
  { id: 'visit', label: 'Visitor', sub: 'Butterfly drops by · 7s', T: 7000 },
];

// name, background, flower, stem & leaf, flower line, type
export const PAL = [
  ['Rose noir', '#000000', '#FF1400', '#3257FF', '#FFB4A8', '#FFFFFF'],
  ['Paper', '#F3EEE4', '#FF3B1F', '#1C2B8F', '#FFD2C4', '#111111'],
  ['Midnight', '#0D1B4C', '#FF5A4E', '#9FB4FF', '#FFD6CF', '#FFFFFF'],
  ['Citrus', '#0E1A12', '#FF8A00', '#1FA463', '#FFE2B8', '#FFF6E8'],
  ['Orchid', '#140A1F', '#E63CFF', '#2FB8A6', '#F9D1FF', '#FFFFFF'],
  ['Moss', '#133A2A', '#FFB7C5', '#7FD18B', '#FFFFFF', '#F6F1E7'],
  ['Tomato', '#FF1400', '#FFF1E0', '#0B0B0B', '#FF1400', '#000000'],
  ['Butter', '#FFE9A8', '#E4002B', '#0F5132', '#FFC2C2', '#1A1A1A'],
  ['Blush', '#FAD4D8', '#C8102E', '#274690', '#FFE3E6', '#1A1A1A'],
  ['Mono', '#000000', '#F2F2F2', '#6E6E6E', '#000000', '#FFFFFF'],
  ['Lavender', '#E6DFF5', '#6B3FD4', '#1F7A5C', '#D8C8FF', '#1B1235'],
  ['Sunset', '#1A0B2E', '#FF6B35', '#FFD166', '#FFD9B8', '#FFF4E6'],
  ['Ocean', '#04202C', '#FF8FA3', '#2EC4B6', '#FFD6DD', '#E8F7F5'],
  ['Mint', '#DDF3E4', '#E63B6F', '#0B6E4F', '#FFD3E0', '#0F2A1D'],
  ['Candy', '#FFD6E8', '#EE1C84', '#6C2BD9', '#FFF0F7', '#2B0A3D'],
  ['Ink & gold', '#0B1020', '#F2C14E', '#5C7CFA', '#FFF1C9', '#F6F1E1'],
  ['Peach', '#FFDCC2', '#E8452C', '#2B4C7E', '#FFE9D9', '#2A1208'],
  ['Sepia', '#2B1D14', '#E9B872', '#8FB996', '#FBE7C6', '#F5E6D0'],
  ['Neon', '#0A0A12', '#39FF14', '#FF2BD6', '#D8FFCC', '#FFFFFF'],
  ['Sky', '#CFE8FF', '#F0403C', '#1D3FA6', '#FFD7D6', '#0B1B3A'],
  ['Sage', '#CAD7BD', '#C2185B', '#2F4F2F', '#F6D5E3', '#1E2B1E'],
  ['Botanical', '#F6F4EC', '#D9381E', '#2A5C43', '#FFE0D6', '#18241C'],
  ['Espresso', '#1C1410', '#E86A58', '#6B9E78', '#FCE6DF', '#F5EBE0'],
  ['Matcha', '#EBF3E0', '#E04F5F', '#3C6E47', '#FFE5E8', '#1A2E1A'],
  ['Cobalt', '#0B1957', '#FF6B6B', '#6EC1E4', '#FFE5E5', '#FFFFFF'],
  ['Terracotta', '#F4E1D2', '#B83B28', '#3B5249', '#FFE8E3', '#2B1B17'],
  ['Plum', '#220B24', '#FF70A6', '#56CFE1', '#FFE0EE', '#FFF5FA'],
  ['Ice', '#EAF4FA', '#0077B6', '#2D6A4F', '#D8F3FF', '#0B1B2B'],
  ['Emerald', '#07241C', '#FF9F1C', '#2EC4B6', '#FFF0D4', '#F1FAEE'],
  ['Bordeaux', '#2B0912', '#F4A261', '#8AB17D', '#FFE8D6', '#FFF3EB'],
  ['Sakura', '#FFF0F5', '#D6336C', '#4A7C59', '#FFD6E5', '#2D142C'],
];

export const DEFAULT_CUSTOM_PALETTE = ['#0F172A', '#FB7185', '#34D399', '#FDE68A', '#F8FAFC'];

export const FLOWERS = [
  ['poppy', 'Poppy'],
  ['sakura', 'Sakura'],
  ['rose', 'Rose'],
  ['gerbera', 'Gerbera Daisy'],
  ['chrysanthemum', 'Chrysanthemum'],
  ['lily', 'Lily'],
  ['alstroemeria', 'Alstroemeria'],
  ['marigold', 'Marigold'],
  ['petunia', 'Petunia'],
  ['pansy', 'Pansy'],
  ['sunflower', 'Sunflower'],
  ['hydrangea', 'Hydrangea'],
  ['geranium', 'Geranium'],
  ['daisy', 'Daisy'],
  ['daffodil', 'Daffodil'],
  ['tulip', 'Tulip'],
  ['dandelion', 'Dandelion'],
  ['carnation', 'Carnation'],
  ['clover', 'Clover Flower'],
  ['lotus', 'Lotus'],
  ['cosmos', 'Cosmos'],
  ['mixed', 'Mixed'],
];

export const KINDS = FLOWERS.map(f => f[0]).filter(k => k !== 'mixed');

export const FLOWER_ANIMS = [
  ['unfurl', 'Unfurl & Sway'],
  ['spiral', 'Spiral Cascade'],
  ['pulse', 'Botanical Pulse'],
  ['flutter', 'Breeze Flutter'],
];

export const JITTER_MODES = [
  ['smooth', 'Smooth Ripple'],
  ['sketch', 'Hand-Drawn Boil'],
  ['shimmer', 'Micro Shimmer'],
  ['off', 'Off'],
];

export const RATIOS = [
  { id: '1:1', label: '1:1', sub: 'Instagram post', w: 1080, h: 1080 },
  { id: '4:5', label: '4:5', sub: 'Instagram portrait', w: 1080, h: 1350 },
  { id: '9:16', label: '9:16', sub: 'Stories · Reels · TikTok', w: 1080, h: 1920 },
  { id: '16:9', label: '16:9', sub: 'X · YouTube · landscape', w: 1920, h: 1080 },
];

export const FEEDBACK_EMAIL = 'aamirjamadar2007@gmail.com';
