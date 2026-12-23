import { Suspense } from "react";
import { Waiting } from "@/components/admin/waiting";

/**
 * The boundary sits above both editor pages on purpose. Saving a new project moves from one to the other,
 * and React keeps the old editor, with whatever is being typed, on screen until the next one is ready.
 */
export default function EditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="shell pt-8">
          <Waiting rows={4} />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}
