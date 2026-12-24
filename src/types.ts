export type SourceLang = 'ja' | 'ko' | 'zh' | 'en';
export type TargetLang = 'th' | 'en';
export type ReadingOrder = 'rtl' | 'ltr';
export type TranslationTone =
  | 'natural_casual'
  | 'expressive_doujin'
  | 'dramatic_fantasy'
  | 'polite_literary'
  | 'raw_slang';

export type GlossaryCategory =
  | 'sfx'
  | 'honorific'
  | 'slang'
  | 'trope'
  | 'character'
  | 'speech_style'
  | 'idiom';

export type BubbleShape = 'oval' | 'rounded' | 'box' | 'none';
export type BubbleType = 'speech' | 'thought' | 'shout' | 'narration' | 'sfx';

export interface GrammarToken {
  surface: string;
  reading: string;
  romaji: string;
  partOfSpeech: string;
  baseForm: string;
  meaning: string;
  grammarRole: string;
}

export interface GrammarPoint {
  pattern: string;
  title: string;
  explanation: string;
  casualVsPolite: string;
}

export interface GrammarBreakdown {
  literalTranslation: string;
  naturalTranslation: string;
  politenessLevel: string;
  mangaNuance: string;
  tokens: GrammarToken[];
  grammarPoints: GrammarPoint[];
}

export interface BubbleStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  fontWeight: '400' | '600' | '700';
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';
  textColor: string;
  backgroundColor: string;
  maskOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  rotation: number;
  padding: number;
  shape: BubbleShape;
}

export interface MangaBubble {
  id: string;
  order: number;
  /** Normalized coordinates 0-1000 matching image dimensions */
  x: number;
  y: number;
  width: number;
  height: number;
  bubbleType: BubbleType;
  speaker: string;
  originalText: string;
  reading: string;
  translatedText: string;
  matchedTerms: string[];
  style: BubbleStyle;
  grammar?: GrammarBreakdown;
}

export interface GlossaryTerm {
  id: string;
  ownerId?: string;
  sourceTerm: string;
  reading: string;
  targetTranslation: string;
  category: GlossaryCategory;
  sourceLang: SourceLang;
  nuanceNote: string;
  exampleJp: string;
  isBuiltIn?: boolean;
}

export interface CharacterProfile {
  id: string;
  ownerId?: string;
  profileId: string;
  name: string;
  firstPerson: string;
  secondPerson: string;
  speechStyle: string;
}

export interface ContextProfile {
  id: string;
  ownerId?: string;
  title: string;
  sourceLang: SourceLang;
  targetLang: TargetLang;
  readingOrder: ReadingOrder;
  translationTone: TranslationTone;
  worldContext: string;
  recentDialogueContext: string;
  characters: CharacterProfile[];
}

export interface SavedGrammarNote {
  id: string;
  ownerId?: string;
  sourceSentence: string;
  translatedSentence: string;
  sourceLang: SourceLang;
  grammarPattern: string;
  explanation: string;
  politenessLevel: string;
  mangaNuance: string;
  createdAtMs?: number;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StandaloneGrammarAnalysis {
  sourceSentence: string;
  reading: string;
  translatedSentence: string;
  literalTranslation: string;
  politenessLevel: string;
  mangaNuance: string;
  tokens: GrammarToken[];
  grammarPoints: GrammarPoint[];
  quiz?: QuizQuestion;
}
