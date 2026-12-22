/** Rules of the official manual: seven cards in hand, one redraw, then seven life cards. */
export const HAND_SIZE = 7;
export const LIFE_SIZE = 7;

export type Game<Card> = {
  /** Cards still to be drawn, the next one first. */
  deck: Card[];
  hand: Card[];
  /** Empty until the hand is kept. */
  life: Card[];
  isRedrawn: boolean;
};

export function shuffle<Card>(cards: Card[], random = Math.random) {
  const result = [...cards];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function startGame<Card>(cards: Card[], random = Math.random): Game<Card> {
  const deck = shuffle(cards, random);
  return { deck: deck.slice(HAND_SIZE), hand: deck.slice(0, HAND_SIZE), isRedrawn: false, life: [] };
}

/** The first hand is laid aside and returns to the deck only after the new one is drawn. */
export function redraw<Card>(game: Game<Card>, random = Math.random): Game<Card> {
  if (game.isRedrawn || game.life.length) return game;
  return { deck: shuffle([...game.deck.slice(HAND_SIZE), ...game.hand], random), hand: game.deck.slice(0, HAND_SIZE), isRedrawn: true, life: [] };
}

export function keepHand<Card>(game: Game<Card>): Game<Card> {
  if (game.life.length) return game;
  return { ...game, deck: game.deck.slice(LIFE_SIZE), life: game.deck.slice(0, LIFE_SIZE) };
}

export function drawCard<Card>(game: Game<Card>): Game<Card> {
  if (!game.life.length || !game.deck.length) return game;
  return { ...game, deck: game.deck.slice(1), hand: [...game.hand, game.deck[0]] };
}

/** Chance of at least one of the wanted copies among the cards seen from a shuffled deck. */
export function chanceToSee(deckSize: number, copies: number, seen: number) {
  let none = 1;
  for (let index = 0; index < Math.min(seen, deckSize); index += 1) none *= Math.max(0, deckSize - copies - index) / (deckSize - index);
  return 1 - none;
}
