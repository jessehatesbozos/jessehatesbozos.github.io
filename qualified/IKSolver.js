/**
 * PANEYE PEOPLE-02 analytic two-bone IK, recovered and corrected for Living Wing.
 * Original: paneye-tactical-cloud-dev/src/IKSolver.js; source hashes and changes
 * are retained in PROVENANCE.json. Root POSITION is never changed.
 * Qualifies rigid chains under uniform world scaling; returned endpoint error
 * must be checked by callers before declaring a target reached.
 */
import * as THREE from 'three';

export class IKSolver {
  constructor(joint0, joint1, end, { bendForward = true, pole = null } = {}) {
    if (!joint0 || !joint1 || !end || !joint0.parent || !joint1.parent || !end.parent) throw new Error('IKSolver: three parented bones required');
    this.joint0 = joint0; this.joint1 = joint1; this.end = end;
    this.bendForward = bendForward; this.pole = pole ? pole.clone() : null;
    joint0.updateWorldMatrix(true, true);
    this.len01 = joint0.getWorldPosition(new THREE.Vector3()).distanceTo(joint1.getWorldPosition(new THREE.Vector3()));
    this.len12 = joint1.getWorldPosition(new THREE.Vector3()).distanceTo(end.getWorldPosition(new THREE.Vector3()));
    if (Math.min(this.len01, this.len12) < 1e-8) throw new Error('IKSolver: degenerate chain');
  }

  solve(target, result = {}) {
    if (!target || ![target.x, target.y, target.z].every(Number.isFinite)) throw new Error('IKSolver: finite world target required');
    if (!this.joint0.parent || !this.joint1.parent || !this.end.parent) return null;
    this.joint0.updateWorldMatrix(true, true);
    const root = this.joint0.getWorldPosition(new THREE.Vector3());
    const middle = this.joint1.getWorldPosition(new THREE.Vector3());
    const currentEnd = this.end.getWorldPosition(new THREE.Vector3());
    const offset = target.clone().sub(root), requestedDistance = offset.length();
    const direction = requestedDistance > 1e-10 ? offset.divideScalar(requestedDistance) : currentEnd.clone().sub(root).normalize();
    if (direction.lengthSq() < 1e-10) direction.copy(middle).sub(root).normalize();
    if (direction.lengthSq() < 1e-10) direction.set(0, -1, 0);
    const minimum = Math.abs(this.len01 - this.len12), maximum = this.len01 + this.len12;
    // Epsilon lets a coincident target fold equal-length chains without NaN.
    const distance = THREE.MathUtils.clamp(requestedDistance, Math.max(1e-9, minimum), maximum);
    const geometricReachable = requestedDistance <= maximum + 1e-8 && requestedDistance >= minimum - 1e-8;
    const endpoint = root.clone().addScaledVector(direction, distance);
    let bend = this.pole ? this.pole.clone().sub(root) : middle.clone().sub(root);
    bend.addScaledVector(direction, -bend.dot(direction));
    if (bend.lengthSq() < 1e-10) {
      bend.set(0, 0, 1).addScaledVector(direction, -direction.z);
      if (bend.lengthSq() < 1e-10) bend.set(1, 0, 0).addScaledVector(direction, -direction.x);
    }
    bend.normalize().multiplyScalar(this.bendForward ? 1 : -1);
    const cosA = THREE.MathUtils.clamp((this.len01 ** 2 + distance ** 2 - this.len12 ** 2) / (2 * this.len01 * distance), -1, 1);
    const knee = root.clone().addScaledVector(direction, this.len01 * cosA)
      .addScaledVector(bend, this.len01 * Math.sqrt(Math.max(0, 1 - cosA * cosA)));
    this._aim(this.joint0, this.joint1, knee);
    this._aim(this.joint1, this.end, endpoint);
    const actual = this.end.getWorldPosition(new THREE.Vector3());
    result.joint0 = this.joint0; result.joint1 = this.joint1; result.end = this.end;
    result.endpointErrorM = actual.distanceTo(target);
    result.reachable = geometricReachable && result.endpointErrorM <= 1e-4;
    result.clampedDistance = distance;
    result.targetClamped = !geometricReachable;
    return result;
  }

  _aim(joint, child, desiredChildPosition) {
    joint.updateWorldMatrix(true, true);
    const origin = joint.getWorldPosition(new THREE.Vector3());
    const current = child.getWorldPosition(new THREE.Vector3()).sub(origin);
    const desired = desiredChildPosition.clone().sub(origin);
    if (current.lengthSq() < 1e-14 || desired.lengthSq() < 1e-14) return;
    const delta = new THREE.Quaternion().setFromUnitVectors(current.normalize(), desired.normalize());
    const worldRotation = delta.multiply(joint.getWorldQuaternion(new THREE.Quaternion()));
    const parentRotation = joint.parent.getWorldQuaternion(new THREE.Quaternion());
    joint.quaternion.copy(parentRotation.invert().multiply(worldRotation)).normalize();
    joint.updateWorldMatrix(true, true);
  }
}
export default IKSolver;
