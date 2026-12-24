# KomaLex Studio — Security Specification & Dirty Dozen Payloads

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `glossaryTerms`, `contextProfiles`, `contextProfiles/{profileId}/characters`, and `grammarNotes` has an immutable `ownerId` that strictly equals `request.auth.uid`. Users can only read, list, create, update, or delete their own documents.
2. **Verified Email Mandate**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Relational Sync**: A `CharacterProfile` under `/contextProfiles/{profileId}/characters/{characterId}` cannot be read, created, updated, or deleted unless the parent `/contextProfiles/{profileId}` exists and belongs to `request.auth.uid`, and `profileId` matches the parent path variable.
4. **Strict Volumetric & Schema Bounds**: Every string field enforces exact `maxLength` matching `firebase-blueprint.json`, every enum field enforces strict allowlist membership, and every document ID matches `^[a-zA-Z0-9_\-]+$` with max length 128.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on updates. `updatedAt` must equal `request.time` on both creation and update.
6. **Zero Shadow Fields**: `create` enforces both `hasAll` and `hasOnly`; `update` enforces `affectedKeys().hasOnly(...)` inside named action branches wrapped by `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Glossary Create**: Authenticated user `alice` creates `/glossaryTerms/t1` with `ownerId: "bob"`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/glossaryTerms/t2`.
3. **Shadow Field Injection on Create**: User creates `/glossaryTerms/t3` including an unlisted field `isAdmin: true`.
4. **Shadow Field Injection on Update**: Owner updates `/glossaryTerms/t1` attempting to inject `verified: true` alongside `targetTranslation`.
5. **Owner Transfer on Update**: Owner attempts to update `ownerId` on `/contextProfiles/p1` to `"bob"`.
6. **Backdated Timestamp Attack**: User creates `/grammarNotes/n1` with client timestamp `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
7. **Immutable `createdAt` Tampering**: Owner updates `/grammarNotes/n1` attempting to modify `createdAt`.
8. **ID Poisoning Attack**: User attempts to create `/glossaryTerms/bad$id..with..spaces` or a 200-char document ID.
9. **Resource Exhaustion (Value Poisoning)**: Owner updates `nuanceNote` on `/glossaryTerms/t1` with a 5,000-character string (exceeding `maxLength: 500`).
10. **Invalid Enum Injection**: User creates `/contextProfiles/p2` with `translationTone: "hacked_mode"` or `readingOrder: "updown"`.
11. **Orphaned / Cross-Tenant Character Creation (Master Gate Bypass)**: User `alice` attempts to create `/contextProfiles/bob_profile/characters/c1` where parent belongs to `bob` (or does not exist).
12. **Unauthorized Cross-User List / Read**: User `alice` runs an unfiltered `list` query on `/glossaryTerms` or `get` on `/grammarNotes/bobs_note` owned by `bob`.
