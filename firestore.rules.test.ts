/**
 * KomaLex Studio — Firestore Security Rules Specification & Dirty Dozen Verification Cases
 * Run with Firebase Emulator Suite (`@firebase/rules-unit-testing`) when validating locally.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Glossary Create',
    collectionPath: 'glossaryTerms/term_spoof_1',
    operation: 'create',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'bob',
      sourceTerm: '先輩',
      reading: 'せんぱい',
      targetTranslation: 'รุ่นพี่',
      category: 'honorific',
      sourceLang: 'ja',
      nuanceNote: 'Senior',
      exampleJp: '先輩ったら',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    collectionPath: 'glossaryTerms/term_unverified',
    operation: 'create',
    auth: { uid: 'alice', email_verified: false },
    payload: {
      ownerId: 'alice',
      sourceTerm: 'マジで',
      reading: 'まじで',
      targetTranslation: 'จริงดิ',
      category: 'slang',
      sourceLang: 'ja',
      nuanceNote: '',
      exampleJp: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Create',
    collectionPath: 'glossaryTerms/term_shadow_create',
    operation: 'create',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      sourceTerm: 'ドキドキ',
      reading: 'どきどき',
      targetTranslation: 'ตึกตัก',
      category: 'sfx',
      sourceLang: 'ja',
      nuanceNote: '',
      exampleJp: '',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Update',
    collectionPath: 'glossaryTerms/term_existing',
    operation: 'update',
    auth: { uid: 'alice', email_verified: true },
    payload: { targetTranslation: 'ตึกตักๆ', verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Owner Transfer on ContextProfile Update',
    collectionPath: 'contextProfiles/prof_1',
    operation: 'update',
    auth: { uid: 'alice', email_verified: true },
    payload: { ownerId: 'bob' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Backdated Client Timestamp on Create',
    collectionPath: 'grammarNotes/note_backdate',
    operation: 'create',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      sourceSentence: '触れちゃダメ',
      translatedSentence: 'ห้ามแตะนะ',
      sourceLang: 'ja',
      grammarPattern: '〜ちゃダメ',
      explanation: 'Contraction of てはダメ',
      politenessLevel: 'Casual',
      mangaNuance: 'Urgent warning',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable createdAt Tampering on Update',
    collectionPath: 'grammarNotes/note_1',
    operation: 'update',
    auth: { uid: 'alice', email_verified: true },
    payload: { createdAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning Attack',
    collectionPath: 'glossaryTerms/invalid$id..with spaces',
    operation: 'create',
    auth: { uid: 'alice', email_verified: true },
    payload: { ownerId: 'alice', sourceTerm: 'x', targetTranslation: 'y' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning Exceeding MaxLength',
    collectionPath: 'glossaryTerms/term_existing',
    operation: 'update',
    auth: { uid: 'alice', email_verified: true },
    payload: { nuanceNote: 'A'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Invalid Enum Injection on ContextProfile',
    collectionPath: 'contextProfiles/prof_enum',
    operation: 'create',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      title: 'Test',
      sourceLang: 'ja',
      targetLang: 'th',
      readingOrder: 'diagonal',
      translationTone: 'invalid_tone',
      worldContext: '',
      recentDialogueContext: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-Tenant Character Creation (Master Gate)',
    collectionPath: 'contextProfiles/bobs_profile/characters/char_1',
    operation: 'create',
    auth: { uid: 'alice', email_verified: true },
    payload: {
      ownerId: 'alice',
      profileId: 'bobs_profile',
      name: 'Intruder',
      firstPerson: '俺',
      secondPerson: 'お前',
      speechStyle: 'Rough',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Cross-User List / Read',
    collectionPath: 'grammarNotes/bobs_note',
    operation: 'get',
    auth: { uid: 'alice', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
