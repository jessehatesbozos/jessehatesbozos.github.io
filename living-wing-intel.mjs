/**
 * Institutional Intelligence Layer (NOMIS-style Person Dossier + Relationship Graph & Matrix)
 * for the live 5241 PAEIO Living Wing demo.
 *
 * Pure module (zero DOM / Three.js dependencies) — reads authoritative runtime snapshots and
 * ARCH-02 template bindings only; never mutates simulation state, invents clinical/risk flags,
 * fabricates release dates, or promotes co-location into an institutional relationship.
 *
 * Epistemic state taxonomy (strictly separated):
 *  - ESTABLISHED     : Confirmed within the synthetic scenario's canonical roster / structural contract.
 *  - SIMULATED       : Authored simulation / scheduler / synthetic administrative record (not real NOMIS).
 *  - EVIDENCE_BACKED : Supported by a synthetic observation received at or before AS-OF (limitations disclosed).
 *  - UNKNOWN         : Not established, unallocated, withheld at AS-OF, or intentionally unmodelled.
 */

export const EPISTEMIC_META = Object.freeze({
  ESTABLISHED: { label: 'ESTABLISHED (SYNTHETIC)', short: 'ESTABLISHED', cls: 'est' },
  SIMULATED: { label: 'SIMULATED', short: 'SIMULATED', cls: 'sim' },
  EVIDENCE_BACKED: { label: 'EVIDENCE-BACKED (AS-OF)', short: 'EVIDENCE-BACKED', cls: 'evb' },
  UNKNOWN: { label: 'UNKNOWN', short: 'UNKNOWN', cls: 'unk' },
  WITHHELD: { label: 'WITHHELD / PENDING AT AS-OF', short: 'WITHHELD', cls: 'withheld' },
  EVIDENCE_SUPPORTED_ABSENCE: { label: 'EVIDENCE-SUPPORTED ABSENCE', short: 'SUPPORTED ABSENCE', cls: 'absence' },
});

export const ENTITY_CLASS_META = Object.freeze({
  person: { label: 'Person', color: '#3d8bff' },
  room: { label: 'Room / Cell', color: '#58b89d' },
  appointment: { label: 'Appointment', color: '#f0b75a' },
  staff: { label: 'Officer / Staff', color: '#7ab4ff' },
  issue: { label: 'Issue', color: '#ff7a6b' },
  evidence: { label: 'Sensor / Evidence', color: '#a99bf0' },
});

