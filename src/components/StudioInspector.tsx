import React, { useEffect, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CopyCheck,
  Italic,
  Languages,
  Loader2,
  Maximize2,
  RefreshCw,
  Save,
  Trash2,
  Type,
} from 'lucide-react';
import {
  BubbleShape,
  BubbleStyle,
  ContextProfile,
  GrammarToken,
  MangaBubble,
  TranslationTone,
} from '../types';
import {
  BUBBLE_PRESETS,
  computeAutoFitFontSize,
  MANGA_FONTS,
} from '../lib/bubblePresets';

interface StudioInspectorProps {
  bubbles: MangaBubble[];
  selectedBubble: MangaBubble | null;
  activeProfile: ContextProfile;
  pageSummary: string;
  isRetranslating: boolean;
  onSelectBubble: (id: string) => void;
  onUpdateBubble: (id: string, patch: Partial<MangaBubble>) => void;
  onUpdateBubbleStyle: (id: string, stylePatch: Partial<BubbleStyle>) => void;
  onApplyStyleToAll: (style: BubbleStyle) => void;
  onDeleteBubble: (id: string) => void;
  onRetranslateBubble: (bubble: MangaBubble, toneOverride?: TranslationTone) => void;
  onSaveGrammarNote: (bubble: MangaBubble) => Promise<void>;
  onSavePageMemory: () => Promise<void>;
}

type InspectorTab = 'translate' | 'grammar' | 'typeset';

const QUICK_TONES: { id: TranslationTone; label: string }[] = [
  { id: 'expressive_doujin', label: 'โดจินขี้เล่น' },
  { id: 'natural_casual', label: 'ธรรมชาติลื่นไหล' },
  { id: 'dramatic_fantasy', label: 'ดราม่า/แฟนตาซี' },
  { id: 'raw_slang', label: 'สแลงวัยรุ่น' },
  { id: 'polite_literary', label: 'สุภาพ/ละมุน' },
];

const SHAPES: { id: BubbleShape; label: string }[] = [
  { id: 'oval', label: 'วงรี' },
  { id: 'rounded', label: 'มุมมน' },
  { id: 'box', label: 'สี่เหลี่ยม' },
  { id: 'none', label: 'โปร่งใส (SFX)' },
];

