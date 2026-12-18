import { useRef, useState, type PointerEvent, type ReactNode } from "react";

type DialogOffset = { x: number; y: number };
type DialogDragStart = {
  offset: DialogOffset;
  rect: { left: number; top: number; width: number; height: number };
  viewport: { width: number; height: number };
};
type DragDelta = { x: number; y: number };

function clampDelta(
  delta: number,
  leadingEdge: number,
  size: number,
  viewportSize: number,
): number {
  const min = 12 - leadingEdge;
  const max = viewportSize - 12 - leadingEdge - size;
  if (min > max) return (viewportSize - size) / 2 - leadingEdge;
  return Math.max(min, Math.min(max, delta));
}

export function getDraggableDialogOffset(
  start: DialogDragStart,
  delta: DragDelta,
): DialogOffset {
  return {
    x:
      start.offset.x +
      clampDelta(delta.x, start.rect.left, start.rect.width, start.viewport.width),
    y:
      start.offset.y +
      clampDelta(delta.y, start.rect.top, start.rect.height, start.viewport.height),
  };
}

type DraggableDialogProps = {
  children: ReactNode;
  title: ReactNode;
  titleId: string;
  description?: ReactNode;
};

export function DraggableDialog({
  children,
  title,
  titleId,
  description,
}: DraggableDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragStart = useRef<
    (DialogDragStart & { pointerId: number; clientX: number; clientY: number }) | null
  >(null);
  const [offset, setOffset] = useState<DialogOffset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || event.pointerType === "touch") return;
    if (
      event.target instanceof Element &&
      event.target.closest("button, input, select, textarea, a, label, [role='button']")
    ) {
      return;
    }

    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    dragStart.current = {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      offset,
      rect,
      viewport: { width: window.innerWidth, height: window.innerHeight },
    };
    dialog.setPointerCapture(event.pointerId);
    setDragging(true);
    event.preventDefault();
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    setOffset(
      getDraggableDialogOffset(start, {
        x: event.clientX - start.clientX,
        y: event.clientY - start.clientY,
      }),
    );
  }

  function stopDragging(event: PointerEvent<HTMLDivElement>) {
    if (dragStart.current?.pointerId !== event.pointerId) return;
    dragStart.current = null;
    setDragging(false);
  }

  return (
    <div
      ref={dialogRef}
      className={`grid w-full max-w-md gap-3 rounded-[12px] border border-ekd-brown/15 bg-white p-5 shadow-lg ${
        dragging ? "select-none cursor-grabbing" : "cursor-grab"
      }`}
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? `${titleId}-description` : undefined}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDragging}
      onPointerCancel={stopDragging}
      onLostPointerCapture={stopDragging}
    >
      <header>
        <h2 id={titleId} className="font-display m-0 text-xl text-ekd-brown">
          {title}
        </h2>
        {description ? (
          <p
            id={`${titleId}-description`}
            className="m-0 mt-1 text-sm text-ekd-charcoal/65"
          >
            {description}
          </p>
        ) : null}
      </header>
      {children}
    </div>
  );
}
