globalThis.__HostedBuffer={byteLength:s=>new TextEncoder().encode(String(s)).length};
(() => {
  // packages/paeio-core/dist/interface/world-state.js
  function makeProvenance(sourceId, sourceType, captureTime) {
    return { sourceId, sourceType, captureTime, chain: [sourceId] };
  }
  var Workstream;
  (function(Workstream3) {
    Workstream3["NPC"] = "npc";
    Workstream3["INSTITUTIONAL_SIM"] = "institutional-sim";
    Workstream3["PERCEPTION_ALPHA"] = "perception-alpha";
    Workstream3["MAPANYTHING"] = "mapanything";
    Workstream3["G5_VISIBILITY"] = "g5-visibility";
    Workstream3["WORLD_CORE"] = "world-core";
    Workstream3["ABDUCTION"] = "abduction";
    Workstream3["ARE001"] = "are-001";
    Workstream3["SCIENTIFIC"] = "scientific";
    Workstream3["ASSET"] = "asset";
    Workstream3["SPATIAL_ACCEL"] = "spatial-accel";
  })(Workstream || (Workstream = {}));

  // packages/paeio-core/dist/events/event-bus.js
  var EventType;
  (function(EventType3) {
    EventType3["WORLD_TICK"] = "world.tick";
    EventType3["WORLD_SEEK"] = "world.seek";
    EventType3["KNOWLEDGE_ADVANCE"] = "knowledge.advance";
    EventType3["ENTITY_SPAWN"] = "entity.spawn";
    EventType3["ENTITY_MOVE"] = "entity.move";
    EventType3["ENTITY_STATE_CHANGE"] = "entity.state.change";
    EventType3["ENTITY_DESPAWN"] = "entity.despawn";
    EventType3["NPC_DECISION"] = "npc.decision";
    EventType3["NPC_ACTION"] = "npc.action";
    EventType3["NPC_RESOURCE_ALLOCATE"] = "npc.resource.allocate";
    EventType3["NPC_PATH_REQUEST"] = "npc.path.request";
    EventType3["NPC_PATH_RESULT"] = "npc.path.result";
    EventType3["NPC_COLLISION"] = "npc.collision";
    EventType3["INST_EVENT"] = "institution.event";
    EventType3["RESOURCE_ALLOCATE"] = "resource.allocate";
    EventType3["SCENARIO_FORK"] = "scenario.fork";
    EventType3["OBSERVATION_RECEIVED"] = "observation.received";
    EventType3["DETECTION_MADE"] = "detection.made";
    EventType3["CLAIM_EVALUATED"] = "claim.evaluated";
    EventType3["VISIBILITY_QUERY"] = "visibility.query";
    EventType3["VISIBILITY_RESULT"] = "visibility.result";
    EventType3["SNAPSHOT_CREATE"] = "snapshot.create";
    EventType3["SNAPSHOT_RESTORE"] = "snapshot.restore";
  })(EventType || (EventType = {}));
  var EventBus = class {
    nextId;
    handlers = /* @__PURE__ */ new Map();
    history = [];
    maxHistory = 1e4;
    clock;
    constructor(getNow, nextId) {
      this.nextId = nextId;
      this.clock = getNow ?? (() => Date.now());
    }
    subscribe(type, handler) {
      let set = this.handlers.get(type);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        this.handlers.set(type, set);
      }
      set.add(handler);
      return () => {
        set.delete(handler);
      };
    }
    publish(type, payload, sender, recipient = Workstream.NPC, traceId) {
      const envelope = {
        msgId: this.nextId?.() ?? `${this.clock()}-${Math.random().toString(36).slice(2)}`,
        timestamp: this.clock(),
        sender,
        recipient,
        type,
        payload,
        traceId
      };
      const handledBy = [];
      const set = this.handlers.get(type);
      if (set) {
        for (const handler of set) {
          try {
            const result = handler(envelope);
            if (result instanceof Promise) {
              handledBy.push("async");
            } else {
              handledBy.push("sync");
            }
          } catch (err) {
            handledBy.push(`error:${String(err)}`);
          }
        }
      }
      this.history.push({ envelope, handledBy });
      if (this.history.length > this.maxHistory)
        this.history.shift();
      return envelope;
    }
    requestTick(worldTime, deltaMs, sender) {
      return this.publish(EventType.WORLD_TICK, { worldTime, deltaMs }, sender);
    }
    getHistory() {
      return [...this.history];
    }
    clearHistory() {
      this.history = [];
    }
    handlerCount(type) {
      return this.handlers.get(type)?.size ?? 0;
    }
  };

  // packages/paeio-core/dist/state/entity-store.js
  var EntityStore = class {
    entities = /* @__PURE__ */ new Map();
    agents = /* @__PURE__ */ new Map();
    snapshots = /* @__PURE__ */ new Map();
    maxSnapshots;
    constructor(options = {}) {
      this.maxSnapshots = options.maxSnapshots ?? 100;
    }
    // ---- entities ----
    setEntity(entity) {
      this.entities.set(entity.entityId, entity);
    }
    getEntity(entityId) {
      return this.entities.get(entityId);
    }
    hasEntity(entityId) {
      return this.entities.has(entityId);
    }
    deleteEntity(entityId) {
      return this.entities.delete(entityId);
    }
    listEntities() {
      return Array.from(this.entities.values());
    }
    listEntitiesByType(entityType) {
      return this.listEntities().filter((e) => e.entityType === entityType);
    }
    updateTransform(entityId, transform) {
      const entity = this.entities.get(entityId);
      if (!entity)
        return false;
      this.entities.set(entityId, { ...entity, worldTransform: transform });
      return true;
    }
    // ---- agents ----
    setAgent(agent) {
      this.agents.set(agent.agentId, agent);
    }
    getAgent(agentId) {
      return this.agents.get(agentId);
    }
    listAgents() {
      return Array.from(this.agents.values());
    }
    updateAgentState(agentId, state, currentSpaceId, currentNodeId) {
      const agent = this.agents.get(agentId);
      if (!agent)
        return false;
      this.agents.set(agentId, { ...agent, state, currentSpaceId, currentNodeId, lastUpdate: Date.now() });
      return true;
    }
    // ---- snapshots ----
    createSnapshot(snapshotId, branchId, worldTime, knowledgeTime) {
      const snapshot = {
        snapshotId,
        branchId,
        worldTime,
        knowledgeTime,
        entities: Array.from(this.entities.entries()),
        events: [],
        observations: [],
        claims: [],
        agents: Array.from(this.agents.entries()),
        createdAt: Date.now()
      };
      this.snapshots.set(snapshotId, snapshot);
      this.enforceMaxSnapshots();
      return snapshot;
    }
    getSnapshot(snapshotId) {
      return this.snapshots.get(snapshotId);
    }
    listSnapshots() {
      return Array.from(this.snapshots.values());
    }
    deleteSnapshot(snapshotId) {
      return this.snapshots.delete(snapshotId);
    }
    // restore entity + agent state from a snapshot
    restoreFromSnapshot(snapshot) {
      this.entities = new Map(snapshot.entities);
      this.agents = new Map(snapshot.agents);
    }
    enforceMaxSnapshots() {
      if (this.snapshots.size <= this.maxSnapshots)
        return;
      const sorted = Array.from(this.snapshots.entries()).sort((a, b) => a[1].createdAt - b[1].createdAt);
      const toDrop = sorted.slice(0, this.snapshots.size - this.maxSnapshots);
      for (const [id3] of toDrop)
        this.snapshots.delete(id3);
    }
    size() {
      return { entities: this.entities.size, agents: this.agents.size, snapshots: this.snapshots.size };
    }
  };

  // workstreams/institutional-sim/dist/scheduler.js
  var Scheduler = class {
    heap = [];
    currentTime;
    counter = 0;
    constructor(options = {}) {
      this.currentTime = options.startTimeMs ?? 0;
    }
    /** Current simulated world time (ms). */
    get time() {
      return this.currentTime;
    }
    /** Number of pending (non-cancelled) events in the queue. */
    get size() {
      return this.heap.length;
    }
    // ---- binary min-heap (by worldTime, then insertionOrder) ----
    compare(a, b) {
      if (a.worldTime !== b.worldTime)
        return a.worldTime - b.worldTime;
      return a.insertionOrder - b.insertionOrder;
    }
    swap(i, j) {
      [this.heap[i], this.heap[j]] = [this.heap[j], this.heap[i]];
    }
    bubbleUp(index) {
      while (index > 0) {
        const parent = Math.floor((index - 1) / 2);
        if (this.compare(this.heap[index], this.heap[parent]) < 0) {
          this.swap(index, parent);
          index = parent;
        } else
          break;
      }
    }
    bubbleDown(index) {
      const n = this.heap.length;
      while (true) {
        let smallest = index;
        const left = 2 * index + 1;
        const right = 2 * index + 2;
        if (left < n && this.compare(this.heap[left], this.heap[smallest]) < 0)
          smallest = left;
        if (right < n && this.compare(this.heap[right], this.heap[smallest]) < 0)
          smallest = right;
        if (smallest === index)
          break;
        this.swap(index, smallest);
        index = smallest;
      }
    }
    // ---- public API ----
    /**
     * Schedule an event at a given world time. Returns the event id.
     */
    schedule(payload, worldTime, type = "event", handler) {
      const id3 = `evt-${this.counter}`;
      const event = {
        id: id3,
        worldTime,
        type,
        payload,
        handler,
        cancelled: false,
        insertionOrder: this.counter++
      };
      this.heap.push(event);
      this.bubbleUp(this.heap.length - 1);
      return id3;
    }
    /** Cancel a scheduled event by id. Returns true if found and cancelled. */
    cancel(eventId) {
      const index = this.heap.findIndex((e) => e.id === eventId);
      if (index === -1)
        return false;
      if (this.heap[index].cancelled)
        return false;
      this.heap[index].cancelled = true;
      return true;
    }
    /** Peek at the next (earliest) non-cancelled event without removing it. */
    peek() {
      this._purgeCancelled();
      return this.heap.length > 0 ? this.heap[0] : null;
    }
    /**
     * Advance world time by deltaMs and process every event whose worldTime <=
     * the new current time, in strict timestamp order. Returns the events processed.
     */
    step(deltaMs) {
      this.currentTime += deltaMs;
      const processed = [];
      while (true) {
        const next = this.peek();
        if (!next)
          break;
        if (next.worldTime > this.currentTime)
          break;
        this.heap[0] = this.heap[this.heap.length - 1];
        this.heap.pop();
        if (this.heap.length > 0)
          this.bubbleDown(0);
        if (next.cancelled)
          continue;
        processed.push(next);
        if (next.handler) {
          next.handler({
            msgId: next.id,
            timestamp: next.worldTime,
            type: next.type,
            payload: next.payload
          });
        }
      }
      return processed;
    }
    /** Remove cancelled events lazily from the heap top before peeking. */
    _purgeCancelled() {
      while (this.heap.length > 0 && this.heap[0].cancelled) {
        this.heap[0] = this.heap[this.heap.length - 1];
        this.heap.pop();
        if (this.heap.length > 0)
          this.bubbleDown(0);
      }
    }
    /** Cancel all pending events. Returns count cancelled. */
    cancelAll() {
      let count = 0;
      for (const e of this.heap) {
        if (!e.cancelled) {
          e.cancelled = true;
          count++;
        }
      }
      return count;
    }
  };

  // workstreams/institutional-sim/dist/navigation.js
  function edgeId(fromNodeId, toNodeId) {
    return `${fromNodeId}->${toNodeId}`;
  }
  function nodePosition(graph, nodeId) {
    const node = graph.nodes.find((n) => n.nodeId === nodeId);
    return node ? node.position : null;
  }
  function euclidean(a, b) {
    const dx = a[0] - b[0];
    const dy = a[1] - b[1];
    const dz = a[2] - b[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  var EdgeConstraintManager = class {
    capacities = /* @__PURE__ */ new Map();
    occupancy = /* @__PURE__ */ new Map();
    defaultCapacity = 1;
    constructor(defaultCapacity = 1) {
      this.defaultCapacity = defaultCapacity;
    }
    setCapacity(edgeId2, capacity) {
      this.capacities.set(edgeId2, capacity);
    }
    getCapacity(edgeId2) {
      return this.capacities.get(edgeId2) ?? this.defaultCapacity;
    }
    occupancyCount(edgeId2) {
      return (this.occupancy.get(edgeId2) ?? []).length;
    }
    /** True if a capacity slot is free on the edge right now. */
    canEnter(edgeId2, worldTime) {
      return this.occupancyCount(edgeId2) < this.getCapacity(edgeId2);
    }
    /**
     * Occupy a slot on an edge for an entity starting now (traversal begins).
     * Returns false if no capacity is available (collision/contention).
     */
    enter(edgeId2, entityId, worldTime, durationMs) {
      if (!this.canEnter(edgeId2, worldTime))
        return false;
      let slots = this.occupancy.get(edgeId2);
      if (!slots) {
        slots = [];
        this.occupancy.set(edgeId2, slots);
      }
      slots.push({ entityId, availableAt: worldTime + durationMs });
      return true;
    }
    /** Release an entity's slot on an edge (traversal complete). */
    exit(edgeId2, entityId) {
      const slots = this.occupancy.get(edgeId2);
      if (!slots)
        return false;
      const before = slots.length;
      this.occupancy.set(edgeId2, slots.filter((s) => s.entityId !== entityId));
      return this.occupancy.get(edgeId2).length < before;
    }
    occupants(edgeId2) {
      return (this.occupancy.get(edgeId2) ?? []).map((s) => s.entityId);
    }
  };
  function edgeTraversable(edge, options) {
    if (!edge.traversable)
      return false;
    if (options.avoidLocked && edge.constraints && edge.constraints.includes("locked")) {
      if (!options.keys || !options.keys.has("door-key"))
        return false;
    }
    if (edge.constraints && edge.constraints.includes("clearance_required"))
      return false;
    if (edge.constraints && edge.constraints.includes("escort_required"))
      return true;
    return true;
  }
  function findPath(graph, fromNodeId, toNodeId, options = {}) {
    const start = graph.nodes.find((n) => n.nodeId === fromNodeId);
    const goal = graph.nodes.find((n) => n.nodeId === toNodeId);
    if (!start || !goal)
      return null;
    if (fromNodeId === toNodeId) {
      return { path: [fromNodeId], edges: [], distance: 0, nodes: [start] };
    }
    const goalPos = goal.position;
    const gScore = /* @__PURE__ */ new Map([[fromNodeId, 0]]);
    const cameFrom = /* @__PURE__ */ new Map();
    const closed = /* @__PURE__ */ new Set();
    const heuristic = (nodeId) => {
      const pos = nodePosition(graph, nodeId);
      return pos ? euclidean(pos, goalPos) : 0;
    };
    const open = /* @__PURE__ */ new Map();
    open.set(fromNodeId, heuristic(fromNodeId));
    while (open.size > 0) {
      let currentId = null;
      let currentF = Infinity;
      for (const [id3, f] of open) {
        if (f < currentF) {
          currentF = f;
          currentId = id3;
        }
      }
      if (currentId === null)
        break;
      open.delete(currentId);
      if (currentId === toNodeId)
        break;
      closed.add(currentId);
      const currentG = gScore.get(currentId);
      for (const edge of graph.edges.filter((e) => e.fromNodeId === currentId)) {
        if (closed.has(edge.toNodeId))
          continue;
        if (!edgeTraversable(edge, options))
          continue;
        const cost = edge.cost ?? edge.distance;
        const tentativeG = currentG + cost;
        const knownG = gScore.get(edge.toNodeId);
        if (knownG !== void 0 && tentativeG >= knownG)
          continue;
        cameFrom.set(edge.toNodeId, { nodeId: currentId, edgeId: edgeId(edge.fromNodeId, edge.toNodeId) });
        gScore.set(edge.toNodeId, tentativeG);
        open.set(edge.toNodeId, tentativeG + heuristic(edge.toNodeId));
      }
    }
    if (!cameFrom.has(toNodeId))
      return null;
    const path = [];
    const edges = [];
    let cursor = toNodeId;
    while (cursor !== null) {
      path.push(cursor);
      const link = cameFrom.get(cursor);
      if (link) {
        edges.unshift(link.edgeId);
        cursor = link.nodeId;
      } else
        cursor = null;
    }
    path.reverse();
    let distance = 0;
    for (const eid of edges) {
      const edge = graph.edges.find((e) => edgeId(e.fromNodeId, e.toNodeId) === eid);
      if (edge)
        distance += edge.cost ?? edge.distance;
    }
    const nodes = path.map((nid) => graph.nodes.find((n) => n.nodeId === nid)).filter(Boolean);
    return { path, edges, distance, nodes };
  }

  // workstreams/institutional-sim/dist/resources.js
  var ResourcePool = class {
    definition;
    available;
    allocated = /* @__PURE__ */ new Map();
    queue = [];
    ticketCounter = 0;
    constructor(definition) {
      this.definition = definition;
      this.available = definition.capacity;
    }
    get id() {
      return this.definition.id;
    }
    get capacity() {
      return this.definition.capacity;
    }
    get availableCount() {
      return this.available;
    }
    get allocatedCount() {
      return this.definition.capacity - this.available;
    }
    get queueLength() {
      return this.queue.length;
    }
    /**
     * Try to acquire `quantity` units for `entityId`. Returns an allocation
     * result; if capacity is insufficient the request is queued (queued=true).
     */
    acquire(entityId, quantity, worldTime) {
      if (quantity <= 0)
        throw new Error(`quantity must be > 0 (got ${quantity})`);
      if (quantity > this.definition.capacity) {
      }
      const ticketId = `t-${this.ticketCounter++}`;
      if (this.available >= quantity) {
        this.available -= quantity;
        this.allocated.set(entityId, (this.allocated.get(entityId) ?? 0) + quantity);
        return { granted: true, queued: false, ticketId, quantity };
      }
      this.queue.push({ ticketId, entityId, quantity, worldTime });
      return { granted: false, queued: true, ticketId, quantity };
    }
    /** Release `quantity` units previously held by `entityId`. Returns units actually released. */
    release(entityId, quantity) {
      const held = this.allocated.get(entityId) ?? 0;
      const releaseQty = Math.min(quantity, held);
      if (releaseQty === 0)
        return 0;
      const newHeld = held - releaseQty;
      if (newHeld === 0)
        this.allocated.delete(entityId);
      else
        this.allocated.set(entityId, newHeld);
      this.available += releaseQty;
      this._drainQueue();
      return releaseQty;
    }
    /** Release all units held by an entity. */
    releaseAll(entityId) {
      const held = this.allocated.get(entityId) ?? 0;
      if (held === 0)
        return 0;
      this.allocated.delete(entityId);
      this.available += held;
      this._drainQueue();
      return held;
    }
    /** Entities currently holding units from this pool. */
    holders() {
      return Array.from(this.allocated.keys());
    }
    /** Is `entityId` waiting in the queue? */
    isQueued(entityId) {
      return this.queue.some((q) => q.entityId === entityId);
    }
    _drainQueue() {
      while (this.queue.length > 0 && this.available > 0) {
        const head = this.queue[0];
        if (this.available >= head.quantity) {
          this.queue.shift();
          this.available -= head.quantity;
          this.allocated.set(head.entityId, (this.allocated.get(head.entityId) ?? 0) + head.quantity);
        } else {
          break;
        }
      }
    }
  };
  var ResourceAllocator = class {
    pools = /* @__PURE__ */ new Map();
    /** spaceId -> max staff count */
    staffCapacity = /* @__PURE__ */ new Map();
    /** spaceId -> set of staff entity ids currently present */
    staffPresent = /* @__PURE__ */ new Map();
    registerPool(definition) {
      if (this.pools.has(definition.id)) {
        throw new Error(`pool already registered: ${definition.id}`);
      }
      const pool = new ResourcePool(definition);
      this.pools.set(definition.id, pool);
      return pool;
    }
    getPool(id3) {
      return this.pools.get(id3);
    }
    poolIds() {
      return Array.from(this.pools.keys());
    }
    /** Set maximum staff allowed in a space simultaneously. */
    setStaffCapacity(spaceId, maxStaff) {
      this.staffCapacity.set(spaceId, maxStaff);
      if (!this.staffPresent.has(spaceId))
        this.staffPresent.set(spaceId, /* @__PURE__ */ new Set());
    }
    getStaffCapacity(spaceId) {
      return this.staffCapacity.get(spaceId) ?? 0;
    }
    /** Try to admit `entityId` (staff) into `spaceId`. Returns true if admitted. */
    admitStaff(spaceId, entityId) {
      const max = this.getStaffCapacity(spaceId);
      if (max <= 0)
        return false;
      const present = this.staffPresent.get(spaceId);
      if (!present)
        return false;
      if (present.has(entityId))
        return true;
      if (present.size >= max)
        return false;
      present.add(entityId);
      return true;
    }
    /** Remove `entityId` (staff) from `spaceId`. */
    leaveStaff(spaceId, entityId) {
      const present = this.staffPresent.get(spaceId);
      if (!present)
        return false;
      return present.delete(entityId);
    }
    staffPresentIn(spaceId) {
      return Array.from(this.staffPresent.get(spaceId) ?? []);
    }
  };

  // workstreams/institutional-sim/dist/branching.js
  var BranchManager = class {
    branches = /* @__PURE__ */ new Map();
    head = null;
    entityStore;
    forkCounter = 0;
    constructor(options = {}) {
      this.entityStore = options.entityStore ?? new EntityStore();
      if (options.initialBranchId) {
        this.head = options.initialBranchId;
      }
    }
    get entityStoreRef() {
      return this.entityStore;
    }
    get headBranch() {
      return this.head;
    }
    get branchesList() {
      return Array.from(this.branches.values());
    }
    /** Get a branch by id. */
    getBranch(branchId) {
      return this.branches.get(branchId);
    }
    /**
     * Fork the current branch at `worldTime` with `reason`.
     * Snapshots the EntityStore, registers the new branch, and makes it the head.
     * Returns the new branch id.
     */
    fork(worldTime, reason2, parentBranchId = null) {
      const parent = parentBranchId ?? this.head;
      const branchId = `branch-${this.forkCounter++}`;
      const snapshotId = `snap-${branchId}`;
      const snapshot = this.entityStore.createSnapshot(snapshotId, branchId, worldTime, worldTime);
      const info = {
        branchId,
        parentBranchId: parent,
        branchPoint: worldTime,
        divergenceReason: reason2,
        snapshotId,
        createdAt: worldTime
      };
      this.branches.set(branchId, info);
      this.head = branchId;
      return branchId;
    }
    /**
     * Rollback the EntityStore to the snapshot of the given branch point.
     * Sets the branch head to that branch. Returns true on success.
     */
    rollback(branchId) {
      const info = this.branches.get(branchId);
      if (!info)
        return false;
      const snapshot = this.entityStore.getSnapshot(info.snapshotId);
      if (!snapshot)
        return false;
      this.entityStore.restoreFromSnapshot(snapshot);
      this.head = branchId;
      return true;
    }
    /** Rollback to the current head branch's snapshot. */
    rollbackToHead() {
      if (!this.head)
        return false;
      return this.rollback(this.head);
    }
    /** Create a named snapshot of current state on the head branch (manual checkpoint). */
    checkpoint(worldTime, label) {
      const snapshotId = `snap-${label}-${this.forkCounter++}`;
      this.entityStore.createSnapshot(snapshotId, this.head ?? "root", worldTime, worldTime);
      return snapshotId;
    }
  };

  // workstreams/institutional-sim/dist/institutional-sim.js
  var SIM_PROVENANCE = makeProvenance("institutional-sim", "synthetic-facility", 0);
  function syntheticFacility() {
    const spaces = [
      {
        spaceId: "hub-1",
        spaceType: "hub",
        level: 1,
        geometryReference: "synthetic://hub-1",
        worldTransform: { position: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null
      },
      {
        spaceId: "corridor-a",
        spaceType: "corridor",
        level: 1,
        geometryReference: "synthetic://corridor-a",
        worldTransform: { position: [10, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null
      },
      {
        spaceId: "corridor-b",
        spaceType: "corridor",
        level: 1,
        geometryReference: "synthetic://corridor-b",
        worldTransform: { position: [20, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null
      },
      {
        spaceId: "cell-1",
        spaceType: "cell",
        level: 1,
        geometryReference: "synthetic://cell-1",
        worldTransform: { position: [30, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null
      },
      {
        spaceId: "cell-2",
        spaceType: "cell",
        level: 1,
        geometryReference: "synthetic://cell-2",
        worldTransform: { position: [40, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null
      },
      {
        spaceId: "visitor-area",
        spaceType: "room",
        level: 1,
        geometryReference: "synthetic://visitor-area",
        worldTransform: { position: [0, 20, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null
      }
    ];
    const nodes = [
      { nodeId: "n-hub", spaceId: "hub-1", position: [0, 0, 0], nodeType: "hub" },
      { nodeId: "n-cor-a", spaceId: "corridor-a", position: [10, 0, 0], nodeType: "waypoint" },
      { nodeId: "n-cor-b", spaceId: "corridor-b", position: [20, 0, 0], nodeType: "waypoint" },
      { nodeId: "n-cell-1", spaceId: "cell-1", position: [30, 0, 0], nodeType: "doorway" },
      { nodeId: "n-cell-2", spaceId: "cell-2", position: [40, 0, 0], nodeType: "doorway" },
      { nodeId: "n-visitor", spaceId: "visitor-area", position: [0, 20, 0], nodeType: "waypoint" }
    ];
    const edges = [
      { fromNodeId: "n-hub", toNodeId: "n-cor-a", distance: 10, traversable: true },
      { fromNodeId: "n-cor-a", toNodeId: "n-hub", distance: 10, traversable: true },
      { fromNodeId: "n-cor-a", toNodeId: "n-cor-b", distance: 10, traversable: true },
      { fromNodeId: "n-cor-b", toNodeId: "n-cor-a", distance: 10, traversable: true },
      { fromNodeId: "n-cor-b", toNodeId: "n-cell-1", distance: 5, traversable: true, constraints: ["locked"] },
      { fromNodeId: "n-cell-1", toNodeId: "n-cor-b", distance: 5, traversable: true, constraints: ["locked"] },
      { fromNodeId: "n-cor-b", toNodeId: "n-cell-2", distance: 5, traversable: true },
      { fromNodeId: "n-cell-2", toNodeId: "n-cor-b", distance: 5, traversable: true },
      { fromNodeId: "n-hub", toNodeId: "n-visitor", distance: 20, traversable: true },
      { fromNodeId: "n-visitor", toNodeId: "n-hub", distance: 20, traversable: true }
    ];
    return { spaces, graph: { nodes, edges } };
  }
  var WALK_SPEED_MS_PER_M = 1e3;
  var InstitutionalSim = class {
    scheduler;
    bus;
    graph;
    spaces;
    edgeConstraints;
    resources;
    branches;
    agents = /* @__PURE__ */ new Map();
    simulationId;
    worldTimeState;
    agentMoveEvents = /* @__PURE__ */ new Map();
    movementAuthority;
    /** Opt-in: delegate movement plans instead of starting a second movement clock. */
    bindMovementAuthority(handler) {
      if (this.scheduler.size)
        throw new Error("Bind spatial authority before scheduling institutional events");
      this.movementAuthority = handler;
    }
    synchronizeSpatialState(agentId, update) {
      const agent = this.agents.get(agentId);
      if (!this.movementAuthority || !agent)
        throw new Error(`No external spatial authority for ${agentId}`);
      if (update.position.length !== 3 || !update.position.every(Number.isFinite) || !Number.isFinite(update.worldTimeMs))
        throw new Error("Invalid spatial state");
      agent.entityId = update.entityId;
      agent.position = [...update.position];
      agent.currentNodeId = update.currentNodeId;
      agent.currentSpaceId = update.currentSpaceId;
      agent.targetNodeId = update.targetNodeId;
      agent.state = update.state;
      this.worldTimeState.currentTimeMs = update.worldTimeMs;
    }
    constructor(bus, options = {}) {
      this.worldTimeState = { currentTimeMs: options.startTimeMs ?? 0 };
      this.simulationId = options.simulationId ?? `sim-${this.worldTimeState.currentTimeMs}`;
      this.scheduler = options.scheduler ?? new Scheduler({ startTimeMs: this.worldTimeState.currentTimeMs });
      this.bus = bus;
      const { spaces, graph } = syntheticFacility();
      this.spaces = spaces;
      this.graph = graph;
      this.edgeConstraints = new EdgeConstraintManager(1);
      for (const edge of graph.edges) {
        if (edge.constraints && edge.constraints.includes("locked")) {
          this.edgeConstraints.setCapacity(`${edge.fromNodeId}->${edge.toNodeId}`, 1);
        }
      }
      this.resources = new ResourceAllocator();
      this._registerDefaultResources();
      this.branches = new BranchManager({
        initialBranchId: "main",
        entityStore: new EntityStore()
      });
    }
    // ---- agents ----
    registerAgent(agentId, role, startNodeId, startSpaceId) {
      const entityId = `ent-${agentId}`;
      const agent = {
        agentId,
        entityId,
        role,
        state: "idle",
        currentNodeId: startNodeId,
        currentSpaceId: startSpaceId,
        targetNodeId: null,
        keys: /* @__PURE__ */ new Set()
      };
      this.agents.set(agentId, agent);
      this._publishInstEvent("agent.registered", {
        agentId,
        role,
        startNodeId,
        startSpaceId,
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED"
      });
      return agent;
    }
    grantKey(agentId, keyId) {
      const agent = this.agents.get(agentId);
      if (!agent)
        return false;
      agent.keys.add(keyId);
      return true;
    }
    getAgent(agentId) {
      return this.agents.get(agentId);
    }
    /** Cancel any pending scheduled movement events for `agentId`. Returns count cancelled. */
    cancelPendingMove(agentId) {
      const ids = this.agentMoveEvents.get(agentId);
      if (!ids || ids.length === 0)
        return 0;
      let cancelled = 0;
      for (const id3 of ids) {
        if (this.scheduler.cancel(id3))
          cancelled++;
      }
      this.agentMoveEvents.delete(agentId);
      return cancelled;
    }
    /** Schedule an agent to move to a target node at `worldTime`. Cancels any prior overlapping move for that agent. */
    scheduleMove(agentId, targetNodeId, worldTime) {
      if (this.movementAuthority)
        return this.movementAuthority(agentId, targetNodeId, worldTime);
      const agent = this.agents.get(agentId);
      if (!agent)
        return false;
      const startNode = agent.currentNodeId;
      if (!startNode)
        return false;
      this.cancelPendingMove(agentId);
      agent.targetNodeId = targetNodeId;
      agent.state = "navigate";
      const result = findPath(this.graph, startNode, targetNodeId, {
        entityId: agentId,
        avoidLocked: true,
        keys: agent.keys
      });
      if (!result) {
        agent.state = "wait";
        this._publishInstEvent("agent.move-blocked", { agentId, startNode, targetNodeId, reason: "no-path" });
        return false;
      }
      const scheduledIds = [];
      let t = worldTime;
      for (let i = 0; i < result.edges.length; i++) {
        const edgeId2 = result.edges[i];
        const edge = this.graph.edges.find((e) => `${e.fromNodeId}->${e.toNodeId}` === edgeId2);
        if (!edge)
          continue;
        const duration = edge.distance * WALK_SPEED_MS_PER_M;
        scheduledIds.push(this.scheduler.schedule({ agentId, edgeId: edgeId2, fromNode: result.path[i], toNode: result.path[i + 1], duration }, t, "agent.traverse-edge", (env) => this._handleTraverseEdge(env.payload)));
        t += duration;
      }
      scheduledIds.push(this.scheduler.schedule({ agentId, targetNodeId, arrivedAt: t }, t, "agent.arrive", (env) => this._handleArrive(env.payload)));
      this.agentMoveEvents.set(agentId, scheduledIds);
      return true;
    }
    /** Schedule an institutional event at worldTime. */
    scheduleInstEvent(worldTime, type, payload) {
      return this.scheduler.schedule(payload, worldTime, "inst.event", (env) => {
        this._publishInstEvent(type, { ...env.payload, dataOrigin: "SIMULATED", epistemicStatus: "SIMULATED" });
      });
    }
    /** Schedule a resource acquire at worldTime. */
    scheduleAcquire(agentId, poolId, quantity, worldTime) {
      return this.scheduler.schedule({ agentId, poolId, quantity }, worldTime, "agent.acquire", (env) => {
        this._handleAcquire(env.payload);
      });
    }
    /** Schedule a resource release at worldTime. */
    scheduleRelease(agentId, poolId, quantity, worldTime) {
      return this.scheduler.schedule({ agentId, poolId, quantity }, worldTime, "agent.release", (env) => {
        this._handleRelease(env.payload);
      });
    }
    /** Fork the scenario at worldTime. */
    fork(worldTime, reason2) {
      const branchId = this.branches.fork(worldTime, reason2);
      this.bus.publish(EventType.SCENARIO_FORK, {
        branchId,
        parentBranchId: this.branches.getBranch(branchId)?.parentBranchId ?? null,
        branchPoint: worldTime,
        reason: reason2,
        simulationId: this.simulationId,
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED"
      }, Workstream.INSTITUTIONAL_SIM);
      return branchId;
    }
    /** Rollback to a branch point. */
    rollback(branchId) {
      const ok = this.branches.rollback(branchId);
      if (ok) {
        this._publishInstEvent("scenario.rollback", { branchId, dataOrigin: "SIMULATED", epistemicStatus: "SIMULATED" });
      }
      return ok;
    }
    /** Step the simulation by deltaMs. Returns processed events. */
    step(deltaMs) {
      if (this.movementAuthority)
        throw new Error("External people runtime owns the shared scheduler clock");
      const processed = this.scheduler.step(deltaMs);
      this.worldTimeState.currentTimeMs = this.scheduler.time;
      return { processed: processed.length, worldTime: this.worldTimeState.currentTimeMs };
    }
    get worldTime() {
      return this.movementAuthority ? this.scheduler.time : this.worldTimeState.currentTimeMs;
    }
    // ---- internal handlers ----
    _handleTraverseEdge(payload) {
      const agent = this.agents.get(payload.agentId);
      if (!agent)
        return;
      const edgeId2 = payload.edgeId;
      const entered = this.edgeConstraints.enter(edgeId2, payload.agentId, this.worldTime, payload.duration);
      if (!entered) {
        this._publishInstEvent("agent.collision", {
          agentId: payload.agentId,
          edgeId: edgeId2,
          reason: "edge-occupied",
          dataOrigin: "SIMULATED",
          epistemicStatus: "SIMULATED"
        });
        agent.state = "wait";
        return;
      }
      agent.state = "navigate";
      agent.currentNodeId = payload.toNode;
      const destNode = this.graph.nodes.find((n) => n.nodeId === payload.toNode);
      if (destNode)
        agent.currentSpaceId = destNode.spaceId;
      this.edgeConstraints.exit(edgeId2, payload.agentId);
      this._publishInstEvent("agent.edge-traversed", {
        agentId: payload.agentId,
        edgeId: edgeId2,
        fromNode: payload.fromNode,
        toNode: payload.toNode,
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED"
      });
    }
    _handleArrive(payload) {
      const agent = this.agents.get(payload.agentId);
      if (!agent)
        return;
      agent.currentNodeId = payload.targetNodeId;
      const node = this.graph.nodes.find((n) => n.nodeId === payload.targetNodeId);
      if (node)
        agent.currentSpaceId = node.spaceId;
      agent.targetNodeId = null;
      agent.state = "idle";
      this.agentMoveEvents.delete(payload.agentId);
      this._publishInstEvent("agent.arrived", {
        agentId: payload.agentId,
        nodeId: payload.targetNodeId,
        spaceId: agent.currentSpaceId,
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED"
      });
    }
    _handleAcquire(payload) {
      const pool = this.resources.getPool(payload.poolId);
      let granted = false;
      let queued = false;
      if (pool) {
        const result = pool.acquire(payload.agentId, payload.quantity, this.worldTime);
        granted = result.granted;
        queued = result.queued;
      }
      this.bus.publish(EventType.RESOURCE_ALLOCATE, {
        agentId: payload.agentId,
        poolId: payload.poolId,
        quantity: payload.quantity,
        granted,
        queued,
        worldTime: this.worldTime,
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED"
      }, Workstream.INSTITUTIONAL_SIM);
    }
    _handleRelease(payload) {
      const pool = this.resources.getPool(payload.poolId);
      let released = 0;
      if (pool)
        released = pool.release(payload.agentId, payload.quantity);
      this.bus.publish(EventType.RESOURCE_ALLOCATE, {
        agentId: payload.agentId,
        poolId: payload.poolId,
        quantity: payload.quantity,
        released,
        worldTime: this.worldTime,
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED"
      }, Workstream.INSTITUTIONAL_SIM);
    }
    _publishInstEvent(type, payload) {
      return this.bus.publish(EventType.INST_EVENT, payload, Workstream.INSTITUTIONAL_SIM);
    }
    _registerDefaultResources() {
      this.resources.registerPool({ id: "master-keys", name: "Master keys", capacity: 2 });
      this.resources.registerPool({ id: "radios", name: "Radios", capacity: 4 });
      this.resources.registerPool({ id: "cuffs", name: "Handcuffs", capacity: 6 });
      this.resources.setStaffCapacity("hub-1", 3);
      this.resources.setStaffCapacity("corridor-a", 2);
      this.resources.setStaffCapacity("corridor-b", 2);
      this.resources.setStaffCapacity("cell-1", 1);
      this.resources.setStaffCapacity("cell-2", 1);
      this.resources.setStaffCapacity("visitor-area", 4);
    }
  };

  // workstreams/npc-engine/dist/npc-engine.js
  var NPC_CONFIG = {
    navigateSpeed: 1.5,
    reachThreshold: 0.5,
    idleDwellMs: 3e3,
    waitDurationMs: 4e3,
    patrolDwellMs: 2e3,
    collisionRadius: 0.7,
    perceptionRange: 15,
    perceptionFovDegrees: 360
  };
  function createEcsWorld() {
    return {
      positions: /* @__PURE__ */ new Map(),
      velocities: /* @__PURE__ */ new Map(),
      states: /* @__PURE__ */ new Map(),
      behaviours: /* @__PURE__ */ new Map(),
      targets: /* @__PURE__ */ new Map(),
      collisions: /* @__PURE__ */ new Map(),
      tracks: /* @__PURE__ */ new Map(),
      perceptions: /* @__PURE__ */ new Map(),
      externallyPositioned: /* @__PURE__ */ new Set()
    };
  }
  var NPC_DATA_ORIGIN = "SIMULATED";
  var NPC_EPISTEMIC_STATUS = "SIMULATED";
  function makeNpcProvenance(sourceId, captureTime) {
    return { sourceId, sourceType: "npc-engine", captureTime, chain: [sourceId] };
  }
  function npcProvenance(worldTimeMs) {
    return makeNpcProvenance("npc-engine", worldTimeMs);
  }
  function makeEnvelope(worldTimeMs, seq, type, payload) {
    return {
      msgId: `npc-${worldTimeMs}-${seq}`,
      timestamp: worldTimeMs,
      sender: Workstream.NPC,
      recipient: Workstream.NPC,
      type,
      payload,
      traceId: void 0
    };
  }
  function vec3add(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }
  function vec3scale(v, s) {
    return [v[0] * s, v[1] * s, v[2] * s];
  }
  function vec3sub(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }
  function vec3len(v) {
    return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
  }
  function vec3dist(a, b) {
    return vec3len(vec3sub(a, b));
  }
  function aabbOverlap(aPos, aBounds, bPos, bBounds) {
    const ac = vec3add(aPos, aBounds.center);
    const bc = vec3add(bPos, bBounds.center);
    const ax = aBounds.halfExtents[0];
    const ay = aBounds.halfExtents[1];
    const az = aBounds.halfExtents[2];
    const bx = bBounds.halfExtents[0];
    const by = bBounds.halfExtents[1];
    const bz = bBounds.halfExtents[2];
    return Math.abs(ac[0] - bc[0]) <= ax + bx && Math.abs(ac[1] - bc[1]) <= ay + by && Math.abs(ac[2] - bc[2]) <= az + bz;
  }
  function makeTransform(position2) {
    return {
      position: [...position2],
      rotation: [0, 0, 0, 1],
      scale: [1, 1, 1]
    };
  }
  function createNpcEngine(opts) {
    const perceptionIntervalMs = opts.perceptionIntervalMs ?? 0;
    if (!Number.isFinite(perceptionIntervalMs) || perceptionIntervalMs < 0)
      throw new Error("Invalid perception interval");
    let lastPerceptionAt = -Infinity;
    const eventBus = opts.eventBus;
    const navGraph = opts.navGraph ?? null;
    const ecs = createEcsWorld();
    const entityStore = new EntityStore();
    let lastWorldTimeMs = 0;
    const agentToEntity = /* @__PURE__ */ new Map();
    const entityToAgent = /* @__PURE__ */ new Map();
    function movementSystem(worldTimeMs, deltaMs, events, seq) {
      const dtSec = deltaMs / 1e3;
      for (const [entityId, position2] of ecs.positions) {
        const velocity = ecs.velocities.get(entityId);
        if (!velocity)
          continue;
        if (ecs.externallyPositioned.has(entityId)) {
          const agentId2 = entityToAgent.get(entityId);
          if (agentId2) {
            events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.ENTITY_MOVE, {
              agentId: agentId2,
              position: [...position2.value],
              nodeId: ecs.targets.get(entityId)?.nodeId ?? null,
              currentNodeId: entityStore.getAgent(agentId2)?.currentNodeId ?? null,
              currentSpaceId: entityStore.getAgent(agentId2)?.currentSpaceId ?? null,
              targetNodeId: entityStore.getAgent(agentId2)?.targetNodeId ?? null
            }));
          }
          continue;
        }
        const displacement = vec3scale(velocity.value, dtSec);
        const newPos = vec3add(position2.value, displacement);
        ecs.positions.set(entityId, {
          value: newPos,
          updatedAt: worldTimeMs
        });
        const agentId = entityToAgent.get(entityId);
        if (agentId) {
          events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.ENTITY_MOVE, {
            agentId,
            position: newPos,
            nodeId: ecs.targets.get(entityId)?.nodeId ?? null
          }));
        }
      }
    }
    function behaviourSystem(worldTimeMs, events, seq) {
      for (const [entityId, stateComp] of ecs.states) {
        if (ecs.externallyPositioned.has(entityId))
          continue;
        const agentId = entityToAgent.get(entityId);
        if (!agentId)
          continue;
        const state = stateComp.state;
        const dwell = worldTimeMs - stateComp.enteredAt;
        const target = ecs.targets.get(entityId);
        let nextState = null;
        let decision = null;
        switch (state) {
          case "idle":
            if (dwell >= NPC_CONFIG.idleDwellMs) {
              nextState = "patrol";
              decision = "idle.expired -> patrol";
            }
            break;
          case "patrol":
            if (dwell >= NPC_CONFIG.patrolDwellMs && target?.nodeId) {
              nextState = "navigate";
              decision = "patrol.dwell -> navigate";
            }
            break;
          case "navigate":
            if (target && target.reachedAt !== null) {
              nextState = "wait";
              decision = "navigate.reached -> wait";
            }
            break;
          case "wait":
            if (dwell >= NPC_CONFIG.waitDurationMs) {
              nextState = "patrol";
              decision = "wait.expired -> patrol";
            }
            break;
          case "investigate":
            if (dwell >= NPC_CONFIG.waitDurationMs) {
              nextState = "patrol";
              decision = "investigate.complete -> patrol";
            }
            break;
          case "act":
          case "incapacitated":
            break;
        }
        if (nextState && nextState !== state) {
          const prev = state;
          ecs.states.set(entityId, {
            state: nextState,
            enteredAt: worldTimeMs,
            previousState: prev
          });
          const agent = entityStore.getAgent(agentId);
          if (agent) {
            entityStore.setAgent({
              ...agent,
              state: nextState,
              lastUpdate: worldTimeMs,
              provenance: npcProvenance(worldTimeMs)
            });
          }
          events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.NPC_DECISION, {
            agentId,
            behaviour: ecs.behaviours.get(entityId)?.behaviourId ?? "",
            decision: decision ?? "",
            confidence: 1
          }));
          events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.NPC_ACTION, {
            agentId,
            action: `state.${prev}.to.${nextState}`,
            timestamp: worldTimeMs
          }));
        }
      }
    }
    function navigationSystem(worldTimeMs, deltaMs, events, seq) {
      for (const [entityId, target] of ecs.targets) {
        if (ecs.externallyPositioned.has(entityId))
          continue;
        const stateComp = ecs.states.get(entityId);
        const position2 = ecs.positions.get(entityId);
        const velocity = ecs.velocities.get(entityId);
        if (!stateComp || !position2 || !velocity)
          continue;
        if (stateComp.state !== "navigate")
          continue;
        if (!target.position)
          continue;
        const dir = vec3sub(target.position, position2.value);
        const dist = vec3len(dir);
        if (dist <= NPC_CONFIG.navigateSpeed * deltaMs / 1e3) {
          ecs.positions.set(entityId, { value: [...target.position], updatedAt: worldTimeMs });
          const agentId = entityToAgent.get(entityId);
          const agent = agentId ? entityStore.getAgent(agentId) : null;
          const node = navGraph?.nodes.find((n) => n.nodeId === target.nodeId);
          if (agent && node)
            entityStore.setAgent({
              ...agent,
              currentNodeId: node.nodeId,
              currentSpaceId: node.spaceId,
              targetNodeId: null,
              lastUpdate: worldTimeMs
            });
          ecs.targets.set(entityId, {
            ...target,
            position: null,
            reachedAt: worldTimeMs
          });
          ecs.velocities.set(entityId, {
            value: [0, 0, 0],
            updatedAt: worldTimeMs
          });
          const reachedAgentId = entityToAgent.get(entityId);
          if (reachedAgentId) {
            const agentRec = entityStore.getAgent(reachedAgentId);
            if (agentRec) {
              const reachedNode = navGraph?.nodes.find((n) => n.nodeId === target.nodeId);
              entityStore.setAgent({
                ...agentRec,
                currentNodeId: target.nodeId ?? agentRec.currentNodeId,
                currentSpaceId: reachedNode?.spaceId ?? agentRec.currentSpaceId,
                targetNodeId: null,
                lastUpdate: worldTimeMs,
                provenance: npcProvenance(worldTimeMs)
              });
            }
          }
          events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.NPC_ACTION, {
            agentId: reachedAgentId ?? "",
            action: "navigation.target.reached",
            targetNodeId: target.nodeId,
            timestamp: worldTimeMs
          }));
        } else {
          const heading = vec3scale(dir, NPC_CONFIG.navigateSpeed / dist);
          ecs.velocities.set(entityId, {
            value: heading,
            updatedAt: worldTimeMs
          });
        }
      }
    }
    function collisionSystem(worldTimeMs, events, seq) {
      const ids = Array.from(ecs.collisions.keys());
      for (let i = 0; i < ids.length; i++) {
        const aId = ids[i];
        const aPos = ecs.positions.get(aId);
        const aBounds = ecs.collisions.get(aId);
        if (!aPos || !aBounds)
          continue;
        for (let j = i + 1; j < ids.length; j++) {
          const bId = ids[j];
          const bPos = ecs.positions.get(bId);
          const bBounds = ecs.collisions.get(bId);
          if (!bPos || !bBounds)
            continue;
          if (aabbOverlap(aPos.value, aBounds, bPos.value, bBounds)) {
            events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.NPC_COLLISION, {
              agentA: entityToAgent.get(aId) ?? "",
              agentB: entityToAgent.get(bId) ?? "",
              entityA: aId,
              entityB: bId,
              position: aPos.value,
              timestamp: worldTimeMs
            }));
          }
        }
      }
    }
    function perceptionSystem(worldTimeMs, events, seq) {
      const perceiverIds = Array.from(ecs.perceptions.keys());
      const allIds = Array.from(ecs.positions.keys());
      for (const observerId of perceiverIds) {
        const perception = ecs.perceptions.get(observerId);
        const observerPos = ecs.positions.get(observerId);
        const observerState = ecs.states.get(observerId);
        if (!perception || !observerPos || !observerState)
          continue;
        for (const subjectId2 of allIds) {
          if (subjectId2 === observerId)
            continue;
          const subjectPos = ecs.positions.get(subjectId2);
          if (!subjectPos)
            continue;
          const dist = vec3dist(observerPos.value, subjectPos.value);
          if (dist > perception.rangeMeters)
            continue;
          const detectionId = `det-${worldTimeMs}-${seq.value}`;
          ecs.perceptions.set(observerId, {
            ...perception,
            lastScanAt: worldTimeMs
          });
          const track = ecs.tracks.get(observerId);
          if (track) {
            track.detections.push(worldTimeMs);
            track.endTime = worldTimeMs;
          }
          events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.DETECTION_MADE, {
            detectionId,
            observerId,
            observerAgentId: entityToAgent.get(observerId) ?? "",
            subjectId: subjectId2,
            subjectAgentId: entityToAgent.get(subjectId2) ?? "",
            distanceMeters: dist,
            position: subjectPos.value,
            confidence: 1 - dist / perception.rangeMeters,
            dataOrigin: NPC_DATA_ORIGIN,
            epistemicStatus: NPC_EPISTEMIC_STATUS,
            timestamp: worldTimeMs
          }));
          if (!ecs.externallyPositioned.has(observerId) && (observerState.state === "patrol" || observerState.state === "idle")) {
            ecs.states.set(observerId, {
              state: "investigate",
              enteredAt: worldTimeMs,
              previousState: observerState.state
            });
            const agentId = entityToAgent.get(observerId);
            if (agentId) {
              const agent = entityStore.getAgent(agentId);
              if (agent) {
                entityStore.setAgent({
                  ...agent,
                  state: "investigate",
                  lastUpdate: worldTimeMs,
                  provenance: npcProvenance(worldTimeMs)
                });
              }
              events.push(makeEnvelope(worldTimeMs, seq.value++, EventType.NPC_DECISION, {
                agentId,
                behaviour: ecs.behaviours.get(observerId)?.behaviourId ?? "",
                decision: "perception.detect -> investigate",
                confidence: 1 - dist / perception.rangeMeters
              }));
            }
          }
        }
      }
    }
    function step(worldTimeMs, deltaMs, worldState) {
      const events = [];
      const seq = { value: 0 };
      lastWorldTimeMs = worldTimeMs;
      const activeNavGraph = navGraph ?? worldState.sceneManifest.navigation ?? null;
      navigationSystem(worldTimeMs, deltaMs, events, seq);
      behaviourSystem(worldTimeMs, events, seq);
      movementSystem(worldTimeMs, deltaMs, events, seq);
      collisionSystem(worldTimeMs, events, seq);
      if (worldTimeMs - lastPerceptionAt >= perceptionIntervalMs) {
        perceptionSystem(worldTimeMs, events, seq);
        lastPerceptionAt = worldTimeMs;
      }
      const updatedEntities = new Map(worldState.entities);
      for (const [entityId, position2] of ecs.positions) {
        const agentId = entityToAgent.get(entityId);
        const canonicalEntityId = agentId ? worldState.agents.get(agentId)?.entityId ?? entityId : entityId;
        const existing = worldState.entities.get(canonicalEntityId) ?? worldState.entities.get(entityId);
        if (existing) {
          updatedEntities.set(canonicalEntityId, {
            ...existing,
            worldTransform: makeTransform(position2.value)
          });
        }
      }
      const updatedWorldState = {
        ...worldState,
        entities: updatedEntities
      };
      for (const evt of events) {
        eventBus.publish(evt.type, evt.payload, evt.sender, evt.recipient, evt.traceId);
      }
      return { worldState: updatedWorldState, events };
    }
    function spawnNpc(options) {
      const { agentId, role, position: position2, spaceId, behaviourId = "default-patrol" } = options;
      const entityId = options.entityId ?? `npc-entity-${agentId}`;
      if (!agentId.trim() || !entityId.trim() || agentToEntity.has(agentId) || entityToAgent.has(entityId))
        throw new Error("NPC identity must be unique and non-empty");
      if (position2.length !== 3 || !position2.every(Number.isFinite))
        throw new Error("NPC position must be finite");
      const now = 0;
      const agentRecord = {
        agentId,
        entityId,
        role,
        state: "idle",
        currentSpaceId: spaceId,
        currentNodeId: null,
        targetNodeId: null,
        path: [],
        behaviour: behaviourId,
        resourceAllocation: {},
        lastUpdate: now,
        provenance: npcProvenance(now)
      };
      entityStore.setAgent(agentRecord);
      ecs.positions.set(entityId, { value: [...position2], updatedAt: now });
      ecs.velocities.set(entityId, { value: [0, 0, 0], updatedAt: now });
      ecs.states.set(entityId, {
        state: "idle",
        enteredAt: now,
        previousState: null
      });
      ecs.behaviours.set(entityId, {
        behaviourId,
        version: "1.0.0"
      });
      ecs.targets.set(entityId, { nodeId: null, position: null, reachedAt: null });
      ecs.collisions.set(entityId, {
        center: [0, 0, 0],
        halfExtents: [
          NPC_CONFIG.collisionRadius,
          NPC_CONFIG.collisionRadius,
          NPC_CONFIG.collisionRadius
        ]
      });
      ecs.tracks.set(entityId, {
        trackId: `track-${agentId}`,
        subject: entityId,
        detections: [],
        startTime: now,
        endTime: now
      });
      ecs.perceptions.set(entityId, {
        rangeMeters: NPC_CONFIG.perceptionRange,
        fieldOfViewDegrees: NPC_CONFIG.perceptionFovDegrees,
        lastScanAt: now
      });
      agentToEntity.set(agentId, entityId);
      entityToAgent.set(entityId, agentId);
      eventBus.publish(EventType.ENTITY_SPAWN, { agent: agentRecord, transform: { position: position2, rotation: [0, 0, 0, 1] } }, Workstream.NPC);
      return agentId;
    }
    function setSpatialState(agentId, update) {
      const entityId = agentToEntity.get(agentId);
      if (!entityId)
        throw new Error(`Unknown NPC identity ${agentId}`);
      const vectorIsValid = (value) => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
      if (!vectorIsValid(update.position))
        throw new Error("NPC position must be a finite 3D vector");
      if (!update.spaceId)
        throw new Error("NPC spatial state requires a semantic spaceId");
      if (!Number.isFinite(update.worldTimeMs) || update.worldTimeMs < 0)
        throw new Error("NPC spatial state requires a non-negative worldTimeMs");
      const hasTargetNode = update.targetNodeId !== null;
      const hasTargetPosition = update.targetPosition !== null;
      if (hasTargetNode !== hasTargetPosition)
        throw new Error("NPC navigation target requires both targetNodeId and targetPosition");
      if (hasTargetNode && !update.targetNodeId?.trim())
        throw new Error("NPC targetNodeId must be a non-empty semantic identifier");
      if (hasTargetPosition && !vectorIsValid(update.targetPosition))
        throw new Error("NPC targetPosition must be a finite 3D vector");
      if (update.state === "navigate" && !hasTargetNode)
        throw new Error("Navigating NPC state requires a non-null navigation target");
      if (update.positionAuthority && update.positionAuthority !== "engine" && update.positionAuthority !== "external") {
        throw new Error("positionAuthority must be engine or external");
      }
      lastWorldTimeMs = update.worldTimeMs;
      ecs.positions.set(entityId, { value: [...update.position], updatedAt: update.worldTimeMs });
      ecs.velocities.set(entityId, { value: [0, 0, 0], updatedAt: update.worldTimeMs });
      ecs.targets.set(entityId, {
        nodeId: update.targetNodeId,
        position: update.targetPosition ? [...update.targetPosition] : null,
        reachedAt: null
      });
      ecs.states.set(entityId, {
        state: update.state,
        enteredAt: update.worldTimeMs,
        previousState: null
      });
      if (update.positionAuthority === "external")
        ecs.externallyPositioned.add(entityId);
      else
        ecs.externallyPositioned.delete(entityId);
      const agent = entityStore.getAgent(agentId);
      if (agent) {
        entityStore.setAgent({
          ...agent,
          state: update.state,
          currentSpaceId: update.spaceId,
          currentNodeId: update.currentNodeId,
          targetNodeId: update.targetNodeId,
          path: [...update.path ?? []],
          lastUpdate: update.worldTimeMs,
          provenance: npcProvenance(update.worldTimeMs)
        });
      }
    }
    function getNpcState(agentId) {
      const entityId = agentToEntity.get(agentId);
      if (!entityId)
        return null;
      const position2 = ecs.positions.get(entityId);
      const stateComp = ecs.states.get(entityId);
      const target = ecs.targets.get(entityId);
      const agent = entityStore.getAgent(agentId);
      if (!position2 || !stateComp || !agent)
        return null;
      return {
        agentId,
        entityId,
        role: agent.role,
        state: stateComp.state,
        position: [...position2.value],
        currentSpaceId: agent.currentSpaceId,
        currentNodeId: agent.currentNodeId,
        targetNodeId: agent.targetNodeId
      };
    }
    function listAgents() {
      return Array.from(agentToEntity.keys());
    }
    const assignDestination = (agentId, nodeId, worldTimeMs) => {
      const entityId = agentToEntity.get(agentId);
      if (!entityId)
        return false;
      const graph = navGraph;
      if (!graph)
        return false;
      const node = graph.nodes.find((n) => n.nodeId === nodeId);
      if (!node)
        return false;
      ecs.targets.set(entityId, {
        nodeId,
        position: [...node.position],
        reachedAt: null
      });
      ecs.externallyPositioned.delete(entityId);
      const agent = entityStore.getAgent(agentId);
      const assignmentTime = worldTimeMs !== void 0 && Number.isFinite(worldTimeMs) ? worldTimeMs : ecs.positions.get(entityId)?.updatedAt ?? lastWorldTimeMs;
      if (agent) {
        entityStore.setAgent({
          ...agent,
          targetNodeId: nodeId,
          state: "navigate",
          lastUpdate: assignmentTime,
          provenance: npcProvenance(assignmentTime)
        });
      }
      const stateComp = ecs.states.get(entityId);
      if (stateComp) {
        ecs.states.set(entityId, {
          ...stateComp,
          state: "navigate",
          enteredAt: assignmentTime,
          previousState: stateComp.state
        });
      }
      return true;
    };
    return {
      config: NPC_CONFIG,
      eventBus,
      step,
      spawnNpc,
      setSpatialState,
      assignDestination,
      getNpcState,
      listAgents
    };
  }

  // workstreams/population-runtime/dist/px18-data.mjs
  function makeProvenance2(sourceId, sourceType, captureTime) {
    return { sourceId, sourceType, captureTime, chain: [sourceId] };
  }
  var Workstream2;
  (function(Workstream22) {
    Workstream22["NPC"] = "npc";
    Workstream22["INSTITUTIONAL_SIM"] = "institutional-sim";
    Workstream22["PERCEPTION_ALPHA"] = "perception-alpha";
    Workstream22["MAPANYTHING"] = "mapanything";
    Workstream22["G5_VISIBILITY"] = "g5-visibility";
    Workstream22["WORLD_CORE"] = "world-core";
    Workstream22["ABDUCTION"] = "abduction";
    Workstream22["ARE001"] = "are-001";
    Workstream22["SCIENTIFIC"] = "scientific";
    Workstream22["ASSET"] = "asset";
    Workstream22["SPATIAL_ACCEL"] = "spatial-accel";
  })(Workstream2 || (Workstream2 = {}));
  var EventType2;
  (function(EventType22) {
    EventType22["WORLD_TICK"] = "world.tick";
    EventType22["WORLD_SEEK"] = "world.seek";
    EventType22["KNOWLEDGE_ADVANCE"] = "knowledge.advance";
    EventType22["ENTITY_SPAWN"] = "entity.spawn";
    EventType22["ENTITY_MOVE"] = "entity.move";
    EventType22["ENTITY_STATE_CHANGE"] = "entity.state.change";
    EventType22["ENTITY_DESPAWN"] = "entity.despawn";
    EventType22["NPC_DECISION"] = "npc.decision";
    EventType22["NPC_ACTION"] = "npc.action";
    EventType22["NPC_RESOURCE_ALLOCATE"] = "npc.resource.allocate";
    EventType22["NPC_PATH_REQUEST"] = "npc.path.request";
    EventType22["NPC_PATH_RESULT"] = "npc.path.result";
    EventType22["NPC_COLLISION"] = "npc.collision";
    EventType22["INST_EVENT"] = "institution.event";
    EventType22["RESOURCE_ALLOCATE"] = "resource.allocate";
    EventType22["SCENARIO_FORK"] = "scenario.fork";
    EventType22["OBSERVATION_RECEIVED"] = "observation.received";
    EventType22["DETECTION_MADE"] = "detection.made";
    EventType22["CLAIM_EVALUATED"] = "claim.evaluated";
    EventType22["VISIBILITY_QUERY"] = "visibility.query";
    EventType22["VISIBILITY_RESULT"] = "visibility.result";
    EventType22["SNAPSHOT_CREATE"] = "snapshot.create";
    EventType22["SNAPSHOT_RESTORE"] = "snapshot.restore";
  })(EventType2 || (EventType2 = {}));
  var idTransform = (x = 0, y = 0, z = 0) => ({
    position: [x, y, z],
    rotation: [0, 0, 0, 1],
    scale: [1, 1, 1]
  });
  var PROV_SYNTH = makeProvenance2("paeio-institutional-world", "synthetic-module-generator", 0);
  var WANDSWORTH_SPACES = [
    {
      spaceId: "hub-atrium",
      spaceType: "hub",
      level: 1,
      geometryReference: "synthetic://modular-wing-v1/hub-atrium",
      worldTransform: idTransform(0, 0, 0.5),
      spatialAccuracy: null,
      metadata: { label: "Wing A Atrium & Control", areaSqm: 130, dimensions: [13, 3.6, 10], capacity: 12 }
    },
    {
      spaceId: "corridor-north",
      spaceType: "corridor",
      level: 1,
      geometryReference: "synthetic://modular-wing-v1/corridor-north",
      worldTransform: idTransform(0, 0, -17.5),
      spatialAccuracy: null,
      metadata: { label: "North Security Corridor", areaSqm: 104, dimensions: [4, 3.2, 26], capacity: 6 }
    },
    {
      spaceId: "bay-triage",
      spaceType: "facility",
      level: 1,
      geometryReference: "synthetic://modular-wing-v1/bay-triage",
      worldTransform: idTransform(-4.5, 0, -25.5),
      spatialAccuracy: null,
      metadata: { label: "Healthcare & Triage Bay", areaSqm: 120, dimensions: [5, 3.4, 24], capacity: 6 }
    },
    {
      spaceId: "cell-block-a",
      spaceType: "cell",
      level: 1,
      geometryReference: "synthetic://modular-wing-v1/cell-block-a",
      worldTransform: idTransform(4.5, 0, -17.5),
      spatialAccuracy: null,
      metadata: { label: "Residential Wing A (Cells A1\u2013A4)", areaSqm: 120, dimensions: [5, 3.4, 24], capacity: 10 }
    },
    {
      spaceId: "visitor-hall",
      spaceType: "room",
      level: 1,
      geometryReference: "synthetic://modular-wing-v1/visitor-hall",
      worldTransform: idTransform(0, 0, 9.5),
      spatialAccuracy: null,
      metadata: { label: "Reception & Legal Visits", areaSqm: 104, dimensions: [13, 3.6, 8], capacity: 16 }
    }
  ];
  var WANDSWORTH_NODES = [
    { nodeId: "n-atrium", spaceId: "hub-atrium", position: [0, 0, 0], nodeType: "hub", metadata: { label: "Atrium Control" } },
    { nodeId: "n-cor-n", spaceId: "corridor-north", position: [0, 0, -17.5], nodeType: "doorway", metadata: { label: "North Gate" } },
    { nodeId: "n-triage", spaceId: "bay-triage", position: [-2.6, 0, -30], nodeType: "entry", metadata: { label: "Triage Desk" } },
    { nodeId: "n-cell-a", spaceId: "cell-block-a", position: [2.6, 0, -14], nodeType: "entry", metadata: { label: "Wing A Landing" } },
    { nodeId: "n-visitor", spaceId: "visitor-hall", position: [0, 0, 12.5], nodeType: "exit", metadata: { label: "Visitor Check-in" } }
  ];
  var WANDSWORTH_EDGES = [
    { fromNodeId: "n-atrium", toNodeId: "n-cor-n", distance: 17.5, traversable: true },
    { fromNodeId: "n-cor-n", toNodeId: "n-atrium", distance: 17.5, traversable: true },
    { fromNodeId: "n-cor-n", toNodeId: "n-triage", distance: 12.8, traversable: true, constraints: ["door-key"] },
    { fromNodeId: "n-triage", toNodeId: "n-cor-n", distance: 12.8, traversable: true },
    { fromNodeId: "n-cor-n", toNodeId: "n-cell-a", distance: 4.4, traversable: true },
    { fromNodeId: "n-cell-a", toNodeId: "n-cor-n", distance: 4.4, traversable: true },
    { fromNodeId: "n-atrium", toNodeId: "n-visitor", distance: 12.5, traversable: true },
    { fromNodeId: "n-visitor", toNodeId: "n-atrium", distance: 12.5, traversable: true }
  ];
  var WANDSWORTH_SENSORS = [
    {
      sensorId: "cam-atrium-01",
      sensorType: "camera",
      spaceId: "hub-atrium",
      position: [5.2, 3.1, -4.2],
      modality: { type: "visual", parameters: { bearingDeg: 225, fovDeg: 90 } },
      coverage: { fieldOfView: { fovDeg: 90, bearingDeg: 225 }, range: 14, occlusionZones: ["pillar-atrium-w"] },
      quality: { resolution: "1920x1080", frameRate: 25, signalToNoise: 0.92, calibrationStatus: "calibrated" },
      uncertainty: { spatialErrorM: 0.25 },
      provenance: makeProvenance2("cam-atrium-01", "cctv-synthetic-sensor", 0)
    },
    {
      sensorId: "cam-corridor-n",
      sensorType: "camera",
      spaceId: "corridor-north",
      position: [1.6, 2.9, -6],
      modality: { type: "visual", parameters: { bearingDeg: 180, fovDeg: 70 } },
      coverage: { fieldOfView: { fovDeg: 70, bearingDeg: 180 }, range: 12, occlusionZones: ["blindspot-triage-turn"] },
      quality: { resolution: "1280x720", frameRate: 15, signalToNoise: 0.78, calibrationStatus: "degraded" },
      uncertainty: { spatialErrorM: 0.45, receiptLagMs: 1e4 },
      provenance: makeProvenance2("cam-corridor-n", "cctv-synthetic-sensor", 0)
    },
    {
      sensorId: "door-contact-n1",
      sensorType: "door_contact",
      spaceId: "corridor-north",
      position: [0, 2.1, -5.2],
      modality: { type: "contact", parameters: { stateOnly: true } },
      coverage: { fieldOfView: { point: true }, range: 0.5, occlusionZones: [] },
      quality: { resolution: "binary", frameRate: 1, signalToNoise: 1, calibrationStatus: "calibrated" },
      uncertainty: { identityEstablished: false, directionEstablished: false },
      provenance: makeProvenance2("door-contact-n1", "access-control-synthetic", 0)
    }
  ];
  var INSTITUTIONS = [
    {
      institutionId: "inst-high-down",
      name: "HMP High Down",
      shortName: "HMP High Down",
      category: "Category B/C Men's Prison",
      address: "Highdown Lane, Sutton, Surrey SM2 5PJ, UK",
      wgs84Anchor: { latitude: 51.3379, longitude: -0.1907, altitude: 35, headingDegrees: 0 },
      architectureOrigin: "SYNTHETIC",
      architectureNote: "Explicitly fictional v2 custodial interior; does not reproduce actual HMP High Down interiors or security layouts.",
      spaces: WANDSWORTH_SPACES.map((s) => ({
        ...s,
        geometryReference: s.geometryReference.replace("modular-wing-v1", "highdown-v2"),
        metadata: {
          ...s.metadata,
          label: s.metadata?.label.replace("Wing A", "High Down")
        }
      })),
      navigation: { nodes: WANDSWORTH_NODES, edges: WANDSWORTH_EDGES },
      sensors: WANDSWORTH_SENSORS
    },
    {
      institutionId: "inst-wandsworth",
      name: "HMP Wandsworth \u2014 Wing A Operational Model",
      shortName: "HMP Wandsworth",
      category: "Custodial Institution (Public GIS + Synthetic Interior)",
      address: "Heathfield Rd, London SW18 3HS, UK",
      wgs84Anchor: { latitude: 51.4487, longitude: -0.1815, altitude: 18, headingDegrees: 0 },
      architectureOrigin: "SYNTHETIC",
      architectureNote: "Authorised interior CAD unavailable; modular synthetic wing architecture active.",
      spaces: WANDSWORTH_SPACES,
      navigation: { nodes: WANDSWORTH_NODES, edges: WANDSWORTH_EDGES },
      sensors: WANDSWORTH_SENSORS
    },
    {
      institutionId: "inst-st-thomas",
      name: "St Thomas' Hospital \u2014 Urgent Care Annex",
      shortName: "St Thomas' Annex",
      category: "Acute Healthcare Facility (Public GIS + Synthetic Interior)",
      address: "Westminster Bridge Rd, London SE1 7EH, UK",
      wgs84Anchor: { latitude: 51.498, longitude: -0.118, altitude: 8, headingDegrees: 15 },
      architectureOrigin: "SYNTHETIC",
      architectureNote: "Authorised interior CAD unavailable; modular synthetic clinical wing active.",
      spaces: WANDSWORTH_SPACES.map((s) => ({
        ...s,
        geometryReference: s.geometryReference.replace("modular-wing-v1", "clinical-annex-v1"),
        metadata: {
          ...s.metadata,
          label: s.spaceId === "cell-block-a" ? "Observation Ward A" : s.spaceId === "visitor-hall" ? "Ambulance & Reception" : s.metadata?.label
        }
      })),
      navigation: { nodes: WANDSWORTH_NODES, edges: WANDSWORTH_EDGES },
      sensors: WANDSWORTH_SENSORS
    }
  ];
  var INITIAL_AGENTS = [
    {
      agentId: "officer-chen",
      displayName: "Officer Chen",
      role: "custody_officer",
      spaceId: "hub-atrium",
      nodeId: "n-atrium",
      position: [0, 0, 0],
      behaviourId: "default-patrol",
      scheduleSummary: "08:00 Wing A unlock & atrium supervision"
    },
    {
      agentId: "officer-patel",
      displayName: "Officer Patel",
      role: "escort_officer",
      spaceId: "visitor-hall",
      nodeId: "n-visitor",
      position: [0, 0, 12.5],
      behaviourId: "default-patrol",
      scheduleSummary: "08:00 Legal visit reception -> 08:15 Escort pool"
    },
    {
      agentId: "escort-davis",
      displayName: "Escort Davis",
      role: "escort_officer",
      spaceId: "hub-atrium",
      nodeId: "n-atrium",
      position: [-2, 0, -1],
      behaviourId: "default-patrol",
      scheduleSummary: "08:00 Primary medical escort"
    },
    {
      agentId: "nurse-okafor",
      displayName: "Nurse Okafor",
      role: "triage_nurse",
      spaceId: "bay-triage",
      nodeId: "n-triage",
      position: [-2.6, 0, -30],
      behaviourId: "default-patrol",
      scheduleSummary: "08:00 Triage clinic session"
    },
    {
      agentId: "resident-morrison",
      displayName: "Resident Morrison",
      role: "resident",
      spaceId: "cell-block-a",
      nodeId: "n-cell-a",
      position: [2.6, 0, -14],
      behaviourId: "default-patrol",
      scheduleSummary: "08:05 Triage appointment (Bay Triage) \xB7 Requires escort"
    },
    {
      agentId: "resident-blake",
      displayName: "Resident Blake",
      role: "resident",
      spaceId: "cell-block-a",
      nodeId: "n-cell-a",
      position: [2.6, 0, -11.5],
      behaviourId: "default-patrol",
      scheduleSummary: "08:10 Legal visit (Visitor Hall)"
    }
  ];
  var INITIAL_APPOINTMENTS = [
    {
      appointmentId: "appt-triage-01",
      subjectId: "resident-blake",
      subjectName: "Resident Blake",
      title: "Morning Legal Visit Check-in",
      spaceId: "visitor-hall",
      scheduledStartMs: 4e3,
      scheduledEndMs: 14e3,
      requiredPool: "escort-staff",
      status: "scheduled",
      assignedStaffId: "escort-davis"
    },
    {
      appointmentId: "appt-triage-02",
      subjectId: "resident-morrison",
      subjectName: "Resident Morrison",
      title: "Urgent Medication & Triage Review",
      spaceId: "bay-triage",
      scheduledStartMs: 12e3,
      scheduledEndMs: 26e3,
      requiredPool: "escort-staff",
      status: "scheduled",
      assignedStaffId: null
    }
  ];
  function buildScenarioObservations() {
    return [
      {
        observationId: "obs-atrium-01",
        sourceId: "cam-atrium-01",
        observationType: "camera",
        observedSubject: "escort-davis",
        observedInterval: [3e3, 6e3],
        captureTime: 4e3,
        receivedTime: 4500,
        dataOrigin: "SIMULATED",
        epistemicStatus: "RECORDED",
        provenance: makeProvenance2("cam-atrium-01", "cctv-synthetic-sensor", 4e3),
        limitations: ["Synthetic CCTV fixture", "Partial atrium pillar occlusion"],
        measurement: { spaceId: "hub-atrium", confidence: 0.91, position: [0, 0, -2] },
        spatialFrame: "paneye-local",
        quality: { clarity: "high" },
        uncertainty: { spatialErrorM: 0.25 }
      },
      {
        observationId: "obs-door-n1",
        sourceId: "door-contact-n1",
        observationType: "sensor",
        observedSubject: "resident-morrison",
        observedInterval: [15e3, 15500],
        captureTime: 15e3,
        receivedTime: 15200,
        dataOrigin: "SIMULATED",
        epistemicStatus: "RECORDED",
        provenance: makeProvenance2("door-contact-n1", "access-control-synthetic", 15e3),
        limitations: ["Contact state only \u2014 no identity or direction of travel established"],
        measurement: { spaceId: "corridor-north", state: "OPEN_THEN_LOCKED", confidence: 0.55 },
        spatialFrame: "paneye-local",
        quality: { clarity: "binary" },
        uncertainty: { identityEstablished: false }
      },
      {
        observationId: "obs-corridor-n-01",
        sourceId: "cam-corridor-n",
        observationType: "camera",
        observedSubject: "resident-morrison",
        observedInterval: [18e3, 22e3],
        captureTime: 18e3,
        receivedTime: 28e3,
        // Delayed receipt! Hidden before knowledgeTimeMs=28000
        dataOrigin: "SIMULATED",
        epistemicStatus: "RECORDED",
        provenance: makeProvenance2("cam-corridor-n", "cctv-synthetic-sensor", 18e3),
        limitations: ["10s ingest lag (receivedTime=28000ms)", "Degraded corridor lighting"],
        measurement: { spaceId: "corridor-north", status: "WAITING_AT_GATE", confidence: 0.84, position: [0, 0, -11] },
        spatialFrame: "paneye-local",
        quality: { clarity: "medium" },
        uncertainty: { spatialErrorM: 0.45 }
      },
      {
        observationId: "obs-staff-log-01",
        sourceId: "staff-roster-feed",
        observationType: "institutional_record",
        observedSubject: "resident-morrison",
        observedInterval: [16e3, 26e3],
        captureTime: 16e3,
        receivedTime: 17e3,
        dataOrigin: "SIMULATED",
        epistemicStatus: "REPORTED",
        provenance: makeProvenance2("staff-roster-feed", "institutional-regime-log", 16e3),
        limitations: ["Self-reported staffing shortfall; physical location unverified"],
        measurement: { spaceId: "bay-triage", note: "Escort pool exhausted (1/3 active); triage slot delayed", confidence: 0.72 },
        spatialFrame: "paneye-local",
        quality: { clarity: "textual" },
        uncertainty: { corroborationPending: true }
      }
    ];
  }

  // workstreams/population-runtime/src/environment-adapter.mjs
  function clone(value) {
    return structuredClone(value);
  }
  function adaptSemanticEnvironment(profile, { environmentId = profile.institutionId, coordinateFrame = profile.coordinateFrame ?? "px18-local-y-up" } = {}) {
    if (!profile || !Array.isArray(profile.spaces) || !profile.navigation?.nodes || !profile.navigation?.edges) throw new Error("Environment requires semantic spaces and navigation graph");
    const spaces = profile.spaces.map((s) => ({ ...clone(s), semanticId: s.spaceId }));
    const spaceIds = new Set(spaces.map((s) => s.spaceId));
    if (spaceIds.size !== spaces.length) throw new Error("Duplicate semantic space identifier");
    const nodes = profile.navigation.nodes.map((n) => clone(n));
    const nodeIds = new Set(nodes.map((n) => n.nodeId));
    if (nodeIds.size !== nodes.length) throw new Error("Duplicate navigation node identifier");
    for (const node of nodes) {
      if (!spaceIds.has(node.spaceId)) throw new Error(`Navigation node ${node.nodeId} references unknown semantic space ${node.spaceId}`);
      if (!Array.isArray(node.position) || node.position.length !== 3 || !node.position.every(Number.isFinite)) throw new Error(`Invalid position for navigation node ${node.nodeId}`);
    }
    for (const edge of profile.navigation.edges) {
      if (!nodeIds.has(edge.fromNodeId) || !nodeIds.has(edge.toNodeId)) throw new Error(`Navigation edge references unknown node: ${edge.fromNodeId}->${edge.toNodeId}`);
      if (!Number.isFinite(edge.distance) || edge.distance < 0) throw new Error(`Invalid navigation distance on ${edge.fromNodeId}->${edge.toNodeId}`);
    }
    const graph = { nodes, edges: profile.navigation.edges.map((e) => clone(e)) };
    const nodesBySpace = /* @__PURE__ */ new Map();
    for (const node of nodes) {
      const list = nodesBySpace.get(node.spaceId) ?? [];
      list.push(node);
      nodesBySpace.set(node.spaceId, list);
    }
    return Object.freeze({
      environmentId,
      displayName: profile.shortName ?? profile.name ?? environmentId,
      coordinateFrame,
      coordinateUnits: "metres",
      coordinateAxes: { x: "East", y: "Up", z: "South" },
      provenance: { dataOrigin: "SIMULATED", architectureOrigin: profile.architectureOrigin ?? "SYNTHETIC", note: profile.architectureNote ?? "Semantic adapter input; geometry remains separately owned." },
      spaces,
      graph,
      nodesBySpace,
      getNode(nodeId) {
        return nodes.find((n) => n.nodeId === nodeId) ?? null;
      },
      getSpace(spaceId) {
        return spaces.find((s) => s.spaceId === spaceId) ?? null;
      },
      resolveNode({ nodeId, spaceId }) {
        if (nodeId) {
          const node2 = nodes.find((n) => n.nodeId === nodeId);
          if (!node2) throw new Error(`Unknown semantic navigation node: ${nodeId}`);
          if (spaceId && node2.spaceId !== spaceId) throw new Error(`Node ${nodeId} does not belong to semantic space ${spaceId}`);
          return node2;
        }
        const node = nodesBySpace.get(spaceId)?.[0];
        if (!node) throw new Error(`No navigation node for semantic space ${spaceId}`);
        return node;
      }
    });
  }
  function loadPx18Environment() {
    const profile = INSTITUTIONS.find((i) => i.institutionId === "inst-wandsworth");
    if (!profile) throw new Error("PX-18 fallback semantic profile is unavailable");
    return adaptSemanticEnvironment(profile, { environmentId: "px18-current-runtime" });
  }

  // workstreams/population-runtime/src/character-assets.mjs
  var ASSETS = Object.freeze({
    custody: Object.freeze({ key: "custody", rigFamily: "rocketbox-bip01-80", skeletonReference: "glb-skin:Bip01", jointCount: 80, uri: "/assets/models/px18-officer.glb", file: "px18-officer.glb", animations: Object.freeze(["Walking", "Idle"]) }),
    resident: Object.freeze({ key: "resident", rigFamily: "rocketbox-bip01-80", skeletonReference: "glb-skin:Bip01", jointCount: 80, uri: "/assets/models/px18-resident.glb", file: "px18-resident.glb", animations: Object.freeze(["Walking", "Idle"]) }),
    healthcare: Object.freeze({ key: "healthcare", rigFamily: "human-rig-163", skeletonReference: "glb-skin:Human.rig", jointCount: 163, uri: "/assets/models/character-healthcare.glb", file: "character-healthcare.glb", animations: Object.freeze(["Sitting", "StairTraversal", "Standing", "Turning", "Walking"]) })
  });
  function characterForRole(role) {
    const key = role === "triage_nurse" || role === "healthcare" ? "healthcare" : role === "resident" ? "resident" : "custody";
    const model = ASSETS[key];
    return {
      ...model,
      role,
      clipFor: (mode) => {
        const preferred = mode === "walking" ? "Walking" : mode === "interacting" ? key === "healthcare" ? "Standing" : "Idle" : mode === "waiting" || mode === "idle" ? key === "healthcare" ? "Standing" : "Idle" : mode === "turning" ? "Turning" : null;
        return preferred && model.animations.includes(preferred) ? preferred : model.animations[0];
      }
    };
  }

  // workstreams/population-runtime/src/population.mjs
  var SOURCE_ID = "population-runtime";
  var PROVENANCE = (time4) => makeProvenance(SOURCE_ID, "population-runtime", time4);
  var clone2 = (value) => structuredClone(value);
  var SIM_META = { dataOrigin: "SIMULATED", epistemicStatus: "SIMULATED" };
  function makeWorldState(environment) {
    return {
      worldId: `population:${environment.environmentId}`,
      contractVersion: "1.0.0",
      spatialReference: { geographic: "WGS84", localFrame: { name: environment.coordinateFrame, origin: [0, 0, 0], axes: environment.coordinateAxes, units: "metres", handedness: "right" } },
      temporalReference: { worldTimeEpoch: "population-t0", knowledgeTimeEpoch: "population-t0", units: "milliseconds" },
      sceneManifest: { manifestId: `manifest:${environment.environmentId}`, version: "1.0.0", wgs84Anchor: { latitude: 0, longitude: 0, altitude: 0, headingDegrees: 0 }, spaces: environment.spaces, navigation: environment.graph, entities: [] },
      entities: /* @__PURE__ */ new Map(),
      events: /* @__PURE__ */ new Map(),
      observations: /* @__PURE__ */ new Map(),
      claims: /* @__PURE__ */ new Map(),
      simulations: /* @__PURE__ */ new Map(),
      sensors: /* @__PURE__ */ new Map(),
      agents: /* @__PURE__ */ new Map(),
      branchHead: null
    };
  }
  var BASE_SCHEDULES = [
    { id: "legacy-escort-davis-visitor", atMs: 2e3, agentId: "escort-davis", kind: "move", nodeId: "n-visitor", activity: "escort_walk" },
    { id: "legacy-resident-blake-visit", atMs: 3e3, agentId: "resident-blake", kind: "move", nodeId: "n-visitor", activity: "visit_walk" },
    { id: "legacy-resident-morrison-corridor", atMs: 1e4, agentId: "resident-morrison", kind: "move", nodeId: "n-cor-n", activity: "appointment_walk" },
    { id: "legacy-nurse-to-corridor", atMs: 1e4, agentId: "nurse-okafor", kind: "move", nodeId: "n-cor-n", activity: "staff_response" },
    { id: "legacy-care-handoff", atMs: 18e3, kind: "interaction", interactionId: "triage-handoff-01", participants: ["resident-morrison", "nurse-okafor"], nodeId: "n-cor-n", interactionType: "healthcare-consult", durationMs: 2500 },
    { id: "legacy-morrison-to-triage", atMs: 21e3, agentId: "resident-morrison", kind: "move", nodeId: "n-triage", activity: "triage_visit" },
    { id: "legacy-nurse-to-triage", atMs: 21e3, agentId: "nurse-okafor", kind: "move", nodeId: "n-triage", activity: "clinical_round" },
    { id: "legacy-officer-chen-patrol-01", atMs: 5e3, agentId: "officer-chen", kind: "move", nodeId: "n-cor-n", activity: "patrol" },
    { id: "legacy-officer-chen-patrol-02", atMs: 18e3, agentId: "officer-chen", kind: "move", nodeId: "n-atrium", activity: "supervision" },
    { id: "legacy-officer-patel-return", atMs: 15e3, agentId: "officer-patel", kind: "move", nodeId: "n-atrium", activity: "handover" }
  ];
  function createPopulationRuntime({ environment = loadPx18Environment(), initialAgents = INITIAL_AGENTS, navigateSpeedMps = 1.5, npcEngineFactory = createNpcEngine, spatialPolicy = null, schedules = BASE_SCHEDULES, onSpatialState = () => {
  }, busFactory = (clock) => new EventBus(clock), scheduler: suppliedScheduler } = {}) {
    if (!environment?.graph?.nodes?.length) throw new Error("Population runtime requires a semantic environment with navigation data");
    if (!Number.isFinite(navigateSpeedMps) || navigateSpeedMps <= 0) throw new Error("navigateSpeedMps must be positive");
    const env = typeof environment.resolveNode === "function" ? environment : adaptSemanticEnvironment(environment);
    const scheduler = suppliedScheduler ?? new Scheduler({ startTimeMs: 0 });
    let worldTimeMs = 0;
    const bus = busFactory(() => worldTimeMs);
    const npcEngine = npcEngineFactory({ eventBus: bus, navGraph: env.graph });
    let worldState = makeWorldState(env);
    const agents = /* @__PURE__ */ new Map();
    const appliedSchedules = /* @__PURE__ */ new Set();
    const interactions = /* @__PURE__ */ new Map();
    const eventLog = [];
    let populationSize = 0;
    const emit = (type, payload, traceId, atMs = worldTimeMs) => {
      const envelope = bus.publish(type, { ...payload, ...SIM_META, provenance: PROVENANCE(atMs) }, Workstream.NPC, "*", traceId);
      eventLog.push(envelope);
      return envelope;
    };
    function addAgent(spec) {
      if (agents.has(spec.agentId)) return agents.get(spec.agentId);
      if (!Array.isArray(spec.position) || spec.position.length !== 3 || !spec.position.every(Number.isFinite)) throw new Error("Agent position must be finite");
      if (!spec.agentId?.trim()) throw new Error("Agent requires a stable identity");
      if (spec.orientation && (!Array.isArray(spec.orientation) || spec.orientation.length !== 4 || !spec.orientation.every(Number.isFinite) || Math.abs(Math.hypot(...spec.orientation) - 1) > 1e-8)) throw new Error("Invalid initial orientation");
      const node = env.resolveNode({ nodeId: spec.nodeId, spaceId: spec.spaceId });
      if (spatialPolicy) spec = { ...spec, position: spatialPolicy.place(spec.position, [...agents.values()], spec.spaceId) };
      const model = characterForRole(spec.role);
      npcEngine.spawnNpc({ agentId: spec.agentId, ...spatialPolicy ? { entityId: spec.agentId } : {}, role: spec.role, position: [...spec.position], spaceId: spec.spaceId, behaviourId: spec.behaviourId ?? "population-scheduled" });
      const agent = {
        agentId: spec.agentId,
        displayName: spec.displayName ?? spec.agentId,
        role: spec.role,
        persistentIdentity: spec.agentId,
        active: true,
        spaceId: node.spaceId,
        nodeId: node.nodeId,
        position: [...spec.position],
        orientation: spec.orientation ? [...spec.orientation] : [0, 0, 0, 1],
        velocity: [0, 0, 0],
        scheduleSummary: spec.scheduleSummary ?? `Role routine for ${spec.role}`,
        activity: "idle",
        animationMode: "idle",
        animationClip: model.clipFor("idle"),
        character: { key: model.key, uri: model.uri, file: model.file },
        path: [],
        movement: null,
        waitUntilMs: null,
        activeInteractionId: null,
        actualArrivalMs: null,
        lastUpdateMs: worldTimeMs,
        distanceTravelled: 0,
        animationTimeSeconds: 0,
        provenance: PROVENANCE(worldTimeMs)
      };
      agents.set(agent.agentId, agent);
      const entity = {
        entityId: agent.agentId,
        entityType: "npc",
        parentId: agent.spaceId,
        geometryReference: `asset:${model.uri}`,
        worldTransform: { position: [...agent.position], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
        spatialAccuracy: null,
        provenance: PROVENANCE(worldTimeMs),
        dataOrigin: "SIMULATED",
        epistemicStatus: "SIMULATED",
        metadata: { displayName: agent.displayName, role: agent.role, persistentIdentity: agent.persistentIdentity, scheduleSummary: agent.scheduleSummary, characterKey: model.key, characterAsset: model.uri, animation: agent.animationClip }
      };
      worldState.entities.set(agent.agentId, entity);
      worldState.agents.set(agent.agentId, {
        agentId: agent.agentId,
        entityId: agent.agentId,
        role: agent.role,
        state: "idle",
        currentSpaceId: agent.spaceId,
        currentNodeId: agent.nodeId,
        targetNodeId: null,
        path: [],
        behaviour: spec.behaviourId ?? "population-scheduled",
        resourceAllocation: {},
        lastUpdate: worldTimeMs,
        provenance: PROVENANCE(worldTimeMs)
      });
      syncNpcSpatialState(agent);
      if (!spatialPolicy) emit(EventType.ENTITY_SPAWN, { agentId: agent.agentId, role: agent.role, entityId: agent.agentId, spaceId: agent.spaceId, nodeId: agent.nodeId }, `spawn:${agent.agentId}`);
      return agent;
    }
    function syncNpcSpatialState(agent) {
      const targetNodeId = agent.movement?.targetNodeId ?? null;
      const target = targetNodeId ? env.getNode(targetNodeId) : null;
      npcEngine.setSpatialState(agent.agentId, {
        position: [...agent.position],
        spaceId: agent.spaceId,
        currentNodeId: agent.nodeId,
        targetNodeId: target?.nodeId ?? null,
        targetPosition: target ? [...target.position] : null,
        path: [...agent.path],
        state: agent.activity === "walking" ? "navigate" : agent.activity === "waiting" ? "wait" : agent.activity === "interacting" ? "act" : "idle",
        worldTimeMs,
        positionAuthority: "external"
      });
    }
    function syncWorldAgent(agent) {
      agent.lastUpdateMs = worldTimeMs;
      agent.provenance = PROVENANCE(worldTimeMs);
      agent.animationClip = characterForRole(agent.role).clipFor(agent.animationMode);
      const state = agent.activity === "walking" ? "navigate" : agent.activity === "waiting" ? "wait" : agent.activity === "interacting" ? "act" : "idle";
      const rec = worldState.agents.get(agent.agentId);
      Object.assign(rec, { state, currentSpaceId: agent.spaceId, currentNodeId: agent.nodeId, targetNodeId: agent.path.at(-1) ?? null, path: [...agent.path], lastUpdate: worldTimeMs, provenance: PROVENANCE(worldTimeMs) });
      const entity = worldState.entities.get(agent.agentId);
      entity.parentId = agent.spaceId;
      entity.worldTransform = { ...entity.worldTransform, position: [...agent.position], rotation: [...agent.orientation] };
      entity.metadata = { ...entity.metadata, activity: agent.activity, animation: agent.animationClip, targetNodeId: agent.path.at(-1) ?? null };
      entity.metadata.animationTimeSeconds = agent.animationTimeSeconds;
      syncNpcSpatialState(agent);
      onSpatialState(clone2(agent), clone2(rec), worldTimeMs);
    }
    function setActivity(agent, activity, animationMode = activity === "walking" ? "walking" : activity === "waiting" ? "waiting" : activity === "interacting" ? "interacting" : "idle") {
      if (agent.activity === activity && agent.animationMode === animationMode) return;
      const previous = agent.activity;
      agent.activity = activity;
      agent.animationMode = animationMode;
      if (activity !== "walking") agent.velocity = [0, 0, 0];
      emit(EventType.NPC_ACTION, { agentId: agent.agentId, action: `activity.${previous}.to.${activity}`, activity, animation: characterForRole(agent.role).clipFor(animationMode) }, `activity:${agent.agentId}:${worldTimeMs}:${activity}`);
    }
    function startMove(agent, targetNodeId, activity, atMs) {
      const interaction = interactions.get(agent.activeInteractionId);
      if (interaction?.state === "active") {
        scheduler.schedule({ agentId: agent.agentId, targetNodeId, activity }, interaction.completesAtMs, "population.move.after-interaction", (event) => {
          startMove(agents.get(event.payload.agentId), event.payload.targetNodeId, event.payload.activity, event.timestamp);
        });
        return true;
      }
      const target = env.resolveNode({ nodeId: targetNodeId });
      if (agent.movement) agent.movement = null;
      agent.waitUntilMs = null;
      const route = findPath(env.graph, agent.nodeId, target.nodeId, { entityId: agent.agentId, avoidLocked: true, keys: /* @__PURE__ */ new Set() });
      if (!route || spatialPolicy && route.nodes.slice(1).some((node, i) => !spatialPolicy.canTraverse(i === 0 ? agent.position : route.nodes[i].position, node.position))) {
        agent.path = [];
        setActivity(agent, "waiting");
        agent.waitUntilMs = null;
        emit(EventType.NPC_ACTION, { agentId: agent.agentId, action: "movement.blocked", targetNodeId, reason: "no-path" }, `blocked:${agent.agentId}:${targetNodeId}:${atMs}`, atMs);
        return false;
      }
      agent.path = [...route.path];
      agent.actualArrivalMs = null;
      setActivity(agent, "walking", "walking");
      const segments = [];
      const routeId = `route:${agent.agentId}:${atMs}:${target.nodeId}`;
      let t = atMs;
      let fromPosition = [...agent.position];
      for (let i = 1; i < route.path.length; i++) {
        const fromNode = env.getNode(route.path[i - 1]);
        const toNode = env.getNode(route.path[i]);
        const edge = env.graph.edges.find((e) => e.fromNodeId === fromNode.nodeId && e.toNodeId === toNode.nodeId);
        const duration = Math.max(1, Math.round(edge.distance / navigateSpeedMps * 1e3));
        segments.push({ fromNodeId: fromNode.nodeId, toNodeId: toNode.nodeId, fromPosition, toPosition: [...toNode.position], startMs: t, endMs: t + duration });
        t += duration;
        fromPosition = [...toNode.position];
      }
      if (spatialPolicy && segments.length === 0 && Math.hypot(...agent.position.map((v, i) => v - target.position[i])) > 1e-9) {
        segments.push({ fromNodeId: agent.nodeId, toNodeId: target.nodeId, fromPosition: [...agent.position], toPosition: [...target.position], startMs: atMs, endMs: atMs + Math.hypot(...agent.position.map((v, i) => v - target.position[i])) / navigateSpeedMps * 1e3 });
      }
      if (segments.length === 0) {
        agent.position = [...target.position];
        agent.nodeId = target.nodeId;
        agent.spaceId = target.spaceId;
        agent.path = [];
        setActivity(agent, "waiting");
        return true;
      }
      agent.movement = { routeId, targetNodeId: target.nodeId, activity, segments, arrivalAtMs: t };
      if (spatialPolicy) {
        agent.movement.status = "moving";
        agent.movement.plannedArrivalAtMs = segments.at(-1).endMs;
        agent.movement.arrivalAtMs = null;
      }
      for (const segment of spatialPolicy ? [] : segments) {
        scheduler.schedule({ agentId: agent.agentId, targetNodeId: segment.toNodeId, activity }, segment.endMs, "population.edge.arrive", (event) => {
          const current = agents.get(event.payload.agentId);
          if (!current?.movement || current.movement.routeId !== routeId) return;
          current.nodeId = event.payload.targetNodeId;
          current.spaceId = env.getNode(current.nodeId).spaceId;
          current.position = [...env.getNode(current.nodeId).position];
          current.movement.segments = current.movement.segments.filter((s) => s.endMs > event.timestamp);
          if (current.movement.segments.length === 0) {
            current.movement = null;
            current.actualArrivalMs = event.timestamp;
            current.path = [];
            current.waitUntilMs = null;
            setActivity(current, "waiting");
            emit(EventType.NPC_ACTION, { agentId: current.agentId, action: "movement.arrived", targetNodeId: current.nodeId, spaceId: current.spaceId }, `arrival:${current.agentId}:${event.timestamp}`);
          }
          syncWorldAgent(current);
        });
      }
      emit(EventType.NPC_ACTION, { agentId: agent.agentId, action: "movement.started", targetNodeId, path: [...route.path], activity }, `move:${agent.agentId}:${atMs}:${targetNodeId}`, atMs);
      return true;
    }
    function scheduleMove(agentId, { atMs, targetNodeId, targetSpaceId, activity = "scheduled_move", id: id3 }) {
      if (!Number.isFinite(atMs) || atMs < scheduler.time) throw new Error("Move time must be finite and not in the past");
      const agent = agents.get(agentId);
      if (!agent) throw new Error(`Unknown population identity ${agentId}`);
      const target = env.resolveNode({ nodeId: targetNodeId, spaceId: targetSpaceId });
      const scheduleId = id3 ?? `move:${agentId}:${atMs}:${target.nodeId}`;
      if (appliedSchedules.has(scheduleId)) return scheduleId;
      appliedSchedules.add(scheduleId);
      scheduler.schedule({ agentId, targetNodeId: target.nodeId, activity }, Math.max(atMs, scheduler.time), "population.move", (event) => {
        const current = agents.get(event.payload.agentId);
        if (current) startMove(current, event.payload.targetNodeId, event.payload.activity, event.timestamp);
      });
      return scheduleId;
    }
    function scheduleWait(agentId, { atMs, durationMs, activity = "scheduled_wait", id: id3 }) {
      if (!Number.isFinite(atMs) || atMs < scheduler.time) throw new Error("Wait time must be finite and not in the past");
      if (!agents.has(agentId)) throw new Error(`Unknown population identity ${agentId}`);
      if (!Number.isFinite(durationMs) || durationMs < 0) throw new Error("Wait duration must be non-negative");
      const scheduleId = id3 ?? `wait:${agentId}:${atMs}`;
      if (appliedSchedules.has(scheduleId)) return scheduleId;
      appliedSchedules.add(scheduleId);
      scheduler.schedule({ agentId, durationMs, activity }, Math.max(atMs, scheduler.time), "population.wait", (event) => {
        const agent = agents.get(event.payload.agentId);
        if (!agent) return;
        agent.movement = null;
        agent.path = [];
        setActivity(agent, "waiting");
        agent.waitUntilMs = event.timestamp + event.payload.durationMs;
        emit(EventType.NPC_ACTION, { agentId: agent.agentId, action: "wait.started", reason: event.payload.activity, untilMs: agent.waitUntilMs }, `wait:${agent.agentId}:${event.timestamp}`, event.timestamp);
        scheduler.schedule({ agentId: agent.agentId }, agent.waitUntilMs, "population.wait.complete", (end) => {
          const current = agents.get(end.payload.agentId);
          if (!current || current.waitUntilMs !== end.timestamp || current.activity !== "waiting") return;
          current.waitUntilMs = null;
          setActivity(current, "idle");
          emit(EventType.NPC_ACTION, { agentId: current.agentId, action: "wait.completed" }, `wait-end:${current.agentId}:${end.timestamp}`, end.timestamp);
        });
      });
      return scheduleId;
    }
    function scheduleInteraction({ id: id3, interactionId = id3, participants, atMs, nodeId, interactionType, durationMs = 2e3, timeoutMs = 3e4 }) {
      if (!Array.isArray(participants) || participants.length < 2) throw new Error("Interaction requires at least two persistent identities");
      for (const participant of participants) if (!agents.has(participant)) throw new Error(`Unknown interaction participant ${participant}`);
      const target = env.resolveNode({ nodeId });
      if (interactions.has(interactionId)) return interactionId;
      const interaction = { interactionId, participants: [...participants], nodeId: target.nodeId, spaceId: target.spaceId, interactionType, durationMs, startAfterMs: atMs, timeoutAtMs: atMs + timeoutMs, state: "scheduled", startsAtMs: null, completesAtMs: null };
      interactions.set(interactionId, interaction);
      scheduler.schedule({ interactionId }, Math.max(atMs, scheduler.time), "population.interaction", (event) => {
        const current = interactions.get(event.payload.interactionId);
        if (current) current.state = "waiting";
        tryStartInteractions(event.timestamp);
      });
      return interactionId;
    }
    function tryStartInteractions(atMs) {
      for (const interaction of interactions.values()) {
        if (interaction.state !== "waiting" || atMs < interaction.startAfterMs) continue;
        if (atMs > interaction.timeoutAtMs) {
          interaction.state = "missed";
          continue;
        }
        const colocated = interaction.participants.every((id3) => agents.get(id3)?.nodeId === interaction.nodeId && !agents.get(id3)?.movement);
        if (!colocated) {
          for (const id3 of interaction.participants) {
            const agent = agents.get(id3);
            if (agent && !agent.movement) setActivity(agent, "waiting");
          }
          continue;
        }
        interaction.state = "active";
        interaction.startsAtMs = atMs;
        interaction.completesAtMs = atMs + interaction.durationMs;
        for (const id3 of interaction.participants) {
          const agent = agents.get(id3);
          agent.activeInteractionId = interaction.interactionId;
          setActivity(agent, "interacting");
          syncWorldAgent(agent);
        }
        emit(EventType.NPC_ACTION, { action: "interaction.started", ...clone2(interaction) }, `interaction:${interaction.interactionId}:${atMs}`, atMs);
        scheduler.schedule({ interactionId: interaction.interactionId }, interaction.completesAtMs, "population.interaction.complete", (event) => {
          const current = interactions.get(event.payload.interactionId);
          if (!current || current.state !== "active") return;
          current.state = "completed";
          for (const id3 of current.participants) {
            const agent = agents.get(id3);
            if (agent?.activeInteractionId === current.interactionId) {
              agent.activeInteractionId = null;
              setActivity(agent, "waiting");
              syncWorldAgent(agent);
            }
          }
          emit(EventType.NPC_ACTION, { action: "interaction.completed", ...clone2(current) }, `interaction-end:${current.interactionId}:${event.timestamp}`, event.timestamp);
        });
      }
    }
    function applyRegressionSchedule() {
      for (const schedule of schedules) {
        if (schedule.agentId && !agents.has(schedule.agentId) || appliedSchedules.has(schedule.id)) continue;
        if (schedule.participants?.some((id3) => !agents.has(id3))) continue;
        appliedSchedules.add(schedule.id);
        if (schedule.kind === "move") {
          const target = env.resolveNode({ nodeId: schedule.nodeId });
          scheduler.schedule({ agentId: schedule.agentId, targetNodeId: target.nodeId, activity: schedule.activity }, Math.max(schedule.atMs, scheduler.time), "population.move", (event) => {
            const agent = agents.get(event.payload.agentId);
            if (agent) startMove(agent, event.payload.targetNodeId, event.payload.activity, event.timestamp);
          });
        } else {
          scheduleInteraction(schedule);
        }
      }
    }
    function addRoleSchedule(agent, index) {
      if (index < INITIAL_AGENTS.length) return;
      const nodes = env.graph.nodes;
      const ownNodeIndex = nodes.findIndex((n) => n.nodeId === agent.nodeId);
      const candidate = nodes[(ownNodeIndex + (agent.role === "resident" ? 2 : 1)) % nodes.length];
      const atMs = Math.max(scheduler.time, 2e3 + (index - INITIAL_AGENTS.length) % 8 * 1e3);
      scheduleMove(agent.agentId, { id: `role-routine:${agent.agentId}`, atMs, targetNodeId: candidate.nodeId, activity: agent.role === "resident" ? "common-area" : agent.role === "triage_nurse" ? "clinical-round" : "patrol" });
      const route = findPath(env.graph, agent.nodeId, candidate.nodeId, { entityId: agent.agentId, avoidLocked: true, keys: /* @__PURE__ */ new Set() });
      const holdAt = atMs + (route ? Math.ceil(route.distance / navigateSpeedMps * 1e3) : 0) + 1e3;
      scheduleWait(agent.agentId, { id: `role-wait:${agent.agentId}`, atMs: holdAt, durationMs: 2e3, activity: "role_dwell" });
    }
    function setPopulationSize(count) {
      if (!Number.isInteger(count) || count < 1 || count > 500) throw new Error("Population size must be an integer from 1 to 500");
      const baseline = initialAgents.slice(0, Math.min(count, initialAgents.length));
      for (const spec of baseline) addAgent(spec);
      const roleCycle = ["resident", "resident", "escort_officer", "custody_officer", "triage_nurse"];
      for (let i = initialAgents.length; i < count; i++) {
        const role = roleCycle[i % roleCycle.length];
        const space = env.spaces[i % env.spaces.length];
        const node = env.resolveNode({ spaceId: space.spaceId });
        const idBase = role === "resident" ? "resident" : role === "triage_nurse" ? "nurse" : role === "escort_officer" ? "escort" : "officer";
        const agentId = `${idBase}-${String(i + 1).padStart(3, "0")}`;
        let position2 = [...node.position];
        position2[0] += (i * 37 % 10 - 5) * 0.2;
        position2[2] += (i * 53 % 10 - 5) * 0.2;
        const MIN_SEPARATION = 1.5;
        let attempts = 0;
        while (attempts < 32) {
          const tooClose = agents.values().some((a) => {
            const dx = a.position[0] - position2[0];
            const dz = a.position[2] - position2[2];
            return Math.sqrt(dx * dx + dz * dz) < MIN_SEPARATION;
          });
          if (!tooClose) break;
          position2[0] += 1.5;
          position2[2] += 0.7;
          attempts++;
        }
        const agent = addAgent({ agentId, displayName: `${role.replaceAll("_", " ")} #${i + 1}`, role, spaceId: space.spaceId, nodeId: node.nodeId, position: spatialPolicy ? [...node.position] : position2, behaviourId: role === "resident" ? "resident-routine" : "staff-routine" });
        addRoleSchedule(agent, i);
      }
      populationSize = count;
      applyRegressionSchedule();
      return getAgents();
    }
    function updateMovementPositions(nowMs, deltaMs = 0) {
      for (const agent of agents.values()) {
        const before = [...agent.position];
        const movement = agent.movement;
        if (movement && spatialPolicy) {
          const segment = movement.segments[0];
          if (segment && nowMs > segment.startMs) {
            const distance = Math.hypot(...segment.toPosition.map((v, i) => v - agent.position[i]));
            const dt = Math.min(deltaMs, nowMs - segment.startMs);
            const travel = Math.min(distance, navigateSpeedMps * dt / 1e3);
            const proposed = distance < 1e-9 ? [...segment.toPosition] : agent.position.map((v, i) => v + (segment.toPosition[i] - v) * travel / distance);
            const edge = env.graph.edges.find((e) => e.fromNodeId === segment.fromNodeId && e.toNodeId === segment.toNodeId);
            if ((edge?.traversable || segment.fromNodeId === segment.toNodeId) && spatialPolicy.canMove(agent.position, proposed, agent.agentId, [...agents.values()])) {
              movement.status = "moving";
              movement.blockedReason = null;
              setActivity(agent, "walking");
              agent.position = proposed;
              agent.spaceId = spatialPolicy.spaceAt(proposed);
              if (distance <= travel + 1e-9) {
                agent.position = [...segment.toPosition];
                agent.nodeId = segment.toNodeId;
                movement.segments.shift();
                if (!movement.segments.length) {
                  agent.movement = null;
                  agent.actualArrivalMs = nowMs;
                  agent.path = [];
                  setActivity(agent, "waiting");
                  emit(EventType.NPC_ACTION, { agentId: agent.agentId, action: "movement.arrived", targetNodeId: agent.nodeId, spaceId: agent.spaceId }, `arrival:${agent.agentId}:${nowMs}`);
                }
              }
            } else {
              movement.status = "waiting";
              movement.blockedReason = edge?.traversable === false ? "edge-locked" : "occupied-or-outside";
              setActivity(agent, "waiting");
            }
          }
        } else if (movement) {
          const segment = movement.segments.find((s) => s.startMs <= nowMs && s.endMs >= nowMs);
          if (segment) {
            const t = Math.min(1, Math.max(0, (nowMs - segment.startMs) / (segment.endMs - segment.startMs)));
            agent.position = segment.fromPosition.map((v, i) => v + (segment.toPosition[i] - v) * t);
          }
        }
        if (deltaMs > 0) {
          const travelled = Math.hypot(...agent.position.map((v, i) => v - before[i]));
          agent.distanceTravelled += travelled;
          agent.velocity = agent.activity === "walking" ? agent.position.map((v, i) => (v - before[i]) * 1e3 / deltaMs) : [0, 0, 0];
          if (travelled > 1e-12) {
            const yaw = Math.atan2(agent.position[0] - before[0], agent.position[2] - before[2]);
            agent.orientation = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
          }
          agent.animationTimeSeconds += agent.animationMode === "walking" || travelled > 0 ? travelled / navigateSpeedMps : deltaMs / 1e3;
        }
        syncWorldAgent(agent);
      }
    }
    function step(deltaMs) {
      if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new Error("deltaMs must be non-negative");
      const targetTime = worldTimeMs + deltaMs;
      if (!spatialPolicy) {
        while (scheduler.peek()?.worldTime <= targetTime) {
          const nextTime = Math.max(worldTimeMs, scheduler.peek().worldTime);
          const elapsed2 = nextTime - worldTimeMs;
          worldTimeMs = nextTime;
          updateMovementPositions(worldTimeMs, elapsed2);
          scheduler.step(nextTime - scheduler.time);
          tryStartInteractions(worldTimeMs);
        }
      }
      const elapsed = targetTime - worldTimeMs;
      worldTimeMs = targetTime;
      scheduler.step(targetTime - scheduler.time);
      updateMovementPositions(worldTimeMs, elapsed);
      tryStartInteractions(worldTimeMs);
      const npcResult = npcEngine.step(worldTimeMs, deltaMs, worldState);
      worldState = npcResult.worldState;
      updateMovementPositions(worldTimeMs);
      return { worldTimeMs, agents: getAgents(), events: npcResult.events, populationEvents: eventLog.slice(), processedScheduleCount: scheduler.size };
    }
    function getAgents() {
      return Array.from(agents.values(), (a) => clone2(a));
    }
    function getAgent(agentId) {
      const agent = agents.get(agentId);
      return agent ? clone2(agent) : null;
    }
    function getSnapshot() {
      return {
        environmentId: env.environmentId,
        worldTimeMs,
        populationSize,
        agents: getAgents(),
        interactions: Array.from(interactions.values(), (i) => clone2(i)),
        entities: Array.from(worldState.entities.values(), (e) => clone2(e)),
        agentRecords: Array.from(worldState.agents.values(), (a) => clone2(a)),
        dataOrigin: "SIMULATED",
        eventCount: eventLog.length
      };
    }
    return { environment: env, scheduler, bus, npcEngine, get worldState() {
      return worldState;
    }, setPopulationSize, scheduleMove, scheduleWait, scheduleInteraction, step, getAgent, getAgents, getSnapshot, get worldTimeMs() {
      return worldTimeMs;
    }, get populationSize() {
      return populationSize;
    } };
  }

  // workstreams/population-runtime/src/spatial-policy.mjs
  function createSpatialPolicy(environment, minimumSeparation = 0.6) {
    if (!Number.isFinite(minimumSeparation) || minimumSeparation <= 0) throw new Error("Positive separation required");
    const regions = environment.spaces.map((s) => {
      const bounds2 = s.metadata?.walkableBounds;
      if (!bounds2 || !["min", "max"].every((k) => Array.isArray(bounds2[k]) && bounds2[k].length === 3 && bounds2[k].every(Number.isFinite)) || bounds2.min.some((v, i) => v > bounds2.max[i])) throw new Error(`Explicit synthetic walkableBounds required: ${s.spaceId}`);
      return { id: s.spaceId, ...bounds2 };
    });
    const finite = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
    const inside = (p, r) => p.every((v, i) => v >= r.min[i] - 1e-9 && v <= r.max[i] + 1e-9);
    const spaceAt = (p) => finite(p) ? regions.find((r) => inside(p, r))?.id ?? null : null;
    const separated = (p, id3, agents) => agents.every((a) => a.agentId === id3 || Math.hypot(...p.map((v, i) => v - a.position[i])) >= minimumSeparation - 1e-9);
    function canOccupy(p, id3, agents) {
      return !!spaceAt(p) && separated(p, id3, agents);
    }
    function place(p, agents, spaceId) {
      const region2 = regions.find((r) => r.id === spaceId);
      if (!finite(p) || !region2 || !inside(p, region2)) throw new Error("Spawn outside declared space");
      if (canOccupy(p, null, agents)) return [...p];
      for (let x = region2.min[0]; x <= region2.max[0]; x += minimumSeparation) {
        for (let z = region2.min[2]; z <= region2.max[2]; z += minimumSeparation) {
          const candidate = [x, p[1], z];
          if (canOccupy(candidate, null, agents)) return candidate;
        }
      }
      throw new Error(`No separated spawn position in ${spaceId}`);
    }
    function canTraverse(from, to) {
      if (!finite(from) || !finite(to)) return false;
      const intervals = [];
      for (const r of regions) {
        let low = 0, high = 1;
        for (let i = 0; i < 3; i++) {
          const d = to[i] - from[i];
          if (Math.abs(d) < 1e-12) {
            if (from[i] < r.min[i] || from[i] > r.max[i]) high = -1;
          } else {
            const a = (r.min[i] - from[i]) / d, b = (r.max[i] - from[i]) / d;
            low = Math.max(low, Math.min(a, b));
            high = Math.min(high, Math.max(a, b));
          }
        }
        if (low <= high) intervals.push([low, high]);
      }
      intervals.sort((a, b) => a[0] - b[0]);
      let covered = 0;
      for (const [low, high] of intervals) {
        if (low > covered + 1e-9) return false;
        covered = Math.max(covered, high);
        if (covered >= 1 - 1e-9) return true;
      }
      return false;
    }
    function canMove(from, to, id3, agents) {
      if (!canTraverse(from, to)) return false;
      const delta = to.map((v, i) => v - from[i]);
      const lengthSquared = delta.reduce((s, v) => s + v * v, 0);
      return agents.every((a) => {
        if (a.agentId === id3) return true;
        const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, delta.reduce((s, v, i) => s + v * (a.position[i] - from[i]), 0) / lengthSquared));
        return Math.hypot(...from.map((v, i) => v + t * delta[i] - a.position[i])) >= minimumSeparation - 1e-9;
      });
    }
    return { minimumSeparation, spaceAt, canOccupy, place, canTraverse, canMove };
  }

  // ../shim/node_modules/@noble/hashes/esm/utils.js
  function isBytes(a) {
    return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
  }
  function abytes(b, ...lengths) {
    if (!isBytes(b))
      throw new Error("Uint8Array expected");
    if (lengths.length > 0 && !lengths.includes(b.length))
      throw new Error("Uint8Array expected of length " + lengths + ", got length=" + b.length);
  }
  function aexists(instance, checkFinished = true) {
    if (instance.destroyed)
      throw new Error("Hash instance has been destroyed");
    if (checkFinished && instance.finished)
      throw new Error("Hash#digest() has already been called");
  }
  function aoutput(out, instance) {
    abytes(out);
    const min = instance.outputLen;
    if (out.length < min) {
      throw new Error("digestInto() expects output buffer of length at least " + min);
    }
  }
  function clean(...arrays) {
    for (let i = 0; i < arrays.length; i++) {
      arrays[i].fill(0);
    }
  }
  function createView(arr) {
    return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
  }
  function rotr(word, shift) {
    return word << 32 - shift | word >>> shift;
  }
  function utf8ToBytes(str) {
    if (typeof str !== "string")
      throw new Error("string expected");
    return new Uint8Array(new TextEncoder().encode(str));
  }
  function toBytes(data) {
    if (typeof data === "string")
      data = utf8ToBytes(data);
    abytes(data);
    return data;
  }
  var Hash = class {
  };
  function createHasher(hashCons) {
    const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
    const tmp = hashCons();
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.create = () => hashCons();
    return hashC;
  }

  // ../shim/node_modules/@noble/hashes/esm/_md.js
  function setBigUint64(view, byteOffset, value, isLE) {
    if (typeof view.setBigUint64 === "function")
      return view.setBigUint64(byteOffset, value, isLE);
    const _32n = BigInt(32);
    const _u32_max = BigInt(4294967295);
    const wh = Number(value >> _32n & _u32_max);
    const wl = Number(value & _u32_max);
    const h = isLE ? 4 : 0;
    const l = isLE ? 0 : 4;
    view.setUint32(byteOffset + h, wh, isLE);
    view.setUint32(byteOffset + l, wl, isLE);
  }
  function Chi(a, b, c) {
    return a & b ^ ~a & c;
  }
  function Maj(a, b, c) {
    return a & b ^ a & c ^ b & c;
  }
  var HashMD = class extends Hash {
    constructor(blockLen, outputLen, padOffset, isLE) {
      super();
      this.finished = false;
      this.length = 0;
      this.pos = 0;
      this.destroyed = false;
      this.blockLen = blockLen;
      this.outputLen = outputLen;
      this.padOffset = padOffset;
      this.isLE = isLE;
      this.buffer = new Uint8Array(blockLen);
      this.view = createView(this.buffer);
    }
    update(data) {
      aexists(this);
      data = toBytes(data);
      abytes(data);
      const { view, buffer, blockLen } = this;
      const len = data.length;
      for (let pos = 0; pos < len; ) {
        const take = Math.min(blockLen - this.pos, len - pos);
        if (take === blockLen) {
          const dataView = createView(data);
          for (; blockLen <= len - pos; pos += blockLen)
            this.process(dataView, pos);
          continue;
        }
        buffer.set(data.subarray(pos, pos + take), this.pos);
        this.pos += take;
        pos += take;
        if (this.pos === blockLen) {
          this.process(view, 0);
          this.pos = 0;
        }
      }
      this.length += data.length;
      this.roundClean();
      return this;
    }
    digestInto(out) {
      aexists(this);
      aoutput(out, this);
      this.finished = true;
      const { buffer, view, blockLen, isLE } = this;
      let { pos } = this;
      buffer[pos++] = 128;
      clean(this.buffer.subarray(pos));
      if (this.padOffset > blockLen - pos) {
        this.process(view, 0);
        pos = 0;
      }
      for (let i = pos; i < blockLen; i++)
        buffer[i] = 0;
      setBigUint64(view, blockLen - 8, BigInt(this.length * 8), isLE);
      this.process(view, 0);
      const oview = createView(out);
      const len = this.outputLen;
      if (len % 4)
        throw new Error("_sha2: outputLen should be aligned to 32bit");
      const outLen = len / 4;
      const state = this.get();
      if (outLen > state.length)
        throw new Error("_sha2: outputLen bigger than state");
      for (let i = 0; i < outLen; i++)
        oview.setUint32(4 * i, state[i], isLE);
    }
    digest() {
      const { buffer, outputLen } = this;
      this.digestInto(buffer);
      const res = buffer.slice(0, outputLen);
      this.destroy();
      return res;
    }
    _cloneInto(to) {
      to || (to = new this.constructor());
      to.set(...this.get());
      const { blockLen, buffer, length, finished, destroyed, pos } = this;
      to.destroyed = destroyed;
      to.finished = finished;
      to.length = length;
      to.pos = pos;
      if (length % blockLen)
        to.buffer.set(buffer);
      return to;
    }
    clone() {
      return this._cloneInto();
    }
  };
  var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
    1779033703,
    3144134277,
    1013904242,
    2773480762,
    1359893119,
    2600822924,
    528734635,
    1541459225
  ]);

  // ../shim/node_modules/@noble/hashes/esm/sha2.js
  var SHA256_K = /* @__PURE__ */ Uint32Array.from([
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ]);
  var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
  var SHA256 = class extends HashMD {
    constructor(outputLen = 32) {
      super(64, outputLen, 8, false);
      this.A = SHA256_IV[0] | 0;
      this.B = SHA256_IV[1] | 0;
      this.C = SHA256_IV[2] | 0;
      this.D = SHA256_IV[3] | 0;
      this.E = SHA256_IV[4] | 0;
      this.F = SHA256_IV[5] | 0;
      this.G = SHA256_IV[6] | 0;
      this.H = SHA256_IV[7] | 0;
    }
    get() {
      const { A, B, C, D, E, F, G, H } = this;
      return [A, B, C, D, E, F, G, H];
    }
    // prettier-ignore
    set(A, B, C, D, E, F, G, H) {
      this.A = A | 0;
      this.B = B | 0;
      this.C = C | 0;
      this.D = D | 0;
      this.E = E | 0;
      this.F = F | 0;
      this.G = G | 0;
      this.H = H | 0;
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        SHA256_W[i] = view.getUint32(offset, false);
      for (let i = 16; i < 64; i++) {
        const W15 = SHA256_W[i - 15];
        const W2 = SHA256_W[i - 2];
        const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
        const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
        SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
      }
      let { A, B, C, D, E, F, G, H } = this;
      for (let i = 0; i < 64; i++) {
        const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
        const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
        const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
        const T2 = sigma0 + Maj(A, B, C) | 0;
        H = G;
        G = F;
        F = E;
        E = D + T1 | 0;
        D = C;
        C = B;
        B = A;
        A = T1 + T2 | 0;
      }
      A = A + this.A | 0;
      B = B + this.B | 0;
      C = C + this.C | 0;
      D = D + this.D | 0;
      E = E + this.E | 0;
      F = F + this.F | 0;
      G = G + this.G | 0;
      H = H + this.H | 0;
      this.set(A, B, C, D, E, F, G, H);
    }
    roundClean() {
      clean(SHA256_W);
    }
    destroy() {
      this.set(0, 0, 0, 0, 0, 0, 0, 0);
      clean(this.buffer);
    }
  };
  var sha256 = /* @__PURE__ */ createHasher(() => new SHA256());

  // ../shim/crypto.mjs
  var enc = new TextEncoder();
  function createHash(alg) {
    if (alg !== "sha256") throw new Error("Only sha256 is supported in the hosted build");
    const parts = [];
    const h = {
      update(x) {
        parts.push(typeof x === "string" ? enc.encode(x) : x instanceof Uint8Array ? x : enc.encode(String(x)));
        return h;
      },
      digest(fmt) {
        let n = 0;
        for (const p of parts) n += p.length;
        const all = new Uint8Array(n);
        let o = 0;
        for (const p of parts) {
          all.set(p, o);
          o += p.length;
        }
        const d = sha256(all);
        if (fmt !== "hex") return d;
        return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
      }
    };
    return h;
  }

  // workstreams/population-runtime/src/people02.mjs
  var PEOPLE02_VERSION = "1.0.0";
  var finiteVector = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
  var canonical = (value) => JSON.stringify(value && typeof value === "object" ? Array.isArray(value) ? value.map((v) => JSON.parse(canonical(v))) : Object.fromEntries(Object.keys(value).sort().map((k) => [k, JSON.parse(canonical(value[k]))])) : value);
  function frameIdentity(frame2) {
    const { frameId, ...payload } = frame2;
    return "people02:" + createHash("sha256").update(canonical(payload)).digest("hex");
  }
  function freeze(value) {
    if (value && typeof value === "object") {
      for (const child of Object.values(value)) freeze(child);
      Object.freeze(value);
    }
    return value;
  }
  function projectPeople02(snapshot, environment) {
    const frame2 = {
      contract: "PAEIO.PEOPLE02.ActorFrame",
      version: PEOPLE02_VERSION,
      frameId: `${snapshot.environmentId}:${snapshot.worldTimeMs}`,
      simulationTimeMs: snapshot.worldTimeMs,
      dataOrigin: "SIMULATED",
      coordinateFrame: { id: environment.coordinateFrame, units: "metres", axes: environment.coordinateAxes, orientation: "quaternion-xyzw" },
      actors: snapshot.agents.map((a) => {
        const model = characterForRole(a.role);
        const plan = snapshot.movementPlans.filter((p) => p.agentId === a.agentId).at(-1);
        const destinationId = a.movement?.targetNodeId ?? plan?.targetNodeId ?? null;
        const destination = destinationId ? environment.getNode(destinationId) : null;
        const arrivedAtDestination = a.actualArrivalMs !== null && destination?.nodeId === a.nodeId && !a.movement;
        return {
          actorId: a.persistentIdentity,
          agentId: a.agentId,
          entityId: snapshot.agentRecords.find((r) => r.agentId === a.agentId).entityId,
          institutionalRole: a.role,
          simulationTimeMs: snapshot.worldTimeMs,
          position: [...a.position],
          orientation: [...a.orientation],
          velocity: [...a.velocity],
          cumulativeTravelledDistanceM: a.distanceTravelled,
          behaviour: { state: a.activity, controllerState: snapshot.agentRecords.find((r) => r.agentId === a.agentId).state },
          location: { spaceId: a.spaceId, lastReachedNodeId: a.nodeId },
          intendedDestination: destination ? { nodeId: destination.nodeId, spaceId: destination.spaceId, position: [...destination.position], scheduledAtMs: plan?.atMs ?? null } : null,
          arrival: { state: a.movement ? a.movement.status === "waiting" ? "BLOCKED" : "IN_TRANSIT" : arrivedAtDestination ? "ARRIVED" : destination ? "PLANNED" : "NONE", actualArrivalTimeMs: arrivedAtDestination ? a.actualArrivalMs : null, nodeId: arrivedAtDestination ? a.nodeId : null },
          animation: { clip: a.animationClip, mode: a.animationMode, sampleTimeSeconds: a.animationTimeSeconds, progressionAuthority: "PEOPLE01_SIMULATION" },
          rig: { family: model.rigFamily, skeletonReference: model.skeletonReference, jointCount: model.jointCount, modelUri: model.uri },
          authority: "PEOPLE01",
          dataOrigin: "SIMULATED"
        };
      })
    };
    frame2.frameId = frameIdentity(frame2);
    validatePeople02(frame2);
    return freeze(frame2);
  }
  function validatePeople02(frame2) {
    if (frame2?.contract !== "PAEIO.PEOPLE02.ActorFrame" || frame2.version !== PEOPLE02_VERSION || frame2.dataOrigin !== "SIMULATED" || !Number.isFinite(frame2.simulationTimeMs) || frame2.simulationTimeMs < 0 || !Array.isArray(frame2.actors)) throw new Error("Invalid PEOPLE02 frame/version");
    if (frame2.frameId !== frameIdentity(frame2)) throw new Error("PEOPLE02 frame content identity mismatch");
    const identities = /* @__PURE__ */ new Set(), entities = /* @__PURE__ */ new Set();
    for (const a of frame2.actors) {
      if (!a.actorId || !a.agentId || !a.entityId || identities.has(a.actorId) || entities.has(a.entityId)) throw new Error("Invalid or duplicate PEOPLE02 identity");
      identities.add(a.actorId);
      entities.add(a.entityId);
      if (!finiteVector(a.position, 3) || !finiteVector(a.orientation, 4) || !finiteVector(a.velocity, 3) || Math.abs(Math.hypot(...a.orientation) - 1) > 1e-8 || !Number.isFinite(a.cumulativeTravelledDistanceM) || a.cumulativeTravelledDistanceM < 0 || a.simulationTimeMs !== frame2.simulationTimeMs || !Number.isFinite(a.animation.sampleTimeSeconds) || !a.rig.family || a.authority !== "PEOPLE01" || a.dataOrigin !== "SIMULATED") throw new Error("Invalid PEOPLE02 authoritative state");
    }
    return true;
  }

  // workstreams/population-runtime/src/unified-runtime.mjs
  var copy = (x) => structuredClone(x);
  var nonnegative = (n, name) => {
    if (!Number.isFinite(n) || n < 0) throw new Error(`${name} must be finite and non-negative`);
  };
  function createUnifiedPeopleRuntime({ environment, initialAgents, minimumSeparation = 1.5, navigateSpeedMps = 1, tickMs = 50 } = {}) {
    if (!environment || !initialAgents?.length) throw new Error("Explicit synthetic environment and roster required");
    if (environment.architectureOrigin !== "SYNTHETIC") throw new Error("Architectural approval required; candidate accepts explicit synthetic fixtures only");
    if (!Number.isFinite(tickMs) || tickMs <= 0 || tickMs > 100) throw new Error("tickMs must be in (0, 100]");
    const template = copy(environment);
    const roster = copy(initialAgents);
    if (new Set(roster.map((a) => a.agentId)).size !== roster.length) throw new Error("Duplicate person identity");
    let population, institution, env, policy, bus;
    let requestedTimeMs = 0, paused = true, commandSequence = 0;
    const journal = [], events = [], presence = /* @__PURE__ */ new Map();
    function reset() {
      env = adaptSemanticEnvironment(copy(template));
      policy = createSpatialPolicy(env, minimumSeparation);
      events.length = 0;
      let sequence = 0;
      population = createPopulationRuntime({
        environment: env,
        initialAgents: roster,
        navigateSpeedMps,
        spatialPolicy: policy,
        schedules: [],
        npcEngineFactory: (options) => createNpcEngine({ ...options, perceptionIntervalMs: 1e3 }),
        busFactory(clock) {
          bus = new EventBus(clock, () => `people-${sequence++}`);
          for (const type of Object.values(EventType)) bus.subscribe(type, (e) => {
            events.push(copy(e));
            if (events.length > 2e4) events.splice(0, 1e3);
          });
          return bus;
        },
        onSpatialState(agent, record2, now) {
          if (!institution.getAgent(agent.agentId)) institution.registerAgent(agent.agentId, agent.role, agent.nodeId, agent.spaceId);
          institution.synchronizeSpatialState(agent.agentId, {
            entityId: record2.entityId,
            position: agent.position,
            currentNodeId: agent.nodeId,
            currentSpaceId: agent.spaceId,
            targetNodeId: agent.movement?.targetNodeId ?? null,
            state: record2.state,
            worldTimeMs: now
          });
        }
      });
      institution = new InstitutionalSim(bus, { simulationId: `people:${env.environmentId}`, scheduler: population.scheduler });
      institution.graph.nodes.splice(0, institution.graph.nodes.length, ...env.graph.nodes);
      institution.graph.edges.splice(0, institution.graph.edges.length, ...env.graph.edges);
      institution.spaces.splice(0, institution.spaces.length, ...env.spaces);
      institution.bindMovementAuthority((agentId, targetNodeId, atMs) => {
        record({ kind: "move", agentId, targetNodeId, atMs });
        return true;
      });
      population.setPopulationSize(roster.length);
      population.step(0);
    }
    function execute(c) {
      if (c.kind === "move") population.scheduleMove(c.agentId, { id: c.id, atMs: c.atMs, targetNodeId: c.targetNodeId });
      else if (c.kind === "edge") {
        const edge = env.graph.edges.find((e) => e.fromNodeId === c.from && e.toNodeId === c.to);
        edge.traversable = c.open;
      } else if (c.kind === "attendance") presence.set(c.id, copy(c));
    }
    function record(command) {
      if (journal.some((c2) => c2.issuedAtMs > population.worldTimeMs)) throw new Error("Historical view is read-only; return to the journal head before issuing commands");
      if (command.kind === "move") {
        if (!population.getAgent(command.agentId) || !env.getNode(command.targetNodeId)) throw new Error("Unknown person or destination");
        nonnegative(command.atMs, "atMs");
        if (command.atMs < requestedTimeMs) throw new Error("Cannot schedule a move in the past");
      }
      const c = { ...command, issuedAtMs: population.worldTimeMs, id: `command-${commandSequence++}` };
      journal.push(c);
      execute(c);
      return c.id;
    }
    function advanceTo(time4) {
      while (population.worldTimeMs + tickMs <= time4 + 1e-9) population.step(tickMs);
      requestedTimeMs = time4;
      return snapshot();
    }
    function step(deltaMs) {
      nonnegative(deltaMs, "deltaMs");
      if (!paused) advanceTo(requestedTimeMs + deltaMs);
      return snapshot();
    }
    function seek(timeMs) {
      nonnegative(timeMs, "timeMs");
      reset();
      presence.clear();
      let cursor = 0;
      while (population.worldTimeMs + tickMs <= timeMs + 1e-9) {
        while (cursor < journal.length && journal[cursor].issuedAtMs <= population.worldTimeMs) execute(journal[cursor++]);
        population.step(tickMs);
      }
      while (cursor < journal.length && journal[cursor].issuedAtMs <= population.worldTimeMs) execute(journal[cursor++]);
      requestedTimeMs = timeMs;
      return snapshot();
    }
    function snapshot() {
      const state = population.getSnapshot();
      const result = {
        ...state,
        requestedTimeMs,
        paused,
        institutionalAgents: [...institution.agents.values()].map((a) => ({ ...copy(a), keys: [...a.keys] })),
        movementPlans: journal.filter((c) => c.kind === "move" && c.issuedAtMs <= state.worldTimeMs).map(copy),
        attendance: [...presence.values()].map((p) => ({
          ...copy(p),
          physicallyPresent: population.getAgent(p.agentId)?.spaceId === p.spaceId,
          physicalBasis: "SIMULATED_SPATIAL_STATE",
          observedPresenceEstablished: false
        }))
      };
      result.people02 = projectPeople02(result, env);
      result.consistency = result.agents.map((a) => {
        const npc = population.npcEngine.getNpcState(a.agentId), inst = institution.getAgent(a.agentId), entity = result.entities.find((e) => e.entityId === a.agentId);
        const same = (p) => JSON.stringify(p) === JSON.stringify(a.position);
        return { actorId: a.agentId, population: true, npc: same(npc.position), scheduler: same(inst.position), entity: same(entity.worldTransform.position), semantic: [npc.currentSpaceId, inst.currentSpaceId, entity.parentId].every((s) => s === a.spaceId) };
      });
      return result;
    }
    reset();
    return {
      get population() {
        return population;
      },
      get institution() {
        return institution;
      },
      get bus() {
        return bus;
      },
      pause() {
        paused = true;
        return snapshot();
      },
      play() {
        paused = false;
        return snapshot();
      },
      step,
      seek,
      getSnapshot: snapshot,
      getPeople02Frame() {
        return snapshot().people02;
      },
      scheduleMove(agentId, targetNodeId, atMs = requestedTimeMs) {
        return record({ kind: "move", agentId, targetNodeId, atMs });
      },
      setEdgeOpen(from, to, open) {
        if (typeof open !== "boolean" || !env.graph.edges.some((e) => e.fromNodeId === from && e.toNodeId === to)) throw new Error("Unknown edge or invalid state");
        return record({ kind: "edge", from, to, open });
      },
      recordAttendance({ agentId, spaceId, planned = false, administrative = false }) {
        if (!population.getAgent(agentId) || !env.getSpace(spaceId) || typeof planned !== "boolean" || typeof administrative !== "boolean") throw new Error("Invalid attendance record");
        return record({ kind: "attendance", agentId, spaceId, planned, administrative });
      },
      getEvents() {
        return copy(events);
      },
      getJournal() {
        return copy(journal);
      }
    };
  }

  // workstreams/population-runtime/demo/spatial-reference.mjs
  var WING_SPATIAL_REFERENCE = Object.freeze({
    frameId: "paeio-wing-local-v1",
    revision: "1",
    units: "metres",
    handedness: "right-handed",
    axes: Object.freeze({ x: "east/across-wing", y: "up", z: "south/along-wing" }),
    origin: Object.freeze({ description: "L1 floor datum at the longitudinal and lateral centre of the representative wing", position: Object.freeze([0, 0, 0]) }),
    sources: Object.freeze({
      population: Object.freeze({ frameId: "paeio-wing-local-v1", transform: Object.freeze({ translation: Object.freeze([0, 0, 0]) }) }),
      drawings: Object.freeze({ frameId: "paeio-wing-local-v1", transform: Object.freeze({ translation: Object.freeze([0, 0, 0]) }) }),
      architecture: Object.freeze({ asset: "px18-wing-v1.glb", assetFrameId: "px18-wing-source-v1", transform: Object.freeze({ translation: Object.freeze([0, 0, -26.5]) }) })
    }),
    registration: "SYNTHETIC_LOCAL_ONLY"
  });

  // workstreams/population-runtime/src/living-wing.mjs
  var presentations = {
    "resident-morrison": { activity: "waiting", label: "Awaiting medical escort", position: [-2.5, 0, 14], heading: Math.PI / 2 },
    "resident-blake": { activity: "seated", label: "Conversation", position: [-2.65, 0, 1], heading: Math.PI / 2 },
    "officer-chen": { activity: "duty", label: "Association supervision", position: [1.85, 0, 14.2], heading: 0 },
    "officer-patel": { activity: "duty", label: "Landing oversight", position: [2.5, 0, -16], heading: -Math.PI / 2 },
    "escort-davis": { activity: "duty", label: "Escort desk duty", position: [-2.6, 0, -18], heading: Math.PI / 2 },
    "nurse-okafor": { activity: "triage", label: "Triage clinic", position: [-2.6, 0, 18], heading: Math.PI / 2 },
    "resident-lw-003": { activity: "pool", label: "Pool \xB7 authored turn", position: [0, 0, -8.15], heading: 0 },
    "resident-lw-004": { activity: "seated", label: "Conversation", position: [-2.65, 0, 2.1], heading: Math.PI / 2 },
    "resident-lw-005": { activity: "pool", label: "Pool \xB7 waiting for shot", position: [0, 0, -3.85], heading: Math.PI },
    "resident-lw-006": { activity: "resting", label: "Gallery break", position: [-2.35, 3, -6], heading: Math.PI / 2 },
    "resident-lw-007": { activity: "resting", label: "Gallery break", position: [2.35, 3, -2], heading: -Math.PI / 2 },
    "resident-lw-008": { activity: "walking", label: "Association walk", position: [1.32, 0, -16], heading: 0 },
    "resident-lw-009": { activity: "walking", label: "Return to residential area", position: [-1.28, 0, 12], heading: Math.PI },
    "resident-lw-010": { activity: "cleaning", label: "Orderly \xB7 floor cleaning", position: [2.3, 0, 5.6], heading: Math.PI, orderly: true },
    "resident-lw-011": { activity: "cleaning", label: "Orderly \xB7 tidying", position: [2.05, 0, 7.2], heading: Math.PI / 2, orderly: true },
    "resident-lw-012": { activity: "waiting", label: "Association break", position: [2.5, 0, 10], heading: -Math.PI / 2 }
  };
  var headingQuaternion = (h) => [0, Math.sin(h / 2), 0, Math.cos(h / 2)];
  function createLivingWingRuntime() {
    const specs = [...INITIAL_AGENTS.map((a) => ({ ...a })), ...Array.from({ length: 10 }, (_, i) => ({ agentId: `resident-lw-${String(i + 3).padStart(3, "0")}`, displayName: `Synthetic resident ${String(i + 3).padStart(2, "0")}`, role: "resident" }))];
    const nodes = [], edges = [];
    const spaces = [
      { spaceId: "association-ground", spaceType: "hub", worldTransform: { position: [0, 0, 0] }, metadata: { walkableBounds: { min: [-6, 0, -25], max: [6, 0.1, 25] } } },
      { spaceId: "gallery-west", spaceType: "corridor", worldTransform: { position: [-2.4, 3, 0] }, metadata: { walkableBounds: { min: [-3.3, 3, -24], max: [-1.7, 3.1, 24] } } },
      { spaceId: "gallery-east", spaceType: "corridor", worldTransform: { position: [2.4, 3, 0] }, metadata: { walkableBounds: { min: [1.7, 3, -24], max: [3.3, 3.1, 24] } } }
    ];
    for (let i = 0; i < specs.length; i++) {
      const a = specs[i], p = presentations[a.agentId], spaceId = p.position[1] === 3 ? p.position[0] < 0 ? "gallery-west" : "gallery-east" : "association-ground";
      Object.assign(a, { position: [...p.position], orientation: headingQuaternion(p.heading), spaceId, nodeId: `anchor:${a.agentId}`, behaviourId: "living-wing-authored-v1" });
      nodes.push({ nodeId: a.nodeId, spaceId, position: [...a.position], nodeType: "entry" });
      const target = a.agentId === "resident-lw-008" ? [1.32, 0, 14.5] : a.agentId === "resident-lw-009" ? [-1.28, 0, -15] : a.agentId === "officer-chen" ? [1.85, 0, 18.2] : null;
      if (target) {
        const to = `turn:${a.agentId}`;
        nodes.push({ nodeId: to, spaceId, position: target, nodeType: "entry" });
        const d = Math.hypot(...target.map((v, j) => v - a.position[j]));
        edges.push({ fromNodeId: a.nodeId, toNodeId: to, distance: d, traversable: true }, { fromNodeId: to, toNodeId: a.nodeId, distance: d, traversable: true });
      }
    }
    const runtime = createUnifiedPeopleRuntime({ environment: { institutionId: "living-wing-synthetic-v1", coordinateFrame: WING_SPATIAL_REFERENCE.frameId, architectureOrigin: "SYNTHETIC", architectureNote: "Representative association wing; not authenticated High Down architecture", spaces, navigation: { nodes, edges } }, initialAgents: specs, minimumSeparation: 0.65, navigateSpeedMps: 0.85 });
    for (const id3 of ["resident-lw-008", "resident-lw-009", "officer-chen"]) {
      const edge = edges.find((e) => e.fromNodeId === `anchor:${id3}`), duration = Math.ceil(edge.distance / 0.85 * 1e3), dwell = id3 === "officer-chen" ? 4e3 : 1800;
      let t = id3 === "officer-chen" ? 3e3 : 0;
      for (let leg = 0; t < 12e4; leg++, t += duration + dwell) runtime.scheduleMove(id3, leg % 2 ? `anchor:${id3}` : `turn:${id3}`, t);
    }
    let knowledgeTimeMs = 35e3, followKnowledge = true, incident = false;
    const nodeById = new Map(nodes.map((n) => [n.nodeId, n]));
    const residentIds = specs.filter((a) => a.role === "resident").map((a) => a.agentId);
    const accommodationRecords = residentIds.map((personId, idx) => ({
      personId,
      spaceId: `cell-${String(idx + 1).padStart(3, "0")}`,
      dataOrigin: "SIMULATED",
      recordType: "allocation",
      status: "SIMULATED",
      validFromMs: 0,
      validToMs: null,
      sourceRootId: "living-wing-synthetic-roll",
      sourceRevision: "authored-scenario-v1"
    }));
    function movementHistory(plans, t) {
      const out = {};
      for (const a of specs) {
        out[a.agentId] = [{ atMs: 0, position: [...a.position], nodeId: a.nodeId, spaceId: a.spaceId, state: "authored-anchor", positionBasis: "initial-pose", dataOrigin: "SIMULATED" }];
      }
      for (const p of plans) {
        if (p.kind !== "move" || p.atMs > t || !out[p.agentId]) continue;
        const n = nodeById.get(p.targetNodeId);
        if (!n) continue;
        out[p.agentId].push({ atMs: p.atMs, position: [...n.position], nodeId: n.nodeId, spaceId: n.spaceId, state: "navigate", positionBasis: "scheduled-target-node", dataOrigin: "SIMULATED" });
      }
      for (const list of Object.values(out)) list.sort((x, y) => x.atMs - y.atMs);
      return out;
    }
    function snapshot() {
      const s = runtime.getSnapshot(), t = s.worldTimeMs, k = followKnowledge ? t : knowledgeTimeMs;
      const observations = buildScenarioObservations().map((o) => ({ ...o, spatialRegistration: "UNREGISTERED_LEGACY_FIXTURE", limitations: [...o.limitations, "Not camera-registered to the representative wing"] }));
      const visible = observations.filter((o) => o.receivedTime <= k && o.captureTime <= t);
      const statusAt = (time4) => time4 < 12e3 ? "SCHEDULED" : time4 < 15e3 ? "IN PROGRESS" : time4 < 26e3 ? "DELAYED" : "MISSED";
      const visitStatusAt = (time4) => time4 < 4e3 ? "SCHEDULED" : time4 < 14e3 ? "IN PROGRESS" : "COMPLETED";
      const appointments = INITIAL_APPOINTMENTS.map((a) => ({
        ...a,
        worldStatus: a.appointmentId === "appt-triage-02" ? statusAt(t) : visitStatusAt(t),
        knownStatus: a.appointmentId === "appt-triage-02" ? statusAt(Math.min(k, t)) : visitStatusAt(Math.min(k, t)),
        dataOrigin: "SIMULATED"
      }));
      const actors = s.people02.actors.map((a, i) => ({ ...a, presentation: { ...presentations[a.actorId], variation: i, heading: presentations[a.actorId].heading, authored: true }, displayName: specs.find((p) => p.agentId === a.actorId).displayName }));
      const incidentRecords = incident ? [{ id: "lw-welfare-camera", type: "SYNTHETIC_OBSERVATION", captureTime: 45e3, receivedTime: 47e3, text: "A raised gesture near the association table; audio unavailable. Intent and contact UNKNOWN." }, { id: "lw-welfare-staff", type: "SYNTHETIC_OBSERVATION", captureTime: 45e3, receivedTime: 53e3, text: "Authored staff report: a disagreement over turn-taking; welfare check requested." }].filter((o) => o.captureTime <= t && o.receivedTime <= k) : [];
      return { ...s, spatialReference: WING_SPATIAL_REFERENCE, accommodationRecords, livingActors: actors, movementHistory: movementHistory(s.movementPlans ?? [], t), livingWing: { name: "Representative association wing", origin: "SYNTHETIC", population: { residents: 12, orderlies: 2, officers: 3, healthcare: 1 }, choreography: "DETERMINISTIC_AUTHORED", knowledgeTimeMs: k, followKnowledge, scenario: { subjectId: "resident-morrison", appointment: INITIAL_APPOINTMENTS.find((a) => a.subjectId === "resident-morrison"), appointments, worldStatus: statusAt(t), knownStatus: statusAt(Math.min(k, t)), escortCapacity: t < 15e3 ? 3 : 1, attendance: "ADMINISTRATIVE_SCENARIO \xB7 NOT PHYSICALLY_ESTABLISHED", observations: visible, unavailableObservationCount: observations.length - visible.length, registration: "Legacy evidence fixture; spatial correspondence to this representative wing UNKNOWN" }, incident: { enabled: incident, events: incident && t >= 45e3 ? [{ atMs: 45e3, kind: "SIMULATED_AUTHORED_EVENT", text: "Non-graphic turn-taking disagreement; staff welfare check" }] : [], observations: incidentRecords, interpretations: incidentRecords.length === 0 ? ["UNKNOWN \xB7 no available observation"] : incidentRecords.length === 1 ? ["Ambiguous gesture: disagreement, conversation or request for help remain possible"] : ["Authored staff account favours turn-taking disagreement; intent and physical contact remain unverified"] } } };
    }
    runtime.play();
    return { snapshot, command(c) {
      if (c.action === "play") runtime.play();
      else if (c.action === "pause") runtime.pause();
      else if (c.action === "step") runtime.step(c.deltaMs);
      else if (c.action === "seek") runtime.seek(c.timeMs);
      else if (c.action === "knowledge") {
        if (c.follow === true) followKnowledge = true;
        else {
          if (!Number.isFinite(c.timeMs) || c.timeMs < 0) throw new Error("Invalid AS-OF time");
          knowledgeTimeMs = c.timeMs;
          followKnowledge = false;
        }
      } else if (c.action === "incident") incident = c.enabled === true;
      else throw new Error("Unknown action");
      return snapshot();
    }, runtime };
  }

  // workstreams/population-runtime/dist/review-core.mjs
  function resolveAvailabilityTime(record) {
    if (Number.isFinite(record.receivedTime)) return record.receivedTime;
    if (Number.isFinite(record.knowledgeAvailabilityTime)) return record.knowledgeAvailabilityTime;
    return null;
  }
  function filterObservationsByKnowledgeTime(observations, knowledgeTimeMs) {
    const available = /* @__PURE__ */ new Set();
    for (const [id3, obs] of observations) {
      const at = resolveAvailabilityTime(obs);
      if (at !== null && at <= knowledgeTimeMs) {
        available.add(id3);
      }
    }
    return available;
  }
  var NON_EVIDENCE_CLASSES = ["SIMULATED", "PREDICTED", "INFERRED", "UNKNOWN", "DISPUTED"];
  function canSupportClaim(observation, claimSubject, claimProposition) {
    if (NON_EVIDENCE_CLASSES.includes(observation.dataOrigin)) return false;
    if (NON_EVIDENCE_CLASSES.includes(observation.epistemicStatus)) return false;
    if (observation.observedSubject !== claimSubject) return false;
    return true;
  }
  function evaluateCorroboration(observations, claimSubject, claimProposition = "", basis = {}) {
    const supportingIds = new Set(basis.supporting ?? []);
    const contradictingIds = new Set(basis.contradicting ?? []);
    for (const id3 of supportingIds) {
      if (contradictingIds.has(id3)) {
        throw new Error(`Observation ${id3} is bound as both supporting and contradicting: malformed basis`);
      }
    }
    const supporting = [];
    const contradicting = [];
    const neutral = [];
    for (const obs of observations) {
      if (supportingIds.has(obs.observationId)) {
        if (canSupportClaim(obs, claimSubject, claimProposition)) {
          supporting.push(obs);
        } else {
          neutral.push(obs);
        }
      } else if (contradictingIds.has(obs.observationId)) {
        if (canSupportClaim(obs, claimSubject, claimProposition) || obs.epistemicStatus === "DISPUTED" && !NON_EVIDENCE_CLASSES.includes(obs.dataOrigin) && obs.observedSubject === claimSubject) {
          contradicting.push(obs);
        } else {
          neutral.push(obs);
        }
      } else {
        neutral.push(obs);
      }
    }
    return { supporting, contradicting, neutral };
  }
  function deriveOriginId(observation) {
    const prov = observation.provenance;
    if (prov?.hash) return `hash:${prov.hash}`;
    const chain = prov?.chain ?? [];
    if (chain.length > 0) return `root:${chain[0]}`;
    return `source:${observation.sourceId}`;
  }
  function areIndependent(a, b) {
    if (a.sourceId === b.sourceId) return false;
    const rootA = a.provenance?.chain?.[0];
    const rootB = b.provenance?.chain?.[0];
    if (rootA && rootB && rootA === rootB) return false;
    if (a.provenance?.hash && b.provenance?.hash && a.provenance.hash === b.provenance.hash) return false;
    return deriveOriginId(a) !== deriveOriginId(b);
  }
  function independentOrigins(observations) {
    const parent = observations.map((_, i) => i);
    const root = (i) => {
      while (parent[i] !== i) i = parent[i];
      return i;
    };
    for (let i = 0; i < observations.length; i++) {
      for (let j = 0; j < i; j++) {
        if (!areIndependent(observations[i], observations[j])) parent[root(i)] = root(j);
      }
    }
    const seen = /* @__PURE__ */ new Set();
    return observations.filter((_, i) => {
      const key = root(i);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function determineInferenceStatus(supporting, contradicting, totalRelevant) {
    const independentSupport = independentOrigins(supporting);
    const independentContradiction = independentOrigins(contradicting);
    if (independentSupport.length === 0 && independentContradiction.length === 0) {
      return "UNRESOLVED";
    }
    if (independentSupport.length > 0 && independentContradiction.length > 0) {
      return "DISPUTED";
    }
    if (independentContradiction.length > 0) {
      return "CONTRADICTED";
    }
    if (independentSupport.length >= 2 || independentSupport.length === 1 && totalRelevant === 1) {
      return "SUPPORTED";
    }
    return "UNRESOLVED";
  }
  function recordState(r, epoch, wms, kms, withdrawnSourceIds) {
    if (withdrawnSourceIds.includes(r.sourceId)) return "WITHDRAWN";
    if (r.receivedTime > epoch + kms) return "PENDING_RECEIPT";
    if (r.observedInterval[1] > epoch + wms) return "NOT_YET_OCCURRED";
    return "AVAILABLE";
  }
  function toggleReviewedSource(withdrawn, history, sourceId) {
    const action = withdrawn.has(sourceId) ? "RESTORED" : "WITHDRAWN";
    if (action === "RESTORED") withdrawn.delete(sourceId);
    else withdrawn.add(sourceId);
    history.push(Object.freeze({ sequence: history.length + 1, sourceId, action }));
  }
  var cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function canonical2(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(canonical2).join(",") + "]";
    return "{" + Object.entries(value).sort(([a], [b]) => cmp(a, b)).map(([key, item]) => JSON.stringify(key) + ":" + canonical2(item)).join(",") + "}";
  }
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
  var clone3 = (x) => JSON.parse(JSON.stringify(x));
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
      for (const a of o.assertions) {
        if (!hids.has(a.hypothesisId) || a.hypothesisId === "unknown" || !["support", "contradict"].includes(a.relation)) throw Error("invalid or ungrounded assertion");
        requireText(a.basis, "assertion basis");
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
      if (!Array.isArray(c.observationIds) || !c.observationIds.length || c.observationIds.some((id3) => !obs.has(id3))) throw Error("constraint requires existing observation references");
      requireText(c.explanation, "constraint explanation");
    }
    return { src, obs };
  }
  function independentOriginsFor(claims, observations, sources) {
    const eligible3 = claims.filter((c) => c.epistemicStatus !== "INFERRED");
    const parents = eligible3.map((_, i) => i);
    const root = (i) => {
      while (parents[i] !== i) i = parents[i];
      return i;
    };
    for (let i = 0; i < eligible3.length; i++) for (let j = 0; j < i; j++) {
      const a = observations.get(eligible3[i].observationId), b = observations.get(eligible3[j].observationId);
      const dependent = eligible3[i].originId === eligible3[j].originId || a.duplicateOf === b.id || b.duplicateOf === a.id || !areIndependent({ sourceId: a.sourceId, provenance: a.provenance }, { sourceId: b.sourceId, provenance: b.provenance });
      if (dependent) parents[root(i)] = root(j);
    }
    const seen = /* @__PURE__ */ new Set();
    return eligible3.filter((_, i) => {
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
      const claims = available.flatMap((o) => o.assertions.filter((a) => a.hypothesisId === t.id).map((a) => ({ observationId: o.id, sourceId: o.sourceId, originId: src.get(o.sourceId).originId, duplicateOf: o.duplicateOf || null, epistemicStatus: o.epistemicStatus, relation: a.relation, basis: a.basis, limitations: [...o.limitations], uncertainty: o.uncertainty })));
      const constraints = input.constraints.filter((c) => c.hypothesisId === t.id && c.observationIds.every((id3) => ids.has(id3)));
      const supports = claims.filter((c) => c.relation === "support"), contradictions = claims.filter((c) => c.relation === "contradict");
      const violated = constraints.filter((c) => c.outcome === "violated");
      const classification = t.id === "unknown" ? "UNRESOLVED" : supports.length && contradictions.length ? "DISPUTED" : violated.some((c) => c.hard === true) ? "IMPOSSIBLE" : contradictions.length ? "CONTRADICTED" : supports.length ? "STILL_POSSIBLE" : "UNSUPPORTED";
      return { ...t, classification, supports, contradictions, constraints, independentSupportOrigins: independentOriginsFor(supports, obs, src), assumptions: [...q.assumptions], unknowns: [...q.missingInformation, ...constraints.filter((c) => c.outcome === "unknown").map((c) => c.explanation)] };
    });
    const possible = hypotheses.filter((h) => !["unknown", "incomplete", "sensor_error", "timing_error"].includes(h.id) && h.classification === "STILL_POSSIBLE");
    const rivals = hypotheses.filter((h) => !["unknown", "incomplete", "sensor_error", "timing_error", ...possible.map((p) => p.id)].includes(h.id));
    const preferred = possible.length === 1 && possible[0].independentSupportOrigins.length >= 2 && !hypotheses.some((h) => ["sensor_error", "timing_error"].includes(h.id) && h.supports.length) && rivals.length > 0 && rivals.every((h) => ["IMPOSSIBLE", "CONTRADICTED"].includes(h.classification)) ? possible[0].id : null;
    const nodes = [{ id: q.id, type: "QUESTION", text: q.text }, ...hypotheses.map((h) => ({ id: "hyp:" + h.id, type: "HYPOTHESIS", text: h.explanation, classification: h.classification })), ...available.map((o) => ({ id: o.id, type: "OBSERVATION", ...clone3(o) })), ...input.sources.filter((s) => available.some((o) => o.sourceId === s.id)).map((s) => ({ id: s.id, type: "SOURCE", ...clone3(s) }))];
    const edges = [];
    for (const h of hypotheses) {
      edges.push({ from: q.id, to: "hyp:" + h.id, type: "CANDIDATE" });
      for (const a of [...h.supports, ...h.contradictions]) edges.push({ from: a.observationId, to: "hyp:" + h.id, type: a.relation.toUpperCase(), basis: a.basis });
      h.consequences.forEach((text, i) => {
        let id3 = `pred:${h.id}:${i}`;
        nodes.push({ id: id3, type: "PREDICTED_CONSEQUENCE", text });
        edges.push({ from: "hyp:" + h.id, to: id3, type: "PREDICTS" });
      });
      h.constraints.forEach((c) => {
        let id3 = `constraint:${c.id}`;
        nodes.push({ id: id3, type: "CONSTRAINT", ...clone3(c) });
        edges.push({ from: id3, to: "hyp:" + h.id, type: "EVALUATES" });
        c.observationIds.forEach((o) => edges.push({ from: o, to: id3, type: "INPUT" }));
      });
    }
    available.forEach((o) => {
      edges.push({ from: o.sourceId, to: o.id, type: "PRODUCED" });
      if (o.duplicateOf && ids.has(o.duplicateOf)) edges.push({ from: o.id, to: o.duplicateOf, type: "DUPLICATE_OF" });
    });
    q.assumptions.forEach((text, i) => {
      const id3 = `assumption:${i}`;
      nodes.push({ id: id3, type: "ASSUMPTION", text });
      edges.push({ from: id3, to: q.id, type: "QUALIFIES" });
    });
    q.missingInformation.forEach((text, i) => {
      const id3 = `missing:${i}`;
      nodes.push({ id: id3, type: "MISSING_INFORMATION", text });
      edges.push({ from: id3, to: q.id, type: "LIMITS" });
    });
    return { question: clone3(q), worldTime, knowledgeTime, hypotheses, preferred, preferenceReason: preferred ? "Only candidate in the compared causal pair with support and no contradiction; alternatives and UNKNOWN remain. This is not a probability." : "No uniquely supported, uncontradicted candidate in the compared causal pair.", unavailableObservationIds: input.observations.filter((o) => !ids.has(o.id)).map((o) => o.id), graph: { nodes, edges }, discriminatingTests: q.kind === "synthetic_sequence_compatibility" ? [{ question: "Which admitted observations discriminate the conditional graph witnesses?", results: ["Several graph witnesses may fit.", "A conflict or gap can leave the sequence unresolved."], action: "Manual authorised review; no collection." }] : q.kind === "synthetic_endpoint_compatibility" ? [{ question: "Do already admitted endpoint observations agree in the qualified frame?", results: ["Compatible reports are not a continuous track.", "Conflicting or missing reports constrain no unique trajectory."], action: "Manual authorised review only; no data is acquired." }] : ["documentary_confirmation", "documentary_proposition"].includes(q.kind) ? [{ question: "Do the admitted original filings agree on documentary confirmation?", results: ["Agreement supports a documentary reading only.", "Opposing filings leave the reading disputed.", "No admitted filing leaves the question unresolved."], action: "Manual authorised review only; no data is acquired." }] : [{ question: q.kind === "camera_gap" ? "Would independent identity-linked evidence connect or distinguish the sightings?" : "Do dated independent sending and receiving records show a requirement or change?", results: q.kind === "camera_gap" ? ["Link supported: supports same-person explanation, subject to source limitations.", "Distinct identities: contradicts same-person explanation, subject to source limitations.", "Unavailable or ambiguous: both remain unresolved."] : ["Present in sending record and absent at receipt: may support receiving omission.", "Absent in sending record but earlier present: may support source omission.", "Dated change: may support requirement changed.", "Missing or ambiguous records: unresolved."], action: "Manual authorised review only; no data is acquired." }] };
  }
  function adaptWorldCoreObservation(record, { originId, availableAt, assertions, uncertainty } = {}) {
    if (!record || record.dataOrigin !== "SYNTHETIC") throw Error("adapter accepts explicitly SYNTHETIC records only");
    if (typeof originId !== "string" || !originId || !Number.isFinite(availableAt) || !Array.isArray(assertions) || typeof uncertainty !== "string") throw Error("explicit originId, availableAt, assertions and uncertainty required");
    if (!Number.isFinite(record.receivedTime) || record.receivedTime !== availableAt) throw Error("declared canonical receivedTime required and must match availability");
    if (!["OBSERVED", "RECORDED", "REPORTED", "INFERRED"].includes(record.epistemicStatus)) throw Error("simulation cannot be evidence");
    if (!Number.isFinite(record.captureTime) || record.captureTime < record.observedInterval?.[1] || record.receivedTime < record.captureTime) throw Error("invalid canonical chronology");
    if (!Array.isArray(record.limitations) || !Array.isArray(record.observedInterval)) throw Error("missing canonical limitations or interval");
    return { source: { id: record.sourceId, originId }, observation: { id: record.observationId, sourceId: record.sourceId, interval: [...record.observedInterval], availableAt, dataOrigin: "SYNTHETIC", epistemicStatus: record.epistemicStatus, provenance: structuredClone(record.provenance || {}), limitations: [...record.limitations], uncertainty, assertions: structuredClone(assertions) } };
  }

  // workstreams/population-runtime/src/paperwork.mjs
  var CASE_ID = "case-paperfinch";
  var SCOPE = "Synthetic paperwork only. A filing does not establish attendance, performance, placement, or any physical outcome.";
  var obsId = (key) => `obs-paperfinch-${key}`;
  var srcId = (key) => `src-paperfinch-${key}`;
  var sha2562 = (value) => createHash("sha256").update(canonical2(value)).digest("hex");
  var RUBRIC = [
    ["appointment", "The appointment is documented as confirmed rather than merely requested.", ["register", "confirmation"], ["exception"]],
    ["obligation", "A written response obligation is documented.", ["obligation"], []],
    ["activity", "An activity is listed in the paperwork.", ["activity"], []],
    ["accommodation", "An accommodation request is documented.", ["accommodation"], []],
    ["procedure", "A review procedure is documented.", ["procedure"], []],
    ["disposition", "A final disposition is documented.", [], []]
  ];
  function document2(key, captureTime, receivedTime, title, statement, {
    root = key,
    documentRole = "ORIGINAL",
    parents = []
  } = {}) {
    const sourceId = srcId(key);
    const record = {
      observationId: obsId(key),
      sourceId,
      observedSubject: CASE_ID,
      observationType: "institutional_record",
      dataOrigin: "SYNTHETIC",
      epistemicStatus: "REPORTED",
      documentRole,
      derivedFrom: parents.map(obsId),
      captureTime,
      receivedTime,
      // The instant this document was authored, not the time of any physical event.
      observedInterval: [captureTime, captureTime],
      measurement: { title, statement },
      spatialFrame: "NOT_APPLICABLE",
      quality: { basis: "AUTHORED_FIXTURE" },
      uncertainty: { physicalOutcome: "UNKNOWN" },
      limitations: [SCOPE],
      provenance: {
        sourceId,
        sourceType: "SYNTHETIC_PAPERWORK",
        captureTime,
        chain: root === key ? [sourceId] : [srcId(root), sourceId]
      }
    };
    return { ...record, originId: deriveOriginId(record), effectiveRecordSha256: sha2562(record) };
  }
  var registerStatement = "The appointment entry is marked confirmed.";
  var DOCUMENTS = new Map([
    document2("register", 1e4, 12e3, "Appointment register", registerStatement),
    document2(
      "copy",
      13e3,
      14e3,
      "Register copy",
      registerStatement,
      { root: "register", documentRole: "COPY", parents: ["register"] }
    ),
    document2("obligation", 13500, 15e3, "Response obligation", "A written response to the file review is required."),
    document2("activity", 14500, 16e3, "Activity listing", "A reading session is listed; participation is not recorded."),
    document2("accommodation", 15500, 17e3, "Accommodation request", "A large-print copy was requested; fulfilment is not recorded."),
    document2("procedure", 16500, 18e3, "Review procedure", "The written procedure calls for a second reading of an amended file."),
    document2("confirmation", 18e3, 2e4, "Independent confirmation", "A separately authored response marks the same appointment confirmed."),
    document2(
      "annotation",
      22e3,
      24e3,
      "Comparison annotation",
      "The comparison repeats the confirmation against the copied entry. It is not another decision.",
      { root: "confirmation", documentRole: "ANNOTATION", parents: ["confirmation", "copy"] }
    ),
    document2("exception", 26e3, 28e3, "Request-only exception", "A separately authored exception marks that same appointment request only, not confirmed.")
  ].map((record) => [record.observationId, record]));
  function effectiveDocuments(ids, world, asof, excluded) {
    const selected = /* @__PURE__ */ new Map();
    for (const id3 of ids) {
      const record = DOCUMENTS.get(id3);
      if (record) selected.set(id3, record);
    }
    const known = filterObservationsByKnowledgeTime(selected, asof);
    const withdrawn = [...excluded];
    const available = /* @__PURE__ */ new Map();
    const ordered = [...selected.values()].sort((a, b) => a.receivedTime - b.receivedTime);
    for (const record of ordered) {
      if (known.has(record.observationId) && record.captureTime <= world && recordState(record, 0, world, asof, withdrawn) === "AVAILABLE" && record.derivedFrom.every((id3) => available.has(id3))) {
        available.set(record.observationId, record);
      }
    }
    return [...available.values()];
  }
  function observationRows(documents) {
    const families = /* @__PURE__ */ new Map();
    for (const record of documents) {
      if (record.documentRole === "ORIGINAL") {
        families.set(record.originId, { ...structuredClone(record), derivatives: [] });
      } else {
        families.get(record.originId).derivatives.push(structuredClone(record));
      }
    }
    return [...families.values()];
  }
  function basisEntry(record, relation) {
    const { observationId, sourceId, originId, effectiveRecordSha256 } = record;
    return { observationId, sourceId, originId, effectiveRecordSha256, relation };
  }
  function projectClaim(originals, [topic, proposition, supporting, contradicting]) {
    const evidence = evaluateCorroboration(originals, CASE_ID, proposition, {
      supporting: supporting.map(obsId),
      contradicting: contradicting.map(obsId)
    });
    const basis = [
      ...evidence.supporting.map((o) => basisEntry(o, "SUPPORTS")),
      ...evidence.contradicting.map((o) => basisEntry(o, "CONTRADICTS"))
    ];
    const assessed = determineInferenceStatus(evidence.supporting, evidence.contradicting, basis.length);
    const supportingOrigins = new Set(evidence.supporting.map(deriveOriginId));
    return {
      claimId: `paperfinch-${topic}`,
      topic,
      proposition,
      status: topic === "appointment" && assessed === "SUPPORTED" && supportingOrigins.size < 2 ? "UNRESOLVED" : assessed,
      basis
    };
  }
  function replayPaperwork(ids, world, asof, excluded = /* @__PURE__ */ new Set()) {
    if (![world, asof].every((time4) => Number.isFinite(time4) && time4 >= 0)) {
      throw new RangeError("Both clocks must be finite non-negative elapsed milliseconds");
    }
    if (!(excluded instanceof Set || Array.isArray(excluded)) || [...excluded].some((id3) => typeof id3 !== "string")) {
      throw new TypeError("Expected a set or array of excluded source IDs");
    }
    const documents = effectiveDocuments(ids, world, asof, excluded);
    const observations = observationRows(documents);
    const claims = RUBRIC.map((rubric) => projectClaim(observations, rubric));
    const edges = [
      ...claims.flatMap(({ claimId, basis }) => basis.map(({ observationId, relation }) => ({ from: observationId, to: claimId, relation }))),
      ...documents.flatMap(({ observationId, derivedFrom }) => derivedFrom.map((parent) => ({ from: observationId, to: parent, relation: "DERIVED_FROM" })))
    ];
    const inspector = {
      caseId: CASE_ID,
      title: "Appointment confirmation · synthetic case",
      scope: SCOPE,
      rows: claims.map(({ claimId, proposition, status: status2, basis }) => ({
        claimId,
        proposition,
        status: status2,
        basisObservationIds: basis.map(({ observationId }) => observationId)
      }))
    };
    const matrix = {
      rows: claims.map(({ claimId, topic, status: status2, basis }) => ({
        claimId,
        topic,
        status: status2,
        supportingOrigins: basis.filter((b) => b.relation === "SUPPORTS").map((b) => b.originId),
        contradictingOrigins: basis.filter((b) => b.relation === "CONTRADICTS").map((b) => b.originId)
      }))
    };
    return {
      mode: "EVIDENCE",
      caseId: CASE_ID,
      worldTimeMs: world,
      knowledgeTimeMs: asof,
      observations,
      claims,
      edges,
      inspector,
      matrix
    };
  }
  function projectPaperwork(world, asof, excluded = /* @__PURE__ */ new Set()) {
    return replayPaperwork(DOCUMENTS.keys(), world, asof, excluded);
  }

  // workstreams/population-runtime/src/b3-integration.mjs
  function hash32(input) {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 15;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  }
  function resolveAvailabilityTime2(record) {
    if (Number.isFinite(record.receivedTime)) return record.receivedTime;
    if (Number.isFinite(record.knowledgeAvailabilityTime))
      return record.knowledgeAvailabilityTime;
    return null;
  }
  var VERSION = "paeio.b3.evidence-summary.v1";
  var MAX_DOCUMENTS = 256;
  var MAX_PARENT_LINKS = 256;
  var MAX_CLAIMS = 128;
  var MAX_BASIS = 512;
  var MAX_ID_LENGTH = 256;
  var MAX_CONTENT_UNITS = 1024 * 1024;
  var MAX_DEPTH = 16;
  var MAX_CONTAINER_ITEMS = 1024;
  var OBSERVATION_FIELDS = [
    "observationId",
    "sourceId",
    "captureTime",
    "receivedTime",
    "knowledgeAvailabilityTime",
    "observedInterval",
    "observationType",
    "observedSubject",
    "originId",
    "epistemicStatus",
    "measurement",
    "limitations",
    "provenance",
    "quality",
    "spatialFrame",
    "spatialRegistration",
    "uncertainty",
    "dataOrigin",
    "documentRole",
    "effectiveRecordSha256"
  ];
  var CLAIM_FIELDS = ["claimId", "status", "topic", "proposition", "subject", "physicalAttendanceStatus"];
  function invalid() {
    throw new TypeError("Expected valid effective EVIDENCE paperwork");
  }
  function oversized() {
    throw new RangeError("Effective EVIDENCE paperwork exceeds summary limits");
  }
  function identifier(id3) {
    if (typeof id3 !== "string" || !id3.length || id3.length > MAX_ID_LENGTH) invalid();
    return id3;
  }
  function boundedList(items, limit) {
    if (!Array.isArray(items)) invalid();
    if (items.length > limit) oversized();
    return items;
  }
  function selectFields(record, fields) {
    return Object.fromEntries(fields.filter((k) => Object.hasOwn(record, k) && record[k] !== void 0).map((k) => [k, record[k]]));
  }
  function cmp2(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function contentHash(content) {
    const hash3 = createHash("sha256");
    let remaining = MAX_CONTENT_UNITS;
    function write(text) {
      remaining -= text.length;
      if (remaining < 0) oversized();
      hash3.update(text);
    }
    function visit(value, depth) {
      if (depth > MAX_DEPTH) oversized();
      if (value === null || typeof value === "boolean" || Number.isFinite(value)) {
        write(JSON.stringify(value));
      } else if (typeof value === "string") {
        if (value.length > remaining) oversized();
        write(JSON.stringify(value));
      } else if (Array.isArray(value)) {
        boundedList(value, MAX_CONTAINER_ITEMS);
        write("[");
        for (let i = 0; i < value.length; i++) {
          if (i) write(",");
          visit(value[i], depth + 1);
        }
        write("]");
      } else {
        if (typeof value !== "object" || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) invalid();
        const keys = boundedList(Object.keys(value), MAX_CONTAINER_ITEMS).sort();
        write("{");
        for (const [i, key] of keys.entries()) {
          if (i) write(",");
          visit(key, depth + 1);
          write(":");
          visit(value[key], depth + 1);
        }
        write("}");
      }
    }
    visit(content, 0);
    return hash3.digest("hex");
  }
  function eligible(record, world, asOf) {
    const at = resolveAvailabilityTime2(record);
    if (at === null || at > asOf) return false;
    if (record.captureTime !== void 0 && (!Number.isFinite(record.captureTime) || record.captureTime > world)) return false;
    const interval2 = record.observedInterval;
    return interval2 === void 0 || Array.isArray(interval2) && interval2.length === 2 && Number.isFinite(interval2[0]) && Number.isFinite(interval2[1]) && interval2[0] <= interval2[1] && interval2[1] <= world;
  }
  function projectDocuments(rows, world, asOf) {
    const originals = /* @__PURE__ */ new Map();
    const pending = /* @__PURE__ */ new Map();
    const ids = /* @__PURE__ */ new Set();
    let docBudget = MAX_DOCUMENTS - boundedList(rows, MAX_DOCUMENTS).length;
    let parentBudget = MAX_PARENT_LINKS;
    function acceptId(record) {
      const id3 = identifier(record.observationId);
      identifier(record.sourceId);
      if (ids.has(id3)) invalid();
      ids.add(id3);
      return id3;
    }
    for (const row of rows) {
      if (!row || typeof row !== "object") invalid();
      if (!eligible(row, world, asOf)) continue;
      if (row.documentRole === "COPY" || row.documentRole === "ANNOTATION") invalid();
      const root = acceptId(row);
      originals.set(root, selectFields(row, OBSERVATION_FIELDS));
      const derivatives = boundedList(row.derivatives ?? [], docBudget);
      docBudget -= derivatives.length;
      for (const child of derivatives) {
        if (!child || typeof child !== "object") invalid();
        if (!eligible(child, world, asOf)) continue;
        const parents = boundedList(child.derivedFrom, parentBudget);
        parentBudget -= parents.length;
        if (!parents.length || !parents.every((p) => typeof p === "string")) continue;
        const id3 = acceptId(child);
        pending.set(id3, { record: selectFields(child, OBSERVATION_FIELDS), parents: [...new Set(parents)] });
      }
    }
    const records2 = new Map(originals);
    const edges = [];
    let advanced;
    do {
      advanced = false;
      for (const [id3, { record, parents }] of pending) {
        if (!parents.every((parent) => records2.has(parent))) continue;
        records2.set(id3, record);
        for (const to of parents) edges.push({ type: "DERIVED_FROM", from: id3, to });
        pending.delete(id3);
        advanced = true;
      }
    } while (advanced && pending.size);
    return { originals, records: records2, edges };
  }
  function b3Summary(paperwork) {
    if (paperwork?.mode !== "EVIDENCE") invalid();
    const { caseId, worldTimeMs: world, knowledgeTimeMs: asOf } = paperwork;
    identifier(caseId);
    if (!Number.isFinite(world) || !Number.isFinite(asOf)) invalid();
    const { originals, records: records2, edges } = projectDocuments(paperwork.observations, world, asOf);
    const derivedFrom = edges.length;
    const sources = /* @__PURE__ */ new Set();
    for (const { observationId, sourceId } of records2.values()) {
      sources.add(sourceId);
      edges.push({ type: "PRODUCED", from: sourceId, to: observationId });
    }
    const claims = /* @__PURE__ */ new Map();
    let remainingBasis = MAX_BASIS;
    let supports = 0;
    let contradicts = 0;
    for (const claim of boundedList(paperwork.claims, MAX_CLAIMS)) {
      const id3 = identifier(claim?.claimId);
      identifier(claim.status);
      if (claims.has(id3)) invalid();
      claims.set(id3, selectFields(claim, CLAIM_FIELDS));
      const basis = boundedList(claim.basis, remainingBasis);
      remainingBasis -= basis.length;
      const seen = /* @__PURE__ */ new Set();
      for (const item of basis) {
        const type = item?.relation;
        if (type !== "SUPPORTS" && type !== "CONTRADICTS") continue;
        const record = originals.get(item.observationId);
        if (!record || record.sourceId !== item.sourceId) continue;
        if (item.effectiveRecordSha256 !== void 0 && item.effectiveRecordSha256 !== record.effectiveRecordSha256) continue;
        if (item.originId !== void 0 && item.originId !== record.originId) continue;
        const key = JSON.stringify([type, record.observationId]);
        if (seen.has(key)) continue;
        seen.add(key);
        edges.push({ type, from: record.observationId, to: id3 });
        if (type === "SUPPORTS") supports++;
        else contradicts++;
      }
    }
    edges.sort((a, b) => cmp2(a.type, b.type) || cmp2(a.from, b.from) || cmp2(a.to, b.to));
    const contentSha256 = contentHash({
      schemaVersion: VERSION,
      observations: [...records2.values()].sort((a, b) => cmp2(a.observationId, b.observationId)),
      claims: [...claims.values()].sort((a, b) => cmp2(a.claimId, b.claimId)),
      edges
    });
    const replayHash32 = hash32(JSON.stringify([VERSION, caseId, world, asOf, contentSha256])).toString(16).padStart(8, "0");
    return {
      schemaVersion: VERSION,
      counts: {
        observations: originals.size,
        derivatives: records2.size - originals.size,
        documents: records2.size,
        sources: sources.size,
        claims: claims.size,
        produced: records2.size,
        derivedFrom,
        supports,
        contradicts,
        edges: edges.length
      },
      contentSha256,
      replayHash32,
      edges
    };
  }

  // workstreams/population-runtime/src/review-projection.mjs
  function eligible2(snapshot) {
    const world = snapshot.worldTimeMs, asof = snapshot.livingWing.knowledgeTimeMs;
    const records2 = snapshot.livingWing.scenario.observations;
    const received = filterObservationsByKnowledgeTime(new Map(records2.map((o, i) => [String(i), o])), asof);
    const seen = /* @__PURE__ */ new Map(), ambiguous = /* @__PURE__ */ new Set();
    for (const [i, o] of records2.entries()) {
      if (!received.has(String(i)) || !o.observationId || !o.sourceId || !Number.isFinite(o.receivedTime) || !Number.isFinite(o.captureTime) || o.captureTime > world || !Array.isArray(o.observedInterval) || o.observedInterval.length !== 2 || !o.observedInterval.every(Number.isFinite) || o.observedInterval[0] > o.observedInterval[1] || recordState(o, 0, world, asof, []) !== "AVAILABLE") continue;
      const prev = seen.get(o.observationId);
      if (prev && canonical2(prev) !== canonical2(o)) ambiguous.add(o.observationId);
      else if (!prev) seen.set(o.observationId, o);
    }
    return [...seen.values()].filter((o) => !ambiguous.has(o.observationId));
  }
  function assess(records2) {
    const subject = "resident-morrison";
    const report = records2.filter((o) => o.observationId === "obs-staff-log-01" && o.sourceId === "staff-roster-feed" && o.observedSubject === subject && o.epistemicStatus === "REPORTED" && o.measurement?.note === "Escort pool exhausted (1/3 active); triage slot delayed");
    const physical = evaluateCorroboration(records2, subject, "Physical triage non-attendance", { supporting: report.map((o) => o.observationId) });
    return { subject, claimId: "review-triage-report", proposition: "An available synthetic report describes an escort-related triage delay.", status: report.length ? "REPORT_PRESENT" : "UNRESOLVED", basis: report.map((o) => ({ observationId: o.observationId, sourceId: o.sourceId, originId: deriveOriginId(o), effectiveRecordSha256: createHash("sha256").update(canonical2(o)).digest("hex"), provenance: o.provenance, limitations: o.limitations })), physicalAttendanceStatus: determineInferenceStatus(physical.supporting, physical.contradicting, physical.supporting.length + physical.contradicting.length) };
  }
  function createReview() {
    const living = createLivingWingRuntime(), excluded = /* @__PURE__ */ new Set(), history = [];
    const paperwork = (raw, filter = excluded) => projectPaperwork(raw.worldTimeMs, raw.livingWing.knowledgeTimeMs, filter);
    const contains2 = (p, id3) => p.observations.some((row) => row.sourceId === id3 || row.derivatives.some((d) => d.sourceId === id3));
    const legacy = (raw, filter) => eligible2(raw).filter((o) => !filter.has(o.sourceId) && !o.provenance?.chain?.some((id3) => filter.has(id3)));
    function sourceAvailable(raw, id3, filter) {
      return legacy(raw, filter).some((o) => o.sourceId === id3) || contains2(paperwork(raw, filter), id3);
    }
    function canRestore(raw, id3) {
      if (!excluded.has(id3)) return false;
      const trial = new Set(excluded);
      trial.delete(id3);
      return sourceAvailable(raw, id3, trial);
    }
    function project(raw) {
      const lw = raw.livingWing;
      const { unavailableObservationCount: ignored, ...scenario } = lw.scenario;
      const observations = legacy(raw, excluded).map((o) => {
        if (o.observedInterval[1] <= lw.knowledgeTimeMs) return o;
        const { observedInterval, ...record } = o;
        return record;
      });
      const administrativeReview = paperwork(raw);
      return { ...raw, livingWing: { ...lw, scenario: { ...scenario, observations, reviewClaim: assess(observations), administrativeReview, b3Summary: b3Summary(administrativeReview) } } };
    }
    return { snapshot: () => project(living.snapshot()), compare(sourceId) {
      const raw = living.snapshot(), current = paperwork(raw);
      if (typeof sourceId !== "string" || !contains2(current, sourceId)) throw Error("Review operation unavailable");
      const alternate = paperwork(raw, /* @__PURE__ */ new Set([...excluded, sourceId]));
      const byId = new Map(alternate.claims.map((c) => [c.claimId, c.status]));
      return { mode: "COUNTERFACTUAL", changes: current.claims.filter((c) => byId.get(c.claimId) !== c.status).map((c) => ({ claimId: c.claimId, from: c.status, to: byId.get(c.claimId) })) };
    }, command(c) {
      if (c.action !== "withdraw" && c.action !== "restore") return project(living.command(c));
      const raw = living.snapshot();
      const id3 = c.action === "restore" && c.sourceId === void 0 ? [...excluded].reverse().find((id4) => canRestore(raw, id4)) : c.sourceId;
      if (typeof id3 !== "string" || !(c.action === "restore" ? canRestore(raw, id3) : sourceAvailable(raw, id3, excluded))) throw Error("Review operation unavailable");
      toggleReviewedSource(excluded, history, id3);
      return project(raw);
    } };
  }

  // workstreams/population-runtime/src/reference-cognition.mjs
  var REFERENCE_ID = "paeio-reference-environment-001";
  var RESULT_SCHEMA = "paeio.cognition.result.v1";
  var SCENARIO_ID = "px18-paperfinch";
  var CASE_ID2 = "case-paperfinch";
  var CLAIM_ID = "paperfinch-appointment";
  var QUESTION_ID = "ref001-paperfinch-documentary";
  var PREDICATE = "documented_as_confirmed";
  var SUBJECT_TYPE = "SYNTHETIC_CASE";
  var LAB_POLICY = "paperfinch-symmetric-likelihood-demo.v1";
  var MAX_CLOCK = 12e4;
  var digest = (obj) => createHash("sha256").update(canonical2(obj)).digest("hex");
  var validTime = (n) => Number.isSafeInteger(n) && n >= 0 && n <= MAX_CLOCK;
  var checkClocks = (w, k) => {
    if (!validTime(w) || !validTime(k)) throw new RangeError("Expected independent PX-18 elapsed-millisecond clocks within the replay window");
  };
  var ref = ({ observationId, sourceId, originId, effectiveRecordSha256 }) => ({ observationId, sourceId, originId, effectiveRecordSha256 });
  var docs = (paper) => paper.observations.flatMap((o) => [o, ...o.derivatives]);
  var byObs = (a, b) => cmp(a.observationId, b.observationId);
  var validHash = (h) => typeof h === "string" && /^[a-f0-9]{64}$/.test(h);
  var validPolicy = (p) => p === void 0 || p === LAB_POLICY;
  function validateRecord(row) {
    const { effectiveRecordSha256, originId, derivatives: _nested, ...canonicalRecord } = row;
    if (row.dataOrigin !== "SYNTHETIC" || row.epistemicStatus !== "REPORTED" || row.observedSubject !== CASE_ID2 || typeof originId !== "string" || !originId || deriveOriginId(canonicalRecord) !== originId || !validHash(effectiveRecordSha256) || digest(canonicalRecord) !== effectiveRecordSha256) {
      throw new TypeError("Invalid effective synthetic reference record");
    }
  }
  function compile(paper) {
    if (paper?.mode !== "EVIDENCE" || paper.caseId !== CASE_ID2) throw new TypeError("Unsupported projected case");
    const { worldTimeMs, knowledgeTimeMs } = paper;
    checkClocks(worldTimeMs, knowledgeTimeMs);
    const summary = b3Summary(paper);
    const claim = paper.claims.find((c) => c.claimId === CLAIM_ID && c.topic === "appointment");
    if (!claim) throw new TypeError("Missing registered proposition");
    const produced = new Set(summary.edges.filter((e) => e.type === "PRODUCED").map((e) => e.to));
    const admitted = docs(paper).filter((row) => produced.has(row.observationId)).sort(byObs);
    for (const row of admitted) validateRecord(row);
    const originals = new Map(admitted.filter((o) => o.documentRole === "ORIGINAL").map((o) => [o.observationId, o]));
    const basis = summary.edges.filter((edge) => edge.to === CLAIM_ID && ["SUPPORTS", "CONTRADICTS"].includes(edge.type)).map((e) => {
      const row = originals.get(e.from);
      if (!row || !claim.basis.some((item) => item.relation === e.type && canonical2(ref(item)) === canonical2(ref(row)))) {
        throw new TypeError("Current original evidence basis required");
      }
      return { ...ref(row), relation: e.type };
    }).sort((a, b) => byObs(a, b) || cmp(a.relation, b.relation));
    if (basis.length !== claim.basis.length) throw new TypeError("Unresolved, stale or duplicate proposition basis");
    const byBasis = new Map(basis.map((item) => [item.observationId, item.relation]));
    if (byBasis.size !== basis.length) throw new TypeError("Conflicting assertion for one evidence record");
    const normalized = admitted.map((row) => {
      const relation = byBasis.get(row.observationId);
      const assertions = relation ? [
        { hypothesisId: "documented_confirmed", relation: relation === "SUPPORTS" ? "support" : "contradict", basis: CLAIM_ID },
        { hypothesisId: "requested_only", relation: relation === "CONTRADICTS" ? "support" : "contradict", basis: CLAIM_ID }
      ] : [];
      return adaptWorldCoreObservation(row, {
        originId: row.originId,
        availableAt: row.receivedTime,
        assertions,
        uncertainty: "SYNTHETIC_REPORTED_DOCUMENT_NOT_PHYSICAL_OUTCOME"
      });
    });
    const sources = /* @__PURE__ */ new Map();
    for (const { source } of normalized) {
      const prev = sources.get(source.id);
      if (prev && prev.originId !== source.originId) throw new TypeError("Ambiguous source origin");
      sources.set(source.id, source);
    }
    return { summary, claim, basis, admitted, originals, abductionInput: {
      question: {
        id: QUESTION_ID,
        kind: "documentary_confirmation",
        text: claim.proposition,
        interval: [0, worldTimeMs],
        context: ["Synthetic Paperfinch filings"],
        assumptions: ["Only explicit admitted original rubric bindings vote."],
        missingInformation: ["Physical attendance is outside this proposition."]
      },
      sources: [...sources.values()],
      observations: normalized.map((o) => o.observation),
      constraints: []
    } };
  }
  function beliefs(policy, basis, originals) {
    if (!policy) return { status: "ABSTAIN", reason: "NO_APPLICABLE_LIKELIHOODS" };
    if (!basis.length) return { status: "ABSTAIN", reason: "NO_ADMITTED_ASSERTIONS" };
    for (let i = 0; i < basis.length; i++) for (let j = 0; j < i; j++) {
      if (basis[i].originId === basis[j].originId || !areIndependent(originals.get(basis[i].observationId), originals.get(basis[j].observationId))) {
        return { status: "ABSTAIN", reason: "DEPENDENT_LIKELIHOODS_UNMODELLED" };
      }
    }
    let logOdds = 0;
    const receiptTime = (item) => originals.get(item.observationId).receivedTime;
    const updates = [...basis].sort((a, b) => receiptTime(a) - receiptTime(b) || byObs(a, b)).map((item) => {
      const logLikelihoodRatio = item.relation === "SUPPORTS" ? Math.log(3) : -Math.log(3);
      logOdds += logLikelihoodRatio;
      return { evidence: ref(item), receiptTimeMs: receiptTime(item), logLikelihoodRatio, posterior: 1 / (1 + Math.exp(-logOdds)) };
    });
    return {
      status: "SYNTHETIC_MODEL_BELIEF",
      policy,
      prior: 0.5,
      positiveSignalGivenHypothesis: 0.75,
      positiveSignalGivenComplement: 0.25,
      conditionalIndependenceAssumed: true,
      calibrated: false,
      posterior: updates.at(-1).posterior,
      updates
    };
  }
  function buildResult(paper, probabilityPolicy) {
    if (!validPolicy(probabilityPolicy)) throw new TypeError("Unknown probability policy");
    const { summary, claim, basis, admitted, originals, abductionInput } = compile(paper);
    const clocks = { worldTimeMs: paper.worldTimeMs, knowledgeTimeMs: paper.knowledgeTimeMs };
    const reasoned = reason(abductionInput, { worldTime: clocks.worldTimeMs, knowledgeTime: clocks.knowledgeTimeMs });
    const hypotheses = reasoned.hypotheses.map((h) => ({
      id: h.id,
      classification: h.classification,
      supportingObservationIds: h.supports.map((r) => r.observationId).sort(cmp),
      contradictingObservationIds: h.contradictions.map((r) => r.observationId).sort(cmp),
      independentSupportOrigins: [...h.independentSupportOrigins]
    }));
    const conclusion = hypotheses.find((h) => h.id === "documented_confirmed");
    if (claim.status === "DISPUTED" !== (conclusion.classification === "DISPUTED")) throw new Error("Rule and abduction conflict check disagreed");
    const result = {
      schemaVersion: RESULT_SCHEMA,
      referenceId: REFERENCE_ID,
      scenarioId: SCENARIO_ID,
      clockDomain: "PX18_ELAPSED_MS",
      spatialContext: {
        localFrameId: "paeio-wing-local-v1",
        sceneIndexId: "px18-room-index-v1",
        geographicReference: "WGS84",
        geographicRegistration: "UNREGISTERED",
        physicalCorrespondence: false
      },
      clocks,
      evidence: {
        type: "ADMITTED_SYNTHETIC_REPORTS",
        sourceContract: summary.schemaVersion,
        contentSha256: summary.contentSha256,
        observationRefs: admitted.map((row) => ({
          ...ref(row),
          kind: row.documentRole,
          captureTimeMs: row.captureTime,
          receiptTimeMs: row.receivedTime,
          intervalMs: [...row.observedInterval],
          epistemicStatus: row.epistemicStatus
        })),
        edges: summary.edges
      },
      inference: {
        type: "DOCUMENTARY_RECONSTRUCTION",
        proposition: {
          propositionId: CLAIM_ID,
          predicateId: PREDICATE,
          arguments: [{ entityType: SUBJECT_TYPE, entityId: CASE_ID2 }],
          text: claim.proposition
        },
        basis,
        rules: { ruleSetId: "paperfinch-rubric.v1", documentaryStatus: claim.status, physicalOutcome: "NOT_ESTABLISHED" },
        abduction: {
          engine: "paneye.abduction/documentary_confirmation.v1",
          hypotheses,
          preferredHypothesisId: reasoned.preferred,
          scope: "DOCUMENTS_ONLY_NOT_PHYSICAL_EVENT"
        },
        belief: beliefs(probabilityPolicy, basis, originals)
      },
      forecast: { status: "ABSTAIN", reason: "NO_QUALIFIED_REFERENCE_FORECAST_BINDING" },
      counterfactual: { status: "NOT_RUN" },
      governance: { executionAuthorized: false, personLevelScoring: false, humanAuthorityRequired: true }
    };
    return { ...result, snapshotSha256: digest(result) };
  }
  function projectReferenceCognition(snapshot, { probabilityPolicy } = {}) {
    const wing = snapshot?.livingWing;
    const paper = wing?.scenario?.administrativeReview;
    if (!paper || snapshot.worldTimeMs !== paper.worldTimeMs || wing.knowledgeTimeMs !== paper.knowledgeTimeMs) {
      throw new TypeError("Missing or mismatched canonical review projection");
    }
    return buildResult(paper, probabilityPolicy);
  }

  // workstreams/population-runtime/src/reference-rules.mjs
  var REGISTRY = Object.freeze({
    "paperfinch-appointment": "documented_as_confirmed",
    "paperfinch-obligation": "documents_response_obligation",
    "paperfinch-activity": "documents_listed_activity",
    "paperfinch-accommodation": "documents_accommodation_request",
    "paperfinch-procedure": "documents_review_procedure",
    "paperfinch-disposition": "documents_disposition"
  });
  var OPS = /* @__PURE__ */ new Set(["testimony", "precedes", "same_lineage", "spatial_compatible", "admitted", "candidate_possible", "all", "any", "not"]);
  var candidates = /* @__PURE__ */ new Set(["affirmed_reading", "opposing_reading"]);
  var identifier2 = (x) => typeof x === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(x);
  var ref2 = ({ observationId, sourceId, originId, effectiveRecordSha256 }) => ({ observationId, sourceId, originId, effectiveRecordSha256 });
  var status = (positive, negative) => positive ? negative ? "DISPUTED" : "SUPPORTED" : negative ? "CONTRADICTED" : "UNRESOLVED";
  var bits = { SUPPORTED: [true, false], CONTRADICTED: [false, true], DISPUTED: [true, true], UNRESOLVED: [false, false] };
  var sha = (x) => createHash("sha256").update(canonical2(x)).digest("hex");
  var no = (reason2) => ({ status: "UNRESOLVED", reason: reason2, basis: [] });
  var orderedUnique = (ids) => [...new Set(ids)].sort(cmp);
  function compilePlan(plan) {
    if (!Array.isArray(plan) || plan.length < 1 || plan.length > 32) throw new TypeError("Expected 1\u201332 rule nodes");
    const byId = /* @__PURE__ */ new Map();
    for (const node of plan) {
      if (!node || !identifier2(node.id) || !OPS.has(node.op) || byId.has(node.id)) throw new TypeError("Unknown or duplicate rule node");
      const { id: id3, op, args } = node;
      if (!Array.isArray(args) || args.length > 16 || !args.every(identifier2) || new Set(args).size !== args.length) throw new TypeError("Invalid rule arguments");
      const count = op === "all" || op === "any" ? args.length : ["testimony", "admitted", "not"].includes(op) ? 1 : 2;
      if (args.length !== count || count < 1 || count > 16 || op === "testimony" && !Object.hasOwn(REGISTRY, args[0])) throw new TypeError("Invalid registered predicate or arity");
      byId.set(id3, { id: id3, op, args: ["all", "any"].includes(op) ? [...args].sort(cmp) : [...args] });
    }
    const done = /* @__PURE__ */ new Set(), active = /* @__PURE__ */ new Set(), order = [];
    function visit(id3) {
      if (active.has(id3) || !byId.has(id3)) throw new TypeError("Cyclic or unresolved rule dependency");
      if (done.has(id3)) return;
      active.add(id3);
      const node = byId.get(id3);
      if (["all", "any", "not"].includes(node.op)) node.args.forEach(visit);
      if (node.op === "candidate_possible") {
        if (byId.get(node.args[0])?.op !== "testimony" || !candidates.has(node.args[1])) throw new TypeError("Expected a documentary hypothesis and testimony dependency");
        visit(node.args[0]);
      }
      active.delete(id3);
      done.add(id3);
      order.push(node);
    }
    [...byId.keys()].sort(cmp).forEach(visit);
    return order;
  }
  function lineageIndex(records2, edges) {
    const parents = new Map([...records2.keys()].map((id3) => [id3, []]));
    for (const edge of edges) if (edge.type === "DERIVED_FROM") parents.get(edge.from).push(edge.to);
    for (const p of parents.values()) p.sort(cmp);
    function paths(id3) {
      const seen = /* @__PURE__ */ new Map([[id3, [id3]]]), todo = [id3];
      while (todo.length) {
        const child = todo.shift();
        for (const p of parents.get(child)) if (!seen.has(p)) {
          seen.set(p, [...seen.get(child), p]);
          todo.push(p);
        }
      }
      return seen;
    }
    return (a, b) => {
      for (const [x, px] of paths(a)) for (const [y, py] of paths(b)) {
        const rx = records2.get(x), ry = records2.get(y);
        if (x === y || rx.originId === ry.originId || !areIndependent(rx, ry)) return [...px, ...py];
      }
      return null;
    };
  }
  function testimony(claim, registryId, records2, edges, clocks) {
    if (!claim || !Object.hasOwn(bits, claim.status) || typeof claim.proposition !== "string") throw new TypeError("Invalid registered claim");
    const basis = edges.filter((e) => e.to === registryId && ["SUPPORTS", "CONTRADICTS"].includes(e.type)).map((e) => {
      const record = records2.get(e.from);
      if (!record || record.documentRole !== "ORIGINAL" || !claim.basis.some((b) => b.relation === e.type && canonical2(ref2(record)) === canonical2(ref2(b)))) throw new TypeError("Stale or invalid registered claim basis");
      return { observationId: e.from, relation: e.type };
    }).sort((a, b) => cmp(a.observationId, b.observationId) || cmp(a.relation, b.relation));
    if (basis.length !== claim.basis.length || new Set(basis.map((b) => b.observationId)).size !== basis.length) throw new TypeError("Ambiguous or ineligible registered claim basis");
    const sources = /* @__PURE__ */ new Map();
    const observations = basis.map((b) => {
      const row = records2.get(b.observationId), affirmative = b.relation === "SUPPORTS";
      const { source, observation } = adaptWorldCoreObservation(row, { originId: row.originId, availableAt: row.receivedTime, uncertainty: "DOCUMENTARY_ONLY", assertions: [
        { hypothesisId: "affirmed_reading", relation: affirmative ? "support" : "contradict", basis: registryId },
        { hypothesisId: "opposing_reading", relation: affirmative ? "contradict" : "support", basis: registryId }
      ] });
      const prev = sources.get(source.id);
      if (prev && prev.originId !== source.originId) throw new TypeError("Ambiguous claim origin");
      sources.set(source.id, source);
      return observation;
    });
    const result = reason({
      question: {
        id: registryId,
        kind: "documentary_proposition",
        text: claim.proposition,
        interval: [0, clocks.worldTimeMs],
        context: [],
        assumptions: ["Explicit original claims only."],
        missingInformation: ["No physical outcome is established."]
      },
      sources: [...sources.values()],
      observations,
      constraints: []
    }, { worldTime: clocks.worldTimeMs, knowledgeTime: clocks.knowledgeTimeMs });
    return {
      status: claim.status,
      reason: "CANONICAL_DOCUMENTARY_RULE",
      basis: basis.map((x) => x.observationId),
      proposition: { propositionId: registryId, predicateId: REGISTRY[registryId], subjectId: "case-paperfinch" },
      assertions: basis,
      alternatives: result.hypotheses.map((h) => ({ id: h.id, classification: h.classification, independentSupportOrigins: h.independentSupportOrigins }))
    };
  }
  var insideFrame = (o) => o.spatialFrame === "paeio-wing-local-v1";
  var region = (o) => o.measurement?.regionMetres;
  var bounds = (r) => !!r && [r.min, r.max].every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) && r.min.every((x, i) => x <= r.max[i]);
  function projectReferenceRules(snapshot, plan) {
    const program = compilePlan(plan);
    const v1 = projectReferenceCognition(snapshot);
    const paper = snapshot.livingWing.scenario.administrativeReview;
    const admitted = new Set(v1.evidence.observationRefs.map((r) => r.observationId));
    const rows = paper.observations.flatMap((row) => [row, ...row.derivatives]).filter((r) => admitted.has(r.observationId));
    const records2 = new Map(rows.map((r) => [r.observationId, r]));
    const claims = new Map(paper.claims.map((c) => [c.claimId, c]));
    const edges = v1.evidence.edges, lineage2 = lineageIndex(records2, edges), out = /* @__PURE__ */ new Map();
    for (const { id: id3, op, args } of program) {
      const [a, b] = args;
      let line;
      if (["all", "any", "not"].includes(op)) {
        const s = args.map((k) => bits[out.get(k).status]);
        const [t, f] = op === "not" ? [s[0][1], s[0][0]] : op === "all" ? [s.every((x) => x[0]), s.some((x) => x[1])] : [s.some((x) => x[0]), s.every((x) => x[1])];
        line = {
          status: status(t, f),
          reason: "COMPOSED_RULE",
          basis: orderedUnique(args.flatMap((k) => out.get(k).basis.map((r) => r.observationId))),
          ruleDependencies: args,
          disputedDependencies: orderedUnique(args.flatMap((k) => [...out.get(k).status === "DISPUTED" ? [k] : [], ...out.get(k).disputedDependencies ?? []]))
        };
      } else if (op === "candidate_possible") {
        const input = out.get(a), candidate = input.alternatives.find((x) => x.id === b);
        const translated = { STILL_POSSIBLE: "SUPPORTED", CONTRADICTED: "CONTRADICTED", IMPOSSIBLE: "CONTRADICTED", DISPUTED: "DISPUTED" };
        line = {
          status: translated[candidate.classification] ?? "UNRESOLVED",
          reason: "ABDUCTIVE_CANDIDATE_NOT_AN_ASSERTED_FACT",
          hypothesisId: b,
          basis: input.basis.map((r) => r.observationId),
          ruleDependencies: [a],
          disputedDependencies: input.status === "DISPUTED" ? [a] : []
        };
      } else if (op === "testimony") line = testimony(claims.get(a), a, records2, edges, v1.clocks);
      else if (!records2.has(a) || b && !records2.has(b)) line = no("NO_CURRENT_ADMITTED_OPERAND");
      else if (op === "admitted") line = { status: "SUPPORTED", reason: "ADMITTED_RECORD_NOT_EVENT_TRUTH", basis: [a] };
      else if (op === "precedes") {
        const x = records2.get(a).observedInterval, y = records2.get(b).observedInterval;
        line = { status: x[1] < y[0] ? "SUPPORTED" : "CONTRADICTED", reason: "STRICT_ADMITTED_INTERVAL_ORDER", basis: [a, b] };
      } else if (op === "same_lineage") {
        const witness = lineage2(a, b);
        line = witness ? { status: "SUPPORTED", reason: "DECLARED_DEPENDENCE_PATH", basis: witness } : { status: "UNRESOLVED", reason: "NO_DECLARED_DEPENDENCE_NOT_PROOF_OF_INDEPENDENCE", basis: [a, b] };
      } else {
        const x = records2.get(a), y = records2.get(b), rx = region(x), ry = region(y);
        if (!insideFrame(x) || !insideFrame(y) || !bounds(rx) || !bounds(ry)) line = { ...no("NO_COMPARABLE_LOCAL_REGION"), basis: [a, b] };
        else {
          const overlap = rx.min.every((lo, i) => lo <= ry.max[i] && ry.min[i] <= rx.max[i]);
          line = { status: overlap ? "SUPPORTED" : "CONTRADICTED", reason: "SAME_FRAME_REPORTED_REGION_OVERLAP_ONLY", basis: [a, b] };
        }
      }
      out.set(id3, { id: id3, op, ...line, basis: orderedUnique(line.basis).map((key) => ref2(records2.get(key))) });
    }
    const result = {
      schemaVersion: "paeio.cognition.result.v2",
      referenceId: REFERENCE_ID,
      scenarioId: SCENARIO_ID,
      clocks: v1.clocks,
      clockDomain: v1.clockDomain,
      spatialContext: v1.spatialContext,
      priorContract: "paeio.cognition.result.v1",
      inputEvidenceSha256: v1.evidence.contentSha256,
      rulePlanSha256: sha(program),
      results: [...out.values()].sort((a, b) => cmp(a.id, b.id)),
      interpretation: "GOVERNED_EVIDENCE_FINDINGS_NOT_PHYSICAL_OUTCOMES",
      forecast: v1.forecast,
      counterfactual: v1.counterfactual,
      governance: v1.governance
    };
    return { ...result, snapshotSha256: sha(result) };
  }

  // workstreams/population-runtime/src/workstation-rule-plan.mjs
  var WORKSTATION_RULE_PLAN = Object.freeze([
    { id: "claim", op: "testimony", args: ["paperfinch-appointment"] },
    { id: "reading", op: "candidate_possible", args: ["claim", "affirmed_reading"] },
    { id: "order", op: "precedes", args: ["obs-paperfinch-register", "obs-paperfinch-confirmation"] },
    { id: "candidate", op: "all", args: ["order", "reading"] },
    { id: "space", op: "spatial_compatible", args: ["obs-paperfinch-register", "obs-paperfinch-confirmation"] },
    { id: "copy", op: "same_lineage", args: ["obs-paperfinch-copy", "obs-paperfinch-register"] },
    { id: "exception", op: "admitted", args: ["obs-paperfinch-exception"] }
  ].map((node) => Object.freeze({ ...node, args: Object.freeze(node.args) })));

  // ../shim/fs.mjs
  var Bytes = class extends Uint8Array {
    toString() {
      return new TextDecoder().decode(this);
    }
  };
  var MAP = { "px18-room-index-v1.json": "/models/px18-room-index-v1.json", "profile.json": "/refenv-001/profile.json" };
  async function readFile(u) {
    const name = String(u).split("/").pop();
    const r = await fetch(new URL("." + (MAP[name] ?? "/" + name), document.baseURI));
    if (!r.ok) throw new Error("Missing hosted fixture " + name);
    return new Bytes(await r.arrayBuffer());
  }

  // programme-b/reference-001/reconstruction/scenarios.mjs
  var subjectId = "ref001-reconstruction-marker";
  var SEEN = "ref001-observation-";
  var SRC = "ref001-source-";
  var nodeReport = (key, nodeId, observedInterval, {
    captureTime = observedInterval[1],
    receivedTime = captureTime + 500,
    source = key,
    root,
    parents = [],
    observationType = "sensor",
    spatialFrame = "px18-local-y-up",
    kind = "navigation_node_report",
    coverageRoomId = "A-2-R-KITSTORE"
  } = {}) => ({
    observationId: SEEN + key,
    sourceId: SRC + source,
    observedSubject: subjectId,
    subjectKind: "SYNTHETIC_TEST_MARKER",
    observationType,
    observedInterval,
    captureTime,
    receivedTime,
    spatialFrame,
    dataOrigin: "SYNTHETIC",
    epistemicStatus: observationType === "sensor" ? "RECORDED" : "REPORTED",
    clockDomain: "PX18_SIMULATION_ELAPSED_MS",
    measurement: kind === "navigation_node_report" ? { kind, nodeId, timeSemantics: "VISIT_IN_INTERVAL" } : { kind, roomId: coverageRoomId, mode: "SYNTHETIC_TEST_INSTRUMENT_ONLY" },
    provenance: {
      sourceId: SRC + source,
      sourceType: observationType,
      captureTime,
      chain: root ? [SRC + root, SRC + source] : [SRC + source],
      artifactId: "ref001-abduction-qualification-fixture",
      revision: "1"
    },
    derivedFrom: parents.map((p) => SEEN + p),
    limitations: ["Authored synthetic report; no physical location, identity or observed intervening path."]
  });
  var query = (anchorWindowsMs, overrides = {}) => ({
    schemaVersion: "paeio.reconstruction.request.v1",
    subjectId,
    coverageRoomId: "A-2-R-KITSTORE",
    anchorWindowsMs,
    worldTimeMs: 42e3,
    knowledgeTimeMs: 42e3,
    ...overrides
  });
  function scenarios() {
    const start = nodeReport("start", "n-visitor", [1e4, 1e4]);
    const end = nodeReport("end", "n-cor-n", [38e3, 38e3], { receivedTime: 39e3, observationType: "human" });
    const copy2 = nodeReport("copy", "n-cor-n", [38e3, 38e3], { captureTime: 39200, receivedTime: 39800, root: "end", parents: ["end"], observationType: "institutional_record" });
    const alt = nodeReport("counter", "n-cell-a", [38e3, 38e3], { captureTime: 40500, receivedTime: 41500, observationType: "human" });
    const partial = nodeReport("collection", null, [1e4, 2e4], { kind: "collection_coverage", spatialFrame: "paeio-wing-local-v1" });
    const endWindows = [[1e4, 1e4], [37800, 38200]];
    return {
      ambiguous: { records: [start, end, copy2, partial], query: query(endWindows) },
      conflict: { records: [start, end, copy2, alt, partial], query: query(endWindows) },
      incomplete: { records: [start, end, copy2, partial], query: query(endWindows, { knowledgeTimeMs: 38500 }) },
      unreachableUnderBound: { records: [start, nodeReport("too-early", "n-cor-n", [15e3, 15e3])], query: query([[1e4, 1e4], [15e3, 15e3]]) },
      threeAnchors: { records: [start, nodeReport("mid", "n-atrium", [17e3, 18e3], { observationType: "human" }), end, copy2], query: query([[1e4, 1e4], [17e3, 18e3], [37800, 38200]]) },
      chainedRejection: {
        records: [start, nodeReport("wide-mid", "n-atrium", [15e3, 18e3]), nodeReport("soon", "n-cor-n", [24500, 24500])],
        query: query([[1e4, 1e4], [15e3, 18e3], [24500, 24500]])
      },
      blockedDirection: { records: [nodeReport("south", "n-cor-n", [1e4, 1e4]), nodeReport("triage", "n-triage", [38e3, 38e3])], query: query(endWindows) }
    };
  }

  // workstreams/population-runtime/src/reference-spatial.mjs
  var GEOMETRY_SHA = "a2aeb8eaf41c0e845264bcde1dcac8014a4533c83eea55cf8d9e384c8f768dac";
  var PROFILE_SHA = "87a26c2de681a62a46807eb093a65832021b068dfbe85ef1773ebf542f0e933b";
  var SPATIAL_REQUEST = "paeio.spatial-reasoning.request.v1";
  var frame = WING_SPATIAL_REFERENCE.frameId;
  var domain = "PX18_SIMULATION_ELAPSED_MS";
  var rawSha = (b) => createHash("sha256").update(b).digest("hex");
  var hash = (o) => rawSha(canonical2(o));
  var time = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 12e4;
  var id = (x) => typeof x === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,100}$/.test(x);
  var vector = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  var box = (b) => b && vector(b.min) && vector(b.max) && b.min.every((x, i) => x <= b.max[i]);
  var overlaps = (a, b) => a.min.every((x, i) => x <= b.max[i] && b.min[i] <= a.max[i]);
  var contains = (a, b) => a.min.every((x, i) => x <= b.min[i] && a.max[i] >= b.max[i]);
  var verifiedScenes = /* @__PURE__ */ new WeakSet();
  var validScopes = /* @__PURE__ */ new Set(["SYNTHETIC_TEST_MARKER", "SYNTHETIC_TEST_EQUIPMENT"]);
  var limits = { records: 128, parents: 8, sourceHistory: 64, bytes: 262144 };
  function requireThat(ok, message) {
    if (!ok) throw new TypeError(message);
  }
  function loadSpatialReference(roomIndexBytes, profileBytes) {
    requireThat(rawSha(roomIndexBytes) === GEOMETRY_SHA && rawSha(profileBytes) === PROFILE_SHA, "Unrecognized geometry or owner profile");
    const m = JSON.parse(roomIndexBytes), p = JSON.parse(profileBytes);
    requireThat(m.schema === "paeio.room-index/1" && m.indexId === "px18-room-index-v1" && m.frameId === frame && m.units === WING_SPATIAL_REFERENCE.units && canonical2(m.axes) === canonical2(WING_SPATIAL_REFERENCE.axes) && m.dataOrigin === "SYNTHETIC" && m.registration === "SYNTHETIC_LOCAL_ONLY" && WING_SPATIAL_REFERENCE.handedness === "right-handed" && p.schema === "paeio.reference-environment/1" && p.id === "PAEIO-REFENV-001" && p.spatial.wingFrameId === frame && p.time.clockDomain === domain && p.spatial.siteRegistration === "UNQUALIFIED" && p.equipment.approvedBinding === null && p.equipment.approvedTemporalMapping === null && p.equipment.measurementUnit === null && p.equipment.admittedForecastSource === null, "Incompatible spatial or time contract");
    const rooms = /* @__PURE__ */ new Map();
    for (const room of m.rooms) {
      requireThat(id(room.roomId) && box(room.boundsWing) && room.dataOrigin === "SYNTHETIC" && !rooms.has(room.roomId), "Invalid room index row");
      rooms.set(room.roomId, room.boundsWing);
    }
    function resolve(region2) {
      if (!box(region2)) return { status: "UNRESOLVED", reason: "NO_VALID_REGION" };
      const candidates2 = [...rooms].filter(([, b]) => overlaps(b, region2));
      if (candidates2.length !== 1 || !contains(candidates2[0][1], region2)) return { status: "UNRESOLVED", reason: "NO_UNIQUE_CONTAINING_INDEXED_ROOM" };
      return { status: "COMPATIBLE", roomId: candidates2[0][0] };
    }
    const scene2 = Object.freeze({
      has: (id3) => rooms.has(id3),
      resolve,
      context: Object.freeze({
        referenceId: p.id,
        profileRevision: p.profileRevision,
        profileSha256: PROFILE_SHA,
        geometrySha256: GEOMETRY_SHA,
        indexId: m.indexId,
        frameId: frame,
        units: m.units,
        clockDomain: domain,
        registration: "SYNTHETIC_LOCAL_ONLY",
        roomCount: rooms.size
      })
    });
    verifiedScenes.add(scene2);
    return scene2;
  }
  var metadata = (row) => ({
    observationId: row.observationId,
    sourceId: row.sourceId,
    originId: deriveOriginId(row),
    recordSha256: hash(row),
    artifactId: row.provenance.artifactId,
    sourceRevision: row.provenance.revision
  });
  var inRange = (t, win) => win[0] <= t && t <= win[1];
  var times = (x) => Array.isArray(x) && x.length === 2 && x.every(time) && x[0] <= x[1];
  function validateRecord2(r) {
    requireThat(r && id(r.observationId) && id(r.sourceId) && id(r.observedSubject) && r.dataOrigin === "SYNTHETIC" && validScopes.has(r.subjectKind) && ["sensor", "human", "institutional_record"].includes(r.observationType) && ["RECORDED", "REPORTED"].includes(r.epistemicStatus) && r.clockDomain === domain && time(r.captureTime) && time(r.receivedTime) && times(r.observedInterval) && r.observedInterval[1] <= r.captureTime && r.captureTime <= r.receivedTime && r.provenance?.sourceId === r.sourceId && r.provenance.captureTime === r.captureTime && id(r.provenance.artifactId) && id(r.provenance.revision) && Array.isArray(r.provenance.chain) && r.provenance.chain.length > 0 && r.provenance.chain.length <= 8 && r.provenance.chain.every(id) && r.provenance.chain.at(-1) === r.sourceId && Array.isArray(r.limitations) && r.limitations.length > 0 && r.limitations.every((x) => typeof x === "string") && Array.isArray(r.derivedFrom) && r.derivedFrom.length <= limits.parents && r.derivedFrom.every(id) && new Set(r.derivedFrom).size === r.derivedFrom.length && !r.derivedFrom.includes(r.observationId) && r.measurement && typeof r.measurement === "object", "Invalid synthetic observation");
  }
  function admit(records2, clocks, denied) {
    const current = /* @__PURE__ */ new Map(), ambiguous = /* @__PURE__ */ new Set();
    const { worldTimeMs: w, knowledgeTimeMs: k } = clocks;
    for (const r of records2) {
      if (r.captureTime > w || recordState(r, 0, w, k, [...denied]) !== "AVAILABLE" || r.provenance.chain.some((x) => denied.has(x))) continue;
      if (current.has(r.observationId) && hash(current.get(r.observationId)) !== hash(r)) ambiguous.add(r.observationId);
      else current.set(r.observationId, r);
    }
    for (const key of ambiguous) current.delete(key);
    const admitted = /* @__PURE__ */ new Map();
    for (let changed = true; changed; ) {
      changed = false;
      for (const key of [...current.keys()].sort(cmp)) {
        if (admitted.has(key)) continue;
        const r = current.get(key);
        if (!r.derivedFrom.every((k2) => admitted.has(k2) && admitted.get(k2).observedSubject === r.observedSubject && admitted.get(k2).subjectKind === r.subjectKind && admitted.get(k2).receivedTime <= r.receivedTime)) continue;
        admitted.set(key, r);
        changed = true;
      }
    }
    return admitted;
  }
  function ancestry(r, rows) {
    const out = /* @__PURE__ */ new Map(), todo = [r];
    while (todo.length) {
      const x = todo.pop();
      if (out.has(x.observationId)) continue;
      out.set(x.observationId, x);
      for (const key of x.derivedFrom) todo.push(rows.get(key));
    }
    return [...out.values()];
  }
  var depends = (a, b, rows) => ancestry(a, rows).some((x) => ancestry(b, rows).some((y) => x.observationId === y.observationId || !areIndependent(x, y)));
  function position(scene2, row) {
    if (row.spatialFrame !== frame) return { status: "UNRESOLVED", reason: "FRAME_NOT_QUALIFIED" };
    const m = row.measurement;
    if (m.kind === "position_region") {
      if (row.observationType !== "sensor" || m.unit !== "metres") return { status: "UNRESOLVED", reason: "POSITION_UNIT_OR_MODALITY_UNQUALIFIED" };
      return scene2.resolve(m.region);
    }
    if (m.kind === "room_report" && ["human", "institutional_record"].includes(row.observationType) && scene2.has(m.roomId)) {
      return { status: "COMPATIBLE", roomId: m.roomId };
    }
    return { status: "UNRESOLVED", reason: "NO_COMPARABLE_LOCATION" };
  }
  function temporalUnion(rows, [from, to]) {
    const windows = rows.map((r) => [Math.max(from, r.observedInterval[0]), Math.min(to, r.observedInterval[1])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const union = [], gaps = [];
    for (const w of windows) {
      const last = union.at(-1);
      if (last && last[1] >= w[0]) last[1] = Math.max(last[1], w[1]);
      else union.push(w);
    }
    let cursor = from;
    for (const [a, b] of union) {
      if (a > cursor) gaps.push([cursor, a]);
      cursor = b;
    }
    if (cursor < to) gaps.push([cursor, to]);
    return { durationMs: union.reduce((t, w) => t + w[1] - w[0], 0), gaps };
  }
  function coverage(rows, query3) {
    const [from, to] = query3.intervalMs;
    const receipts = rows.filter((r) => r.derivedFrom.length === 0 && r.observationType === "sensor" && r.spatialFrame === frame && r.measurement.kind === "collection_coverage" && r.measurement.roomId === query3.roomId && r.measurement.mode === "SYNTHETIC_TEST_INSTRUMENT_ONLY" && r.observedInterval[1] >= from && r.observedInterval[0] <= to);
    const { durationMs: coveredMs, gaps } = temporalUnion(receipts, query3.intervalMs);
    return {
      status: coveredMs === to - from ? "DECLARED_FULL" : coveredMs > 0 ? "DECLARED_PARTIAL" : "UNKNOWN",
      coveredMs,
      requestedMs: to - from,
      undeclaredIntervalsMs: gaps,
      basis: receipts.map(metadata),
      interpretation: "COLLECTION_DECLARATION_ONLY_NOT_DETECTION_OR_ABSENCE"
    };
  }
  function evaluate(scene2, admitted, query3, clocks) {
    const selected = [...admitted.values()].filter((r) => r.observedSubject === query3.subjectId && r.subjectKind === query3.subjectKind).sort((a, b) => cmp(a.observationId, b.observationId));
    const observations = selected.map((r) => ({
      ...metadata(r),
      observationType: r.observationType,
      epistemicStatus: r.epistemicStatus,
      intervalMs: [...r.observedInterval],
      captureTimeMs: r.captureTime,
      receiptTimeMs: r.receivedTime,
      derivedFrom: [...r.derivedFrom]
    }));
    const [start, end] = query3.intervalMs;
    const located = selected.filter((r) => ["position_region", "room_report"].includes(r.measurement.kind) && r.observedInterval[1] >= start && r.observedInterval[0] <= end).map((r) => ({ r, resolution: position(scene2, r) }));
    const positions = located.map(({ r, resolution }) => ({ observationId: r.observationId, original: r.derivedFrom.length === 0, ...resolution }));
    const direct = located.filter((x) => !x.r.derivedFrom.length && x.resolution.status === "COMPATIBLE");
    const endpoints = [start, end].map((t) => {
      const at = direct.filter(({ r }) => inRange(t, r.observedInterval));
      const supports = at.filter((x) => x.resolution.roomId === query3.roomId), opposes = at.filter((x) => x.resolution.roomId !== query3.roomId);
      const status2 = supports.length ? opposes.length ? "DISPUTED" : "SUPPORTED" : opposes.length ? "CONTRADICTED" : "UNRESOLVED";
      return { atMs: t, status: status2, support: supports.map((x) => metadata(x.r)), opposition: opposes.map((x) => metadata(x.r)) };
    });
    const sourceRelations = [];
    for (let i = 0; i < located.length; i++) for (let j = 0; j < i; j++) {
      const a = located[j].r, b = located[i].r;
      if (depends(a, b, admitted)) sourceRelations.push({ from: a.observationId, to: b.observationId, type: "DECLARED_DEPENDENCE" });
    }
    const cov = coverage(selected, query3);
    const affirmative = new Set(endpoints.flatMap((x) => x.support.map((o) => o.observationId))), negative = new Set(endpoints.flatMap((x) => x.opposition.map((o) => o.observationId)));
    const conflicts = [];
    for (const a of direct.filter((x) => x.resolution.roomId === query3.roomId)) for (const b of direct.filter((x) => x.resolution.roomId !== query3.roomId)) {
      const from = Math.max(start, a.r.observedInterval[0], b.r.observedInterval[0]);
      const to = Math.min(end, a.r.observedInterval[1], b.r.observedInterval[1]);
      if (from > to) continue;
      conflicts.push({
        intervalMs: [from, to],
        support: metadata(a.r),
        opposition: metadata(b.r),
        dependence: depends(a.r, b.r, admitted) ? "DECLARED_DEPENDENCE" : "NO_DECLARED_PATH_NOT_PROOF_OF_INDEPENDENCE"
      });
      affirmative.add(a.r.observationId);
      negative.add(b.r.observationId);
    }
    const sources = /* @__PURE__ */ new Map();
    const engineRows = direct.filter(({ r }) => affirmative.has(r.observationId) || negative.has(r.observationId)).map(({ r }) => {
      const positive = affirmative.has(r.observationId);
      const o = adaptWorldCoreObservation(r, { originId: deriveOriginId(r), availableAt: r.receivedTime, uncertainty: "REPORTED_ENDPOINT_NOT_TRACK", assertions: [
        { hypothesisId: "compatible_endpoints", relation: positive ? "support" : "contradict", basis: "Declared-room endpoint report" },
        { hypothesisId: "other_room_reported", relation: positive ? "contradict" : "support", basis: "Declared-room endpoint report" }
      ] });
      requireThat(!sources.has(o.source.id) || sources.get(o.source.id).originId === o.source.originId, "Conflicting source-origin declarations");
      sources.set(o.source.id, o.source);
      return o.observation;
    });
    const abductive = reason({
      question: {
        id: "ref001-endpoints",
        kind: "synthetic_endpoint_compatibility",
        text: "Are the endpoint reports compatible with the declared synthetic room?",
        interval: query3.intervalMs,
        context: [],
        assumptions: ["Same-frame synthetic room index only."],
        missingInformation: ["Continuous presence is not established."]
      },
      observations: engineRows,
      sources: [...sources.values()],
      constraints: []
    }, { worldTime: clocks.worldTimeMs, knowledgeTime: clocks.knowledgeTimeMs });
    const both = endpoints.every((x) => x.support.length), contrary = endpoints.some((x) => x.opposition.length);
    const composed = conflicts.length ? "DISPUTED" : contrary ? "INCOMPATIBLE_ENDPOINT_REPORT" : both ? "ENDPOINTS_COMPATIBLE" : "UNRESOLVED";
    const interiorOtherRoom = direct.filter(({ r, resolution }) => resolution.roomId !== query3.roomId && r.observedInterval[0] > start && r.observedInterval[1] < end).map(({ r }) => metadata(r));
    const ready = composed === "ENDPOINTS_COMPATIBLE" && cov.status === "DECLARED_FULL" && !interiorOtherRoom.length;
    const assessment = {
      status: ready ? "ELIGIBLE_FOR_ENDPOINT_REVIEW" : "REVIEW_LIMITED",
      requires: ["COMPATIBLE_ENDPOINTS", "DECLARED_COLLECTION_WINDOW", "NO_COMPARABLE_REPORT_CONFLICT", "NO_INTERIOR_OTHER_ROOM_REPORT"],
      doesNotEstablish: "CONTINUITY_IDENTITY_OR_ABSENCE"
    };
    const result = {
      schemaVersion: "paeio.spatial-reasoning.result.v1",
      geometry: scene2.context,
      clocks,
      query: query3,
      evidence: { observations, positions, sourceRelations },
      findings: {
        assessment,
        conflicts,
        interiorOtherRoom,
        temporal: {
          intervalMs: query3.intervalMs,
          endpoints,
          compatibleReportGapsMs: temporalUnion(direct.filter((x) => x.resolution.roomId === query3.roomId).map((x) => x.r), query3.intervalMs).gaps
        },
        coverage: cov,
        continuity: { status: composed, continuousPresence: "NOT_ESTABLISHED", absence: "NOT_ESTABLISHED", spatialScope: "SYNTHETIC_ROOM_BOUNDS_ONLY" },
        alternatives: abductive.hypotheses.map((h) => ({ id: h.id, classification: h.classification, independentSupportOrigins: h.independentSupportOrigins }))
      },
      forecast: { status: "ABSTAIN", reason: "NO_OWNER_REVIEWED_EQUIPMENT_BINDING" },
      governance: { executionAuthorized: false, personLevelScoring: false }
    };
    return { ...result, snapshotSha256: hash(result) };
  }
  function createSpatialReview(scene2, records2) {
    requireThat(verifiedScenes.has(scene2), "Expected pinned spatial reference");
    requireThat(Array.isArray(records2) && records2.length <= limits.records, "Too many observations");
    const encoded = JSON.stringify(records2, (_, value) => {
      requireThat(value !== void 0 && (typeof value !== "number" || Number.isFinite(value)), "Observations must be finite JSON");
      return value;
    });
    requireThat(globalThis.__HostedBuffer.byteLength(encoded) <= limits.bytes, "Observation payload exceeds bound");
    records2.forEach(validateRecord2);
    const ledger = JSON.parse(encoded), omitted = /* @__PURE__ */ new Set(), history = [];
    ledger.forEach(validateRecord2);
    function read(q) {
      requireThat(q?.schemaVersion === SPATIAL_REQUEST && id(q.subjectId) && validScopes.has(q.subjectKind) && scene2.has(q.roomId) && times(q.intervalMs) && q.intervalMs[0] < q.intervalMs[1] && time(q.worldTimeMs) && time(q.knowledgeTimeMs) && q.intervalMs[1] <= q.worldTimeMs, "Incompatible spatial query");
      const clocks = { worldTimeMs: q.worldTimeMs, knowledgeTimeMs: q.knowledgeTimeMs };
      const query3 = { subjectId: q.subjectId, subjectKind: q.subjectKind, roomId: q.roomId, intervalMs: [...q.intervalMs] };
      return { query: query3, clocks };
    }
    const snapshot = (q) => {
      const { query: query3, clocks } = read(q);
      return evaluate(scene2, admit(ledger, clocks, omitted), query3, clocks);
    };
    function transition(action, sourceId, q) {
      const { query: query3, clocks } = read(q);
      requireThat(id(sourceId) && history.length < limits.sourceHistory && ["withdraw", "restore"].includes(action) && omitted.has(sourceId) === (action === "restore"), "Invalid source transition");
      const preview = new Set(omitted);
      if (action === "restore") preview.delete(sourceId);
      else preview.add(sourceId);
      const eligible3 = admit(ledger, clocks, action === "restore" ? preview : omitted);
      requireThat([...eligible3.values()].some((r) => r.sourceId === sourceId && r.observedSubject === query3.subjectId && r.subjectKind === query3.subjectKind), "Source unavailable for this review");
      const result = evaluate(scene2, admit(ledger, clocks, preview), query3, clocks);
      toggleReviewedSource(omitted, history, sourceId);
      return result;
    }
    return Object.freeze({ snapshot, transition });
  }

  // workstreams/population-runtime/src/reference-reconstruction.mjs
  var REQUEST = "paeio.reconstruction.request.v1";
  var GRAPH_SHA = "f140e055421152dbe5b6babda33d1b2ab38c7d449c998e1df81510705da53785";
  var FRAME = "px18-local-y-up";
  var MAX_SPEED_MPS = 2;
  var CAP = 96;
  var MAX_TRANSITIONS = 64;
  var hash2 = (x) => createHash("sha256").update(canonical2(x)).digest("hex");
  var id2 = (x) => typeof x === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,100}$/.test(x);
  var time2 = (x) => Number.isSafeInteger(x) && x >= 0 && x <= 12e4;
  var interval = (x) => Array.isArray(x) && x.length === 2 && x.every(time2) && x[0] <= x[1];
  var check = (x, msg) => {
    if (!x) throw new TypeError(msg);
  };
  var byTime = (a, b) => a.intervalMs[0] - b.intervalMs[0] || a.intervalMs[1] - b.intervalMs[1] || cmp(a.observationId, b.observationId);
  var overlaps2 = (a, b) => Math.max(a[0], b[0]) <= Math.min(a[1], b[1]);
  function navigation() {
    const env = loadPx18Environment(), graph = env.graph;
    check(env.coordinateFrame === FRAME && hash2(graph) === GRAPH_SHA, "Unqualified navigation graph");
    const open = graph.edges.filter((e) => e.traversable && !e.constraints?.length);
    const relaxed = graph.edges.filter((e) => e.traversable).map((e) => ({ ...e, constraints: [] }));
    const base = { nodes: graph.nodes.map((n) => ({ ...n, position: [0, 0, 0] })), edges: [] };
    const route = (edges, a, b) => findPath({ ...base, edges: edges.map((e) => ({ ...e, cost: e.distance })) }, a, b);
    const cache = /* @__PURE__ */ new Map();
    function variants(a, b) {
      const key = `${a}/${b}`;
      if (cache.has(key)) return cache.get(key);
      const direct = route(open, a, b);
      let result;
      if (!direct) result = [{ path: [], distance: null, state: route(relaxed, a, b) ? "ACCESS_UNQUALIFIED" : "NO_DIRECTED_WITNESS_IN_GRAPH" }];
      else {
        const choices = [direct];
        for (const v of [...base.nodes].sort((x, y) => cmp(x.nodeId, y.nodeId))) {
          if (direct.path.includes(v.nodeId)) continue;
          const first = route(open, a, v.nodeId), last = route(open, v.nodeId, b);
          if (first && last) choices.push({ path: [...first.path, ...last.path.slice(1)], distance: first.distance + last.distance });
        }
        result = [...new Map(choices.map((x) => [x.path.join("/"), { path: x.path, distance: x.distance, state: "GRAPH_WITNESS" }])).values()];
      }
      cache.set(key, result);
      return result;
    }
    return { ids: new Set(graph.nodes.map((n) => n.nodeId)), context: {
      graphSha256: GRAPH_SHA,
      frameId: FRAME,
      distanceUnit: "metres",
      scope: "PX18_SEMANTIC_FALLBACK_ONLY",
      indexedRoomMapping: "UNQUALIFIED",
      nodes: graph.nodes.length,
      directedEdges: graph.edges.length,
      unconstrainedDirectedEdges: open.length
    }, variants };
  }
  function request(q) {
    check(q?.schemaVersion === REQUEST && id2(q.subjectId) && id2(q.coverageRoomId) && time2(q.worldTimeMs) && time2(q.knowledgeTimeMs) && Array.isArray(q.anchorWindowsMs) && q.anchorWindowsMs.length >= 2 && q.anchorWindowsMs.length <= 4, "Invalid reconstruction request");
    const windows = q.anchorWindowsMs.map((w, i) => {
      check(interval(w) && w[1] <= q.worldTimeMs && (!i || q.anchorWindowsMs[i - 1][1] < w[0]), "Anchor windows must be ordered and disjoint");
      return [...w];
    });
    return { windows, spatial: {
      schemaVersion: "paeio.spatial-reasoning.request.v1",
      subjectId: q.subjectId,
      subjectKind: "SYNTHETIC_TEST_MARKER",
      roomId: q.coverageRoomId,
      intervalMs: [windows[0][0], windows.at(-1)[1]],
      worldTimeMs: q.worldTimeMs,
      knowledgeTimeMs: q.knowledgeTimeMs
    } };
  }
  function classify(anchors, legs) {
    let earliest = anchors[0].intervalMs[0];
    const segments = [];
    for (let i = 0; i < legs.length; i++) {
      const option = legs[i], next = anchors[i + 1], refs = [anchors[i].observationId, next.observationId];
      if (option.distance === null) {
        segments.push({ fromObservationId: refs[0], toObservationId: refs[1], reason: option.state, path: [], evidenceRefs: refs });
        return { status: "UNRESOLVED_GRAPH_SCOPE", segments };
      }
      const travelMs = Math.ceil(option.distance * 1e3 / MAX_SPEED_MPS), arrival = Math.max(next.intervalMs[0], earliest + travelMs);
      const fits = arrival <= next.intervalMs[1];
      segments.push({
        fromObservationId: refs[0],
        toObservationId: refs[1],
        reason: fits ? "WITHIN_MODEL_TIME_BOUND" : "MISSES_ADMITTED_TIME_WINDOW",
        path: [...option.path],
        distanceMetres: option.distance,
        minimumTravelMs: travelMs,
        departNotBeforeMs: earliest,
        earliestArrivalMs: arrival,
        requiredArrivalByMs: next.intervalMs[1],
        evidenceRefs: refs
      });
      if (!fits) return { status: "REJECTED_UNDER_ASSUMPTIONS", segments };
      earliest = arrival;
    }
    return { status: "CONDITIONALLY_FEASIBLE", segments };
  }
  function select(rows, windows, nav) {
    const choices = windows.map(() => []), unbound = [];
    for (const row of rows) {
      if (row.measurement.kind !== "navigation_node_report" || row.derivedFrom.length) continue;
      if (row.spatialFrame !== FRAME || !nav.ids.has(row.measurement.nodeId) || row.measurement.timeSemantics !== "VISIT_IN_INTERVAL") {
        unbound.push(row.observationId);
        continue;
      }
      const i = windows.findIndex((w) => w[0] <= row.observedInterval[0] && row.observedInterval[1] <= w[1]);
      if (i < 0) {
        unbound.push(row.observationId);
        continue;
      }
      choices[i].push({ observationId: row.observationId, nodeId: row.measurement.nodeId, intervalMs: [...row.observedInterval] });
    }
    return { choices: choices.map((x) => x.sort(byTime)), unbound: unbound.sort(cmp) };
  }
  function generate(choices, nav) {
    const candidates2 = [];
    let truncated = false;
    function visit(anchors, legs) {
      if (candidates2.length >= CAP) {
        truncated = true;
        return;
      }
      if (anchors.length === choices.length) {
        const { status: status2, segments } = classify(anchors, legs);
        const selectedAnchorIds = anchors.map((a) => a.observationId);
        candidates2.push({
          id: hash2({ anchors, legs }),
          kind: "SIMULATED_ALTERNATIVE",
          status: status2,
          selectedAnchorIds,
          events: anchors.map((a) => ({ kind: "PROPOSED_NODE_VISIT", nodeId: a.nodeId, withinMs: [...a.intervalMs], basisObservationId: a.observationId })),
          segments,
          established: false
        });
        return;
      }
      for (const next of choices[anchors.length]) {
        const last = anchors.at(-1);
        if (!last) visit([next], []);
        else for (const route of nav.variants(last.nodeId, next.nodeId)) {
          visit([...anchors, next], [...legs, route]);
          if (truncated) break;
        }
        if (truncated) break;
      }
    }
    if (choices.every((x) => x.length)) visit([], []);
    return { candidates: candidates2, truncated };
  }
  function lineage(rows) {
    const memo = /* @__PURE__ */ new Map();
    function ancestors(start) {
      if (memo.has(start.observationId)) return memo.get(start.observationId);
      const seen = /* @__PURE__ */ new Map(), stack = [start];
      while (stack.length) {
        const x = stack.pop();
        if (!seen.has(x.observationId)) {
          seen.set(x.observationId, x);
          for (const key of x.derivedFrom) stack.push(rows.get(key));
        }
      }
      const values = [...seen.values()];
      memo.set(start.observationId, values);
      return values;
    }
    return (a, b) => ancestors(a).some((x) => ancestors(b).some((y) => x.observationId === y.observationId || !areIndependent(x, y)));
  }
  function assess2(admitted, anchors, conflictIds, report, clocks, range) {
    const good = new Set(report.candidates.filter((x) => x.status === "CONDITIONALLY_FEASIBLE").flatMap((x) => x.selectedAnchorIds));
    const sources = /* @__PURE__ */ new Map(), observations = [];
    for (const a of anchors) {
      if (!good.has(a.observationId) && !conflictIds.has(a.observationId)) continue;
      const { raw, meta } = admitted.get(a.observationId), assertions = [];
      if (good.has(a.observationId)) assertions.push({ hypothesisId: "connected_sequence", relation: "support", basis: "Conditional graph witness selects this report" });
      if (conflictIds.has(a.observationId)) assertions.push({ hypothesisId: "incompatible_reports", relation: "support", basis: "Different comparable node reported at the same instant" });
      const mapped = adaptWorldCoreObservation(raw, { originId: meta.originId, availableAt: meta.receiptTimeMs, assertions, uncertainty: "REPORTED_ANCHOR_ONLY" });
      check(!sources.has(mapped.source.id) || sources.get(mapped.source.id).originId === mapped.source.originId, "Conflicting source scope");
      sources.set(mapped.source.id, mapped.source);
      observations.push(mapped.observation);
    }
    const result = reason({
      question: {
        id: "ref001-sequence",
        kind: "synthetic_sequence_compatibility",
        text: "Which conditional explanations remain compatible?",
        interval: range,
        context: [],
        assumptions: ["Pinned directed fallback graph, synthetic marker and speed bound."],
        missingInformation: ["No continuous track or automatic absence conclusion."]
      },
      sources: [...sources.values()],
      observations,
      constraints: []
    }, { worldTime: clocks.worldTimeMs, knowledgeTime: clocks.knowledgeTimeMs });
    return result.hypotheses.map((h) => ({
      id: h.id,
      classification: h.classification,
      supportObservationIds: h.supports.map((x) => x.observationId).sort(cmp),
      independentSupportOrigins: h.independentSupportOrigins
    }));
  }
  function createReconstructionReview(scene2, records2) {
    let spatial = createSpatialReview(scene2, records2);
    const ledger = JSON.parse(JSON.stringify(records2)), nav = navigation(), history = [];
    const byDigest = new Map(ledger.map((x) => [hash2(x), x]));
    function project({ windows, spatial: q }, s) {
      const admitted = new Map(s.evidence.observations.map((meta) => [meta.observationId, { meta, raw: byDigest.get(meta.recordSha256) }]));
      const raws = new Map([...admitted].map(([key, o]) => [key, o.raw]));
      const selected = select([...raws.values()], windows, nav), anchors = selected.choices.flat(), report = generate(selected.choices, nav);
      const conflicts = [], uncertainties = [], sourceRelations = [], conflictIds = /* @__PURE__ */ new Set(), depend = lineage(raws);
      const navRecords = [...raws.values()].filter((x) => x.measurement.kind === "navigation_node_report").sort((x, y) => cmp(x.observationId, y.observationId));
      for (let i = 0; i < navRecords.length; i++) for (let j = 0; j < i; j++) {
        const a = navRecords[j], b = navRecords[i];
        if (depend(a, b)) sourceRelations.push({ from: a.observationId, to: b.observationId, type: "DECLARED_DEPENDENCE" });
      }
      for (let i = 0; i < anchors.length; i++) for (let j = 0; j < i; j++) {
        const a = anchors[j], b = anchors[i];
        if (a.nodeId === b.nodeId || !overlaps2(a.intervalMs, b.intervalMs)) continue;
        const entry = { observationIds: [a.observationId, b.observationId], dependence: depend(raws.get(a.observationId), raws.get(b.observationId)) ? "DECLARED_DEPENDENCE" : "NO_DECLARED_PATH_NOT_PROOF_OF_INDEPENDENCE" };
        if (a.intervalMs[0] === a.intervalMs[1] && b.intervalMs[0] === b.intervalMs[1]) {
          conflicts.push({ ...entry, reason: "DIFFERENT_NODES_AT_SAME_REPORTED_INSTANT" });
          conflictIds.add(a.observationId);
          conflictIds.add(b.observationId);
        } else uncertainties.push({ ...entry, reason: "OVERLAPPING_VISIT_WINDOWS_DO_NOT_ESTABLISH_SIMULTANEITY" });
      }
      const unresolved = selected.choices.flatMap((x, i) => x.length ? [] : [i]);
      const spans = [];
      for (let i = 1; i < windows.length; i++) spans.push({ afterMs: windows[i - 1][1], beforeMs: windows[i][0], kind: "NO_QUALIFIED_CONTINUOUS_OBSERVATION" });
      const alternatives = assess2(admitted, anchors, conflictIds, report, s.clocks, q.intervalMs);
      const result = {
        schemaVersion: "paeio.reconstruction.result.v1",
        mode: "SYNTHETIC_NONPERSON_RECONSTRUCTION",
        subjectId: q.subjectId,
        anchorWindowsMs: windows,
        clocks: s.clocks,
        geometry: s.geometry,
        navigation: { ...nav.context },
        assumptions: {
          maxSyntheticSpeedMps: MAX_SPEED_MPS,
          edgeState: "UNCONSTRAINED_ONLY",
          timeFormat: "PX18_SIMULATION_ELAPSED_MS",
          candidateLimit: CAP,
          scope: "SHORTEST_PLUS_ONE_OPTIONAL_WAYPOINT_PER_TRANSITION"
        },
        effectiveSpatialSha256: s.snapshotSha256,
        evidence: {
          recordRefs: s.evidence.observations,
          reportedAnchors: anchors.map((a) => ({ ...a, kind: "ADMITTED_REPORT_NOT_VERIFIED_POSITION" })),
          sourceRelations,
          conflicts,
          uncertainties,
          unmappedAdmittedReportIds: selected.unbound
        },
        observationGaps: {
          anchorSlotsWithoutQualifiedReports: unresolved,
          betweenAnchorWindows: spans,
          coverageRoomId: q.roomId,
          declaredRoomCoverage: s.findings.coverage,
          routeCoverage: "UNKNOWN_NO_QUALIFIED_GRAPH_TO_ROOM_OR_G5_BINDING"
        },
        candidates: report.candidates,
        truncated: report.truncated,
        alternatives,
        inferredEvents: [],
        establishedTrajectory: null,
        absence: "NOT_ESTABLISHED",
        forecast: s.forecast,
        governance: { executionAuthorized: false, personLevelScoring: false }
      };
      return { ...result, snapshotSha256: hash2(result) };
    }
    return Object.freeze({
      snapshot(q) {
        const r = request(q);
        return project(r, spatial.snapshot(r.spatial));
      },
      transition(action, sourceId, q) {
        check(history.length < MAX_TRANSITIONS, "Reconstruction review transition bound reached");
        const r = request(q), trial = createSpatialReview(scene2, ledger);
        for (const h of history) trial.transition(h.action, h.sourceId, h.query);
        const result = project(r, trial.transition(action, sourceId, r.spatial));
        history.push({ action, sourceId, query: r.spatial });
        spatial = trial;
        return result;
      }
    });
  }

  // workstreams/population-runtime/src/workstation-marker-review.mjs
  var profilePath = new URL("../../../programme-a/integration-interface/refenv-001/profile.json", "https://hosted.invalid/workstreams/population-runtime/src/x.mjs");
  var roomPath = new URL("../../../apps/paeio/assets/models/px18-room-index-v1.json", "https://hosted.invalid/workstreams/population-runtime/src/x.mjs");
  var { records, query: query2 } = scenarios().ambiguous;
  var endSource = `${SRC}end`;
  var lastWindowEnd = query2.anchorWindowsMs.at(-1)[1];
  var endReceiptTime = records.find((row) => row.sourceId === endSource).receivedTime;
  var scene;
  async function openMarkerReview() {
    scene ??= Promise.all([readFile(roomPath), readFile(profilePath)]).then(([rooms, profile]) => loadSpatialReference(rooms, profile)).catch((error) => {
      scene = void 0;
      throw error;
    });
    const review = createReconstructionReview(await scene, records);
    let omitted = false;
    let cached;
    function request2(snapshot) {
      return { ...query2, worldTimeMs: snapshot.worldTimeMs, knowledgeTimeMs: snapshot.livingWing.knowledgeTimeMs };
    }
    function read(snapshot) {
      if (!snapshot.paused) return { status: "PAUSE_TO_INSPECT" };
      const q = request2(snapshot);
      if (q.worldTimeMs < lastWindowEnd) return { status: "WORLD_BEFORE_WINDOW" };
      if (cached?.clocks.worldTimeMs !== q.worldTimeMs || cached?.clocks.knowledgeTimeMs !== q.knowledgeTimeMs) {
        cached = review.snapshot(q);
      }
      const receiptAvailable = q.knowledgeTimeMs >= endReceiptTime;
      return {
        status: "READY",
        endReportOmitted: omitted,
        canChangeEndReport: receiptAvailable,
        result: cached
      };
    }
    function setEndOmitted(next, snapshot) {
      if (omitted === next) return;
      if (!read(snapshot).canChangeEndReport) throw new Error("The marker end report is unavailable at these clocks");
      const updated = review.transition(next ? "withdraw" : "restore", endSource, request2(snapshot));
      omitted = next;
      cached = updated;
    }
    return { read, setEndOmitted };
  }

  // workstreams/population-runtime/src/equipment-projection.mjs
  var adapterVersion = "paeio.world-core.predictive-adapter.v1";
  var time3 = Number.isSafeInteger;
  var deny = (reason2) => Object.freeze({ adapterVersion, status: "ABSTAIN", reason: reason2, executionAuthorized: false });
  function projectEquipment(packet, binding, clocks, effective, nowMs, verifiedDigest) {
    if (!packet) return deny("NO_AUTHORIZED_FORECAST");
    if (packet.schemaVersion !== "paeio.predictive-twin.v1" || packet.governance?.executionAuthorized !== false || packet.governance?.personLevelScoring !== false || packet.governance?.humanAuthorityRequired !== true) return deny("UNSUPPORTED_PACKET");
    if (!binding || !binding.spatialEntityId || !binding.clockAndZoneRegistration) return deny("NO_VERIFIED_REGISTRATION");
    const p = packet.batchProvenance, t = packet.temporalContract;
    if (!p || p.mode !== "RETROSPECTIVE_BATCH_REPLAY" || p.historicallyIssued !== false || binding.scenarioId !== p.scenarioId || binding.clockDomain !== p.clockDomain || !t || !Array.isArray(packet.entities)) return deny("UNQUALIFIED_SOURCE");
    if (!/^[a-f0-9]{64}$/.test(binding.stateDigest) || verifiedDigest !== binding.stateDigest || !/^[a-f0-9]{64}$/.test(t.checkpointSha256) || t.checkpointSha256 !== binding.checkpointSha256 || t.modelVersion !== binding.modelVersion) return deny("UNVERIFIED_ARTIFACT");
    if (!Number.isFinite(nowMs) || !Number.isFinite(Date.parse(binding.validUntilUtc)) || !Number.isFinite(Date.parse(p.generatedAtUtc)) || p.generatedAtUtc !== binding.generationTimeUtc || Date.parse(p.generatedAtUtc) > nowMs || nowMs > Date.parse(binding.validUntilUtc)) return deny("STALE_OR_UNAVAILABLE");
    const dt = binding.originClockOffsetMs;
    if (![dt, p.basisCutoffMs, t.worldTimeMs, t.knowledgeTimeMs, t.forecastOriginMs, t.forecastTargetMs, t.trainingDataCutoffMs, t.predictionHorizonMs, clocks.worldTimeMs, clocks.knowledgeTimeMs, binding.maxKnowledgeReceiptMs, binding.artifactAvailableMs].every(time3)) return deny("INVALID_CLOCK");
    if (t.trainingDataCutoffMs > p.basisCutoffMs || p.basisCutoffMs > t.forecastOriginMs || t.knowledgeTimeMs !== t.forecastOriginMs || t.worldTimeMs > t.forecastOriginMs || t.forecastTargetMs <= t.forecastOriginMs || t.forecastTargetMs - t.forecastOriginMs !== t.predictionHorizonMs || ![1, 3, 6].includes(p.leadSteps) || p.leadSteps !== binding.leadSteps || !time3(p.stepMs) || p.stepMs <= 0 || binding.stepMs !== p.stepMs || t.forecastTargetMs - t.worldTimeMs !== p.leadSteps * p.stepMs) return deny("FUTURE_OR_INVALID_VINTAGE");
    if (t.worldTimeMs + dt !== clocks.worldTimeMs || t.forecastOriginMs + dt > clocks.knowledgeTimeMs || binding.maxKnowledgeReceiptMs > t.forecastOriginMs + dt || binding.artifactAvailableMs > clocks.knowledgeTimeMs) return deny("OUTSIDE_REVIEW_CUTOFF");
    const matches = packet.entities.filter((e2) => e2.entityId === binding.entityId), e = matches[0];
    if (matches.length !== 1 || !e || e.presentationMode !== "PREDICTIVE" || e.directlyObserved !== false || e.epistemicStatus !== "MODEL_ESTIMATE" || !binding.unit || e.measurementUnit !== binding.unit) return deny("INCOMPATIBLE_EQUIPMENT");
    if (e.abstention?.abstained !== false || e.abstention?.decision !== "PREDICT") return deny("MODEL_ABSTAINED");
    if (!(binding.requiredEvidence instanceof Map) || !binding.requiredEvidence.size || !(effective instanceof Map) || !Array.isArray(e.evidenceReferences) || !e.evidenceReferences.length || !e.evidenceReferences.every((id3) => binding.requiredEvidence.has(id3))) return deny("MISSING_BASIS");
    for (const [id3, digest2] of binding.requiredEvidence) {
      if (!id3 || !/^[a-f0-9]{64}$/.test(digest2) || effective.get(id3) !== digest2) return deny("BASIS_WITHDRAWN_OR_CHANGED");
    }
    const iv = e.predictionInterval90;
    if (!Array.isArray(iv) || iv.length !== 2 || ![e.observedValue, e.forecastMean, e.aleatoricStd, e.epistemicStd, ...iv].every(Number.isFinite) || Math.min(e.aleatoricStd, e.epistemicStd) < 0 || iv[0] > e.forecastMean || e.forecastMean > iv[1]) return deny("INVALID_UNCERTAINTY");
    return { adapterVersion, status: "MODEL_ESTIMATE", mode: "PREDICTIVE", generationMode: p.mode, entityId: binding.entityId, spatialEntityId: binding.spatialEntityId, measurementUnit: binding.unit, observedValue: e.observedValue, forecastMean: e.forecastMean, predictionInterval90: [...iv], aleatoricStd: e.aleatoricStd, epistemicStd: e.epistemicStd, worldTimeMs: clocks.worldTimeMs, knowledgeTimeMs: clocks.knowledgeTimeMs, forecastOriginMs: t.forecastOriginMs + dt, forecastTargetMs: t.forecastTargetMs + dt, trainingDataCutoffMs: t.trainingDataCutoffMs + dt, scenarioId: p.scenarioId, checkpointSha256: t.checkpointSha256, modelVersion: t.modelVersion, generatedAtUtc: p.generatedAtUtc, evidenceReferences: [...e.evidenceReferences], executionAuthorized: false };
  }

  // ../shim/identity.json
  var identity_default = { toolchain: { typescript: "5.9.3", esbuild: "0.28.2", three: "0.180.0" }, head: "b3409833676d15e076aafdc04174f65187ce3136", branch: "", node: "v22.23.5", sourceDigest: "8156c1047bf1362e6698521ff2187f31356fa581ae9afa06093347e3b089b857", outputDigest: "57358a2bc92d7bbdeb4c9442ba5edb6f994bd97d54e2952916f143c6ed137b6a", sources: { "apps/paneye/are/canonical.ts": "a78c988a6ac43429212ff10c7fdf815f5c12b367fd9314ab28eeb644f9f5a7b8", "apps/paneye/review-state.js": "be44709d92c54466d5709b7da94fd21e3f3119f899b99141771234b2bc22f435", "apps/paneye/review-transition.mjs": "10ee1e228b3ca24e0f0c716f8657c6d4a3eb32796ba21b46f532c38619b294cd", "packages/paeio-core/package.json": "a91ab8d7b74e9e1a0f9d15ab5937f917caeed39e8aa2e4cc36f27990e8f95583", "packages/paeio-core/src/events/event-bus.ts": "a71774e3b9a236a6fab4d4c06c8b4c240fa9ffaae10618e3cd04e61138047957", "packages/paeio-core/src/index.ts": "7842f3e8f4d33ca356faedf2c9c7df9d4fda923e9349e4f7641da352a6b65044", "packages/paeio-core/src/interface/protocol.ts": "8ceb679fb9bb4a2ccd0cdfda04cbe461165aebb05fe2664cb1eaaba4f9a4a396", "packages/paeio-core/src/interface/world-state.d.ts": "9feebd440b45416e8414968483cae36c95a2a0d05617b8d0170f873b4ecf3a5d", "packages/paeio-core/src/interface/world-state.js": "071ad03fa7eb02d5f4339c75d2369b54ead814709410eedb3019388bbec6ef93", "packages/paeio-core/src/interface/world-state.ts": "bcf3ddb1404f7e9b095434da309132fb2114ea0f621e8ae4932ca1b8e90c3deb", "packages/paeio-core/src/state/entity-store.ts": "73895d04d0108b91304db7a40bc9be357be2e023f0866902d7a299d67bfafa75", "packages/paeio-core/src/time/clock.ts": "8fd70b7f25cb08ca080b51e96547500b3c296ef4300e53d47d336b296fee5840", "packages/world-core/src/evidence.ts": "08e1421d45f4827f9802adc433f9bc8a89ac2b56912df30b489b20e380d60cfc", "packages/world-core/src/temporal.ts": "51f778ed2b7766e67d42e8dc021f640843da1bd5c174c16e43d6bdf8d5a12319", "workstreams/institutional-sim/package.json": "cb017768d6ce10e4506b59d44dddf8d3d4fad6451c2098fbe46df09aec07c7e1", "workstreams/institutional-sim/src/branching.ts": "00e7c546d2c984271daade099f1c253b5cb9e6b90ae8a3b65c98af37b861a4ed", "workstreams/institutional-sim/src/institutional-sim.ts": "4184609f5c7eef3f3690dc39316ba9c7dff033b612b22a9366709e5980dca34d", "workstreams/institutional-sim/src/navigation.ts": "fbdaf9d2f061271269c48797e1c889e686ba2511d294fe45c3965b3326d6aa5f", "workstreams/institutional-sim/src/resources.ts": "3a87c65936fa95f5fbde11933c0effd9258f5c7ae1de48d588b9079caa0451ba", "workstreams/institutional-sim/src/scheduler.ts": "677068adc5bec8e8ae12bccb0e1fe3939229c1228d3562bc2c3f431cf5bee9d9", "workstreams/npc-engine/package.json": "9bf69fe07b3f0da350d97dbfdaccc0d239377b0873f850c284c777efbc67aa8a", "workstreams/npc-engine/src/components.ts": "4b7948f287714291c18e791f1170f34ecbe14adf04bd38f338d32ad8e52fa84d", "workstreams/npc-engine/src/npc-engine.ts": "af87fda15f7b0cec3a6b2f5931b84e63b97441e6bc60cfac9b69705555b6e145", "workstreams/population-runtime/build.mjs": "905ae3182a75f75b35fcca4699b6a9ac13e423459e25484d451f8f6b16e8a4ce", "workstreams/population-runtime/demo/abduction-scenarios.js": "82af2981bbc81f168ba96e6e44a819b68bc5294d28512048d468bc8b34c021f3", "workstreams/population-runtime/demo/arch02-presentation.entry.ts": "e68434a52229cf28e91cb3d5623f65bef7aacf46a7e42b9500fd72074a6777bd", "workstreams/population-runtime/demo/atlas-stage.mjs": "2e56d34364821cde2c0ef770739612161e33f4e6322db1481bb5e23be09a9a84", "workstreams/population-runtime/demo/atlas-v7/components/atlas-tokens/notation.mjs": "22b0d489af5f9f328acc7caf25806b8813c96031984c6b1dbf8a8b857473b7f5", "workstreams/population-runtime/demo/atlas-v7/components/wing-alerts/wing-alerts-element.mjs": "16014c1c36a83101a6c691dbdcf8dfa86766a35ff2b6bfd9bca747e29ac4db10", "workstreams/population-runtime/demo/atlas-v7/components/wing-alerts/wing-alerts.mjs": "169634bf6ae4eb8127db615348aabd66f531c664c24be3a34f8537764a714313", "workstreams/population-runtime/demo/atlas-v7/engine-items.mjs": "d73de7d8c85ca45d41fa36e6bfeefa4f2617d1bb4f355648dd5073f10031590f", "workstreams/population-runtime/demo/atlas-v7/mount.mjs": "1e06456f0a98e687c3d3df5204774f397b8710d0c93b90657a15d63c2c4b10d8", "workstreams/population-runtime/demo/convergence-panel.mjs": "88dea155c566282ce92db2fcaf91861dcd11587e3a9b4c0c3f381c7e658d7da9", "workstreams/population-runtime/demo/equipment-instrument.mjs": "d770c5e78d00df4c172811f9ce5618b3f1b2ea1c5b787f69ff2dc1bf11de8a26", "workstreams/population-runtime/demo/fractal-nav.mjs": "71c2f7573b42e6c31e55f93f7e955685e9ce4ed287c2be484badbaf3b59b9bf1", "workstreams/population-runtime/demo/guided-epistemic.mjs": "19611c06c32b800482d424a1b242730a63b5cbc73e0b05764df068ea068f67e5", "workstreams/population-runtime/demo/index.html": "42581c7b4a65a772f005ae4288ca4f21ad6ef7e2664c85aaf1a8f734fdbc9dfe", "workstreams/population-runtime/demo/living-wing-arch-template.mjs": "bed635547b98beb6be32f1ca85f759545f8bcdb528315ae23f96f5d512bc61a6", "workstreams/population-runtime/demo/living-wing-arch02.mjs": "6e409c02fb20d4c0239849517c32381a11ba5d72feac11aa2a0cef40c5b2cc5e", "workstreams/population-runtime/demo/living-wing-characters.mjs": "a6d187273942dcd8fafe78a0a23849672c59bb131d16fa918346c6423fe70d3d", "workstreams/population-runtime/demo/living-wing-environment.mjs": "cdae6809a540a7d879ccf27749f60cc87f4a8c6e223410ad35c3879115fc5cb9", "workstreams/population-runtime/demo/living-wing-inspector.mjs": "72d6dbe4e37493e0b928f7178d6adf1f53a02d34974fd773e1f5e8e3aa920f14", "workstreams/population-runtime/demo/living-wing-intel.mjs": "5d6876ff2917162b29006f0539444e7ce168d6d7cd2a6d2fa2b9f91fd95489ce", "workstreams/population-runtime/demo/living-wing.html": "fae468b2353fd7f866d110b72419daa2084ae8e33bdaf8424caee6f551b17d41", "workstreams/population-runtime/demo/material-garments.mjs": "f58caef6712541ff3800b4bbc3a5ab97206f9896089aba6e28f0f057211e301a", "workstreams/population-runtime/demo/material-kit-v0.1.0/examples/integrate.mjs": "9bc94fa65eb40fe23b923ad30f66b67732aa66d9be63a5dd66aa7ef290998232", "workstreams/population-runtime/demo/material-kit-v0.1.0/materials.json": "fbb53f058a837c963f01b971925eff07ecb9519479fbe7c06323dd7f9db2bf66", "workstreams/population-runtime/demo/material-kit-v0.1.0/src/material-library.mjs": "a658d7247fcad82a49b97f1a5a0fcceaa5f1b356ebe54665171523d8d7828e90", "workstreams/population-runtime/demo/material-kit-v0.1.0/src/metrics.mjs": "9f6b97d1b2204daf5e0f8cfb254b3616b669b923ce8f64bdc163ba6d54f609bd", "workstreams/population-runtime/demo/material-kit-v0.1.0/tests/material-library.test.mjs": "f985920a261a485ca3aadbee7bf09d9ef3bed38e85afa2e823b4449f24eb7164", "workstreams/population-runtime/demo/material-lab.mjs": "6767c36e75346451ae262b0d448d7dc71b5466eb4806ffa6fc32fd002dc58356", "workstreams/population-runtime/demo/observation-review.mjs": "12dc62500be3c234821605a69f4f27c2aadb18df0c7aba3aaa53a37dadaad726", "workstreams/population-runtime/demo/qualified/ContactDetector.js": "7a14b3f12f2ffd1d9b46e0a3388927d7ec64ad278fb19249e7f00631209649e9", "workstreams/population-runtime/demo/qualified/IKSolver.js": "fafcdfb193ad0646850fc186e68976e536a148a0ff69e68a845939c776ae8adf", "workstreams/population-runtime/demo/qualified/PROVENANCE.json": "b97f220e7174b736ffc3cbf640c75d0075cf5809f061b9d112b6e7d9a6b5cfdd", "workstreams/population-runtime/demo/qualified/qualification.test.mjs": "949add48001e7894804bcdca4248a95ed4cfd6c4ff8dc68e1f6cdaa2a99a1a27", "workstreams/population-runtime/demo/replay-audio.mjs": "cd8777ed33017b9d7a818f1396dd2caf18235072fa4038d63465d2d10bb80140", "workstreams/population-runtime/demo/review-client.mjs": "cc1f0c837e799052661422324418440b1a2531763f584be01db36f2a5abf417e", "workstreams/population-runtime/demo/room-index.mjs": "df909b6dd6a1ffdd06a40745a1b7d3360287196286fd3f60a1361f5f5700ad6b", "workstreams/population-runtime/demo/server.mjs": "e09554521415487074daf309703f82413ad1ea80c7602cbe410c1fe2633e6c14", "workstreams/population-runtime/demo/spatial-reference.mjs": "59fe1df1e280f63a9ad892df8978abbbc94c8e04bcd4e9372c0a836c2d48df2e", "workstreams/population-runtime/demo/unified-shell.mjs": "a9613b302b6b543a44602b4e53b565718e7eff9b5907ab9b15e092f641466783", "workstreams/population-runtime/demo/visual-aaa.mjs": "165be97f879ec4f677d04015db0589421677c38b525c63c41062388b65e9032b", "workstreams/population-runtime/demo/visual-detail.mjs": "3d062bfdc8403b237354f00a3f8b16d35a0a9961f063d2ce228d7c8c03cf1d7b", "workstreams/population-runtime/demo/visual-materials.mjs": "bd53d31158f64073fe97d7ff0e22374470913eb295f0bbbcceb9a499f0fee93e", "workstreams/population-runtime/identity.mjs": "37ce64da4fd6d693e63120dbb8caac2a36e2f5676acd2ea78dc26ebe826bb27d", "workstreams/population-runtime/package.json": "3f856dd82606ce12a2e32ae250820c12a87d571c427e4a6fdb0e02cbe3a5d734", "workstreams/population-runtime/src/b3-integration.mjs": "5bffce5380327c94ff2789db8be117013cec6611bcef6cda10e4a58416e47bf7", "workstreams/population-runtime/src/character-assets.mjs": "d97986bf0ff6973e8ba7e97969d84dfb9e77a7cb22714219314984513ffc63f9", "workstreams/population-runtime/src/environment-adapter.mjs": "cf14e5b55fc8cb2d6fa089ce295b059307355ba3ec5f70e1b8d1bc01de18d9a5", "workstreams/population-runtime/src/equipment-projection.mjs": "05d69aed529feb93f89149b07fd0b7f14d9980eb8433f97a5801d9e7a62dab1d", "workstreams/population-runtime/src/index.mjs": "afa1017397c525a0d23bcb38bdd58833c236777bd5059efe2cb20a9815ae273c", "workstreams/population-runtime/src/living-wing.mjs": "8faeaa610cb6733b2d6b3263c78bc3fa498e79f67518011d38ea887a2793acb4", "workstreams/population-runtime/src/paperwork.mjs": "f8b3b35e4552ea6a041bed615bf8a841248516b6967ffd106a53895f843542be", "workstreams/population-runtime/src/people02.d.ts": "46085419f5700b46e32618e7781f7448bd6a437f6bd449f2352b8a5654d411f5", "workstreams/population-runtime/src/people02.mjs": "7c25affbe44f925633de8ef251204a64e792a6ddce316925985e0dccf7633d5a", "workstreams/population-runtime/src/population.mjs": "30bc56d497803c7f9ef9fa258ab9c7d63d0e713e0a8aa58944d88b9b16a22d0d", "workstreams/population-runtime/src/reference-cognition.mjs": "1e54878862328cf19c9a0c9617e77b1d920c35246eeab03d1909cf3a6b7c4bc2", "workstreams/population-runtime/src/reference-reconstruction.mjs": "dd30f2688467283215a89e838b0b35559b02e635f6bdb9b4d56b65ff7c2f0aba", "workstreams/population-runtime/src/reference-rules.mjs": "358274330035483270542d80297160ef772ea109914d8e6078c7d45028f76ef1", "workstreams/population-runtime/src/reference-spatial.mjs": "e6a71182cae173bf6c85b2d9fa697b16cbb1db14ca3e0d24da968cc00c8998cb", "workstreams/population-runtime/src/render-adapter.mjs": "5343bbfcaad80d78d63521f4ee8950ca1eaa2eb5347999854645fe9673de9133", "workstreams/population-runtime/src/review-core.entry.ts": "0d98c8f2795da8af7aec5c68331c545fd11f38b3674aca62c5c009db6e98e913", "workstreams/population-runtime/src/review-projection.mjs": "013904f7fecb9ee7a0614383c2db4853eeca8df94fdcadac38e58c969f632ff9", "workstreams/population-runtime/src/spatial-policy.mjs": "85b209df96a3d4497d58c89cd8852e7c2e42201dcfffc16806c55bb2b0609e70", "workstreams/population-runtime/src/synthetic-fixture.mjs": "32d7b2012f9f6309e7441be4c36cd2f6fb60320873c8f4711d0065acd0b17e32", "workstreams/population-runtime/src/unified-runtime.mjs": "7dea451feed619c9e2a0a7266739be1727de633c3f297b80c1fed873e1e06dda", "workstreams/population-runtime/src/workstation-marker-review.mjs": "7432969f36072493f27d60385c92c768d65c2f26e86fccc1cf5c25d243d4b443", "workstreams/population-runtime/src/workstation-rule-plan.mjs": "edcb6999518a4c4f5d30a878c7fc07f47617d32eabdfa1aacac2831027af0191" }, outputs: { "packages/paeio-core/dist/events/event-bus.d.ts": "adf5d27e14ca8af04241059c8b60b69fdc944279d976fa91b261fffbca0ab866", "packages/paeio-core/dist/events/event-bus.js": "1d4386f186396c9aa4af8eeb82b66692caba652083dd3dfb4af444b4e2d2df01", "packages/paeio-core/dist/index.d.ts": "39cd88cde82ad51196d96a70201185edd54fb1a3d770da7918110b7dcd7304f9", "packages/paeio-core/dist/index.js": "10351e60c5f15ff326417ac406c6264e40ef9543246719ea4ecb27bbd9eb55f4", "packages/paeio-core/dist/interface/protocol.d.ts": "5eb32e9fdb3ca22568dbab876aba75b8d39e14158844b033d7049323a99e97de", "packages/paeio-core/dist/interface/protocol.js": "90806cb50ddccfa9d870e72354a610977280cccb4f9d37eff42ad7bff81a6b6a", "packages/paeio-core/dist/interface/world-state.d.ts": "3543be0e466d826343d474bf07cbdec460cdbc98de635fef2bdb0ccf5226ba83", "packages/paeio-core/dist/interface/world-state.js": "c2df134d51b071a58f7a710b451e1a3fe71f45970bd48bcea4af3bb447affb2f", "packages/paeio-core/dist/state/entity-store.d.ts": "343ba1fb05a8458ea9bec41f60c4b1b80753dac07cbec33c557c290c653b3646", "packages/paeio-core/dist/state/entity-store.js": "e09b213d4411d3c378094620241fbe964998a710625ac9c450985539c3902dde", "packages/paeio-core/dist/time/clock.d.ts": "3195bdde2f421a1cd0bd75ff40b8453f69c4fcf9ea31a9b05e0a233c3ac39a47", "packages/paeio-core/dist/time/clock.js": "05171ef8ce1cf1ebfaf962d3bc48e4005fd118bfdb3a09ab6413f5230c16f43a", "workstreams/institutional-sim/dist/branching.d.ts": "a2cfae003143b038005f15b23d994971ae1468316fc5be7c926bfe2016fe0da2", "workstreams/institutional-sim/dist/branching.js": "5a27b7be6c2eaad2cc80c4a00e8e8383996a7b65d372c0a96a0c472c7549dc2e", "workstreams/institutional-sim/dist/institutional-sim.d.ts": "b47ceae16b0be1569a30fe4a393043396d10f6718cd0187abc4b1181bc8e67c5", "workstreams/institutional-sim/dist/institutional-sim.js": "52587f7e896d3f8bb9f671524327c73309ed4237f7d4c1af332be998f651d02d", "workstreams/institutional-sim/dist/navigation.d.ts": "89a3e775c15061dc12e62d0a17ec03424f5acfeb9bd5ffc57339c537aec83b47", "workstreams/institutional-sim/dist/navigation.js": "0c10ebcabd061162543dca6d49b90c7fc890e11b2e264f0c94955545153b0fa6", "workstreams/institutional-sim/dist/resources.d.ts": "4441c626767626db4aabc3c48379214600056149d28c7edc08c3103af45a025c", "workstreams/institutional-sim/dist/resources.js": "aa6e739d908887cf648d84651d7be8c966e2f0154175a19a6b61fc00bf3818fa", "workstreams/institutional-sim/dist/scheduler.d.ts": "24cdc3d7b4f219d80cf37f04593deffd165603313b0f3436f973e14e88d421f9", "workstreams/institutional-sim/dist/scheduler.js": "3fc54ef16460eb101dd8d11f77ffd12fe6eb0810e95428fe19df3b7d4bce7364", "workstreams/npc-engine/dist/components.d.ts": "07126e305224a3dcf4f6b0469cde4c54c31b263442203eb3ddd516bd21c8678e", "workstreams/npc-engine/dist/components.js": "d22fce5eb0362b272d804a7c7e5ba9edb89fad5a5bd458eaba90a3c9d1aa9281", "workstreams/npc-engine/dist/npc-engine.d.ts": "ba2cd21539c9ea66c13a995f9aa219aafe1fa07365f4fd3ae234afca6c0e4cd7", "workstreams/npc-engine/dist/npc-engine.js": "2a140bf55646001df7f9a9ea22a49ef92114f8b890b5663de395a14214c1501f", "workstreams/population-runtime/dist/arch02-contracts.mjs": "e6fa2e28849cabc0d90f98ab526e3bad31d385b8786e1d22c1cc6bd3f06eaa43", "workstreams/population-runtime/dist/arch02-presentation.mjs": "8b079a23f0a8106c26d3e1f99b8be7d0cc20f31f47ea14c3e079e90bc6233a97", "workstreams/population-runtime/dist/gis-routes.mjs": "7597c63577bd334bac95417c503de8227f738b4ac58d03b2ccc43e2b9bdbc216", "workstreams/population-runtime/dist/px18-data.mjs": "9f839393c087bd507c49e283187639019863cb6c99a2460933355460508e92e8", "workstreams/population-runtime/dist/review-core.mjs": "c3c47b46d7e0cd838391911bf58f7526004835970d1777505074a75419ce5565" } };

  // ../shim/gis/institutions
  var institutions_default = [{ institutionId: "inst-high-down", shortName: "HMP High Down", name: "HMP High Down", wgs84Anchor: { latitude: 51.3379, longitude: -0.1907, altitude: 35, headingDegrees: 0 } }, { institutionId: "inst-wandsworth", shortName: "HMP Wandsworth", name: "HMP Wandsworth \u2014 Wing A Operational Model", wgs84Anchor: { latitude: 51.4487, longitude: -0.1815, altitude: 18, headingDegrees: 0 } }, { institutionId: "inst-st-thomas", shortName: "St Thomas' Annex", name: "St Thomas' Hospital \u2014 Urgent Care Annex", wgs84Anchor: { latitude: 51.498, longitude: -0.118, altitude: 8, headingDegrees: 15 } }];

  // ../shim/gis/highdown-site.txt
  var highdown_site_default = '{\n  "type": "FeatureCollection",\n  "metadata": {\n    "site": "HMP/YOI High Down",\n    "osmBoundaryId": "way/22575721",\n    "excludedAdjacentSite": "way/22575706 (HMP Downview)",\n    "siteCentroidWgs84": [\n      -0.1897588396951653,\n      51.33546883615247\n    ],\n    "siteAnchorWgs84": [\n      -0.1907,\n      51.3379\n    ],\n    "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)",\n    "source": "OpenStreetMap API v0.6 (https://api.openstreetmap.org/api/0.6/map.json)",\n    "retrievedAt": "2026-12-06",\n    "selection": "Building ways and relations wholly covered by the High Down boundary; Downview excluded.",\n    "massingNote": "ILLUSTRATIVE: 9 m grey massing, pitched roofs on approximately rectangular footprints and flat caps elsewhere."\n  },\n  "features": [\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-boundary",\n        "osmId": "way/22575721",\n        "name": "HMP/YOI High Down",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1872184,\n              51.3367838\n            ],\n            [\n              -0.1870991,\n              51.3366867\n            ],\n            [\n              -0.1872599,\n              51.3344596\n            ],\n            [\n              -0.1877355,\n              51.3341764\n            ],\n            [\n              -0.1915686,\n              51.3338694\n            ],\n            [\n              -0.1923174,\n              51.3343136\n            ],\n            [\n              -0.1922891,\n              51.3346012\n            ],\n            [\n              -0.1921217,\n              51.3363035\n            ],\n            [\n              -0.1920629,\n              51.3369018\n            ],\n            [\n              -0.1918847,\n              51.3369702\n            ],\n            [\n              -0.1905363,\n              51.3369203\n            ],\n            [\n              -0.1889049,\n              51.3368599\n            ],\n            [\n              -0.1889049,\n              51.3369236\n            ],\n            [\n              -0.1882451,\n              51.3369035\n            ],\n            [\n              -0.1882397,\n              51.3368331\n            ],\n            [\n              -0.1872184,\n              51.3367838\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "relation/15091925",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1897188,\n              51.3358989\n            ],\n            [\n              -0.1901931,\n              51.336237\n            ],\n            [\n              -0.1894398,\n              51.3366205\n            ],\n            [\n              -0.189261,\n              51.3364902\n            ],\n            [\n              -0.1886364,\n              51.3360348\n            ],\n            [\n              -0.1884076,\n              51.3361533\n            ],\n            [\n              -0.188017,\n              51.3363555\n            ],\n            [\n              -0.1876543,\n              51.336115\n            ],\n            [\n              -0.187844,\n              51.3360139\n            ],\n            [\n              -0.1874479,\n              51.3357281\n            ],\n            [\n              -0.1882405,\n              51.335338\n            ],\n            [\n              -0.1883927,\n              51.3354228\n            ],\n            [\n              -0.1882282,\n              51.3355127\n            ],\n            [\n              -0.1884051,\n              51.3356284\n            ],\n            [\n              -0.1888411,\n              51.3353714\n            ],\n            [\n              -0.1885984,\n              51.3352017\n            ],\n            [\n              -0.1883763,\n              51.3353097\n            ],\n            [\n              -0.1883063,\n              51.3352634\n            ],\n            [\n              -0.1885326,\n              51.3351349\n            ],\n            [\n              -0.1883516,\n              51.3350141\n            ],\n            [\n              -0.1881624,\n              51.3351221\n            ],\n            [\n              -0.1877386,\n              51.3348291\n            ],\n            [\n              -0.1881212,\n              51.3345952\n            ],\n            [\n              -0.188368,\n              51.3347571\n            ],\n            [\n              -0.1887959,\n              51.3345104\n            ],\n            [\n              -0.1885737,\n              51.3343587\n            ],\n            [\n              -0.1886971,\n              51.3342739\n            ],\n            [\n              -0.1891414,\n              51.3342482\n            ],\n            [\n              -0.1893554,\n              51.334405\n            ],\n            [\n              -0.1892031,\n              51.3345309\n            ],\n            [\n              -0.1894481,\n              51.3347085\n            ],\n            [\n              -0.1895978,\n              51.3346222\n            ],\n            [\n              -0.1899095,\n              51.3348437\n            ],\n            [\n              -0.1897495,\n              51.334927\n            ],\n            [\n              -0.1899724,\n              51.3350886\n            ],\n            [\n              -0.1901946,\n              51.3349833\n            ],\n            [\n              -0.1903386,\n              51.3350784\n            ],\n            [\n              -0.1900835,\n              51.3352249\n            ],\n            [\n              -0.1903344,\n              51.3353919\n            ],\n            [\n              -0.1901493,\n              51.3354844\n            ],\n            [\n              -0.1899436,\n              51.3353585\n            ],\n            [\n              -0.1895322,\n              51.3355821\n            ],\n            [\n              -0.1897462,\n              51.3357338\n            ],\n            [\n              -0.189561,\n              51.3358288\n            ],\n            [\n              -0.1893019,\n              51.3356618\n            ],\n            [\n              -0.1890592,\n              51.3357954\n            ],\n            [\n              -0.1889193,\n              51.3356823\n            ],\n            [\n              -0.1891126,\n              51.3355718\n            ],\n            [\n              -0.1889563,\n              51.3354382\n            ],\n            [\n              -0.1885038,\n              51.3357055\n            ],\n            [\n              -0.1886478,\n              51.3358109\n            ],\n            [\n              -0.1887465,\n              51.3357672\n            ],\n            [\n              -0.189269,\n              51.3361116\n            ],\n            [\n              -0.1897188,\n              51.3358989\n            ]\n          ],\n          [\n            [\n              -0.1885715,\n              51.3348551\n            ],\n            [\n              -0.1889582,\n              51.3346464\n            ],\n            [\n              -0.1891821,\n              51.3348083\n            ],\n            [\n              -0.1887956,\n              51.335017\n            ],\n            [\n              -0.1885715,\n              51.3348551\n            ]\n          ],\n          [\n            [\n              -0.1891521,\n              51.3352842\n            ],\n            [\n              -0.1895387,\n              51.3350755\n            ],\n            [\n              -0.1897627,\n              51.3352374\n            ],\n            [\n              -0.1893761,\n              51.3354462\n            ],\n            [\n              -0.1891521,\n              51.3352842\n            ]\n          ],\n          [\n            [\n              -0.1880489,\n              51.3358947\n            ],\n            [\n              -0.1882964,\n              51.3357615\n            ],\n            [\n              -0.1885153,\n              51.3359203\n            ],\n            [\n              -0.1882678,\n              51.3360535\n            ],\n            [\n              -0.1880489,\n              51.3358947\n            ]\n          ],\n          [\n            [\n              -0.1879396,\n              51.3356959\n            ],\n            [\n              -0.1880869,\n              51.335617\n            ],\n            [\n              -0.1882236,\n              51.3357167\n            ],\n            [\n              -0.1880763,\n              51.3357955\n            ],\n            [\n              -0.1879396,\n              51.3356959\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/23359155",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1882793,\n              51.3367216\n            ],\n            [\n              -0.188469,\n              51.3367285\n            ],\n            [\n              -0.188469,\n              51.3366379\n            ],\n            [\n              -0.1887337,\n              51.336646\n            ],\n            [\n              -0.1889209,\n              51.3366518\n            ],\n            [\n              -0.1888819,\n              51.3369098\n            ],\n            [\n              -0.1887003,\n              51.3369047\n            ],\n            [\n              -0.1882625,\n              51.3368924\n            ],\n            [\n              -0.1882793,\n              51.3367216\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/23359157",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1916177,\n              51.3347862\n            ],\n            [\n              -0.1915111,\n              51.3348573\n            ],\n            [\n              -0.1918097,\n              51.3350794\n            ],\n            [\n              -0.1919305,\n              51.3350172\n            ],\n            [\n              -0.1916177,\n              51.3347862\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/23359185",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1897304,\n              51.3366209\n            ],\n            [\n              -0.1904369,\n              51.336641\n            ],\n            [\n              -0.1904128,\n              51.336809\n            ],\n            [\n              -0.1897143,\n              51.3367714\n            ],\n            [\n              -0.1897304,\n              51.3366209\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/23359186",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1911032,\n              51.3366636\n            ],\n            [\n              -0.1916371,\n              51.3366836\n            ],\n            [\n              -0.1916451,\n              51.3365031\n            ],\n            [\n              -0.1918016,\n              51.3365031\n            ],\n            [\n              -0.1917896,\n              51.3367864\n            ],\n            [\n              -0.1910871,\n              51.3367614\n            ],\n            [\n              -0.1911032,\n              51.3366636\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/23359187",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1911233,\n              51.336488\n            ],\n            [\n              -0.1914845,\n              51.3365031\n            ],\n            [\n              -0.1914805,\n              51.3365858\n            ],\n            [\n              -0.1911233,\n              51.3365683\n            ],\n            [\n              -0.1911233,\n              51.336488\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/1127734394",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1895485,\n              51.3342758\n            ],\n            [\n              -0.1901284,\n              51.3346914\n            ],\n            [\n              -0.1907998,\n              51.3343258\n            ],\n            [\n              -0.1906608,\n              51.3342262\n            ],\n            [\n              -0.1901821,\n              51.3344871\n            ],\n            [\n              -0.1901273,\n              51.3344848\n            ],\n            [\n              -0.1897118,\n              51.3341869\n            ],\n            [\n              -0.1895485,\n              51.3342758\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/1127734395",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.19086,\n              51.3352135\n            ],\n            [\n              -0.1902801,\n              51.3347979\n            ],\n            [\n              -0.1909515,\n              51.3344323\n            ],\n            [\n              -0.1910904,\n              51.3345319\n            ],\n            [\n              -0.1906115,\n              51.3347926\n            ],\n            [\n              -0.1906077,\n              51.3348268\n            ],\n            [\n              -0.1910233,\n              51.3351246\n            ],\n            [\n              -0.19086,\n              51.3352135\n            ]\n          ]\n        ]\n      }\n    },\n    {\n      "type": "Feature",\n      "properties": {\n        "kind": "site-building",\n        "osmId": "way/1127734396",\n        "building": "prison",\n        "name": null,\n        "ref": null,\n        "levels": null,\n        "height": null,\n        "massingOrigin": "ILLUSTRATIVE",\n        "attribution": "\\u00a9 OpenStreetMap contributors (ODbL)"\n      },\n      "geometry": {\n        "type": "Polygon",\n        "coordinates": [\n          [\n            [\n              -0.1910564,\n              51.334295\n            ],\n            [\n              -0.1915479,\n              51.3346453\n            ],\n            [\n              -0.191755,\n              51.3345348\n            ],\n            [\n              -0.1914541,\n              51.3343207\n            ],\n            [\n              -0.1912601,\n              51.3341825\n            ],\n            [\n              -0.1910564,\n              51.334295\n            ]\n          ]\n        ]\n      }\n    }\n  ]\n}';

  // ../shim/gis/highdown-labels
  var highdown_labels_default = {};

  // ../shim/gis/context
  var context_default = { type: "FeatureCollection", features: [{ type: "Feature", properties: { kind: "waterway", name: "River Thames", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.275, 51.488], [-0.232, 51.472], [-0.212, 51.466], [-0.191, 51.462], [-0.172, 51.474], [-0.146, 51.485], [-0.124, 51.5], [-0.104, 51.51], [-0.075, 51.505], [-0.045, 51.507], [-0.015, 51.495], [0.012, 51.498], [0.055, 51.494], [0.095, 51.496]] } }, { type: "Feature", properties: { kind: "road", name: "A214 Trinity Road (Wandsworth)", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.179, 51.456], [-0.174, 51.45], [-0.168, 51.442], [-0.162, 51.435]] } }, { type: "Feature", properties: { kind: "road", name: "A3 / West Hill Corridor", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.22, 51.448], [-0.195, 51.455], [-0.175, 51.459], [-0.145, 51.468]] } }, { type: "Feature", properties: { kind: "road", name: "A205 South Circular", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.215, 51.46], [-0.185, 51.454], [-0.155, 51.448], [-0.115, 51.444], [-0.065, 51.445]] } }, { type: "Feature", properties: { kind: "institution", institutionId: "inst-high-down", name: "HMP High Down", shortName: "HMP High Down", category: "Category B/C Men's Prison", address: "Highdown Lane, Sutton, Surrey SM2 5PJ, UK", isCurrent: true, dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "Point", coordinates: [-0.1907, 51.3379] } }, { type: "Feature", properties: { kind: "institution", institutionId: "inst-wandsworth", name: "HMP Wandsworth \u2014 Wing A Operational Model", shortName: "HMP Wandsworth", category: "Custodial Institution (Public GIS + Synthetic Interior)", address: "Heathfield Rd, London SW18 3HS, UK", isCurrent: false, dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "Point", coordinates: [-0.1815, 51.4487] } }, { type: "Feature", properties: { kind: "institution", institutionId: "inst-st-thomas", name: "St Thomas' Hospital \u2014 Urgent Care Annex", shortName: "St Thomas' Annex", category: "Acute Healthcare Facility (Public GIS + Synthetic Interior)", address: "Westminster Bridge Rd, London SE1 7EH, UK", isCurrent: false, dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "Point", coordinates: [-0.118, 51.498] } }] };

  // ../shim/gis/style.json
  var style_default = { version: 8, name: "PAEIO OpenFreeMap Dark Fallback", sources: { "paeio-public-context": { type: "geojson", data: { type: "FeatureCollection", features: [{ type: "Feature", properties: { kind: "waterway", name: "River Thames", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.275, 51.488], [-0.232, 51.472], [-0.212, 51.466], [-0.191, 51.462], [-0.172, 51.474], [-0.146, 51.485], [-0.124, 51.5], [-0.104, 51.51], [-0.075, 51.505], [-0.045, 51.507], [-0.015, 51.495], [0.012, 51.498], [0.055, 51.494], [0.095, 51.496]] } }, { type: "Feature", properties: { kind: "road", name: "A214 Trinity Road (Wandsworth)", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.179, 51.456], [-0.174, 51.45], [-0.168, 51.442], [-0.162, 51.435]] } }, { type: "Feature", properties: { kind: "road", name: "A3 / West Hill Corridor", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.22, 51.448], [-0.195, 51.455], [-0.175, 51.459], [-0.145, 51.468]] } }, { type: "Feature", properties: { kind: "road", name: "A205 South Circular", dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "LineString", coordinates: [[-0.215, 51.46], [-0.185, 51.454], [-0.155, 51.448], [-0.115, 51.444], [-0.065, 51.445]] } }, { type: "Feature", properties: { kind: "institution", institutionId: "inst-high-down", name: "HMP High Down", shortName: "HMP High Down", category: "Category B/C Men's Prison", address: "Highdown Lane, Sutton, Surrey SM2 5PJ, UK", isCurrent: true, dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "Point", coordinates: [-0.1907, 51.3379] } }, { type: "Feature", properties: { kind: "institution", institutionId: "inst-wandsworth", name: "HMP Wandsworth \u2014 Wing A Operational Model", shortName: "HMP Wandsworth", category: "Custodial Institution (Public GIS + Synthetic Interior)", address: "Heathfield Rd, London SW18 3HS, UK", isCurrent: false, dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "Point", coordinates: [-0.1815, 51.4487] } }, { type: "Feature", properties: { kind: "institution", institutionId: "inst-st-thomas", name: "St Thomas' Hospital \u2014 Urgent Care Annex", shortName: "St Thomas' Annex", category: "Acute Healthcare Facility (Public GIS + Synthetic Interior)", address: "Westminster Bridge Rd, London SE1 7EH, UK", isCurrent: false, dataOrigin: "PUBLIC_WGS84" }, geometry: { type: "Point", coordinates: [-0.118, 51.498] } }] } } }, layers: [{ id: "background", type: "background", paint: { "background-color": "#080C11" } }, { id: "prison-massing-3d", type: "fill-extrusion", source: "paeio-public-context", filter: ["==", ["get", "kind"], "prison-massing"], paint: { "fill-extrusion-color": "#1E2936", "fill-extrusion-height": ["get", "height"], "fill-extrusion-base": ["get", "base"], "fill-extrusion-opacity": 0.88 } }, { id: "hero-wing-3d", type: "fill-extrusion", source: "paeio-public-context", filter: ["==", ["get", "kind"], "hero-wing-massing"], paint: { "fill-extrusion-color": "#E8AD50", "fill-extrusion-height": ["get", "height"], "fill-extrusion-base": ["get", "base"], "fill-extrusion-opacity": 0.9 } }, { id: "synthetic-footprint-outline", type: "line", source: "paeio-public-context", filter: ["==", ["get", "kind"], "synthetic-footprint"], paint: { "line-color": "#E8AD50", "line-width": 2, "line-dasharray": [3, 2] } }, { id: "institution-markers", type: "circle", source: "paeio-public-context", filter: ["==", ["get", "kind"], "institution"], paint: { "circle-radius": ["case", ["==", ["get", "isCurrent"], true], 7, 5], "circle-color": ["case", ["==", ["get", "isCurrent"], true], "#36C5ED", "#8595A5"], "circle-stroke-width": 1.5, "circle-stroke-color": "#080C11" } }] };

  // workstreams/population-runtime/demo/hosted-server.entry.mjs
  var reviews = /* @__PURE__ */ new Map();
  var ttl = 30 * 60 * 1e3;
  function sweep() {
    const now = Date.now();
    for (const [k, r] of reviews) if (now - r.last >= ttl) reviews.delete(k);
  }
  function workstationSnapshot({ review, markerReview }) {
    const snapshot = review.snapshot();
    let referenceCognition, referenceRules, referenceSequence;
    try {
      referenceCognition = projectReferenceCognition(snapshot);
    } catch {
      referenceCognition = { schemaVersion: "paeio.workstation-cognition-unavailable.v1", status: "UNAVAILABLE" };
    }
    try {
      referenceRules = projectReferenceRules(snapshot, WORKSTATION_RULE_PLAN);
    } catch {
      referenceRules = { schemaVersion: "paeio.workstation-rules-unavailable.v1", status: "UNAVAILABLE" };
    }
    try {
      referenceSequence = markerReview?.read(snapshot);
    } catch {
      referenceSequence = { status: "UNAVAILABLE" };
    }
    return { ...snapshot, referenceCognition, referenceRules, referenceSequence };
  }
  var json = (status2, obj, ct = "application/json") => new Response(typeof obj === "string" ? obj : JSON.stringify(obj), { status: status2, headers: { "Content-Type": ct, "Cache-Control": "no-store" } });
  var GIS = { "/api/gis/institutions": institutions_default, "/api/gis/highdown-site": highdown_site_default, "/api/gis/highdown-labels": highdown_labels_default, "/api/gis/context": context_default, "/api/gis/style.json": style_default };
  async function handle(url, method, headers, bodyText) {
    const p = url.pathname;
    if (p === "/identity") return json(200, identity_default);
    if (p.startsWith("/api/gis/")) {
      if (method !== "GET") return json(405, { error: "UNAVAILABLE", detail: "GIS label editing is not available in the consolidated wing (read-only public context)." });
      return p in GIS ? json(200, p === "/api/gis/highdown-site" ? highdown_site_default : GIS[p], p === "/api/gis/highdown-site" ? "application/geo+json" : "application/json") : json(404, { error: "Not found" });
    }
    if (p === "/review-session" && method === "POST") {
      if (headers.get("x-review-open") !== "1") return json(400, { error: "Invalid request" });
      sweep();
      if (reviews.size >= 48) return json(429, { error: "Review capacity reached" });
      const key = crypto.randomUUID();
      reviews.set(key, { review: createReview(), last: Date.now() });
      return json(201, { key });
    }
    sweep();
    const entry = reviews.get(headers.get("x-wing-review"));
    if (!entry) return json(403, { error: "Open a new review session" });
    entry.last = Date.now();
    const review = entry.review;
    if (p === "/equipment-review") {
      if (method !== "GET") return json(405, { error: "Read only" });
      const subject = headers.get("x-synthetic-subject"), lead = headers.get("x-forecast-lead");
      if (!["equip-hvac-wing-a", "equip-hvac-wing-b", "equip-plenum-main"].includes(subject) || !["1", "3", "6"].includes(lead)) return json(400, { error: "Invalid equipment request" });
      const snap = review.snapshot(), clocks = { worldTimeMs: snap.worldTimeMs, knowledgeTimeMs: snap.livingWing.knowledgeTimeMs };
      const state = projectEquipment(null, null, clocks, /* @__PURE__ */ new Map(), Date.now(), null);
      return json(200, { ...state, ...clocks, spatialRegistration: "UNREGISTERED", sourceMode: "NO_PROVIDER_BOUND" });
    }
    if (p === "/state" && method === "GET") return json(200, workstationSnapshot(entry));
    if (p === "/command" && method === "POST") {
      if ((bodyText ?? "").length > 4096) return json(400, { error: "Request too large" });
      const c = JSON.parse(bodyText);
      if (c.action === "counterfactual") return json(200, review.compare(c.sourceId));
      if (c.action === "inspectMarker") {
        entry.markerReviewOpening ??= openMarkerReview().catch((e) => {
          entry.markerReviewOpening = void 0;
          throw e;
        });
        try {
          entry.markerReview = await entry.markerReviewOpening;
        } catch {
          return json(503, { error: "The pinned synthetic marker review is unavailable" });
        }
      } else if (c.action === "omitMarkerEnd" || c.action === "restoreMarkerEnd") {
        if (!entry.markerReview) return json(409, { error: "Open the marker review first" });
        entry.markerReview.setEndOmitted(c.action === "omitMarkerEnd", review.snapshot());
      } else review.command(c);
      return json(200, workstationSnapshot(entry));
    }
    return null;
  }
  var MODEL_PATH = /^\/(?:assets\/)?models\/([a-z0-9-]+\.glb)$/;
  var ROUTES = /^\/(identity|review-session|state|command|equipment-review|api\/gis\/.+)$/;
  var realFetch = window.fetch.bind(window);
  var BASE = new URL("./", document.baseURI);
  var appPath = (url) => url.origin === BASE.origin && url.pathname.startsWith(BASE.pathname) ? "/" + url.pathname.slice(BASE.pathname.length) : null;
  window.fetch = async function(input, init = {}) {
    const req = input instanceof Request ? input : null;
    const url = new URL(req ? req.url : String(input), location.href);
    const rel = appPath(url);
    const mm = rel && rel.match(MODEL_PATH);
    if (false) return realFetch(new URL("/_blob/" + MODELS[mm[1]], location.origin), { ...init, method: "GET" });
    if (!rel || !ROUTES.test(rel)) return realFetch(input, init);
    const method = (init.method || req?.method || "GET").toUpperCase();
    const headers = new Headers(init.headers || req?.headers || {});
    const body = init.body != null ? String(init.body) : req && method !== "GET" ? await req.clone().text() : void 0;
    try {
      return await handle(new URL(rel, "https://app.invalid"), method, headers, body) ?? realFetch(input, init);
    } catch (e) {
      return json(400, { error: e.message });
    }
  };
})();
/*! Bundled license information:

@noble/hashes/esm/utils.js:
  (*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) *)
*/
