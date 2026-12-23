"use client";

import { useSyncExternalStore } from "react";

const day = { day: "numeric", month: "short", year: "numeric" } as const;
const never = () => () => {};

/** A date and time in the reader's own time zone. The server can't know that, so it sends the UTC day first. */
export function When({ date }: { date: Date }) {
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  const format = new Intl.DateTimeFormat(
    "en-GB",
    inBrowser
      ? { ...day, hour: "2-digit", minute: "2-digit" }
      : { ...day, timeZone: "UTC" },
  );
  return <time dateTime={date.toISOString()}>{format.format(date)}</time>;
}
