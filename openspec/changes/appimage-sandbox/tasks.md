## 1. The launcher

- [x] 1.1 Write the failing Vitest of the three scenarios in `scripts/after-pack.test.ts` (the launcher run beside a stand-in binary that prints its arguments, with and without `AppRun`, a stand-in `unshare` that fails or succeeds first in `PATH`; the hook leaves macOS and Windows alone), run `npx vitest run scripts/after-pack.test.ts` and see it fail, commit it alone.
- [x] 1.2 Implement the launcher in `scripts/after-pack.cjs` (rename the binary, write the script with the AppRun probe, mode 755, Linux only), run the same command until it passes, commit.

## 2. Documentation and checks

- [ ] 2.1 README (Linux install: the AppImage runs without the Chromium sandbox, the deb keeps it), decision `0100-appimage-sandbox.md` and its row.
- [ ] 2.2 `npm run lint`, `npm run test:unit`, then the Package workflow by hand on the branch: the Linux packaged smoke (with `The packaged command-line tool renders a page`) passes, and macOS and Windows are packaged and smoke-tested.
