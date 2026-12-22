# Fees and Payouts Schedule (part of the Producer Agreement)

> **DRAFT for review by Indian counsel and a tax adviser. Not in force.**
> Version [[VERSION]] · Effective [[EFFECTIVE DATE]]

## 1. Platform commission

| Item | Amount |
| --- | --- |
| Commission on each licence sale | **10% of the licence price**, capped at **₹5,000 per order** |
| GST on the commission | Charged at the applicable rate and invoiced to the Producer *(tax adviser to confirm)* |
| Listing or subscription fee | None at launch |
| Buyer platform fee | None at launch. If introduced, it is shown to the Buyer before payment |

Example: on a ₹2,999 licence, the commission is ₹300 and the Producer's share before taxes and deductions is ₹2,699. On a
₹1,00,000 exclusive, the commission is ₹5,000 (the cap).

*[Product: these figures match the current configuration (`PLATFORM_COMMISSION_BPS = 1000`,
`PLATFORM_COMMISSION_CAP_INR = 5000`). Update this schedule if they change.]*

## 2. What is deducted from your share

Your share of each order is the licence price less the commission above. In addition:
1. if Soundfuel becomes legally required to deduct or collect tax on your sales (for example income-tax TDS under
   section 194-O, or GST TCS under section 52 of the CGST Act), that amount is deducted from your share and shown in
   your statement *(tax adviser to confirm rates and thresholds)*;
2. refunds and successful chargebacks on your orders are recovered from you as described in section 3.4;
3. any amount set off under the Producer Agreement.

Payment-processing charges for successful orders, and the charges for settling your share to your bank, are borne by
Soundfuel out of its commission unless this schedule is changed with notice.

## 3. How and when you are paid

3.1 **Split at payment.** When a Buyer's payment succeeds, our payment partner splits it automatically: your share is
credited to your account with [[PAYOUT PROVIDER]], and Soundfuel receives its commission. You do not need to request
payouts.

3.2 **Settlement to your bank.** [[PAYOUT PROVIDER]] settles your balance to your verified bank account (or UPI ID)
in a single transfer covering all your orders in the period, on the settlement schedule set for your account
(currently **[[PAYOUT SCHEDULE, default weekly]]**). Settlement times depend on bank working days.

3.3 **Method.** Settlements are made to an Indian bank account or UPI ID in your own name. International payouts are not
available.

3.4 **Review window and refunds.** Each order has a Buyer review window of **[[REVIEW WINDOW DAYS, default 14]] days**
from payment, during which the Buyer may report missing, corrupted or materially incorrect files, or a rights problem,
under the Refund and Cancellation Policy. If an order is refunded (during or after the window) or a chargeback
succeeds, your share for that order is debited from your [[PAYOUT PROVIDER]] balance. If your balance is too low, the
amount is recovered from your next settlements.

## 4. Holds

4.1 While a refund request, chargeback or rights complaint about one of your orders is open, Soundfuel may ask
[[PAYOUT PROVIDER]] to hold the settlement of your share for that order until it is resolved.

4.2 Wider holds during an investigation are limited as set out in the Producer Agreement.

4.3 For new Producers or unusual activity (for example a sudden spike in sales or high refund rates), Soundfuel may
delay settlements for up to **[[RISK HOLD DAYS, e.g. 30]] days**. We will tell you the reason and the release date.

4.4 Held funds are not interest-bearing.

## 5. Statements and records

On request, we provide a statement of your orders showing the date, licence tier, price, commission, any tax deducted,
refunds and settlement status. [[PAYOUT PROVIDER]] also records each settlement to your account with its bank
reference (UTR). Tax certificates (for example Form 16A for TDS) are issued where required by law.
## 6. Verification needed before payouts

- Legal name, matching your PAN and bank account;
- PAN;
- bank account (account number, IFSC) or UPI ID in your name, verified through the payout provider;
- GSTIN, if you are registered or required to register;
- a valid email address and mobile number.

*[Counsel: confirm whether Aadhaar-based e-KYC is needed. If so, use only permitted methods, such as DigiLocker or
offline verification, and do not store Aadhaar numbers.]*
