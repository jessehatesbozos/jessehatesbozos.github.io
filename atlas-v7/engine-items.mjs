/** Read-only presentation adapter for the *current*, server-projected synthetic review.
 * No history, fixture inventory, session commands, default clocks, or fallback data.
 */
import { formatTime } from './components/atlas-tokens/notation.mjs';

const CASE_ID = 'case-paperfinch';
const CLAIM_ID = 'paperfinch-appointment';
const ORIGIN_SECONDS = 8 * 60 * 60;
const STATUSES = new Set(['SUPPORTED', 'DISPUTED', 'CONTRADICTED', 'UNRESOLVED']);
const OBSERVATION_ID = /^obs-paperfinch-[a-z0-9-]+$/;
const DIGEST = /^[a-f0-9]{64}$/;
const time = value => Number.isFinite(value) && value >= 0;
const text = value => typeof value === 'string' && value.trim().length > 0 && !/[<>]/.test(value);

function validRoot(row, entry, world, asOf) {
  if (!row || !entry || row.observedSubject !== CASE_ID || row.observationType !== 'institutional_record' ||
      row.documentRole !== 'ORIGINAL' || row.epistemicStatus !== 'REPORTED' || row.dataOrigin !== 'SYNTHETIC' ||
      row.spatialFrame !== 'NOT_APPLICABLE' || row.uncertainty?.physicalOutcome !== 'UNKNOWN' ||
      row.quality?.basis !== 'AUTHORED_FIXTURE' || !Array.isArray(row.derivedFrom) || row.derivedFrom.length !== 0) return false;

  const { observationId, sourceId, originId, effectiveRecordSha256, captureTime, receivedTime,
    observedInterval, provenance, limitations, measurement } = row;
  // Integrity here is a join to the digest computed by the engine, not a new attestation
  // or a second engine. No nested derivative can satisfy this top-level root join.
  return typeof observationId === 'string' && OBSERVATION_ID.test(observationId) && observationId === entry.observationId &&
    sourceId === observationId.replace(/^obs-/, 'src-') && sourceId === entry.sourceId &&
    originId === `root:${sourceId}` && originId === entry.originId && typeof effectiveRecordSha256 === 'string' &&
    DIGEST.test(effectiveRecordSha256) && effectiveRecordSha256 === entry.effectiveRecordSha256 &&
    (entry.relation === 'SUPPORTS' || entry.relation === 'CONTRADICTS') &&
    provenance?.sourceType === 'SYNTHETIC_PAPERWORK' && provenance.sourceId === sourceId &&
    provenance.captureTime === captureTime && Array.isArray(provenance.chain) && provenance.chain.length === 1 &&
    provenance.chain[0] === sourceId && Array.isArray(observedInterval) && observedInterval.length === 2 &&
    observedInterval[0] === captureTime && observedInterval[1] === captureTime &&
    time(captureTime) && time(receivedTime) && captureTime <= world && receivedTime <= asOf && captureTime <= receivedTime &&
    text(measurement?.title) && text(measurement.statement) && Array.isArray(limitations) &&
    limitations.length > 0 && limitations.every(text);
}

function output(items = [], worldSeconds = null, asOfSeconds = null, claimStatus = null) {
  const formatOptions = { originSeconds: ORIGIN_SECONDS };
  const qualifier = claimStatus === null ? 'Current review unavailable.' : [
    `WORLD ${formatTime(worldSeconds, formatOptions)}`, `AS-OF ${formatTime(asOfSeconds, formatOptions)}`,
    `Appointment claim: ${claimStatus}`, 'Synthetic filings, not operational alerts or proof of attendance.',
  ].join(' · ');
  return {
    items, worldSeconds, asOfSeconds, claimStatus,
    options: { mode: 'analyst', strict: true, sort: false, formatOptions,
      ...(asOfSeconds === null ? {} : { asOf: asOfSeconds }),
      title: 'Appointment filings', namespace: 'paperfinch::appointment', qualifier },
  };
}

function filing(row, relation, status) {
  return {
    id: row.observationId, subjectId: null, category: 'Synthetic filing', severity: 'routine',
    title: row.measurement.title, detail: row.measurement.statement,
    basis: 'RECORDED', provenance: { source: row.sourceId, ref: row.observationId },
    validAt: row.captureTime / 1000, knownAt: row.receivedTime / 1000,
    uncertainty: { status, limits: [...row.limitations], note: relation === 'SUPPORTS'
      ? 'This reported filing supports the documentary claim.' : 'This reported filing contradicts the documentary claim.' },
  };
}

/**
 * Map only a createReview() snapshot from the host's current private session. The component's
 * local WingAlertItem / WingAlertsOptions declaration is the presentation contract, not a wire API.
 * {items, options} may be passed to the element; worldSeconds and asOfSeconds are independent
 * elapsed clocks (not wall time), claimStatus is the engine's assessment of the paperwork.
 * A null claimStatus and null clocks mean the entire view must clear. This differs from a
 * valid UNRESOLVED assessment with no eligible papers. No rejected row is passed to the element.
 */
export function toWingAlerts(snapshot) {
  const world = snapshot?.worldTimeMs;
  const wing = snapshot?.livingWing;
  const asOf = wing?.knowledgeTimeMs;
  const review = wing?.scenario?.administrativeReview;
  if (!time(world) || !time(asOf) || review?.worldTimeMs !== world || review?.knowledgeTimeMs !== asOf ||
      review.caseId !== CASE_ID || review.mode !== 'EVIDENCE' || !Array.isArray(review.claims) ||
      !Array.isArray(review.observations)) return output();

  const claims = review.claims.filter(claim => claim?.claimId === CLAIM_ID);
  const [claim] = claims;
  if (claims.length !== 1 || claim.topic !== 'appointment' || !text(claim.proposition) ||
      !STATUSES.has(claim.status) || !Array.isArray(claim.basis) ||
      (!claim.basis.length && claim.status !== 'UNRESOLVED')) return output();

  const byId = new Map();
  for (const root of review.observations) {
    if (typeof root?.observationId !== 'string' || byId.has(root.observationId)) return output();
    byId.set(root.observationId, root);
  }
  const origins = new Set();
  const items = [];
  for (const entry of claim.basis) {
    const root = byId.get(entry?.observationId);
    if (!validRoot(root, entry, world, asOf) || origins.has(root.originId)) return output();
    origins.add(root.originId);
    items.push(filing(root, entry.relation, claim.status));
  }
  return output(items, world / 1000, asOf / 1000, claim.status);
}
