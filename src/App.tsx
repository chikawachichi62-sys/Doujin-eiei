import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { LogIn, LogOut } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createCharacterDoc,
  createContextProfileDoc,
  createGlossaryTermDoc,
  createGrammarNoteDoc,
  deleteCharacterDoc,
  deleteContextProfileDoc,
  deleteGlossaryTermDoc,
  deleteGrammarNoteDoc,
  fetchUserContextProfiles,
  fetchUserGlossaryTerms,
  fetchUserGrammarNotes,
  makeSafeDocId,
  updateContextProfileDoc,
  updateGlossaryTermDoc,
} from './lib/firestoreStore';
import {
  BUILTIN_DOUJIN_GLOSSARY,
  DEFAULT_CONTEXT_PROFILES,
  SAMPLE_MANGA_PAGES,
} from './data/doujinGlossarySeed';
import {
  BubbleStyle,
  CharacterProfile,
  ContextProfile,
  GlossaryTerm,
  MangaBubble,
  SavedGrammarNote,
  TranslationTone,
} from './types';
import { defaultStyleForBubbleType } from './lib/bubblePresets';
import {
  imageUrlToBase64,
  retranslateSingleBubble,
  runMangaOcrTranslate,
} from './lib/api';
import { exportTypesetMangaPng } from './lib/exportCanvas';
import { MangaCanvas } from './components/MangaCanvas';
import { StudioInspector } from './components/StudioInspector';
import { GrammarTutorView } from './components/GrammarTutorView';
import { GlossaryDatabaseView } from './components/GlossaryDatabaseView';
import { ContextMemoryView } from './components/ContextMemoryView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type AppTab = 'studio' | 'grammar' | 'glossary' | 'context';

const LOCAL_STORAGE_KEYS = {
  glossary: 'komalex_custom_glossary_v1',
  profiles: 'komalex_custom_profiles_v1',
  notes: 'komalex_grammar_notes_v1',
};

