import { Float32BufferAttribute, MathUtils, Matrix4, Quaternion, SkinnedMesh, Vector3, type Object3D } from 'three';
import { UNIT, type Actor } from './Actor';

const UP = new Vector3(0, 1, 0);
const q = new Quaternion(), turn = new Quaternion(), parent = new Quaternion();

/** How far the thumb folds over a handle, in degrees. */
const THUMB = 45;

/**
 * Adds a closed-fist shape to a hand. The models bend all four fingers at the knuckles only, which would leave a gap,
 * so here every point of the fingers is wrapped along a circle about as wide as a tool handle.
 */
function addFist(mesh: SkinnedMesh, bone: Object3D, down: Vector3, palm: Vector3): number {
  const index = mesh.skeleton.bones.indexOf(bone as never), g = mesh.geometry;
  const { position, normal, skinIndex, skinWeight } = g.attributes;
  if (index < 0 || !position || !normal || !skinIndex || !skinWeight) return -1;
  const into = new Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[index]!, mesh.bindMatrix), back = into.clone().invert();
  const p = new Vector3(), n = new Vector3(), found: number[] = [];
  let near = Infinity, far = -Infinity;
  for (let i = 0; i < position.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === index) w += skinWeight.getComponent(i, k);
    if (w < 0.5) continue;
    found.push(i);
    const s = p.fromBufferAttribute(position, i).applyMatrix4(into).dot(down); near = Math.min(near, s); far = Math.max(far, s);
  }
  if (!found.length) return -1;
  const long = far - near, radius = long * 0.33, flat = long * 0.2, axis = new Vector3().crossVectors(down, palm);
  const moved = new Float32Array(position.count * 3), turned = new Float32Array(position.count * 3), was = new Vector3();
  for (const i of found) {
    p.fromBufferAttribute(position, i).applyMatrix4(into);
    const s = p.dot(down) - near, a = Math.max(0, s - flat) / radius;
    // The fingers were modelled slightly bent. Taking that out first keeps the circle even.
    const thick = p.dot(palm) - 0.335 * long * (s / long) ** 2;
    p.addScaledVector(down, -p.dot(down)).addScaledVector(palm, -p.dot(palm));
    p.addScaledVector(down, near + Math.min(s, flat) + (radius - thick) * Math.sin(a)).addScaledVector(palm, radius - (radius - thick) * Math.cos(a));
    p.applyMatrix4(back).sub(was.fromBufferAttribute(position, i)).toArray(moved, i * 3);
    was.fromBufferAttribute(normal, i);
    n.copy(was).transformDirection(into).applyAxisAngle(axis, a).transformDirection(back).sub(was).toArray(turned, i * 3);
  }
  g.morphTargetsRelative = true;
  const at = (g.morphAttributes.position ??= []).push(new Float32BufferAttribute(moved, 3)) - 1;
  (g.morphAttributes.normal ??= []).push(new Float32BufferAttribute(turned, 3));
  return at;
}

/** One hand that can close round a handle. The directions come from how the hands were modelled in folk.py. */
class Hand {
  private readonly hand: Object3D;
  private readonly knuckles: Object3D;
  private readonly thumb: Object3D;
  private readonly down: Vector3;
  private readonly across: Vector3;
  private readonly palm: Vector3;
  private readonly fists: { mesh: SkinnedMesh; at: number }[] = [];
  private readonly foldThumb: Vector3;
  private readonly v = new Vector3();

