# 0001 — Defer "The Governor" (Safe Bonus) card to v2

- **Status:** Accepted (v1)
- **Context:** Earlier drafts included an optional 3-minute single assistance movement toggle ("Safe Bonus") on Screen 5 to guard against hyperfocus over-training.
- **Decision:** Remove the Governor card, toggle, `GOVERNOR_COPY`, and runtime `safeBonusEnabled`/`toggleSafeBonus` wiring from v1. Screen 5 renders no wrapper, divider, or slot for it on any battery tier.
- **Consequences:** Legacy persisted `safeBonus`/`safeBonusEnabled` fields are tolerated/ignored silently on hydration and never written on new logs. Retired strings remain solely inside `SESSION_COMPLETE_COPY.legacy` for absence guards. Revisit for v2 (see `docs/roadmap.md`).