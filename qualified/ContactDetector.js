/**
 * Recovered PEOPLE-02 downward surface-ray contact query, corrected for Living Wing.
 * KINEMATIC geometry proximity only; no forces, real observation or body collision.
 * World normals and signed surface distance are returned separately from tolerance.
 * Source custody and qualification limits are recorded in PROVENANCE.json.
 */
import * as THREE from 'three';

export class ContactDetector {
  constructor({ contactTolerance = 0.02, maxRayDistance = 2, rayOriginOffsetY = 0.05 } = {}) {
    if (![contactTolerance, maxRayDistance, rayOriginOffsetY].every(Number.isFinite) || Math.min(contactTolerance, rayOriginOffsetY) < 0 || maxRayDistance <= 0) throw new Error('ContactDetector: invalid distances');
    this.contactTolerance = contactTolerance; this.maxRayDistance = maxRayDistance; this.rayOriginOffsetY = rayOriginOffsetY;
    this.surfaces = []; this._contactTime = 0; this._inContact = false;
    this._raycaster = new THREE.Raycaster();
  }
  setSurfaces(meshes) {
    this.surfaces = [];
    const collect = root => root?.traverse(o => { if (o.isMesh) this.surfaces.push(o); });
    if (Array.isArray(meshes)) meshes.forEach(collect); else collect(meshes);
    this.resetDuration();
  }
  testPoint(worldPoint, dt = 0) {
    if (!worldPoint || ![worldPoint.x, worldPoint.y, worldPoint.z, dt].every(Number.isFinite) || dt < 0) throw new Error('ContactDetector: finite query and nonnegative delta required');
    const result = { contact: false, hit: false, surfaceId: null, point: null, normal: null, distance: null,
      clearance: null, penetration: 0, duration: 0, contactKind: 'SIMULATED_KINEMATIC_PROXIMITY' };
    for (const mesh of this.surfaces) mesh.updateWorldMatrix(true, false);
    const origin = worldPoint.clone().add(new THREE.Vector3(0, this.rayOriginOffsetY, 0));
    this._raycaster.set(origin, new THREE.Vector3(0, -1, 0));
    this._raycaster.far = this.maxRayDistance + this.rayOriginOffsetY;
    const nearest = this._raycaster.intersectObjects(this.surfaces, false)[0];
    if (nearest) {
      const distance = nearest.distance - this.rayOriginOffsetY;
      result.hit = true; result.distance = distance; result.clearance = distance;
      result.penetration = Math.max(0, -distance);
      result.point = nearest.point.clone();
      result.normal = nearest.face ? nearest.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(nearest.object.matrixWorld)).normalize() : null;
      result.surfaceId = nearest.object.userData.surfaceId ?? nearest.object.name ?? null;
      result.contact = Math.abs(distance) <= this.contactTolerance + 1e-9;
    }
    this._contactTime = result.contact ? this._contactTime + dt : 0;
    this._inContact = result.contact; result.duration = this._contactTime;
    return result;
  }
  resetDuration() { this._contactTime = 0; this._inContact = false; }
}
export default ContactDetector;
