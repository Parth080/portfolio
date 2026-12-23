"use client";

import { MotionConfig, Reorder, useDragControls } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { landing } from "@/lib/landing";
import type { ProjectRow } from "@/server/admin-queries";
import { reorderProjects } from "@/server/project-actions";
import { GripIcon, LowerIcon, RaiseIcon } from "./icons";
import { StatusTag } from "./status-tag";
import { errorText, iconButton } from "./styles";
import { When } from "./when";

const ids = (projects: ProjectRow[]) => projects.map((p) => p.id);

export function ProjectList({ projects }: { projects: ProjectRow[] }) {
  const [order, setOrder] = useState(() => ids(projects));
  /** The order the server has, or is being sent. */
  const [sent, setSent] = useState(order);
  const [shown, setShown] = useState(projects);
  const [saving, startSaving] = useTransition();
  const [failed, setFailed] = useState(false);
  const [said, setSaid] = useState("");
  // A new list from the server wins, but not while a move is still on its way there.
  if (shown !== projects && !saving) {
    setShown(projects);
    setOrder(ids(projects));
    setSent(ids(projects));
  }

  // Letting go right after a row changes place can come before React has rendered that change.
  const latest = useRef(order);
  useEffect(() => {
    latest.current = order;
  }, [order]);

  // Moving a row down takes its button out of the page and back in, which drops the focus on it.
  const pressed = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (order.length) pressed.current?.focus();
    pressed.current = null;
  }, [order]);

  const list = useRef<HTMLUListElement>(null);
  /** Dragging moves a row one place per frame, so after a quick flick it can still be on its way. */
  const land = (moved: ProjectRow, y: number) => {
    if (!list.current) return;
    const rows = [...list.current.children] as HTMLElement[];
    const next = landing(
      latest.current,
      (id) => rows[order.indexOf(id)]?.offsetHeight ?? 0,
      moved.id,
      y - list.current.getBoundingClientRect().top - scrollY,
    );
    if (next.some((id, i) => id !== sent[i])) save(next, moved);
    else setOrder(next);
  };

  const save = (next: string[], moved: ProjectRow) => {
    setOrder(next);
    setSent(next);
    setFailed(false);
    setSaid(
      `${moved.title} is now ${next.indexOf(moved.id) + 1} of ${next.length}.`,
    );
    startSaving(async () => {
      try {
        await reorderProjects(next);
      } catch (error) {
        unstable_rethrow(error);
        console.error("Saving the order failed", error);
        setOrder(ids(projects));
        setSent(ids(projects));
        setFailed(true);
        setSaid("");
      }
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <p className="mt-2 text-muted max-sm:hidden">
        Drag a project, or use its arrows, to change the order on your site.
      </p>
      <p className="mt-2 text-muted sm:hidden">
        Use the arrows to change the order on your site.
      </p>
      {failed && (
        <p role="alert" className={errorText}>
          The new order wasn’t saved, so the list is back as it was. Check your
          connection and try again.
        </p>
      )}
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      <Reorder.Group
        ref={list}
        axis="y"
        values={order}
        onReorder={(next) => {
          latest.current = next;
          setOrder(next);
        }}
        className="mt-6 border-t border-line"
      >
        {order.map((id, i) => {
          const project = shown.find((p) => p.id === id);
          if (!project) return null;
          const step =
            (by: 1 | -1) => (e: { currentTarget: HTMLButtonElement }) => {
              const to = i + by;
              if (to < 0 || to >= order.length) return;
              pressed.current = e.currentTarget;
              save(order.toSpliced(i, 1).toSpliced(to, 0, id), project);
            };
          return (
            <ProjectLine
              key={id}
              project={project}
              first={i === 0}
              last={i === order.length - 1}
              onUp={step(-1)}
              onDown={step(1)}
              // Motion only notes where the rows are when the list renders again, and its drag code can
              // arrive after the last time that happened. Without this, dragging may move nothing.
              onGrab={() => setOrder((now) => [...now])}
              onDrop={(y) => land(project, y)}
            />
          );
        })}
      </Reorder.Group>
    </MotionConfig>
  );
}

type Press = (e: { currentTarget: HTMLButtonElement }) => void;
type LineProps = {
  project: ProjectRow;
  first: boolean;
  last: boolean;
  onUp: Press;
  onDown: Press;
  onGrab: () => void;
  /** With where on the page it was let go. The handle is in the middle of the row. */
  onDrop: (y: number) => void;
};

function ProjectLine({
  project,
  first,
  last,
  onUp,
  onDown,
  onGrab,
  onDrop,
}: LineProps) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={project.id}
      // The arrow buttons are the keyboard way to do this.
      tabIndex={undefined}
      dragListener={false}
      dragControls={controls}
      onDragEnd={(_, { point }) => onDrop(point.y)}
      whileDrag={{ scale: 1.015, boxShadow: "0 14px 34px rgb(37 17 10 / 0.2)" }}
      className="relative flex items-center gap-3 border-b border-line bg-ground py-3 has-[a:hover]:bg-raised sm:gap-5"
    >
      <div
        aria-hidden="true"
        onPointerDown={(e) => {
          onGrab();
          controls.start(e);
        }}
        className="relative z-10 grid size-11 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted hover:bg-raised hover:text-ink active:cursor-grabbing max-sm:hidden"
      >
        <GripIcon />
      </div>
      <div className="relative h-14 w-[4.7rem] shrink-0 overflow-hidden rounded-lg bg-raised sm:h-[4.8rem] sm:w-[6.4rem]">
        <Image
          src={project.cover}
          alt=""
          fill
          sizes="7rem"
          loading="eager"
          className="object-cover"
          draggable={false}
        />
      </div>
      <div className="min-w-0 flex-1">
        {/* The link's box covers the whole row. */}
        <Link
          href={`/admin/projects/${project.id}`}
          className="display text-heading break-words after:absolute after:inset-0"
        >
          {project.title}
        </Link>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9375rem] text-muted">
          <StatusTag status={project.status} />
          <span className="max-sm:hidden">
            Edited <When date={project.updatedAt} />
          </span>
        </p>
      </div>
      <div className="relative z-10 flex">
        <button
          type="button"
          className={iconButton}
          aria-label={`Move ${project.title} up`}
          aria-disabled={first}
          onClick={onUp}
        >
          <RaiseIcon />
        </button>
        <button
          type="button"
          className={iconButton}
          aria-label={`Move ${project.title} down`}
          aria-disabled={last}
          onClick={onDown}
        >
          <LowerIcon />
        </button>
      </div>
    </Reorder.Item>
  );
}
