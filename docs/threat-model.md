# Quick Filters threat model

Scope covers the plugin in Obsidian, its test harness and the path from source to draft release. The [security guidelines](../SECURITY.md) describe reporting. The [architecture](../ARCHITECTURE.md) maps the implementation.

## Assets and assumptions

Protect the confidentiality of vault content, filenames, filter criteria and device preferences. Preserve the integrity of notes, base definitions, other views, local switch state, release artifacts and CI credentials. Keep views usable when data is malformed or a host API changes.

A user may open a synced or shared vault containing content from another person. Treat its text, properties, captions, filter expressions and saved state as untrusted input. Other plugins can add views or change live state. Obsidian, its built-in evaluator, the installed runtime and the owner's device form the host trust boundary. Quick Filters cannot isolate a malicious plugin already running with equal privileges. Hiding a row is a display choice and provides no access control.

## Data flows and checks

| Flow | Risk | Required behaviour and evidence |
|---|---|---|
| Base or embedded block → definitions → controls | Text becomes executable markup, or invalid criteria break every view | Render plain text. Parse using [Bases](../src/bases/evaluator.ts). Never evaluate host strings as JavaScript. Check malformed definitions and unusual captions using synthetic data. |
| Toggle → live view → device storage | A switch rewrites a synced file or changes an unrelated view | Keep switches scoped to the local vault, place and view. Inspect [storage](../src/state/switch-store.ts), verify visible results, then compare original file bytes across the save window. Exercise two views and reopening. |
| Draft conditions and names in [Preview](../src/ui/preview.ts) | A live editor could save while trying a change or disclose vault text as markup | Mount independent controls with a cloned rule and lookup methods only. Render names as text. Check live draws, file bytes through delayed saves and disposal in [the examples](../test/acceptance/specs/preview.spec.ts) and [adapter tests](../test/unit/draft.test.ts). |
| Explicit Create from a private draft | Obsidian may omit an unfinished row. A stale target or an unconfirmed write can mislead the user. | [Capture](../src/bases/draft.ts) rechecks the native rows, criteria and source. Recheck the destination and name before saving through Bases. Warn on an unconfirmed write even if the modal closed. Verify [preservation and refusal](../test/acceptance/specs/create.spec.ts). |
| Search cards | A description or query could render markup or a card from another view could silently switch a filter | Show captions, descriptions, summaries and [queries](../src/ui/card.ts) as plain text. Restrict switching to local choices. Require Add to include a base-only filter and recheck names before changing a view. [Exercise inspection and scope](../test/acceptance/specs/view-choices.spec.ts). |
| Shared edit | A stale definition, description or audience could overwrite another change or affect additional views | Snapshot the original and show affected views as text. [Recheck both](../src/definitions/changes.ts) and validate the complete view list before saving conditions and availability together. Reject [stale references](../test/unit/revise.test.ts) and [ambiguous assignments](../test/unit/availability.test.ts). Clear changed memberships on this device only after confirmation. |
| Explicit edit → live model → host save | A stale editor, concurrent change or wrong embedded block loses data | Apply one intended change to the current live target. Preserve unrelated fields and surrounding note text. Check [save confirmation](../src/bases/change-in-memory.ts), delayed saves and refused edits. Verify the reopened result. |
| Host or plugin data → diagnostics and external services | Private content escapes through logs, network calls or test artifacts | Keep runtime processing local. Avoid raw content in diagnostics. Run tests only against generated data in an isolated vault. Review new network, clipboard, logging or filesystem access explicitly. |
| Contributor branch → CI → SonarQube | Untrusted scripts gain credentials or a stale verdict is accepted | Run dependency installation and tests without OIDC. Only the scan job can request the short-lived identity. Check pinned actions, project binding, target, revision, task, gate and issue count. Reject missing evidence. Keep fork code unprivileged. |
| Protected source → build → draft assets | A workflow or dependency changes what is published | Inspect lockfile and workflow diffs, permissions, tags and version checks. Only the owner initiates releases. Verify the bundle, manifest and stylesheet. No release step belongs in PR checks. |

## Residual risks

Live Bases APIs can change between host versions. The daily canary detects some regressions. A concurrent external edit can still race a host save. Device-local state is accessible to the host. The scanner must read repository files, so keep personal data and secrets out of tracked code and fixtures. A PR can propose changes to workflow definitions themselves. Inspect those changes before integration even when the current checks are green.

Revisit these assumptions if sync, imports, remote services, richer rendering, new save paths or publishing permissions change.
