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

In this order:
1. the commission above (and GST on it, where charged by deduction);
2. taxes Soundfuel is legally required to deduct or collect on your payout, for example income-tax TDS under section
   194-O and GST TCS under section 52 of the CGST Act, where applicable *(tax adviser to confirm rates and thresholds)*;
3. refunds, chargebacks and non-recoverable payment charges under section 6.4 of the Producer Agreement;
4. any amount set off under section 9 of the Producer Agreement.

Payment-processing charges for successful orders are borne by Soundfuel out of its commission unless this schedule is
changed with notice.

## 3. Review window and payout timing

3.1 **Review window.** Each order has a Buyer review window of **[[REVIEW WINDOW DAYS, default 14]] days** from payment
capture. During it, the Buyer may report missing, corrupted or materially incorrect files, or a rights problem, under
the Refund and Cancellation Policy.

3.2 **Release.** If no valid issue is raised, your share for that order becomes payable at the end of the window.

3.3 **Payout schedule.** Payable amounts are paid to your verified payout account **[[weekly / fortnightly]]**, within
**[[N]] business days** of becoming payable, provided your balance is at least **₹[[MINIMUM PAYOUT INR]]**. Smaller
balances roll over.

3.4 **Method.** Payouts are made by bank transfer (or UPI where supported) to an Indian account in your own name,
through [[PAYOUT PROVIDER]]. International payouts are not available at launch.

## 4. Holds and reserves

4.1 A payout for an order is held, beyond the review window, while a refund request, chargeback or rights complaint
about that order is open.

4.2 Wider holds during an investigation are limited as set out in section 11.2 of the Producer Agreement.

4.3 For new Producers or unusual activity (for example a sudden spike in sales or high refund rates), Soundfuel may
delay payouts for up to **[[RISK HOLD DAYS, e.g. 30]] days**. We will tell you the reason and the release date.

4.4 Held funds are not interest-bearing.

## 5. Statements and records

Your creator studio shows, for every order: the date, licence tier, price, commission, taxes deducted, refunds and
payout status. Tax certificates (for example Form 16A for TDS) are issued as required by law.

## 6. Verification needed before payouts

- Legal name, matching your PAN and bank account;
- PAN;
- bank account (account number, IFSC) or UPI ID in your name, verified through the payout provider;
- GSTIN, if you are registered or required to register;
- a valid email address and mobile number.

*[Counsel: confirm whether Aadhaar-based e-KYC is needed. If so, use only permitted methods, such as DigiLocker or
offline verification, and do not store Aadhaar numbers.]*
