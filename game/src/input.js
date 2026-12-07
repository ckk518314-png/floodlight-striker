// Keyboard + mouse input. Mouse aims passes and shots; keys move and act.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 900, y: 378, down: false, clicked: false };
    this.moveX = 0;
    this.moveY = 0;

    window.addEventListener("keydown", (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => { this.keys.clear(); this.mouse.down = false; });

    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 0) { this.mouse.down = true; this.mouse.clicked = true; }
      if (e.button === 2) this.pressed.add("pass");
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouse.down = false;
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }
  wasPressed(...names) { return names.some((n) => this.pressed.has(n)); }

  get sprint() { return this.down("shift"); }
  get shootHeld() { return this.down("z", "k") || this.mouse.down; }
  get passPressed() { return this.wasPressed("x", "j", "pass"); }
  get switchPressed() { return this.wasPressed(" ", "c", "l"); }

  update() {
    this.moveX = (this.down("d", "arrowright") ? 1 : 0) - (this.down("a", "arrowleft") ? 1 : 0);
    this.moveY = (this.down("s", "arrowdown") ? 1 : 0) - (this.down("w", "arrowup") ? 1 : 0);
    const len = Math.hypot(this.moveX, this.moveY);
    if (len > 0) { this.moveX /= len; this.moveY /= len; }
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
