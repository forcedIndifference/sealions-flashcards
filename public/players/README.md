Shared player photos

Place one image file per player in this folder. Use small, square JPG or WebP files where possible.

Then add the filename to src/playerMedia.js using the player's roster ID as the key.

Example:
  export const PLAYER_IMAGE_FILES = {
    30: '30-corinne-schroeder.jpg',
    35: '35-sandra-abstreiter.webp',
  };

The image filename must match the value in the mapping exactly. Photos added here are shared with every app visitor and are downloaded as part of normal app use. Players without a mapped image continue to show the built-in Sea Lions-style initials badge.

Only add images you have permission to redistribute publicly.

Every published photograph must have accessible attribution in the app without revealing quiz answers, and a credits record with player ID, exact filename, photographer, original source, license/version/link, modifications and verification date. Verify redistribution rights before publication. Review stale caches on removal or replacement.
