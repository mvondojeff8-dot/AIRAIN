# Security Specification — AIRAIN Firestore Rules

## 1. Data Invariants
1. **Strict User Ownership**: Every document under `/users/{userId}` and its subcollections (`incomes`, `expenses`, `ideas`) is owned exclusively by `userId` (`ownerId == request.auth.uid`), with verified email (`request.auth.token.email_verified == true`).
2. **Master Gate Parent Existence**: No `income`, `expense`, or `idea` subcollection document can be created, read individually, updated, or deleted unless the parent `/users/{userId}` document exists.
3. **Immutable Identity & Creation Timestamp**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **Deterministic Envelope Integrity**: Every `IncomeEntry` stores positive integer amounts (`amount > 0`) and an explicit 5-key allocation map (`dime`, `essentielles`, `epargne`, `investissement`, `loisirs`).
5. **Bounded Types & Sizes**: All string fields have explicit `.size()` bounds; all arrays have strict `.size() <= MAX` bounds; all path variables enforce `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, length `<= 128`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-user Income Read/Write**: User B attempts to read or write `/users/userA/incomes/inc1`. Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: User B creates `/users/userB/incomes/inc1` with `ownerId: "userA"`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection**: User A creates an income with an extra field `isAdmin: true` or `verifiedBonus: 999999`. Expected: `PERMISSION_DENIED` (`hasOnly` rejects).
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to write a profile or income. Expected: `PERMISSION_DENIED`.
5. **Path ID Poisoning**: User A writes to `/users/userA/incomes/${"a".repeat(200)}` or with `$` / `.` characters. Expected: `PERMISSION_DENIED` (`isValidId`).
6. **Client Timestamp Forgery**: User A sets `createdAt` to a past timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
7. **Immutable Owner Mutation on Update**: User A updates `/users/userA/incomes/inc1` changing `ownerId` or `createdAt`. Expected: `PERMISSION_DENIED`.
8. **Negative or Zero Income Amount**: User A creates an income with `amount: -5000` or `amount: 0`. Expected: `PERMISSION_DENIED`.
9. **Invalid Envelope Enum on Expense**: User A creates an expense with `envelope: "crypto_speculative"`. Expected: `PERMISSION_DENIED`.
10. **Orphan Subcollection Write**: User A writes `/users/userA/incomes/inc1` before `/users/userA` exists. Expected: `PERMISSION_DENIED`.
11. **Unbounded Array / String Exhaustion**: User A creates a `GrowthIdea` with a 5000-character title or 100 checklist items. Expected: `PERMISSION_DENIED`.
12. **Unfiltered Collection Group / List Bypass**: User B attempts to `list` `/users/userA/incomes` or `/users`. Expected: `PERMISSION_DENIED`.
