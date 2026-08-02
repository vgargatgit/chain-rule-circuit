# Reduction Relay Errata

Entries record genuine residual gaps with level/question/seed context. Straightforward defects belong in code and tests, not here.

## ERR-001 — Arbitrary matrix/tensor reduction axes are conceptual

**Status:** Open  
**Date identified:** 2026-08-02  
**Level:** 19 — Reduction Axis Preview  
**Question:** Generated axis preview  
**Seed:** Any

**Expected:** A full advanced editor could construct matrix/tensor inputs and choose row, column, or global axes.  
**Actual:** The level explicitly compares batch and feature axes, then runs an unambiguous single-vector-axis relay.  
**Mathematical impact:** Scalar/vector rounds are correct; arbitrary tensor-axis Jacobians are not taught interactively.  
**Workaround:** Use the displayed axis comparison and the shape notebook. A future stage type must carry explicit axis metadata.  

## ERR-002 — Optional maximum reduction is contrast-only

**Status:** Open  
**Date identified:** 2026-08-02  
**Level:** 18 — Reduction Bug Hunter  
**Question:** Concept contrast  
**Seed:** N/A

**Expected:** The optional maximum reduction could demonstrate ties and nondifferentiability.  
**Actual:** The pure value engine supports maximum for conceptual comparison, but generated backward rounds do not use it.  
**Mathematical impact:** None for the required differentiable reductions.  
**Workaround:** Use sum/mean repair rounds; do not infer a unique max gradient at ties.
