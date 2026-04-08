# Pull Request

Use this template to capture scope, evidence, and validation. Keep the story/runbook as the source of truth.

## Summary
- What changed:
- Why:

## Story / Scope
- Story:
- Release impact:
- Related docs/runbooks:

## Checklist
- [ ] The linked story was updated with tasks, file list, and change log where applicable.
- [ ] Related docs or runbooks were updated when behavior changed.
- [ ] No unrelated files were modified.
- [ ] Risks or follow-up items are documented.

## Validation
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm run test`
- [ ] `npm run test:dashboard-smoke` if dashboard, preview, or HTTP read paths changed
- [ ] `npm run test:ops-persistence` if persistence or restart behavior changed
- [ ] `npm run test:ops-doctor` if ops, backup/restore, or runtime-state behavior changed

## Evidence
- Logs:
- Screenshots:
- Notes:
