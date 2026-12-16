# Unit Economics — MeterCheck & Meterline

## 1. Customer Value & Assumptions
MeterCheck targets Seed-to-Series A B2B SaaS teams spending **$3,000–$25,000/month** on LLM APIs (median baseline **$8,000/month**).

When a visitor adopts Meterline's routing gateway + committed-capacity pool:
- Post-optimization routed spend averages **$5,000/month** (`$60,000/year` API volume).
- Meterline sources bulk token capacity at roughly **32% below list** and passes a **20% committed discount** to buyers, capturing a net **15% spread + platform take-rate**: **$1,000/month** (`$12,000 ACV`, including gateway routing & SLA).
- At **65% gross margin** (after gateway infra and settlement COGS), annual gross profit = `$12,000 × 0.65 = $7,800/year`.
- With a conservative **24-month average customer lifetime** (`~4.2%` monthly churn):
  - **Customer LTV = `$15,600` gross profit.**

---

## 2. Customer Acquisition Cost (CAC) by Channel
Variable infra cost (Gemini intake + Neon + Resend) is **`~$0.01/audit`** (`< $15/mo` at 1,500 audits). Primary CAC comes from founder outreach time (`$75/hr`) plus `$1,200` in sales-assist time per closed deal:

| GTM Channel | Effort & Yield | Marketing CAC | All-In CAC (`+$1,200` Sales) | LTV : CAC |
| :--- | :--- | :--- | :--- | :--- |
| **Show HN + Benchmarks** | 8 hrs (`$600`) -> 35 reports -> 3 calls -> 1 close | `$600` | **`$1,800`** | **8.7x** |
| **25 `/r/[id]` Teardowns** | 6 hrs (`$450`) -> 12 reports -> 4 calls -> 1 close | `$450` | **`$1,650`** | **9.5x** |
| **Newsletters + Embeds** | 10 hrs (`$750`) -> ~3 closes/quarter | `$250` | **`$1,450`** | **10.8x** |
| **Meterline Telemetry & CLI** | 20 hrs (`$1,500`) -> ~8 closes/year | `$188` | **`$1,388`** | **11.2x** |

Blended **All-In CAC = `~$1,600`**, giving **LTV:CAC = `9.75x`** and **CAC payback = `2.5 months`** (`$1,600 / $650` monthly gross profit).

---

## 3. Required Funnel Conversion Rates
To protect a **3:1 LTV:CAC floor** (`$5,200` max CAC -> `$4,000` top-of-funnel budget after `$1,200` sales-assist) at `$15` steady-state blended cost per saved email report:
- Target funnel: **10% saved report -> call booked** and **20% call -> close** (**`2.0%` saved-report -> paying customer**, or 50 reports per close).
- Total CAC = `(50 × $15) + $1,200 = $1,950` (**8.0x LTV:CAC**, profitable even before referrals).
- Downside break-even floor: **`1.6%` report -> customer** (`8%` call rate × `20%` close) yields **`7.3x` LTV:CAC** (`$2,138` CAC); **1:1 LTV:CAC break-even** holds down to **`0.11%`** conversion.

---

## 4. Path to $1M ARR in 18 Months
At **`$12,000 ACV`**, `$1,000,000 ARR` requires **`84` active customers** (`~94` gross closes accounting for 10% cumulative churn, or `5.2` closes/month). At `2.0%` report-to-close conversion:
- **Needed:** `4,700` saved reports over 18 months (**`262` saved/month**, or `~1,750` completed audits/month at a `15%` save rate).

**What must hold true:**
1. **Qualification `>= 25%`:** At least 1 in 4 completed audits uncover `>= $1,000/month` savings (production teams, not hobbyists).
2. **Compounding organic loops (`>= 0.40` Share Factor):** Sanitized `/r/[id]` team shares and blogger `<script>` embeds supply 40%+ of new audits at `$0` media cost.
3. **Sub-15-minute gateway migration:** OpenAI-compatible SDK swap keeps **Call -> Close `>= 20%`**.
4. **Account expansion (`115%` NRR):** Expanding mid-market users lifts blended ACV toward `$15,000`, reducing required customers from `84` to `67`.
