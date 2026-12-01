# Madad Desk Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants

1. **Master Gate & Zero-Trust Default**: All unmatched paths are denied (`allow read, write: if false`). Every authenticated mutation requires `request.auth != null` AND `request.auth.token.email_verified == true`.
2. **Path Variable & ID Integrity**: All document IDs (`adminId`, `userId`, `docId`, `bookmarkId`) MUST match `^[a-zA-Z0-9_\-]+$` with length `1..128`. Private preferences `docId` MUST equal `'preferences'`.
3. **Owner & Identity Integrity**: Every document under `/users/{userId}/...` MUST satisfy `ownerId == userId` AND on user writes `userId == request.auth.uid`. `ownerId` and `createdAt` are immutable after creation.
4. **Role & Admin Isolation**: Users cannot self-assign admin roles or inject RBAC fields (`role`, `isAdmin`, `isVerified`). Admin privileges require either an existing `/admins/{uid}` document or the verified bootstrapped admin email (`rahiasarfraz@gmail.com` with `email_verified == true`).
5. **Temporal Integrity**: `createdAt == request.time` on `create`; `updatedAt == request.time` on `update`; `createdAt == existing().createdAt` on `update`.
6. **Action-Based Updates & Terminal State Locking**: Updates to `/users/{userId}/bookmarks/{bookmarkId}` are partitioned into explicit actions (`editContent` vs `transitionStatus`) with `affectedKeys().hasOnly(...)`. Once `status == 'archived'`, non-admins cannot perform further updates.
7. **Volumetric Bounds & Array Guarding**: All strings have explicit `.size()` bounds matching `firebase-blueprint.json`. `tags` is bounded to `<= 5` items, and when non-empty, `tags[0] is string && tags[0].size() >= 1 && tags[0].size() <= 32`.
8. **Query Enforcement**: `allow list` on `/users/{userId}/bookmarks` explicitly evaluates `resource.data.ownerId == request.auth.uid` (no `get()`/`exists()` inside `allow list`, no client-only trust).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Identity Spoofing (Bookmark Create)**: Authenticated user `uid_attacker` creates `/users/uid_attacker/bookmarks/bm1` with `ownerId: "uid_victim"`.
2. **Cross-User Path Escalation (Preferences Read/Write)**: Authenticated user `uid_attacker` attempts `get` or `create` on `/users/uid_victim/private/preferences` with `ownerId: "uid_attacker"`.
3. **Unverified Email Bypass**: User with `email_verified: false` attempts to create a `ReliefBookmark` or spoof the admin email `rahiasarfraz@gmail.com`.
4. **Self-Assigned Admin Escalation**: Non-admin user attempts `create` on `/admins/uid_attacker` with `{ "uid": "uid_attacker", "role": "admin", "grantedBy": "uid_attacker", "createdAt": request.time }`.
5. **Shadow / Ghost Field Injection (Create)**: Owner creates `/users/uid_1/bookmarks/bm2` including extra field `"isVerified": true` or `"role": "admin"`.
6. **Shadow Update / Mixed Action Keys**: Owner updates `/users/uid_1/bookmarks/bm2` modifying both `title` and `status` in a single non-admin action, or injecting an unlisted field `"priority": 99`.
7. **Immortal Field Tampering (`ownerId` / `createdAt`)**: Owner attempts to change `ownerId` or `createdAt` during an `update` on `UserPreferences` or `ReliefBookmark`.
8. **Client-Spoofed Timestamp**: Owner supplies a backdated or future client `Date` for `createdAt` or `updatedAt` instead of `request.time`.
9. **Terminal State Violation**: Owner attempts to update `title` or revert `status` from `'archived'` back to `'active'` after a `ReliefBookmark` has reached `'archived'`.
10. **Path ID Poisoning**: Attacker attempts `create` at `/users/uid_1/bookmarks/` with a `bookmarkId` containing invalid characters (`"../../admins/x"`) or exceeding 128 chars.
11. **Value Poisoning / Denial-of-Wallet Payload**: Owner submits `note` exceeding 600 characters, `title` exceeding 140 characters, `tags` with 6 items, or `tags: [12345]`.
12. **Blanket List Scraping**: Authenticated user queries `collection(db, "users/uid_victim/bookmarks")` without `ownerId == request.auth.uid` or tries to list `/users/uid_1/private`.
