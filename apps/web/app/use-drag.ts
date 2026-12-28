'use client';
import type { View } from '@himay/map';
import { type PointerEvent, type RefObject, useRef } from 'react';

type Hand = { id: number; x: number; y: number; at: number; far: number };
type Event = PointerEvent<HTMLCanvasElement>;

/** A short press picks what is under it, a longer way turns the thread in space. Two presses turn it back. */
export function useDrag(view: RefObject<View | null>, onPick?: (id: string | null) => void) {
  const hand = useRef<Hand | null>(null);
  const near = ({ clientX, clientY, pointerType, currentTarget }: Event) => {
    const { left, top } = currentTarget.getBoundingClientRect();
    return view.current?.near(clientX - left, clientY - top, pointerType === 'touch' ? 24 : 14) ?? null;
  };
  const drop = () => {
    hand.current = null;
    view.current?.letGo();
  };
  return {
    onPointerDown(event: Event) {
      if (hand.current || event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      view.current?.press(event.clientX, event.clientY, event.pointerType === 'touch' ? 24 : 12);
      hand.current = { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, far: 0 };
    },
    onPointerMove(event: Event) {
      const held = hand.current;
      const [x, y, at] = [event.clientX, event.clientY, event.timeStamp];
      if (held?.id === event.pointerId) {
        const [dx, dy] = [x - held.x, y - held.y];
        const far = held.far + Math.hypot(dx, dy);
        // A hand that only trembles still means to press.
        if (far > 6) view.current?.turn(dx, dy, (at - held.at) / 1000);
        hand.current = { ...held, x, y, at, far };
        event.currentTarget.style.cursor = far > 6 ? 'grabbing' : '';
        if (far > 6) return view.current?.hover(null);
      }
      const id = onPick && event.pointerType !== 'touch' ? near(event) : null;
      view.current?.hover(id);
      event.currentTarget.style.cursor = id ? 'pointer' : 'grab';
    },
    onPointerUp(event: Event) {
      const held = hand.current;
      if (held?.id !== event.pointerId) return;
      drop();
      if (held.far <= 6) onPick?.(near(event));
    },
    onPointerCancel: drop,
    onPointerLeave: () => view.current?.hover(null),
    onDoubleClick: () => view.current?.front(),
  };
}

/** Tells the map where the pointer is, wherever on the page. Returns how to stop. */
export function followPointer({ follow, leave }: View) {
  const move = ({ clientX, clientY, timeStamp }: globalThis.PointerEvent) =>
    follow(clientX, clientY, timeStamp);
  // A finger that is up is nowhere. A mouse still is.
  const up = ({ pointerType }: globalThis.PointerEvent) => pointerType !== 'mouse' && leave();
  const page = document.documentElement;
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up);
  page.addEventListener('pointerleave', leave);
  return () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    page.removeEventListener('pointerleave', leave);
  };
}
