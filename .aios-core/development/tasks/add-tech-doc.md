---
tools:
  - github-cli
  - context7
utils:
  - template-engine
  - template-validator
---

# add-tech-doc

Create or update a technical documentation preset from an existing documentation file.

## Purpose

Use this task when the workspace already has a source document and needs a reusable technical-doc preset or reference artifact aligned with the AIOS documentation system.

## Inputs

- `file-path`: Source document to analyze.
- `preset-name`: Optional preset identifier to create or update.

## Workflow

1. Validate that the source document exists and is readable.
2. Inspect the document for scope, stack, and reusable technical guidance.
3. Select the most appropriate target preset or documentation artifact.
4. Create or update the tech doc using the project's template system.
5. Record the output path and any unresolved gaps.
6. If the source is insufficient, report the missing inputs instead of guessing.

## Output

- Created or updated preset file.
- Validation notes.
- A short list of follow-up actions if the source document is incomplete.

## Notes

- Prefer compatibility with existing AIOS document structure.
- Avoid inventing technical details that are not present in the source.
