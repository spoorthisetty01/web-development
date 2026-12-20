# Security Specification — InternLedger Firestore Rules

## Data Invariants

1. **Strict Ownership Isolation**: Every document in `/users/{userId}/profiles/{profileId}` and `/users/{userId}/postings/{postingId}` belongs strictly to `userId` (`request.auth.uid == userId` AND `data.ownerId == request.auth.uid`). No cross-user read, list, create, update, or delete is permitted.
2. **Verified Email Identity**: Write operations and private reads require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never change on update. `createdAt == request.time` on create; `updatedAt == request.time` on both create and update.
4. **No Shadow Fields**: Creates enforce both `hasAll([...])` and `hasOnly([...])`; updates split cleanly into named action branches with explicit `affectedKeys().hasOnly([...])`.
5. **Bounded Types & Sizes**: All strings, numbers, dates (`YYYY-MM-DD`), URLs (`http(s)://` or empty), enums, and arrays (`skills <= 60`, `requiredSkills <= 30`, `eligibleGradYears <= 15`, `eligibleDegrees <= 15`) are strictly validated, including first-element type checks on non-empty arbitrary arrays.
6. **Path ID Hardening**: All single-document operations (`get`, `create`, `update`, `delete`) validate document IDs with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and `profileId` is strictly restricted to `'eligibility'`.
7. **Secure List Queries**: `allow list` on `/users/{userId}/postings/{postingId}` enforces `isOwner(userId) && resource.data.ownerId == request.auth.uid`, never delegating filtering to the client.

## The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Cross-User Posting Read**: User B attempts `get /users/userA/postings/post1`.
2. **Cross-User List Scraping**: User B attempts `list /users/userA/postings` without matching `ownerId`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create /users/userA/postings/post1`.
4. **Identity Spoofing on Create**: User A attempts `create /users/userA/postings/post1` with `ownerId: "userB"`.
5. **Shadow Ghost Field Injection**: User A attempts `create` or `update` with extra field `isAdmin: true` or `isVerified: true`.
6. **Immutable `ownerId` Mutation**: User A attempts `update` changing `ownerId` from `"userA"` to `"userB"`.
7. **Forged Client Timestamp**: User A attempts `create` with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
8. **Poisoned Document ID**: User A attempts `create /users/userA/postings/bad$id!with/junk`.
9. **Array Type Poisoning**: User A attempts `create` with `requiredSkills: [12345]` or > 30 entries.
10. **URL Protocol Injection**: User A attempts `create` with `postingUrl: "javascript:alert(1)"`.
11. **Value Poisoning on Update**: User A attempts `update` setting `status: "hacked_stage"` or `stipendAmount: -500`.
12. **Profile Oversized GPA / Scale**: User A attempts `create /users/userA/profiles/eligibility` with `gpa: 12.5, gpaScale: 4`.
