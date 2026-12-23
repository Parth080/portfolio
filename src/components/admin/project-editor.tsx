"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { BackIcon, OutIcon } from "@/components/icons";
import type { Project } from "@/db/schema";
import { slugify } from "@/lib/project-input";
import { saveProject } from "@/server/project-actions";
import { deleteAndLeave } from "./actions";
import { BodyField } from "./body-field";
import { ConfirmDialog } from "./confirm-dialog";
import { CoverField } from "./cover-field";
import {
  blankFields,
  type Change,
  type Cover,
  type Errors,
  fingerprint,
  placeErrors,
  type Status,
  toDraft,
  toFields,
} from "./fields";
import {
  type Caret,
  caretIn,
  endHandoff,
  handOver,
  placeCaret,
  takeOver,
} from "./handoff";
import { TrashIcon } from "./icons";
import { useKeepClear } from "./keep-clear";
import { RowsField } from "./rows-field";
import { StatusTag } from "./status-tag";
import { accent, danger, quiet, textLink } from "./styles";
import { TextArea, TextField } from "./text-field";
import { GuardedLink, useUnsaved } from "./unsaved";

type Props = { project: Project | null; covers: Cover[] };

export function ProjectEditor(props: Props) {
  // A new visit starts from the saved copy. Back and forward return to whatever was being typed.
  const { bfcacheId } = useRouter();
  return <Editor key={bfcacheId} {...props} />;
}

function opening(project: Project | null, cover: Cover) {
  const passed = project && takeOver(project.id);
  if (passed) return { ...passed, ...passed.now() };
  const fields = project ? toFields(project) : blankFields(cover);
  return {
    fields,
    saved: fingerprint(fields),
    status: project?.status ?? ("draft" as const),
    note: null,
    caret: null as Caret | null,
  };
}

/** "github.com/me" is an address too. Finish it, as a browser would. */
const withScheme = (address: string) => {
  const url = address.trim();
  return /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]|$)/.test(url)
    ? `https://${url}`
    : url;
};

