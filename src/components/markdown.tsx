import rehypeShiki from "@shikijs/rehype";
import { cacheLife } from "next/cache";
import { MarkdownAsync } from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders a project write-up on the server, once per distinct text. Raw HTML in the source is ignored. */
export async function Markdown({ source }: { source: string }) {
  "use cache";
  cacheLife("max");
  return (
    <div className="prose">
      <MarkdownAsync
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          [
            rehypeShiki,
            {
              themes: {
                light: "github-light-high-contrast",
                dark: "github-dark-high-contrast",
              },
              defaultColor: "light-dark()",
              lazy: true,
              fallbackLanguage: "text",
            },
          ],
        ]}
        components={{
          // Wide tables scroll inside their own box instead of stretching the page.
          table: ({ node, ...props }) => (
            <div className="table-scroll">
              <table {...props} />
            </div>
          ),
          img: ({ src, alt }) => (
            // biome-ignore lint/performance/noImgElement: sizes of images inside a write-up are not known ahead
            <img
              src={typeof src === "string" ? src : undefined}
              alt={alt ?? ""}
              loading="lazy"
            />
          ),
          // The page title is the only h1.
          h1: ({ node, ...props }) => <h2 {...props} />,
        }}
      >
        {source}
      </MarkdownAsync>
    </div>
  );
}
