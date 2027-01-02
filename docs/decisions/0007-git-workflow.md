# 0007 - Git workflow

**Status**: Accepted (2026-10-11)

## Decision

- The agent manages git; the user does not. The agent tells the user whenever it creates or switches a branch.
- One branch per focused change, named `change/<change-name>`.
- Conventional Commits.
- After the bootstrap commit on `main`, no direct pushes to `main`: merge by pull request once CI is green. Branch protection is not enforced (paid on private repositories), so this is a convention.
- Remote: public repository `marcdugue-hub/TimetoUnfix`.
- A local pre-commit hook in .githooks rejects staged files over 20 MB. Keep large sources in ignored export_miro/ folders.
