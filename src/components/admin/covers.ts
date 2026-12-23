import { placeholders } from "@/db/placeholders";
import type { Cover } from "./fields";

/** The covers that ship with the site, for projects without a picture of their own yet. */
export const readyCovers: Cover[] = placeholders.map(({ cover, coverAlt }) => ({
  src: cover,
  alt: coverAlt ?? "",
}));
