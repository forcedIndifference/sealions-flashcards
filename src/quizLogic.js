export function filterPlayers(players, position = 'All') {
  return players.filter(player => position === 'All' || player.position === position);
}

function shuffle(items, random) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function createQuizRound(players, preferredType = 'number', random = Math.random) {
  if (!Array.isArray(players) || players.length < 4) return null;

  const questionTypes = ['face', 'number', 'name'];
  const chosenType = preferredType === 'mixed'
    ? questionTypes[Math.floor(random() * questionTypes.length)]
    : preferredType;

  if (!questionTypes.includes(chosenType)) {
    throw new Error(`Unsupported quiz question type: ${chosenType}`);
  }

  const target = players[Math.floor(random() * players.length)];
  const distractors = shuffle(
    players.filter(player =>
      player.id !== target.id &&
      (chosenType !== 'name' || player.number !== target.number)
    ),
    random
  ).slice(0, 3);

  // Name-to-number questions need three distinct alternatives with different numbers.
  // A roster can contain four players but still have too few eligible distractors.
  if (distractors.length < 3) return null;

  return {
    chosenType,
    target,
    options: shuffle([...distractors, target], random)
  };
}
