# Product Metrics — MeterCheck

## 1. Why Daily Active Users Is the Wrong Metric
Teams do not audit their LLM vendor bill every morning. A Head of Engineering runs an audit once a quarter, right after an unexpected invoice spike, or before launching a high-volume feature. Optimizing for **DAU** would push us toward noisy daily habits instead of turning infrequent visitors into high-intent Meterline pipeline.

## 2. North Star Metric
**Qualified High-Savings Leads Captured per Week** — defined as saved reports with a verified work email where deterministic savings exceed **$1,000/month** (and the visitor opts into a Meterline call or price-drop alert).

**Why this North Star:** It aligns both sides of the business. A `$1,000+/month` audit proves the user got real financial clarity from MeterCheck *and* represents a company large enough to generate profitable committed-capacity revenue for Meterline.

## 3. Three Input Metrics That Drive It
1. **Landing-to-Audit Completion Rate** (`audits_calculated / unique_visitors`, target `>= 30%`): Measures whether visitors immediately understand what to do and actually finish entering workloads via Plain English, Manual, or CSV Upload.
2. **High-Savings Qualification Rate** (`audits_over_1000_mo / audits_calculated`, target `>= 25%`): Tracks whether our distribution channels reach real production teams rather than students or `< $50/mo` hobbyists.
3. **Share-Loop Referral Factor** (`new_visits_from_public_r_links / reports_saved`, target `>= 0.40`): Measures whether sanitized `/r/[id]` reports and dynamic OG cards actually bring teammates, co-founders, and X/Slack readers back into the funnel.

## 4. What I Would Instrument First
Before adding complex BI dashboards, log five lightweight server/client funnel events tagged with `intake_method` (`ai | manual | csv`) and `tier_classification`:
1. `intake_submitted` (tracks AI extraction & CSV parsing drop-offs)
2. `audit_calculated` (records `current_monthly_usd` and `monthly_savings_usd` bucket)
3. `report_saved` (records lead capture conversion + `wants_meterline_call`)
4. `public_report_viewed` (on `/r/[id]` with referrer source)
5. `spot_check_run` (tracks whether side-by-side live outputs increase report-save conversion)

## 5. Exact Threshold That Would Trigger a Direction Change
- **Channel Pivot Threshold:** If after **250 completed audits**, fewer than **10%** show `> $1,000/month` in savings, our GTM copy and communities are attracting low-volume hobbyists—we would shift away from broad social posts toward targeted CTO/Series-A outbound and FinOps partnerships.
- **Product Pivot Threshold:** If **300+ qualified (`> $1,000/mo`) audits** complete but fewer than **5%** enter an email to save the report, visitors either distrust the math or hit friction before saving—we would pivot immediately to zero-signup share links paired with deeper benchmark proof or an API-key dry-run verifier.
