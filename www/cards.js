
// Four card shapes
const SHAPES = {
  HEXAGON: "⬡",
  PENTAGON: "⬠",
  SQUARE: "■",
  CIRCLE: "●"
};

// Create enough cards for 12 players
function createDeck() {
  const deck = [];

  const shapes = Object.values(SHAPES);

  // 48 cards of each shape
  shapes.forEach(shape => {
    for (let i = 0; i < 48; i++) {
      deck.push({
        id: crypto.randomUUID(),
        shape: shape
      });
    }
  });

  return deck;
}

// Shuffle cards
function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}
