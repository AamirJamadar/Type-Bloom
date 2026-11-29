// Shareable Bouquet Links & Curated Botanical Quotes

export const BOTANICAL_QUOTES = [
  {
    id: 'hope',
    quote: 'Where flowers bloom so does hope',
    author: 'Lady Bird Johnson',
    flower: 'rose',
    font: 'fraunces',
  },
  {
    id: 'tomorrow',
    quote: 'To plant a garden is to believe in tomorrow',
    author: 'Audrey Hepburn',
    flower: 'sakura',
    font: 'playfair',
  },
  {
    id: 'bloom',
    quote: 'Bloom where you are planted',
    author: 'Saint Francis de Sales',
    flower: 'sunflower',
    font: 'lora',
  },
  {
    id: 'wild',
    quote: 'Stay wild, flower child',
    author: 'Botanical Lore',
    flower: 'poppy',
    font: 'fraunces',
  },
  {
    id: 'matisse',
    quote: 'There are always flowers for those who want to see them',
    author: 'Henri Matisse',
    flower: 'lily',
    font: 'cormorant',
  },
  {
    id: 'full-bloom',
    quote: 'Live life in full bloom',
    author: 'Poetic Proverb',
    flower: 'lotus',
    font: 'playfair',
  },
  {
    id: 'roots',
    quote: 'Deep roots grow wild blooms',
    author: 'Botanical Wisdom',
    flower: 'cosmos',
    font: 'lora',
  },
  {
    id: 'friends',
    quote: 'Flowers are our constant friends',
    author: 'Okakura Kakuzo',
    flower: 'hydrangea',
    font: 'cormorant',
  },
  {
    id: 'zen',
    quote: 'A flower does not compete. It just blooms.',
    author: 'Zen Adage',
    flower: 'daisy',
    font: 'jakarta',
  },
];

/** Parse URL hash for shared garden parameters */
export function parseGardenHash() {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return null;

  try {
    const params = new URLSearchParams(hash);
    const text = params.get('text');
    if (!text) return null;

    const pal = params.get('pal');
    const flower = params.get('flower');
    const font = params.get('font');
    const weather = params.get('weather');
    const texture = params.get('texture');

    return {
      text: decodeURIComponent(text),
      paletteIndex: pal !== null ? (isNaN(Number(pal)) ? pal : Number(pal)) : undefined,
      flowerType: flower || undefined,
      fontFamily: font || undefined,
      weather: weather || undefined,
      texture: texture || undefined,
    };
  } catch {
    return null;
  }
}

/** Generate a shareable URL with embedded garden parameters */
export function generateShareableUrl(state) {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams();

  if (state.text) params.set('text', state.text);
  if (state.paletteIndex !== undefined) params.set('pal', String(state.paletteIndex));
  if (state.flowerType) params.set('flower', state.flowerType);
  if (state.fontFamily) params.set('font', state.fontFamily);
  if (state.weather && state.weather !== 'off') params.set('weather', state.weather);
  if (state.texture && state.texture !== 'none') params.set('texture', state.texture);

  const url = new URL(window.location.href);
  url.hash = params.toString();
  return url.toString();
}
