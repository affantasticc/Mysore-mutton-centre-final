# Mysore Mutton Center — Firestore Security Specification

## 1. Data Invariants
1. Customers can read/write ONLY their own `/users/{userId}` PII profile (`request.auth.uid == userId`), or an admin can read/manage it.
2. Customers can NEVER assign themselves admin privileges (`/admins/{userId}` is read-own/admin only and forbids all client writes).
3. Only verified admins (`request.auth.token.email_verified == true` for bootstrapped admin emails or existence in `/admins/{uid}`) can write `/settings`, `/products`, `/areas`, and `/coupons`, or list all `/orders` and `/coupons`.
4. Only verified signed-in customers can create an `/orders/{orderId}` document, and `userId` MUST equal `request.auth.uid`, `status` MUST start at `'placed'`, and `paymentStatus` CANNOT start at `'paid'`.
5. Customers can NEVER directly mark an order `'paid'`, `'confirmed'`, or `'delivered'`. They may only submit a `upiReference` (setting `paymentStatus: 'upi_pending'`) or cancel their own `'placed'` order.
6. Only approved `/reviews/{reviewId}` documents (`approved == true`), the review author, or an admin can read reviews. Customers can create reviews ONLY with `approved: false`.
7. `/orders/{orderId}/history/{entryId}` is append-only (no client updates or deletes) and strictly bound to the parent `/orders/{orderId}` via Master Gate `get()`.
8. Every timestamp field (`createdAt`, `updatedAt`) MUST equal `request.time`. Every string field has explicit `.size()` limits and bounded array checks (`items.size() > 0 && items.size() <= 25 && items[0] is map`).

## 2. Dirty Dozen Attack Payloads
1. **Identity Spoofing on Order**: Customer A creates order with `userId: "customer-B"`. -> DENIED.
2. **Self-Mark Paid**: Customer creates order with `paymentStatus: "paid"`, `status: "confirmed"`. -> DENIED.
3. **Ghost/Shadow Field**: Customer creates `/users/{uid}` with extra field `isAdmin: true`. -> DENIED.
4. **Email Spoofing Admin**: Unverified token (`email_verified: false`) claims `email: "naveenmzma@gmail.com"`. -> DENIED.
5. **PII Blanket Scrape**: Customer A runs `list` on `/orders` without `userId == request.auth.uid`. -> DENIED.
6. **Cross-User Profile Read**: Customer A reads `/users/customer-B`. -> DENIED.
7. **ID Poisoning**: Attacker writes `/orders/` with 500-char junk document ID. -> DENIED.
8. **Fake Review Auto-Approve**: Customer creates `/reviews/rev1` with `approved: true`. -> DENIED.
9. **Price/Status Jump**: Customer updates order `totalPaise: 1` or `status: "delivered"`. -> DENIED.
10. **Terminal State Mutation**: Customer cancels an order already in `status: "delivered"`. -> DENIED.
11. **Timestamp Forgery**: Client creates order with `createdAt: "2020-01-01"`. -> DENIED.
12. **Admin Escalation**: Signed-in user writes `/admins/{uid}` to promote themselves. -> DENIED.
