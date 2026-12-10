# The Chromium of the GitHub Ubuntu runner, for `npm run test:e2e:linux` (change ci-online, design
# D5): Playwright's Linux image at the version of package-lock.json, plus DejaVu Sans, the font that
# `system-ui` resolves to on the runner (in the bare image it resolves to WenQuanYi Zen Hei).
ARG PLAYWRIGHT_VERSION
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT_VERSION}-noble
RUN apt-get update -qq \
	&& apt-get install -y -qq --no-install-recommends fonts-dejavu-core \
	&& rm -rf /var/lib/apt/lists/*
