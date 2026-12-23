import { type ReactNode, ViewTransition } from "react";

/**
 * Around the content of every page: it fades out as visitors leave and the next one fades in, while the 3D
 * scene behind keeps moving. It has to be in each page, because a layout stays where it is, and outside of
 * any element, or React doesn't see it come and go.
 */
export function PageFade({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      {children}
    </ViewTransition>
  );
}
