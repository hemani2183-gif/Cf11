# GAMER's PARADISE Security Specification

## 1. Data Invariants
1. **Strict Single-Owner File & Release Control**: Exclusively `hemani2183@gmail.com` (`email_verified == true`) may create, update, or delete documents in `/releases/{releaseId}` or upload/delete files and cover images via `/api/upload`, `/api/upload-cover`, and `/api/files/{fileId}`. No other user—even if signed in with Google—can add or remove files, cover artwork, or releases.
2. **Public Catalog Read**: `/releases/{releaseId}` contains zero PII and is publicly readable (`get` and `list`).
3. **Google-Authenticated Rig-Tagged Reviews**: Any Google-signed-in user (`email_verified == true`) may create, update, or delete only their own `/gameReviews/{gameId}_{uid}` document (bounded 1–5 integer rating, 3–1000 char comment, optional saved `rigGpu`, `rigResolution`, and `reportedFps` tags, zero email PII stored). The verified owner may also remove reviews for moderation.
4. **Strict Schema & Bounds**: Every release, review, preference, backlog, squad vote, and curated collection document enforces exact allowed keys (`hasAll` + `hasOnly`), string length limits, valid enums/ranges, immutable `authorUid`/`creatorUid`/`createdAt`/`gameId`, and server-enforced timestamps (`request.time`).
5. **Website-Only User Preferences Isolation**: `/userProfiles/{userId}` stores only non-PII preferences (`avatarId`, `themeMode`, `uiScale`, `currency`, rig specs, `internetMbps`, `weeklyPlayHours`, `accentColor`, `layoutMode`, `showSideCharacters`, `updatedAt`), strictly readable (`get` only, `list: false`) and writable only by the verified owner matching `userId`.
6. **Admin Registry Isolation**: `/admins/{adminId}` is readable only by the verified owner matching that UID, never listable, and only creatable by `hemani2183@gmail.com`.
7. **Squad Voting Rooms & Curated Collections**: `/squadVoteRooms/{roomId}` and `/curatedCollections/{collectionId}` enforce `hasAll`/`hasOnly` field checks, verified author ownership, and deterministic 1-vote-per-UID document keys in `/votes/{voterUid}` and `/curatedCollectionVotes/{collectionId}_{uid}`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Release Create**: Anonymous visitor attempts write to `/releases/rel_1`.
2. **Signed-In Non-Owner Release Create**: Signed-in standard user (`gamer@example.com`, `email_verified: true`) attempts to create or delete `/releases/rel_2`.
3. **Unverified Admin Email Spoof**: User with `email: 'hemani2183@gmail.com'` and `email_verified: false` attempts to create `/releases/rel_3`.
4. **Shadow Field Injection on Release**: Owner sends valid release payload plus an unexpected field `isOfficial: true`.
5. **Oversized ID Poisoning**: User attempts to write `/releases/<130-char-id>` or `/gameReviews/<bad-chars>`.
6. **Review Author UID Spoofing**: Signed-in user attempts to create `/gameReviews/gta5_victimUid` with `authorUid: 'victimUid'`.
7. **Review Multi-Post / ID Mismatch**: Signed-in user attempts to create `/gameReviews/arbitraryId` instead of `{gameId}_{request.auth.uid}`.
8. **Out-of-Range Rating**: Signed-in user submits `rating: 99` or `rating: 0` in `/gameReviews`.
9. **Other User Review Edit/Delete**: Signed-in user attempts to modify or delete another user's `/gameReviews/gta5_otherUid`.
10. **Immutable Release Field Mutation**: Owner attempts to overwrite `createdAt` or `authorUid` on an existing release update.
11. **Self-Privilege Escalation**: Non-owner user attempts to write `/admins/{theirUid}` with `{ role: 'owner' }`.
12. **Admin Registry Enumeration**: Signed-in non-owner attempts `list` or `get` on `/admins`.
13. **Cross-User Profile Hijack**: Signed-in user attempts to read (`get`), list, or overwrite `/userProfiles/{victimUid}`.
14. **Out-of-Range UI Scale**: Signed-in user attempts to store `uiScale: 300` or `themeMode: 'neon'` in `/userProfiles/{theirUid}`.
