/** The document in the scene about reading: how large it is printed, and what there is to find on it. */
export const PRINT = { wide: 1024, high: 1384 };
export type Kind =
  "Title" | "Number" | "Address" | "Date" | "Table" | "Total" | "Signature";
export const boxes: Record<
  Kind,
  readonly [x: number, y: number, w: number, h: number]
> = {
  Title: [64, 84, 440, 128],
  Number: [676, 84, 284, 128],
  Address: [64, 282, 440, 168],
  Date: [676, 282, 284, 112],
  Table: [64, 528, 896, 418],
  Total: [560, 1012, 400, 104],
  Signature: [64, 1172, 440, 142],
};

/** How far down the page a box ends, from 0 to 1. Once the reading is there, what stands in it is known. */
export const end = (kind: Kind) => {
  const [, y, , h] = boxes[kind];
  return (y + h) / PRINT.high;
};
/** How far the reading line is down the page: a little beyond both edges, so that all of it is read. */
export const line = (scan: number) => scan * 1.04 - 0.02;
/** How much of the reading it takes to get to the end of a box. */
export const reached = (kind: Kind) => (end(kind) + 0.02) / 1.04;

/** What stands on the robot's display once it is found, in as few letters as possible. */
export const found = [
  { at: reached("Number"), say: "1042" },
  { at: reached("Date"), say: "Mar 31" },
  { at: reached("Table"), say: "3 rows" },
  { at: reached("Total"), say: "$4,920" },
  { at: reached("Signature"), say: "Signed" },
];
