---
name: issue_analytics_revenue_analysis
description: Detailed analysis of analytics revenue calculation issue
type: project
---

# Issue Analysis: Analytics Revenue Based on Appointment Status vs Payment Status

## Current Behavior (Broken)

In `server/src/modules/analytics/analytics.service.ts`, the `getDoctorAnalytics` function calculates revenue using appointment statuses:

```javascript
const PAID_STATUSES = ["confirmed", "in-progress", "completed"];

// In the aggregation pipeline:
totalRevenue: {
  $sum: {
    $cond: [
      { $in: ["$status", PAID_STATUSES] },
      "$fee",
      0,
    ],
  },
},
```

This sums the `fee` field from appointments where the appointment status is "confirmed", "in-progress", or "completed".

## Why This Is Wrong

### 1. Payment Status vs Appointment Status

The payment flow in CareSync is:

| Step | Appointment Status | Payment Status |
|------|-------------------|----------------|
| After booking | "pending" | "Unpaid" |
| After successful payment | "confirmed" | "Paid" |

Using appointment status to determine revenue is incorrect because:
- An appointment can have status "confirmed" but payment still "Unpaid" (edge case or failure)
- An appointment can have status "completed" but payment "Failed" (refund scenario)
- Revenue should be based on **actual money collected**, not just appointment state

### 2. Data Model Relationship

- **Appointment**: has `fee` field, `status` field
- **Payment**: has `appointmentId` reference, `amount` field, `status` field ("Unpaid" | "Paid" | "Failed" | "Cancelled" | "Refunded")

The Payment model explicitly tracks whether money has been collected. Revenue should come from Payments where `status: "Paid"`.

### 3. Potential Double-Counting or Missing Revenue

- **Current**: Might count appointments that are "confirmed" but payment failed
- **Current**: Might miss revenue if payment is "Paid" but appointment status hasn't updated yet
- **Fix**: Use Payment model with `status: "Paid"` to get actual collected revenue

## Required Fix

Modify the aggregation pipeline in `analytics.service.ts` to:

### Option A: Use Payment aggregation (recommended)

Add a stage to aggregate payments with `status: "Paid"` and link them to the doctor's appointments:

```javascript
// New stage to add to the $facet pipeline:
paymentRevenue: [
  { $lookup: {
      from: "payments",
      localField: "_id",
      foreignField: "appointmentId",
      as: "payments",
    }},
  { $unwind: "$payments" },
  { $match: { "payments.status": "Paid" } },
  {
    $group: {
      _id: null,
      paymentRevenue: { $sum: "$payments.amount" },
      paidAppointmentCount: { $sum: 1 },
    },
  },
],
```

Then include `paymentRevenue` in the `$project` stage.

### Option B: Modify existing $cond to check payment status

If keeping the current structure, would need a complex `$lookup` inside the $cond, which is inefficient.

### Option C: Hybrid approach

Keep appointment status for appointment volume metrics, but use payment status specifically for revenue calculation.

## Recommended Implementation

The cleanest fix is to **add a payment revenue lookup** to the existing aggregation pipeline:

1. Add a `paymentRevenue` sub-facet within the existing `$facet` that:
   - Looks up related payments
   - Filters for `status: "Paid"`
   - Sums the `amount` field

2. Include `paymentRevenue` and `paymentCount` in the `$project` output

3. Use `paymentRevenue` as the primary revenue figure instead of the appointment-status-based revenue

This ensures revenue is based on **actual payments collected**, not just appointment state.

## Impact of the Fix

- Doctors will see accurate revenue based on actual collected payments
- More reliable financial reporting
- Fixes issue #2 from the "Big Issues Still Remaining" list
- Aligns with the payment flow model already in place

## Files to Modify

- `server/src/modules/analytics/analytics.service.ts` - Update the aggregation pipeline to use payment status for revenue

## Testing

After the fix:
- Test with a doctor who has paid appointments
- Test with a doctor who has confirmed appointments but unpaid payments
- Test with a doctor who has cancelled/refunded payments
- Verify revenue numbers match the Payment collection