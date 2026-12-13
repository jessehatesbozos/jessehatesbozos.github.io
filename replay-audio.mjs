const CUE_INTERVAL_MS = 5_000;
const MAX_PLAYBACK_STEP_MS = 200; // 100 ms transport tick at the maximum 2× speed.
const CUE_DURATION_SECONDS = 0.07;
const CUE_ATTACK_SECONDS = 0.008;
const CUE_FREQUENCY_HZ = 440;
const CUE_GAIN = 0.035;
const INTERRUPTIONS = new Set(['pause', 'reset', 'seek']);

/**
 * Local, presentation-only audio. Pass each applied snapshot and its command to update().
 * Call interrupt(command.action) when enqueuing transport commands and release its
 * returned callback (if any) in finally, after the snapshot has been applied.
 */
export function mountReplayAudio({ host, endTimeMs = 120_000, createAudioContext }) {
  const document = host.ownerDocument;
  const page = document.defaultView;
  const AudioContext = page?.AudioContext ?? page?.webkitAudioContext;
  const create = createAudioContext ?? (AudioContext && (() => new AudioContext()));
  const control = document.createElement('div');
  const toggle = document.createElement('button');
  const status = document.createElement('span');
  toggle.id = 'replay-audio-toggle';
  toggle.type = 'button';
  toggle.textContent = 'Replay audio';
  toggle.setAttribute('aria-describedby', 'replay-audio-status');
  status.id = 'replay-audio-status';
  status.className = 'note';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  control.append(toggle, ' ', status);
  host.append(control);

  let available = Boolean(create);
  let enabled = false;
  let disposed = false;
  let pageHidden = false;
  let playing = false;
  let pendingInterruptions = 0;
  let previousTimeMs;
  let context;
  let desiredRunning = false;
  let ready = false;
  let transition = 0;
  let voice;

  function renderStatus() {
    toggle.disabled = !available;
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.classList.toggle('active', enabled);
    const state = enabled ? 'On' : 'Muted';
    status.textContent = `${available ? state : 'Unavailable'} · synthetic replay cue, not evidence`;
  }

  function disconnectVoice() {
    if (!voice) return;
    const { oscillator, gain } = voice;
    voice = undefined;
    oscillator.onended = null;
    oscillator.disconnect();
    gain.disconnect();
  }

  function closeContext() {
    disconnectVoice();
    transition += 1;
    desiredRunning = false;
    ready = false;
    const closing = context;
    context = undefined;
    if (closing) void closing.close().catch(() => {});
  }

  function unavailable() {
    enabled = false;
    available = false;
    closeContext();
    renderStatus();
  }

  async function setRunning(next) {
    if (!context || next === desiredRunning) return;
    desiredRunning = next;
    ready = false;
    const version = ++transition;
    try {
      await (next ? context.resume() : context.suspend());
      if (version === transition) ready = next;
    } catch {
      if (version === transition) unavailable();
    }
  }

  function suspend() {
    previousTimeMs = undefined;
    // Disconnect immediately; do not wait for AudioContext.suspend() to resolve.
    disconnectVoice();
    void setRunning(false);
  }

  function pageAllowsSound() {
    return !pageHidden && !document.hidden && pendingInterruptions === 0;
  }

  function onToggle(event) {
    if (!event.isTrusted || !available) return;
    enabled = !enabled;
    if (!enabled) {
      suspend();
      renderStatus();
      return;
    }
    try {
      context ??= create();
      // Unlock within the user gesture, even if opted in while paused. This never
      // emits a tone; only a subsequent normal playback step can do so.
      void setRunning(true);
      if (!playing || !pageAllowsSound()) suspend();
      renderStatus();
    } catch {
      unavailable();
    }
  }

  function playCue() {
    disconnectVoice();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    voice = { oscillator, gain };
    const start = context.currentTime;
    const end = start + CUE_DURATION_SECONDS;
    oscillator.type = 'sine';
    oscillator.frequency.value = CUE_FREQUENCY_HZ;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(CUE_GAIN, start + CUE_ATTACK_SECONDS);
    gain.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = disconnectVoice;
    oscillator.start(start);
    oscillator.stop(end);
  }

  function update(snapshot, command) {
    if (disposed) return;
    const timeMs = snapshot?.worldTimeMs;
    playing = snapshot?.paused === false && Number.isFinite(timeMs) && timeMs >= 0 && timeMs < endTimeMs;
    if (!enabled || !playing || !pageAllowsSound() || INTERRUPTIONS.has(command?.action)) {
      suspend();
      return;
    }

    const from = previousTimeMs;
    const advance = timeMs - from;
    previousTimeMs = timeMs;
    if (command?.action !== 'step' || advance === 0) {
      if (from !== undefined && advance !== 0) {
        suspend();
        previousTimeMs = timeMs;
      }
      return;
    }
    if (from !== undefined && (advance <= 0 || advance !== command.deltaMs || advance > MAX_PLAYBACK_STEP_MS)) {
      suspend(); // A discontinuity is not a reason to replay skipped tones.
      previousTimeMs = timeMs;
      return;
    }

    void setRunning(true);
    if (!ready || context.state !== 'running' || from === undefined) return;
    if (Math.floor(from / CUE_INTERVAL_MS) === Math.floor(timeMs / CUE_INTERVAL_MS)) return;
    try {
      playCue();
    } catch {
      unavailable();
    }
  }

  function interrupt(action) {
    if (disposed || !INTERRUPTIONS.has(action)) return;
    pendingInterruptions += 1;
    suspend();
    let pending = true;
    return () => {
      if (!pending) return;
      pending = false;
      pendingInterruptions -= 1;
    };
  }

  function onPageHide() {
    pageHidden = true;
    suspend();
  }

  function onPageShow() {
    pageHidden = false;
    suspend();
  }

  renderStatus();
  toggle.addEventListener('click', onToggle);
  document.addEventListener('visibilitychange', suspend);
  page?.addEventListener('pagehide', onPageHide);
  page?.addEventListener('pageshow', onPageShow);

  function destroy() {
    if (disposed) return;
    disposed = true;
    toggle.removeEventListener('click', onToggle);
    document.removeEventListener('visibilitychange', suspend);
    page?.removeEventListener('pagehide', onPageHide);
    page?.removeEventListener('pageshow', onPageShow);
    closeContext();
    control.remove();
  }

  return { update, interrupt, destroy };
}