  constructor(who: Actor, side: 'L' | 'R') {
    const s = side === 'L' ? 1 : -1;
    const down = new Vector3(0.1 * s, -1, 0.1).normalize();
    const across = new Vector3(-0.25 * s, 0.05, 1); across.addScaledVector(down, -across.dot(down)).normalize();
    const palm = new Vector3(-1, 0, 0).multiplyScalar(s); palm.addScaledVector(down, -palm.dot(down)).addScaledVector(across, -palm.dot(across)).normalize();
    const fold = new Vector3().crossVectors(down, palm);
    this.hand = who.bone(`hand${side}`); this.knuckles = who.bone(`grip${side}`); this.thumb = who.bone(`thumb${side}`);
    this.down = who.along(`hand${side}`, down.clone()); this.across = who.along(`hand${side}`, across.clone()); this.palm = who.along(`hand${side}`, palm.clone());
    const key = `fist${side}`, old = who.root.userData[key] as typeof this.fists | undefined;
    if (old) this.fists = old;
    else {
      who.root.updateMatrixWorld(true);
      who.root.traverse((o) => {
        if (!(o instanceof SkinnedMesh) || o.morphTargetInfluences?.length && !o.userData['fists']) return;
        const at = addFist(o, this.knuckles, who.along(`grip${side}`, down.clone()), who.along(`grip${side}`, palm.clone()));
        if (at < 0) return;
        o.userData['fists'] = true; o.updateMorphTargets(); this.fists.push({ mesh: o, at });
      });
      who.root.userData[key] = this.fists;
    }
    this.foldThumb = who.along(`thumb${side}`, fold.clone());
  }

  /** The middle of the fist, where a handle runs through. */
  middle(out: Vector3): Vector3 {
    this.knuckles.getWorldPosition(out); this.hand.getWorldQuaternion(q);
    return out.addScaledVector(this.v.copy(this.palm).applyQuaternion(q), 0.085 * UNIT).addScaledVector(this.v.copy(this.down).applyQuaternion(q), 0.09 * UNIT);
  }

  /** Turns the wrist so the handle lies across the palm. */
  line(shaft: Vector3): void {
    this.hand.getWorldQuaternion(q);
    const now = this.v.copy(this.across).applyQuaternion(q);
    turn.setFromUnitVectors(now, now.dot(shaft) < 0 ? shaft.clone().negate() : shaft);
    this.hand.parent!.getWorldQuaternion(parent).invert();
    this.hand.quaternion.copy(parent.multiply(turn).multiply(q));
    this.hand.updateMatrixWorld(true);
  }

  close(shut: boolean): void {
    for (const f of this.fists) f.mesh.morphTargetInfluences![f.at] = shut ? 1 : 0;
    if (shut) this.thumb.quaternion.multiply(turn.setFromAxisAngle(this.foldThumb, THUMB * MathUtils.DEG2RAD));
  }
}

/**
 * Holds a long tool in closed hands. The shaft runs through both fists while they work, or straight down from the right
 * hand when the tool is resting on the ground. Call the result once a frame, after the person has moved. Hiding the tool
 * opens the hands.
 * hold: how far up the tool the upper hand sits, in metres. The tool stands along its own y, business end at the bottom.
 */
export function gripTool(who: Actor, tool: Object3D, hold: number): (working: boolean) => void {
  const left = new Hand(who, 'L'), right = new Hand(who, 'R');
  const top = new Vector3(), low = new Vector3(), shaft = new Vector3();
  return (working) => {
    if (!tool.visible) { left.close(false); right.close(false); return; }
    who.root.updateMatrixWorld(true);
    // Turning a wrist moves its fist a little, so the line is found again a few times until it settles.
    for (let i = 0; i < 4; i++) {
      if (working) shaft.copy(right.middle(top)).sub(left.middle(low)).normalize(); else shaft.set(-0.08, 1, -0.06).normalize();
      right.line(shaft); if (working) left.line(shaft);
    }
    right.middle(top); right.close(true); left.close(working);
    tool.quaternion.setFromUnitVectors(UP, shaft);
    tool.position.copy(top).addScaledVector(shaft, -(working ? hold : (top.y - who.root.position.y) / shaft.y));
  };
}

/**
 * Puts a small thing in someone's closed right hand, where it stays until it is taken away or hidden.
 * at: the place on the object that sits in the palm, in the object's own units.
 */
export function carry(who: Actor, o: Object3D, at: readonly [number, number, number]): void {
  who.held?.();
  const hand = new Hand(who, 'R');
  who.attach('handR', o, [0, 0, 0]);
  const holder = o.parent!, bone = holder.parent!;
  who.root.updateMatrixWorld(true);
  holder.position.copy(bone.worldToLocal(hand.middle(new Vector3())));
  o.position.set(...at).multiply(o.scale).applyQuaternion(o.quaternion).negate();
  who.held = () => { const on = o.visible && o.parent === holder; hand.close(on); if (!on) who.held = null; };
}
