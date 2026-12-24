import { BubbleStyle, BubbleType } from '../types';

export interface MangaFontOption {
  id: string;
  label: string;
  family: string;
  usage: string;
}

export const MANGA_FONTS: MangaFontOption[] = [
  { id: 'mali', label: 'Mali (ลายมือโดจิน)', family: "'Mali', cursive", usage: 'บทสนทนาทั่วไป น่ารัก เป็นธรรมชาติ' },
  { id: 'prompt', label: 'Prompt (มังงะสมัยใหม่)', family: "'Prompt', sans-serif", usage: 'คมชัด อ่านง่ายในช่องแคบ' },
  { id: 'sarabun', label: 'Sarabun (มาตรฐานสำนักพิมพ์)', family: "'Sarabun', sans-serif", usage: 'กล่องบรรยาย บทสนทนาจริงจัง' },
  { id: 'sriracha', label: 'Sriracha (พู่กันอารมณ์)', family: "'Sriracha', cursive", usage: 'ตะโกน ตกใจ ขำขัน คอเมดี้' },
  { id: 'chonburi', label: 'Chonburi (พาดหัว/เสียงตะโกน)', family: "'Chonburi', serif", usage: 'ฉากดราม่า ตะโกน SFX หนักแน่น' },
  { id: 'pattaya', label: 'Pattaya (อ่อนหวาน/โรแมนซ์)', family: "'Pattaya', sans-serif", usage: 'ฉากเขิน โรแมนติก อ่อนโยน' },
  { id: 'krub', label: 'Krub (ไลท์โนเวล/คิดในใจ)', family: "'Krub', sans-serif", usage: 'เสียงในใจ กระซิบ โมโนล็อก' },
  { id: 'serif', label: 'Noto Serif Thai (แฟนตาซี)', family: "'Noto Serif Thai', serif", usage: 'ร่ายเวท บรรยายโบราณ แฟนตาซี' },
];

export interface BubblePreset {
  id: string;
  label: string;
  bubbleType: BubbleType;
  style: BubbleStyle;
}

export const BUBBLE_PRESETS: BubblePreset[] = [
  {
    id: 'speech',
    label: 'ช่องคำพูดปกติ',
    bubbleType: 'speech',
    style: {
      fontFamily: "'Mali', cursive",
      fontSize: 16,
      lineHeight: 1.25,
      letterSpacing: 0,
      fontWeight: '600',
      fontStyle: 'normal',
      textAlign: 'center',
      textColor: '#111111',
      backgroundColor: '#FFFFFF',
      maskOpacity: 0.96,
      strokeColor: '#FFFFFF',
      strokeWidth: 0,
      rotation: 0,
      padding: 6,
      shape: 'oval',
    },
  },
  {
    id: 'shout',
    label: 'ตะโกน / ตกใจ',
    bubbleType: 'shout',
    style: {
      fontFamily: "'Sriracha', cursive",
      fontSize: 20,
      lineHeight: 1.15,
      letterSpacing: 0.4,
      fontWeight: '700',
      fontStyle: 'normal',
      textAlign: 'center',
      textColor: '#0F0F0F',
      backgroundColor: '#FFFFFF',
      maskOpacity: 0.97,
      strokeColor: '#FFFFFF',
      strokeWidth: 2,
      rotation: -2,
      padding: 5,
      shape: 'oval',
    },
  },
  {
    id: 'thought',
    label: 'คิดในใจ / กระซิบ',
    bubbleType: 'thought',
    style: {
      fontFamily: "'Krub', sans-serif",
      fontSize: 15,
      lineHeight: 1.35,
      letterSpacing: 0.2,
      fontWeight: '400',
      fontStyle: 'italic',
      textAlign: 'center',
      textColor: '#27272A',
      backgroundColor: '#FFFFFF',
      maskOpacity: 0.94,
      strokeColor: '#FFFFFF',
      strokeWidth: 0,
      rotation: 0,
      padding: 8,
      shape: 'oval',
    },
  },
  {
    id: 'narration',
    label: 'กล่องบรรยาย',
    bubbleType: 'narration',
    style: {
      fontFamily: "'Sarabun', sans-serif",
      fontSize: 15,
      lineHeight: 1.35,
      letterSpacing: 0,
      fontWeight: '600',
      fontStyle: 'normal',
      textAlign: 'center',
      textColor: '#18181B',
      backgroundColor: '#FAF9F6',
      maskOpacity: 0.98,
      strokeColor: '#FFFFFF',
      strokeWidth: 0,
      rotation: 0,
      padding: 8,
      shape: 'box',
    },
  },
  {
    id: 'sfx',
    label: 'SFX เอฟเฟกต์',
    bubbleType: 'sfx',
    style: {
      fontFamily: "'Chonburi', serif",
      fontSize: 24,
      lineHeight: 1.1,
      letterSpacing: 1,
      fontWeight: '700',
      fontStyle: 'normal',
      textAlign: 'center',
      textColor: '#18181B',
      backgroundColor: '#FFFFFF',
      maskOpacity: 0,
      strokeColor: '#FFFFFF',
      strokeWidth: 4,
      rotation: -8,
      padding: 2,
      shape: 'none',
    },
  },
];

export function defaultStyleForBubbleType(type: BubbleType, boxWidthNorm?: number, boxHeightNorm?: number): BubbleStyle {
  const preset = BUBBLE_PRESETS.find((p) => p.bubbleType === type) || BUBBLE_PRESETS[0];
  const base = { ...preset.style };
  if (boxWidthNorm && boxHeightNorm) {
    // Scale default font size gently based on bubble box size on 0..1000 canvas
    const areaFactor = Math.sqrt((boxWidthNorm * boxHeightNorm) / (150 * 200));
    base.fontSize = Math.max(12, Math.min(28, Math.round(base.fontSize * Math.max(0.75, Math.min(1.35, areaFactor)))));
  }
  return base;
}

/**
 * Compute optimal font size (in reference 680px canvas width units) so Thai/JP/EN text fits cleanly
 * inside the bubble box without overflowing.
 */
export function computeAutoFitFontSize(
  text: string,
  bubbleWidthPx: number,
  bubbleHeightPx: number,
  paddingPx: number,
  lineHeight: number
): number {
  const clean = text.trim();
  if (!clean) return 15;
  const usableW = Math.max(36, bubbleWidthPx - paddingPx * 2);
  const usableH = Math.max(28, bubbleHeightPx - paddingPx * 2);

  for (let size = 34; size >= 10; size -= 1) {
    const avgCharW = size * 0.56;
    const charsPerLine = Math.max(2, Math.floor(usableW / avgCharW));
    const paragraphs = clean.split('\n');
    let totalLines = 0;
    for (const para of paragraphs) {
      totalLines += Math.max(1, Math.ceil(para.length / charsPerLine));
    }
    const neededH = totalLines * size * lineHeight;
    if (neededH <= usableH * 0.92) {
      return size;
    }
  }
  return 10;
}
