import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Scene } from "@babylonjs/core/scene";
import type { Run } from "../physics/traverse";
export class Arjun {
  root: TransformNode;
  parts = new Map<string, [TransformNode, Quaternion]>();
  constructor(scene: Scene, model: TransformNode) {
    this.root = new TransformNode("Arjun", scene);
    const forward = new TransformNode("Forward", scene);
    forward.rotation.y = Math.PI;
    forward.parent = this.root;
    model.parent = forward;
    for (const n of model.getChildTransformNodes())
      this.parts.set(n.name, [
        n,
        n.rotationQuaternion?.clone() ?? Quaternion.Identity(),
      ]);
  }
  animate(s: Run, dt: number, t: number, ritual: string, carrying: boolean) {
    const k = 1 - Math.exp(-16 * dt);
    const pose = (name: string, x: number, y = 0, z = 0) => {
      const pair = this.parts.get(name);
      if (!pair) return;
      const [node, rest] = pair;
      node.rotationQuaternion = Quaternion.Slerp(
        node.rotationQuaternion ?? rest,
        rest.multiply(Quaternion.FromEulerAngles(x, y, z)),
        k,
      );
    };
    const run = Math.min(1, s.pace / 6.5),
      gait = (s.distance * Math.PI) / 0.93,
      moving = s.ground ? Math.min(1, s.pace / 2) : 0;
    if (s.pace > 0.25 && !s.mode) {
      const a = Math.atan2(s.vx, s.vz);
      this.root.rotation.y +=
        Math.atan2(
          Math.sin(a - this.root.rotation.y),
          Math.cos(a - this.root.rotation.y),
        ) * k;
    }
    const bow = ritual === "shrine" || ritual === "final",
      duck = (s.low ? 0.45 : 0) + (bow ? 0.39 : 0);
    this.root.position.set(
      s.x,
      s.y -
        duck -
        s.impact * 0.13 +
        0.041 * moving * Math.abs(Math.sin(gait)) +
        0.004 * Math.sin(2 * t),
      s.z,
    );
    this.root.rotation.x = s.roll ? Math.PI * 2 * (1 - s.roll / 0.55) : 0;
    if (s.roll) {
      this.root.position.y += 0.76 * (1 - Math.cos(this.root.rotation.x));
      this.root.position.z -= 0.76 * Math.sin(this.root.rotation.x);
    }
    pose(
      "chest",
      0.22 * run + 0.76 * duck + 0.015 * Math.sin(2 * t),
      0.12 * Math.cos(gait) * moving,
    );
    pose(
      "head",
      -0.16 * run + 0.15 * Number(bow),
      0.14 * Math.sin(t * 0.84) * (1 - moving),
    );
    pose(
      "scarf",
      0.18 + 0.42 * run + 0.11 * Math.sin(t * 6),
      0,
      0.12 * Math.cos(t * 4),
    );
    for (const side of [-1, 1]) {
      const j = side === 1 ? "R" : "L",
        swing = Math.sin(gait) * side * moving;
      let thigh = -(0.51 + 0.36 * run) * swing - 0.11 * moving,
        knee =
          0.08 +
          Math.max(0, Math.cos(gait) * side) * moving * (0.8 + 0.49 * run),
        arm = 0.66 * swing + 0.09,
        elbow = -0.22 - 0.92 * run,
        out = 0.105;
      if (["wind", "beam"].includes(s.t.kind)) out = 1.23;
      if (!s.ground) {
        thigh = -0.46 + side * 0.49;
        knee = 0.82;
        arm = -0.18;
        out = 1.06;
        elbow = -0.26;
      }
      if (s.mode === "rope" || s.mode === "hang") {
        arm = -2.96;
        elbow = -0.1;
        out = -0.08;
      }
      if (["vault", "climb"].includes(s.mode)) {
        arm = -2.41 + 1.96 * s.phase;
        out = 0.06;
        thigh = side > 0 ? -1.47 : -0.46;
      }
      if (duck || s.roll) {
        thigh = -1.37;
        knee = 2.05;
        arm = 0.47;
        elbow = -0.95;
      }
      if (ritual || carrying) {
        arm = bow ? -0.74 : -1.04;
        elbow = bow ? -1.46 : -0.63;
        out = -0.27;
      }
      pose("thigh" + j, thigh);
      pose("shin" + j, knee);
      pose("foot" + j, -(knee + thigh) * 0.78);
      pose("arm" + j, arm, 0, -out * side);
      pose("elbow" + j, elbow);
    }
  }
}