const INITIAL_SAMPLE_BUBBLES: MangaBubble[] = [
  {
    id: 'starter-bubble-1',
    order: 1,
    x: 772,
    y: 325,
    width: 138,
    height: 175,
    bubbleType: 'speech',
    speaker: 'ฮารุนะ (รุ่นน้อง)',
    originalText: 'もう、先輩ったら…',
    reading: 'もう、せんぱいったら… (mou, senpai ttara...)',
    translatedText: 'โธ่ รุ่นพี่นี่ละก็…',
    matchedTerms: ['先輩 → รุ่นพี่', '〜ったら → 〜นี่ละก็'],
    style: {
      ...defaultStyleForBubbleType('speech', 138, 175),
      fontSize: 16,
    },
    grammar: {
      literalTranslation: 'พอแล้ว ถ้ารุ่นพี่ล่ะก็…',
      naturalTranslation: 'โธ่ รุ่นพี่นี่ละก็…',
      politenessLevel: 'กันเอง / สนิทสนม (Casual affectionate)',
      mangaNuance:
        'ใช้บ่นเชิงเอ็นดูเวลาอีกฝ่ายทำตัวซุ่มซ่ามหรือขี้ลืม ไม่ได้โกรธจริงจัง เป็นประโยคเอกลักษณ์ของรุ่นน้องที่สนิทกับรุ่นพี่ในมังงะสายคอเมดี้',
      tokens: [
        {
          surface: 'もう',
          reading: 'もう',
          romaji: 'mou',
          partOfSpeech: 'คำอุทาน (Interjection)',
          baseForm: 'もう',
          meaning: 'โธ่ / ให้ตายสิ',
          grammarRole: 'คำอุทานเปิดประโยคแสดงอารมณ์เหนื่อยใจหรือเขินนิดๆ',
        },
        {
          surface: '先輩',
          reading: 'せんぱい',
          romaji: 'senpai',
          partOfSpeech: 'คำนาม (Noun)',
          baseForm: '先輩',
          meaning: 'รุ่นพี่',
          grammarRole: 'คำเรียกตัวละครที่มีอาวุโสกว่าในโรงเรียนหรือชมรม',
        },
        {
          surface: 'ったら',
          reading: 'ったら',
          romaji: 'ttara',
          partOfSpeech: 'คำช่วยท้ายคำนาม (Colloquial Particle)',
          baseForm: 'と言ったら',
          meaning: '〜นี่ละก็ / 〜เนี่ยนะ',
          grammarRole:
            'รูปย่อภาษาพูดของ と言ったら ใช้เน้นหัวข้อด้วยอารมณ์เอ็นดูปนอ่อนใจ โดยละส่วนท้ายของประโยคไว้ให้เข้าใจกันเอง',
        },
      ],
      grammarPoints: [
        {
          pattern: '[คำนาม/ชื่อคน] + ったら',
          title: 'การบ่นเชิงเอ็นดูแบบสนิทสนม',
          explanation:
            'ย่อมาจาก と言ったら มักใช้กับคนที่สนิทมาก เช่น เพื่อน คนรัก หรือรุ่นพี่ เพื่อสื่อว่า "คนนี้เนี่ยทำตัวแบบนี้อีกแล้วนะ"',
          casualVsPolite: 'ภาษาพูดกันเอง (มักพบในตัวละครหญิงหรือแนวคอเมดี้/โรแมนซ์)',
        },
      ],
    },
  },
  {
    id: 'starter-bubble-2',
    order: 2,
    x: 374,
    y: 300,
    width: 84,
    height: 185,
    bubbleType: 'shout',
    speaker: 'เร็น (รุ่นพี่)',
    originalText: 'えっ、マジで！？',
    reading: 'えっ、まじで！？ (e, maji de!?)',
    translatedText: 'เอ๊ะ จริงดิ!?',
    matchedTerms: ['マジで → จริงดิ'],
    style: {
      ...defaultStyleForBubbleType('shout', 84, 185),
      fontSize: 16,
      rotation: 0,
    },
    grammar: {
      literalTranslation: 'เอ๊ะ อย่างจริงจังเหรอ!?',
      naturalTranslation: 'เอ๊ะ จริงดิ!?',
      politenessLevel: 'สแลงวัยรุ่น / กันเองมาก (Casual Slang)',
      mangaNuance:
        'ตอบรับแบบตกใจสุดขีดเมื่อเพิ่งนึกขึ้นได้ถึงเดดไลน์ การใช้ "จริงดิ!?" ให้จังหวะเร็วและตรงอารมณ์มังงะกว่า "จริงจังหรือครับ"',
      tokens: [
        {
          surface: 'えっ',
          reading: 'えっ',
          romaji: 'e',
          partOfSpeech: 'คำอุทาน (Interjection)',
          baseForm: 'え',
          meaning: 'เอ๊ะ! / หา!',
          grammarRole: 'เสียงอุทานตกใจสั้นๆ โดยมี っ ช่วยหยุดเสียงให้ดูชะงักกะทันหัน',
        },
        {
          surface: 'マジ',
          reading: 'まじ',
          romaji: 'maji',
          partOfSpeech: 'คำนาม/สแลง (Slang)',
          baseForm: '真面目 (まじめ)',
          meaning: 'จริงจัง / ของจริง',
          grammarRole: 'กร่อนเสียงมาจากคำว่า 真面目 (majime) กลายเป็นคำสแลงวัยรุ่น',
        },
        {
          surface: 'で',
          reading: 'で',
          romaji: 'de',
          partOfSpeech: 'คำช่วย (Particle)',
          baseForm: 'で',
          meaning: 'ด้วย / อย่าง〜',
          grammarRole: 'ทำให้ マジ ทำหน้าที่ขยายกริยาที่ละไว้ในฐานที่เข้าใจ (マジで言ってるの？)',
        },
      ],
      grammarPoints: [
        {
          pattern: 'マジで！？',
          title: 'คำสแลงถามย้ำความตกใจ',
          explanation:
            'มาจาก 真面目で (อย่างจริงจัง) ถูกย่อใช้เป็นคำถามสั้นๆ ว่า "จริงเหรอ/พูดจริงดิ" ในโดจินและมังงะวัยรุ่นใช้แทน 本当に บ่อยมาก',
          casualVsPolite: 'กันเองมาก (รูปสุภาพคือ 本当ですか？)',
        },
      ],
    },
  },
  {
    id: 'starter-bubble-3',
    order: 3,
    x: 444,
    y: 615,
    width: 170,
    height: 125,
    bubbleType: 'speech',
    speaker: 'ฮารุนะ (รุ่นน้อง)',
    originalText: '締め切り明日なんだからねっ！',
    reading: 'しめきり あしたなんだからねっ！ (shimekiri ashita nanda kara ne!)',
    translatedText: 'เดดไลน์ส่งงาน\nพรุ่งนี้แล้วนะจะบอกให้!',
    matchedTerms: ['締め切り → เดดไลน์ส่งงาน', '〜んだからねっ → 〜นะจะบอกให้!'],
    style: {
      ...defaultStyleForBubbleType('speech', 170, 125),
      fontSize: 15,
    },
    grammar: {
      literalTranslation: 'วันปิดรับต้นฉบับคือวันพรุ่งนี้เพราะฉะนั้นนะ!',
      naturalTranslation: 'เดดไลน์ส่งงานพรุ่งนี้แล้วนะจะบอกให้!',
      politenessLevel: 'กันเอง / ย้ำเตือนขี้เล่น (Emphatic Casual)',
      mangaNuance:
        'ประโยคเน้นย้ำเหตุผลปนหยอกล้อ ใส่ っ หลัง ね เพื่อสื่อถึงน้ำเสียงกระชับ มั่นใจ และเร่งให้รุ่นพี่รีบลงมือทำ',
      tokens: [
        {
          surface: '締め切り',
          reading: 'しめきり',
          romaji: 'shimekiri',
          partOfSpeech: 'คำนาม (Noun)',
          baseForm: '締め切り',
          meaning: 'เดดไลน์ / กำหนดส่งต้นฉบับ',
          grammarRole: 'หัวข้อหลักของประโยค (ละคำช่วย は ในภาษาพูด)',
        },
        {
          surface: '明日',
          reading: 'あした',
          romaji: 'ashita',
          partOfSpeech: 'คำนามบอกเวลา (Time Noun)',
          baseForm: '明日',
          meaning: 'พรุ่งนี้',
          grammarRole: 'ภาคแสดงบอกเวลาของเดดไลน์',
        },
        {
          surface: 'なんだ',
          reading: 'なんだ',
          romaji: 'nanda',
          partOfSpeech: 'รูปอธิบาย (Explanatory)',
          baseForm: 'なのだ',
          meaning: 'ก็มันเป็น〜ไงล่ะ',
          grammarRole: 'รูปย่อภาษาพูดของ なのだ ใช้ย้ำข้อเท็จจริงที่ผู้ฟังควรรู้',
        },
        {
          surface: 'からねっ',
          reading: 'からねっ',
          romaji: 'kara ne',
          partOfSpeech: 'คำช่วยท้ายประโยค (Sentence-final Particle)',
          baseForm: 'からね',
          meaning: 'นะจะบอกให้! / อย่าลืมนะ!',
          grammarRole: 'รวม から (เพราะฉะนั้น/เตือนไว้ก่อน) + ねっ (ย้ำน้ำเสียงกระชับ)',
        },
      ],
      grammarPoints: [
        {
          pattern: '[คำนาม] + なんだからねっ',
          title: 'การย้ำเตือนข้อเท็จจริงแบบภาษาพูดมังงะ',
          explanation:
            'ประกอบจาก なのだ (เน้นอธิบาย) + から (บอกเหตุผล/เตือน) + ねっ (ขอการรับรู้ด้วยน้ำเสียงหนักแน่น) ใช้บ่อยมากในฉากเตือนเพื่อนหรือตัวละครสายซึนเดเระ',
          casualVsPolite: 'กันเอง (รูปสุภาพคือ 明日なんですよ / 明日ですからね)',
        },
      ],
    },
  },
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Persistent Data States
  const [customTerms, setCustomTerms] = useState<GlossaryTerm[]>(() =>
    readLocalJson<GlossaryTerm[]>(LOCAL_STORAGE_KEYS.glossary, [])
  );
  const [userProfiles, setUserProfiles] = useState<ContextProfile[]>(() =>
    readLocalJson<ContextProfile[]>(LOCAL_STORAGE_KEYS.profiles, [])
  );
  const [savedNotes, setSavedNotes] = useState<SavedGrammarNote[]>(() =>
    readLocalJson<SavedGrammarNote[]>(LOCAL_STORAGE_KEYS.notes, [])
  );

  // Merge built-in curated glossary with user's custom entries (custom overrides first)
  const allGlossaryTerms = useMemo(
    () => [...customTerms, ...BUILTIN_DOUJIN_GLOSSARY],
    [customTerms]
  );

  // Merge user profiles with starter presets
  const allProfiles = useMemo(() => {
    const map = new Map<string, ContextProfile>();
    for (const p of DEFAULT_CONTEXT_PROFILES) map.set(p.id, p);
    for (const p of userProfiles) map.set(p.id, p);
    return Array.from(map.values());
  }, [userProfiles]);

  const [activeProfileId, setActiveProfileId] = useState<string>(DEFAULT_CONTEXT_PROFILES[0].id);
  const activeProfile = useMemo(
    () => allProfiles.find((p) => p.id === activeProfileId) || allProfiles[0],
    [allProfiles, activeProfileId]
  );

  // Manga Studio Canvas State
  const [imageSrc, setImageSrc] = useState<string>(SAMPLE_MANGA_PAGES[0].imageUrl);
  const [imageLabel, setImageLabel] = useState<string>(SAMPLE_MANGA_PAGES[0].title);
  const [uploadedBase64, setUploadedBase64] = useState<{ base64: string; mimeType: string } | null>(null);
  const [bubbles, setBubbles] = useState<MangaBubble[]>(INITIAL_SAMPLE_BUBBLES);
  const [selectedBubbleId, setSelectedBubbleId] = useState<string | null>(INITIAL_SAMPLE_BUBBLES[0].id);
  const [pageSummary, setPageSummary] = useState<string>(
    'รุ่นน้องฮารุนะเตือนรุ่นพี่เร็นว่าเดดไลน์ส่งต้นฉบับโดจินคือวันพรุ่งนี้แล้ว ทำเอาเร็นตกใจสุดขีด'
  );
  const [isScanning, setIsScanning] = useState(false);
  const [isRetranslating, setIsRetranslating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Sync localStorage when guest
  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_STORAGE_KEYS.glossary, JSON.stringify(customTerms));
    }
  }, [customTerms, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_STORAGE_KEYS.profiles, JSON.stringify(userProfiles));
    }
  }, [userProfiles, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LOCAL_STORAGE_KEYS.notes, JSON.stringify(savedNotes));
    }
  }, [savedNotes, user]);

  // Firebase Auth Subscription
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load User Data from Firestore once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    async function loadCloudData(uid: string) {
      try {
        const [terms, profiles, notes] = await Promise.all([
          fetchUserGlossaryTerms(uid),
          fetchUserContextProfiles(uid),
          fetchUserGrammarNotes(uid),
        ]);
        if (cancelled) return;
        setCustomTerms(terms);
        setUserProfiles(profiles);
        setSavedNotes(notes);
        if (profiles.length > 0) {
          setActiveProfileId(profiles[0].id);
        }
      } catch (err) {
        console.error('Failed loading Firestore user data:', err);
      }
    }

    void loadCloudData(user.uid);
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('ไม่สามารถเข้าสู่ระบบ Google ได้ในขณะนี้');
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setCustomTerms(readLocalJson<GlossaryTerm[]>(LOCAL_STORAGE_KEYS.glossary, []));
    setUserProfiles(readLocalJson<ContextProfile[]>(LOCAL_STORAGE_KEYS.profiles, []));
    setSavedNotes(readLocalJson<SavedGrammarNote[]>(LOCAL_STORAGE_KEYS.notes, []));
  };

  // --- Manga Canvas Handlers ---
  const handleUploadFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setImageSrc(dataUrl);
      setImageLabel(file.name);
      setUploadedBase64({
        base64: dataUrl.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, ''),
        mimeType: file.type || 'image/jpeg',
      });
      setBubbles([]);
      setSelectedBubbleId(null);
      setPageSummary('');
      setScanError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sampleId: string) => {
    const sample = SAMPLE_MANGA_PAGES.find((s) => s.id === sampleId);
    if (!sample) return;
    setImageSrc(sample.imageUrl);
    setImageLabel(sample.title);
    setUploadedBase64(null);
    setScanError(null);
    if (allProfiles.some((p) => p.id === sample.profileId)) {
      setActiveProfileId(sample.profileId);
    }
    if (sample.id === 'sample-club') {
      setBubbles(INITIAL_SAMPLE_BUBBLES);
      setSelectedBubbleId(INITIAL_SAMPLE_BUBBLES[0].id);
      setPageSummary(
        'รุ่นน้องฮารุนะเตือนรุ่นพี่เร็นว่าเดดไลน์ส่งต้นฉบับโดจินคือวันพรุ่งนี้แล้ว ทำเอาเร็นตกใจสุดขีด'
      );
    } else {
      setBubbles([]);
      setSelectedBubbleId(null);
      setPageSummary('');
    }
  };

  const handleRunOcr = async () => {
    if (!imageSrc) return;
    setIsScanning(true);
    setScanError(null);
    try {
      const imgPayload = uploadedBase64 || (await imageUrlToBase64(imageSrc));
      const result = await runMangaOcrTranslate({
        imageBase64: imgPayload.base64,
        mimeType: imgPayload.mimeType,
        profile: activeProfile,
        glossaryTerms: allGlossaryTerms,
      });
      setBubbles(result.bubbles);
      setPageSummary(result.pageSummary);
      setSelectedBubbleId(result.bubbles[0]?.id ?? null);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'ไม่สามารถสแกน OCR ได้');
    } finally {
      setIsScanning(false);
    }
  };

  const handleUpdateBubbleBounds = useCallback(
    (id: string, bounds: { x: number; y: number; width: number; height: number }) => {
      setBubbles((prev) => prev.map((b) => (b.id === id ? { ...b, ...bounds } : b)));
    },
    []
  );

  const handleUpdateBubble = (id: string, patch: Partial<MangaBubble>) => {
    setBubbles((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const handleUpdateBubbleStyle = (id: string, stylePatch: Partial<BubbleStyle>) => {
    setBubbles((prev) =>
      prev.map((b) => (b.id === id ? { ...b, style: { ...b.style, ...stylePatch } } : b))
    );
  };

  const handleApplyStyleToAll = (style: BubbleStyle) => {
    setBubbles((prev) => prev.map((b) => ({ ...b, style: { ...style } })));
  };

  const handleAddManualBubble = (x: number, y: number) => {
    const newBubble: MangaBubble = {
      id: `manual_${Date.now()}`,
      order: bubbles.length + 1,
      x,
      y,
      width: 170,
      height: 140,
      bubbleType: 'speech',
      speaker: '',
      originalText: '',
      reading: '',
      translatedText: 'พิมพ์คำแปลที่นี่',
      matchedTerms: [],
      style: defaultStyleForBubbleType('speech', 170, 140),
    };
    setBubbles((prev) => [...prev, newBubble]);
    setSelectedBubbleId(newBubble.id);
  };

  const handleDeleteBubble = (id: string) => {
    setBubbles((prev) => {
      const next = prev.filter((b) => b.id !== id).map((b, i) => ({ ...b, order: i + 1 }));
      if (selectedBubbleId === id) {
        setSelectedBubbleId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleSortReadingOrder = () => {
    setBubbles((prev) => {
      const sorted = [...prev].sort((a, b) => {
        const rowA = Math.floor(a.y / 180);
        const rowB = Math.floor(b.y / 180);
        if (rowA !== rowB) return rowA - rowB;
        return activeProfile.readingOrder === 'rtl' ? b.x - a.x : a.x - b.x;
      });
      return sorted.map((item, idx) => ({ ...item, order: idx + 1 }));
    });
  };

  const handleRetranslateBubble = async (bubble: MangaBubble, toneOverride?: TranslationTone) => {
    if (!bubble.originalText.trim()) return;
    setIsRetranslating(true);
    setScanError(null);
    try {
      const res = await retranslateSingleBubble({
        originalText: bubble.originalText,
        speaker: bubble.speaker,
        toneOverride,
        profile: activeProfile,
        glossaryTerms: allGlossaryTerms,
        surroundingBubbles: bubbles.filter((b) => b.id !== bubble.id),
      });
      handleUpdateBubble(bubble.id, {
        reading: res.reading,
        translatedText: res.translatedText,
        matchedTerms: res.matchedTerms,
        grammar: res.grammar,
      });
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'ไม่สามารถแปลช่องคำพูดใหม่ได้');
    } finally {
      setIsRetranslating(false);
    }
  };

  const handleExportPng = async (stageWidth: number) => {
    if (!imageSrc) return;
    setIsExporting(true);
    setScanError(null);
    try {
      const safeName = imageLabel.replace(/[^a-zA-Z0-9ก-๙_-]/g, '_').slice(0, 40) || 'manga_page';
      await exportTypesetMangaPng(imageSrc, bubbles, stageWidth, `komalex_${safeName}.png`);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'ไม่สามารถส่งออกไฟล์ PNG ได้');
    } finally {
      setIsExporting(false);
    }
  };

  // --- Glossary CRUD ---
  const handleAddGlossaryTerm = async (term: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'>) => {
    if (user) {
      const created = await createGlossaryTermDoc(user.uid, term);
      setCustomTerms((prev) => [created, ...prev]);
    } else {
      const created: GlossaryTerm = {
        ...term,
        id: makeSafeDocId('local_term'),
        isBuiltIn: false,
      };
      setCustomTerms((prev) => [created, ...prev]);
    }
  };

  const handleUpdateGlossaryTerm = async (
    id: string,
    term: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'>
  ) => {
    if (user && !id.startsWith('local_')) {
      await updateGlossaryTermDoc(id, term);
    }
    setCustomTerms((prev) => prev.map((t) => (t.id === id ? { ...t, ...term } : t)));
  };

  const handleDeleteGlossaryTerm = async (id: string) => {
    if (user && !id.startsWith('local_')) {
      await deleteGlossaryTermDoc(id);
    }
    setCustomTerms((prev) => prev.filter((t) => t.id !== id));
  };

  // --- Context Profile & Character CRUD ---
  const handleCreateProfile = async () => {
    const baseData = {
      title: `โปรเจกต์โดจิน #${allProfiles.length + 1}`,
      sourceLang: 'ja' as const,
      targetLang: 'th' as const,
      readingOrder: 'rtl' as const,
      translationTone: 'expressive_doujin' as const,
      worldContext: '',
      recentDialogueContext: '',
    };
    if (user) {
      const created = await createContextProfileDoc(user.uid, baseData);
      setUserProfiles((prev) => [created, ...prev]);
      setActiveProfileId(created.id);
    } else {
      const created: ContextProfile = {
        ...baseData,
        id: makeSafeDocId('local_ctx'),
        characters: [],
      };
      setUserProfiles((prev) => [created, ...prev]);
      setActiveProfileId(created.id);
    }
  };

  const handleUpdateProfile = async (profile: ContextProfile) => {
    const payload = {
      title: profile.title,
      sourceLang: profile.sourceLang,
      targetLang: profile.targetLang,
      readingOrder: profile.readingOrder,
      translationTone: profile.translationTone,
      worldContext: profile.worldContext,
      recentDialogueContext: profile.recentDialogueContext,
    };

    if (user) {
      if (profile.id.startsWith('preset-') || profile.id.startsWith('local_')) {
        const created = await createContextProfileDoc(user.uid, payload);
        const createdChars: CharacterProfile[] = [];
        for (const c of profile.characters) {
          const savedChar = await createCharacterDoc(user.uid, created.id, {
            name: c.name,
            firstPerson: c.firstPerson,
            secondPerson: c.secondPerson,
            speechStyle: c.speechStyle,
          });
          createdChars.push(savedChar);
        }
        const fullProfile: ContextProfile = { ...created, characters: createdChars };
        setUserProfiles((prev) => [fullProfile, ...prev.filter((p) => p.id !== profile.id)]);
        setActiveProfileId(fullProfile.id);
      } else {
        await updateContextProfileDoc(profile.id, payload);
        setUserProfiles((prev) => prev.map((p) => (p.id === profile.id ? profile : p)));
      }
    } else {
      setUserProfiles((prev) => {
        const exists = prev.some((p) => p.id === profile.id);
        return exists ? prev.map((p) => (p.id === profile.id ? profile : p)) : [profile, ...prev];
      });
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (user && !id.startsWith('preset-') && !id.startsWith('local_')) {
      await deleteContextProfileDoc(id);
    }
    setUserProfiles((prev) => prev.filter((p) => p.id !== id));
    if (activeProfileId === id) {
      setActiveProfileId(DEFAULT_CONTEXT_PROFILES[0].id);
    }
  };

  const handleAddCharacter = async (
    profileId: string,
    char: Omit<CharacterProfile, 'id' | 'ownerId' | 'profileId'>
  ) => {
    const targetProfile = allProfiles.find((p) => p.id === profileId);
    if (!targetProfile) return;

    if (user && !profileId.startsWith('preset-') && !profileId.startsWith('local_')) {
      const created = await createCharacterDoc(user.uid, profileId, char);
      setUserProfiles((prev) =>
        prev.map((p) =>
          p.id === profileId ? { ...p, characters: [...p.characters, created] } : p
        )
      );
    } else if (user) {
      // Promote preset profile to Firestore first, then add character
      const promoted = await createContextProfileDoc(user.uid, {
        title: targetProfile.title,
        sourceLang: targetProfile.sourceLang,
        targetLang: targetProfile.targetLang,
        readingOrder: targetProfile.readingOrder,
        translationTone: targetProfile.translationTone,
        worldContext: targetProfile.worldContext,
        recentDialogueContext: targetProfile.recentDialogueContext,
      });
      const existingChars: CharacterProfile[] = [];
      for (const c of [...targetProfile.characters, { ...char, id: '', profileId: promoted.id }]) {
        const saved = await createCharacterDoc(user.uid, promoted.id, {
          name: c.name,
          firstPerson: c.firstPerson,
          secondPerson: c.secondPerson,
          speechStyle: c.speechStyle,
        });
        existingChars.push(saved);
      }
      const full: ContextProfile = { ...promoted, characters: existingChars };
      setUserProfiles((prev) => [full, ...prev.filter((p) => p.id !== profileId)]);
      setActiveProfileId(full.id);
    } else {
      const localChar: CharacterProfile = {
        ...char,
        id: makeSafeDocId('local_char'),
        profileId,
      };
      const updated: ContextProfile = {
        ...targetProfile,
        characters: [...targetProfile.characters, localChar],
      };
      setUserProfiles((prev) => {
        const exists = prev.some((p) => p.id === profileId);
        return exists ? prev.map((p) => (p.id === profileId ? updated : p)) : [updated, ...prev];
      });
    }
  };

  const handleDeleteCharacter = async (profileId: string, characterId: string) => {
    if (user && !profileId.startsWith('preset-') && !characterId.startsWith('local_')) {
      await deleteCharacterDoc(profileId, characterId);
    }
    const target = allProfiles.find((p) => p.id === profileId);
    if (!target) return;
    const updated: ContextProfile = {
      ...target,
      characters: target.characters.filter((c) => c.id !== characterId),
    };
    setUserProfiles((prev) => {
      const exists = prev.some((p) => p.id === profileId);
      return exists ? prev.map((p) => (p.id === profileId ? updated : p)) : [updated, ...prev];
    });
  };

  const handleSavePageMemory = async () => {
    const lines = bubbles
      .map((b) => `${b.speaker ? `[${b.speaker}] ` : ''}${b.translatedText}`)
      .filter(Boolean)
      .join(' / ');
    const snippet = [pageSummary, lines].filter(Boolean).join(' — ');
    if (!snippet) return;

    const combined = [activeProfile.recentDialogueContext, snippet]
      .filter(Boolean)
      .join('\n')
      .slice(-1950);

    await handleUpdateProfile({
      ...activeProfile,
      recentDialogueContext: combined,
    });
  };

  // --- Grammar Notes CRUD ---
  const handleSaveGrammarNote = async (
    note: Omit<SavedGrammarNote, 'id' | 'ownerId' | 'createdAtMs'>
  ) => {
    if (user) {
      const created = await createGrammarNoteDoc(user.uid, note);
      setSavedNotes((prev) => [created, ...prev]);
    } else {
      const localNote: SavedGrammarNote = {
        ...note,
        id: makeSafeDocId('local_gram'),
        createdAtMs: Date.now(),
      };
      setSavedNotes((prev) => [localNote, ...prev]);
    }
  };

  const handleSaveBubbleGrammar = async (bubble: MangaBubble) => {
    if (!bubble.grammar) return;
    const pattern =
      bubble.grammar.grammarPoints.map((g) => g.pattern).join(' · ') || 'รูปประโยคมังงะ';
    const explanation = bubble.grammar.grammarPoints
      .map((g) => `${g.pattern} (${g.title}): ${g.explanation}`)
      .join('\n');

    await handleSaveGrammarNote({
      sourceSentence: bubble.originalText.slice(0, 500),
      translatedSentence: bubble.translatedText.slice(0, 500),
      sourceLang: activeProfile.sourceLang,
      grammarPattern: pattern.slice(0, 200),
      explanation: (explanation || bubble.grammar.mangaNuance).slice(0, 1500),
      politenessLevel: bubble.grammar.politenessLevel.slice(0, 80),
      mangaNuance: bubble.grammar.mangaNuance.slice(0, 600),
    });
  };

  const handleDeleteGrammarNote = async (id: string) => {
    if (user && !id.startsWith('local_')) {
      await deleteGrammarNoteDoc(id);
    }
    setSavedNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const selectedBubble = bubbles.find((b) => b.id === selectedBubbleId) || bubbles[0] || null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-stone-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-stone-200">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className="font-display text-lg font-bold tracking-tight text-stone-950 whitespace-nowrap shrink-0"
          >
            KomaLex Studio
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-medium">
            {(
              [
                { id: 'studio', label: 'สตูดิโอแปล' },
                { id: 'grammar', label: 'สอนไวยากรณ์' },
                { id: 'glossary', label: 'คลังศัพท์โดจิน' },
                { id: 'context', label: 'ความจำบริบท' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#C83E4D] text-stone-950 font-semibold'
                      : 'border-transparent text-stone-600 hover:text-stone-950'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                title={user.email || 'ออกจากระบบ'}
              >
                <span className="max-w-[110px] truncate">{user.displayName || user.email}</span>
                <LogOut className="w-3.5 h-3.5 text-stone-500" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                ซิงก์คลาวด์ด้วย Google
              </button>
            )}
          </div>
        </div>
      </header>

      {authError && (
        <div className="bg-rose-50 border-b border-rose-200 px-6 py-2 text-xs text-rose-800 text-center">
          {authError}
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1">
        {activeTab === 'studio' && (
          <div className="max-w-[1440px] mx-auto px-4 md:px-6 py-4 space-y-3">
            {/* Compact Active Context Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border border-stone-200 rounded-xl text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                <label className="inline-flex items-center gap-2">
                  <span className="text-stone-500 whitespace-nowrap">บริบทเรื่องที่ใช้งาน:</span>
                  <select
                    value={activeProfile.id}
                    onChange={(e) => setActiveProfileId(e.target.value)}
                    className="px-2.5 py-1 bg-[#FAF9F6] border border-stone-200 rounded-md font-medium text-stone-900 focus:outline-none focus:border-stone-400"
                  >
                    {allProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </label>
                <span aria-hidden="true" className="text-stone-300">·</span>
                <span className="text-stone-600">
                  ตัวละคร <strong className="font-mono-num text-stone-900">{activeProfile.characters.length}</strong> คน
                </span>
                <span aria-hidden="true" className="text-stone-300">·</span>
                <span className="text-stone-600">
                  คลังศัพท์โดจิน <strong className="font-mono-num text-stone-900">{allGlossaryTerms.length}</strong> คำพร้อมใช้งาน
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={() => setActiveTab('context')}
                  className="text-xs font-medium text-[#C83E4D] hover:text-[#B03240] whitespace-nowrap shrink-0"
                >
                  แก้ไขตัวละคร & บริบท →
                </button>
              </div>
            </div>

            {/* Two-Zone Manga Studio Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[calc(100vh-150px)]">
              <div className="lg:col-span-7 xl:col-span-7 flex flex-col">
                <MangaCanvas
                  imageSrc={imageSrc}
                  imageLabel={imageLabel}
                  bubbles={bubbles}
                  selectedBubbleId={selectedBubble?.id ?? null}
                  readingOrder={activeProfile.readingOrder}
                  isScanning={isScanning}
                  isExporting={isExporting}
                  scanError={scanError}
                  onSelectBubble={setSelectedBubbleId}
                  onUpdateBubbleBounds={handleUpdateBubbleBounds}
                  onAddManualBubble={handleAddManualBubble}
                  onUploadFile={handleUploadFile}
                  onSelectSample={handleSelectSample}
                  onRunOcr={handleRunOcr}
                  onSortReadingOrder={handleSortReadingOrder}
                  onExportPng={handleExportPng}
                />
              </div>

              <div className="lg:col-span-5 xl:col-span-5 flex flex-col">
                <StudioInspector
                  bubbles={bubbles}
                  selectedBubble={selectedBubble}
                  activeProfile={activeProfile}
                  pageSummary={pageSummary}
                  isRetranslating={isRetranslating}
                  onSelectBubble={setSelectedBubbleId}
                  onUpdateBubble={handleUpdateBubble}
                  onUpdateBubbleStyle={handleUpdateBubbleStyle}
                  onApplyStyleToAll={handleApplyStyleToAll}
                  onDeleteBubble={handleDeleteBubble}
                  onRetranslateBubble={handleRetranslateBubble}
                  onSaveGrammarNote={handleSaveBubbleGrammar}
                  onSavePageMemory={handleSavePageMemory}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'grammar' && (
          <GrammarTutorView
            glossaryTerms={allGlossaryTerms}
            savedNotes={savedNotes}
            worldContext={activeProfile.worldContext}
            onSaveNote={handleSaveGrammarNote}
            onDeleteNote={handleDeleteGrammarNote}
          />
        )}

        {activeTab === 'glossary' && (
          <GlossaryDatabaseView
            terms={allGlossaryTerms}
            onAddTerm={handleAddGlossaryTerm}
            onUpdateTerm={handleUpdateGlossaryTerm}
            onDeleteTerm={handleDeleteGlossaryTerm}
          />
        )}

        {activeTab === 'context' && (
          <ContextMemoryView
            profiles={allProfiles}
            activeProfileId={activeProfile.id}
            onSelectProfile={setActiveProfileId}
            onCreateProfile={handleCreateProfile}
            onUpdateProfile={handleUpdateProfile}
            onDeleteProfile={handleDeleteProfile}
            onAddCharacter={handleAddCharacter}
            onDeleteCharacter={handleDeleteCharacter}
          />
        )}
      </main>
      <OfflineIndicator />
    </div>
  );
}
