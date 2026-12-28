---
name: analytics_revenue_plan
description: Plan for fixing analytics revenue calculation
type: project
---

# Analytics Revenue Calculation Fix Plan

## Project Context
- **Repository**: C:\projects\My course\Milestone10\assaignment10 (client/ and server/)
- **File to modify**: server/src/modules/analytics/analytics.service.ts
- **Goal**: Fix revenue calculation to use Payments collection instead of appointment status/fee

## Current Problem
The `getDoctorAnalytics` function calculates revenue incorrectly:
- **Old code**: Uses `PAID_STATUSES = ["confirmed", "in-progress", "completed"]` with `"$fee"` from appointments
- **Issue**: Appointment status ≠ payment status. Revenue should come from actual collected payments.

## Data Model Confirmation
From `payment.model.ts`:
- `PaymentDocument` has: `appointmentId: Types.ObjectId`, `amount: Number`, `status: PaymentStatus`
- `PaymentStatus` enum: `"Unpaid"`, `"Paid"`, `"Failed"`, `"Cancelled"`, `"Refunded"`
- Each payment is uniquely linked to an appointment via `appointmentId` (unique index)

## Rules to Follow
1. **paymentCollection** = sum of `payment.amount` where status is `"Paid"`
2. **totalRevenue** = same value as `paymentCollection`
3. **refundedAmount** = sum of `payment.amount` where status is `"Refunded"`
4. **Pending and Failed** payments count toward nothing (revenue = 0)
5. Apply to **both summary and monthly facets**
6. **Do NOT use $unwind** - use `$lookup`, then `$sum` with `$filter` and `$map` in `$addFields`
7. Use **`PaymentModel.collection.name`** in `$lookup` (i.e., `"payments"`)
8. **Appointment counts and all other metrics must stay unchanged**
9. **Keep existing role filters and response shape**
10. **Remove PAID_STATUSES and any leftover references**
11. **Do not change unrelated files**

## Implementation Approach

### Pipeline Structure (Summary Facet)

**Stage 1: $group** - Group appointments by doctor, compute basic counts
- `totalAppointments`: `$sum: 1`
- Status counts: `pending`, `confirmed`, `in-progress`, `completed`, `cancelled` (using `$cond`)
- `prescriptionCount`: Existing logic (unchanged)
- `completedDurationMinutes`: Existing logic (unchanged)
- Set `totalRevenue: 0`, `paymentCollection: 0`, `refundedAmount: 0` as initial values

**Stage 2: $addFields** - Add payment-based revenue calculations
- Use `$lookup` to fetch related payments:
  ```javascript
  $lookup: {
    from: PaymentModel.collection.name,  // "payments"
    localField: "_id",
    foreignField: "appointmentId",
    as: "payments"
  }
  ```
- Use `$filter` to select only `"Paid"` payments
- Use `$map` to extract `amount` values
- Use `$sum` to total them → `totalRevenue` and `paymentCollection`
- Similarly for `"Refunded"` → `refundedAmount`

**Stage 3: $project** - Shape the response
- Project only needed fields
- Keep `totalRevenue`, `paymentCollection`, `refundedAmount`
- Keep all existing appointment status counts
- Keep prescription rate, average duration, etc.

### Pipeline Structure (Monthly Facet)

**Stage 1: $group** - Group by month (`$dateToString` with `"%Y-%m"`, timezone `"Asia/Dhaka"`)
- `appointments`: `$sum: 1`
- Set `revenue: 0` as initial value

**Stage 2: $addFields** - Add monthly payment revenue
- Same `$lookup` pattern as summary
- `$filter` for `"Paid"` status payments
- `$map` + `$sum` to get monthly revenue

**Stage 3: $project** - Format monthly output
- Extract `month`, `year`, `appointments`, `revenue`

### Key MongoDB Aggregation Patterns

**$lookup pattern**:
```javascript
$lookup: {
  from: "payments",
  localField: "<appointment_id_field>",
  foreignField: "appointmentId",
  as: "payments_array"
}
```

**$filter pattern** (to get only "Paid" payments):
```javascript
$filter: {
  input: "$payments_array",
  as: "payment",
  cond: { $eq: ["$$payment.status", "Paid"] }
}
```

**$map + $sum pattern** (to get total amount):
```javascript
$sum: {
  $map: {
    input: { $filter: ... },
    as: "payment",
    in: "$$payment.amount"
  }
}
```

## Test Cases to Cover

### 1. One appointment with Failed and Paid payment (counted once)
- Create 1 appointment
- Create 2 payments for same appointment: 1 "Failed", 1 "Paid"
- Expected: `totalRevenue` = amount of Paid payment, `paymentCollection` = same, `refundedAmount` = 0
- Note: Even though there are 2 payments, only the "Paid" one counts

### 2. A Refunded payment
- Create 1 appointment
- Create 1 payment with status "Refunded"
- Expected: `totalRevenue` = 0, `paymentCollection` = 0, `refundedAmount` = payment amount

### 3. A confirmed appointment with no payment (revenue 0)
- Create 1 appointment with status "confirmed"
- No payment record exists
- Expected: `totalRevenue` = 0, `paymentCollection` = 0, `refundedAmount` = 0

### 4. Monthly totals matching same rules
- Create appointments across multiple months
- Ensure monthly `revenue` follows same payment status rules
- Verify `paymentCollection` and `refundedAmount` per month

## Verification Commands

1. **TypeScript check**: `cd server && npx tsc --noEmit`
   - Must pass with 0 errors
   - Verify no type errors from new aggregation pipeline

2. **Server tests**: `cd server && npm test`
   - Run vitest test suite
   - Some existing tests may need expectation updates if they check revenue values
   - Never delete or skip tests

3. **Client type check**: `cd client && npx tsc --noEmit`
   - Verify client-side types still work (no changes needed to client)

4. **Client lint**: `cd client && npm run lint`
   - Must pass with 0 errors
   - Ensure no lint violations from changes

## Success Criteria

- [ ] `totalRevenue` correctly reflects sum of payments with status: "Paid" only
- [ ] `paymentCollection` returns actual paid total (not 0, not appointment fee)
- [ ] `refundedAmount` returns refunded total (not 0)
- [ ] Pending and Failed payments count toward nothing (revenue = 0)
- [ ] No double counting of revenue (Payment model as single source of truth)
- [ ] TypeScript compilation passes (0 errors) server + client
- [ ] npm test passes (or minimal expectation updates explained)
- [ ] npm run lint passes (0 errors) server + client
- [ ] All existing appointment status counts unchanged
- [ ] Response shape `{ success, data }` unchanged

## Rollback Plan

If tests fail or TypeScript errors occur:
1. Revert `analytics.service.ts` to original version
2. Investigate specific errors
3. Apply fixes iteratively, testing after each change
4. Document any test expectation changes with rationale

## Notes

- The `$lookup` + `$filter` + `$map` approach avoids `$unwind` as required
- Using `PaymentModel.collection.name` ensures we reference the correct collection
- Initializing revenue fields to 0 in $group ensures they have values even with no payments
- All other appointment metrics (counts, prescription rate, duration) remain completely unchanged
- The fix aligns with the existing payment flow where `status: "Paid"` triggers appointment status change to "confirmed"