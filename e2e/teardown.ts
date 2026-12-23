import { rmSync } from "node:fs";

/**
 * The tests leave a build of the test database in .next. Without its id, `pnpm start` asks for a new
 * build instead of quietly serving that one.
 */
export default () => rmSync(".next/BUILD_ID", { force: true });
