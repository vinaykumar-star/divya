import havok from "@babylonjs/havok";
import url from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { HavokPlugin } from "@babylonjs/core/Physics/v2/Plugins/havokPlugin";
import "@babylonjs/core/Physics/physicsEngineComponent";
import { PhysicsShapeType } from "@babylonjs/core/Physics/v2/IPhysicsEnginePlugin";
import { PhysicsAggregate } from "@babylonjs/core/Physics/v2/physicsAggregate";
import {
  PhysicsShapeSphere,
  PhysicsShapeCapsule,
} from "@babylonjs/core/Physics/v2/physicsShape";
import { ShapeCastResult } from "@babylonjs/core/Physics/shapeCastResult";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";
let runtime: ReturnType<typeof havok>;
export const getHavok = () => (runtime ??= havok({ locateFile: () => url }));
export class Physics {
  plugin: HavokPlugin;
  sphere: PhysicsShapeSphere;
  capsule: PhysicsShapeCapsule;
  hit = new ShapeCastResult();
  origin = new ShapeCastResult();
  constructor(
    public scene: Scene,
    hp: Awaited<ReturnType<typeof havok>>,
  ) {
    this.plugin = new HavokPlugin(true, hp);
    scene.enablePhysics(new Vector3(0, -9.81, 0), this.plugin);
    scene.getPhysicsEngine()!.setTimeStep(1 / 60);
    this.sphere = new PhysicsShapeSphere(Vector3.Zero(), 0.16, scene);
    this.capsule = new PhysicsShapeCapsule(
      new Vector3(0, 0.34, 0),
      new Vector3(0, 1.46, 0),
      0.27,
      scene,
    );
  }
  solid(node: TransformNode, mass = 0) {
    return new PhysicsAggregate(
      node,
      PhysicsShapeType.BOX,
      { mass, friction: 0.78, restitution: 0.14 },
      this.scene,
    );
  }
  sweep(start: Vector3, end: Vector3, player = false) {
    if (Vector3.DistanceSquared(start, end) < 0.000001) return end;
    this.hit.reset();
    this.origin.reset();
    this.plugin.shapeCast(
      {
        shape: player ? this.capsule : this.sphere,
        startPosition: start,
        endPosition: end,
        rotation: Quaternion.Identity(),
        shouldHitTriggers: false,
      },
      this.origin,
      this.hit,
    );
    return this.hit.hasHit
      ? Vector3.Lerp(start, end, Math.max(0, this.hit.hitFraction - 0.025))
      : end;
  }
}
