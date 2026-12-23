const retryState = new Map<string, { failures: number; retryAt: number }>();
const retrySeconds = [15, 30, 60, 300];
const pollState = new Map<string, number>();
const manualSyncState = new Map<string, number>();

export function retryDelaySeconds(failures: number, random = Math.random) {
  const base = retrySeconds[Math.min(Math.max(1, failures), retrySeconds.length) - 1];
  return Math.max(1, Math.round(base * (0.9 + random() * 0.2)));
}

export function deviceRetryReady(deviceId: string, now = Date.now()) {
  return (retryState.get(deviceId)?.retryAt ?? 0) <= now;
}

export function getDeviceRetryStatus(deviceId: string, now = Date.now()) {
  const current = retryState.get(deviceId);
  const retryInSeconds = current ? Math.max(0, Math.ceil((current.retryAt - now) / 1000)) : 0;
  return { failures: current?.failures ?? 0, retryAt: current?.retryAt ?? null, retryInSeconds, circuitOpen: Boolean(current && current.failures >= 5 && retryInSeconds > 0) };
}

export function jitteredPollSeconds(configured: number, random = Math.random) {
  const valid = Math.min(7200, Math.max(15, Number.isFinite(configured) ? configured : 60));
  return Math.max(15, Math.round(valid * (0.9 + random() * 0.2)));
}

/** First poll is delayed too; subsequent polls are scheduled only after success. */
export function devicePollReady(deviceId: string, configured: number, now = Date.now(), random = Math.random) {
  let due = pollState.get(deviceId);
  if (due === undefined) { due = now + jitteredPollSeconds(configured, random) * 1000; pollState.set(deviceId, due); }
  return due <= now;
}

export function scheduleDevicePoll(deviceId: string, configured: number, now = Date.now(), random = Math.random) {
  const due = now + jitteredPollSeconds(configured, random) * 1000;
  pollState.set(deviceId, due);
  return due;
}

export function tryAcquireManualSync(deviceId: string, now = Date.now(), debounceMs = 5000) {
  const previous = manualSyncState.get(deviceId) ?? -Infinity;
  if (now - previous < debounceMs) return false;
  manualSyncState.set(deviceId, now);
  return true;
}

export function recordDeviceFailure(deviceId: string, now = Date.now(), random = Math.random) {
  const failures = (retryState.get(deviceId)?.failures ?? 0) + 1;
  const delay = retryDelaySeconds(failures, random);
  retryState.set(deviceId, { failures, retryAt: now + delay * 1000 });
  return delay;
}

export function recordDeviceSuccess(deviceId: string) {
  retryState.delete(deviceId);
}

export function clearDeviceRetryState() {
  retryState.clear();
  pollState.clear();
  manualSyncState.clear();
}
