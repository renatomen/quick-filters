---
title: Agree the example before building
applies_when: Starting a story, changing behaviour, writing an acceptance example or fixing a defect.
status: working-rule
---

Agree one observable outcome with the owner. Give the example a short ID in the story plan. State the initial data, user action and result in the vocabulary of Bases. Reopen the decision when the intended result changes.

Write a runnable “should” specification first. Observe the intended mismatch and record it. A broken installation or missing selector proves nothing about the product. When the behaviour already works, temporarily remove it or perturb the observation in a sandbox and prove that the example detects the difference. Restore the original and rerun.

For example, switching Project on leaves Alpha visible and hides Beta. A separate example checks that the base bytes remain identical through the save window. A visible success cannot prove both.
