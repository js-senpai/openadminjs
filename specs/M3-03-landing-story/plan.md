# Plan

Use existing Open Core tokens and separate landing-only CSS/JS. Preserve the existing hero, quickstart and use-case sections. Add a sticky resource story, progressive architecture graph, sample table, engineering workflow and native FAQ. Use progressive enhancement, frame-batched scroll and reduced-motion / mobile fallbacks instead of a third-party animation runtime.

Roles: planner, implementer, QA and reviewer (one executor). Rollback: revert the isolated landing commit. No migrations, changes to CI scheduling or deployment.
