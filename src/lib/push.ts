/** "new": the visitor pushes on purpose. "on": they keep turning a wheel at the same speed. "": the rest of a push that was already told, or too little to count. */
export type Push = { kind: "new" | "on" | ""; /** Pushed sideways instead of up or down. */ side: boolean; /** 1 is onward, -1 is back. */ way: number; /** How far, in pixels. */ by: number };

/**
 * Tells one push of a mouse wheel or touchpad from the next. A flick on a touchpad goes on sending movement for
 * about a second; only a rise in speed, a turn back or a pause means that the visitor pushed again.
 */
export function pushes() {
  let last = -1e4, wait = 0, x = 0, y = 0, side: boolean | undefined, way = 0, back = 0, told = 0, speed = 0, peak = 0, low = 0;
  return (e: WheelEvent): Push => {
    const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1, dx = e.deltaX * unit, dy = e.deltaY * unit, size = Math.max(Math.abs(dx), Math.abs(dy));
    const nothing: Push = { kind: "", side: side ?? Math.abs(dx) > Math.abs(dy), way, by: 0 };
    if (!size) return nothing;
    const { wheelDeltaX = 0, wheelDeltaY = 0 } = e as WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number }, ticks = Math.abs(wheelDeltaY || wheelDeltaX);
    const notch = e.deltaMode === 1 || (size >= 40 && ticks >= 120 && ticks % 120 === 0); // a wheel that clicks, not a touchpad
    const before = wait; wait = Math.max(1, e.timeStamp - last); last = e.timeStamp;
    // A wheel that spins freely clicks slower and slower. On a busy computer the events of one flick arrive late and added up, so after a gap
    // the movement is compared with what was still to come of it: a new push begins small.
    const due = speed * 325, paused = notch ? wait > 500 || (wait > 200 && wait > before * 2.2) : wait > 1500 || (wait > 400 && due < 40) || (wait > 150 && size < due * (1 - Math.exp(-wait / 325)) * 0.4);
    if (paused) { x = y = way = back = speed = peak = low = wait = 0; side = undefined; }
    else {
      const k = Math.exp(-wait / 60); speed = speed * k + (size / wait) * (1 - k); peak *= Math.exp(-wait / 2500);
    }
    const tell = (kind: Push["kind"], by: number): Push => { if (kind === "new") { told = e.timeStamp; peak = low = speed; } return { kind, side: !!side, way, by: Math.abs(by) }; };
    if (side === undefined) { // a hand resting on the touchpad moves it a little: that is no push yet
      x += dx; y += dy;
      if (Math.max(Math.abs(x), Math.abs(y)) < 8) return nothing;
      side = Math.abs(x) > Math.abs(y); way = Math.sign(side ? x : y);
      return tell("new", side ? x : y);
    }
    const d = side ? dx : dy;
    if (d * way < 0) {
      back += Math.abs(d);
      if (back < 20) return nothing;
      way = -way; const by = back; back = 0; return tell("new", by);
    }
    back = 0;
    if (speed > low * 1.3 + 0.18 && low < peak * 0.7) { if (e.timeStamp - told > 350) return tell("new", d); }
    else if (speed > peak) peak = low = speed;
    else low = Math.min(low, speed);
    return tell(notch && speed > peak * 0.65 ? "on" : "", d);
  };
}
