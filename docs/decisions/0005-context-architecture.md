# 0005 - Context architecture

**Updated for delegated development.** A shared contract reduces repeated instructions
and keeps product and architecture context available on demand across tools.

Codex and OpenCode read AGENTS.md. CLAUDE.md includes the same contract. The local
skills link exposes unfix-model, which points to docs/business_needs/unfix/.
Consult [the product brief](../prd.md) and [the decision index](../architecture/decision-index.md)
for context. The former change generator and batch process were retired because their
per-change overhead duplicated tested examples. The cost is that reviewers must explicitly
check traceability and gaps. Separate failing and passing commits remain mandatory for behavior.
