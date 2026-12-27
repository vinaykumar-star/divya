import { Run } from "../src/physics/traverse";
import { tileX, clamp, ringAt } from "../src/levels/route";
export function pilot(s: Run) {
  let t = s.t,
    n = s.next;
  let dx = (n && s.edge < 4.5 ? tileX(n, s.time) : tileX(t, s.time)) - s.x;
  let x = clamp(
      (dx - s.vx * 0.1) * 1.6 - (t.kind === "wind" ? s.wind / 5 : 0),
      -0.88,
      0.88,
    ),
    z = Math.sqrt(1 - x * x);
  let run =
    n?.kind === "leap" ||
    n?.kind === "swing" ||
    ["break", "wind", "rings", "pendulum"].includes(t.kind) ||
    n?.kind === "rings";
  let jump =
    !!(
      s.ground &&
      n &&
      ((n.gap && s.edge < 0.53) ||
        (["wall", "vault", "climb"].includes(n.kind) && s.edge < 1.28))
    ) || s.mode === "hang";
  if (s.mode === "rope") jump = s.angle > 0.45 && s.omega > 0;
  if (t.kind === "rings") {
    const ahead = ringAt(t, s.x, s.z + 1.18, s.time + 0.17);
    if (!ahead.ok && s.ground) jump = true;
  }
  if (t.kind === "pendulum" && s.z > t.a + 2.4 && s.z < t.a + 3.5 && s.ground)
    jump = true;
  return {
    x,
    z,
    run,
    jump,
    low: t.kind === "slide" && s.z > t.a + 2.9 && s.z < t.a + 6.8,
    grab: s.mode !== "rope" && !s.ground,
  };
}
