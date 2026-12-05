export const DEFAULT_MEDIA_ENTRY = {
  image: '',
  cropX: 50,
  cropY: 30,
  zoom: 1
};

function normalizeName(name) {
  return (name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function getMediaForPlayer(vault, player) {
  if (vault[player.id]) {
    return { ...DEFAULT_MEDIA_ENTRY, ...vault[player.id] };
  }

  const targetNorm = normalizeName(player.name);
  const matchedKey = Object.keys(vault).find((key) => {
    const entry = vault[key];
    return entry && (
      (entry.playerName && normalizeName(entry.playerName) === targetNorm) ||
      Number(entry.number) === Number(player.number)
    );
  });

  if (matchedKey) {
    return { ...DEFAULT_MEDIA_ENTRY, ...vault[matchedKey] };
  }

  return { ...DEFAULT_MEDIA_ENTRY };
}
