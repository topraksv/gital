/** The natural keys of rows two devices make on their own; every other row takes a uuidv7 where it is made. */

export { deterministicId } from "../kit/db/ids";

export const naturalKeys = {
  /**
   * An item on a list (`docs/ARCHITECTURE.md`, Tables): one row per product,
   * which is 2.5's merge. The `:0` counted finished shops once; rows already
   * on devices were made under it, so it stays.
   */
  openItem: (listId: string, foldedName: string) => `item:${listId}:${foldedName}:0`,
  /** A list's nth finished shop, so two members finishing at once write one. */
  shop: (listId: string, number: number) => `shop:${listId}:${number}`,
  /** What a shop bought of a product: history's own row, apart from the list's. */
  boughtItem: (shopId: string, foldedName: string) => `bought:${shopId}:${foldedName}`,
  /** A product as its person keeps it: the star, and later the aisle. The person joins the key with accounts. */
  product: (foldedName: string) => `product:${foldedName}`,
  /** A product at home. The Kiler joins the key on the server (migration 12), so a household's members write one row. */
  pantryItem: (foldedName: string) => `pantry:${foldedName}`,
  /** What a bought item brought home, so a shop seen twice adds it once (SPEC 12.9). */
  arrival: (boughtItemId: string) => `arrival:${boughtItemId}`,
};
