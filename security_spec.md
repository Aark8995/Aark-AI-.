# AARK AI — Firestore Security Specification

## Data Invariants
1. Every document in `users/{userId}` is readable and writable strictly by the owning verified UID (`request.auth.uid == userId`). Blanket `list` is denied.
2. Every document in `projects`, `conversations`, `builds`, `imageItems`, and `activityLogs` has an immutable `ownerId` strictly matching `request.auth.uid`.
3. Every `conversations/{conversationId}/messages/{messageId}` write and read passes the Master Gate (`get(/databases/$(database)/documents/conversations/$(conversationId)).data.ownerId == request.auth.uid`).
4. All document IDs pass `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
5. All `create` payloads enforce `hasAll` + `hasOnly` and `createdAt == request.time`. All `update` payloads call `isValid[Entity]()` first, lock immutable fields (`ownerId`, `createdAt`), verify `updatedAt == request.time`, and restrict mutations with `affectedKeys().hasOnly(...)`.
6. `activityLogs` are append-only: updates are denied (`allow update: if false`).
7. `builds` status transitions enforce terminal locking when status is `undone` or `cancelled`.
8. Zero base64 image payloads are allowed inside `imageItems` (strict size limits prevent DB bloat).

## Dirty Dozen Adversarial Payloads
1. Cross-user profile read (`users/otherUid` read by `uidA`) -> PERMISSION_DENIED
2. Profile listing enumeration (`list /users`) -> PERMISSION_DENIED
3. Unverified email write (`email_verified: false`) -> PERMISSION_DENIED
4. Owner spoofing on project creation (`ownerId: "victimUid"`) -> PERMISSION_DENIED
5. Shadow field injection on project create (`isAdmin: true`) -> PERMISSION_DENIED
6. Invalid oversized document ID (`projects/` + 200 char ID) -> PERMISSION_DENIED
7. Forged client timestamp (`createdAt: 2020-01-01`) -> PERMISSION_DENIED
8. Cross-user conversation list without owner scope -> PERMISSION_DENIED
9. Message write into another user's conversation -> PERMISSION_DENIED
10. Activity log mutation (`update /activityLogs/log1`) -> PERMISSION_DENIED
11. Build status mutation after `cancelled`/`undone` -> PERMISSION_DENIED
12. Value poisoning on `imageItems.prompt` (> 2000 chars or wrong type) -> PERMISSION_DENIED