export function formatClock(ms) {
  const clamped = Math.max(0, Math.floor(Number(ms) || 0));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `08:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function translateRole(role, orderly = false) {
  const map = {
    resident: orderly ? 'Resident · Wing Orderly' : 'Resident',
    custody_officer: 'Custody Officer',
    escort_officer: 'Escort Officer',
    triage_nurse: 'Healthcare Nurse',
  };
  return map[role] ?? String(role ?? 'UNKNOWN').replaceAll('_', ' ');
}

export function translateBehaviourState(state, presentationLabel) {
  if (presentationLabel) return presentationLabel;
  const map = {
    idle: 'Stationary on wing',
    navigate: 'Moving along wing route',
    wait: 'Waiting for movement clearance',
    interact: 'Scheduled activity',
    patrol: 'Supervising landing',
  };
  return map[String(state ?? '').toLowerCase()] ?? 'UNKNOWN';
}

export function translateSpaceName(spaceId, templateBinding = null) {
  if (!spaceId) return 'UNKNOWN';
  const fromTpl = templateBinding?.graph01?.nodes?.find(n => n.type === 'Space' && n.id === spaceId)?.label;
  if (fromTpl) return fromTpl;
  const map = {
    'association-ground': 'Association Ground (L1 Atrium)',
    'gallery-west': 'L2 West Gallery Landing',
    'gallery-east': 'L2 East Gallery Landing',
    'bay-triage': 'Healthcare & Triage Bay (L1)',
    'visitor-hall': 'Reception & Visits Hall (Off-wing)',
    'hub-atrium': 'Atrium & Control',
    'corridor-north': 'North Corridor',
  };
  return map[spaceId] ?? spaceId.replaceAll('-', ' ');
}

function getScenarioAppointments(snapshot) {
  const sc = snapshot?.livingWing?.scenario;
  if (!sc) return [];
  if (Array.isArray(sc.appointments) && sc.appointments.length) return sc.appointments;
  if (sc.appointment) {
    return [{
      ...sc.appointment,
      worldStatus: sc.worldStatus ?? 'UNKNOWN',
      knownStatus: sc.knownStatus ?? 'UNKNOWN',
      dataOrigin: 'SIMULATED',
    }];
  }
  return [];
}

function linkedAppointmentsFor(personId, role, appointments) {
  return appointments.filter(a => {
    if (a.subjectId === personId) return true;
    if (a.assignedStaffId === personId) return true;
    if (a.appointmentId === 'appt-triage-02' && (personId === 'nurse-okafor' || personId === 'escort-davis')) return true;
    if (a.appointmentId === 'appt-triage-01' && personId === 'escort-davis') return true;
    return false;
  });
}

function linkedStaffForAppointment(appt, actorsById) {
  const staffIds = new Set();
  if (appt.assignedStaffId && actorsById.has(appt.assignedStaffId)) staffIds.add(appt.assignedStaffId);
  if (appt.appointmentId === 'appt-triage-02') {
    if (actorsById.has('nurse-okafor')) staffIds.add('nurse-okafor');
    if (actorsById.has('escort-davis')) staffIds.add('escort-davis');
  }
  return [...staffIds].map(id => {
    const a = actorsById.get(id);
    const relation = id === 'nurse-okafor'
      ? 'Clinic triage lead'
      : appt.assignedStaffId === id
        ? 'Assigned escort officer'
        : 'Escort pool duty officer';
    return { id, actor: a, relation };
  });
}

/**
 * Build the 9-field NOMIS-style structured person intelligence record.
 */
export function buildPersonIntelligence(personId, snapshot, templateBinding = null) {
  const actors = snapshot?.livingActors ?? [];
  const actorsById = new Map(actors.map(a => [a.actorId, a]));
  const actor = actorsById.get(personId) ?? null;
  const lw = snapshot?.livingWing ?? {};
  const sc = lw.scenario ?? {};
  const tMs = snapshot?.worldTimeMs ?? 0;
  const kMs = lw.knowledgeTimeMs ?? tMs;
  const appointments = getScenarioAppointments(snapshot);
  const tplPerson = templateBinding?.people?.[personId] ?? null;

  if (!actor) {
    return {
      contractVersion: 'paeio-person-intel/1.0',
      personId,
      found: false,
      worldTimeLabel: formatClock(tMs),
      asOfTimeLabel: formatClock(kMs),
      fields: {
        identity: { label: 'Identity', state: 'UNKNOWN', value: `${personId} (not in wing roster)`, detail: 'No matching canonical synthetic person in the active wing.' },
        accommodation: { label: 'Accommodation', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'No residential accommodation record established.' },
        currentActivity: { label: 'Current activity', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'Not spatially registered in representative wing.' },
        nextObligation: { label: 'Next obligation', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'No scheduled obligation established.' },
        releasePlanning: { label: 'Release planning', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'No release planning record established.' },
        welfareRiskFlags: { label: 'Welfare / risk flags', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'No clinical flags, ACCT records, or risk scores established.' },
        movementTrail: { label: 'Movement trail', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'No authoritative movement history available.', entries: [], totalDistanceM: 0, sampleCount: 0 },
        linkedIssue: { label: 'Linked issue', state: 'UNKNOWN', value: 'UNKNOWN', detail: 'No linked institutional issue established.', issues: [] },
        evidenceAtAsOf: { label: 'Evidence at AS-OF', state: 'UNKNOWN', value: 'UNKNOWN', detail: `No record available at AS-OF ${formatClock(kMs)}.`, items: [], withheldCount: 0 },
      },
    };
  }

  const role = actor.institutionalRole ?? actor.role ?? 'resident';
  const orderly = Boolean(actor.presentation?.orderly);
  const roleLabel = translateRole(role, orderly);
  const displayName = actor.displayName ?? actor.actorId;
  const agentRec = (snapshot?.agents ?? []).find(a => a.agentId === personId);
  const currentSpaceLabel = tplPerson?.spaceLabel && tplPerson.spaceLabel !== 'UNKNOWN'
    ? tplPerson.spaceLabel
    : translateSpaceName(actor.location?.spaceId, templateBinding);

  // 1. Identity
  const identity = {
    label: 'Identity',
    state: 'ESTABLISHED',
    value: `${displayName} · ${roleLabel}`,
    detail: `Canonical ID: ${actor.actorId} · Synthetic roster (${actor.dataOrigin ?? 'SIMULATED'}) · Rig: ${actor.rig?.family ?? 'UNKNOWN'}`,
    canonicalId: actor.actorId,
    displayName,
    role,
    roleLabel,
    orderly,
    scheduleSummary: agentRec?.scheduleSummary ?? null,
  };

  // 2. Accommodation
  const accRec = (snapshot?.accommodationRecords ?? []).find(r => r.personId === personId) ?? null;
  let accommodation;
  if (tplPerson?.accommodationLabel || accRec?.spaceId) {
    const cellId = tplPerson?.accommodationSpaceId ?? accRec?.spaceId;
    const cellLabel = tplPerson?.accommodationLabel ?? cellId;
    const cellNode = templateBinding?.graph01?.nodes?.find(n => n.id === cellId);
    accommodation = {
      label: 'Accommodation',
      state: 'SIMULATED',
      value: `${cellLabel} (${cellId})`,
      detail: `Synthetic residential allocation · Current space: ${currentSpaceLabel} · Not a real NOMIS cell record`,
      cellId,
      cellLabel: cellNode?.label ?? cellLabel,
      currentSpaceId: tplPerson?.spaceId ?? actor.location?.spaceId ?? null,
      currentSpaceLabel,
    };
  } else {
    accommodation = {
      label: 'Accommodation',
      state: 'UNKNOWN',
      value: role === 'resident' ? 'UNKNOWN' : 'Not applicable (staff)',
      detail: role === 'resident'
        ? `No residential cell allocation established · Current space: ${currentSpaceLabel}`
        : `Staff role (${roleLabel}) · Current duty location: ${currentSpaceLabel}`,
      cellId: null,
      cellLabel: null,
      currentSpaceId: tplPerson?.spaceId ?? actor.location?.spaceId ?? null,
      currentSpaceLabel,
    };
  }

  // 3. Current activity
  const readableActivity = translateBehaviourState(actor.behaviour?.state, actor.presentation?.label);
  const posStr = (actor.position ?? [0, 0, 0]).map(v => Number(v).toFixed(1)).join(', ');
  const currentActivity = {
    label: 'Current activity',
    state: 'SIMULATED',
    value: readableActivity,
    detail: `${currentSpaceLabel} · [${posStr}] m · Authored wing choreography (physical contact UNKNOWN)`,
    rawBehaviour: actor.behaviour?.state ?? 'UNKNOWN',
    controllerState: actor.behaviour?.controllerState ?? 'UNKNOWN',
    destination: actor.intendedDestination?.nodeId ?? null,
    arrivalState: actor.arrival?.state ?? 'UNKNOWN',
    locationLabel: currentSpaceLabel,
    position: [...(actor.position ?? [0, 0, 0])],
  };

  // 4. Next obligation
  const personAppts = linkedAppointmentsFor(personId, role, appointments);
  let nextObligation;
  if (personAppts.length > 0) {
    const primary = personAppts[0];
    const destLabel = translateSpaceName(primary.spaceId, templateBinding);
    const windowLabel = `${formatClock(primary.scheduledStartMs)}–${formatClock(primary.scheduledEndMs)}`;
    const isTriage = primary.appointmentId === 'appt-triage-02';
    const worldSt = primary.worldStatus ?? sc.worldStatus ?? 'UNKNOWN';
    const knownSt = primary.knownStatus ?? sc.knownStatus ?? 'UNKNOWN';
    const escortInfo = isTriage ? ` · Escort pool ${sc.escortCapacity ?? '?'}/3` : '';
    nextObligation = {
      label: 'Next obligation',
      state: 'SIMULATED',
      value: `${primary.title} · ${knownSt} (AS-OF)`,
      detail: `${destLabel} (${windowLabel}) · WORLD: ${worldSt}${escortInfo} · Administrative status; physical attendance UNKNOWN`,
      appointments: personAppts,
      primary,
    };
  } else if (agentRec?.scheduleSummary) {
    nextObligation = {
      label: 'Next obligation',
      state: 'SIMULATED',
      value: agentRec.scheduleSummary,
      detail: 'Authored duty routine summary · No discrete scheduled appointment bound in this window',
      appointments: [],
      primary: null,
    };
  } else {
    nextObligation = {
      label: 'Next obligation',
      state: 'UNKNOWN',
      value: 'UNKNOWN',
      detail: 'No scheduled obligation established for this person in the current synthetic scenario.',
      appointments: [],
      primary: null,
    };
  }

  // 5. Release planning — NEVER fabricated
  const releasePlanning = {
    label: 'Release planning',
    state: 'UNKNOWN',
    value: 'UNKNOWN',
    detail: 'No release date, discharge plan, or licence conditions are established in this synthetic scenario.',
  };

  // 6. Welfare / risk flags — NEVER fabricated; no risk scoring
  const inc = lw.incident ?? { enabled: false, events: [], observations: [], interpretations: [] };
  const welfareObsAvailable = Boolean(inc.enabled && (inc.observations?.length ?? 0) > 0);
  const welfareRiskFlags = welfareObsAvailable && (personId === 'resident-lw-003' || personId === 'resident-lw-005' || personId === 'officer-chen')
    ? {
        label: 'Welfare / risk flags',
        state: 'UNKNOWN',
        value: 'UNKNOWN · Authored welfare check active (SIMULATED, unverified)',
        detail: `No established clinical flags, ACCT records, or risk scores. Optional authored scenario note: ${inc.observations.at(-1).text}`,
      }
    : {
        label: 'Welfare / risk flags',
        state: 'UNKNOWN',
        value: 'UNKNOWN',
        detail: 'No authorised welfare records, clinical flags, ACCT markers, or risk scores are established. PAEIO does not calculate individual risk scores.',
      };

  // 7. Movement trail — strictly from authoritative scheduler movementHistory
  const rawHist = snapshot?.movementHistory?.[personId] ?? [];
  const entries = rawHist.map(h => ({
    atMs: h.atMs ?? 0,
    timeLabel: formatClock(h.atMs ?? 0),
    spaceId: h.spaceId ?? null,
    spaceLabel: translateSpaceName(h.spaceId, templateBinding),
    nodeId: h.nodeId ?? null,
    state: h.state ?? 'authored-anchor',
    activityLabel: h.state === 'authored-anchor' ? 'Initial authored anchor' : 'Scheduled route leg',
    position: [...(h.position ?? [0, 0, 0])],
    positionBasis: h.positionBasis ?? 'scheduler',
    dataOrigin: h.dataOrigin ?? 'SIMULATED',
  }));
  const distM = Number(actor.cumulativeTravelledDistanceM ?? 0);
  const movementTrail = {
    label: 'Movement trail',
    state: entries.length > 0 ? 'SIMULATED' : 'UNKNOWN',
    value: entries.length > 1 || distM > 0.05
      ? `${entries.length} scheduler waypoints · ${distM.toFixed(1)} m travelled`
      : entries.length === 1
        ? `Stationary at initial anchor (${entries[0].spaceLabel})`
        : 'UNKNOWN',
    detail: entries.length > 0
      ? 'Derived exclusively from unified scheduler movement plans (SIMULATED, not observed physical tracking).'
      : 'No movement history recorded.',
    entries,
    totalDistanceM: Number(distM.toFixed(2)),
    sampleCount: entries.length,
  };

  // 8. Linked issues
  const issues = [];
  for (const appt of personAppts) {
    if (appt.appointmentId === 'appt-triage-02') {
      const worldSt = appt.worldStatus ?? sc.worldStatus ?? 'UNKNOWN';
      const knownSt = appt.knownStatus ?? sc.knownStatus ?? 'UNKNOWN';
      issues.push({
        issueId: 'issue-triage-delay',
        appointmentId: appt.appointmentId,
        title: 'Urgent Medication & Triage Review — Escort Constraint',
        state: worldSt !== knownSt ? 'SIMULATED' : 'SIMULATED',
        worldStatus: worldSt,
        knownStatus: knownSt,
        severity: knownSt === 'MISSED' ? 'bad' : knownSt === 'DELAYED' ? 'warn' : 'info',
        roleInIssue: personId === appt.subjectId ? 'Subject (Resident)' : personId === 'nurse-okafor' ? 'Receiving Clinician' : 'Escort Pool Staff',
        summary: `WORLD ${formatClock(tMs)}: ${worldSt} (escort pool ${sc.escortCapacity ?? '?'}/3) · AS-OF ${formatClock(kMs)}: ${knownSt} known.`,
      });
    } else if (appt.appointmentId === 'appt-triage-01') {
      issues.push({
        issueId: 'issue-legal-visit',
        appointmentId: appt.appointmentId,
        title: 'Morning Legal Visit Check-in',
        state: 'SIMULATED',
        worldStatus: appt.worldStatus ?? 'SCHEDULED',
        knownStatus: appt.knownStatus ?? 'SCHEDULED',
        severity: 'info',
        roleInIssue: personId === appt.subjectId ? 'Subject (Resident)' : 'Assigned Escort Officer',
        summary: `Scheduled ${formatClock(appt.scheduledStartMs)}–${formatClock(appt.scheduledEndMs)} · Status at AS-OF: ${appt.knownStatus ?? 'SCHEDULED'}.`,
      });
    }
  }
  if (inc.enabled && tMs >= 45000 && (personId === 'resident-lw-003' || personId === 'resident-lw-005' || personId === 'officer-chen')) {
    issues.push({
      issueId: 'issue-authored-welfare',
      appointmentId: null,
      title: 'Authored Association Welfare Check',
      state: 'SIMULATED',
      worldStatus: 'ACTIVE',
      knownStatus: inc.observations.length ? 'REPORTED (UNVERIFIED)' : 'UNKNOWN AT AS-OF',
      severity: 'warn',
      roleInIssue: personId === 'officer-chen' ? 'Wing Supervision' : 'Association Participant',
      summary: inc.interpretations?.[0] ?? 'Authored non-graphic scenario; intent and contact UNKNOWN.',
    });
  }

  const linkedIssue = issues.length > 0
    ? {
        label: 'Linked issue',
        state: 'SIMULATED',
        value: `${issues[0].title} (${issues[0].knownStatus})`,
        detail: issues[0].summary,
        issues,
      }
    : {
        label: 'Linked issue',
        state: 'UNKNOWN',
        value: 'None established',
        detail: 'No linked operational issue or incident in the current synthetic scenario.',
        issues: [],
      };

  // 9. Evidence at AS-OF — strictly gated by AS-OF and scoped to this person
  const visibleObs = (sc.observations ?? []).filter(o => o.observedSubject === personId);
  const isMorrison = personId === sc.subjectId;
  const withheldCount = isMorrison ? (sc.unavailableObservationCount ?? 0) : 0;
  const evidenceItems = visibleObs.map(o => ({
    id: o.observationId,
    sourceId: o.sourceId,
    observationType: o.observationType,
    epistemicStatus: o.epistemicStatus ?? 'RECORDED',
    state: 'EVIDENCE_BACKED',
    captureTime: o.captureTime,
    receivedTime: o.receivedTime,
    captureLabel: formatClock(o.captureTime),
    receivedLabel: formatClock(o.receivedTime),
    confidence: o.measurement?.confidence ?? null,
    summary: String(o.measurement?.note ?? o.measurement?.status ?? o.measurement?.state ?? `${o.observationType} observation`),
    spatialRegistration: o.spatialRegistration ?? 'UNREGISTERED_LEGACY_FIXTURE',
    limitations: o.limitations ?? [],
  }));

  let evidenceAtAsOf;
  if (evidenceItems.length > 0) {
    evidenceAtAsOf = {
      label: 'Evidence at AS-OF',
      state: 'EVIDENCE_BACKED',
      value: `${evidenceItems.length} synthetic observation(s) received by ${formatClock(kMs)}${withheldCount > 0 ? ` · ${withheldCount} withheld` : ''}`,
      detail: `Sources: ${[...new Set(evidenceItems.map(i => i.sourceId))].join(', ')} · Legacy synthetic fixtures (spatial correspondence to representative wing UNKNOWN).`,
      items: evidenceItems,
      withheldCount,
      asOfLabel: formatClock(kMs),
    };
  } else if (withheldCount > 0) {
    evidenceAtAsOf = {
      label: 'Evidence at AS-OF',
      state: 'UNKNOWN',
      value: `UNKNOWN · 0 received (${withheldCount} not yet received at ${formatClock(kMs)})`,
      detail: `Scenario observations exist later in the timeline but have not been received by AS-OF ${formatClock(kMs)}.`,
      items: [],
      withheldCount,
      asOfLabel: formatClock(kMs),
    };
  } else {
    evidenceAtAsOf = {
      label: 'Evidence at AS-OF',
      state: 'UNKNOWN',
      value: 'UNKNOWN · No records received',
      detail: `No sensor or administrative observation about ${displayName} is available at AS-OF ${formatClock(kMs)}.`,
      items: [],
      withheldCount: 0,
      asOfLabel: formatClock(kMs),
    };
  }

  return {
    contractVersion: 'paeio-person-intel/1.0',
    personId,
    found: true,
    worldTimeLabel: formatClock(tMs),
    asOfTimeLabel: formatClock(kMs),
    worldTimeMs: tMs,
    knowledgeTimeMs: kMs,
    hasTemporalGap: tMs > kMs,
    coLocatedCount: actors.filter(o => o.actorId !== personId && o.location?.spaceId === actor.location?.spaceId).length,
    fields: {
      identity,
      accommodation,
      currentActivity,
      nextObligation,
      releasePlanning,
      welfareRiskFlags,
      movementTrail,
      linkedIssue,
      evidenceAtAsOf,
      reviewClaim: isMorrison ? sc.reviewClaim : undefined,
    },
  };
}

/**
 * Build the 6-class relationship graph centered on `personId`:
 * person <-> room/cell <-> appointment <-> officer/staff <-> issue <-> sensor/evidence
 *
 * Co-location is NEVER promoted to an institutional relationship edge.
 * Withheld observations at AS-OF are represented honestly as UNKNOWN / pending without leaking content.
 */
export function buildRelationshipGraph(personId, snapshot, templateBinding = null) {
  const intel = buildPersonIntelligence(personId, snapshot, templateBinding);
  const actors = snapshot?.livingActors ?? [];
  const actorsById = new Map(actors.map(a => [a.actorId, a]));
  const nodes = [];
  const edges = [];
  const seenNodes = new Set();

  const addNode = (node) => {
    if (seenNodes.has(node.id)) return;
    seenNodes.add(node.id);
    nodes.push(node);
  };
  const addEdge = (edge) => {
    if (edges.some(e => e.from === edge.from && e.to === edge.to && e.relation === edge.relation)) return;
    edges.push(edge);
  };

  const f = intel.fields;
  // 1. Center Person
  addNode({
    id: personId,
    kind: 'person',
    label: f.identity.displayName ?? personId,
    sublabel: f.identity.roleLabel ?? 'Person',
    state: intel.found ? 'ESTABLISHED' : 'UNKNOWN',
    clickable: false,
  });

  // 2. Room / Cell (allocated accommodation + current wing space)
  if (f.accommodation.cellId) {
    addNode({
      id: f.accommodation.cellId,
      kind: 'room',
      label: f.accommodation.cellLabel,
      sublabel: 'Allocated cell (synthetic)',
      state: 'SIMULATED',
      clickable: true,
      action: { type: 'drawing', sheet: 'plan-0', spaceId: f.accommodation.cellId },
    });
    addEdge({
      from: personId,
      to: f.accommodation.cellId,
      relation: 'ACCOMMODATED_IN',
      state: 'SIMULATED',
      source: 'living-wing-synthetic-roll',
      basis: 'Explicit synthetic allocation (not real NOMIS)',
    });
  }
  if (f.accommodation.currentSpaceId) {
    const curId = f.accommodation.currentSpaceId;
    addNode({
      id: curId,
      kind: 'room',
      label: f.accommodation.currentSpaceLabel,
      sublabel: 'Current space',
      state: 'SIMULATED',
      clickable: true,
      action: { type: 'drawing', sheet: curId.includes('l2') || curId.includes('gallery') ? 'plan-1' : 'plan-0', spaceId: curId },
    });
    addEdge({
      from: personId,
      to: curId,
      relation: 'LOCATED_IN',
      state: 'SIMULATED',
      source: 'unified-population-runtime',
      basis: `World time ${intel.worldTimeLabel}`,
    });
  }

  // 3. Appointments, Destination Rooms & Linked Officer / Staff
  const appts = f.nextObligation.appointments ?? [];
  for (const appt of appts) {
    addNode({
      id: appt.appointmentId,
      kind: 'appointment',
      label: appt.title,
      sublabel: `${appt.knownStatus ?? 'SCHEDULED'} @ AS-OF`,
      state: 'SIMULATED',
      clickable: true,
      action: { type: 'tab', tab: 'activity' },
    });
    addEdge({
      from: personId,
      to: appt.appointmentId,
      relation: appt.subjectId === personId ? 'SCHEDULED_FOR' : 'ASSIGNED_TO',
      state: 'SIMULATED',
      source: 'institutional-scheduler',
      basis: `${formatClock(appt.scheduledStartMs)}–${formatClock(appt.scheduledEndMs)} (attendance unverified)`,
    });

    // Link appointment -> destination room
    const destId = appt.spaceId === 'bay-triage' ? 'l1-west-healthcare-1' : appt.spaceId;
    addNode({
      id: destId,
      kind: 'room',
      label: translateSpaceName(appt.spaceId, templateBinding),
      sublabel: appt.spaceId === 'bay-triage' ? 'Scheduled clinic space' : 'Scheduled destination',
      state: 'SIMULATED',
      clickable: appt.spaceId === 'bay-triage',
      action: appt.spaceId === 'bay-triage' ? { type: 'drawing', sheet: 'plan-0', spaceId: destId } : null,
    });
    addEdge({
      from: appt.appointmentId,
      to: destId,
      relation: 'SCHEDULED_AT',
      state: 'SIMULATED',
      source: 'institutional-scheduler',
      basis: 'Synthetic appointment destination',
    });

    // Link officer/staff <-> appointment <-> person (never from co-location)
    for (const st of linkedStaffForAppointment(appt, actorsById)) {
      if (st.id === personId) {
        // When inspecting the staff member, also link back to the resident subject!
        const subj = actorsById.get(appt.subjectId);
        if (subj) {
          addNode({
            id: subj.actorId,
            kind: 'person',
            label: subj.displayName ?? subj.actorId,
            sublabel: translateRole(subj.institutionalRole, subj.presentation?.orderly),
            state: 'ESTABLISHED',
            clickable: true,
            action: { type: 'person', personId: subj.actorId },
          });
          addEdge({
            from: appt.appointmentId,
            to: subj.actorId,
            relation: 'SUBJECT_OF',
            state: 'SIMULATED',
            source: 'institutional-scheduler',
            basis: 'Scheduled appointment subject',
          });
        }
        continue;
      }
      addNode({
        id: st.id,
        kind: 'staff',
        label: st.actor.displayName ?? st.id,
        sublabel: st.relation,
        state: 'SIMULATED',
        clickable: true,
        action: { type: 'person', personId: st.id },
      });
      addEdge({
        from: st.id,
        to: appt.appointmentId,
        relation: st.id === 'nurse-okafor' ? 'LEADS_CLINIC' : 'ESCORT_ROLE',
        state: 'SIMULATED',
        source: 'institutional-scheduler',
        basis: st.relation,
      });
    }
  }

  // 4. Linked Issues
  for (const iss of f.linkedIssue.issues ?? []) {
    addNode({
      id: iss.issueId,
      kind: 'issue',
      label: iss.title,
      sublabel: `${iss.knownStatus} (WORLD: ${iss.worldStatus})`,
      state: 'SIMULATED',
      clickable: true,
      action: { type: 'tab', tab: 'overview' },
    });
    addEdge({
      from: personId,
      to: iss.issueId,
      relation: 'LINKED_ISSUE',
      state: 'SIMULATED',
      source: 'living-wing-scenario',
      basis: iss.roleInIssue,
    });
    if (iss.appointmentId && seenNodes.has(iss.appointmentId)) {
      addEdge({
        from: iss.issueId,
        to: iss.appointmentId,
        relation: 'AFFECTS',
        state: 'SIMULATED',
        source: 'living-wing-scenario',
        basis: 'Escort capacity / timing constraint',
      });
    }
  }

  // 5. Sensor / Evidence nodes at AS-OF
  for (const ev of f.evidenceAtAsOf.items ?? []) {
    const evNodeId = `ev:${ev.id}`;
    addNode({
      id: evNodeId,
      kind: 'evidence',
      label: ev.sourceId,
      sublabel: `${ev.observationType} · ${ev.receivedLabel}`,
      state: 'EVIDENCE_BACKED',
      clickable: true,
      action: { type: 'tab', tab: 'evidence' },
    });
    addEdge({
      from: evNodeId,
      to: personId,
      relation: 'OBSERVES_SUBJECT',
      state: 'EVIDENCE_BACKED',
      source: ev.sourceId,
      basis: `${ev.epistemicStatus} · ${ev.spatialRegistration}`,
    });
    if (f.linkedIssue.issues?.[0] && seenNodes.has(f.linkedIssue.issues[0].issueId) && (!f.reviewClaim || (f.linkedIssue.issues[0].issueId==='issue-triage-delay' && f.reviewClaim.basis.some(b=>b.observationId===ev.id)))) {
      addEdge({
        from: evNodeId,
        to: f.linkedIssue.issues[0].issueId,
        relation: 'INFORMS_ISSUE',
        state: 'EVIDENCE_BACKED',
        source: ev.sourceId,
        basis: ev.summary,
      });
    }
  }

  // Honest withheld placeholder node at AS-OF (never leaks sourceId or content!)
  if ((f.evidenceAtAsOf.withheldCount ?? 0) > 0) {
    const wId = 'ev:withheld-as-of';
    addNode({
      id: wId,
      kind: 'evidence',
      label: `${f.evidenceAtAsOf.withheldCount} Pending at AS-OF`,
      sublabel: `Not yet received by ${intel.asOfTimeLabel}`,
      state: 'UNKNOWN',
      clickable: true,
      action: { type: 'tab', tab: 'evidence' },
    });
    addEdge({
      from: wId,
      to: personId,
      relation: 'WITHHELD_AT_AS_OF',
      state: 'UNKNOWN',
      source: 'temporal-gate',
      basis: 'Received time > AS-OF cutoff (fail-closed)',
    });
  }

  return {
    personId,
    reviewClaimStatus:f.reviewClaim?.status,
    asOfTimeLabel: intel.asOfTimeLabel,
    worldTimeLabel: intel.worldTimeLabel,
    coLocatedCount: intel.coLocatedCount,
    nodes,
    edges,
    intel,
  };
}

const escXml = s => String(s ?? '').replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const trunc = (s, n = 22) => {
  const str = String(s ?? '');
  return str.length > n ? str.slice(0, n - 1) + '…' : str;
};

/**
 * Render a clean, responsive interactive SVG relationship graph around the selected person.
 * Uses a deterministic 3-column layered layout (Spaces & Evidence | Subject & Issues | Obligations & Staff)
 * with dynamic height so node cards never overlap for any actor.
 */
export function renderRelationshipGraphSVG(graph) {
  const W = 560;
  const colW = 150;
  const nodeH = 44;
  const gapY = 10;
  const pitchY = nodeH + gapY;
  const topPad = 32;
  const botPad = 28;

  const leftNodes = [];
  const centerNodes = [];
  const rightNodes = [];

  for (const n of graph.nodes) {
    if (n.id === graph.personId) centerNodes.unshift(n);
    else if (n.kind === 'issue') centerNodes.push(n);
    else if (n.kind === 'room' || n.kind === 'evidence') leftNodes.push(n);
    else rightNodes.push(n); // appointment, staff, linked person
  }

  // Keep rooms above evidence on the left, appointments above staff/person on the right
  const leftOrder = { room: 0, evidence: 1 };
  leftNodes.sort((a, b) => (leftOrder[a.kind] ?? 9) - (leftOrder[b.kind] ?? 9));
  const rightOrder = { appointment: 0, staff: 1, person: 2 };
  rightNodes.sort((a, b) => (rightOrder[a.kind] ?? 9) - (rightOrder[b.kind] ?? 9));

  const maxRows = Math.max(1, leftNodes.length, centerNodes.length, rightNodes.length);
  const contentH = maxRows * nodeH + Math.max(0, maxRows - 1) * gapY;
  const H = Math.max(220, topPad + contentH + botPad);

  const colCenterX = { left: 86, center: 280, right: 474 };
  const pos = new Map();

  const placeColumn = (list, colKey) => {
    const cx = colCenterX[colKey];
    const colH = list.length * nodeH + Math.max(0, list.length - 1) * gapY;
    const startY = topPad + Math.max(0, (contentH - colH) / 2);
    list.forEach((n, idx) => {
      const isCenter = n.id === graph.personId;
      const nw = isCenter ? 156 : colW;
      const nh = nodeH;
      const y = startY + idx * pitchY + nh / 2;
      pos.set(n.id, { x: cx, y, nw, nh, col: colKey, left: cx - nw / 2, right: cx + nw / 2, top: y - nh / 2, bottom: y + nh / 2 });
    });
  };

  placeColumn(leftNodes, 'left');
  placeColumn(centerNodes, 'center');
  placeColumn(rightNodes, 'right');

  let edgesSvg = '';
  for (const e of graph.edges) {
    const a = pos.get(e.from), b = pos.get(e.to);
    if (!a || !b) continue;
    const stroke = e.state === 'EVIDENCE_BACKED' ? '#58c9b9' : e.state === 'UNKNOWN' ? '#a99bf0' : '#5f82ab';
    const dash = e.state === 'UNKNOWN' ? 'stroke-dasharray="4 3"' : '';
    let pathD = '';
    if (a.col === b.col) {
      // Same-column link (e.g. person <-> issue, or staff <-> appointment)
      const [hi, lo] = a.y <= b.y ? [a, b] : [b, a];
      if (Math.abs(lo.top - hi.bottom) <= gapY + 4) {
        pathD = `M ${hi.x.toFixed(1)} ${hi.bottom.toFixed(1)} L ${lo.x.toFixed(1)} ${lo.top.toFixed(1)}`;
      } else {
        const bulge = a.col === 'right' ? a.right + 14 : a.col === 'left' ? a.left - 14 : a.right + 14;
        const sideX = a.col === 'left' ? a.left : a.right;
        pathD = `M ${sideX.toFixed(1)} ${a.y.toFixed(1)} C ${bulge.toFixed(1)} ${a.y.toFixed(1)}, ${bulge.toFixed(1)} ${b.y.toFixed(1)}, ${sideX.toFixed(1)} ${b.y.toFixed(1)}`;
      }
    } else if ((a.col === 'left' && b.col === 'right') || (a.col === 'right' && b.col === 'left')) {
      // Cross-column link (e.g. appointment -> destination room): route smoothly across top channel
      const x1 = a.col === 'left' ? a.right : a.left;
      const x2 = b.col === 'left' ? b.right : b.left;
      const arcY = Math.max(16, Math.min(a.top, b.top) - 18);
      pathD = `M ${x1.toFixed(1)} ${a.y.toFixed(1)} C ${((x1 + x2) / 2).toFixed(1)} ${arcY.toFixed(1)}, ${((x1 + x2) / 2).toFixed(1)} ${arcY.toFixed(1)}, ${x2.toFixed(1)} ${b.y.toFixed(1)}`;
    } else {
      // Adjacent column link: clean horizontal cubic Bezier from card border to card border
      const [l, r] = a.x < b.x ? [a, b] : [b, a];
      const x1 = l.right, y1 = l.y, x2 = r.left, y2 = r.y;
      const midX = (x1 + x2) / 2;
      pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${midX.toFixed(1)} ${y1.toFixed(1)}, ${midX.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    edgesSvg += `<path d="${pathD}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-opacity="0.72" ${dash}><title>${escXml(e.relation.replaceAll('_', ' '))}: ${escXml(e.basis)} (${escXml(e.state)})</title></path>`;
  }

  let nodesSvg = '';
  for (const n of graph.nodes) {
    const p = pos.get(n.id);
    if (!p) continue;
    const isCenter = n.id === graph.personId;
    const meta = ENTITY_CLASS_META[n.kind] ?? { label: n.kind, color: '#7ab4ff' };
    const x = p.left, y = p.top;
    const stroke = n.state === 'UNKNOWN' ? '#a99bf0' : meta.color;
    const dash = n.state === 'UNKNOWN' ? 'stroke-dasharray="4 2"' : '';
    const cursor = n.clickable ? 'cursor:pointer' : '';
    const stateTag = EPISTEMIC_META[n.state]?.short ?? n.state;
    nodesSvg += `<g class="rel-node" data-node-id="${escXml(n.id)}" data-node-kind="${escXml(n.kind)}" style="${cursor}">`
      + `<title>${escXml(meta.label)}: ${escXml(n.label)} (${escXml(stateTag)}) — ${escXml(n.sublabel)}</title>`
      + `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${p.nw}" height="${p.nh}" rx="8" fill="${isCenter ? '#162946' : '#101927'}" stroke="${stroke}" stroke-width="${isCenter ? 2 : 1.3}" ${dash}/>`
      + `<text x="${(x + 9).toFixed(1)}" y="${(y + 13).toFixed(1)}" font-size="7.5" font-weight="700" font-family="ui-monospace,monospace" fill="${stroke}">${escXml(meta.label.toUpperCase())} · ${escXml(stateTag)}</text>`
      + `<text x="${(x + 9).toFixed(1)}" y="${(y + 26).toFixed(1)}" font-size="10.5" font-weight="600" fill="#e8eef7">${escXml(trunc(n.label, 21))}</text>`
      + `<text x="${(x + 9).toFixed(1)}" y="${(y + 37).toFixed(1)}" font-size="8.2" fill="#92a7bf">${escXml(trunc(n.sublabel, 24))}</text>`
      + `</g>`;
  }

  const headersSvg = `<text x="86" y="18" text-anchor="middle" font-size="8" font-weight="700" font-family="ui-monospace,monospace" fill="#6f859e">SPACES &amp; EVIDENCE</text>`
    + `<text x="280" y="18" text-anchor="middle" font-size="8" font-weight="700" font-family="ui-monospace,monospace" fill="#6f859e">SUBJECT &amp; ISSUES</text>`
    + `<text x="474" y="18" text-anchor="middle" font-size="8" font-weight="700" font-family="ui-monospace,monospace" fill="#6f859e">OBLIGATIONS &amp; STAFF</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="rel-graph-svg" role="img" aria-label="Person institutional relationship graph">`
    + `<rect width="${W}" height="${H}" rx="8" fill="#090f19"/>`
    + headersSvg + edgesSvg + nodesSvg
    + `<text x="12" y="${H - 9}" font-size="8" font-family="ui-monospace,monospace" fill="#74889e">SIMULATED / AS-OF ${escXml(graph.asOfTimeLabel)} · Co-location excluded · Click linked nodes to navigate</text>`
    + `</svg>`;
}

