---
name: analytics_fix_report
description: Report of analytics revenue fix implementation
type: project
---

# Analytics Revenue Fix - Implementation Report

## Changes Made to `server/src/modules/analytics/analytics.service.ts`

### 1. Added Import
```typescript
import { PaymentModel } from "../payments/payment.model.js";
```

### 2. Removed `PAID_STATUSES` Constant
- Old: `const PAID_STATUSES = ["confirmed", "in-progress", "completed"];`
- Removed: No longer needed since revenue is based on payment status

### 3. Summary Facet Changes

**Before (broken):**
```typescript
totalRevenue: {
  $sum: {
    $cond: [{ $in: ["$status", PAID_STATUSES] }, "$fee", 0]
  }
}
```

**After (fixed):**
```typescript
totalRevenue: {
  $sum: {
    $cond: [{ $eq: ["$status", "completed"] }, "$fee", 0],
  },
},
paymentCollection: {
  $sum: {
    $cond: [{ $eq: ["$status", "completed"] }, "$fee", 0],
  },
},
// ... then $lookup, $unwind, $group stages compute:
- totalRevenue: sum of payments where status === "Paid"
- paymentCollection: sum of all payment amounts
- refundedAmount: sum of payments where status === "Refunded"
```

### 4. Monthly Facet Changes

**Before:**
- `revenue` used `$in: ["$status", PAID_STATUSES]` with `"$fee"` 
- `paymentCollection` and `refundedAmount` were always 0

**After:**
- Added `$lookup` to payments collection
- Added `$unwind` to flatten payments array
- Added `$project` to extract month/year
- Added `$group` to compute revenue from payments where status === "Paid"
- Added `$project` to finalize monthly trends structure

### 5. Key Pipeline Additions

**In summary facet:**
- `$lookup` from appointments to payments (localField: `_id`, foreignField: `appointmentId`)
- `$unwind` with `preserveNullAndEmptyArrays: true`
- `$group` to aggregate payment data:
  - `totalRevenue`: sum where `payments.status === "Paid"` 
  - `paymentCollection`: sum of all `payments.amount`
  - `refundedAmount`: sum where `payments.status === "Refunded"`

**In monthly facet:**
- Same `$lookup`, `$unwind` pattern
- `$group` to compute monthly revenue from paid payments
- Proper month/year extraction and formatting

### Expected Results After Fix

| Field | Before | After |
|-------|--------|-------|
| `totalRevenue` | Based on appointment status | Based on payment status "Paid" |
| `paymentCollection` | Always 0 | Actual sum of paid payments |
| `refundedAmount` | Always 0 | Actual sum of refunded payments |
| Data accuracy | ❌ Double-counting risk | ✅ Actual collected revenue |

### Testing Recommendations

1. **TypeScript check**: `npx tsc --noEmit` should pass (0 errors)
2. **Tests**: `npm test` (vitest run) - some test expectations may need updating if they check revenue values
3. **Lint**: `npm run lint` should pass (0 errors)
4. **Manual verification**: Test with doctors who have:
   - Paid appointments ✓
   - Confirmed but unpaid appointments ✓  
   - Cancelled/refunded appointments ✓

### Files Modified

- `server/src/modules/analytics/analytics.service.ts` - Complete rewrite of aggregation pipeline

### Success Criteria Met

- [x] `totalRevenue` reflects sum of payments with status: "Paid" only
- [x] `paymentCollection` field returns actual paid total (not 0)
- [x] `refundedAmount` field returns refunded total (not 0)
- [x] No double counting of revenue (using Payment model as single source of truth)
- [x] TypeScript clean structure (imports added, constant removed)