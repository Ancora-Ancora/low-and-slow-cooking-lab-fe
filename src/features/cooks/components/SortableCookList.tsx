import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type SensorDescriptor,
  type SensorOptions,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Cook } from "../api";
import { cookName } from "../cookName";
import { moveWithinGroup } from "../reorder";
import { CookCard } from "./CookCard";
import styles from "./SortableCookList.module.css";

/** A press this long starts a touch drag, so a plain swipe still scrolls. */
const TOUCH_DRAG_DELAY_MS = 250;

/** -1 is "Move up", 1 is "Move down". */
type Direction = -1 | 1;

const buttonKey = (id: string, by: Direction) => `${id}:${by}`;

/**
 * The home's cooks in the custom order, favorites then the others. Each group
 * is its own drag context, so a cook can be dragged, or moved up and down,
 * only within its group; `onReorder` gets the whole new list. After "Move up"
 * or "Move down" the focus stays on the moved cook (on its other move button
 * when it reached its group's end) and a polite live region says its place.
 */
export function SortableCookList({
  cooks,
  onReorder,
}: {
  cooks: Cook[];
  onReorder: (cooks: Cook[]) => void;
}) {
  const { t, i18n } = useTranslation();
  const sensors = useSensors(
    useSensor(TouchSensor, {
      activationConstraint: { delay: TOUCH_DRAG_DELAY_MS, tolerance: 5 },
    }),
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const focusNext = useRef<string | null>(null);
  const [status, setStatus] = useState("");

  // Reordering re-inserts the moved card's node, which can drop its focus.
  useLayoutEffect(() => {
    const key = focusNext.current;
    if (key === null) return;
    focusNext.current = null;
    buttons.current.get(key)?.focus();
  }, [cooks]);

  const groups = [
    cooks.filter((c) => c.favorite),
    cooks.filter((c) => !c.favorite),
  ].filter((group) => group.length > 0);
  const move = (id: string, to: number) =>
    onReorder(moveWithinGroup(cooks, id, to));
  const step = (group: Cook[], index: number, by: Direction) => {
    const to = index + by;
    if (to < 0 || to >= group.length) return;
    const cook = group[index];
    const atEnd = by === -1 ? to === 0 : to === group.length - 1;
    focusNext.current = buttonKey(cook.id, atEnd ? (-by as Direction) : by);
    setStatus(
      t("cooks.home.position", {
        name: cookName(cook, i18n.language),
        position: to + 1,
        count: group.length,
      }),
    );
    move(cook.id, to);
  };
  const buttonRef = (key: string) => (button: HTMLButtonElement | null) => {
    if (button) buttons.current.set(key, button);
    else buttons.current.delete(key);
  };

  return (
    <>
      {groups.map((group) => (
        <CookGroup
          key={group[0].favorite ? "favorites" : "others"}
          group={group}
          sensors={sensors}
          move={move}
          step={(index, by) => step(group, index, by)}
          buttonRef={buttonRef}
        />
      ))}
      <p className={styles.status} aria-live="polite">
        {status}
      </p>
    </>
  );
}

function CookGroup({
  group,
  sensors,
  move,
  step,
  buttonRef,
}: {
  group: Cook[];
  sensors: SensorDescriptor<SensorOptions>[];
  move: (id: string, to: number) => void;
  step: (index: number, by: Direction) => void;
  buttonRef: (key: string) => (button: HTMLButtonElement | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const ids = group.map((c) => c.id);
  const indexOf = (id: UniqueIdentifier) => ids.indexOf(String(id));
  const nameOf = (id: UniqueIdentifier) => {
    const cook = group.find((c) => c.id === id);
    return cook ? cookName(cook, i18n.language) : "";
  };
  const at = (id: UniqueIdentifier | undefined) => ({
    position: id === undefined ? 0 : indexOf(id) + 1,
    count: group.length,
  });
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      t("cooks.home.dragging.start", { name: nameOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t("cooks.home.position", {
            name: nameOf(active.id),
            ...at(over.id),
          })
        : undefined,
    onDragEnd: ({ active, over }) =>
      t("cooks.home.dragging.end", {
        name: nameOf(active.id),
        ...at(over?.id ?? active.id),
      }),
    onDragCancel: ({ active }) =>
      t("cooks.home.dragging.cancel", { name: nameOf(active.id) }),
  };

  function dragEnd({ active, over }: DragEndEvent) {
    if (over && active.id !== over.id)
      move(String(active.id), indexOf(over.id));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={dragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: t("cooks.home.dragging.instructions"),
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className={styles.list}>
          {group.map((cook, index) => (
            <SortableCookCard
              key={cook.id}
              cook={cook}
              first={index === 0}
              last={index === group.length - 1}
              onMove={(by) => step(index, by)}
              buttonRef={buttonRef}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableCookCard({
  cook,
  first,
  last,
  onMove,
  buttonRef,
}: {
  cook: Cook;
  first: boolean;
  last: boolean;
  onMove: (by: Direction) => void;
  buttonRef: (key: string) => (button: HTMLButtonElement | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: cook.id });
  const name = cookName(cook, i18n.language);

  return (
    <CookCard
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        zIndex: isDragging ? 1 : undefined,
        position: "relative",
      }}
      cook={cook}
      language={i18n.language}
      actions={
        <span className={styles.actions}>
          <button
            type="button"
            ref={buttonRef(buttonKey(cook.id, -1))}
            className={styles.button}
            aria-label={t("cooks.home.moveUp", { name })}
            aria-disabled={first}
            onClick={() => onMove(-1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
          <button
            type="button"
            ref={buttonRef(buttonKey(cook.id, 1))}
            className={styles.button}
            aria-label={t("cooks.home.moveDown", { name })}
            aria-disabled={last}
            onClick={() => onMove(1)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={`${styles.button} ${styles.handle}`}
            {...attributes}
            {...listeners}
            aria-label={t("cooks.home.drag", { name })}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
            </svg>
          </button>
        </span>
      }
    />
  );
}
