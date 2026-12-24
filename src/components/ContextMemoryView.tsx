import React, { useEffect, useState } from 'react';
import { BookMarked, Plus, Save, Trash2, UserPlus } from 'lucide-react';
import {
  CharacterProfile,
  ContextProfile,
  ReadingOrder,
  SourceLang,
  TargetLang,
  TranslationTone,
} from '../types';

interface ContextMemoryViewProps {
  profiles: ContextProfile[];
  activeProfileId: string;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => Promise<void>;
  onUpdateProfile: (profile: ContextProfile) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onAddCharacter: (
    profileId: string,
    char: Omit<CharacterProfile, 'id' | 'ownerId' | 'profileId'>
  ) => Promise<void>;
  onDeleteCharacter: (profileId: string, characterId: string) => Promise<void>;
}

export function ContextMemoryView({
  profiles,
  activeProfileId,
  onSelectProfile,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onAddCharacter,
  onDeleteCharacter,
}: ContextMemoryViewProps) {
  const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const [draft, setDraft] = useState<ContextProfile>(activeProfile);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newChar, setNewChar] = useState({
    name: '',
    firstPerson: '',
    secondPerson: '',
    speechStyle: '',
  });

  useEffect(() => {
    if (activeProfile) {
      setDraft(activeProfile);
    }
  }, [activeProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  const handleAddChar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChar.name.trim()) return;
    await onAddCharacter(draft.id, newChar);
    setNewChar({ name: '', firstPerson: '', secondPerson: '', speechStyle: '' });
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 4 cols: Series / Project Profiles List */}
      <div className="lg:col-span-4 bg-white border border-stone-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-stone-950">โปรเจกต์ & ความจำบริบท</h1>
            <p className="text-xs text-stone-500 mt-0.5">เลือกเรื่องที่กำลังแปลเพื่อใช้กฎสรรพนามและน้ำเสียง</p>
          </div>
          <button
            type="button"
            onClick={onCreateProfile}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            เรื่องใหม่
          </button>
        </div>

        <div className="divide-y divide-stone-100 border-t border-stone-200">
          {profiles.map((p) => {
            const isActive = p.id === activeProfile.id;
            return (
              <div
                key={p.id}
                className={`py-3 px-2 -mx-2 rounded-lg transition-colors flex items-start justify-between gap-2 ${
                  isActive ? 'bg-rose-50/70' : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectProfile(p.id)}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <BookMarked
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-[#C83E4D]' : 'text-stone-400'
                      }`}
                    />
                    <span className="text-sm font-semibold text-stone-950 truncate">{p.title}</span>
                  </div>
                  <div className="text-[11px] text-stone-500 mt-1 pl-5.5 flex items-center gap-1.5 flex-wrap">
                    <span>{p.sourceLang.toUpperCase()} → {p.targetLang.toUpperCase()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.readingOrder === 'rtl' ? 'ขวา → ซ้าย' : 'ซ้าย → ขวา'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{p.characters.length} ตัวละคร</span>
                  </div>
                </button>

                {profiles.length > 1 && !p.id.startsWith('preset-') && (
                  <button
                    type="button"
                    onClick={() => onDeleteProfile(p.id)}
                    className="p-1 text-stone-400 hover:text-rose-700 shrink-0"
                    title="ลบโปรเจกต์"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right 8 cols: Context Settings + Character Speech Matrix + Dialogue Memory */}
      <div className="lg:col-span-8 space-y-6">
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-stone-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-stone-950">ตั้งค่าบริบทและการเรียงประโยคแบบมังงะ</h2>
              <p className="text-xs text-stone-500 mt-0.5">
                ข้อมูลนี้จะถูกแนบไปกับการอ่าน OCR และการแปลทุกหน้าในสตูดิโอโดยอัตโนมัติ
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C83E4D] hover:bg-[#B03240] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {savedNotice ? 'บันทึกเรียบร้อย' : 'บันทึกความจำบริบท'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="block space-y-1 md:col-span-2">
              <span className="font-medium text-stone-700">ชื่อเรื่อง / โปรเจกต์โดจิน</span>
              <input
                type="text"
                required
                maxLength={120}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-[#C83E4D]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-stone-700">ภาษาต้นฉบับ</span>
              <select
                value={draft.sourceLang}
                onChange={(e) => setDraft({ ...draft, sourceLang: e.target.value as SourceLang })}
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg"
              >
                <option value="ja">ญี่ปุ่น (มังงะ / โดจินชิ)</option>
                <option value="ko">เกาหลี (มันฮวา / เว็บตูน)</option>
                <option value="zh">จีน (มันฮัว)</option>
                <option value="en">อังกฤษ (คอมิกส์)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-stone-700">ภาษาปลายทาง</span>
              <select
                value={draft.targetLang}
                onChange={(e) => setDraft({ ...draft, targetLang: e.target.value as TargetLang })}
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg"
              >
                <option value="th">ภาษาไทย (Thai)</option>
                <option value="en">ภาษาอังกฤษ (English)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-stone-700">ทิศทางการเรียงช่องและประโยค</span>
              <select
                value={draft.readingOrder}
                onChange={(e) => setDraft({ ...draft, readingOrder: e.target.value as ReadingOrder })}
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg"
              >
                <option value="rtl">ขวาไปซ้าย (RTL — มังงะ/โดจินญี่ปุ่น)</option>
                <option value="ltr">ซ้ายไปขวา (LTR — เว็บตูน/มันฮวา/คอมิกส์)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-stone-700">โทนภาษาการแปลหลัก</span>
              <select
                value={draft.translationTone}
                onChange={(e) =>
                  setDraft({ ...draft, translationTone: e.target.value as TranslationTone })
                }
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg"
              >
                <option value="expressive_doujin">ภาษาโดจินมีชีวิตชีวา (ใส่อารมณ์และหางเสียงไทยลื่นไหล)</option>
                <option value="natural_casual">ภาษาพูดมังงะทั่วไป เป็นธรรมชาติ</option>
                <option value="dramatic_fantasy">แฟนตาซี / แอ็กชัน ดราม่าเข้มข้น</option>
                <option value="polite_literary">สุภาพ ละมุน สไตล์วรรณกรรม/โรแมนซ์</option>
                <option value="raw_slang">สแลงวัยรุ่น กวนประสาท จัดจ้าน</option>
              </select>
            </label>

            <label className="block space-y-1 md:col-span-2">
              <span className="font-medium text-stone-700">บริบทโลก ความสัมพันธ์ตัวละคร และแนวเรื่อง</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={draft.worldContext}
                onChange={(e) => setDraft({ ...draft, worldContext: e.target.value })}
                placeholder="เช่น ตัวละครหลักเป็นเพื่อนสมัยเด็กที่แอบชอบกัน บรรยากาศคอเมดี้รั้วโรงเรียน..."
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 resize-y"
              />
            </label>

            <label className="block space-y-1 md:col-span-2">
              <span className="font-medium text-stone-700">
                ความจำบทสนทนาจากหน้าก่อนหน้า (Continuity Memory)
              </span>
              <textarea
                rows={3}
                maxLength={2000}
                value={draft.recentDialogueContext}
                onChange={(e) => setDraft({ ...draft, recentDialogueContext: e.target.value })}
                placeholder="สรุปเหตุการณ์หรือมุกจากหน้าก่อนหน้า เพื่อให้คำแปลหน้าต่อไปลื่นไหลต่อเนื่อง..."
                className="w-full px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400 resize-y"
              />
            </label>
          </div>
        </form>

        {/* Character Speech & Pronoun Matrix */}
        <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-stone-950">
              โปรไฟล์สรรพนามและสไตล์การพูดของตัวละคร
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              ล็อกคำแทนตัว (เช่น 俺 → ฉัน/ข้า, あたし → หนู) และบุคลิกการพูด เพื่อให้คำแปลไม่หลุดคาแรกเตอร์
            </p>
          </div>

          {activeProfile.characters.length > 0 && (
            <div className="divide-y divide-stone-100 border-t border-stone-200">
              {activeProfile.characters.map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-stone-950">{c.name}</div>
                    <div className="text-stone-600 flex flex-wrap items-center gap-2">
                      <span>บุรุษที่ 1: <strong className="text-stone-900">{c.firstPerson || '-'}</strong></span>
                      <span aria-hidden="true" className="text-stone-300">·</span>
                      <span>บุรุษที่ 2: <strong className="text-stone-900">{c.secondPerson || '-'}</strong></span>
                    </div>
                    {c.speechStyle && <p className="text-stone-600">{c.speechStyle}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCharacter(activeProfile.id, c.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-700 shrink-0"
                    title="ลบตัวละคร"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add Character Form */}
          <form onSubmit={handleAddChar} className="pt-4 border-t border-stone-200 space-y-3 text-xs">
            <div className="font-medium text-stone-800">เพิ่มตัวละครใหม่ในโปรเจกต์นี้</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                maxLength={80}
                value={newChar.name}
                onChange={(e) => setNewChar({ ...newChar, name: e.target.value })}
                placeholder="ชื่อตัวละคร (เช่น มิกะ)"
                className="px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-[#C83E4D]"
              />
              <input
                type="text"
                maxLength={60}
                value={newChar.firstPerson}
                onChange={(e) => setNewChar({ ...newChar, firstPerson: e.target.value })}
                placeholder="บุรุษที่ 1 (เช่น 俺 → ฉัน)"
                className="px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              />
              <input
                type="text"
                maxLength={60}
                value={newChar.secondPerson}
                onChange={(e) => setNewChar({ ...newChar, secondPerson: e.target.value })}
                placeholder="บุรุษที่ 2 (เช่น 先輩 → รุ่นพี่)"
                className="px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              />
            </div>
            <div className="flex gap-2.5">
              <input
                type="text"
                maxLength={300}
                value={newChar.speechStyle}
                onChange={(e) => setNewChar({ ...newChar, speechStyle: e.target.value })}
                placeholder="สไตล์การพูด (เช่น ซึนเดเระ พูดห้วน ชอบลงท้ายด้วย 〜นะยะ)"
                className="flex-1 px-3 py-2 bg-[#FAF9F6] border border-stone-200 rounded-lg focus:outline-none focus:border-stone-400"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                เพิ่มตัวละคร
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
