/** Distance of an item from the lower edge of the bar at the top. */
export type Place = { offset: number };

const MARGIN = 10;

/** How far to scroll so that the item is where it was. One that began beneath the bar comes into full view. */
export function scrollChange(place: Place, itemTop: number, ceiling: number) {
  return Math.round(itemTop - ceiling - Math.max(MARGIN, place.offset));
}
