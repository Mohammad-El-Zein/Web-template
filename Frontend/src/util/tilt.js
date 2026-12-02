// 3D-Neigung zur Maus: setzt --rx/--ry auf dem Element (Styles im jeweiligen CSS). Nur für Maus, nicht Touch.
const MAX_DEG = 9;

export const tiltHandlers = {
  onPointerMove: (event) => {
    if (event.pointerType !== "mouse") return;
    const el = event.currentTarget;
    const box = el.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    el.style.setProperty("--ry", `${(x * 2 * MAX_DEG).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${(-y * 2 * MAX_DEG).toFixed(2)}deg`);
  },
  onPointerLeave: (event) => {
    event.currentTarget.style.removeProperty("--rx");
    event.currentTarget.style.removeProperty("--ry");
  },
};
