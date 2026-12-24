import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { GlossaryCategory, GlossaryTerm, SourceLang } from '../types';

interface GlossaryDatabaseViewProps {
  terms: GlossaryTerm[];
  onAddTerm: (term: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'>) => Promise<void>;
  onUpdateTerm: (id: string, term: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'>) => Promise<void>;
  onDeleteTerm: (id: string) => Promise<void>;
}

const CATEGORY_META: { id: GlossaryCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'sfx', label: 'SFX เสียงประกอบ' },
  { id: 'honorific', label: 'คำเรียก / Honorifics' },
  { id: 'slang', label: 'สแลงโดจิน' },
  { id: 'trope', label: 'Tropes / แนวเรื่อง' },
  { id: 'speech_style', label: 'หางเสียง & สไตล์พูด' },
  { id: 'idiom', label: 'สำนวนมังงะ' },
  { id: 'character', label: 'ศัพท์เฉพาะเรื่อง' },
];

const CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  sfx: 'SFX เสียงประกอบ',
  honorific: 'คำเรียก',
  slang: 'สแลงโดจิน',
  trope: 'Trope สายโดจิน',
  speech_style: 'หางเสียง',
  idiom: 'สำนวนมังงะ',
  character: 'ศัพท์เฉพาะเรื่อง',
};

const EMPTY_FORM: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'> = {
  sourceTerm: '',
  reading: '',
  targetTranslation: '',
  category: 'slang',
  sourceLang: 'ja',
  nuanceNote: '',
  exampleJp: '',
};

