// apps/paeio/src/ui/camera-controller.ts
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
var HIGH_DOWN_WALKTHROUGH_POSES = {
  "hub-atrium": { position: [0.4, 1.75, -8], target: [0, 1.65, -28], fov: 46 },
  "corridor-north": { position: [2.58, 1.68, -22], target: [1.9, 1.78, -7], fov: 46 },
  "bay-triage": { position: [-2.55, 1.68, -24.1], target: [-2, 1.76, -9], fov: 46 },
  "cell-block-a": { position: [1.25, 1.68, -11.8], target: [1.7, 1.72, -30], fov: 46 },
  "visitor-hall": { position: [-2.1, 1.68, 5.5], target: [-1.8, 1.72, -15], fov: 46 }
};
var SharedCameraController = class {
  camera;
  controls;
  mode = "gis-overview";
  preset = "overview";
  focusedEntityId = null;
  manualControl = false;
  targetPos = new THREE.Vector3(-24, 21, 22);
  targetLook = new THREE.Vector3(0, 4.2, -12);
  targetFov = 38;
  transitioning = false;
  timedTransition = null;
  listeners = /* @__PURE__ */ new Set();
  onUserInterrupt;
  keys = /* @__PURE__ */ new Set();
  /**
   * INTEGRATION-01: translation from the ARCH-02 authoring frame (PX-18 wing root at z = -39)
   * to the host scene frame. apps/paeio uses [0,0,0]; the 5241 living wing (root at z = -26.5)
   * uses [0,0,12.5]. Applied only to the controller's built-in poses and map handoffs.
   */
  frameOffset;
  constructor(camera, domElement, opts) {
    this.camera = camera;
    this.onUserInterrupt = opts?.onUserInterrupt;
    this.frameOffset = new THREE.Vector3(...opts?.frameOffset ?? [0, 0, 0]);
    this.targetPos.add(this.frameOffset);
    this.targetLook.add(this.frameOffset);
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 75;
    this.controls.target.copy(this.targetLook);
    this.camera.position.copy(this.targetPos);
    this.controls.update();
    const handleManualInput = (reason) => {
      if (this.transitioning || this.timedTransition) {
        this.interrupt(reason);
      } else {
        this.manualControl = true;
        this.onUserInterrupt?.(reason);
      }
    };
    domElement.addEventListener("pointerdown", () => handleManualInput("pointer"), { passive: true });
    domElement.addEventListener("wheel", () => handleManualInput("wheel"), { passive: true });
    window.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName ?? "";
      if (["INPUT", "SELECT", "TEXTAREA"].includes(tag)) return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "escape"].includes(k)) {
        this.keys.add(k);
        handleManualInput("keyboard");
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }
  f(v) {
    return [v[0] + this.frameOffset.x, v[1] + this.frameOffset.y, v[2] + this.frameOffset.z];
  }
  /** Apply a host-authored pose (e.g. living-wing immersive / CCTV views) through the shared controller. */
  applyPose(pose, preset = "overview", opts) {
    this.timedTransition = null;
    this.preset = preset;
    this.mode = opts?.mode ?? preset;
    this.manualControl = false;
    this.controls.maxPolarAngle = preset === "walkthrough" ? Math.PI * 0.88 : Math.PI * 0.49;
    this.setTargetPose(pose.position, pose.target, pose.fov ?? 46, opts?.immediate ?? false);
    this.emit();
  }
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit() {
    const st = this.getState();
    for (const fn of this.listeners) fn(st);
  }
  getState() {
    return {
      mode: this.mode,
      preset: this.preset,
      focusedEntityId: this.focusedEntityId,
      transitioning: this.transitioning || this.timedTransition !== null,
      manualControl: this.manualControl,
      position: [
        Number(this.camera.position.x.toFixed(3)),
        Number(this.camera.position.y.toFixed(3)),
        Number(this.camera.position.z.toFixed(3))
      ],
      target: [
        Number(this.controls.target.x.toFixed(3)),
        Number(this.controls.target.y.toFixed(3)),
        Number(this.controls.target.z.toFixed(3))
      ],
      fov: Number(this.camera.fov.toFixed(1))
    };
  }
  getPose() {
    return {
      pos: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      target: [this.controls.target.x, this.controls.target.y, this.controls.target.z]
    };
  }
  interrupt(reason = "manual") {
    this.timedTransition = null;
    this.transitioning = false;
    this.manualControl = true;
    this.onUserInterrupt?.(reason);
    this.emit();
  }
  setGisOverview() {
    this.timedTransition = null;
    this.mode = "gis-overview";
    this.focusedEntityId = null;
    this.targetPos.set(...this.f([22, 42, 34]));
    this.targetLook.set(...this.f([0, 0, -2]));
    this.targetFov = 36;
    this.transitioning = true;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.emit();
  }
  /**
   * Apply a named camera preset shortcut. Never mutates simulation state.
   */
  applyPreset(preset, opts) {
    this.timedTransition = null;
    this.preset = preset;
    this.mode = preset;
    this.manualControl = false;
    const fx = opts.focusPos?.[0] ?? this.frameOffset.x;
    const fz = opts.focusPos?.[2] ?? -10 + this.frameOffset.z;
    if (preset === "overhead") {
      this.controls.maxPolarAngle = Math.PI * 0.485;
      this.setTargetPose([fx, 36, fz + 4], [fx, 0, fz], 36, opts.immediate);
    } else if (preset === "walkthrough") {
      this.controls.maxPolarAngle = opts.isHighDown ? Math.PI * 0.88 : Math.PI * 0.485;
      const pose = HIGH_DOWN_WALKTHROUGH_POSES["hub-atrium"];
      this.setTargetPose(this.f(pose.position), this.f(pose.target), pose.fov ?? 46, opts.immediate ?? true);
    } else if (preset === "cutaway") {
      this.controls.maxPolarAngle = Math.PI * 0.485;
      this.setTargetPose(this.f([-17, 17.5, 13]), this.f([0, 2.2, -13]), 36, opts.immediate);
    } else if (opts.isHighDown && opts.roofVisible) {
      this.controls.maxPolarAngle = Math.PI * 0.485;
      this.setTargetPose(this.f([-28, 24, 28]), this.f([0, 5.4, -12]), 36, opts.immediate);
    } else {
      this.controls.maxPolarAngle = Math.PI * 0.485;
      this.setTargetPose(this.f([-19, 19.5, 16]), this.f([0, 2, -11]), 36, opts.immediate);
    }
    this.emit();
  }
  /**
   * Start from a MapLibre-matched camera pose and smoothly fly into the 3-storey representative wing.
   */
  enterFromMap(handoff, destinationMode = "walkthrough", opts) {
    this.preset = destinationMode;
    this.mode = destinationMode;
    this.manualControl = false;
    this.controls.maxPolarAngle = destinationMode === "walkthrough" ? Math.PI * 0.88 : Math.PI * 0.485;
    const startFov = Number.isFinite(handoff.fovDeg) && handoff.fovDeg > 15 && handoff.fovDeg < 85 ? handoff.fovDeg : 40;
    this.camera.fov = startFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(...this.f(handoff.camPos));
    this.controls.target.set(...this.f(handoff.camTarget));
    this.controls.update();
    const authored = destinationMode === "walkthrough" ? HIGH_DOWN_WALKTHROUGH_POSES["hub-atrium"] : { position: [-17, 17.5, 13], target: [0, 2.2, -13], fov: 36 };
    const dest = opts?.destination ?? { position: this.f(authored.position), target: this.f(authored.target), fov: authored.fov };
    this.targetPos.set(...dest.position);
    this.targetLook.set(...dest.target);
    this.targetFov = dest.fov ?? 42;
    this.timedTransition = {
      startedAt: performance.now(),
      durationMs: opts?.durationMs ?? 950,
      fromPos: this.camera.position.clone(),
      fromLook: this.controls.target.clone(),
      fromFov: startFov,
      onComplete: opts?.onComplete
    };
    this.transitioning = true;
    this.emit();
  }
  /**
   * Focus a canonical space via the shared controller.
   */
  focusSpace(spaceId, pos, opts) {
    this.timedTransition = null;
    this.mode = "space-focus";
    this.focusedEntityId = spaceId;
    this.manualControl = false;
    if (opts.isHighDown && this.preset === "walkthrough") {
      this.controls.maxPolarAngle = Math.PI * 0.88;
      const wt = HIGH_DOWN_WALKTHROUGH_POSES[spaceId] ?? HIGH_DOWN_WALKTHROUGH_POSES["hub-atrium"];
      this.setTargetPose(this.f(wt.position), this.f(wt.target), wt.fov ?? 46, opts.immediate);
    } else {
      this.controls.maxPolarAngle = Math.PI * 0.485;
      const sideSign = pos[0] > 0 ? -1 : 1;
      this.setTargetPose([pos[0] + sideSign * 8.5, 12.2, pos[2] + 9.2], [pos[0], 0.9, pos[2]], 36, opts.immediate);
    }
    this.emit();
  }
  /**
   * Focus a canonical person in the 3D scene via the shared controller.
   */
  focusPerson(personId, pos, opts) {
    this.mode = "person-focus";
    this.focusedEntityId = personId;
    this.manualControl = false;
    let destPos;
    let destLook;
    let destFov = 40;
    const localZ = pos[2] - this.frameOffset.z;
    if (opts.isHighDown && this.preset === "walkthrough" && Math.abs(pos[0] - this.frameOffset.x) <= 3.5 && localZ > -32 && localZ < 14) {
      this.controls.maxPolarAngle = Math.PI * 0.88;
      const laneX = pos[0] < 0 ? -1.15 : 1.15;
      destPos = [laneX, 1.72, pos[2] + 3.8];
      destLook = [pos[0], 1.18, pos[2]];
      destFov = 46;
    } else {
      this.controls.maxPolarAngle = Math.PI * 0.55;
      const sideSign = pos[0] >= 0 ? -1 : 1;
      destPos = [pos[0] + sideSign * 9.5, 9.2, pos[2] + 10.5];
      destLook = [pos[0], 1.2, pos[2]];
      destFov = 38;
    }
    if (opts.immediate) {
      this.setTargetPose(destPos, destLook, destFov, true);
      opts.onComplete?.();
    } else {
      this.targetPos.set(...destPos);
      this.targetLook.set(...destLook);
      this.targetFov = destFov;
      this.timedTransition = {
        startedAt: performance.now(),
        durationMs: opts.durationMs ?? 780,
        fromPos: this.camera.position.clone(),
        fromLook: this.controls.target.clone(),
        fromFov: this.camera.fov,
        onComplete: opts.onComplete
      };
      this.transitioning = true;
    }
    this.emit();
  }
  setTargetPose(pos, look, fov, immediate = false, durationMs = 650) {
    this.targetPos.set(...pos);
    this.targetLook.set(...look);
    this.targetFov = fov;
    if (immediate) {
      this.timedTransition = null;
      const damping = this.controls.enableDamping;
      this.controls.enableDamping = false;
      this.camera.position.copy(this.targetPos);
      this.controls.target.copy(this.targetLook);
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.controls.enableDamping = damping;
      this.transitioning = false;
    } else {
      this.timedTransition = {
        startedAt: performance.now(),
        durationMs,
        fromPos: this.camera.position.clone(),
        fromLook: this.controls.target.clone(),
        fromFov: this.camera.fov
      };
      this.transitioning = true;
    }
  }
  update(dt, nowMs) {
    if (this.timedTransition) {
      const elapsed = nowMs - this.timedTransition.startedAt;
      const progress = Math.min(1, Math.max(0, elapsed / this.timedTransition.durationMs));
      const ease = progress * progress * (3 - 2 * progress);
      this.camera.position.lerpVectors(this.timedTransition.fromPos, this.targetPos, ease);
      this.controls.target.lerpVectors(this.timedTransition.fromLook, this.targetLook, ease);
      const nextFov = this.timedTransition.fromFov + (this.targetFov - this.timedTransition.fromFov) * ease;
      if (Math.abs(this.camera.fov - nextFov) > 0.05) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
      if (progress >= 1) {
        const done = this.timedTransition.onComplete;
        this.timedTransition = null;
        this.transitioning = false;
        this.emit();
        done?.();
      }
    } else if (this.transitioning) {
      this.camera.position.lerp(this.targetPos, 0.1);
      this.controls.target.lerp(this.targetLook, 0.1);
      if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
        this.camera.fov += (this.targetFov - this.camera.fov) * 0.1;
        this.camera.updateProjectionMatrix();
      }
      if (this.camera.position.distanceTo(this.targetPos) < 0.12 && this.controls.target.distanceTo(this.targetLook) < 0.12) {
        this.transitioning = false;
        this.emit();
      }
    }
    if (this.preset === "walkthrough" && this.keys.size > 0 && !this.transitioning) {
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 1e-4) forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
      const move = new THREE.Vector3();
      if (this.keys.has("w") || this.keys.has("arrowup")) move.add(forward);
      if (this.keys.has("s") || this.keys.has("arrowdown")) move.sub(forward);
      if (this.keys.has("d") || this.keys.has("arrowright")) move.add(right);
      if (this.keys.has("a") || this.keys.has("arrowleft")) move.sub(right);
      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(dt * 3.2);
        this.camera.position.add(move);
        this.controls.target.add(move);
      }
    }
    this.controls.update();
  }
};

// apps/paeio/src/ui/opening-sequence.ts
var STAGE_META = {
  idle: { idx: 0, title: "Ready", caption: "" },
  "geographic-context": {
    idx: 1,
    title: "1 / 4 \xB7 Geographic Context",
    caption: "HMP High Down public WGS84 site context (OSM footprints \xB7 Downview excluded)."
  },
  "enter-wing": {
    idx: 2,
    title: "2 / 4 \xB7 Representative Wing",
    caption: "Transitioning into synthetic PX-18 representative wing (3 rendered storeys \xB7 L3 visual-only)."
  },
  "person-focus": {
    idx: 3,
    title: "3 / 4 \xB7 Person & Institutional Issue",
    caption: "Resolving Urgent Medication & Triage Review to Resident Morrison with authoritative movement trail."
  },
  "temporal-gap": {
    idx: 4,
    title: "4 / 4 \xB7 Represented Events vs Decision-Time Evidence",
    caption: "WORLD 08:00:28 (triage missed; corridor camera captured 08:00:18) vs AS-OF 08:00:20 (camera not yet received due to 10 s ingest lag)."
  },
  completed: {
    idx: 4,
    title: "Opening Sequence Complete",
    caption: "Manual navigation active. Scrub WORLD and AS-OF independently or inspect Resident Morrison."
  },
  interrupted: {
    idx: 0,
    title: "Manual Navigation Active",
    caption: "Opening sequence interrupted by operator input."
  }
};
var OpeningSequenceController = class {
  hooks;
  stage = "idle";
  interruptedBy = null;
  runToken = 0;
  timers = [];
  constructor(hooks) {
    this.hooks = hooks;
  }
  getState() {
    const meta = STAGE_META[this.stage];
    return {
      stage: this.stage,
      running: this.stage === "geographic-context" || this.stage === "enter-wing" || this.stage === "person-focus" || this.stage === "temporal-gap",
      interruptedBy: this.interruptedBy,
      stageIndex: meta.idx,
      title: meta.title,
      caption: meta.caption
    };
  }
  setStage(stage) {
    this.stage = stage;
    this.hooks.onStateChange(this.getState());
  }
  clearTimers() {
    for (const id of this.timers) window.clearTimeout(id);
    this.timers = [];
  }
  wait(ms, token) {
    return new Promise((resolve) => {
      const id = window.setTimeout(() => {
        resolve(this.runToken === token);
      }, ms);
      this.timers.push(id);
    });
  }
  cancel(reason = "user-interaction") {
    const wasRunning = this.getState().running;
    if (!wasRunning) return false;
    this.runToken++;
    this.clearTimers();
    this.interruptedBy = reason;
    this.setStage("interrupted");
    return true;
  }
  async start(opts) {
    this.clearTimers();
    const token = ++this.runToken;
    this.interruptedBy = null;
    const dwellMs = opts?.fast ? 450 : 1700;
    this.setStage("geographic-context");
    await this.hooks.showGeographicContext();
    if (!await this.wait(dwellMs, token)) return;
    this.setStage("enter-wing");
    await this.hooks.transitionIntoWing();
    if (this.runToken !== token) return;
    if (!await this.wait(opts?.fast ? 400 : 1200, token)) return;
    this.setStage("person-focus");
    await this.hooks.focusIssueAndPerson();
    if (this.runToken !== token) return;
    if (!await this.wait(opts?.fast ? 450 : 1500, token)) return;
    this.setStage("temporal-gap");
    await this.hooks.exposeTemporalGap();
    if (this.runToken !== token) return;
    if (!await this.wait(opts?.fast ? 300 : 1800, token)) return;
    if (this.runToken === token) {
      this.setStage("completed");
    }
  }
};