function Editor({ project, covers }: Props) {
  const router = useRouter();
  const unsaved = useUnsaved();
  const me = useId();
  const form = useRef<HTMLFormElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useKeepClear(bar);

  const [start] = useState(() => opening(project, covers[0]));
  const [id, setId] = useState(project?.id ?? null);
  const [fields, setFields] = useState(start.fields);
  const [status, setStatus] = useState<Status>(start.status);
  const [saved, setSaved] = useState({
    print: start.saved,
    slug: project?.slug ?? "",
  });
  const [note, setNote] = useState(start.note);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<"signed-out" | string | null>(null);
  const [failures, setFailures] = useState(0);
  const [saving, startSaving] = useTransition();
  const [asking, setAsking] = useState(false);
  const [removing, startRemoving] = useTransition();

  const dirty = fingerprint(fields) !== saved.print;
  const live = status === "published";
  const marked = Object.keys(errors).length;

  useEffect(() => {
    unsaved.mark(me, dirty);
    return () => unsaved.mark(me, false);
  }, [unsaved, me, dirty]);

  // Always the text as it is on screen, for the handoff.
  const latest = useRef(fields);
  useEffect(() => {
    latest.current = fields;
  }, [fields]);
  // Before anything else can be typed, so no key press falls between the two editors.
  useLayoutEffect(() => {
    if (start.caret) placeCaret(form.current, start.caret);
    endHandoff();
  }, [start]);

  useEffect(() => {
    if (failures > 0)
      form.current
        ?.querySelector<HTMLElement>("[aria-invalid=true], [data-problem]")
        ?.focus();
  }, [failures]);

  /** `names` are the fields that changed, so their errors can go. */
  const set = (change: Change, names = Object.keys(change)) => {
    setFields((now) => ({
      ...now,
      ...(typeof change === "function" ? change(now) : change),
    }));
    setErrors((now) =>
      names.some((n) => n in now)
        ? Object.fromEntries(
            Object.entries(now).filter(([n]) => !names.includes(n)),
          )
        : now,
    );
    setNote(null);
  };
  const bind = (
    name: "summary" | "year" | "role" | "stack" | "repoUrl" | "liveUrl",
  ) => ({
    name,
    value: fields[name],
    error: errors[name],
    autoComplete: "off",
    onChange: (e: { target: { value: string } }) =>
      set({ [name]: e.target.value }),
  });
  const bindAddress = (name: "repoUrl" | "liveUrl") => ({
    ...bind(name),
    type: "url",
    onBlur: () => {
      const full = withScheme(fields[name]);
      if (full !== fields[name]) set({ [name]: full });
    },
  });

  const save = (next: Status, then?: (id: string) => void) => {
    if (saving || removing) return;
    const print = fingerprint(fields);
    const { draft, rows } = toDraft(fields, next);
    setNote(null);
    setProblem(null);
    setErrors({});
    startSaving(async () => {
      try {
        const result = await saveProject(id, draft);
        if (!result.ok) {
          const { form: whole, ...placed } = placeErrors(result.errors, rows);
          // No title means no address yet either. One message is enough.
          if (placed.title && !draft.slug) delete placed.slug;
          setErrors(placed);
          setProblem(result.signedOut ? "signed-out" : (whole ?? null));
          setFailures((n) => n + 1);
          return;
        }
        const done =
          next === "published"
            ? live
              ? "Saved. The public page is up to date."
              : "Published. It’s on your site now."
            : live
              ? "Taken off your site. It’s a draft again."
              : "Draft saved.";
        setSaved({ print, slug: draft.slug.trim() });
        setStatus(next);
        setNote(done);
        setId(result.id);
        if (then) then(result.id);
        else if (!id) {
          handOver({
            id: result.id,
            status: next,
            saved: print,
            note: done,
            now: () => ({
              fields: latest.current,
              caret: caretIn(form.current),
            }),
          });
          router.replace(`/admin/projects/${result.id}`, { scroll: false });
        }
      } catch (error) {
        unstable_rethrow(error);
        console.error("Saving failed", error);
        setProblem(
          "Not saved: the server didn’t answer properly. Your text is still here, so try again.",
        );
      }
    });
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (
      !(e.metaKey || e.ctrlKey) ||
      e.altKey ||
      e.shiftKey ||
      e.key.toLowerCase() !== "s"
    )
      return;
    e.preventDefault();
    if (!document.querySelector("dialog[open]")) save(status);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  const remove = () => {
    if (!id) return;
    startRemoving(async () => {
      try {
        await deleteAndLeave(id);
      } catch (error) {
        unstable_rethrow(error);
        console.error("Deleting failed", error);
        setAsking(false);
        setProblem(
          "Not deleted: the server didn’t answer properly. Try again.",
        );
      }
    });
  };

  const name = fields.title.trim() || (id ? "Untitled project" : "New project");
  const moved = live && saved.slug !== fields.slug;

  return (
    <form ref={form} noValidate onSubmit={(e) => e.preventDefault()}>
      <div className="shell pt-5 pb-16 lg:pt-7">
        <GuardedLink
          href="/admin"
          className="-ml-3 inline-flex h-11 items-center gap-2 rounded-xl px-3 text-muted hover:bg-raised hover:text-ink"
        >
          <BackIcon />
          All projects
        </GuardedLink>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="display min-w-0 text-title break-words">{name}</h1>
          <StatusTag status={status} />
        </div>

        <div className="mt-9 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div className="grid content-start gap-8">
            <TextField
              label="Title"
              name="title"
              hint="Short ones work best. It’s set very large on the page."
              value={fields.title}
              error={errors.title}
              autoComplete="off"
              onChange={(e) => {
                const title = e.target.value;
                // The address follows the title until it is edited by hand or the project goes live.
                set(
                  (now) =>
                    !live && now.slug === slugify(now.title)
                      ? { title, slug: slugify(title) }
                      : { title },
                  ["title", "slug"],
                );
              }}
            />
            <TextField
              label="Address"
              lead="/projects/"
              name="slug"
              value={fields.slug}
              error={errors.slug}
              hint={
                moved
                  ? `This page is live. If you change its address, links people have to /projects/${saved.slug} stop working.`
                  : undefined
              }
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => set({ slug: e.target.value })}
            />
            <TextArea
              label="Summary"
              hint="One or two sentences. Shown next to the cover and in search results."
              rows={2}
              {...bind("summary")}
            />
            <BodyField
              value={fields.body}
              error={errors.body}
              onChange={(body) => set({ body })}
            />
            <RowsField
              name="results"
              legend="Results"
              hint="The numbers that show it worked. They get large type near the top of the page."
              item="result"
              add="Add a result"
              max={6}
              columns={[
                {
                  part: "value",
                  label: "Number",
                  placeholder: "5×",
                },
                {
                  part: "label",
                  label: "What it means",
                  placeholder: "faster inference",
                },
              ]}
              rows={fields.results}
              errors={errors}
              onChange={(results, edited) =>
                set({ results }, ["results", edited ?? ""])
              }
            />
          </div>

          <div className="grid content-start gap-10">
            <CoverField
              cover={fields.cover}
              alt={fields.coverAlt}
              ready={covers}
              error={errors.cover}
              altError={errors.coverAlt}
              onChange={(change) => set(change, ["cover", "coverAlt"])}
            />
            <div className="grid gap-6">
              <TextField
                label="GitHub link"
                placeholder="https://github.com/…"
                {...bindAddress("repoUrl")}
              />
              <TextField
                label="Live link"
                placeholder="https://…"
                {...bindAddress("liveUrl")}
              />
              <RowsField
                name="links"
                legend="More links"
                hint="A paper, a video, a model card."
                item="link"
                add="Add a link"
                max={8}
                stacked
                columns={[
                  { part: "label", label: "Name", placeholder: "Paper" },
                  {
                    part: "url",
                    label: "Link",
                    placeholder: "https://…",
                    type: "url",
                    onBlur: withScheme,
                  },
                ]}
                rows={fields.links}
                errors={errors}
                onChange={(links, edited) =>
                  set({ links }, ["links", edited ?? ""])
                }
              />
            </div>
            <div className="grid gap-6">
              <TextField label="When" placeholder="2026" {...bind("year")} />
              <TextField
                label="Your role"
                placeholder="Sole developer"
                {...bind("role")}
              />
              <TextField
                label="Built with"
                hint="Separate with commas."
                placeholder="PyTorch, FastAPI, Redis"
                {...bind("stack")}
              />
            </div>
          </div>
        </div>

        {id && (
          <div className="mt-16 flex flex-wrap items-center justify-between gap-x-10 gap-y-4 border-t border-line pt-7">
            <p className="text-muted">
              Deleting a project removes it for good.
            </p>
            <button
              type="button"
              className={danger}
              onClick={() => setAsking(true)}
            >
              <TrashIcon />
              Delete project
            </button>
          </div>
        )}
      </div>

      <div
        ref={bar}
        className="sticky bottom-0 z-30 border-t border-line bg-ground"
      >
        <div className="shell flex flex-col gap-x-8 gap-y-2.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="status" className="min-w-0 leading-snug">
            {saving ? (
              "Saving…"
            ) : problem === "signed-out" ? (
              <span className="font-semibold text-danger">
                Not saved, because you’re signed out. Your text is still here.{" "}
                <a
                  href="/admin/login"
                  target="_blank"
                  rel="noopener"
                  className={textLink}
                >
                  Sign in again
                </a>{" "}
                (it opens in a new tab), then save.
              </span>
            ) : problem ? (
              <span className="font-semibold text-danger">{problem}</span>
            ) : marked > 0 ? (
              <span className="font-semibold text-danger">
                Not saved.{" "}
                {marked === 1
                  ? "Fix the marked field"
                  : `Fix the ${marked} marked fields`}
                , then save again.
              </span>
            ) : dirty ? (
              <span className="font-semibold">Unsaved changes</span>
            ) : (
              <span className="text-muted">
                {note ?? (id ? "Everything is saved." : "Nothing to save yet.")}
              </span>
            )}
          </div>
          <div className="flex shrink-0 gap-2 sm:gap-3">
            {live ? (
              <>
                <a
                  href={`/projects/${saved.slug}`}
                  target="_blank"
                  rel="noopener"
                  className={`${quiet} max-sm:px-3.5`}
                >
                  <OutIcon />
                  View page
                </a>
                <button
                  type="button"
                  className={`${quiet} max-sm:px-3.5`}
                  disabled={saving}
                  onClick={() => save("draft")}
                >
                  Unpublish
                </button>
                <button
                  type="button"
                  className={`${accent} max-sm:flex-1`}
                  disabled={saving}
                  onClick={() => save("published")}
                >
                  Save
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={`${quiet} max-sm:px-3.5`}
                  disabled={saving}
                  onClick={() => {
                    const show = (saved: string) =>
                      router.push(`/admin/projects/${saved}/preview`);
                    if (id && !dirty) show(id);
                    else save("draft", show);
                  }}
                >
                  Preview
                </button>
                <button
                  type="button"
                  className={`${quiet} max-sm:px-3.5`}
                  disabled={saving}
                  onClick={() => save("draft")}
                >
                  Save draft
                </button>
                <button
                  type="button"
                  className={`${accent} max-sm:flex-1`}
                  disabled={saving}
                  onClick={() => save("published")}
                >
                  Publish
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={asking}
        title={`Delete “${name}”?`}
        confirm={removing ? "Deleting…" : "Delete project"}
        cancel="Keep it"
        busy={removing}
        onConfirm={remove}
        onClose={() => setAsking(false)}
      >
        <p>
          {live
            ? "It comes off your site straight away, and it can’t be brought back."
            : "It can’t be brought back."}
        </p>
      </ConfirmDialog>
    </form>
  );
}
