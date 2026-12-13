# Security

## Reporting a concern

Keep sensitive details private. Use **Report a vulnerability** on the repository's Security tab if available. If there is no private reporting option, ask the maintainer for a private channel without disclosing the issue. Never attach a real vault, credentials, personal paths or unredacted logs to a public issue.

In private, include the plugin and Obsidian versions, platform, affected operation, expected outcome and impact. Use a disposable vault with invented data for reproduction. Give the maintainer time to investigate before public disclosure.

## Security review guidelines

Read the [threat model](docs/threat-model.md) and [architecture](ARCHITECTURE.md). Trace the changed input through the plugin or workflow to the operation that could cause harm. Prioritize unintended modification of notes and bases, disclosure of private vault data, execution of untrusted content, and use of CI credentials outside their intended boundary.

- Check where captions, paths, filters and host errors reach the UI, logs, storage and file operations. Keep them as data. Keep network access, telemetry and collection of personal data out of the plugin.
- Verify switching leaves the vault unchanged. An authoring action needs explicit intent, the correct live target and confirmation from the saved result. Treat stale state and save refusal as first-class outcomes.
- Review changes to workflows, dependency locks, build scripts, test plugins and release assets as executable changes. Keep credentials away from contributor scripts. Check that failures, cancellation, missing evidence and fork limitations cannot produce an eligible verdict.
- Report the affected path, trust boundary, realistic preconditions, impact, and smallest safe regression check. Distinguish evidence from assumptions. Keep sensitive reproduction details out of PR comments. Security review complements the required checks and has no separate CI gate.

Update the model when a change introduces a new data flow, permission, persistence location or external dependency with access to protected data.
