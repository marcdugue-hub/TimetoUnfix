# 0007 - Git workflow

**Status**: Accepted (2026-10-11)

## Decision

- The agent manages git; the user does not. The agent tells the user whenever it creates or switches a branch.
- One branch per OpenSpec change, named `change/<change-name>`.
- Conventional Commits.
- After the bootstrap commit on `main`, no direct pushes to `main`: merge by pull request once CI is green. Branch protection is not enforced (paid on private repositories), so this is a convention.
- Remote: private repository `marcdugue-hub/TimetoUnfix`. It may be made public later; the full history becomes public at that moment.
- A `pre-commit` hook (`.githooks/`, enabled by `core.hooksPath`) rejects staged files larger than 20 MB. Large source material goes in a git-ignored `export_miro/` folder.
