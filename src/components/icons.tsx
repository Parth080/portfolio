import type { SVGProps } from "react";

function Icon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

export const ArrowIcon = () => (
  <Icon>
    <path d="M4 10h12M11 5l5 5-5 5" />
  </Icon>
);
export const BackIcon = () => (
  <Icon>
    <path d="M16 10H4M9 5l-5 5 5 5" />
  </Icon>
);
export const OutIcon = () => (
  <Icon>
    <path d="M6.5 13.5 14 6M7.5 6H14v6.5" />
  </Icon>
);
export const DownArrowIcon = () => (
  <Icon className="motion-safe:animate-[nudge_1.6s_ease-in-out_infinite]">
    <path d="M10 4v12M5 11l5 5 5-5" />
  </Icon>
);
export const DownIcon = () => (
  <Icon>
    <path d="M10 3.5v9.5M5.5 9 10 13.5 14.5 9M4 16.5h12" />
  </Icon>
);
export const CopyIcon = () => (
  <Icon>
    <rect x="7" y="7" width="9.5" height="9.5" rx="1.8" />
    <path d="M13 7V5.3A1.8 1.8 0 0 0 11.2 3.5H5.3A1.8 1.8 0 0 0 3.5 5.3v5.9A1.8 1.8 0 0 0 5.3 13H7" />
  </Icon>
);
export const CheckIcon = () => (
  <Icon>
    <path d="m4 10.5 4 4 8-9" />
  </Icon>
);
export const GitHubIcon = () => (
  <svg
    viewBox="0 0 16 16"
    width="20"
    height="20"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M8 .7a7.3 7.3 0 0 0-2.3 14.2c.36.07.5-.16.5-.35v-1.26c-2.03.44-2.46-.86-2.46-.86-.33-.84-.81-1.07-.81-1.07-.66-.45.05-.44.05-.44.73.05 1.12.75 1.12.75.65 1.12 1.71.8 2.13.6.07-.46.25-.79.46-.97-1.62-.18-3.32-.81-3.32-3.6 0-.8.28-1.45.75-1.96-.08-.18-.33-.92.07-1.93 0 0 .61-.2 2 .75a7 7 0 0 1 3.65 0c1.4-.95 2-.75 2-.75.4 1 .15 1.75.08 1.93.46.51.75 1.16.75 1.96 0 2.8-1.7 3.42-3.33 3.6.26.23.5.67.5 1.36v2.01c0 .2.13.43.5.35A7.3 7.3 0 0 0 8 .7Z" />
  </svg>
);

/** The mark: a ring of light with a disc in it, which is both an eye and a speaker. */
export function Mark({ size = 34 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 34 34"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
    >
      <circle cx="17" cy="17" r="13.5" stroke="currentColor" strokeWidth="3" />
      <circle cx="17" cy="17" r="6.5" fill="currentColor" />
    </svg>
  );
}
