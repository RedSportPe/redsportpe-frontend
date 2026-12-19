import { Product } from './product.model';

/** Color of the garment in one photo (from the API, editable by the admin).
 *  color2 only for two-tone garments (vino con negro). */
export interface PhotoColor {
  color: string | null;
  color2: string | null;
}

/** Tone of each color code, to paint the color dots. The API's table
 *  (GET /catalog-metadata/colors → hex) overrides and extends it. */
export const COLOR_HEX: Record<string, string> = {
  NEG: '#111111',
  BLA: '#F4F4F4',
  GRI: '#8C8C8C',
  ROJ: '#D0161B',
  VIN: '#6B1C2A',
  ROS: '#F2A1B6',
  FUC: '#D6247A',
  NAR: '#F07B1E',
  AMA: '#F2CF1D',
  VER: '#2E8B3E',
  MIL: '#4B5320',
  TUR: '#1FB5B0',
  CEL: '#7EC8E3',
  AZU: '#1F4FB4',
  AZM: '#1B2A4A',
  MOR: '#6A3FA0',
  LIL: '#B9A2D8',
  BEI: '#D8C3A0',
  MAR: '#6B4226',
};

/** Shown for a color whose tone nobody gave yet */
export const UNKNOWN_HEX = '#777777';

export function registerColorHex(code: string, hex: string | null | undefined): void {
  if (hex && /^#[0-9A-Fa-f]{6}$/.test(hex)) COLOR_HEX[code] = hex.toUpperCase();
}

export function colorHex(code: string | null | undefined): string {
  return (code && COLOR_HEX[code]) || UNKNOWN_HEX;
}

/** One color dot: the variant color, its second tone (from the photo) and
 *  the first photo of that color (null when no photo has it). */
export interface ColorSwatch {
  color: string;
  color2: string | null;
  imageIndex: number | null;
}

/** Business rule: the dots are the colors you can buy (the variants'), in the
 *  order of the photos; each dot knows its first photo and second tone. */
export function colorSwatches(product: Product): ColorSwatch[] {
  const photoColors = product.imageColors ?? [];
  const variantColors = [...new Set(product.variants.map(v => v.color).filter(Boolean))];
  const swatches: ColorSwatch[] = [];
  photoColors.forEach((photo, index) => {
    if (!photo.color || !variantColors.includes(photo.color)) return;
    if (swatches.some(s => s.color === photo.color)) return;
    swatches.push({ color: photo.color, color2: photo.color2, imageIndex: index });
  });
  for (const color of variantColors) {
    if (!swatches.some(s => s.color === color)) {
      swatches.push({ color, color2: null, imageIndex: null });
    }
  }
  return swatches;
}

/** Indexes of the photos of one color. Photos without a color are shown with
 *  every color; with no photo of that color the whole gallery stays. */
export function imageIndexesForColor(product: Product, color: string | null): number[] {
  const total = product.images?.length ?? 1;
  const all = Array.from({ length: total }, (_, i) => i);
  if (!color) return all;
  const photoColors = product.imageColors ?? [];
  const own = all.filter(i => photoColors[i]?.color === color);
  if (own.length === 0) return all;
  return all.filter(i => photoColors[i]?.color === color || !photoColors[i]?.color);
}
