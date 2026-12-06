# Soilwise Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (Zero-Trust PII):** Every `/users/{userId}` document (which stores `email` PII) and all nested `/users/{userId}/farms/{farmId}` and `/users/{userId}/assessments/{assessmentId}` documents are readable and writable ONLY by the authenticated, email-verified user whose `request.auth.uid == userId`. No blanket `allow list` or cross-user reads are permitted.
2. **Master Gate & Global Consistency:**
   - A `FarmProfile` under `/users/{userId}/farms/{farmId}` cannot be created unless `/users/{userId}` already exists (`exists(...)`) and `incoming().userId == userId == request.auth.uid` and `incoming().id == farmId`.
   - An `AssessmentBundle` under `/users/{userId}/assessments/{assessmentId}` cannot be created unless `/users/{userId}` exists AND `/users/{userId}/farms/{incoming().farmId}` exists with `userId == request.auth.uid`.
3. **Immutable Identity & Temporal Integrity:**
   - `userId`, `id`, `farmId`, and `createdAt` are immutable after creation.
   - `createdAt` on create and `updatedAt` on create/update must equal `request.time` (server timestamps only; client-supplied timestamps are rejected).
4. **No Shadow Fields or Unbounded Payloads:**
   - Every string, array, and numeric field is strictly type-checked and bounded (`size() <= max`, ranges checked for pH `2.5–10.5`, coordinates `-90..90` / `-180..180`, `rankedCrops.size() <= 15`).
   - Document creation enforces exact `hasAll` and `hasOnly` key sets; updates enforce `affectedKeys().hasOnly(...)` per named action.
5. **Path Variable Hardening:**
   - Every `{userId}`, `{farmId}`, and `{assessmentId}` path variable on `get`, `create`, `update`, and `delete` must match `^[a-zA-Z0-9_\\-]+$` and `size() <= 128`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Collection | Expected Result |
| --- | --- | --- | --- |
| 1 | **Identity Spoofing (Create)** — Signed-in user `uidA` tries to create `/users/uidA/farms/f1` with `userId: "uidB"` | `/users/{userId}/farms/{farmId}` | `PERMISSION_DENIED` |
| 2 | **Cross-Tenant Read (PII Leak)** — Signed-in user `uidA` tries to `get` `/users/uidB` | `/users/{userId}` | `PERMISSION_DENIED` |
| 3 | **Email Verification Spoof** — User with `email_verified: false` tries to create/update `/users/uidA` or `/farms/f1` | `/users/{userId}` | `PERMISSION_DENIED` |
| 4 | **Shadow Ghost Field Injection** — User `uidA` includes `isAdmin: true` or `role: "admin"` when creating `/users/uidA` | `/users/{userId}` | `PERMISSION_DENIED` |
| 5 | **Orphaned Assessment Write** — User `uidA` creates `/users/uidA/assessments/a1` referencing a non-existent `farmId: "missing-farm"` | `/users/{userId}/assessments/{assessmentId}` | `PERMISSION_DENIED` |
| 6 | **ID Poisoning** — User `uidA` tries to create `/users/uidA/farms/..%2Fevil` or a 300-char document ID | `/users/{userId}/farms/{farmId}` | `PERMISSION_DENIED` |
| 7 | **Timestamp Forgery** — User `uidA` submits a client ISO string or past timestamp for `createdAt` instead of `request.time` | `/users/{userId}/farms/{farmId}` | `PERMISSION_DENIED` |
| 8 | **Immortal Field Mutation** — User `uidA` updates `/users/uidA/farms/f1` attempting to alter `createdAt` or `userId` | `/users/{userId}/farms/{farmId}` | `PERMISSION_DENIED` |
| 9 | **Denial-of-Wallet String Bomb** — User `uidA` submits a 5,000-character `notes` field on a farm profile (`max 1000`) | `/users/{userId}/farms/{farmId}` | `PERMISSION_DENIED` |
| 10 | **Value / Type Poisoning** — User `uidA` updates `preferredAreaUnit` to `"square_miles"` or `soilPh` to `99` | `/users/{userId}` / `assessments` | `PERMISSION_DENIED` |
| 11 | **Unbounded Array Bomb** — User `uidA` submits `recommendation.rankedCrops` with 50 items (`max 15`) or non-string `missingDataNotes[0]` | `/users/{userId}/assessments/{assessmentId}` | `PERMISSION_DENIED` |
| 12 | **Unscoped List Enumeration** — User `uidA` tries to `list` `/users` or `/users/uidB/farms` | `/users` / `/farms` | `PERMISSION_DENIED` |
