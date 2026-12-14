# Rendering PoC: cloud spending ledger

Controls and stop rules: [INFRASTRUCTURE-AND-COST-MODEL §14.1](../../docs/planning/INFRASTRUCTURE-AND-COST-MODEL.md) (on `main`).

- **Ceiling:** $50 combined (Vercel + Cloudflare). **Stop line:** $40 combined. At the stop line, all cloud work stops and the PO is asked.
- **Vercel allocation:** $20 seat (fixed) + ≤ $15 metered usage (project and team budgets of $15 with pause on).
- **Cloudflare allocation:** $0 on the free plan. Workers Paid (≤ $10) only if triggered and re-approved.
- After every cloud session: read both dashboards, add a row, update the running total.

| Date | Provider | Event | Amount (USD) | Source | Running total (USD) | Recorded by |
|---|---|---|---|---|---|---|
| 14 Dec 2026 | — | Local work only; no cloud account exists yet | 0.00 | — | 0.00 | Claude |
