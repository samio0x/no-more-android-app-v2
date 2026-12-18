# Firestore Security Specification (`NoMore`)

## 1. Data Invariants
1. A `UserTracker` document at `/users/{userId}` can only be read, created, or updated by the verified user whose `request.auth.uid == userId`.
2. Every `StreakRecord` (`/users/{userId}/streaks/{streakId}`), `RelapseLog` (`/users/{userId}/logs/{logId}`), `DailyCheckIn` (`/users/{userId}/checkins/{checkinId}`), and `UserCoachState` (`/users/{userId}/coach/{docId}`) requires an existing parent `/users/{userId}` document (Master Gate) and must set `ownerId == request.auth.uid == userId`.
3. `DailyCheckIn` documents are keyed strictly by `YYYY-MM-DD`, enforce `urgeLevel` in `1..5` and `workoutsDone` in `0..50`, and disallow mutating `dateKey` or `ownerId` after creation.
4. `UserCoachState` (`docId == 'state'`) bounds all string fields and arrays (`missions <= 4`, `workouts <= 6`, `messages <= 12`, `knownFacts <= 12`, `photoInsights <= 6`) and never stores raw base64 image payloads.
5. All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
6. No shadow/extra fields are permitted on any document (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).
