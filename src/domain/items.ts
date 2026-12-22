export const ITEM_SHAPES = ['apple', 'balloon', 'flower', 'fish'] as const;
export const ITEM_COLORS = ['red', 'yellow', 'blue', 'green'] as const;
export type ItemShape = (typeof ITEM_SHAPES)[number];
export type ItemColor = (typeof ITEM_COLORS)[number];
export type Item = { readonly shape: ItemShape; readonly color: ItemColor };

export const ITEMS: readonly Item[] = ITEM_SHAPES.flatMap(shape => ITEM_COLORS.map(color => ({ shape, color })));

export function sameItem(a: Item, b: Item): boolean {
  return a.shape === b.shape && a.color === b.color;
}

/** Piros és zöld csak a színében térne el: színtévesztő gyereknek azonos alakon nem adjuk együtt. */
export function redGreen(a: ItemColor, b: ItemColor): boolean {
  return (a === 'red' && b === 'green') || (a === 'green' && b === 'red');
}

/** A célhoz adható csalik: `sameShape` esetén ugyanaz az alak más színben, különben más alak bármilyen színben. */
export function distractors(target: Item, sameShape: boolean): readonly Item[] {
  return ITEMS.filter(i => sameShape
    ? i.shape === target.shape && i.color !== target.color && !redGreen(i.color, target.color)
    : i.shape !== target.shape);
}
