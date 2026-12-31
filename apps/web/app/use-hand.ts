'use client';
import type { Found, View } from '@himay/map';
import { type PointerEvent, type RefObject, useEffect, useRef } from 'react';

type Hand = { id: number; x: number; y: number; far: number };
type Event = PointerEvent<HTMLCanvasElement>;

/** A short press opens what is under it, a longer way takes a ball along or rolls the one in front. */
export function useHand(
  view: RefObject<View | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  onFound?: (found: Found) => void,
) {
  const hand = useRef<Hand | null>(null);
  const place = ({ clientX, clientY, currentTarget }: Event) => {
    const { left, top } = currentTarget.getBoundingClientRect();
    return [clientX - left, clientY - top] as const;
  };
  const near = (event: Event) =>
    onFound ? (view.current?.near(...place(event), event.pointerType === 'touch' ? 24 : 8) ?? null) : null;
  const drop = () => {
    hand.current = null;
    view.current?.letGo();
  };
  // A finger on a ball takes the ball. Beside it, it moves the page.
  useEffect(() => {
    const element = canvas.current as HTMLCanvasElement;
    const hold = (event: TouchEvent) => {
      const touch = event.touches[0];
      const { left, top } = element.getBoundingClientRect();
      if (touch && view.current?.grabs(touch.clientX - left, touch.clientY - top)) event.preventDefault();
    };
    element.addEventListener('touchstart', hold, { passive: false });
    return () => element.removeEventListener('touchstart', hold);
  }, [canvas, view]);

  return {
    onPointerDown(event: Event) {
      if (hand.current || event.button) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.hand = 'true';
      const [x, y] = place(event);
      view.current?.press(x, y);
      hand.current = { id: event.pointerId, x, y, far: 0 };
    },
    onPointerMove(event: Event) {
      const held = hand.current;
      const [x, y] = place(event);
      const { style } = event.currentTarget;
      if (held?.id === event.pointerId) {
        const [dx, dy] = [x - held.x, y - held.y];
        const far = held.far + Math.hypot(dx, dy);
        // A hand that only trembles still means to press.
        if (far > 6) view.current?.drag(dx, dy, x, y);
        hand.current = { ...held, x, y, far };
        if (far > 6) style.cursor = 'grabbing';
        return;
      }
      view.current?.point(x, y);
      style.cursor = near(event) ? 'pointer' : '';
    },
    onPointerUp(event: Event) {
      const held = hand.current;
      if (held?.id !== event.pointerId) return;
      const found = held.far <= 6 ? near(event) : undefined;
      drop();
      event.currentTarget.style.cursor = '';
      if (found !== undefined) onFound?.(found);
      // A finger that is up is nowhere. A mouse still is.
      if (event.pointerType !== 'mouse') view.current?.leave();
    },
    onPointerCancel() {
      drop();
      view.current?.leave();
    },
    onPointerLeave: () => view.current?.leave(),
  };
}