export function GlossaryDatabaseView({
  terms,
  onAddTerm,
  onUpdateTerm,
  onDeleteTerm,
}: GlossaryDatabaseViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<GlossaryCategory | 'all'>('all');
  const [onlyCustom, setOnlyCustom] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const filteredTerms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return terms.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (onlyCustom && t.isBuiltIn) return false;
      if (!q) return true;
      return (
        t.sourceTerm.toLowerCase().includes(q) ||
        t.reading.toLowerCase().includes(q) ||
        t.targetTranslation.toLowerCase().includes(q) ||
        t.nuanceNote.toLowerCase().includes(q)
      );
    });
  }, [terms, searchQuery, categoryFilter, onlyCustom]);

  const customCount = terms.filter((t) => !t.isBuiltIn).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.sourceTerm.trim() || !form.targetTranslation.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await onUpdateTerm(editingId, form);
      } else {
        await onAddTerm(form);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (term: GlossaryTerm) => {
    if (term.isBuiltIn) {
      // Fork a built-in term as a user override
      setEditingId(null);
      setForm({
        sourceTerm: term.sourceTerm,
        reading: term.reading,
        targetTranslation: term.targetTranslation,
        category: term.category,
        sourceLang: term.sourceLang,
        nuanceNote: term.nuanceNote,
        exampleJp: term.exampleJp,
      });
    } else {
      setEditingId(term.id);
      setForm({
        sourceTerm: term.sourceTerm,
        reading: term.reading,
        targetTranslation: term.targetTranslation,
        category: term.category,
        sourceLang: term.sourceLang,
        nuanceNote: term.nuanceNote,
        exampleJp: term.exampleJp,
      });
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 8 cols: Searchable Doujin Terminology Table */}
      <div className="lg:col-span-8 bg-white border border-stone-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-stone-200 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 className="text-xl font-bold text-stone-950">ฐานข้อมูลคำศัพท์เฉพาะทางสายโดจิน & มังงะ</h1>
              <p className="text-xs text-stone-500 mt-1">
                ทุกคำในคลังนี้จะถูกส่งเข้าบริบทของ AI โดยอัตโนมัติ เพื่อให้การแปล SFX คำเรียก และสแลงสม่ำเสมอทั้งเรื่อง
              </p>
            </div>
            <div className="text-xs text-stone-500 font-mono-num">
              ทั้งหมด {terms.length} คำ · ศัพท์ที่คุณเพิ่ม {customCount} คำ
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาคำต้นฉบับ คำอ่าน คำแปล หรือหมายเหตุ..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyCustom((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                onlyCustom
                  ? 'border-[#C83E4D] bg-rose-50 text-[#C83E4D]'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
              }`}
            >
              เฉพาะคำศัพท์ของฉัน ({customCount})
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {CATEGORY_META.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat.id
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:text-stone-950'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* High-Density Clean Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 bg-[#FAF9F6] text-xs font-medium text-stone-500">
                <th className="py-2.5 px-4">คำต้นฉบับ / คำอ่าน</th>
                <th className="py-2.5 px-4">คำแปลแนะนำ</th>
                <th className="py-2.5 px-4">หมวด & หมายเหตุการใช้งาน</th>
                <th className="py-2.5 px-4 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {filteredTerms.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-stone-500">
                    ไม่พบคำศัพท์ที่ตรงกับเงื่อนไขการค้นหา
                  </td>
                </tr>
              ) : (
                filteredTerms.map((term) => (
                  <tr key={term.id} className="hover:bg-[#FAF9F6] transition-colors align-top">
                    <td className="py-3 px-4 min-w-[155px]">
                      <div className="text-sm font-semibold text-stone-950">{term.sourceTerm}</div>
                      {term.reading && (
                        <div className="text-[11px] text-stone-500 mt-0.5">{term.reading}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 min-w-[150px]">
                      <div className="text-sm font-medium text-[#C83E4D]">{term.targetTranslation}</div>
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        {term.isBuiltIn ? 'คลังมาตรฐาน' : 'กำหนดเอง'} · {term.sourceLang.toUpperCase()}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[340px]">
                      <div className="text-[11px] font-medium text-stone-500 mb-0.5">
                        {CATEGORY_LABELS[term.category]}
                      </div>
                      <p className="text-stone-700 leading-relaxed">{term.nuanceNote || '-'}</p>
                      {term.exampleJp && (
                        <p className="text-[11px] text-stone-500 mt-1">ตัวอย่าง: {term.exampleJp}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startEdit(term)}
                        className="p-1.5 text-stone-500 hover:text-stone-950 transition-colors"
                        title={term.isBuiltIn ? 'คัดลอกไปปรับคำแปลเฉพาะของคุณ' : 'แก้ไขคำศัพท์'}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {!term.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => onDeleteTerm(term.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-700 transition-colors ml-1"
                          title="ลบคำศัพท์"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right 4 cols: Add / Edit Custom Doujin Term Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-5 space-y-4 sticky top-20"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-950">
            {editingId ? 'แก้ไขคำศัพท์ในคลัง' : 'เพิ่มคำศัพท์เฉพาะทางใหม่'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs text-stone-500 hover:text-stone-900 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              ยกเลิก
            </button>
          )}
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="font-medium text-stone-700">คำต้นฉบับ (เช่น ドキドキ, 推し, ชื่อท่า/ตัวละคร) *</span>
            <input
              type="text"
              required
              maxLength={120}
              value={form.sourceTerm}
              onChange={(e) => setForm({ ...form, sourceTerm: e.target.value })}
              placeholder="เช่น 尊い"
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-[#C83E4D]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-stone-700">คำอ่าน / ฟุริงานะ</span>
            <input
              type="text"
              maxLength={120}
              value={form.reading}
              onChange={(e) => setForm({ ...form, reading: e.target.value })}
              placeholder="เช่น とうとい (toutoi)"
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-stone-700">คำแปลภาษาไทยที่ต้องการให้ระบบใช้ *</span>
            <input
              type="text"
              required
              maxLength={200}
              value={form.targetTranslation}
              onChange={(e) => setForm({ ...form, targetTranslation: e.target.value })}
              placeholder="เช่น ล้ำค่าจนใจเจ็บ / ดีงามเกินต้าน"
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg focus:outline-none focus:border-[#C83E4D]"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="font-medium text-stone-700">หมวดหมู่</span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as GlossaryCategory })}
                className="w-full px-2.5 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              >
                {CATEGORY_META.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-stone-700">ภาษาต้นฉบับ</span>
              <select
                value={form.sourceLang}
                onChange={(e) => setForm({ ...form, sourceLang: e.target.value as SourceLang })}
                className="w-full px-2.5 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              >
                <option value="ja">ญี่ปุ่น (JA)</option>
                <option value="ko">เกาหลี (KO)</option>
                <option value="zh">จีน (ZH)</option>
                <option value="en">อังกฤษ (EN)</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-medium text-stone-700">หมายเหตุบริบท / น้ำเสียง</span>
            <textarea
              rows={3}
              maxLength={500}
              value={form.nuanceNote}
              onChange={(e) => setForm({ ...form, nuanceNote: e.target.value })}
              placeholder="อธิบายว่าคำนี้ควรใช้ในจังหวะไหน หรืออารมณ์แบบใด..."
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 resize-y"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-stone-700">ตัวอย่างประโยคในมังงะ</span>
            <input
              type="text"
              maxLength={300}
              value={form.exampleJp}
              onChange={(e) => setForm({ ...form, exampleJp: e.target.value })}
              placeholder="เช่น この二人、尊すぎる！"
              className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#B03240] disabled:opacity-50 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          {editingId ? 'บันทึกการแก้ไขคำศัพท์' : 'เพิ่มลงฐานข้อมูลคำศัพท์โดจิน'}
        </button>
      </form>
    </div>
  );
}