/**
 * Build the wing-wide institutional relationship matrix across all 16 people:
 * Person <-> Room/Cell <-> Activity <-> Appointment <-> Officer/Staff <-> Issue <-> Sensor/Evidence @ AS-OF
 */
export function buildWingMatrix(snapshot, templateBinding = null) {
  const actors = snapshot?.livingActors ?? [];
  const actorsById = new Map(actors.map(a => [a.actorId, a]));
  const rows = actors.map(a => {
    const intel = buildPersonIntelligence(a.actorId, snapshot, templateBinding);
    const f = intel.fields;
    const primaryAppt = f.nextObligation.primary;
    const staffLinks = primaryAppt
      ? linkedStaffForAppointment(primaryAppt, actorsById)
          .filter(st => st.id !== a.actorId)
          .map(st => st.actor.displayName ?? st.id)
      : [];
    return {
      personId: a.actorId,
      displayName: f.identity.displayName,
      role: f.identity.role,
      roleLabel: f.identity.roleLabel,
      orderly: f.identity.orderly,
      roomLabel: f.accommodation.cellLabel ?? f.accommodation.currentSpaceLabel,
      roomState: f.accommodation.cellId ? 'SIMULATED' : f.accommodation.state,
      activityLabel: f.currentActivity.value,
      activityState: f.currentActivity.state,
      appointmentLabel: primaryAppt ? `${primaryAppt.title} (${primaryAppt.knownStatus})` : 'None',
      appointmentState: primaryAppt ? 'SIMULATED' : 'UNKNOWN',
      staffLabel: staffLinks.length ? staffLinks.join(', ') : (primaryAppt && primaryAppt.subjectId !== a.actorId ? (actorsById.get(primaryAppt.subjectId)?.displayName ?? primaryAppt.subjectId) : 'UNKNOWN'),
      staffState: staffLinks.length || (primaryAppt && primaryAppt.subjectId !== a.actorId) ? 'SIMULATED' : 'UNKNOWN',
      issueLabel: f.linkedIssue.issues.length ? `${f.linkedIssue.issues[0].title} (${f.linkedIssue.issues[0].knownStatus})` : 'None',
      issueState: f.linkedIssue.issues.length ? 'SIMULATED' : 'UNKNOWN',
      hasIssue: f.linkedIssue.issues.length > 0,
      reviewClaimStatus: f.reviewClaim?.status,
      evidenceLabel: f.evidenceAtAsOf.items.length
        ? `${f.evidenceAtAsOf.items.length} rec (${[...new Set(f.evidenceAtAsOf.items.map(i => i.sourceId))].join(', ')})`
        : f.evidenceAtAsOf.withheldCount > 0
          ? `0 rec (${f.evidenceAtAsOf.withheldCount} pending)`
          : 'UNKNOWN',
      evidenceState: f.evidenceAtAsOf.state,
    };
  });
  return {
    asOfTimeLabel: formatClock(snapshot?.livingWing?.knowledgeTimeMs ?? 0),
    worldTimeLabel: formatClock(snapshot?.worldTimeMs ?? 0),
    rows,
  };
}
