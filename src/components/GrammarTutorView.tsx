import React, { useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  BookOpen,
  CheckCircle2,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  GlossaryTerm,
  SavedGrammarNote,
  SourceLang,
  StandaloneGrammarAnalysis,
  TargetLang,
} from '../types';
import { analyzeStandaloneGrammar } from '../lib/api';

interface GrammarTutorViewProps {
  glossaryTerms: GlossaryTerm[];
  savedNotes: SavedGrammarNote[];
  worldContext: string;
  onSaveNote: (note: Omit<SavedGrammarNote, 'id' | 'ownerId' | 'createdAtMs'>) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
}

const DOUJIN_EXAMPLE_LINES: { lang: SourceLang; label: string; text: string }[] = [
  { lang: 'ja', label: 'ซึนเดเระ / ขี้บ่น', text: 'もう、先輩ったら…締め切り明日なんだからねっ！' },
  { lang: 'ja', label: 'ห้ามปราม / รูปย่อ 〜ちゃ', text: 'ちょっと待って、触れちゃダメだってば！' },
  { lang: 'ja', label: 'ปากแข็ง / คลาสสิก', text: 'べ、別にアンタのためじゃないんだからね！勘違いしないでよね！' },
  { lang: 'ja', label: 'สแลงสายโดจิน', text: 'この二人のやり取り、尊すぎて沼りそうじゃん…！' },
  { lang: 'ko', label: 'เว็บตูนเกาหลี', text: '야, 너 진짜 미쳤어? 지금 뭐 하는 거야!' },
];

