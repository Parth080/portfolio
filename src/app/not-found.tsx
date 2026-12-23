import { Lost } from "@/components/lost";
import { SiteShell } from "@/components/site-shell";

/** For addresses outside the site's own folder, which come without its layout. */
export default function NotFound() {
  return (
    <SiteShell>
      <Lost />
    </SiteShell>
  );
}
