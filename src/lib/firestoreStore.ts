import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  CharacterProfile,
  ContextProfile,
  GlossaryCategory,
  GlossaryTerm,
  ReadingOrder,
  SavedGrammarNote,
  SourceLang,
  TargetLang,
  TranslationTone,
} from '../types';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  const candidate = `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
  return candidate.slice(0, 128);
}

function clampString(value: string, maxLength: number): string {
  return (value ?? '').trim().slice(0, maxLength);
}

function assertValidId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (!SAFE_ID_REGEX.test(cleaned)) {
    return makeSafeDocId('doc');
  }
  return cleaned;
}

// --- Glossary Terms ---
export async function fetchUserGlossaryTerms(uid: string): Promise<GlossaryTerm[]> {
  const path = 'glossaryTerms';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        sourceTerm: String(data.sourceTerm ?? ''),
        reading: String(data.reading ?? ''),
        targetTranslation: String(data.targetTranslation ?? ''),
        category: (data.category as GlossaryCategory) ?? 'slang',
        sourceLang: (data.sourceLang as SourceLang) ?? 'ja',
        nuanceNote: String(data.nuanceNote ?? ''),
        exampleJp: String(data.exampleJp ?? ''),
        isBuiltIn: false,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGlossaryTermDoc(
  uid: string,
  term: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'>
): Promise<GlossaryTerm> {
  const id = makeSafeDocId('term');
  const path = `glossaryTerms/${id}`;
  const payload = {
    ownerId: uid,
    sourceTerm: clampString(term.sourceTerm, 120) || 'term',
    reading: clampString(term.reading, 120),
    targetTranslation: clampString(term.targetTranslation, 200) || 'translation',
    category: term.category,
    sourceLang: term.sourceLang,
    nuanceNote: clampString(term.nuanceNote, 500),
    exampleJp: clampString(term.exampleJp, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'glossaryTerms', id), payload);
    return {
      id,
      ownerId: uid,
      sourceTerm: payload.sourceTerm,
      reading: payload.reading,
      targetTranslation: payload.targetTranslation,
      category: payload.category,
      sourceLang: payload.sourceLang,
      nuanceNote: payload.nuanceNote,
      exampleJp: payload.exampleJp,
      isBuiltIn: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGlossaryTermDoc(
  id: string,
  updates: Omit<GlossaryTerm, 'id' | 'ownerId' | 'isBuiltIn'>
): Promise<void> {
  const safeId = assertValidId(id);
  const path = `glossaryTerms/${safeId}`;
  try {
    await updateDoc(doc(db, 'glossaryTerms', safeId), {
      sourceTerm: clampString(updates.sourceTerm, 120) || 'term',
      reading: clampString(updates.reading, 120),
      targetTranslation: clampString(updates.targetTranslation, 200) || 'translation',
      category: updates.category,
      sourceLang: updates.sourceLang,
      nuanceNote: clampString(updates.nuanceNote, 500),
      exampleJp: clampString(updates.exampleJp, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGlossaryTermDoc(id: string): Promise<void> {
  const safeId = assertValidId(id);
  const path = `glossaryTerms/${safeId}`;
  try {
    await deleteDoc(doc(db, 'glossaryTerms', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Context Profiles & Character Subcollections ---
export async function fetchUserContextProfiles(uid: string): Promise<ContextProfile[]> {
  const path = 'contextProfiles';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    const profiles: ContextProfile[] = [];

    for (const d of snap.docs) {
      const data = d.data();
      const charPath = `contextProfiles/${d.id}/characters`;
      let characters: CharacterProfile[] = [];
      try {
        const cq = query(collection(db, charPath), where('ownerId', '==', uid), limit(30));
        const charSnap = await getDocs(cq);
        characters = charSnap.docs.map((cd) => {
          const c = cd.data();
          return {
            id: cd.id,
            ownerId: String(c.ownerId ?? uid),
            profileId: d.id,
            name: String(c.name ?? ''),
            firstPerson: String(c.firstPerson ?? ''),
            secondPerson: String(c.secondPerson ?? ''),
            speechStyle: String(c.speechStyle ?? ''),
          };
        });
      } catch (charErr) {
        handleFirestoreError(charErr, OperationType.LIST, charPath);
      }

      profiles.push({
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        title: String(data.title ?? ''),
        sourceLang: (data.sourceLang as SourceLang) ?? 'ja',
        targetLang: (data.targetLang as TargetLang) ?? 'th',
        readingOrder: (data.readingOrder as ReadingOrder) ?? 'rtl',
        translationTone: (data.translationTone as TranslationTone) ?? 'expressive_doujin',
        worldContext: String(data.worldContext ?? ''),
        recentDialogueContext: String(data.recentDialogueContext ?? ''),
        characters,
      });
    }

    return profiles;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createContextProfileDoc(
  uid: string,
  profile: Omit<ContextProfile, 'id' | 'ownerId' | 'characters'>
): Promise<ContextProfile> {
  const id = makeSafeDocId('ctx');
  const path = `contextProfiles/${id}`;
  const payload = {
    ownerId: uid,
    title: clampString(profile.title, 120) || 'โปรเจกต์โดจินใหม่',
    sourceLang: profile.sourceLang,
    targetLang: profile.targetLang,
    readingOrder: profile.readingOrder,
    translationTone: profile.translationTone,
    worldContext: clampString(profile.worldContext, 1000),
    recentDialogueContext: clampString(profile.recentDialogueContext, 2000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'contextProfiles', id), payload);
    return {
      id,
      ownerId: uid,
      title: payload.title,
      sourceLang: payload.sourceLang,
      targetLang: payload.targetLang,
      readingOrder: payload.readingOrder,
      translationTone: payload.translationTone,
      worldContext: payload.worldContext,
      recentDialogueContext: payload.recentDialogueContext,
      characters: [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContextProfileDoc(
  profileId: string,
  updates: Omit<ContextProfile, 'id' | 'ownerId' | 'characters'>
): Promise<void> {
  const safeId = assertValidId(profileId);
  const path = `contextProfiles/${safeId}`;
  try {
    await updateDoc(doc(db, 'contextProfiles', safeId), {
      title: clampString(updates.title, 120) || 'โปรเจกต์โดจิน',
      sourceLang: updates.sourceLang,
      targetLang: updates.targetLang,
      readingOrder: updates.readingOrder,
      translationTone: updates.translationTone,
      worldContext: clampString(updates.worldContext, 1000),
      recentDialogueContext: clampString(updates.recentDialogueContext, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContextProfileDoc(profileId: string): Promise<void> {
  const safeId = assertValidId(profileId);
  const path = `contextProfiles/${safeId}`;
  try {
    await deleteDoc(doc(db, 'contextProfiles', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCharacterDoc(
  uid: string,
  profileId: string,
  character: Omit<CharacterProfile, 'id' | 'ownerId' | 'profileId'>
): Promise<CharacterProfile> {
  const safeProfileId = assertValidId(profileId);
  const charId = makeSafeDocId('char');
  const path = `contextProfiles/${safeProfileId}/characters/${charId}`;
  const payload = {
    ownerId: uid,
    profileId: safeProfileId,
    name: clampString(character.name, 80) || 'ตัวละคร',
    firstPerson: clampString(character.firstPerson, 60),
    secondPerson: clampString(character.secondPerson, 60),
    speechStyle: clampString(character.speechStyle, 300),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'contextProfiles', safeProfileId, 'characters', charId), payload);
    return {
      id: charId,
      ownerId: uid,
      profileId: safeProfileId,
      name: payload.name,
      firstPerson: payload.firstPerson,
      secondPerson: payload.secondPerson,
      speechStyle: payload.speechStyle,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCharacterDoc(profileId: string, characterId: string): Promise<void> {
  const safeProfileId = assertValidId(profileId);
  const safeCharId = assertValidId(characterId);
  const path = `contextProfiles/${safeProfileId}/characters/${safeCharId}`;
  try {
    await deleteDoc(doc(db, 'contextProfiles', safeProfileId, 'characters', safeCharId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Saved Grammar Notes ---
export async function fetchUserGrammarNotes(uid: string): Promise<SavedGrammarNote[]> {
  const path = 'grammarNotes';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAtMs =
        data.createdAt && typeof data.createdAt.toMillis === 'function'
          ? data.createdAt.toMillis()
          : Date.now();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? uid),
        sourceSentence: String(data.sourceSentence ?? ''),
        translatedSentence: String(data.translatedSentence ?? ''),
        sourceLang: (data.sourceLang as SourceLang) ?? 'ja',
        grammarPattern: String(data.grammarPattern ?? ''),
        explanation: String(data.explanation ?? ''),
        politenessLevel: String(data.politenessLevel ?? ''),
        mangaNuance: String(data.mangaNuance ?? ''),
        createdAtMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGrammarNoteDoc(
  uid: string,
  note: Omit<SavedGrammarNote, 'id' | 'ownerId' | 'createdAtMs'>
): Promise<SavedGrammarNote> {
  const id = makeSafeDocId('gram');
  const path = `grammarNotes/${id}`;
  const payload = {
    ownerId: uid,
    sourceSentence: clampString(note.sourceSentence, 500) || '-',
    translatedSentence: clampString(note.translatedSentence, 500) || '-',
    sourceLang: note.sourceLang,
    grammarPattern: clampString(note.grammarPattern, 200) || '-',
    explanation: clampString(note.explanation, 1500) || '-',
    politenessLevel: clampString(note.politenessLevel, 80),
    mangaNuance: clampString(note.mangaNuance, 600),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'grammarNotes', id), payload);
    return {
      id,
      ownerId: uid,
      sourceSentence: payload.sourceSentence,
      translatedSentence: payload.translatedSentence,
      sourceLang: payload.sourceLang,
      grammarPattern: payload.grammarPattern,
      explanation: payload.explanation,
      politenessLevel: payload.politenessLevel,
      mangaNuance: payload.mangaNuance,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGrammarNoteDoc(id: string): Promise<void> {
  const safeId = assertValidId(id);
  const path = `grammarNotes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'grammarNotes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