export function GrammarTutorView({
  glossaryTerms,
  savedNotes,
  worldContext,
  onSaveNote,
  onDeleteNote,
}: GrammarTutorViewProps) {
  const [sentence, setSentence] = useState(DOUJIN_EXAMPLE_LINES[0].text);
  const [sourceLang, setSourceLang] = useState<SourceLang>('ja');
  const [targetLang, setTargetLang] = useState<TargetLang>('th');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<StandaloneGrammarAnalysis | null>(null);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [notebookQuery, setNotebookQuery] = useState('');

  const handleAnalyze = async (customSentence?: string, customLang?: SourceLang) => {
    const targetText = (customSentence ?? sentence).trim();
    const langToUse = customLang ?? sourceLang;
    if (!targetText) return;

    setLoading(true);
    setError(null);
    setSelectedTokenIdx(0);
    setSelectedQuizOption(null);
    setJustSaved(false);
    try {
      const result = await analyzeStandaloneGrammar({
        sentence: targetText,
        sourceLang: langToUse,
        targetLang,
        worldContext,
        glossaryTerms,
      });
      setAnalysis(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถวิเคราะห์ประโยคได้');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveAnalysis = async () => {
    if (!analysis) return;
    const primaryPattern =
      analysis.grammarPoints.map((g) => g.pattern).join(' · ') || 'รูปประโยคมังงะ';
    const explanation = analysis.grammarPoints
      .map((g) => `${g.pattern} (${g.title}): ${g.explanation}`)
      .join('\n');

    await onSaveNote({
      sourceSentence: analysis.sourceSentence || sentence,
      translatedSentence: analysis.translatedSentence,
      sourceLang,
      grammarPattern: primaryPattern.slice(0, 200),
      explanation: (explanation || analysis.mangaNuance).slice(0, 1500),
      politenessLevel: analysis.politenessLevel.slice(0, 80),
      mangaNuance: analysis.mangaNuance.slice(0, 600),
    });
    setJustSaved(true);
  };

  const filteredNotes = savedNotes.filter((n) => {
    const q = notebookQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      n.sourceSentence.toLowerCase().includes(q) ||
      n.translatedSentence.toLowerCase().includes(q) ||
      n.grammarPattern.toLowerCase().includes(q) ||
      n.explanation.toLowerCase().includes(q)
    );
  });

  const activeToken = analysis?.tokens[selectedTokenIdx] || analysis?.tokens[0] || null;

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 cols: Interactive Grammar Analyzer & Quiz */}
      <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-stone-950">แปลประโยคมังงะ & สอนไวยากรณ์เชิงลึก</h1>
          <p className="text-sm text-stone-600">
            แยกคำศัพท์ รูปย่อภาษาพูดสายโดจิน ระดับความสุภาพ และฝึกทบทวนด้วยแบบฝึกหัดสั้นทันที
          </p>
        </div>

        {/* Input Form */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <select
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value as SourceLang)}
                className="px-3 py-1.5 text-xs font-medium bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              >
                <option value="ja">ภาษาญี่ปุ่น (日本語)</option>
                <option value="ko">ภาษาเกาหลี (한국어)</option>
                <option value="zh">ภาษาจีน (中文)</option>
                <option value="en">ภาษาอังกฤษ (English)</option>
              </select>
              <span className="text-xs text-stone-400">→</span>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value as TargetLang)}
                className="px-3 py-1.5 text-xs font-medium bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              >
                <option value="th">แปลและสอนเป็นภาษาไทย</option>
                <option value="en">Translate & teach in English</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => handleAnalyze()}
              disabled={loading || !sentence.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#B03240] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  กำลังวิเคราะห์ไวยากรณ์...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  แปลและสอนไวยากรณ์
                </>
              )}
            </button>
          </div>

          <textarea
            rows={3}
            value={sentence}
            onChange={(e) => setSentence(e.target.value)}
            placeholder="วางประโยคจากโดจินหรือมังงะที่อยากแปลและเข้าใจไวยากรณ์..."
            className="w-full px-3.5 py-2.5 text-base bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-[#C83E4D] resize-y"
          />

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-stone-500 mr-1">ตัวอย่างประโยคโดจิน:</span>
            {DOUJIN_EXAMPLE_LINES.map((ex, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setSentence(ex.text);
                  setSourceLang(ex.lang);
                  void handleAnalyze(ex.text, ex.lang);
                }}
                className="px-2.5 py-1 text-xs text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-md transition-colors whitespace-nowrap"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
            {error}
          </div>
        )}

        {/* Analysis Result */}
        {analysis && (
          <div className="space-y-6 pt-4 border-t border-stone-200">
            {/* Translation & Nuance */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-lg font-bold text-stone-950">{analysis.translatedSentence}</div>
                <div className="text-xs text-stone-500 flex flex-wrap items-center gap-2">
                  <span>{analysis.reading}</span>
                  <span aria-hidden="true">·</span>
                  <span>ระดับภาษา: {analysis.politenessLevel}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSaveAnalysis}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-stone-200 hover:border-stone-300 rounded-lg text-stone-800 whitespace-nowrap shrink-0"
              >
                {justSaved ? (
                  <>
                    <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700" />
                    บันทึกเข้าสมุดแล้ว
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    บันทึกเข้าสมุดไวยากรณ์
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#FAF9F6] p-4 rounded-lg border border-stone-200/80">
              <div>
                <div className="font-semibold text-stone-800 mb-1">แปลตรงตัวตามไวยากรณ์</div>
                <p className="text-stone-600 leading-relaxed">{analysis.literalTranslation}</p>
              </div>
              <div>
                <div className="font-semibold text-stone-800 mb-1">ทำไมมังงะถึงใช้สำนวนนี้</div>
                <p className="text-stone-600 leading-relaxed">{analysis.mangaNuance}</p>
              </div>
            </div>

            {/* Interactive Token Explorer */}
            {analysis.tokens.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-stone-900">
                  เจาะลึกคำศัพท์และคำช่วยทีละคำ
                </h2>
                <div className="flex flex-wrap gap-2">
                  {analysis.tokens.map((tok, idx) => (
                    <button
                      key={`${tok.surface}-${idx}`}
                      type="button"
                      onClick={() => setSelectedTokenIdx(idx)}
                      className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                        idx === selectedTokenIdx
                          ? 'border-[#C83E4D] bg-rose-50/60 text-stone-950'
                          : 'border-stone-200 bg-white text-stone-800 hover:border-stone-300'
                      }`}
                    >
                      <div className="text-sm font-semibold">{tok.surface}</div>
                      <div className="text-[11px] text-stone-500 mt-0.5">{tok.meaning}</div>
                    </button>
                  ))}
                </div>

                {activeToken && (
                  <div className="p-4 border border-stone-200 rounded-lg bg-[#FAF9F6] text-xs space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-semibold text-stone-950">{activeToken.surface}</span>
                      <span className="font-mono-num text-stone-500">
                        {activeToken.reading} · {activeToken.romaji}
                      </span>
                    </div>
                    <div className="text-stone-600">
                      ชนิดคำ: <strong className="text-stone-900">{activeToken.partOfSpeech}</strong>
                      <span aria-hidden="true" className="mx-2 text-stone-300">·</span>
                      รูปพจนานุกรม: <strong className="text-stone-900">{activeToken.baseForm}</strong>
                    </div>
                    <p className="text-stone-800 leading-relaxed pt-1">{activeToken.grammarRole}</p>
                  </div>
                )}
              </div>
            )}

            {/* Grammar Points */}
            {analysis.grammarPoints.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-stone-900">ไวยากรณ์สำคัญในประโยคนี้</h2>
                <div className="divide-y divide-stone-200 border-t border-stone-200">
                  {analysis.grammarPoints.map((gp, idx) => (
                    <div key={idx} className="py-3.5 space-y-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-[#C83E4D]">{gp.pattern}</span>
                        <span className="text-xs font-medium text-stone-800">{gp.title}</span>
                      </div>
                      <p className="text-xs text-stone-700 leading-relaxed">{gp.explanation}</p>
                      <p className="text-xs text-stone-500">
                        เปรียบเทียบระดับภาษา: {gp.casualVsPolite}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Interactive Mini Comprehension Quiz */}
            {analysis.quiz && analysis.quiz.options.length > 0 && (
              <div className="pt-4 border-t border-stone-200 space-y-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#C83E4D]" />
                  <h2 className="text-sm font-semibold text-stone-900">แบบฝึกหัดทบทวนความเข้าใจ</h2>
                </div>
                <p className="text-sm text-stone-800">{analysis.quiz.question}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {analysis.quiz.options.map((opt, idx) => {
                    const answered = selectedQuizOption !== null;
                    const isPicked = selectedQuizOption === idx;
                    const isRight = idx === analysis.quiz!.correctIndex;
                    let cls = 'border-stone-200 bg-white text-stone-800 hover:border-stone-400';
                    if (answered) {
                      if (isRight) cls = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-medium';
                      else if (isPicked) cls = 'border-rose-600 bg-rose-50 text-rose-950';
                      else cls = 'border-stone-200 bg-stone-50 text-stone-400';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedQuizOption(idx)}
                        className={`px-3.5 py-2.5 text-left text-xs border rounded-lg transition-colors flex items-center justify-between gap-2 ${cls}`}
                      >
                        <span>{opt}</span>
                        {answered && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                        {answered && isPicked && !isRight && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {selectedQuizOption !== null && (
                  <p className="text-xs text-stone-700 bg-[#FAF9F6] border border-stone-200 rounded-lg p-3 leading-relaxed">
                    {selectedQuizOption === analysis.quiz.correctIndex ? 'ถูกต้อง! ' : 'เฉลย: '}
                    {analysis.quiz.explanation}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right 5 cols: Personal Saved Grammar Notebook */}
      <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-950">สมุดบันทึกไวยากรณ์ของคุณ</h2>
            <p className="text-xs text-stone-500 mt-0.5 font-mono-num">
              {savedNotes.length} บทเรียนที่บันทึกไว้
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={notebookQuery}
            onChange={(e) => setNotebookQuery(e.target.value)}
            placeholder="ค้นหาไวยากรณ์หรือประโยคที่บันทึกไว้..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
          />
        </div>

        {filteredNotes.length === 0 ? (
          <div className="py-10 text-center space-y-2 border-t border-stone-100">
            <p className="text-sm font-medium text-stone-700">ยังไม่มีบันทึกไวยากรณ์</p>
            <p className="text-xs text-stone-500 leading-relaxed">
              คลิกปุ่ม "เก็บเข้าสมุด" จากช่องคำพูดในสตูดิโอ หรือจากผลวิเคราะห์ด้านซ้ายเพื่อสะสมคลังความรู้ไวยากรณ์ของคุณ
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-200 border-t border-stone-200 max-h-[680px] overflow-y-auto">
            {filteredNotes.map((note) => (
              <div key={note.id} className="py-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-stone-950">{note.sourceSentence}</div>
                    <div className="text-xs text-stone-600 mt-0.5">{note.translatedSentence}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    className="p-1 text-stone-400 hover:text-rose-700 transition-colors shrink-0"
                    aria-label="ลบบันทึกไวยากรณ์"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-xs text-stone-500 flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-[#C83E4D]">{note.grammarPattern}</span>
                  {note.politenessLevel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{note.politenessLevel}</span>
                    </>
                  )}
                </div>

                <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-line">
                  {note.explanation}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
