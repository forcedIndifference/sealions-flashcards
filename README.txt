SAN JOSE SEA LIONS FLASHCARDS

An unofficial fan-made roster learning app. Not affiliated with or endorsed by the PWHL or the San Jose Sea Lions.

FEATURES
- Player flashcards and jersey number, name and photo quizzes.
- Mastery progress stored in the browser on each device.
- Shared roster photos maintained in public/players and mapped in src/playerMedia.js.
- Installable progressive web app with offline support for cached resources.
- No app accounts, backend database or centralized progress tracking.

LOCAL DEVELOPMENT
Install Node.js and npm, then run:
  npm ci
  npm run dev
  npm test
  npm run build
  npm run preview

DEPLOYMENT
GitHub Actions tests branches and pull requests. Production deployment is manually dispatched from main only, after approval. Logic tests, production build and browser tests must succeed before the tested build is uploaded to GitHub Pages.
Stable releases use semantic version tags (vMAJOR.MINOR.PATCH) after production acceptance. Review service worker cache version for resource changes. Preserve player IDs and local mastery.

PLAYER PHOTOS
Only add images with verified public redistribution rights and accessible attribution in the same change. Use placeholders otherwise. See public/players/README.md for mapping instructions.