export function StudioInspector({
  bubbles,
  selectedBubble,
  activeProfile,
  pageSummary,
  isRetranslating,
  onSelectBubble,
  onUpdateBubble,
  onUpdateBubbleStyle,
  onApplyStyleToAll,
  onDeleteBubble,
  onRetranslateBubble,
  onSaveGrammarNote,
  onSavePageMemory,
}: StudioInspectorProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>('translate');
  const [activeTokenIndex, setActiveTokenIndex] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [memorySavedNotice, setMemorySavedNotice] = useState(false);

  useEffect(() => {
    setActiveTokenIndex(0);
  }, [selectedBubble?.id]);

  const handleSaveGrammar = async () => {
    if (!selectedBubble) return;
    await onSaveGrammarNote(selectedBubble);
    setSavedIds((prev) => ({ ...prev, [selectedBubble.id]: true }));
  };

  const handleCommitMemory = async () => {
    await onSavePageMemory();
    setMemorySavedNotice(true);
    setTimeout(() => setMemorySavedNotice(false), 2600);
  };

  const handleAutoFit = () => {
    if (!selectedBubble) return;
    // Reference stage width ~640px, 3:4 aspect => height ~853px
    const widthPx = (selectedBubble.width / 1000) * 640;
    const heightPx = (selectedBubble.height / 1000) * 853;
    const ideal = computeAutoFitFontSize(
      selectedBubble.translatedText || selectedBubble.originalText,
      widthPx,
      heightPx,
      selectedBubble.style.padding,
      selectedBubble.style.lineHeight
    );
    onUpdateBubbleStyle(selectedBubble.id, { fontSize: ideal });
  };

  const selectedTokens: GrammarToken[] = selectedBubble?.grammar?.tokens || [];
  const inspectedToken = selectedTokens[activeTokenIndex] || selectedTokens[0] || null;

  return (
    <div className="flex flex-col h-full bg-white border border-stone-200/90 rounded-xl overflow-hidden">
      {/* Sub-tab Segmented Bar */}
      <div className="px-4 py-3 border-b border-stone-200 bg-[#FAF9F6] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 bg-stone-200/70 rounded-lg w-full">
          <button
            type="button"
            onClick={() => setActiveTab('translate')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'translate'
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            คำแปล & บริบท
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('grammar')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'grammar'
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            ไวยากรณ์ช่องนี้
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('typeset')}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'typeset'
                ? 'bg-white text-stone-950 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            จัดฟอนต์ลงช่อง
          </button>
        </div>
      </div>

      {/* Bubble Selector Strip (Reading Order) */}
      <div className="px-4 py-2.5 border-b border-stone-100 bg-white">
        <div className="flex items-center justify-between text-xs text-stone-500 mb-2">
          <span>ลำดับช่องคำพูด ({activeProfile.readingOrder === 'rtl' ? 'ขวา → ซ้าย' : 'ซ้าย → ขวา'})</span>
          <span className="font-mono-num">{bubbles.length} ช่อง</span>
        </div>
        {bubbles.length === 0 ? (
          <p className="text-xs text-stone-500 py-1">
            ยังไม่มีช่องคำพูด — กด <strong className="text-stone-800">OCR อ่านภาพ + แปลทั้งหน้า</strong> เพื่อตรวจจับอัตโนมัติ
          </p>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {bubbles.map((b) => {
              const isSelected = b.id === selectedBubble?.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelectBubble(b.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'border-[#C83E4D] bg-rose-50/60 text-stone-950 font-semibold'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[10px] font-mono-num flex items-center justify-center ${
                      isSelected ? 'bg-[#C83E4D] text-white' : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {b.order}
                  </span>
                  <span className="max-w-[115px] truncate">
                    {b.translatedText || b.originalText || 'ช่องว่าง'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Inspector Scroll Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {!selectedBubble ? (
          <div className="py-12 px-4 text-center space-y-3">
            <p className="text-sm font-medium text-stone-800">พร้อมแปลหน้ามังงะและวิเคราะห์ไวยากรณ์</p>
            <p className="text-xs text-stone-500 leading-relaxed max-w-xs mx-auto">
              กดปุ่มสแกน OCR ด้านซ้ายเพื่อให้ระบบอ่านข้อความจากภาพ แปลคำพูดให้ลื่นไหลตามคลังศัพท์โดจิน และสอนไวยากรณ์ทุกช่องให้อัตโนมัติ
            </p>
          </div>
        ) : (
          <>
            {/* SUB-TAB 1: TRANSLATION & CONTEXT */}
            {activeTab === 'translate' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-stone-500">
                    <span className="font-mono-num font-semibold text-stone-900">
                      ช่องที่ #{selectedBubble.order}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedBubble.bubbleType}</span>
                    {selectedBubble.matchedTerms.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C83E4D] font-medium">
                          จับคู่ศัพท์ {selectedBubble.matchedTerms.length} คำ
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteBubble(selectedBubble.id)}
                    className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-rose-700 transition-colors"
                    title="ลบช่องคำพูดนี้"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    ลบช่อง
                  </button>
                </div>

                {/* Speaker Selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-stone-700">
                    ตัวละครผู้พูด (อ้างอิงสรรพนามและน้ำเสียงจากความจำบริบท)
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={selectedBubble.speaker}
                      onChange={(e) => onUpdateBubble(selectedBubble.id, { speaker: e.target.value })}
                      className="flex-1 px-3 py-2 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
                    >
                      <option value="">ระบุอัตโนมัติ / ไม่เจาะจงตัวละคร</option>
                      {activeProfile.characters.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name} ({c.firstPerson || 'สรรพนามอัตโนมัติ'})
                        </option>
                      ))}
                      {selectedBubble.speaker &&
                        !activeProfile.characters.some((c) => c.name === selectedBubble.speaker) && (
                          <option value={selectedBubble.speaker}>{selectedBubble.speaker}</option>
                        )}
                    </select>
                  </div>
                </div>

                {/* Original OCR Text */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-stone-700">
                      ข้อความต้นฉบับ (OCR)
                    </label>
                    <button
                      type="button"
                      onClick={() => onRetranslateBubble(selectedBubble)}
                      disabled={isRetranslating}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#C83E4D] hover:text-[#B03240] disabled:opacity-50"
                    >
                      {isRetranslating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5" />
                      )}
                      แปลใหม่พร้อมบริบท
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={selectedBubble.originalText}
                    onChange={(e) => onUpdateBubble(selectedBubble.id, { originalText: e.target.value })}
                    placeholder="ข้อความที่อ่านได้จากภาพ..."
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 resize-y"
                  />
                  {selectedBubble.reading && (
                    <p className="text-xs text-stone-500 leading-relaxed">
                      คำอ่าน: <span className="text-stone-700">{selectedBubble.reading}</span>
                    </p>
                  )}
                </div>

                {/* Translated Fluent Text */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-stone-700">
                    คำแปลลื่นไหล (แสดงสดบนช่องคำพูด)
                  </label>
                  <textarea
                    rows={3}
                    value={selectedBubble.translatedText}
                    onChange={(e) => onUpdateBubble(selectedBubble.id, { translatedText: e.target.value })}
                    placeholder="คำแปลภาษาไทยที่ลื่นไหล..."
                    className="w-full px-3 py-2 text-sm bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#C83E4D] resize-y leading-relaxed"
                  />
                </div>

                {/* Quick Tone Refinement */}
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-stone-600">
                    ปรับน้ำเสียงคำแปลช่องนี้ทันที
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TONES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        disabled={isRetranslating}
                        onClick={() => onRetranslateBubble(selectedBubble, t.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Matched Glossary Terms (Clean unboxed metadata) */}
                {selectedBubble.matchedTerms.length > 0 && (
                  <div className="pt-3 border-t border-stone-100 text-xs text-stone-600 space-y-1">
                    <div className="font-medium text-stone-800">คำศัพท์เฉพาะทางโดจินที่อ้างอิงในช่องนี้</div>
                    <p className="text-stone-600">
                      {selectedBubble.matchedTerms.join('  ·  ')}
                    </p>
                  </div>
                )}

                {/* Rolling Page Memory Commit */}
                <div className="pt-4 border-t border-stone-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-stone-800">ความจำบริบทของหน้านี้</span>
                    <button
                      type="button"
                      onClick={handleCommitMemory}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {memorySavedNotice ? 'บันทึกเข้าความจำแล้ว' : 'จดจำไว้ใช้หน้าถัดไป'}
                    </button>
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    {pageSummary ||
                      'เมื่อแปลหน้านี้เสร็จ กด "จดจำไว้ใช้หน้าถัดไป" เพื่อให้ระบบจำบริบทบทสนทนาและสรรพนามต่อเนื่องไปยังหน้าใหม่'}
                  </p>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: INTERACTIVE GRAMMAR TUTOR */}
            {activeTab === 'grammar' && (
              <div className="space-y-5">
                {!selectedBubble.grammar ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-xs text-stone-600">
                      ยังไม่มีผลวิเคราะห์ไวยากรณ์สำหรับช่องนี้
                    </p>
                    <button
                      type="button"
                      onClick={() => onRetranslateBubble(selectedBubble)}
                      disabled={isRetranslating}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#B03240] rounded-lg transition-colors"
                    >
                      {isRetranslating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />}
                      วิเคราะห์ไวยากรณ์ช่องนี้
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Header & Bookmark */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-base font-semibold text-stone-950 leading-snug">
                          {selectedBubble.originalText}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-stone-500 flex-wrap">
                          <span>{selectedBubble.reading}</span>
                          <span aria-hidden="true">·</span>
                          <span>ระดับภาษา: {selectedBubble.grammar.politenessLevel}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleSaveGrammar}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 hover:border-stone-300 rounded-lg text-stone-800 whitespace-nowrap shrink-0"
                      >
                        {savedIds[selectedBubble.id] ? (
                          <>
                            <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
                            บันทึกแล้ว
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5" />
                            เก็บเข้าสมุด
                          </>
                        )}
                      </button>
                    </div>

                    {/* Literal vs Fluent Comparison */}
                    <div className="grid grid-cols-1 gap-2.5 py-3 border-y border-stone-200 text-xs">
                      <div>
                        <span className="text-stone-500 block mb-0.5">แปลตรงตัวตามโครงสร้าง</span>
                        <p className="text-stone-700">{selectedBubble.grammar.literalTranslation}</p>
                      </div>
                      <div>
                        <span className="text-stone-500 block mb-0.5">แปลลื่นไหลสไตล์มังงะ/โดจิน</span>
                        <p className="text-stone-950 font-medium">{selectedBubble.grammar.naturalTranslation}</p>
                      </div>
                      <div>
                        <span className="text-stone-500 block mb-0.5">น้ำเสียงและนัยทางบริบทมังงะ</span>
                        <p className="text-stone-700 leading-relaxed">{selectedBubble.grammar.mangaNuance}</p>
                      </div>
                    </div>

                    {/* Interactive Word-by-Word Token Inspector */}
                    {selectedTokens.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="text-xs font-semibold text-stone-800">
                          แยกคำทีละส่วน (คลิกที่คำเพื่อดูหน้าที่ทางไวยากรณ์)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedTokens.map((tok, idx) => {
                            const active = idx === activeTokenIndex;
                            return (
                              <button
                                key={`${tok.surface}-${idx}`}
                                type="button"
                                onClick={() => setActiveTokenIndex(idx)}
                                className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors ${
                                  active
                                    ? 'border-[#C83E4D] bg-rose-50/70 text-stone-950'
                                    : 'border-stone-200 bg-[#FAF9F6] text-stone-800 hover:border-stone-300'
                                }`}
                              >
                                <div className="text-sm font-medium leading-tight">{tok.surface}</div>
                                <div className="text-[11px] text-stone-500 leading-tight mt-0.5">
                                  {tok.meaning}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {inspectedToken && (
                          <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg space-y-1.5 text-xs">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-sm font-semibold text-stone-950">
                                {inspectedToken.surface}
                              </span>
                              <span className="text-stone-500 font-mono-num">
                                {inspectedToken.reading} · {inspectedToken.romaji}
                              </span>
                            </div>
                            <div className="text-stone-600">
                              ชนิดคำ: <span className="text-stone-900 font-medium">{inspectedToken.partOfSpeech}</span>
                              <span aria-hidden="true" className="mx-2 text-stone-300">·</span>
                              รูปพจนานุกรม: <span className="text-stone-900 font-medium">{inspectedToken.baseForm}</span>
                            </div>
                            <p className="text-stone-800 leading-relaxed pt-1">
                              {inspectedToken.grammarRole}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Grammar Patterns & Contractions */}
                    {selectedBubble.grammar.grammarPoints.length > 0 && (
                      <div className="space-y-3 pt-1">
                        <div className="text-xs font-semibold text-stone-800">
                          โครงสร้างไวยากรณ์และรูปย่อภาษาพูดที่ควรรู้
                        </div>
                        <div className="divide-y divide-stone-200 border-t border-stone-200">
                          {selectedBubble.grammar.grammarPoints.map((gp, idx) => (
                            <div key={idx} className="py-3 space-y-1">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-semibold text-[#C83E4D]">
                                  {gp.pattern}
                                </span>
                                <span className="text-xs font-medium text-stone-800">{gp.title}</span>
                              </div>
                              <p className="text-xs text-stone-700 leading-relaxed">
                                {gp.explanation}
                              </p>
                              {gp.casualVsPolite && (
                                <p className="text-xs text-stone-500 pt-0.5">
                                  เทียบภาษาสุภาพ/กันเอง: {gp.casualVsPolite}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* SUB-TAB 3: SPEECH-BUBBLE TYPESETTING */}
            {activeTab === 'typeset' && (
              <div className="space-y-4">
                {/* Quick Action Row: Auto-Fit & Apply to All */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAutoFit}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    ปรับขนาดพอดีช่องอัตโนมัติ
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyStyleToAll(selectedBubble.style)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    ใช้กับทุกช่อง
                  </button>
                </div>

                {/* Presets */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-stone-700">ชุดสไตล์สำเร็จรูปสำหรับมังงะ</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BUBBLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdateBubbleStyle(selectedBubble.id, { ...preset.style })}
                        className="px-2.5 py-1.5 text-xs font-medium text-stone-700 bg-[#FAF9F6] border border-stone-200 hover:border-stone-400 rounded-md transition-colors whitespace-nowrap shrink-0"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Family Selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-stone-700">ฟอนต์ภาษาไทยสำหรับช่องคำพูด</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MANGA_FONTS.map((f) => {
                      const active = selectedBubble.style.fontFamily === f.family;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onUpdateBubbleStyle(selectedBubble.id, { fontFamily: f.family })}
                          className={`p-2 text-left rounded-lg border transition-colors ${
                            active
                              ? 'border-[#C83E4D] bg-rose-50/50 text-stone-950'
                              : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                          }`}
                        >
                          <div style={{ fontFamily: f.family }} className="text-sm font-semibold truncate">
                            {f.label}
                          </div>
                          <div className="text-[11px] text-stone-500 truncate mt-0.5">{f.usage}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Typography Sliders */}
                <div className="space-y-3 pt-2 border-t border-stone-100">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-700">ขนาดตัวอักษร</span>
                      <span className="font-mono-num text-stone-900">{selectedBubble.style.fontSize} px</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={48}
                      step={1}
                      value={selectedBubble.style.fontSize}
                      onChange={(e) =>
                        onUpdateBubbleStyle(selectedBubble.id, { fontSize: Number(e.target.value) })
                      }
                      className="w-full accent-[#C83E4D]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-700">ระยะห่างบรรทัด (Line Height)</span>
                      <span className="font-mono-num text-stone-900">
                        {selectedBubble.style.lineHeight.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.95}
                      max={1.9}
                      step={0.05}
                      value={selectedBubble.style.lineHeight}
                      onChange={(e) =>
                        onUpdateBubbleStyle(selectedBubble.id, { lineHeight: Number(e.target.value) })
                      }
                      className="w-full accent-[#C83E4D]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-700">ระยะช่องไฟ (Letter Spacing)</span>
                      <span className="font-mono-num text-stone-900">
                        {selectedBubble.style.letterSpacing.toFixed(1)} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-1}
                      max={6}
                      step={0.2}
                      value={selectedBubble.style.letterSpacing}
                      onChange={(e) =>
                        onUpdateBubbleStyle(selectedBubble.id, {
                          letterSpacing: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#C83E4D]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-700">ความหนาเส้นขอบตัวอักษร (Outline)</span>
                      <span className="font-mono-num text-stone-900">{selectedBubble.style.strokeWidth} px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={selectedBubble.style.strokeWidth}
                      onChange={(e) =>
                        onUpdateBubbleStyle(selectedBubble.id, {
                          strokeWidth: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#C83E4D]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-700">องศาการเอียง (Rotation)</span>
                      <span className="font-mono-num text-stone-900">{selectedBubble.style.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-35}
                      max={35}
                      step={1}
                      value={selectedBubble.style.rotation}
                      onChange={(e) =>
                        onUpdateBubbleStyle(selectedBubble.id, { rotation: Number(e.target.value) })
                      }
                      className="w-full accent-[#C83E4D]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-stone-700">ความทึบพื้นหลังกลบข้อความเดิม</span>
                      <span className="font-mono-num text-stone-900">
                        {Math.round(selectedBubble.style.maskOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={2}
                      value={Math.round(selectedBubble.style.maskOpacity * 100)}
                      onChange={(e) =>
                        onUpdateBubbleStyle(selectedBubble.id, {
                          maskOpacity: Number(e.target.value) / 100,
                        })
                      }
                      className="w-full accent-[#C83E4D]"
                    />
                  </label>
                </div>

                {/* Bubble Mask Shape */}
                <div className="space-y-1.5 pt-2 border-t border-stone-100">
                  <span className="block text-xs font-medium text-stone-700">รูปทรงแผ่นกลบช่องคำพูด</span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-stone-100 rounded-lg">
                    {SHAPES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateBubbleStyle(selectedBubble.id, { shape: s.id })}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          selectedBubble.style.shape === s.id
                            ? 'bg-white text-stone-950 shadow-xs'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Alignment, Style & Colors */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-stone-100">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-stone-700">การจัดวาง & รูปแบบ</span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'left', icon: AlignLeft, label: 'ชิดซ้าย' },
                          { id: 'center', icon: AlignCenter, label: 'กึ่งกลาง' },
                          { id: 'right', icon: AlignRight, label: 'ชิดขวา' },
                        ] as const
                      ).map(({ id, icon: Icon, label }) => (
                        <button
                          key={id}
                          type="button"
                          aria-label={label}
                          onClick={() => onUpdateBubbleStyle(selectedBubble.id, { textAlign: id })}
                          className={`p-2 rounded-md border transition-colors ${
                            selectedBubble.style.textAlign === id
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 text-stone-600 hover:border-stone-300'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                      <button
                        type="button"
                        aria-label="ตัวหนา"
                        onClick={() =>
                          onUpdateBubbleStyle(selectedBubble.id, {
                            fontWeight: selectedBubble.style.fontWeight === '700' ? '400' : '700',
                          })
                        }
                        className={`p-2 rounded-md border transition-colors ${
                          selectedBubble.style.fontWeight === '700'
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 text-stone-600 hover:border-stone-300'
                        }`}
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="ตัวเอียง"
                        onClick={() =>
                          onUpdateBubbleStyle(selectedBubble.id, {
                            fontStyle: selectedBubble.style.fontStyle === 'italic' ? 'normal' : 'italic',
                          })
                        }
                        className={`p-2 rounded-md border transition-colors ${
                          selectedBubble.style.fontStyle === 'italic'
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 text-stone-600 hover:border-stone-300'
                        }`}
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-stone-700">สีข้อความ / พื้นหลัง / ขอบ</span>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-[11px] text-stone-600">
                        <input
                          type="color"
                          value={selectedBubble.style.textColor}
                          onChange={(e) =>
                            onUpdateBubbleStyle(selectedBubble.id, { textColor: e.target.value })
                          }
                          className="w-7 h-7 rounded cursor-pointer border border-stone-200"
                        />
                        ตัวอักษร
                      </label>
                      <label className="flex items-center gap-1 text-[11px] text-stone-600">
                        <input
                          type="color"
                          value={selectedBubble.style.backgroundColor}
                          onChange={(e) =>
                            onUpdateBubbleStyle(selectedBubble.id, {
                              backgroundColor: e.target.value,
                            })
                          }
                          className="w-7 h-7 rounded cursor-pointer border border-stone-200"
                        />
                        พื้น
                      </label>
                      <label className="flex items-center gap-1 text-[11px] text-stone-600">
                        <input
                          type="color"
                          value={selectedBubble.style.strokeColor}
                          onChange={(e) =>
                            onUpdateBubbleStyle(selectedBubble.id, { strokeColor: e.target.value })
                          }
                          className="w-7 h-7 rounded cursor-pointer border border-stone-200"
                        />
                        ขอบ
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
