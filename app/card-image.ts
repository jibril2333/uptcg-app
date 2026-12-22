export type CardImageReference = {
  image: string;
  imageFileName?: string;
  imageOfficialUrl?: string;
};

const officialCardImageRoot = "https://www.unionarena-tcg.com/jp/images/cardlist/card/";

/**
 * The official site marks its images `Cross-Origin-Resource-Policy: same-site`,
 * so browsers refuse to show them on any other site. They are passed through
 * /api/card-image instead. Nothing is stored on the server.
 */
export function officialImage(source: string) {
  return source.startsWith(officialCardImageRoot) ? `/api/card-image?url=${encodeURIComponent(source)}` : source;
}

export function officialCardImage(fileName: string) {
  return officialImage(`${officialCardImageRoot}${encodeURIComponent(fileName)}`);
}

/** Asks the server for a small version, a quarter of the size of the original. */
export function thumbnail(source: string) {
  return source.startsWith("/api/card-image?") ? `${source}&size=small` : source;
}

/** Records saved before the official address was stored still know the file name. */
export function cardImageUrl(card: CardImageReference) {
  if (card.imageOfficialUrl) return officialImage(card.imageOfficialUrl);
  return card.imageFileName ? officialCardImage(card.imageFileName) : card.image;
}

export function cardThumbnailUrl(card: CardImageReference) {
  return thumbnail(cardImageUrl(card));
}
