import {
  BubbleType,
  ContextProfile,
  GlossaryTerm,
  GrammarBreakdown,
  MangaBubble,
  SourceLang,
  StandaloneGrammarAnalysis,
  TargetLang,
  TranslationTone,
} from '../types';
import { defaultStyleForBubbleType } from './bubblePresets';

interface OcrBubbleRaw {
  order: number;
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
  bubbleType: BubbleType;
  speaker: string;
  originalText: string;
  reading: string;
  translatedText: string;
  matchedTerms: string[];
  grammar: GrammarBreakdown;
}

export async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('ไม่สามารถโหลดภาพตัวอย่างได้');
  }
  const blob = await response.blob();
  const mimeType = blob.type || 'image/jpeg';
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      resolve(res.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, ''));
    };
    reader.onerror = () => reject(new Error('ไม่สามารถแปลงไฟล์ภาพได้'));
    reader.readAsDataURL(blob);
  });
  return { base64, mimeType };
}

export async function runMangaOcrTranslate(params: {
  imageBase64: string;
  mimeType: string;
  profile: ContextProfile;
  glossaryTerms: GlossaryTerm[];
}): Promise<{ pageSummary: string; bubbles: MangaBubble[] }> {
  const res = await fetch('/api/manga/ocr-translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: params.imageBase64,
      mimeType: params.mimeType,
      sourceLang: params.profile.sourceLang,
      targetLang: params.profile.targetLang,
      readingOrder: params.profile.readingOrder,
      translationTone: params.profile.translationTone,
      worldContext: params.profile.worldContext,
      recentDialogueContext: params.profile.recentDialogueContext,
      characters: params.profile.characters,
      glossaryTerms: params.glossaryTerms.map((t) => ({
        sourceTerm: t.sourceTerm,
        targetTranslation: t.targetTranslation,
        category: t.category,
        nuanceNote: t.nuanceNote,
      })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'เกิดข้อผิดพลาดระหว่างการอ่าน OCR และแปลภาษา');
  }

  const rawBubbles: OcrBubbleRaw[] = Array.isArray(data.bubbles) ? data.bubbles : [];
  const bubbles: MangaBubble[] = rawBubbles.map((b, idx) => {
    const x = Math.max(0, Math.min(920, Number(b.xmin) || 100));
    const y = Math.max(0, Math.min(920, Number(b.ymin) || 100));
    const width = Math.max(60, Math.min(1000 - x, (Number(b.xmax) || x + 150) - x));
    const height = Math.max(50, Math.min(1000 - y, (Number(b.ymax) || y + 140) - y));
    const bType: BubbleType = b.bubbleType || 'speech';

    return {
      id: `bubble_${Date.now()}_${idx}`,
      order: Number(b.order) || idx + 1,
      x,
      y,
      width,
      height,
      bubbleType: bType,
      speaker: b.speaker || '',
      originalText: b.originalText || '',
      reading: b.reading || '',
      translatedText: b.translatedText || '',
      matchedTerms: Array.isArray(b.matchedTerms) ? b.matchedTerms : [],
      style: defaultStyleForBubbleType(bType, width, height),
      grammar: b.grammar,
    };
  });

  return {
    pageSummary: String(data.pageSummary || ''),
    bubbles,
  };
}

export async function retranslateSingleBubble(params: {
  originalText: string;
  speaker: string;
  toneOverride?: TranslationTone;
  profile: ContextProfile;
  glossaryTerms: GlossaryTerm[];
  surroundingBubbles: MangaBubble[];
}): Promise<{
  reading: string;
  translatedText: string;
  matchedTerms: string[];
  grammar: GrammarBreakdown;
}> {
  const res = await fetch('/api/manga/retranslate-bubble', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      originalText: params.originalText,
      speaker: params.speaker,
      toneOverride: params.toneOverride,
      sourceLang: params.profile.sourceLang,
      targetLang: params.profile.targetLang,
      readingOrder: params.profile.readingOrder,
      translationTone: params.profile.translationTone,
      worldContext: params.profile.worldContext,
      recentDialogueContext: params.profile.recentDialogueContext,
      characters: params.profile.characters,
      glossaryTerms: params.glossaryTerms.map((t) => ({
        sourceTerm: t.sourceTerm,
        targetTranslation: t.targetTranslation,
        category: t.category,
        nuanceNote: t.nuanceNote,
      })),
      surroundingBubbles: params.surroundingBubbles.map((b) => ({
        order: b.order,
        speaker: b.speaker,
        originalText: b.originalText,
        translatedText: b.translatedText,
      })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'ไม่สามารถแปลช่องคำพูดใหม่ได้');
  }
  return data;
}

export async function analyzeStandaloneGrammar(params: {
  sentence: string;
  sourceLang: SourceLang;
  targetLang: TargetLang;
  worldContext?: string;
  glossaryTerms: GlossaryTerm[];
}): Promise<StandaloneGrammarAnalysis> {
  const res = await fetch('/api/grammar/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sentence: params.sentence,
      sourceLang: params.sourceLang,
      targetLang: params.targetLang,
      worldContext: params.worldContext || '',
      glossaryTerms: params.glossaryTerms.slice(0, 40).map((t) => ({
        sourceTerm: t.sourceTerm,
        targetTranslation: t.targetTranslation,
        category: t.category,
        nuanceNote: t.nuanceNote,
      })),
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'ไม่สามารถวิเคราะห์ไวยากรณ์ได้');
  }
  return data;
}