// apps/paeio/src/ui/presentation-labels.ts
var VERIFIED_TEMPORAL_GAP_PRESET = {
  id: "verified-triage-decision-gap",
  label: "Decision-Time Gap",
  description: "WORLD has advanced to 08:00:28 (triage slot missed; corridor camera captured at 08:00:18), while AS-OF is held at 08:00:20 before the 10 s ingest lag clears.",
  worldTimeMs: 28e3,
  knowledgeTimeMs: 2e4
};
var VERIFIED_POST_INGEST_PRESET = {
  id: "verified-triage-post-ingest",
  label: "Post-Ingest Evidence",
  description: "WORLD and AS-OF aligned after corridor camera ingest (08:00:28 / 08:00:35).",
  worldTimeMs: 28e3,
  knowledgeTimeMs: 35e3
};
function formatSimClock(ms) {
  const clamped = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(clamped / 1e3);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `08:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
var ROLE_LABELS = {
  resident: "Resident",
  custody_officer: "Custody Officer",
  escort_officer: "Escort Officer",
  triage_nurse: "Healthcare Nurse"
};
var SPACE_LABELS = {
  "hub-atrium": "Wing Atrium & Control",
  "corridor-north": "North Corridor",
  "bay-triage": "Healthcare & Triage Bay",
  "cell-block-a": "Residential Landing A",
  "visitor-hall": "Reception & Visits Hall"
};
var NODE_LABELS = {
  "n-atrium": "Atrium Control",
  "n-cor-n": "North Corridor Gate",
  "n-triage": "Healthcare Triage Desk",
  "n-cell-a": "Residential Landing A",
  "n-visitor": "Reception & Visits Check-in"
};
function isOrderlyResident(agentId, role) {
  if (role !== "resident") return false;
  if (agentId === "resident-blake") return true;
  const m = agentId.match(/^resident-(\d+)$/);
  if (m) return Number(m[1]) % 3 === 0;
  return false;
}
function translateRoleLabel(role, agentId) {
  if (agentId && isOrderlyResident(agentId, role)) {
    return "Resident \xB7 Wing Orderly";
  }
  return ROLE_LABELS[role] ?? "Institutional Person";
}
function translateSpaceLabel(spaceId, spaces) {
  if (!spaceId) return "UNKNOWN";
  const matched = spaces?.find((s) => s.spaceId === spaceId)?.metadata?.label;
  if (matched) return matched;
  return SPACE_LABELS[spaceId] ?? spaceId.replaceAll("-", " ");
}
function translateNodeLabel(nodeId) {
  if (!nodeId) return "UNKNOWN";
  return NODE_LABELS[nodeId] ?? nodeId.replaceAll("-", " ");
}
function translateActivityDescription(params) {
  const state = (params.state ?? "").toLowerCase();
  const behaviour = (params.behaviour ?? "").toLowerCase();
  const role = (params.role ?? "").toLowerCase();
  const orderly = Boolean(params.agentId && params.role && isOrderlyResident(params.agentId, params.role));
  const loc = params.currentSpaceId ? translateSpaceLabel(params.currentSpaceId, params.spaces) : null;
  const dest = params.targetNodeId ? translateNodeLabel(params.targetNodeId) : null;
  if (state === "navigate") {
    if (dest && dest !== "UNKNOWN") {
      return `Moving towards ${dest}`;
    }
    return loc ? `Moving through ${loc}` : "Moving along wing route";
  }
  if (state === "wait") {
    return loc ? `Waiting for movement clearance in ${loc}` : "Waiting for movement clearance";
  }
  if (state === "interact") {
    if (role === "triage_nurse") return "Attending clinical triage desk";
    if (orderly) return "Carrying out orderly duties";
    return loc ? `Participating in scheduled activity in ${loc}` : "Participating in scheduled activity";
  }
  if (state === "investigate") {
    return loc ? `Conducting wing check in ${loc}` : "Conducting routine wing check";
  }
  if (state === "patrol") {
    return loc ? `Supervising ${loc}` : "Supervising landing";
  }
  if (state === "idle") {
    if (role === "triage_nurse") return loc ? `On duty at ${loc}` : "On clinical duty";
    if (role === "custody_officer" || role === "escort_officer") {
      return loc ? `Supervising ${loc}` : "On landing supervision";
    }
    if (orderly) return loc ? `Orderly presence on ${loc}` : "Orderly duty on landing";
    if (behaviour === "idle-dwell") {
      return loc ? `Association on ${loc}` : "Association on landing";
    }
    return loc ? `Stationary in ${loc}` : "Stationary on wing";
  }
  if (behaviour === "default-patrol") return "Scheduled wing routine";
  if (behaviour === "idle-dwell") return "Association on landing";
  if (behaviour === "patrol") return "Routine landing supervision";
  return "UNKNOWN";
}
function translateAppointmentStatus(status) {
  const s = (status ?? "").toLowerCase();
  if (s === "scheduled") return "Scheduled";
  if (s === "in_progress") return "In progress";
  if (s === "completed") return "Completed";
  if (s === "delayed") return "Delayed";
  if (s === "missed") return "Missed";
  if (s === "cancelled") return "Cancelled";
  return "UNKNOWN";
}
function translateRelationLabel(relation) {
  const map = {
    legal_representative: "Legal representative",
    family: "Family visitor",
    partner: "Partner",
    friend: "Approved visitor",
    assigned_escort: "Assigned escort staff",
    room_sharer: "Shared accommodation occupant"
  };
  return map[relation] ?? relation.replaceAll("_", " ");
}

// apps/paeio/src/ui/person-contract.ts
function deriveIncidentCatalog(snap) {
  const items = [];
  const entityMap = new Map(snap.entities.map((e) => [e.entityId, e]));
  for (const appt of snap.appointments) {
    const ent = entityMap.get(appt.subjectId);
    const hasSpatial = Boolean(ent && ent.entityType === "npc" && Array.isArray(ent.worldTransform?.position));
    const isDelayedOrMissed = appt.status === "missed" || appt.status === "delayed";
    items.push({
      incidentId: appt.appointmentId,
      kind: "appointment",
      title: appt.title,
      statusLabel: translateAppointmentStatus(appt.status),
      severity: appt.status === "missed" ? "critical" : isDelayedOrMissed ? "warn" : "info",
      canonicalPersonId: appt.subjectId,
      personDisplayName: appt.subjectName,
      spatialRegistered: hasSpatial,
      spatialLimitation: hasSpatial ? null : `Spatial registration unavailable for canonical person ${appt.subjectId} in the representative wing.`,
      position: hasSpatial ? [...ent.worldTransform.position] : null
    });
  }
  for (const claim of snap.intelligence.claims) {
    const ent = entityMap.get(claim.subject);
    const hasSpatial = Boolean(ent && ent.entityType === "npc");
    items.push({
      incidentId: claim.claimId,
      kind: "claim",
      title: claim.proposition,
      statusLabel: claim.effectiveStatusAtKnowledgeTime,
      severity: claim.effectiveStatusAtKnowledgeTime === "CONTRADICTED" ? "warn" : "info",
      canonicalPersonId: claim.subject,
      personDisplayName: String(ent?.metadata?.displayName ?? claim.subject),
      spatialRegistered: hasSpatial,
      spatialLimitation: hasSpatial ? null : `Spatial registration unavailable for canonical person ${claim.subject}.`,
      position: hasSpatial ? [...ent.worldTransform.position] : null
    });
  }
  items.push({
    incidentId: "incident-block-6b-unmodelled",
    kind: "unmodelled_block",
    title: "House Block 6B Routine Transfer Check (Unmodelled Block)",
    statusLabel: "UNKNOWN",
    severity: "warn",
    canonicalPersonId: "resident-6b-unregistered",
    personDisplayName: "Unregistered Subject (House Block 6B)",
    spatialRegistered: false,
    spatialLimitation: "Spatial registration unavailable: House Block 6B is not modelled in this demonstration and canonical subject resident-6b-unregistered has no qualified spatial coordinates.",
    position: null
  });
  return items;
}
function resolveIncidentToPerson(incidentId, snap) {
  const catalog = deriveIncidentCatalog(snap);
  const direct = catalog.find((item) => item.incidentId === incidentId);
  if (direct) {
    return {
      incident: direct,
      canonicalPersonId: direct.canonicalPersonId,
      spatialRegistered: direct.spatialRegistered,
      spatialLimitation: direct.spatialLimitation,
      focusPosition: direct.position
    };
  }
  const obs = snap.intelligence.observations.find((o) => o.observationId === incidentId);
  if (obs) {
    const personId = obs.observedSubject ?? null;
    const ent = personId ? snap.entities.find((e) => e.entityId === personId && e.entityType === "npc") : void 0;
    const hasSpatial = Boolean(ent);
    const limitation = !obs.availableAtKnowledgeTime ? `Observation ${obs.observationId} is withheld at AS-OF ${formatSimClock(snap.knowledgeTime.asOfMs)}; subject spatial registration cannot be disclosed.` : hasSpatial ? null : `Spatial registration unavailable for observation subject ${personId ?? "UNKNOWN"}.`;
    return {
      incident: {
        incidentId: obs.observationId,
        kind: "observation",
        title: obs.availableAtKnowledgeTime ? `Sensor observation (${obs.sourceId ?? obs.observationId})` : `Withheld observation (${obs.observationId})`,
        statusLabel: obs.availableAtKnowledgeTime ? "RECORDED" : "WITHHELD",
        severity: obs.availableAtKnowledgeTime ? "info" : "warn",
        canonicalPersonId: obs.availableAtKnowledgeTime ? personId : null,
        personDisplayName: obs.availableAtKnowledgeTime ? String(ent?.metadata?.displayName ?? personId ?? "UNKNOWN") : "UNKNOWN",
        spatialRegistered: Boolean(obs.availableAtKnowledgeTime && hasSpatial),
        spatialLimitation: limitation,
        position: obs.availableAtKnowledgeTime && ent ? [...ent.worldTransform.position] : null
      },
      canonicalPersonId: obs.availableAtKnowledgeTime ? personId : null,
      spatialRegistered: Boolean(obs.availableAtKnowledgeTime && hasSpatial),
      spatialLimitation: limitation,
      focusPosition: obs.availableAtKnowledgeTime && ent ? [...ent.worldTransform.position] : null
    };
  }
  return null;
}
function buildPersonInspectorProfile(personId, snap, dossier) {
  const ent = snap.entities.find((e) => e.entityId === personId);
  const agent = snap.agents.find((a) => a.agentId === personId);
  const role = agent?.role ?? String(ent?.metadata?.role ?? "unknown");
  const displayName = String(
    ent?.metadata?.displayName ?? (dossier?.person?.givenName && dossier?.person?.familyName ? `${dossier.person.givenName} ${dossier.person.familyName}` : personId)
  );
  const spatialRegistered = Boolean(ent && ent.entityType === "npc");
  const spatialLimitation = spatialRegistered ? null : `Spatial registration unavailable: ${personId} is not spatially registered in the PX-18 representative wing.`;
  let accommodation;
  if (dossier?.room) {
    const roomSpace = translateSpaceLabel(dossier.room.spaceId, snap.spaces);
    accommodation = {
      status: "ESTABLISHED",
      label: `${dossier.room.label ?? dossier.room.roomId} (${roomSpace})`,
      detail: `Synthetic allocation \xB7 Room type: ${dossier.room.type ?? "standard"}`
    };
  } else {
    accommodation = {
      status: "UNKNOWN",
      label: "UNKNOWN",
      detail: role === "resident" ? "No accommodation allocation established in current records." : "Not applicable / no accommodation record established."
    };
  }
  const locationLabel = translateSpaceLabel(agent?.currentSpaceId ?? ent?.parentId ?? null, snap.spaces);
  const activeSession = dossier?.sessions?.find((s) => s.status === "in_progress" || s.status === "active");
  let currentRegimeActivity;
  if (activeSession) {
    currentRegimeActivity = {
      status: "ESTABLISHED",
      label: activeSession.label,
      locationLabel
    };
  } else if (agent) {
    currentRegimeActivity = {
      status: "ESTABLISHED",
      label: translateActivityDescription({
        state: agent.state,
        behaviour: agent.behaviour,
        role: agent.role,
        agentId: agent.agentId,
        currentSpaceId: agent.currentSpaceId,
        targetNodeId: agent.targetNodeId,
        spaces: snap.spaces
      }),
      locationLabel
    };
  } else {
    currentRegimeActivity = {
      status: "UNKNOWN",
      label: "UNKNOWN",
      locationLabel: "UNKNOWN"
    };
  }
  const personAppts = snap.appointments.filter((a) => a.subjectId === personId || a.assignedStaffId === personId).sort((a, b) => a.scheduledStartMs - b.scheduledStartMs);
  const upcomingAppt = personAppts.find((a) => a.scheduledEndMs >= snap.worldTime.currentTimeMs) ?? personAppts[0];
  let nextObligation;
  if (upcomingAppt) {
    const spaceLabel = translateSpaceLabel(upcomingAppt.spaceId, snap.spaces);
    const windowStr = `${formatSimClock(upcomingAppt.scheduledStartMs)}\u2013${formatSimClock(upcomingAppt.scheduledEndMs)}`;
    const statusStr = translateAppointmentStatus(upcomingAppt.status);
    nextObligation = {
      status: "ESTABLISHED",
      label: `${upcomingAppt.title} \xB7 ${statusStr}`,
      detail: `${spaceLabel} (${windowStr})${upcomingAppt.delayReason ? ` \xB7 ${upcomingAppt.delayReason}` : ""}`
    };
  } else if (dossier?.sessions && dossier.sessions.length > 0) {
    const nextSess = dossier.sessions[0];
    nextObligation = {
      status: "ESTABLISHED",
      label: nextSess.label,
      detail: `Status: ${nextSess.status}`
    };
  } else {
    nextObligation = {
      status: "UNKNOWN",
      label: "UNKNOWN",
      detail: "No upcoming scheduled obligation established in synthetic records."
    };
  }
  const releaseCase = dossier?.release?.[0];
  const releasePlanning = releaseCase ? {
    status: "ESTABLISHED",
    label: `Planned release (${releaseCase.type ?? "standard"}) \xB7 ${releaseCase.status}`,
    detail: releaseCase.blockedReasons && releaseCase.blockedReasons.length > 0 ? `Blocked: ${releaseCase.blockedReasons.join(", ")}` : `Case ${releaseCase.caseId}`
  } : {
    status: "UNKNOWN",
    label: "UNKNOWN",
    detail: "No release planning record established."
  };
  const authorisedWelfareRecords = {
    status: "UNKNOWN",
    label: "UNKNOWN",
    detail: "No authorised welfare records, clinical flags, or assessment records are established."
  };
  const relItems = [];
  if (dossier?.visitors) {
    for (const v of dossier.visitors.slice(0, 4)) {
      relItems.push({
        name: v.name,
        relation: translateRelationLabel(v.relationship),
        basis: v.idVerified ? "Authorised visitor list (synthetic)" : "Unverified visitor record (synthetic)"
      });
    }
  }
  if (upcomingAppt?.assignedStaffId && upcomingAppt.assignedStaffId !== personId) {
    const staffEnt = snap.entities.find((e) => e.entityId === upcomingAppt.assignedStaffId);
    relItems.push({
      name: String(staffEnt?.metadata?.displayName ?? upcomingAppt.assignedStaffId),
      relation: translateRelationLabel("assigned_escort"),
      basis: `Assigned to ${upcomingAppt.title}`
    });
  }
  if (dossier?.occupancyOfRoom) {
    for (const otherId of dossier.occupancyOfRoom) {
      if (otherId === personId) continue;
      relItems.push({
        name: otherId,
        relation: translateRelationLabel("room_sharer"),
        basis: "Shared room allocation (synthetic)"
      });
    }
  }
  const relevantInstitutionalRelationships = relItems.length > 0 ? {
    status: "ESTABLISHED",
    label: `${relItems.length} established record${relItems.length === 1 ? "" : "s"}`,
    items: relItems
  } : {
    status: "UNKNOWN",
    label: "UNKNOWN",
    items: []
  };
  const rawSamples = snap.movementHistory?.[personId] ?? [];
  let totalDist = 0;
  for (let i = 1; i < rawSamples.length; i++) {
    const a = rawSamples[i - 1].position;
    const b = rawSamples[i].position;
    totalDist += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  }
  const movementEntries = rawSamples.map((sample) => ({
    atMs: sample.atMs,
    timeLabel: formatSimClock(sample.atMs),
    spaceLabel: translateSpaceLabel(sample.spaceId, snap.spaces),
    activityLabel: translateActivityDescription({
      state: sample.state,
      role,
      agentId: personId,
      currentSpaceId: sample.spaceId,
      spaces: snap.spaces
    }),
    position: [...sample.position]
  }));
  const movementHistory = movementEntries.length > 0 ? {
    status: "ESTABLISHED",
    label: totalDist > 0.05 ? `${movementEntries.length} recorded poses \xB7 ${totalDist.toFixed(1)} m travelled (synthetic)` : `Stationary at initial pose (${movementEntries[0].spaceLabel})`,
    totalDistanceM: Number(totalDist.toFixed(2)),
    sampleCount: movementEntries.length,
    entries: movementEntries
  } : {
    status: "UNKNOWN",
    label: "UNKNOWN",
    totalDistanceM: 0,
    sampleCount: 0,
    entries: []
  };
  const evidenceItems = [];
  let availableCount = 0;
  let withheldCount = 0;
  for (const obs of snap.intelligence.observations) {
    if (obs.availableAtKnowledgeTime) {
      if (obs.observedSubject !== personId) continue;
      availableCount++;
      const meas = obs.measurement ?? {};
      const detail = String(meas.note ?? meas.status ?? meas.state ?? obs.observationType ?? "Observation");
      evidenceItems.push({
        id: obs.observationId,
        kind: "observation",
        summary: detail,
        source: obs.sourceId ?? "synthetic-sensor",
        available: true,
        limitations: obs.limitations ?? []
      });
    } else {
      withheldCount++;
    }
  }
  for (const claim of snap.intelligence.claims) {
    if (claim.subject !== personId) continue;
    availableCount++;
    evidenceItems.push({
      id: claim.claimId,
      kind: "claim",
      summary: `${claim.proposition} (${claim.effectiveStatusAtKnowledgeTime})`,
      source: "Corroboration engine (synthetic)",
      available: true,
      limitations: [claim.uncertainty]
    });
  }
  const inactiveLedgerIds = /* @__PURE__ */ new Set();
  for (const ev of snap.evidenceLedger.lifecycleEvents ?? []) {
    if (ev.op === "supersede" || ev.op === "withdraw") inactiveLedgerIds.add(ev.target);
    else if (ev.op === "restore") inactiveLedgerIds.delete(ev.target);
  }
  for (const rec of snap.evidenceLedger.records) {
    if (rec.entity !== personId) continue;
    if (inactiveLedgerIds.has(rec.id)) continue;
    if (rec.field === "sensor_observation" || rec.field === "claim_status") continue;
    availableCount++;
    const val = rec.value ?? {};
    const summary = rec.field === "appointment_status" ? `${String(val.title ?? "Appointment")}: ${translateAppointmentStatus(String(val.status ?? ""))}` : rec.field === "escort_capacity" ? `Escort pool capacity: ${String(val.capacity ?? "UNKNOWN")}` : `${rec.field.replaceAll("_", " ")}`;
    evidenceItems.push({
      id: rec.id,
      kind: "ledger",
      summary,
      source: `${rec.source} (Rev ${rec.rev})`,
      available: true,
      limitations: []
    });
  }
  const associatedEvidence = evidenceItems.length > 0 ? {
    status: "ESTABLISHED",
    label: `${evidenceItems.length} record${evidenceItems.length === 1 ? "" : "s"} available at AS-OF ${formatSimClock(snap.knowledgeTime.asOfMs)}${withheldCount > 0 ? ` \xB7 ${withheldCount} observation(s) not yet received` : ""}`,
    knowledgeCutoffLabel: formatSimClock(snap.knowledgeTime.asOfMs),
    availableCount,
    withheldCount,
    items: evidenceItems
  } : {
    status: "UNKNOWN",
    label: withheldCount > 0 ? `UNKNOWN at AS-OF ${formatSimClock(snap.knowledgeTime.asOfMs)} (${withheldCount} observation(s) not yet received)` : "UNKNOWN",
    knowledgeCutoffLabel: formatSimClock(snap.knowledgeTime.asOfMs),
    availableCount: 0,
    withheldCount,
    items: []
  };
  return {
    contractVersion: "arch-02-person/1.0",
    dataOrigin: "SIMULATED",
    canonicalIdentity: {
      personId,
      displayName,
      roleLabel: translateRoleLabel(role, personId),
      entityType: ent?.entityType ?? "unknown",
      spatialRegistered,
      spatialLimitation
    },
    accommodation,
    currentRegimeActivity,
    nextObligation,
    releasePlanning,
    authorisedWelfareRecords,
    relevantInstitutionalRelationships,
    movementHistory,
    associatedEvidence
  };
}

// apps/paeio/src/ui/scene-3d.ts
import * as THREE2 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
function createHighDownBuffBrickTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c8b29e";
  ctx.fillRect(0, 0, 512, 512);
  const rows = 16;
  const cols = 8;
  const rh = 512 / rows;
  const cw = 512 / cols;
  const palette = ["#d8a484", "#d29b7a", "#dea98a", "#cc9575", "#d6a080", "#ce9878"];
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 * (cw / 2);
    for (let c = -1; c <= cols; c++) {
      const idx = (r * 7 + (c + 2) * 3) % palette.length;
      ctx.fillStyle = palette[idx];
      ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  const tex = new THREE2.CanvasTexture(canvas);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.wrapS = THREE2.RepeatWrapping;
  tex.wrapT = THREE2.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}
function createHighDownExteriorCladding(buffBrickTex, zMin = -39.3, zMax = 13.8) {
  const group = new THREE2.Group();
  group.name = "PROCEDURAL_HIGHDOWN_EXTERIOR_CLADDING";
  const totalLen = zMax - zMin;
  const centerZ = (zMin + zMax) / 2;
  const spandrelTex = buffBrickTex.clone();
  spandrelTex.repeat.set(16, 0.25);
  spandrelTex.needsUpdate = true;
  const spandrelMat = new THREE2.MeshStandardMaterial({
    map: spandrelTex,
    color: 16777215,
    roughness: 0.92,
    metalness: 0
  });
  const endBayTex = buffBrickTex.clone();
  endBayTex.repeat.set(2.5, 3);
  endBayTex.needsUpdate = true;
  const endBayMat = new THREE2.MeshStandardMaterial({
    map: endBayTex,
    color: 16777215,
    roughness: 0.92,
    metalness: 0
  });
  const endWallTex = buffBrickTex.clone();
  endWallTex.repeat.set(4, 3);
  endWallTex.needsUpdate = true;
  const endWallMat = new THREE2.MeshStandardMaterial({
    map: endWallTex,
    color: 16777215,
    roughness: 0.92,
    metalness: 0
  });
  for (const sy of [2.95, 5.95, 8.9]) {
    for (const side of [-1, 1]) {
      const band = new THREE2.Mesh(new THREE2.BoxGeometry(0.08, 0.44, totalLen + 0.08), spandrelMat);
      band.position.set(side * 7.33, sy, centerZ);
      group.add(band);
    }
  }
  const southEndBayLen = 9.2;
  const northEndBayLen = 9.2;
  for (const side of [-1, 1]) {
    const northBay = new THREE2.Mesh(new THREE2.BoxGeometry(0.08, 9, northEndBayLen), endBayMat);
    northBay.position.set(side * 7.33, 4.5, zMin + northEndBayLen / 2);
    group.add(northBay);
    const southBay = new THREE2.Mesh(new THREE2.BoxGeometry(0.08, 9, southEndBayLen), endBayMat);
    southBay.position.set(side * 7.33, 4.5, zMax - southEndBayLen / 2);
    group.add(southBay);
  }
  const frameMat = new THREE2.MeshStandardMaterial({ color: 3884109, roughness: 0.5, metalness: 0.45 });
  const glassMat = new THREE2.MeshStandardMaterial({ color: 5006712, roughness: 0.22, metalness: 0.4 });
  for (const [endZ, dir] of [
    [zMin - 0.03, -1],
    [zMax + 0.03, 1]
  ]) {
    const endWall = new THREE2.Mesh(new THREE2.BoxGeometry(14.74, 9, 0.08), endWallMat);
    endWall.position.set(0, 4.5, endZ);
    group.add(endWall);
    const winW = 2.5;
    const winH = 6.6;
    const winY = 5.3;
    const winFrame = new THREE2.Mesh(new THREE2.BoxGeometry(winW + 0.2, winH + 0.2, 0.14), frameMat);
    winFrame.position.set(0, winY, endZ + dir * 0.06);
    group.add(winFrame);
    const winGlass = new THREE2.Mesh(new THREE2.BoxGeometry(winW, winH, 0.06), glassMat);
    winGlass.position.set(0, winY, endZ + dir * 0.12);
    group.add(winGlass);
    const vMullion = new THREE2.Mesh(new THREE2.BoxGeometry(0.08, winH, 0.08), frameMat);
    vMullion.position.set(0, winY, endZ + dir * 0.14);
    group.add(vMullion);
    for (const ty of [3.4, 5, 6.6, 8]) {
      const hTransom = new THREE2.Mesh(new THREE2.BoxGeometry(winW, 0.07, 0.08), frameMat);
      hTransom.position.set(0, ty, endZ + dir * 0.14);
      group.add(hTransom);
    }
  }
  return group;
}
var HIGHDOWN_STOREY_HEIGHT = 3;
function createHighDownL3Group(root) {
  const l3 = new THREE2.Group();
  l3.name = "L3";
  const yCut = 2.85;
  const architecturalPrefixes = [
    "ENV_A_CELLS",
    "ENV_A_ENDWALL_BRICK",
    "ENV_A_LANDING",
    "ENV_A_BALUSTRADE",
    "ENV_A_ROOMS",
    "ENV_A_STRUCTURE"
  ];
  root.traverse((obj) => {
    if (obj.name.startsWith("DOOR_A-2-")) {
      if (obj.parent?.name.startsWith("DOOR_A-2-")) return;
      const clonedDoor = obj.clone(true);
      clonedDoor.name = obj.name.replace("DOOR_A-2-", "DOOR_A-3-");
      clonedDoor.position.y += HIGHDOWN_STOREY_HEIGHT;
      l3.add(clonedDoor);
      return;
    }
    if (!(obj instanceof THREE2.Mesh)) return;
    const isArch = architecturalPrefixes.some(
      (p) => obj.name === p || obj.name.startsWith(p + "_") || obj.parent?.name === p
    );
    if (!isArch) return;
    const srcGeo = obj.geometry;
    const posAttr = srcGeo.getAttribute("position");
    if (!posAttr) return;
    const indexAttr = srcGeo.getIndex();
    const keepIndices = [];
    const arr = indexAttr?.array ?? Array.from({ length: posAttr.count }, (_, index) => index);
    for (let i = 0; i < arr.length; i += 3) {
      const a = arr[i];
      const b = arr[i + 1];
      const c = arr[i + 2];
      const minY = Math.min(posAttr.getY(a), posAttr.getY(b), posAttr.getY(c));
      if (minY >= yCut) {
        keepIndices.push(a, b, c);
      }
    }
    if (keepIndices.length === 0) return;
    const slicedGeo = srcGeo.clone();
    slicedGeo.setIndex(keepIndices);
    if (srcGeo.groups.length > 0) {
      slicedGeo.clearGroups();
      let offset = 0;
      for (const g of srcGeo.groups) {
        let grpCount = 0;
        const end = Math.min(arr.length, g.start + g.count);
        for (let i = g.start; i < end; i += 3) {
          const a = arr[i];
          const b = arr[i + 1];
          const c = arr[i + 2];
          if (Math.min(posAttr.getY(a), posAttr.getY(b), posAttr.getY(c)) >= yCut) {
            grpCount += 3;
          }
        }
        if (grpCount > 0) {
          slicedGeo.addGroup(offset, grpCount, g.materialIndex);
          offset += grpCount;
        }
      }
    }
    const mesh = new THREE2.Mesh(slicedGeo, obj.material);
    mesh.name = `L3_${obj.name}`;
    mesh.position.copy(obj.position);
    mesh.quaternion.copy(obj.quaternion);
    mesh.scale.copy(obj.scale);
    mesh.position.y += HIGHDOWN_STOREY_HEIGHT;
    l3.add(mesh);
  });
  return l3;
}
function createHighDownPitchedRoof(buffBrickTex, roofZMin = -39.3, roofZMax = 13.8, eaveY = 9) {
  const group = new THREE2.Group();
  group.name = "PROCEDURAL_HIGHDOWN_PITCHED_ROOF";
  const halfWidth = 7.3;
  const eaveOverhang = 0.18;
  const halfSpan = halfWidth + eaveOverhang;
  const pitchRad = 25 * Math.PI / 180;
  const ridgeRise = halfWidth * Math.tan(pitchRad);
  const slopeLen = halfSpan / Math.cos(pitchRad);
  const roofLen = roofZMax - roofZMin;
  const vergeOverhang = 0.18;
  const totalLen = roofLen + vergeOverhang * 2;
  const centerZ = (roofZMin + roofZMax) / 2;
  const roofMat = new THREE2.MeshStandardMaterial({ color: 9215144, roughness: 0.44, metalness: 0.46 });
  const seamMat = new THREE2.MeshStandardMaterial({ color: 10662590, roughness: 0.36, metalness: 0.56 });
  const ridgeMat = new THREE2.MeshStandardMaterial({ color: 10201782, roughness: 0.38, metalness: 0.52 });
  const fasciaMat = new THREE2.MeshStandardMaterial({ color: 10135216, roughness: 0.48, metalness: 0.35 });
  const ventFrameMat = new THREE2.MeshStandardMaterial({ color: 5398378, roughness: 0.55, metalness: 0.38 });
  const ventGlassMat = new THREE2.MeshStandardMaterial({
    color: 9549775,
    roughness: 0.23,
    metalness: 0.18,
    emissive: 12904447,
    emissiveIntensity: 0.85
  });
  const gableTex = buffBrickTex.clone();
  gableTex.repeat.set(0.32, 0.32);
  gableTex.needsUpdate = true;
  const gableMat = new THREE2.MeshStandardMaterial({
    map: gableTex,
    color: 16777215,
    roughness: 0.92,
    metalness: 0
  });
  const slopeThickness = 0.14;
  const liningMat = new THREE2.MeshStandardMaterial({
    color: 16052447,
    roughness: 0.92,
    emissive: 11977418,
    emissiveIntensity: 0.35
  });
  const slopeMaterials = [fasciaMat, fasciaMat, roofMat, liningMat, fasciaMat, fasciaMat];
  const holeWidth = 1.32;
  const holeLength = 2.1;
  const openingU = 2.15 / Math.cos(pitchRad);
  const lightStarts = Array.from({ length: 6 }, (_, i) => roofZMin + 5.3 + i * 8.5);
  const outerNormal = new THREE2.Vector2(Math.sin(pitchRad), Math.cos(pitchRad));
  for (const side of [-1, 1]) {
    const makePanel = (u0, u1, z0, z1, thickness, material, lift = 0) => {
      const u = (u0 + u1) / 2;
      const panel = new THREE2.Mesh(new THREE2.BoxGeometry(u1 - u0, thickness, z1 - z0), material);
      panel.position.set(
        side * (u * Math.cos(pitchRad) + lift * outerNormal.x),
        eaveY + ridgeRise - u * Math.sin(pitchRad) + lift * outerNormal.y,
        (z0 + z1) / 2
      );
      panel.rotation.z = -side * pitchRad;
      group.add(panel);
    };
    let segmentStart = roofZMin - vergeOverhang;
    for (const z of lightStarts) {
      const start = z - holeLength / 2;
      const end = z + holeLength / 2;
      const left = openingU - holeWidth / 2;
      const right = openingU + holeWidth / 2;
      makePanel(0, slopeLen, segmentStart, start, slopeThickness, slopeMaterials);
      makePanel(0, left, start, end, slopeThickness, slopeMaterials);
      makePanel(right, slopeLen, start, end, slopeThickness, slopeMaterials);
      makePanel(left, right, start, end, 0.035, ventGlassMat);
      const frame = 0.07;
      makePanel(left - frame, left + frame, start - frame, end + frame, 0.19, ventFrameMat);
      makePanel(right - frame, right + frame, start - frame, end + frame, 0.19, ventFrameMat);
      makePanel(left + frame, right - frame, start - frame, start + frame, 0.19, ventFrameMat);
      makePanel(left + frame, right - frame, end - frame, end + frame, 0.19, ventFrameMat);
      segmentStart = end;
    }
    makePanel(0, slopeLen, segmentStart, roofZMax + vergeOverhang, slopeThickness, slopeMaterials);
    for (let z = roofZMin + 0.35; z <= roofZMax - 0.35; z += 1.15) {
      if (lightStarts.some((center) => Math.abs(center - z) <= holeLength / 2 + 0.1)) continue;
      makePanel(0, slopeLen, z - 0.022, z + 0.022, 0.055, seamMat, slopeThickness / 2 + 0.022);
    }
  }
  const ridgeCap = new THREE2.Mesh(new THREE2.BoxGeometry(0.42, 0.14, totalLen + 0.04), ridgeMat);
  ridgeCap.position.set(0, eaveY + ridgeRise + 0.05, centerZ);
  group.add(ridgeCap);
  const eaveDropY = eaveY - eaveOverhang * Math.tan(pitchRad) - 0.03;
  for (const side of [-1, 1]) {
    const fascia = new THREE2.Mesh(new THREE2.BoxGeometry(0.12, 0.22, totalLen), fasciaMat);
    fascia.position.set(side * halfSpan, eaveDropY, centerZ);
    group.add(fascia);
  }
  const gableShape = new THREE2.Shape();
  gableShape.moveTo(-halfWidth, 0);
  gableShape.lineTo(halfWidth, 0);
  gableShape.lineTo(0, ridgeRise);
  gableShape.closePath();
  const gableGeo = new THREE2.ExtrudeGeometry(gableShape, { depth: 0.32, bevelEnabled: false });
  const northGable = new THREE2.Mesh(gableGeo, gableMat);
  northGable.position.set(0, eaveY, roofZMin);
  group.add(northGable);
  const southGable = new THREE2.Mesh(gableGeo, gableMat);
  southGable.position.set(0, eaveY, roofZMax - 0.32);
  group.add(southGable);
  return group;
}

// apps/paeio/src/ui/gis-map.ts
import * as maplibregl2 from "maplibre-gl";
import * as THREE5 from "three";
import { GLTFLoader as GLTFLoader2 } from "three/addons/loaders/GLTFLoader.js";

// apps/paeio/src/ui/georef.ts
import * as maplibregl from "maplibre-gl";
import * as THREE3 from "three";
function createGeoOrigin(longitude, latitude, altitudeM = 0) {
  const mercator = maplibregl.MercatorCoordinate.fromLngLat([longitude, latitude], altitudeM);
  const meterScale = mercator.meterInMercatorCoordinateUnits();
  return { longitude, latitude, altitudeM, mercator, meterScale };
}
function wgs84ToLocalMeters(origin, longitude, latitude, altitudeM = 0) {
  const mc = maplibregl.MercatorCoordinate.fromLngLat([longitude, latitude], altitudeM);
  return {
    xEastM: (mc.x - origin.mercator.x) / origin.meterScale,
    yUpM: ((mc.z ?? 0) - (origin.mercator.z ?? 0)) / origin.meterScale,
    zSouthM: (mc.y - origin.mercator.y) / origin.meterScale
  };
}
function localMetersToWgs84(origin, xEastM, zSouthM, yUpM = 0) {
  const mc = new maplibregl.MercatorCoordinate(
    origin.mercator.x + xEastM * origin.meterScale,
    origin.mercator.y + zSouthM * origin.meterScale,
    (origin.mercator.z ?? 0) + yUpM * origin.meterScale
  );
  const ll = mc.toLngLat();
  return [ll.lng, ll.lat];
}
function buildCustomLayerModelMatrix(origin) {
  const rotX = new THREE3.Matrix4().makeRotationAxis(new THREE3.Vector3(1, 0, 0), Math.PI / 2);
  return new THREE3.Matrix4().makeTranslation(origin.mercator.x, origin.mercator.y, origin.mercator.z ?? 0).scale(new THREE3.Vector3(origin.meterScale, -origin.meterScale, origin.meterScale)).multiply(rotX);
}
function analyzeWgs84Footprint(ringWgs84, origin) {
  if (ringWgs84.length < 4) return null;
  const localRingXZ = ringWgs84.map(([lon, lat]) => {
    const p = wgs84ToLocalMeters(origin, lon, lat, 0);
    return [p.xEastM, p.zSouthM];
  });
  let area2 = 0;
  let cx = 0;
  let cz = 0;
  const n = localRingXZ.length - 1;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = localRingXZ[i];
    const [x1, z1] = localRingXZ[i + 1];
    const cross = x0 * z1 - x1 * z0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cz += (z0 + z1) * cross;
  }
  const areaSqm = Math.abs(area2) * 0.5;
  if (areaSqm <= 0) return null;
  const centerX = cx / (3 * area2);
  const centerZ = cz / (3 * area2);
  const centroidWgs84 = localMetersToWgs84(origin, centerX, centerZ, 0);
  let bestArea = Infinity;
  let bestAngle = 0;
  let bestSpanU = 1;
  let bestSpanV = 1;
  let bestMidU = 0;
  let bestMidV = 0;
  for (let i = 0; i < n; i++) {
    const dx = localRingXZ[i + 1][0] - localRingXZ[i][0];
    const dy = -(localRingXZ[i + 1][1] - localRingXZ[i][1]);
    if (dx * dx + dy * dy < 1e-4) continue;
    const ang = Math.atan2(dy, dx);
    const c = Math.cos(-ang);
    const s = Math.sin(-ang);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (let j = 0; j < n; j++) {
      const px = localRingXZ[j][0];
      const py = -localRingXZ[j][1];
      const u = px * c - py * s;
      const v = px * s + py * c;
      if (u < minU) minU = u;
      if (u > maxU) maxU = u;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const spanU = maxU - minU;
    const spanV = maxV - minV;
    const obbArea = spanU * spanV;
    if (obbArea < bestArea) {
      bestArea = obbArea;
      bestAngle = ang;
      bestSpanU = spanU;
      bestSpanV = spanV;
      bestMidU = (minU + maxU) / 2;
      bestMidV = (minV + maxV) / 2;
    }
  }
  let longAxisAngleRad = bestAngle;
  let lengthM = bestSpanU;
  let widthM = bestSpanV;
  if (bestSpanV > bestSpanU) {
    longAxisAngleRad = bestAngle + Math.PI / 2;
    lengthM = bestSpanV;
    widthM = bestSpanU;
  }
  while (longAxisAngleRad >= Math.PI / 2) longAxisAngleRad -= Math.PI;
  while (longAxisAngleRad < -Math.PI / 2) longAxisAngleRad += Math.PI;
  const cInv = Math.cos(bestAngle);
  const sInv = Math.sin(bestAngle);
  const obbEast = bestMidU * cInv - bestMidV * sInv;
  const obbNorth = bestMidU * sInv + bestMidV * cInv;
  const obbCenterXZ = [obbEast, -obbNorth];
  const bearingDeg = ((90 - longAxisAngleRad * 180 / Math.PI) % 180 + 180) % 180;
  const rotYRad = -(bearingDeg * Math.PI) / 180;
  const fillRatio = bestArea > 0 ? areaSqm / bestArea : 0;
  return {
    polygonWgs84: ringWgs84,
    centroidWgs84,
    localRingXZ,
    obbCenterXZ,
    bearingDeg,
    rotYRad,
    lengthM,
    widthM,
    areaSqm,
    fillRatio
  };
}
function mapCameraToThreePose(params) {
  const pitchRad = params.pitchDeg * Math.PI / 180;
  const bearingRad = params.bearingDeg * Math.PI / 180;
  const fovRad = params.fovDeg * Math.PI / 180;
  const metersPerPixel = 1 / (params.meterScale * 512 * Math.pow(2, params.zoom));
  const dist2 = Math.max(
    24,
    Math.min(50, metersPerPixel * params.viewportHeightPx / (2 * Math.tan(fovRad / 2)))
  );
  const relYaw = bearingRad + params.wingRotYRad;
  const horiz = dist2 * Math.sin(Math.max(0.25, pitchRad));
  const camY = Math.max(8, dist2 * Math.cos(Math.max(0.25, pitchRad)));
  const targetZ = params.wingCenterZ ?? -12.75;
  const targetY = params.wingTargetY ?? 5;
  return {
    camPos: [-Math.sin(relYaw) * horiz, camY, targetZ + Math.cos(relYaw) * horiz],
    camTarget: [0, targetY, targetZ],
    fovDeg: params.fovDeg
  };
}

// apps/paeio/src/ui/geo-frame.mjs
var GEO_FRAME_VERSION = "paeio.geo-frame/1";
var PLACEMENT_SCHEMA = "paeio.geo-placement/1";
var MAPLIBRE_EARTH_RADIUS_M = 63710088e-1;
var MAPLIBRE_TILE_SIZE = 512;
var EARTH_CIRCUMFERENCE_M = 2 * Math.PI * MAPLIBRE_EARTH_RADIUS_M;
var SITE_FRAME_ID = "paeio-site-enu-v1";
var WING_FRAME_ID = "paeio-wing-local-v1";
var ARCH02_FROM_WING_LOCAL = Object.freeze([0, 0, -12.5]);
var PLACEMENT_CLASSES = Object.freeze(["ILLUSTRATIVE_ANCHOR", "ILLUSTRATIVE_FOOTPRINT"]);
var D2R = Math.PI / 180;
var R2D = 180 / Math.PI;
var finite = (...v) => v.every(Number.isFinite);
function requireFinite(name, ...values) {
  if (!finite(...values)) throw new TypeError(`${name} must be finite numbers`);
}
function circumferenceAtLatitude(latDeg) {
  return EARTH_CIRCUMFERENCE_M * Math.cos(latDeg * D2R);
}
function mercatorFromLngLat(lngDeg, latDeg, altitudeM = 0) {
  requireFinite("mercatorFromLngLat", lngDeg, latDeg, altitudeM);
  if (Math.abs(latDeg) >= 85.051129) throw new RangeError("latitude outside Web Mercator");
  return {
    x: (180 + lngDeg) / 360,
    y: (180 - R2D * Math.log(Math.tan(Math.PI / 4 + latDeg * Math.PI / 360))) / 360,
    z: altitudeM / circumferenceAtLatitude(latDeg)
  };
}
function lngLatFromMercator(x, y) {
  requireFinite("lngLatFromMercator", x, y);
  return [x * 360 - 180, 360 / Math.PI * Math.atan(Math.exp((180 - y * 360) * D2R)) - 90];
}
function meterInMercatorUnits(latDeg) {
  return 1 / circumferenceAtLatitude(latDeg);
}
function createSiteFrame(lngDeg, latDeg, altitudeM = 0) {
  const mercator = mercatorFromLngLat(lngDeg, latDeg, altitudeM);
  return Object.freeze({
    frameId: SITE_FRAME_ID,
    originLngLat: Object.freeze([lngDeg, latDeg]),
    originAltitudeM: altitudeM,
    mercator: Object.freeze(mercator),
    meterScale: meterInMercatorUnits(latDeg)
  });
}
function siteFromMercator(site, m) {
  const s = site.meterScale;
  return [(m.x - site.mercator.x) / s, (m.z - site.mercator.z) / s, (m.y - site.mercator.y) / s];
}
function mercatorFromSite(site, [x, y, z]) {
  requireFinite("mercatorFromSite", x, y, z);
  const s = site.meterScale;
  return { x: site.mercator.x + x * s, y: site.mercator.y + z * s, z: site.mercator.z + y * s };
}
function siteFromLngLat(site, lngDeg, latDeg, altitudeM = 0) {
  const m = mercatorFromLngLat(lngDeg, latDeg, 0);
  return [(m.x - site.mercator.x) / site.meterScale, altitudeM - site.originAltitudeM, (m.y - site.mercator.y) / site.meterScale];
}
function lngLatFromSite(site, p) {
  const m = mercatorFromSite(site, p);
  const [lng, lat] = lngLatFromMercator(m.x, m.y);
  return [lng, lat, site.originAltitudeM + p[1]];
}
function rotY(theta, [x, y, z]) {
  const c = Math.cos(theta), s = Math.sin(theta);
  return [x * c + z * s, y, -x * s + z * c];
}
function createPlacement({ site, anchorLngLat, rotYRad = 0, scale = [1, 1, 1], placementClass, basis, limitations = [] }) {
  if (!site?.mercator) throw new TypeError("placement needs a site frame");
  if (!PLACEMENT_CLASSES.includes(placementClass)) throw new RangeError(`placement class must be one of ${PLACEMENT_CLASSES.join(", ")}`);
  requireFinite("placement", anchorLngLat?.[0], anchorLngLat?.[1], rotYRad, ...scale);
  if (scale.some((v) => v <= 0)) throw new RangeError("placement scale must be positive");
  const anchorSite = siteFromLngLat(site, anchorLngLat[0], anchorLngLat[1], 0);
  const rigid = scale.every((v) => Math.abs(v - 1) < 1e-9);
  return Object.freeze({
    schema: PLACEMENT_SCHEMA,
    site,
    fromFrame: WING_FRAME_ID,
    toFrame: SITE_FRAME_ID,
    placementClass,
    registration: "NOT_REGISTERED",
    interior: "SYNTHETIC",
    anchorLngLat: Object.freeze([...anchorLngLat]),
    anchorSite: Object.freeze(anchorSite),
    rotYRad,
    scale: Object.freeze([...scale]),
    poseContinuity: rigid ? "EXACT" : "APPROXIMATE_NON_RIGID",
    basis: basis ?? null,
    limitations: Object.freeze([...limitations, ...rigid ? [] : ["Map draws the synthetic wing scaled to the footprint; the living wing is unscaled, so camera handoff is approximate."]])
  });
}
function placementFromEntryTarget(site, target, basis) {
  return createPlacement({
    site,
    anchorLngLat: target.lngLat,
    rotYRad: target.rotYRad ?? 0,
    scale: [1, 1, target.scaleZ ?? 1],
    placementClass: target.labelled ? "ILLUSTRATIVE_FOOTPRINT" : "ILLUSTRATIVE_ANCHOR",
    basis: basis ?? null
  });
}
function wingToSite(placement, p) {
  const [sx, sy, sz] = placement.scale;
  const r = rotY(placement.rotYRad, [p[0] * sx, p[1] * sy, p[2] * sz]);
  const a = placement.anchorSite;
  return [r[0] + a[0], r[1] + a[1], r[2] + a[2]];
}
function siteToWing(placement, p) {
  const a = placement.anchorSite;
  const r = rotY(-placement.rotYRad, [p[0] - a[0], p[1] - a[1], p[2] - a[2]]);
  const [sx, sy, sz] = placement.scale;
  return [r[0] / sx, r[1] / sy, r[2] / sz];
}
function cameraFromMapView(view) {
  const { centerLngLat, zoom, pitchDeg, bearingDeg, fovDeg, heightPx, centerAltitudeM = 0 } = view;
  requireFinite("map view", centerLngLat?.[0], centerLngLat?.[1], zoom, pitchDeg, bearingDeg, fovDeg, heightPx, centerAltitudeM);
  if (!(fovDeg > 0 && fovDeg < 180) || !(heightPx > 0)) throw new RangeError("fov and viewport height must be positive");
  const worldSize = MAPLIBRE_TILE_SIZE * 2 ** zoom;
  const cameraToCenterDistancePx = 0.5 / Math.tan(fovDeg * D2R / 2) * heightPx;
  const mercUnitsPerMeter = meterInMercatorUnits(centerLngLat[1]);
  const pixelsPerMeter = mercUnitsPerMeter * worldSize;
  const distanceM = cameraToCenterDistancePx / pixelsPerMeter;
  const center = mercatorFromLngLat(centerLngLat[0], centerLngLat[1], centerAltitudeM);
  const p = pitchDeg * D2R, b = bearingDeg * D2R, d = distanceM * mercUnitsPerMeter;
  const h = Math.sin(p);
  const position = { x: center.x - d * h * Math.sin(b), y: center.y + d * h * Math.cos(b), z: center.z + d * Math.cos(-p) };
  return { center, position, distanceM, cameraToCenterDistancePx, pixelsPerMeter, worldSize, fovDeg };
}
function poseFromMapView(view, placement) {
  const cam = cameraFromMapView(view);
  const site = placement.site;
  return {
    frameId: WING_FRAME_ID,
    camPos: siteToWing(placement, siteFromMercator(site, cam.position)),
    camTarget: siteToWing(placement, siteFromMercator(site, cam.center)),
    fovDeg: view.fovDeg,
    distanceM: cam.distanceM,
    poseContinuity: placement.poseContinuity
  };
}
function toArch02Handoff(pose) {
  const o = ARCH02_FROM_WING_LOCAL;
  const add = (v) => [v[0] + o[0], v[1] + o[1], v[2] + o[2]];
  return { camPos: add(pose.camPos), camTarget: add(pose.camTarget), fovDeg: pose.fovDeg };
}
function mapViewFromPose(pose, placement, { heightPx, fovDeg = pose.fovDeg } = {}) {
  const site = placement.site;
  const camSite = wingToSite(placement, pose.camPos);
  const tgtSite = wingToSite(placement, pose.camTarget);
  const dx = tgtSite[0] - camSite[0], dy = tgtSite[1] - camSite[1], dz = tgtSite[2] - camSite[2];
  const horiz = Math.hypot(dx, dz);
  const dist2 = Math.hypot(horiz, dy);
  if (!(dist2 > 0)) throw new RangeError("pose camera and target coincide");
  const pitchDeg = Math.atan2(horiz, -dy) * R2D;
  const bearingDeg = horiz > 1e-12 ? Math.atan2(dx, -dz) * R2D : 0;
  const [camLng, camLat, camAlt] = lngLatFromSite(site, camSite);
  const out = { cameraLngLat: [camLng, camLat], cameraAltitudeM: camAlt, bearingDeg, pitchDeg, fovDeg };
  if (Number.isFinite(heightPx) && heightPx > 0) {
    const [cLng, cLat, cAlt] = lngLatFromSite(site, tgtSite);
    const cameraToCenterDistancePx = 0.5 / Math.tan(fovDeg * D2R / 2) * heightPx;
    const camM = mercatorFromSite(site, camSite), tgtM = mercatorFromSite(site, tgtSite);
    const dMerc = Math.hypot(camM.x - tgtM.x, camM.y - tgtM.y, camM.z - tgtM.z);
    const distanceM = dMerc / meterInMercatorUnits(cLat);
    out.centerLngLat = [cLng, cLat];
    out.centerAltitudeM = cAlt;
    out.zoom = Math.log2(cameraToCenterDistancePx / (distanceM * meterInMercatorUnits(cLat) * MAPLIBRE_TILE_SIZE));
  }
  return out;
}
var GeoRef = class {
  constructor(anchor) {
    if (!anchor || !finite(anchor.latitude, anchor.longitude)) throw new TypeError("GeoRef needs a WGS84 anchor");
    this.site = createSiteFrame(anchor.longitude, anchor.latitude, 0);
    this.lat0 = anchor.latitude;
    this.lon0 = anchor.longitude;
  }
  getAnchor() {
    return { latitude: this.lat0, longitude: this.lon0 };
  }
  /** Local metres (x east, y north) -> [longitude, latitude]. Linear in Mercator x; pure east keeps latitude exactly. */
  localToWgs84(x, y) {
    requireFinite("GeoRef.localToWgs84", x, y);
    const lng = this.lon0 + x * this.site.meterScale * 360;
    const lat = y === 0 ? this.lat0 : lngLatFromMercator(0, this.site.mercator.y - y * this.site.meterScale)[1];
    return [lng, lat];
  }
  /** [longitude, latitude] -> local metres (x east, y north). */
  wgs84ToLocal(lon, lat) {
    const [x, , z] = siteFromLngLat(this.site, lon, lat, 0);
    return { x, y: -z };
  }
  metresToDegreesLon(m) {
    return m * this.site.meterScale * 360;
  }
  metresToDegreesLat(m) {
    return this.localToWgs84(0, m)[1] - this.lat0;
  }
  roundTripError(x, y) {
    const [lon, lat] = this.localToWgs84(x, y);
    const back = this.wgs84ToLocal(lon, lat);
    return Math.max(Math.abs(back.x - x), Math.abs(back.y - y));
  }
  /** The canonical site frame behind this GeoRef (paeio-site-enu-v1). */
  siteFrame() {
    return this.site;
  }
};
function toWorldContractSpatialReference(placement) {
  const [lng, lat] = placement.site.originLngLat;
  return {
    geographic: "WGS84",
    localFrame: {
      name: SITE_FRAME_ID,
      origin: `WGS84 ${lat.toFixed(7)}, ${lng.toFixed(7)}, ${placement.site.originAltitudeM} m; linearised spherical Web Mercator (R 6371008.8 m); rendering frame, not a survey datum`,
      axes: { x: "East", y: "Up", z: "South" },
      units: "metres",
      handedness: "right"
    }
  };
}
function toWorldContractWgs84Anchor(placement) {
  if (placement.poseContinuity !== "EXACT") throw new RangeError("a scaled placement has no rigid world-contract anchor");
  const [longitude, latitude] = placement.anchorLngLat;
  return { latitude, longitude, altitude: placement.site.originAltitudeM + placement.anchorSite[1], headingDegrees: placement.rotYRad * R2D };
}
function describePlacement(placement) {
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  return {
    schema: PLACEMENT_SCHEMA,
    geoFrame: GEO_FRAME_VERSION,
    fromFrame: placement.fromFrame,
    toFrame: placement.toFrame,
    spatialReference: toWorldContractSpatialReference(placement),
    wingWgs84Anchor: placement.poseContinuity === "EXACT" ? toWorldContractWgs84Anchor(placement) : null,
    placementClass: placement.placementClass,
    registration: placement.registration,
    interior: placement.interior,
    anchorLngLat: placement.anchorLngLat.map((v) => Math.round(v * 1e8) / 1e8),
    anchorSiteM: placement.anchorSite.map(r6),
    rotYRad: r6(placement.rotYRad),
    bearingOfWingZDeg: r6(((180 - placement.rotYRad * R2D) % 360 + 360) % 360),
    scale: placement.scale.map(r6),
    poseContinuity: placement.poseContinuity,
    basis: placement.basis,
    limitations: [
      "Public geographic context and synthetic interior are separate: the wing is drawn here for navigation continuity only.",
      "No survey, as-built or operational correspondence is asserted for the synthetic wing.",
      ...placement.limitations
    ]
  };
}

// apps/paeio/src/ui/arch-palette.ts
var ARCH_COLORS = {
  // ---- Massing (building volumes) ----
  massingBase: 725274,
  // near-black slate (app --bg-canvas)
  massingEdge: 3359061,
  // slate edge line
  massingRoof: 1976635,
  // roof plane
  massingWall: 4674921,
  // wall face
  // Hero / synthetic wing (preserves existing E8AD50 amber intent)
  heroMassing: 15248720,
  // ---- Roads ----
  roadPrimary: 6583435,
  // arterial (A-road)
  roadSecondary: 4674921,
  // local corridor
  // ---- Vegetation ----
  vegetation: 1467700,
  // tree canopy
  vegetationLight: 2278750,
  // ground cover / grass
  // ---- Water ----
  water: 959977,
  // surface (river/canal)
  waterDeep: 223649,
  // deep water
  // ---- Terrain / ground ----
  terrain: 725274,
  // ground plane
  terrainLight: 3359061,
  // raised terrain / berm
  // ---- Epistemic / provenance (mirrors app design tokens) ----
  epistemicObserved: 3462041,
  // --status-ok
  epistemicInferred: 15248720,
  // --status-warn
  epistemicSynthetic: 8754597,
  // --text-secondary
  epistemicRestricted: 14965856
  // --status-crit
};
function cssHex(n) {
  return "#" + n.toString(16).padStart(6, "0");
}
function epistemicHex(origin) {
  switch (origin) {
    case "OBSERVED":
    case "RECORDED":
    case "REPORTED":
      return ARCH_COLORS.epistemicObserved;
    case "INFERRED":
      return ARCH_COLORS.epistemicInferred;
    case "SYNTHETIC":
    case "SIMULATED":
      return ARCH_COLORS.epistemicSynthetic;
    case "RESTRICTED":
      return ARCH_COLORS.epistemicRestricted;
    case "PUBLIC":
    default:
      return ARCH_COLORS.epistemicObserved;
  }
}
function epistemicCss(origin) {
  return cssHex(epistemicHex(origin));
}

// apps/paeio/src/ui/arch-massing.ts
function blockId(ns, key) {
  return `${ns}-${key}`;
}
function rectPolyM(x, y, w, h, rotationDeg = 0) {
  const rad = rotationDeg * Math.PI / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const corners = [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
    [-w / 2, -h / 2]
  ];
  return corners.map(([dx, dy]) => [x + dx * c - dy * s, y + dx * s + dy * c]);
}
function blockCountByKind(pack) {
  const out = {};
  for (const b of pack.blocks) {
    out[b.kind] = (out[b.kind] ?? 0) + 1;
  }
  return out;
}
function closedRing(ring) {
  if (ring.length === 0) return ring;
  const [fx, fy] = ring[0];
  const [lx, ly] = ring[ring.length - 1];
  return fx === lx && fy === ly ? ring : [...ring, [fx, fy]];
}
function orientedBounds(ring) {
  const n = ring.length - 1;
  let best = { area: Infinity, angle: 0, w: 0, h: 0, cx: 0, cy: 0 };
  for (let i = 0; i < n; i++) {
    const dx = ring[i + 1][0] - ring[i][0];
    const dy = ring[i + 1][1] - ring[i][1];
    if (dx * dx + dy * dy < 1e-8) continue;
    const a = Math.atan2(dy, dx);
    const c = Math.cos(a), s = Math.sin(a);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (let j = 0; j < n; j++) {
      const u = ring[j][0] * c + ring[j][1] * s;
      const v = -ring[j][0] * s + ring[j][1] * c;
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < best.area) {
      const mu = (minU + maxU) / 2, mv = (minV + maxV) / 2;
      best = { area, angle: a, w: maxU - minU, h: maxV - minV, cx: mu * c - mv * s, cy: mu * s + mv * c };
    }
  }
  let { angle, w, h } = best;
  if (h > w) {
    [w, h] = [h, w];
    angle += Math.PI / 2;
  }
  let deg = angle * 180 / Math.PI;
  deg = ((deg + 90) % 180 + 180) % 180 - 90;
  return { x: best.cx, y: best.cy, w, h, rotationDeg: deg };
}
function buildPublicSiteMassing(anchor, site, options = {}) {
  const geo = new GeoRef(anchor);
  const heightM = options.heightM ?? 9;
  const withhold = options.withhold ?? {};
  const blocks = [];
  const withheld = [];
  const toLocal = (ring) => closedRing(ring.map(([lon, lat]) => {
    const p = geo.wgs84ToLocal(lon, lat);
    return [p.x, p.y];
  }));
  for (const f of site.features) {
    const kind = f.properties.kind;
    if (kind !== "site-building" && kind !== "site-boundary") continue;
    const sourceId = f.properties.osmId ?? `${kind}-${blocks.length}`;
    if (withhold[sourceId]) {
      withheld.push({ sourceId, reason: withhold[sourceId] });
      continue;
    }
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    polys.forEach((rings, k) => {
      const ring = toLocal(rings[0]);
      const holes = rings.slice(1).map(toLocal);
      const box = orientedBounds(ring);
      const isBoundary = kind === "site-boundary";
      blocks.push({
        id: blockId("public", polys.length > 1 ? `${sourceId}-${k}` : sourceId),
        label: isBoundary ? `${f.properties.name ?? "Site"} public boundary (no wall height asserted)` : `Public footprint ${sourceId}`,
        kind: isBoundary ? "wall" : "building",
        origin: "PUBLIC_WGS84",
        dataOrigin: "PUBLIC",
        provenanceChain: [sourceId, f.properties.attribution ?? site.metadata?.attribution ?? "public source"],
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
        rotationDeg: box.rotationDeg,
        height: isBoundary ? 0 : heightM,
        base: 0,
        css: epistemicCss("PUBLIC"),
        hex: epistemicHex("PUBLIC"),
        ring,
        holes: holes.length ? holes : void 0,
        heightBasis: isBoundary ? void 0 : "ILLUSTRATIVE",
        sourceId
      });
    });
  }
  const meta = site.metadata ?? {};
  return {
    level: "site",
    anchor,
    blocks,
    withheld,
    sources: [{ name: meta.site ?? "public site", attribution: meta.attribution ?? "unknown", retrievedAt: meta.retrievedAt, licence: /OpenStreetMap/.test(meta.attribution ?? "") ? "ODbL-1.0" : void 0 }]
  };
}
var LOD_BANDS = Object.freeze({
  geographic: { enterBelowM: Infinity, exitAboveM: Infinity },
  site: { enterBelowM: 1500, exitAboveM: 1800 },
  interior: { enterBelowM: 60, exitAboveM: 80 }
});
function lodForDistance(distanceM, previous) {
  if (!Number.isFinite(distanceM) || distanceM < 0) throw new RangeError("distance must be a non-negative number");
  const exitInterior = previous === "interior" ? LOD_BANDS.interior.exitAboveM : LOD_BANDS.interior.enterBelowM;
  if (distanceM < exitInterior) return "interior";
  const exitSite = previous === "site" || previous === "interior" ? LOD_BANDS.site.exitAboveM : LOD_BANDS.site.enterBelowM;
  return distanceM < exitSite ? "site" : "geographic";
}
function pointInRing([px, py], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length - 1; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > py !== yj > py && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}
function ringsIntersect(a, b) {
  for (let i = 0; i < a.length - 1; i++) for (let j = 0; j < b.length - 1; j++) if (segmentsCross(a[i], a[i + 1], b[j], b[j + 1])) return true;
  return pointInRing(a[0], b) || pointInRing(b[0], a);
}
function footprintsOverlapping(anchor, site, ring, reason) {
  const out = {};
  for (const b of buildPublicSiteMassing(anchor, site).blocks) {
    if (b.kind !== "building" || !b.ring || !b.sourceId) continue;
    if (ringsIntersect(b.ring, closedRing(ring))) out[b.sourceId] = reason;
  }
  return out;
}

// apps/paeio/src/ui/massing-mesh.ts
import * as THREE4 from "three";
function createPublicMassingMaterials() {
  return {
    wall: new THREE4.MeshLambertMaterial({ color: 0x44403c }),
    cap: new THREE4.MeshLambertMaterial({ color: 0x57534e }),
    roof: new THREE4.MeshLambertMaterial({ color: 0x78716c, side: THREE4.DoubleSide }),
    outline: new THREE4.LineBasicMaterial({ color: 0xa8a29e })
  };
}
function ringOf(block) {
  if (block.ring) return block.ring;
  return rectPolyM(block.x, block.y, block.w, block.h, block.rotationDeg);
}
function ringArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return Math.abs(a) / 2;
}
function createIllustrativeRoofXZ(ringXZ, widthM, fillRatio, wallHeight) {
  if (fillRatio < 0.92) return null;
  const ring = ringXZ.slice(0, -1).map(([x, z]) => new THREE4.Vector2(x, z));
  const corners = ring.filter((point, i) => {
    const before = ring[(i + ring.length - 1) % ring.length];
    const after = ring[(i + 1) % ring.length];
    const incoming = point.clone().sub(before).normalize();
    const outgoing = after.clone().sub(point).normalize();
    return incoming.dot(outgoing) < 0.995;
  });
  if (corners.length !== 4) return null;
  if (corners[0].distanceTo(corners[1]) + corners[2].distanceTo(corners[3]) > corners[1].distanceTo(corners[2]) + corners[3].distanceTo(corners[0])) {
    corners.push(corners.shift());
  }
  const [a, b, c, d] = corners.map(({ x, y }) => new THREE4.Vector3(x, wallHeight, y));
  const ridgeHeight = Math.min(3.4, widthM * 0.5 * Math.tan(22 * Math.PI / 180));
  const ridgeNear = a.clone().lerp(b, 0.5);
  const ridgeFar = c.clone().lerp(d, 0.5);
  ridgeNear.y += ridgeHeight;
  ridgeFar.y += ridgeHeight;
  const geometry = new THREE4.BufferGeometry().setFromPoints([
    a,
    b,
    ridgeNear,
    c,
    d,
    ridgeFar,
    a,
    ridgeNear,
    ridgeFar,
    a,
    ridgeFar,
    d,
    b,
    c,
    ridgeFar,
    b,
    ridgeFar,
    ridgeNear
  ]);
  geometry.computeVertexNormals();
  return geometry;
}
function clipConvex(poly, inside) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = inside(a), db = inside(b);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}
function subtractPrism(geometry, prism) {
  const src = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = src.getAttribute("position");
  const c = Math.cos(prism.rotYRad), s = Math.sin(prism.rotYRad);
  const u = (p) => (p[0] - prism.centerXZ[0]) * c - (p[2] - prism.centerXZ[1]) * s;
  const v = (p) => (p[0] - prism.centerXZ[0]) * s + (p[2] - prism.centerXZ[1]) * c;
  const bounds = [
    (p) => u(p) + prism.halfX,
    // inside if u >= -halfX
    (p) => prism.halfX - u(p),
    (p) => v(p) + prism.halfZ,
    (p) => prism.halfZ - v(p)
  ];
  const groups = src.groups.length ? src.groups : [{ start: 0, count: pos.count, materialIndex: 0 }];
  const outPos = [];
  const outGroups = [];
  let removed = false;
  for (const g of groups) {
    const start = outPos.length / 3;
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const tri = [0, 1, 2].map((k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k)]);
      if (tri.some((p) => bounds.some((f) => f(p) < 0)) === false) {
        removed = true;
        continue;
      }
      let rest = tri;
      const pieces = [];
      let touched = false;
      for (const f of bounds) {
        const outside = clipConvex(rest, (p) => -f(p));
        if (outside.length >= 3) pieces.push(outside);
        rest = clipConvex(rest, f);
        if (rest.length < 3) break;
      }
      if (rest.length >= 3) touched = true;
      if (!touched) {
        outPos.push(...tri.flat());
        continue;
      }
      removed = true;
      for (const piece of pieces) for (let k = 1; k + 1 < piece.length; k++) outPos.push(...piece[0], ...piece[k], ...piece[k + 1]);
    }
    outGroups.push({ start, count: outPos.length / 3 - start, materialIndex: g.materialIndex ?? 0 });
  }
  if (!removed) return { geometry, removed: false };
  const out = new THREE4.BufferGeometry();
  out.setAttribute("position", new THREE4.Float32BufferAttribute(outPos, 3));
  for (const g of outGroups) out.addGroup(g.start, g.count, g.materialIndex);
  out.computeVertexNormals();
  return { geometry: out, removed: true };
}
function buildMassingObject3D(pack, materials = createPublicMassingMaterials(), options = {}) {
  const cutIds = [];
  const cut = (geo, id) => {
    if (!options.cut) return geo;
    const r = subtractPrism(geo, options.cut);
    if (r.removed) {
      if (!cutIds.includes(id)) cutIds.push(id);
      geo.dispose();
    }
    return r.geometry;
  };
  const group = new THREE4.Group();
  group.name = `MASSING_${pack.level.toUpperCase()}`;
  group.userData = { frame: "paeio-site-enu-v1", level: pack.level, sources: pack.sources ?? [], withheld: pack.withheld ?? [] };
  for (const block of pack.blocks) {
    const ring = ringOf(block);
    const meta = { blockId: block.id, sourceId: block.sourceId ?? null, kind: block.kind, origin: block.origin, dataOrigin: block.dataOrigin, heightBasis: block.heightBasis ?? null };
    if (block.height <= 0) {
      if (!options.includeOutlines) continue;
      const pts = ring.map(([x, y]) => new THREE4.Vector3(x, block.base + 0.05, -y));
      const line = new THREE4.Line(new THREE4.BufferGeometry().setFromPoints(pts), materials.outline);
      line.name = block.id;
      line.userData = meta;
      group.add(line);
      continue;
    }
    const shape = new THREE4.Shape();
    ring.forEach(([x, y], i) => i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y));
    shape.closePath();
    for (const hole of block.holes ?? []) {
      const path = new THREE4.Path();
      hole.forEach(([x, y], i) => i === 0 ? path.moveTo(x, y) : path.lineTo(x, y));
      path.closePath();
      shape.holes.push(path);
    }
    let wallGeo = new THREE4.ExtrudeGeometry(shape, { depth: block.height, bevelEnabled: false });
    wallGeo.rotateX(-Math.PI / 2);
    if (block.base) wallGeo.translate(0, block.base, 0);
    wallGeo = cut(wallGeo, block.sourceId ?? block.id);
    const walls = new THREE4.Mesh(wallGeo, [materials.cap, materials.wall]);
    walls.name = block.id;
    walls.userData = meta;
    group.add(walls);
    if (options.roofs !== false && !block.holes?.length) {
      const box = Math.max(block.w * block.h, 1e-9);
      const roofRaw = createIllustrativeRoofXZ(ring.map(([x, y]) => [x, -y]), Math.min(block.w, block.h), ringArea(ring) / box, block.base + block.height);
      const roofGeo = roofRaw && cut(roofRaw, block.sourceId ?? block.id);
      if (roofGeo) {
        const roof = new THREE4.Mesh(roofGeo, materials.roof);
        roof.name = `${block.id}-roof`;
        roof.userData = { ...meta, part: "illustrative-roof" };
        group.add(roof);
      }
    }
  }
  group.userData.cut = options.cut ? { prism: options.cut, sourceIds: cutIds, reason: "public massing removed inside the synthetic wing envelope (illustrative placement)" } : null;
  return group;
}
function placeSiteObjectInWing(placement, object) {
  const holder = new THREE4.Group();
  holder.rotation.y = -placement.rotYRad;
  const origin = siteToWing({ ...placement, scale: [1, 1, 1] }, [0, 0, 0]);
  holder.position.set(origin[0], origin[1], origin[2]);
  holder.add(object);
  holder.userData = { frame: "paeio-wing-local-v1", fromFrame: "paeio-site-enu-v1", poseContinuity: placement.poseContinuity };
  return holder;
}
function disposeMassingObject3D(object) {
  object.traverse((o) => {
    const g = o.geometry;
    if (g) g.dispose();
  });
}

// apps/paeio/src/ui/gis-map.ts
var mapReframe = { workstationReframe: true };
var PaeioGisMap = class {
  container;
  map = null;
  ready = false;
  currentInstitutionId = "";
  activeInstitution = null;
  onSelectInstitution;
  onZoomEnter3D;
  onUserInteract;
  overviewMode = false;
  transitioningTo3D = false;
  contextBanner = null;
  px18Marker = null;
  block6bMarker = null;
  px18Ready = false;
  customLayerAdded = false;
  // ?handoff=legacy restores the pre-SWE-01 clamped handoff for side-by-side comparison.
  handoffMode = new URLSearchParams(window.location.search).get("handoff") === "legacy" ? "legacy" : "geo-frame";
  lastReturn = null;
  basemap3dAdded = false;
  // Canonical High Down OSM site data + single WGS84 origin
  siteGeoJson = null;
  siteOrigin = createGeoOrigin(-0.1907, 51.3379, 0);
  // Label mode (?label=1 only)
  labelModeEnabled = new URLSearchParams(window.location.search).get("label") === "1";
  labels = {};
  selectedBuilding = null;
  labelToolbar = null;
  // Three.js custom layer objects sharing the canonical GeoOrigin
  prisonBlocksGroup = null;
  massingMaterials = createPublicMassingMaterials();
  clipToSite = null;
  px18ContainerGroup = null;
  constructor(container, callbacks) {
    this.container = container;
    this.onSelectInstitution = callbacks.onSelectInstitution;
    this.onZoomEnter3D = callbacks.onZoomEnter3D;
    this.onUserInteract = callbacks.onUserInteract;
    void Promise.all([
      fetch("./api/gis/highdown-site").then((r) => r.ok ? r.json() : null),
      fetch("./api/gis/highdown-labels").then((r) => r.ok ? r.json() : {}).catch(() => ({}))
    ]).then(([siteData, labelData]) => {
      if (siteData && siteData.metadata?.siteCentroidWgs84) {
        this.siteGeoJson = siteData;
        const [cLon, cLat] = this.siteGeoJson.metadata.siteCentroidWgs84;
        this.siteOrigin = createGeoOrigin(cLon, cLat, 0);
      }
      this.labels = labelData && Object.keys(labelData).length ? labelData : { "6A": { osmId: "6A-arm", basis: "South-west arm of OSM way/1127734395 (53 m), located from owner-supplied Google 3D views; illustrative" } };
        if (this.siteGeoJson && !this.siteGeoJson.features.some((f) => f.properties.osmId === "6A-arm")) {
          const [oLon, oLat] = this.siteGeoJson.metadata.siteCentroidWgs84, R = 6371e3, kx = Math.cos(oLat * Math.PI / 180);
          const ll = ([x, y]) => [oLon + x / (R * kx) * 180 / Math.PI, oLat + y / R * 180 / Math.PI];
          const i = this.siteGeoJson.features.findIndex((f) => f.properties.osmId === "way/1127734395");
          if (i >= 0) {
            const base = this.siteGeoJson.features[i].properties;
            const arm = (id, pts) => ({ type: "Feature", properties: { ...base, osmId: id, kind: "site-building" }, geometry: { type: "Polygon", coordinates: [[...pts, pts[0]].map(ll)] } });
            this.siteGeoJson.features.splice(i, 1,
              arm("6A-arm", [[-36, -75], [-83, -115], [-93, -104], [-59, -75]]),
              arm("way/1127734395-nw", [[-36, -75], [-59, -75], [-59, -71], [-88, -38], [-76, -28]]));
          }
        }
      if (this.ready && this.activeInstitution) {
        this.ensureHighDownSiteLayers();
        this.ensureHighDownCustomLayer(this.activeInstitution);
        this.rebuildSite3DGeometry();
        this.syncHighDownLayerVisibility(this.activeInstitution.institutionId === "inst-high-down");
        this.syncHighDownOverlay(this.activeInstitution);
      }
    }).catch(() => {
    });
    try {
      this.map = new maplibregl2.Map({
        container: this.container,
        style: "./api/gis/style.json",
        center: [this.siteOrigin.longitude, this.siteOrigin.latitude],
        zoom: 16.4,
        pitch: 54,
        bearing: -24,
        maxPitch: 75,
        dragRotate: true,
        pitchWithRotate: true,
        attributionControl: false
      });
      this.map.on("load", () => {
        this.ready = true;
        this.bindInteractions();
        if (this.activeInstitution) {
          this.ensureHighDownSiteLayers();
          this.ensureHighDownCustomLayer(this.activeInstitution);
          this.rebuildSite3DGeometry();
          this.syncHighDownLayerVisibility(this.activeInstitution.institutionId === "inst-high-down");
          this.refreshContextAndFocus(this.activeInstitution, true);
        }
      });
      this.map.on("dragstart", () => this.onUserInteract?.("gis-drag"));
      this.map.on("wheel", () => this.onUserInteract?.("gis-wheel"));
      this.map.on("zoom", (event) => {
        if (!("workstationReframe" in event) && !this.labelModeEnabled && this.overviewMode && !this.transitioningTo3D && this.currentInstitutionId === "inst-high-down" && this.map && this.map.getZoom() >= 18.2) {
          const target = this.getHighDownEntryTarget();
          const point = this.map.project(target.lngLat);
          const canvas = this.map.getCanvas();
          if (Math.abs(point.x - canvas.clientWidth / 2) > canvas.clientWidth / 3 || Math.abs(point.y - canvas.clientHeight / 2) > canvas.clientHeight / 3) return;
          this.onZoomEnter3D?.(this.computeCameraHandoff(target));
        }
      });
    } catch {
      this.map = null;
    }
  }
  getHighDownFocusCenter() {
    if (this.siteGeoJson?.metadata?.siteCentroidWgs84) {
      return this.siteGeoJson.metadata.siteCentroidWgs84;
    }
    return [this.siteOrigin.longitude, this.siteOrigin.latitude];
  }
  getLabelledFootprint(label) {
    const osmId = this.labels[label]?.osmId;
    const feature = this.siteGeoJson?.features.find(
      (candidate) => (candidate.properties.kind === "site-building" || candidate.properties.kind === "prison") && candidate.properties.osmId === osmId
    );
    return feature ? analyzeWgs84Footprint(feature.geometry.coordinates[0], this.siteOrigin) : null;
  }
  getHighDownPx18Target() {
    const footprint = this.getLabelledFootprint("6A");
    return footprint && {
      lngLat: footprint.centroidWgs84,
      rotYRad: footprint.rotYRad,
      scaleZ: footprint.lengthM / 53.1,
      labelled: true
    };
  }
  /**
   * Entry target for continuous GIS-to-interior transition.
   * Uses operator-labelled 6A footprint when present; otherwise uses the public
   * High Down site centroid while explicitly marking interior geometry as unverified.
   */
  getHighDownEntryTarget() {
    const labelled = this.getHighDownPx18Target();
    if (labelled) return labelled;
    return {
      lngLat: this.getHighDownFocusCenter(),
      rotYRad: 0,
      scaleZ: 1,
      labelled: false
    };
  }
  isBlock6ALabelled() {
    return Boolean(this.getHighDownPx18Target());
  }
  cancelFlight() {
    this.transitioningTo3D = false;
    this.map?.stop();
  }
  /** Placement of the synthetic wing on the public map for the current entry target (ILLUSTRATIVE, never registered). */
  getPlacement() {
    return resolveHighDownPlacement(this.siteGeoJson, this.labels);
  }
  /** Machine-readable spatial frame (paeio.geo-placement/1, world-contract-v0.1 SpatialReference inside). */
  describeSpatialFrame() {
    return describePlacement(this.getPlacement());
  }
  mapView() {
    const map = this.map;
    const c = map.getCenter();
    return {
      centerLngLat: [c.lng, c.lat],
      zoom: map.getZoom(),
      pitchDeg: map.getPitch(),
      bearingDeg: map.getBearing(),
      fovDeg: map.getVerticalFieldOfView(),
      heightPx: map.getCanvas().clientHeight
    };
  }
  computeCameraHandoff(target) {
    const map = this.map;
    if (this.handoffMode === "legacy" || map.getCanvas().clientHeight <= 0) {
      const fovDeg = map.getVerticalFieldOfView();
      const legacy = mapCameraToThreePose({
        zoom: map.getZoom(),
        pitchDeg: map.getPitch(),
        bearingDeg: map.getBearing(),
        fovDeg,
        meterScale: this.siteOrigin.meterScale,
        viewportHeightPx: map.getCanvas().clientHeight,
        wingRotYRad: target.rotYRad,
        wingCenterZ: -12.75,
        wingTargetY: 5
      });
      return { ...legacy, frame: "arch02-authoring-v1", poseContinuity: "LEGACY_CLAMPED" };
    }
    const pose = poseFromMapView(this.mapView(), this.getPlacement());
    return { ...toArch02Handoff(pose), frame: "arch02-authoring-v1", distanceM: pose.distanceM, poseContinuity: pose.poseContinuity };
  }
  ensureHighDownSiteLayers() {
    if (!this.map || !this.ready || this.basemap3dAdded) return;
    const boundaryFeat = this.siteGeoJson?.features.find((f) => f.properties.kind === "site-boundary");
    if (!boundaryFeat) return;
    this.basemap3dAdded = true;
    const isHighDown = this.currentInstitutionId === "inst-high-down";
    const beforeId = this.map.getLayer("px18-3d-custom-layer") ? "px18-3d-custom-layer" : void 0;
    if (this.map.getSource("openmaptiles")) {
      try {
        this.map.addLayer(
          {
            id: "basemap-buildings-3d",
            type: "fill-extrusion",
            source: "openmaptiles",
            "source-layer": "building",
            minzoom: 14,
            // MapLibre's within expression supports points and lines. Distance also handles building polygons.
            filter: [">", ["distance", boundaryFeat.geometry], 0],
            layout: { visibility: isHighDown ? "visible" : "none" },
            paint: {
              "fill-extrusion-color": "#27313d",
              "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 9],
              "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], ["get", "min_height"], 0],
              "fill-extrusion-opacity": 0.9
            }
          },
          beforeId
        );
      } catch {
      }
    }
    if (!this.map.getSource("highdown-osm-site-src") && this.siteGeoJson) {
      this.map.addSource("highdown-osm-site-src", {
        type: "geojson",
        data: this.siteGeoJson
      });
      this.map.addLayer(
        {
          id: "highdown-site-boundary-line",
          type: "line",
          source: "highdown-osm-site-src",
          filter: ["==", ["get", "kind"], "site-boundary"],
          layout: { visibility: isHighDown ? "visible" : "none" },
          paint: {
            "line-color": "#e4e4e7",
            "line-width": 1.6,
            "line-dasharray": [4, 3],
            "line-opacity": 0.55
          }
        },
        beforeId
      );
      if (this.labelModeEnabled) {
        this.map.addLayer({
          id: "highdown-osm-pick",
          type: "fill",
          source: "highdown-osm-site-src",
          filter: ["==", ["get", "kind"], "site-building"],
          layout: { visibility: isHighDown ? "visible" : "none" },
          paint: { "fill-color": "#e4e4e7", "fill-opacity": 0.14 }
        });
        this.map.addSource("label-highlight-src", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] }
        });
        this.map.addLayer({
          id: "label-highlight-fill",
          type: "fill",
          source: "label-highlight-src",
          paint: { "fill-color": "#e8ad50", "fill-opacity": 0.42 }
        });
        this.map.addLayer({
          id: "label-highlight-line",
          type: "line",
          source: "label-highlight-src",
          paint: { "line-color": "#f6c978", "line-width": 2.5 }
        });
      }
    }
  }
  syncHighDownLayerVisibility(isHighDown) {
    if (!this.map || !this.ready) return;
    const vis = isHighDown ? "visible" : "none";
    for (const id of ["basemap-buildings-3d", "highdown-site-boundary-line", "highdown-osm-pick"]) {
      if (this.map.getLayer(id)) this.map.setLayoutProperty(id, "visibility", vis);
    }
    for (const id of ["label-highlight-fill", "label-highlight-line"]) {
      if (this.map.getLayer(id)) this.map.setLayoutProperty(id, "visibility", vis);
    }
    if (this.map.getLayer("institution-markers")) {
      this.map.setLayoutProperty("institution-markers", "visibility", isHighDown ? "none" : "visible");
    }
  }
  /**
   * Build 3D Three.js blocks directly from canonical OSM WGS84 footprints (highdown-osm-site.geojson)
   * using the same Mercator projection as the map layers.
   */
  /**
   * Public site massing (SWE-02): the recovered 2edcc3e LOD pipeline (arch-massing) on the canonical frame.
   * The same pack and builder render the living wing's exterior, so both sides of the handoff match.
   */
  getPublicSiteMassing() {
    if (!this.siteGeoJson) return null;
    const target = this.getHighDownPx18Target();
    const labelledId = this.labels["6A"]?.osmId;
    const withhold = target && this.px18Ready && labelledId ? { [labelledId]: "replaced on the map by the synthetic PX-18 wing (owner-labelled 6A, illustrative)" } : {};
    return buildPublicSiteMassing(
      { latitude: this.siteOrigin.latitude, longitude: this.siteOrigin.longitude },
      this.siteGeoJson,
      { heightM: 9, withhold }
    );
  }
  rebuildSite3DGeometry() {
    if (!this.prisonBlocksGroup || !this.siteGeoJson) return;
    disposeMassingObject3D(this.prisonBlocksGroup);
    this.prisonBlocksGroup.clear();
    const pack = this.getPublicSiteMassing();
    if (pack) {
      const massing = buildMassingObject3D(pack, this.massingMaterials, { includeOutlines: false });
      massing.traverse((o) => {
        if (o.userData.sourceId) o.userData.osmId = o.userData.sourceId;
      });
      this.prisonBlocksGroup.add(massing);
    }
    const target = this.getHighDownPx18Target();
    if (this.px18ContainerGroup) {
      this.px18ContainerGroup.visible = Boolean(target && this.px18Ready);
      if (target) {
        const p = wgs84ToLocalMeters(this.siteOrigin, target.lngLat[0], target.lngLat[1], 0);
        this.px18ContainerGroup.position.set(p.xEastM, 0, p.zSouthM);
        this.px18ContainerGroup.rotation.y = target.rotYRad;
        this.px18ContainerGroup.scale.set(1, 1, target.scaleZ);
      }
    }
    this.map?.triggerRepaint();
  }
  ensureHighDownCustomLayer(inst) {
    if (!this.map || !this.ready || this.customLayerAdded || !this.siteGeoJson || inst.institutionId !== "inst-high-down") return;
    this.customLayerAdded = true;
    const scene = new THREE5.Scene();
    const camera = new THREE5.Camera();
    const localToMercator = buildCustomLayerModelMatrix(this.siteOrigin);
    scene.add(new THREE5.HemisphereLight(14412542, 1976635, 0.92));
    const dir1 = new THREE5.DirectionalLight(16775149, 1.35);
    dir1.position.set(40, 85, 50).normalize();
    scene.add(dir1);
    const dir2 = new THREE5.DirectionalLight(9684477, 0.55);
    dir2.position.set(-40, 50, -40).normalize();
    scene.add(dir2);
    this.prisonBlocksGroup = new THREE5.Group();
    scene.add(this.prisonBlocksGroup);
    this.px18ContainerGroup = new THREE5.Group();
    this.px18ContainerGroup.visible = false;
    scene.add(this.px18ContainerGroup);
    const wingGroup = new THREE5.Group();
    this.px18ContainerGroup.add(wingGroup);
    const buffTex = createHighDownBuffBrickTexture();
    const loader = new GLTFLoader2();
    loader.load("./assets/models/px18-wing-v1.glb", (gltf) => {
      const root = gltf.scene;
      root.position.set(0, 0, -26.5);
      root.traverse((obj) => {
        if (obj.name === "A-ROOF") {
          obj.visible = false;
        } else if (obj instanceof THREE5.Mesh) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m instanceof THREE5.MeshStandardMaterial && m.name === "ENV_brick_facade") {
              m.map = buffTex;
              m.color.setHex(16777215);
              m.roughness = 0.92;
              m.metalness = 0;
              m.needsUpdate = true;
            }
          }
        }
      });
      wingGroup.add(root);
      const l3 = createHighDownL3Group(root);
      l3.position.copy(root.position);
      wingGroup.add(l3);
      wingGroup.add(createHighDownExteriorCladding(buffTex, -26.8, 26.3));
      wingGroup.add(createHighDownPitchedRoof(buffTex, -26.8, 26.3, 9));
      this.px18Ready = true;
      this.rebuildSite3DGeometry();
    });
    let renderer = null;
    const isHighDownActive = () => this.currentInstitutionId === "inst-high-down";
    const customLayer = {
      id: "px18-3d-custom-layer",
      type: "custom",
      renderingMode: "3d",
      onAdd: (_map, gl) => {
        renderer = new THREE5.WebGLRenderer({
          canvas: _map.getCanvas(),
          context: gl,
          antialias: true
        });
        renderer.autoClear = false;
      },
      render: (_gl, args) => {
        if (!renderer || !isHighDownActive()) return;
        camera.projectionMatrix.fromArray(args.defaultProjectionData.mainMatrix).multiply(localToMercator);
        if (this.labelModeEnabled) {
          this.clipToSite ??= new THREE5.Matrix4();
          this.clipToSite.copy(camera.projectionMatrix).invert();
        }
        renderer.resetState();
        renderer.render(scene, camera);
      }
    };
    try {
      this.map.addLayer(customLayer);
    } catch {
    }
  }
  flyToPx18AndEnter3D(onComplete) {
    const target = this.getHighDownEntryTarget();
    if (!this.map || this.currentInstitutionId !== "inst-high-down") {
      onComplete({ camPos: [-28, 24, 28], camTarget: [0, 5.4, -12], fovDeg: 36 });
      return;
    }
    this.transitioningTo3D = true;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      this.transitioningTo3D = false;
      if (this.overviewMode && this.currentInstitutionId === "inst-high-down") {
        onComplete(this.computeCameraHandoff(target));
      }
    };
    this.map.once("moveend", finish);
    window.setTimeout(() => {
      if (!settled && this.transitioningTo3D) finish();
    }, 1250);
    this.map.flyTo({
      center: target.lngLat,
      zoom: 18.4,
      pitch: 60,
      bearing: -24,
      duration: 900,
      essential: true
    });
  }
  returnFrom3D(pose) {
    if (!this.map || !this.activeInstitution || this.activeInstitution.institutionId !== "inst-high-down") return;
    const target = this.getHighDownEntryTarget();
    let bearing = -24;
    let pitch = 58;
    if (pose) {
      const dx = pose.pos[0] - pose.target[0];
      const dy = Math.max(1, pose.pos[1] - pose.target[1]);
      const dz = pose.pos[2] - pose.target[2];
      const horiz = Math.hypot(dx, dz);
      pitch = Math.max(20, Math.min(70, Math.atan2(horiz, dy) * 180 / Math.PI));
      bearing = (Math.atan2(-dx, dz) - target.rotYRad) * 180 / Math.PI;
    }
    this.map.jumpTo({ center: target.lngLat, zoom: 18, pitch, bearing }, mapReframe);
    this.map.flyTo({
      center: this.getHighDownFocusCenter(),
      zoom: 16.4,
      pitch: 54,
      bearing: -24,
      duration: 850
    }, mapReframe);
  }
  bindInteractions() {
    if (!this.map) return;
    this.map.on("click", "institution-markers", (e) => {
      const feature = e.features?.[0];
      const instId = feature?.properties?.institutionId;
      if (instId) this.onSelectInstitution(String(instId));
    });
    this.map.on("mouseenter", "institution-markers", () => {
      if (this.map) this.map.getCanvas().style.cursor = "pointer";
    });
    this.map.on("mouseleave", "institution-markers", () => {
      if (this.map) this.map.getCanvas().style.cursor = "";
    });
    if (this.labelModeEnabled) {
      this.map.on("click", (e) => {
        if (!this.overviewMode || this.currentInstitutionId !== "inst-high-down" || !this.map?.getLayer("highdown-osm-pick")) return;
        const groundHit = this.map.queryRenderedFeatures(e.point, { layers: ["highdown-osm-pick"] })[0];
        const osmId = this.pickSiteBuilding(e.point) ?? String(groundHit?.properties?.osmId ?? "");
        const sourceFeature = this.siteGeoJson?.features.find(
          (candidate) => candidate.properties.kind === "site-building" && candidate.properties.osmId === osmId
        );
        if (!sourceFeature) return;
        const info = analyzeWgs84Footprint(sourceFeature.geometry.coordinates[0], this.siteOrigin);
        if (!info) return;
        this.selectedBuilding = { info, osmId };
        const src = this.map?.getSource("label-highlight-src");
        src?.setData({
          type: "FeatureCollection",
          features: [{ type: "Feature", properties: {}, geometry: sourceFeature.geometry }]
        });
        this.showLabelToolbar(info, osmId);
      });
    }
  }
  pickSiteBuilding(point) {
    if (!this.map || !this.clipToSite || !this.prisonBlocksGroup) return;
    const canvas = this.map.getCanvas();
    const x = 2 * point.x / canvas.clientWidth - 1;
    const y = 1 - 2 * point.y / canvas.clientHeight;
    const near = new THREE5.Vector3(x, y, -1).applyMatrix4(this.clipToSite);
    const far = new THREE5.Vector3(x, y, 1).applyMatrix4(this.clipToSite);
    const ray = new THREE5.Raycaster(near, far.sub(near).normalize());
    return ray.intersectObjects(this.prisonBlocksGroup.children, true)[0]?.object.userData.osmId;
  }
  showLabelToolbar(info, osmId) {
    if (!this.labelToolbar) {
      const bar = document.createElement("div");
      bar.className = "gis-label-toolbar";
      bar.innerHTML = `
        <span class="lbl-info"></span>
        <button type="button" data-lbl="6A">6A</button>
        <button type="button" data-lbl="6B">6B</button>
        <button type="button" data-lbl="clear">Clear</button>
      `;
      bar.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-lbl]");
        if (!btn) return;
        const action = btn.dataset.lbl;
        if (action === "clear") {
          void this.saveLabels({});
        } else if ((action === "6A" || action === "6B") && this.selectedBuilding) {
          const { osmId: osmId2, info: info2 } = this.selectedBuilding;
          const next = { ...this.labels };
          const other = action === "6A" ? "6B" : "6A";
          if (next[other]?.osmId === osmId2) delete next[other];
          next[action] = {
            osmId: osmId2,
            polygon: info2.polygonWgs84,
            centroid: info2.centroidWgs84,
            bearingDeg: info2.bearingDeg,
            lengthM: info2.lengthM,
            widthM: info2.widthM,
            source: "operator-provided identification (Jesse), 6 Dec 2026, not independently verified"
          };
          void this.saveLabels(next);
        }
      });
      this.container.appendChild(bar);
      this.labelToolbar = bar;
    }
    const span = this.labelToolbar.querySelector(".lbl-info");
    if (span) {
      span.textContent = `${osmId} \xB7 ${info.lengthM.toFixed(1)}\xD7${info.widthM.toFixed(1)}m \xB7 ${info.bearingDeg.toFixed(0)}\xB0`;
    }
    this.labelToolbar.style.display = "inline-flex";
  }
  async saveLabels(next) {
    const buttons = this.labelToolbar?.querySelectorAll("button");
    buttons?.forEach((button) => button.disabled = true);
    try {
      const response = await fetch("./api/gis/highdown-labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next)
      });
      if (!response.ok) throw new Error("Label save failed");
      this.labels = next;
    } catch {
      const info = this.labelToolbar?.querySelector(".lbl-info");
      if (info) info.textContent = "Label could not be saved. Try again.";
    } finally {
      buttons?.forEach((button) => button.disabled = false);
    }
    this.rebuildSite3DGeometry();
    if (this.activeInstitution) this.syncHighDownOverlay(this.activeInstitution);
  }
  refreshContextAndFocus(inst, immediate = false, fromPose) {
    if (!this.map) return;
    if (this.ready) {
      const src = this.map.getSource("paeio-public-context");
      if (src) {
        fetch("./api/gis/context").then((r) => r.json()).then((geojson) => src.setData(geojson)).catch(() => {
        });
      }
    }
    this.ensureHighDownSiteLayers();
    this.ensureHighDownCustomLayer(inst);
    this.syncHighDownLayerVisibility(inst.institutionId === "inst-high-down");
    this.map.resize();
    const isHighDown = inst.institutionId === "inst-high-down";
    const center = isHighDown ? this.getHighDownFocusCenter() : [inst.wgs84Anchor.longitude, inst.wgs84Anchor.latitude];
    const cam = {
      center,
      zoom: this.overviewMode ? isHighDown ? 16.4 : 16.2 : 15.8,
      pitch: this.overviewMode ? 54 : 42,
      bearing: this.overviewMode ? -24 : -14
    };
    if (isHighDown && this.overviewMode && fromPose && this.handoffMode === "geo-frame" && this.startFromWingPose(fromPose)) {
      this.map.flyTo({ ...cam, duration: 850, essential: true }, mapReframe);
      setTimeout(() => {
        this.map?.resize();
        if (isHighDown) this.rebuildSite3DGeometry();
      }, 150);
      this.syncHighDownOverlay(inst);
      return;
    }
    if (immediate) {
      this.map.jumpTo(cam, mapReframe);
    } else {
      this.map.flyTo({ ...cam, duration: 650 }, mapReframe);
    }
    setTimeout(() => {
      this.map?.resize();
      this.map?.jumpTo(cam, mapReframe);
      if (isHighDown) this.rebuildSite3DGeometry();
    }, 150);
    this.syncHighDownOverlay(inst);
  }
  syncHighDownOverlay(inst) {
    const showHighDown = this.overviewMode && inst.institutionId === "inst-high-down";
    if (!this.contextBanner) {
      const banner = document.createElement("div");
      banner.className = "gis-context-banner";
      banner.textContent = "PUBLIC FOOTPRINTS (OSM) \xB7 PX-18 SYNTHETIC INTERIOR";
      const provenance = document.createElement("small");
      provenance.textContent = "Illustrative building heights and roofs \xB7 \xA9 OpenStreetMap contributors (ODbL)";
      banner.appendChild(provenance);
      this.container.appendChild(banner);
      this.contextBanner = banner;
    }
    this.contextBanner.style.display = showHighDown ? "inline-flex" : "none";
    if (this.labelToolbar && !showHighDown) {
      this.labelToolbar.style.display = "none";
    }
    if (this.px18Marker) {
      this.px18Marker.remove();
      this.px18Marker = null;
    }
    this.block6bMarker?.remove();
    this.block6bMarker = null;
    if (showHighDown && this.map) {
      const block6b = this.getLabelledFootprint("6B");
      if (block6b) {
        const element = document.createElement("div");
        element.className = "gis-px18-marker";
        element.textContent = "6B \xB7 NOT MODELLED";
        this.block6bMarker = new maplibregl2.Marker({ element, anchor: "top", offset: [0, 22] }).setLngLat(block6b.centroidWgs84).addTo(this.map);
      }
      const target = this.getHighDownEntryTarget();
      const el = document.createElement("button");
      el.type = "button";
      el.className = "gis-px18-marker";
      el.title = target.labelled ? "Zoom into House Block 6A (representative PX-18 synthetic interior)" : "Enter representative synthetic wing (PX-18 \xB7 High Down interior unverified)";
      el.innerHTML = target.labelled ? `<span class="gis-px18-dot"></span><span class="gis-px18-text"><strong>6A</strong> \xB7 REPRESENTATIVE WING (PX-18 SYNTHETIC)</span>` : `<span class="gis-px18-dot"></span><span class="gis-px18-text"><strong>ENTER REPRESENTATIVE WING</strong> \xB7 PX-18 SYNTHETIC</span>`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        this.flyToPx18AndEnter3D((handoff) => {
          this.onZoomEnter3D?.(handoff);
        });
      });
      this.px18Marker = new maplibregl2.Marker({ element: el, anchor: "top", offset: [0, 22] }).setLngLat(target.lngLat).addTo(this.map);
    }
  }
  /** Jump the map onto a living-wing camera pose (paeio-wing-local-v1). Returns false if the map has no size yet. */
  startFromWingPose(fromPose) {
    const map = this.map;
    if (!map || map.getCanvas().clientHeight <= 0) return false;
    const fovDeg = map.getVerticalFieldOfView();
    const mv = mapViewFromPose(
      { camPos: fromPose.pos, camTarget: fromPose.target, fovDeg },
      this.getPlacement(),
      { heightPx: map.getCanvas().clientHeight, fovDeg }
    );
    const maxPitch = map.getMaxPitch();
    const pitch = Math.min(mv.pitchDeg, maxPitch);
    const zoom = Math.min(Math.max(mv.zoom, map.getMinZoom()), map.getMaxZoom());
    map.jumpTo({ center: mv.centerLngLat, zoom, pitch, bearing: mv.bearingDeg }, mapReframe);
    const fovDeltaDeg = Number.isFinite(fromPose.fovDeg) ? Math.abs(fromPose.fovDeg - fovDeg) : 0;
    const pitchClampedDeg = Math.max(0, mv.pitchDeg - maxPitch);
    const zoomClamped = Math.abs(zoom - mv.zoom);
    this.lastReturn = { exact: pitchClampedDeg === 0 && zoomClamped < 1e-9 && fovDeltaDeg < 1e-6, pitchClampedDeg, zoomClamped, fovDeltaDeg, fromPose };
    return true;
  }
  setMode(overview, inst, opts) {
    const modeChanged = this.overviewMode !== overview;
    const instChanged = this.currentInstitutionId !== inst.institutionId;
    this.overviewMode = overview;
    this.currentInstitutionId = inst.institutionId;
    this.activeInstitution = inst;
    this.container.classList.toggle("gis-overview-active", overview);
    if (!this.map) return;
    if (modeChanged || instChanged || overview && opts?.fromPose) {
      this.refreshContextAndFocus(inst, !this.ready, opts?.fromPose);
    }
  }
  resize() {
    this.map?.resize();
  }
};
function resolveHighDownPlacement(siteGeoJson, labels = {}) {
  const [cLon, cLat] = siteGeoJson?.metadata?.siteCentroidWgs84 ?? [-0.1907, 51.3379];
  const origin = createGeoOrigin(cLon, cLat, 0);
  const site = createSiteFrame(cLon, cLat, 0);
  const osmId = labels["6A"]?.osmId;
  const feature = osmId ? siteGeoJson?.features.find((f) => f.properties.osmId === osmId && f.properties.kind === "site-building") : void 0;
  const info = feature ? analyzeWgs84Footprint(feature.geometry.coordinates[0], origin) : null;
  const target = info ? { lngLat: info.centroidWgs84, rotYRad: info.rotYRad, scaleZ: info.lengthM / 53.1, labelled: true } : { lngLat: [cLon, cLat], rotYRad: 0, scaleZ: 1, labelled: false };
  const basis = info ? `owner-labelled public footprint 6A (${osmId})` : "public site centroid; no building selected";
  return placementFromEntryTarget(site, target, basis);
}

// apps/paeio/src/ui/world-state.mjs
var WORLD_STATE_SCHEMA = "paeio.re-001.world-state/1";
var R6 = (v) => Math.round(v * 1e6) / 1e6;
var v3 = (a) => a.map(R6);
var dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function spaceTypeOf(room) {
  if (room.kind === "cell") return "cell";
  if (room.kind === "open") return room.function === "circulation" ? "corridor" : "hub";
  return "room";
}
function spaceContaining(rooms, [x, y, z], tolM = 0.05) {
  for (const r of rooms) {
    const { min, max } = r.boundsWing;
    if (x >= min[0] - tolM && x <= max[0] + tolM && z >= min[2] - tolM && z <= max[2] + tolM && y >= min[1] - tolM && y <= max[1] + tolM) {
      if (r.kind !== "open") return r;
    }
  }
  for (const r of rooms) {
    const { min, max } = r.boundsWing;
    if (x >= min[0] - tolM && x <= max[0] + tolM && z >= min[2] - tolM && z <= max[2] + tolM && y >= min[1] - tolM && y <= max[1] + tolM) return r;
  }
  return null;
}
function deriveNavigation(roomIndex) {
  const rooms = roomIndex.rooms;
  const open = rooms.filter((r) => r.kind === "open");
  const nodes = [], edges = [];
  const add = (nodeId, spaceId, position, nodeType, metadata) => {
    nodes.push({ nodeId, spaceId, position: v3(position), nodeType, ...metadata ? { metadata } : {} });
    return nodes[nodes.length - 1];
  };
  const link = (a, b, constraints) => edges.push({ fromNodeId: a.nodeId, toNodeId: b.nodeId, distance: R6(dist(a.position, b.position)), traversable: true, ...constraints ? { constraints } : {} });
  const access = new Map(open.map((o) => [o.roomId, []]));
  const centres = /* @__PURE__ */ new Map();
  for (const o of open) centres.set(o.roomId, add(`${o.roomId}:centre`, o.roomId, o.centreWing, "hub"));
  for (const r of rooms) {
    if (r.kind === "open") continue;
    const { min, max } = r.boundsWing;
    const west = r.centreWing[0] < 0;
    const faceX = west ? max[0] : min[0];
    const target = open.find((o) => o.storey === r.storey && (o.side === r.side || o.side == null || !["west", "east"].includes(o.side)) && r.centreWing[2] >= o.boundsWing.min[2] - 1 && r.centreWing[2] <= o.boundsWing.max[2] + 1) ?? open.find((o) => o.storey === r.storey && (o.side === r.side || !["west", "east"].includes(o.side)));
    const centre = add(`${r.roomId}:centre`, r.roomId, r.centreWing, "waypoint");
    const door = add(`${r.roomId}:door`, r.roomId, [faceX, min[1], r.centreWing[2]], "doorway", {
      positionBasis: "room face nearest the wing centreline at the room centre (derived; door geometry not in the index)",
      doorNode: r.doorNode ?? null
    });
    link(centre, door);
    if (!target) continue;
    const ob = target.boundsWing;
    const ax = west ? ob.min[0] : ob.max[0];
    const az = Math.min(Math.max(r.centreWing[2], ob.min[2]), ob.max[2]);
    const acc = add(`${r.roomId}:access`, target.roomId, [ax, ob.min[1], az], "waypoint");
    link(door, acc);
    access.get(target.roomId).push(acc);
  }
  for (const o of open) {
    const list = access.get(o.roomId).sort((a, b) => a.position[2] - b.position[2]);
    for (let i = 1; i < list.length; i++) link(list[i - 1], list[i]);
    if (list.length) {
      const c = centres.get(o.roomId);
      const nearest = list.reduce((best, n) => dist(n.position, c.position) < dist(best.position, c.position) ? n : best);
      link(nearest, c);
    }
  }
  const adj = new Map(nodes.map((n) => [n.nodeId, []]));
  for (const e of edges) {
    adj.get(e.fromNodeId).push(e.toNodeId);
    adj.get(e.toNodeId).push(e.fromNodeId);
  }
  const seen = /* @__PURE__ */ new Set();
  let components = 0;
  for (const n of nodes) {
    if (seen.has(n.nodeId)) continue;
    components++;
    const stack = [n.nodeId];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...adj.get(id));
    }
  }
  return { nodes, edges, components };
}
function buildReferenceEnvironmentState({ placement, roomIndex, snapshot = null, publicPack = null, publicCut = null, lod = null }) {
  if (!placement?.site) throw new TypeError("world state needs a geo-frame placement");
  if (roomIndex?.schema !== "paeio.room-index/1" || roomIndex.frameId !== "paeio-wing-local-v1") throw new TypeError("world state needs the paeio-wing-local-v1 room index");
  const rooms = roomIndex.rooms;
  const spaces = rooms.map((r) => {
    const { min, max } = r.boundsWing;
    return {
      spaceId: r.roomId,
      spaceType: spaceTypeOf(r),
      level: r.storey,
      geometryReference: `${roomIndex.indexId}#${r.node}`,
      worldTransform: { position: v3(r.centreWing), rotation: [0, 0, 0, 1], scale: v3([max[0] - min[0], max[1] - min[1], max[2] - min[2]]) },
      spatialAccuracy: 1e-4,
      metadata: {
        label: r.label,
        function: r.function,
        kind: r.kind,
        levelName: r.level,
        side: r.side ?? null,
        boundsWing: { min: v3(min), max: v3(max) },
        doorNode: r.doorNode ?? null,
        dataOrigin: r.dataOrigin,
        geometryClass: r.geometryClass,
        registration: roomIndex.registration,
        spatialAccuracyBasis: "metres relative to px18-wing-v1.glb (synthetic asset), not a survey"
      }
    };
  });
  const nav = deriveNavigation(roomIndex);
  const actors = snapshot?.livingActors?.length ? snapshot.livingActors.map((a) => ({ entityId: a.entityId ?? a.actorId, actorId: a.actorId, position: a.position, role: a.institutionalRole ?? a.role ?? null, displayName: a.displayName ?? null })) : (snapshot?.entities ?? []).map((e) => ({ entityId: e.entityId, actorId: null, position: e.worldTransform?.position, role: e.metadata?.role ?? null, displayName: e.metadata?.displayName ?? null }));
  const entities = [], population = [];
  for (const a of actors) {
    if (!Array.isArray(a.position) || a.position.length !== 3 || !a.position.every(Number.isFinite)) continue;
    const room = spaceContaining(rooms, a.position);
    entities.push({ entityId: a.entityId, spaceId: room ? room.roomId : "UNINDEXED", initialTransform: { position: v3(a.position), rotation: [0, 0, 0, 1], scale: [1, 1, 1] } });
    population.push({ entityId: a.entityId, actorId: a.actorId, role: a.role, spaceId: room ? room.roomId : null, dataOrigin: "SIMULATED" });
  }
  const rigid = placement.poseContinuity === "EXACT";
  const anchor = rigid ? toWorldContractWgs84Anchor(placement) : { latitude: placement.anchorLngLat[1], longitude: placement.anchorLngLat[0], altitude: placement.site.originAltitudeM, headingDegrees: placement.rotYRad * 180 / Math.PI };
  return {
    schema: WORLD_STATE_SCHEMA,
    referenceEnvironment: "RE-001",
    worldContractVersion: "0.1",
    clocks: { worldTimeMs: snapshot?.worldTimeMs ?? null, asOfTimeMs: snapshot?.livingWing?.knowledgeTimeMs ?? null, units: "elapsed simulation milliseconds (not UTC)" },
    spatialReference: toWorldContractSpatialReference(placement),
    placement: describePlacement(placement),
    sceneManifest: {
      manifestId: "re-001-px18-living-wing",
      version: `${roomIndex.indexId}+${placement.placementClass}`,
      wgs84Anchor: anchor,
      spaces,
      navigation: { nodes: nav.nodes, edges: nav.edges },
      entities
    },
    navigationSummary: { nodes: nav.nodes.length, edges: nav.edges.length, connectedComponents: nav.components, limitation: "Storeys are not linked: stairs are not in px18-room-index-v1." },
    population: { count: population.length, unindexed: population.filter((p) => !p.spaceId).length, actors: population },
    publicContext: publicPack ? {
      level: publicPack.level,
      blocks: publicPack.blocks.length,
      byKind: publicPack.blocks.reduce((m, b) => ({ ...m, [b.kind]: (m[b.kind] ?? 0) + 1 }), {}),
      heightBasis: "ILLUSTRATIVE",
      sources: publicPack.sources ?? [],
      withheld: publicPack.withheld ?? [],
      cut: publicCut ? { sourceIds: publicCut.sourceIds ?? [], reason: publicCut.reason ?? null } : null
    } : null,
    lod,
    disclaimers: [
      roomIndex.disclaimer,
      "Public footprints are published data with illustrative heights; the synthetic wing is placed among them for navigation continuity only.",
      "Actors and their activity are simulated."
    ]
  };
}
export {
  GeoRef,
  HIGHDOWN_STOREY_HEIGHT,
  HIGH_DOWN_WALKTHROUGH_POSES,
  LOD_BANDS,
  OpeningSequenceController,
  PaeioGisMap,
  SharedCameraController,
  VERIFIED_POST_INGEST_PRESET,
  VERIFIED_TEMPORAL_GAP_PRESET,
  blockCountByKind,
  buildMassingObject3D,
  buildPersonInspectorProfile,
  buildPublicSiteMassing,
  buildReferenceEnvironmentState,
  createHighDownL3Group,
  createHighDownPitchedRoof,
  createPublicMassingMaterials,
  createSiteFrame,
  deriveIncidentCatalog,
  deriveNavigation,
  describePlacement,
  disposeMassingObject3D,
  footprintsOverlapping,
  formatSimClock,
  isOrderlyResident,
  lngLatFromSite,
  lodForDistance,
  placeSiteObjectInWing,
  resolveHighDownPlacement,
  resolveIncidentToPerson,
  ringsIntersect,
  siteFromLngLat,
  siteToWing,
  spaceContaining,
  toWorldContractSpatialReference,
  toWorldContractWgs84Anchor,
  translateActivityDescription,
  translateAppointmentStatus,
  translateNodeLabel,
  translateRelationLabel,
  translateRoleLabel,
  translateSpaceLabel,
  wingToSite
};
