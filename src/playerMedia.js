// Add centrally maintained player photos here as files in public/players/.
// Example: 30: '30-corinne-schroeder.jpg'
// Use the player's roster ID as the key. Leave players without a photo out of this map.
export const PLAYER_IMAGE_FILES = {
};

export function getPlayerImagePath(player, baseUrl = '/') {
  const fileName = PLAYER_IMAGE_FILES[player.id];
  if (!fileName) return null;
  return `${baseUrl}players/${fileName}`;
}
