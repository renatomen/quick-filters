---
title: Keep every approved example running
applies_when: Verifying an increment, handling expected failures, reviewing evidence or integrating a repair.
status: working-rule
---

Keep all specifications selected. Split oversized examples into smaller releasable steps. Only mark a known gap when the marker checks the exact intended assertion and a nonempty reason. Unexpected success, a different assertion, a driver exception with similar words and a non-error rejection must fail the suite. Name the gap in the commit and remove the marker as soon as the example passes.

Run the checks in [engineering practices](../../docs/engineering/practices.md). Record the original failure, passing evidence, remaining gaps and the ledger entry for the increment. Recheck the integrated revision. Fix the cause of a flaky observation and retain the assertion. Never trade away the check for a green run.
