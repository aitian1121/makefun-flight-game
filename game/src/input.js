// Skyward Vale - keyboard and mouse input. Keys are tracked as a set
// so combinations (bank while climbing while boosting) just work; the
// mouse steers by offset from screen centre when the pilot moves it,
// and the wheel works the throttle lever. One-shot actions (pause,
// mute, start) are queued as events for the state machine.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.events = [];
    this.mouseX = 0.5; // 0..1 across the canvas
    this.mouseY = 0.5;
    this.mouseActive = false;
    this.mouseIdleFor = 99;
    this.wheelDelta = 0;
    this.pointerDown = false;

    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.keys.add(key);
        this.events.push({ type: "key", key });
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener("blur", () => this.keys.clear());

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - rect.left) / rect.width;
      this.mouseY = (e.clientY - rect.top) / rect.height;
      this.mouseActive = true;
      this.mouseIdleFor = 0;
    });
    canvas.addEventListener("pointerdown", (e) => {
      this.pointerDown = true;
      this.events.push({ type: "pointer", x: e.clientX, y: e.clientY });
    });
    window.addEventListener("pointerup", () => {
      this.pointerDown = false;
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.wheelDelta += e.deltaY < 0 ? 0.09 : -0.09;
    }, { passive: false });
  }

  down(...keys) {
    return keys.some((k) => this.keys.has(k));
  }

  // Continuous flight controls for this frame. Keyboard wins when held;
  // otherwise a recently-moved mouse steers gently toward its offset.
  flightControls(dt) {
    this.mouseIdleFor += dt;
    let turn = 0;
    let pitch = 0;
    if (this.down("arrowleft", "a")) turn -= 1;
    if (this.down("arrowright", "d")) turn += 1;
    if (this.down("arrowup")) pitch += 1;
    if (this.down("arrowdown")) pitch -= 1;
    if (turn === 0 && pitch === 0 && this.mouseActive && this.mouseIdleFor < 2.5) {
      const dx = (this.mouseX - 0.5) * 2;
      const dy = (0.5 - this.mouseY) * 2;
      if (Math.abs(dx) > 0.14) turn = Math.max(-1, Math.min(1, dx * 1.5));
      if (Math.abs(dy) > 0.14) pitch = Math.max(-1, Math.min(1, dy * 1.4));
    }
    let throttleDelta = this.wheelDelta;
    this.wheelDelta = 0;
    if (this.down("w")) throttleDelta += dt * 1.4;
    if (this.down("s")) throttleDelta -= dt * 1.4;
    // W/S double as pitch for pilots who expect it, but only when the
    // arrows are untouched and Shift is held: throttle stays primary.
    return {
      turn,
      pitch,
      throttleDelta,
      boost: this.down(" ", "shift"),
    };
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }
}
