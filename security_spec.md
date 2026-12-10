# Security Specification — Baseball App Firestore Rules

## Phase 0: Data Invariants
1. A user document at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`, with `uid == userId`, valid email/displayName lengths, and server-verified timestamps (`request.time`). Listing `/users` is strictly forbidden to prevent PII enumeration.
2. A favorite player at `/users/{userId}/favorites/{playerId}` can only be accessed by `request.auth.uid == userId`, where `playerId` matches `^[a-zA-Z0-9_\-]+$` (1–128 chars), `userId == request.auth.uid`, and `createdAt == request.time`.
3. A scouting note at `/users/{userId}/notes/{noteId}` can only be read, created, updated, or deleted by `request.auth.uid == userId`. On create, `id == noteId`, `userId == request.auth.uid`, `content` is 3–1000 characters, `createdAt == request.time`, and `updatedAt == request.time`. On update, `id`, `userId`, `playerId`, and `createdAt` are immutable and only `['content', 'updatedAt']` may change with `updatedAt == request.time`.
4. Workspace preferences at `/users/{userId}/workspace/state` can only be accessed by `request.auth.uid == userId`, validating `activeView` against the allowed enum, valid player IDs, integer `triviaIndex >= 0`, and `updatedAt == request.time`.

## The Dirty Dozen Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `/users/u1/notes/n1` with `request.auth == null`.
2. **Unverified Email Write**: Create `/users/u1/favorites/shohei-ohtani` when `email_verified == false`.
3. **Cross-User UID Spoofing (Path)**: Create `/users/victim-uid/notes/n1` while signed in as `attacker-uid`.
4. **Cross-User UID Spoofing (Body)**: Create `/users/attacker-uid/notes/n1` with `{ userId: "victim-uid" }`.
5. **PII Enumeration**: Perform `list` query on `/users`.
6. **Cross-User PII Read**: Perform `get` on `/users/victim-uid` as `attacker-uid`.
7. **Shadow / Ghost Field Injection**: Create `/users/u1/favorites/shohei-ohtani` with extra `{ isAdmin: true }`.
8. **ID Poisoning**: Create `/users/u1/favorites/bad$id..slash` or a 200-char ID.
9. **Client Timestamp Forgery**: Create `/users/u1/notes/n1` with client-supplied `createdAt: "2020-01-01T00:00:00Z"`.
10. **Note Content Boundary Violation**: Create `/users/u1/notes/n1` with `content: "hi"` (< 3 chars) or > 1000 chars.
11. **Immutable Field Mutation on Update**: Update `/users/u1/notes/n1` changing `createdAt` or `playerId`.
12. **Invalid Workspace View Enum**: Write `/users/u1/workspace/state` with `activeView: "admin-panel"`.
