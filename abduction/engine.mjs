var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// packages/world-core/src/evidence.ts
function deriveOriginId(observation2) {
  const prov = observation2.provenance;
  if (prov?.hash) return `hash:${prov.hash}`;
  const chain = prov?.chain ?? [];
  if (chain.length > 0) return `root:${chain[0]}`;
  return `source:${observation2.sourceId}`;
}
function areIndependent(a2, b) {
  if (a2.sourceId === b.sourceId) return false;
  const rootA = a2.provenance?.chain?.[0];
  const rootB = b.provenance?.chain?.[0];
  if (rootA && rootB && rootA === rootB) return false;
  if (a2.provenance?.hash && b.provenance?.hash && a2.provenance.hash === b.provenance.hash) return false;
  return deriveOriginId(a2) !== deriveOriginId(b);
}

// packages/abduction/src/index.js
var templates = {
  synthetic_sequence_compatibility: [
    { id: "connected_sequence", explanation: "A synthetic transition sequence may fit the selected reports under the graph and motion assumptions.", consequences: ["A graph witness may fit the selected reports."], checks: ["Inspect time windows and graph scope."] },
    { id: "incompatible_reports", explanation: "Reports may conflict, or timing and continuity may remain unresolved.", consequences: ["A common sequence may not explain every admitted report."], checks: ["Compare concurrent reports, timing and shared origins."] },
    { id: "unknown", explanation: "Additional possibilities remain unresolved.", consequences: ["No intervening movement is established."], checks: ["Check the limits of admitted observations."] }
  ],
  synthetic_endpoint_compatibility: [
    { id: "compatible_endpoints", explanation: "The two synthetic endpoint reports are compatible with the declared room.", consequences: ["Admitted reports at both endpoints can support compatibility only."], checks: ["Check frame, intervals, and qualified sources."] },
    { id: "other_room_reported", explanation: "A comparable admitted endpoint report supports a different room.", consequences: ["The endpoint reports may conflict; no trajectory follows."], checks: ["Check provenance and competing endpoint reports."] },
    { id: "unknown", explanation: "A timing, location, or evidence gap may leave the account unresolved.", consequences: ["No absence or continuous presence follows from missing reports."], checks: ["Review previously authorized evidence and coverage declarations."] }
  ],
  documentary_proposition: [
    { id: "affirmed_reading", explanation: "The admitted originals support the stated documentary proposition.", consequences: ["Original filings supply explicit support."], checks: ["Inspect the linked and admitted evidence."] },
    { id: "opposing_reading", explanation: "The admitted originals oppose the stated documentary proposition.", consequences: ["Original filings supply explicit contrary evidence."], checks: ["Inspect the linked and admitted evidence."] },
    { id: "unknown", explanation: "Other readings or insufficient evidence remain possible.", consequences: ["A conflict or gap may remain after review."], checks: ["Check admitted provenance without assuming a physical event."] }
  ],
  documentary_confirmation: [
    { id: "documented_confirmed", explanation: "The available paperwork describes an appointment as confirmed rather than requested only.", consequences: ["The cited synthetic filing explicitly describes confirmation."], checks: ["Compare the admitted original filings, not their copies."] },
    { id: "requested_only", explanation: "The available paperwork describes an appointment as requested only, not confirmed.", consequences: ["The cited synthetic filing explicitly describes the request-only exception."], checks: ["Compare the admitted original filings, not their copies."] },
    { id: "unknown", explanation: "UNKNOWN: the appropriate documentary reading is unresolved.", consequences: ["The records do not settle every interpretation or establish physical attendance."], checks: ["Review only admitted supporting and opposing claims."] }
  ],
  camera_observation: [
    { id: "camera_figure_recorded", explanation: "A synthetic figure was recorded by Camera 01 in its observation interval.", consequences: ["The cited synthetic camera record describes a figure presence."], checks: ["Inspect the camera record, its provenance and limitations."] },
    { id: "unknown", explanation: "UNKNOWN: the camera observation is unavailable or insufficient.", consequences: ["No camera observation may be available to review."], checks: ["Review source availability."] }
  ],
  camera_gap: [
    { id: "same", explanation: "The same person traversed the unobserved interval.", consequences: ["An independent identity-linked observation could connect both sightings."], checks: ["Inspect an independently sourced observation linking both sightings."] },
    { id: "different", explanation: "The two camera sightings involve different people.", consequences: ["An independently established simultaneous appearance or distinct identity would distinguish the figures."], checks: ["Check independent identity or simultaneous-presence records."] },
    { id: "sensor_error", explanation: "Sensor or timestamp error contributed to the apparent discrepancy.", consequences: ["Time synchronization or sensor diagnostics may show an error."], checks: ["Inspect time synchronization and sensor diagnostics."] },
    { id: "incomplete", explanation: "Relevant observations or records are missing.", consequences: ["A missing record may narrow the unexplained interval."], checks: ["Review the authorised observation inventory and missing intervals."] },
    { id: "unknown", explanation: "UNKNOWN: another explanation or insufficient information.", consequences: ["Further information may not resolve the question."], checks: ["Identify what evidence is unavailable and why."] }
  ],
  handover: [
    { id: "source_omission", explanation: "The sending record omitted the support requirement.", consequences: ["An earlier independent record may include a requirement absent from the sending record."], checks: ["Compare authorised sending and preceding records."] },
    { id: "receiving_omission", explanation: "The receiving record omitted a requirement present at transfer.", consequences: ["A transfer record may include the requirement while the receiving record does not."], checks: ["Compare authorised transfer and receiving records."] },
    { id: "changed", explanation: "The requirement changed before transfer.", consequences: ["A dated change record may explain the difference."], checks: ["Inspect the dated requirement and change history."] },
    { id: "timing_error", explanation: "Record timestamps or ordering are inconsistent.", consequences: ["Source-system logs may show inconsistent times or versions."], checks: ["Inspect version and timestamp metadata."] },
    { id: "unknown", explanation: "UNKNOWN: another explanation or insufficient information.", consequences: ["The available records may not establish the reason."], checks: ["Identify missing records and their limitations."] }
  ]
};
var allowedStatus = /* @__PURE__ */ new Set(["OBSERVED", "RECORDED", "REPORTED", "INFERRED"]);
var allowedConstraint = /* @__PURE__ */ new Set(["chronology", "reachability", "coverage", "relationship", "source_limitation", "logical"]);
var clone = (x) => JSON.parse(JSON.stringify(x));
function requireText(x, name) {
  if (typeof x !== "string" || !x.trim()) throw Error(`${name} required`);
}
function validate(input) {
  if (!input || typeof input !== "object") throw Error("input required");
  const q = input.question;
  if (!q || !templates[q.kind]) throw Error("unsupported question kind");
  requireText(q.id, "question.id");
  requireText(q.text, "question.text");
  if (!Array.isArray(q.interval) || q.interval.length !== 2 || !q.interval.every(Number.isFinite) || q.interval[0] > q.interval[1]) throw Error("invalid question interval");
  if (!Array.isArray(q.assumptions) || !Array.isArray(q.context) || !Array.isArray(q.missingInformation) || !Array.isArray(input.sources) || !Array.isArray(input.observations) || !Array.isArray(input.constraints)) throw Error("context, assumptions, sources, observations and constraints must be arrays");
  const src = /* @__PURE__ */ new Map(), obs = /* @__PURE__ */ new Map();
  for (const s of input.sources) {
    requireText(s.id, "source.id");
    requireText(s.originId, "source.originId");
    if (src.has(s.id)) throw Error("duplicate source id");
    src.set(s.id, s);
  }
  const hids = new Set(templates[q.kind].map((h) => h.id));
  for (const o of input.observations) {
    requireText(o.id, "observation.id");
    if (obs.has(o.id)) throw Error("duplicate observation id");
    if (!src.has(o.sourceId)) throw Error("unresolved source");
    if (o.dataOrigin !== "SYNTHETIC") throw Error("only explicitly SYNTHETIC input accepted");
    if (!allowedStatus.has(o.epistemicStatus)) throw Error("unsupported observation status; simulation cannot be evidence");
    if (!Array.isArray(o.interval) || o.interval.length !== 2 || !o.interval.every(Number.isFinite) || o.interval[0] > o.interval[1] || !Number.isFinite(o.availableAt) || o.availableAt < o.interval[1]) throw Error("invalid observation chronology");
    if (!Array.isArray(o.limitations) || typeof o.uncertainty !== "string" || !Array.isArray(o.assertions)) throw Error("observation limitations, uncertainty and assertions required");
    for (const a2 of o.assertions) {
      if (!hids.has(a2.hypothesisId) || a2.hypothesisId === "unknown" || !["support", "contradict"].includes(a2.relation)) throw Error("invalid or ungrounded assertion");
      requireText(a2.basis, "assertion basis");
    }
    obs.set(o.id, o);
  }
  for (const o of obs.values()) if (o.duplicateOf) {
    const original = obs.get(o.duplicateOf);
    if (!original || original.id === o.id || original.duplicateOf || src.get(original.sourceId).originId !== src.get(o.sourceId).originId) throw Error("invalid duplicate relationship");
    if (JSON.stringify(o.assertions) !== JSON.stringify(original.assertions)) throw Error("duplicate assertions do not match original");
  }
  for (const c of input.constraints) {
    requireText(c.id, "constraint.id");
    if (!hids.has(c.hypothesisId) || c.hypothesisId === "unknown" || !allowedConstraint.has(c.kind) || !["violated", "unknown", "satisfied"].includes(c.outcome)) throw Error("invalid constraint");
    if (!Array.isArray(c.observationIds) || !c.observationIds.length || c.observationIds.some((id) => !obs.has(id))) throw Error("constraint requires existing observation references");
    requireText(c.explanation, "constraint explanation");
  }
  return { src, obs };
}
function independentOriginsFor(claims, observations, sources) {
  const eligible = claims.filter((c) => c.epistemicStatus !== "INFERRED");
  const parents = eligible.map((_, i) => i);
  const root = (i) => {
    while (parents[i] !== i) i = parents[i];
    return i;
  };
  for (let i = 0; i < eligible.length; i++) for (let j = 0; j < i; j++) {
    const a2 = observations.get(eligible[i].observationId), b = observations.get(eligible[j].observationId);
    const dependent = eligible[i].originId === eligible[j].originId || a2.duplicateOf === b.id || b.duplicateOf === a2.id || !areIndependent({ sourceId: a2.sourceId, provenance: a2.provenance }, { sourceId: b.sourceId, provenance: b.provenance });
    if (dependent) parents[root(i)] = root(j);
  }
  const seen = /* @__PURE__ */ new Set();
  return eligible.filter((_, i) => {
    const k = root(i);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).map((c) => c.originId).sort();
}
function reason(input, { worldTime, knowledgeTime } = {}) {
  const { src, obs } = validate(input);
  if (!Number.isFinite(worldTime) || !Number.isFinite(knowledgeTime)) throw Error("both clocks required");
  const q = input.question;
  const available = input.observations.filter((o) => o.interval[1] <= worldTime && o.availableAt <= knowledgeTime);
  const ids = new Set(available.map((o) => o.id));
  const hypotheses = templates[q.kind].map((t) => {
    const claims = available.flatMap((o) => o.assertions.filter((a2) => a2.hypothesisId === t.id).map((a2) => ({ observationId: o.id, sourceId: o.sourceId, originId: src.get(o.sourceId).originId, duplicateOf: o.duplicateOf || null, epistemicStatus: o.epistemicStatus, relation: a2.relation, basis: a2.basis, limitations: [...o.limitations], uncertainty: o.uncertainty })));
    const constraints = input.constraints.filter((c) => c.hypothesisId === t.id && c.observationIds.every((id) => ids.has(id)));
    const supports = claims.filter((c) => c.relation === "support"), contradictions = claims.filter((c) => c.relation === "contradict");
    const violated = constraints.filter((c) => c.outcome === "violated");
    const classification = t.id === "unknown" ? "UNRESOLVED" : supports.length && contradictions.length ? "DISPUTED" : violated.some((c) => c.hard === true) ? "IMPOSSIBLE" : contradictions.length ? "CONTRADICTED" : supports.length ? "STILL_POSSIBLE" : "UNSUPPORTED";
    return { ...t, classification, supports, contradictions, constraints, independentSupportOrigins: independentOriginsFor(supports, obs, src), assumptions: [...q.assumptions], unknowns: [...q.missingInformation, ...constraints.filter((c) => c.outcome === "unknown").map((c) => c.explanation)] };
  });
  const possible = hypotheses.filter((h) => !["unknown", "incomplete", "sensor_error", "timing_error"].includes(h.id) && h.classification === "STILL_POSSIBLE");
  const rivals = hypotheses.filter((h) => !["unknown", "incomplete", "sensor_error", "timing_error", ...possible.map((p) => p.id)].includes(h.id));
  const preferred = possible.length === 1 && possible[0].independentSupportOrigins.length >= 2 && !hypotheses.some((h) => ["sensor_error", "timing_error"].includes(h.id) && h.supports.length) && rivals.length > 0 && rivals.every((h) => ["IMPOSSIBLE", "CONTRADICTED"].includes(h.classification)) ? possible[0].id : null;
  const nodes = [{ id: q.id, type: "QUESTION", text: q.text }, ...hypotheses.map((h) => ({ id: "hyp:" + h.id, type: "HYPOTHESIS", text: h.explanation, classification: h.classification })), ...available.map((o) => ({ id: o.id, type: "OBSERVATION", ...clone(o) })), ...input.sources.filter((s) => available.some((o) => o.sourceId === s.id)).map((s) => ({ id: s.id, type: "SOURCE", ...clone(s) }))];
  const edges = [];
  for (const h of hypotheses) {
    edges.push({ from: q.id, to: "hyp:" + h.id, type: "CANDIDATE" });
    for (const a2 of [...h.supports, ...h.contradictions]) edges.push({ from: a2.observationId, to: "hyp:" + h.id, type: a2.relation.toUpperCase(), basis: a2.basis });
    h.consequences.forEach((text, i) => {
      let id = `pred:${h.id}:${i}`;
      nodes.push({ id, type: "PREDICTED_CONSEQUENCE", text });
      edges.push({ from: "hyp:" + h.id, to: id, type: "PREDICTS" });
    });
    h.constraints.forEach((c) => {
      let id = `constraint:${c.id}`;
      nodes.push({ id, type: "CONSTRAINT", ...clone(c) });
      edges.push({ from: id, to: "hyp:" + h.id, type: "EVALUATES" });
      c.observationIds.forEach((o) => edges.push({ from: o, to: id, type: "INPUT" }));
    });
  }
  available.forEach((o) => {
    edges.push({ from: o.sourceId, to: o.id, type: "PRODUCED" });
    if (o.duplicateOf && ids.has(o.duplicateOf)) edges.push({ from: o.id, to: o.duplicateOf, type: "DUPLICATE_OF" });
  });
  q.assumptions.forEach((text, i) => {
    const id = `assumption:${i}`;
    nodes.push({ id, type: "ASSUMPTION", text });
    edges.push({ from: id, to: q.id, type: "QUALIFIES" });
  });
  q.missingInformation.forEach((text, i) => {
    const id = `missing:${i}`;
    nodes.push({ id, type: "MISSING_INFORMATION", text });
    edges.push({ from: id, to: q.id, type: "LIMITS" });
  });
  return { question: clone(q), worldTime, knowledgeTime, hypotheses, preferred, preferenceReason: preferred ? "Only candidate in the compared causal pair with support and no contradiction; alternatives and UNKNOWN remain. This is not a probability." : "No uniquely supported, uncontradicted candidate in the compared causal pair.", unavailableObservationIds: input.observations.filter((o) => !ids.has(o.id)).map((o) => o.id), graph: { nodes, edges }, discriminatingTests: q.kind === "synthetic_sequence_compatibility" ? [{ question: "Which admitted observations discriminate the conditional graph witnesses?", results: ["Several graph witnesses may fit.", "A conflict or gap can leave the sequence unresolved."], action: "Manual authorised review; no collection." }] : q.kind === "synthetic_endpoint_compatibility" ? [{ question: "Do already admitted endpoint observations agree in the qualified frame?", results: ["Compatible reports are not a continuous track.", "Conflicting or missing reports constrain no unique trajectory."], action: "Manual authorised review only; no data is acquired." }] : ["documentary_confirmation", "documentary_proposition"].includes(q.kind) ? [{ question: "Do the admitted original filings agree on documentary confirmation?", results: ["Agreement supports a documentary reading only.", "Opposing filings leave the reading disputed.", "No admitted filing leaves the question unresolved."], action: "Manual authorised review only; no data is acquired." }] : [{ question: q.kind === "camera_gap" ? "Would independent identity-linked evidence connect or distinguish the sightings?" : "Do dated independent sending and receiving records show a requirement or change?", results: q.kind === "camera_gap" ? ["Link supported: supports same-person explanation, subject to source limitations.", "Distinct identities: contradicts same-person explanation, subject to source limitations.", "Unavailable or ambiguous: both remain unresolved."] : ["Present in sending record and absent at receipt: may support receiving omission.", "Absent in sending record but earlier present: may support source omission.", "Dated change: may support requirement changed.", "Missing or ambiguous records: unresolved."], action: "Manual authorised review only; no data is acquired." }] };
}
function revise(input, prior, clocks) {
  const next = reason(input, clocks);
  return { ...next, revision: { from: { worldTime: prior.worldTime, knowledgeTime: prior.knowledgeTime, preferred: prior.preferred }, to: { worldTime: next.worldTime, knowledgeTime: next.knowledgeTime, preferred: next.preferred }, newObservationIds: next.graph.nodes.filter((n) => n.type === "OBSERVATION" && !prior.graph.nodes.some((p) => p.id === n.id)).map((n) => n.id), explanation: prior.preferred === next.preferred ? "No change to qualified preference." : `Qualified preference changed from ${prior.preferred || "unresolved"} to ${next.preferred || "unresolved"} because the visible support and contradictions changed; inspect linked records.` } };
}

// workstreams/population-runtime/demo/abduction-scenarios.js
var abduction_scenarios_exports = {};
__export(abduction_scenarios_exports, {
  cameraGap: () => cameraGap,
  handover: () => handover
});
var source = (id, originId) => ({ id, originId });
var observation = (id, sourceId, interval, availableAt, assertions = [], extra = {}) => ({ id, sourceId, interval, availableAt, assertions, dataOrigin: "SYNTHETIC", epistemicStatus: "OBSERVED", limitations: ["Synthetic test record; identity is not independently verified."], uncertainty: "UNKNOWN", ...extra });
var a = (hypothesisId, relation, basis) => ({ hypothesisId, relation, basis });
var cameraGap = { question: { id: "Q-CAMERA", kind: "camera_gap", text: "Do two figures seen on separate cameras represent the same person?", context: ["Camera 1 sighting, gap, later Camera 2 sighting, door opening and an attributed human account."], interval: [0, 18e3], assumptions: ["Source assertions are authored for a synthetic demonstration."], missingInformation: ["No observation covers the complete gap.", "Identity association is not established."] }, sources: [source("CAM1", "camera1"), source("CAM2", "camera2"), source("DOOR", "door"), source("REPORT", "statement-1"), source("COPY", "statement-1"), source("LINK", "independent-link")], observations: [observation("O-CAM1", "CAM1", [0, 6e3], 6e3), observation("O-DOOR", "DOOR", [8e3, 8100], 8200), observation("O-CAM2", "CAM2", [12e3, 15e3], 15e3), observation("O-REPORT", "REPORT", [8e3, 9e3], 15500, [a("same", "support", "The report describes a person crossing; identity is uncertain.")], { epistemicStatus: "REPORTED" }), observation("O-COPY", "COPY", [8e3, 9e3], 16e3, [a("same", "support", "The report describes a person crossing; identity is uncertain.")], { duplicateOf: "O-REPORT", epistemicStatus: "REPORTED" }), observation("O-LINK", "LINK", [15e3, 16e3], 22e3, [a("same", "support", "Synthetic independent link connects the observed figures."), a("different", "contradict", "Synthetic independent link rules out distinct figures under its stated assumptions.")], { limitations: ["Synthetic test association; not proof of identity."] })], constraints: [] };
var handover = { question: { id: "Q-HANDOVER", kind: "handover", text: "Why is a support requirement missing from the receiving record?", context: ["Synthetic transfer between custody and prison. No misconduct is presumed."], interval: [0, 12e3], assumptions: ["Records are synthetic and may be incomplete."], missingInformation: ["The full contemporaneous transfer record and change history are unavailable."] }, sources: [source("SEND", "sending-record"), source("RECEIVE", "receiving-record"), source("EARLIER", "earlier-record")], observations: [observation("O-EARLIER", "EARLIER", [0, 1e3], 1e3), observation("O-SEND", "SEND", [4e3, 5e3], 5e3), observation("O-RECEIVE", "RECEIVE", [9e3, 1e4], 1e4, [], { epistemicStatus: "RECORDED", limitations: ["Absence in one record does not establish omission at transfer."] })], constraints: [] };
export {
  reason,
  revise,
  abduction_scenarios_exports as scenarios
};
