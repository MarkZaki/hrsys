const retryState = new Map<string, { failures: number; retryAt: number }>();
const retrySeconds = [15, 30, 60, 300];

export function retryDelaySeconds(failures: number, random = Math.random) {
  const base = retrySeconds[Math.min(Math.max(1, failures), retrySeconds.length) - 1];
  return Math.max(1, Math.round(base * (0.9 + random() * 0.2)));
}

export function deviceRetryReady(deviceId: string, now = Date.now()) {
  return (retryState.get(deviceId)?.retryAt ?? 0) <= now;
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
}
