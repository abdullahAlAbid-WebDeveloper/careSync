---
name: analytics_revenue_fix
description: Fix analytics revenue calculation to use payment status instead of appointment status
type: project
---

## Problem

The `getDoctorAnalytics` function in `server/src/modules/analytics/analytics.service.ts` calculates revenue based on appointment statuses (`PAID_STATUSES = ["confirmed", "in-progress", "completed"]`). However, revenue should be based on **payment status** ("Paid"), not appointment status.

### Why this is wrong:

1. **Payment status vs Appointment status**: The payment flow is:
   - Appointment created with status "pending"
   - Payment created with status "Unpaid"
   - When payment succeeds → payment status becomes "Paid" AND appointment status becomes "confirmed"
   
   Using appointment status to determine revenue can miss payments that are paid but appointment status hasn't updated, or count appointments that aren't actually paid.

2. **Double-counting risk**: The current code joins appointments and may count the same revenue multiple times if not careful.

3. **The Payment model has its own status**: `PAYMENT_STATUSES = ["Unpaid", "Paid", "Failed", "Cancelled", "Refunded"]` - revenue should come from payments with status "Paid".

## Solution

Modify the aggregation pipeline in `analytics.service.ts` to:

1. **Change `PAID_STATUSES`** from appointment statuses to payment status: `["Paid"]`
2. **Update the `$match` stage** to also match on payment status when joining payments
3. **Update revenue calculation** to sum from the Payment collection based on `status: "Paid"` instead of condensing appointment status
4. **Ensure proper $project** to include payment-based revenue

The aggregation should preferably use a separate payment aggregation or properly join with payments to get revenue from `Payments` collection where `status: "Paid"`.

## Files to Modify

- `server/src/modules/analytics/analytics.service.ts` - Update the aggregation pipeline

## Impact

- Doctor analytics will now correctly report revenue based on actual payments collected
- More accurate financial reporting for doctors
- Fixes issue #2 from the "Big Issues Still Remaining" list