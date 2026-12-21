/** Shared local frame for the synthetic wing, its drawings and runtime actors. */
export const WING_SPATIAL_REFERENCE = Object.freeze({
  frameId: 'paeio-wing-local-v1',
  revision: '1',
  units: 'metres',
  handedness: 'right-handed',
  axes: Object.freeze({ x: 'east/across-wing', y: 'up', z: 'south/along-wing' }),
  origin: Object.freeze({ description: 'L1 floor datum at the longitudinal and lateral centre of the representative wing', position: Object.freeze([0, 0, 0]) }),
  sources: Object.freeze({
    population: Object.freeze({ frameId: 'paeio-wing-local-v1', transform: Object.freeze({ translation: Object.freeze([0, 0, 0]) }) }),
    drawings: Object.freeze({ frameId: 'paeio-wing-local-v1', transform: Object.freeze({ translation: Object.freeze([0, 0, 0]) }) }),
    architecture: Object.freeze({ asset: 'living-wing-procedural.mjs', assetFrameId: 'paeio-wing-local-v1', transform: Object.freeze({ translation: Object.freeze([0, 0, 0]) }) }),
  }),
  registration: 'SYNTHETIC_LOCAL_ONLY',
});

export function transformPosition(position, translation = [0, 0, 0]) {
  if (!Array.isArray(position) || position.length !== 3 || !position.every(Number.isFinite) || !Array.isArray(translation) || translation.length !== 3 || !translation.every(Number.isFinite)) throw new TypeError('Spatial positions and translations must be finite 3D vectors');
  return position.map((value, axis) => value + translation[axis]);
}
