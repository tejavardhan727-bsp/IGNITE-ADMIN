# IGNITE 2.0 Admin Portal — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified Firestore path is denied (`allow read, write: if false;`).
2. **Verified Identity**: All mutations require `request.auth != null && request.auth.token.email_verified == true`.
3. **RBAC Authority**: Roles are derived strictly from the trusted `/adminUsers/{request.auth.uid}` document (with `status == 'Active'`) or the bootstrapped Super Admin email (`tejavardhan017@gmail.com` with `email_verified == true`). Client-submitted claims are never trusted.
4. **No Self-Escalation**: Non-Super-Admin users cannot create an `adminUsers` document with a privileged role (`Super Admin`, `Event Coordinator`, `Hospitality Lead`, `Stage Operations`) or modify `role`/`status` on their own profile.
5. **PII Isolation**: Collections storing emails or phone numbers (`adminUsers`, `teams`, `people`, `helpDesk`) are never readable by unauthenticated or unverified non-staff users.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` is immutable on update and `updatedAt == request.time`.
7. **Immutable Audit Trail**: `auditLogs` are append-only by active staff (with `actorUid == request.auth.uid`), never editable or deletable.
8. **Strict Key & Size Enforcement**: Every create enforces `hasAll` + `hasOnly`, every update enforces `affectedKeys().hasOnly(...)` + full `isValid[Entity](incoming())`, and every string/list enforces explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Privilege Escalation on Signup**: Non-bootstrapped user creates `/adminUsers/{uid}` with `role: "Super Admin"`.
2. **Self Role Promotion**: Active `Viewer` updates `/adminUsers/{uid}` changing `role` to `"Event Coordinator"`.
3. **Unverified Admin Email Spoof**: Request with `email: "tejavardhan017@gmail.com"` and `email_verified: false` reading `/adminUsers`.
4. **Shadow Field Injection**: Super Admin creates `/teams/team-x` with extra ghost field `isWinnerOverride: true`.
5. **Client Timestamp Forgery**: Coordinator creates `/announcements/ann-x` with client-backdated `createdAt`.
6. **Immutable Field Tampering**: Coordinator updates `/teams/team-01` altering `createdAt`.
7. **ID Poisoning / DoW**: Coordinator creates `/teams/{150-char-invalid-id!@#}` with oversized/illegal characters.
8. **Value Poisoning on Update**: Hospitality Lead updates `/foodCoupons/c-1` with a 500-char `redeemedAt` string or invalid `status: "Free"`.
9. **Unauthorized Module Write**: Hospitality Lead attempts to update `/pitchingSlots/slot-1`.
10. **Audit Log Spoofing**: Staff member creates `/auditLogs/log-1` with `actorUid` set to another admin's UID.
11. **Audit Log Tampering**: Super Admin attempts to delete or edit an existing `/auditLogs/log-1` entry.
12. **PII Scraping by Non-Staff**: Unassigned authenticated user attempts `list` on `/teams` or `/adminUsers`.
