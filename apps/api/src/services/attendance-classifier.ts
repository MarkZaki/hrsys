export type AttendanceStatus = 'on_time' | 'early_arrival' | 'late' | 'early_departure' | 'overtime' | 'absent' | 'incomplete' | 'leave' | 'day_off' | 'unassigned';
export interface ClassificationInput {
  shiftStart: Date | null; shiftEnd: Date | null; punchIn: Date | null; punchOut: Date | null;
  leaveKind?: string | null; dayOff?: boolean; absenceAfterMinutes?: number; graceMinutes?: number;
  earlyDepartureThresholdMinutes?: number | null; minimumCheckInEarlyMinutes?: number;
  cutoffMinutes?: number;
}
export interface Classification {
  status: AttendanceStatus; earlyMinutes: number; lateMinutes: number; earlyOutMinutes: number; overtimeMinutes: number;
}

/** Retain the first timestamp in each configurable duplicate-punch window. */
export function deduplicatePunches(punches: Date[], windowMinutes: number): Date[] {
  const ordered = [...punches].sort((a, b) => a.getTime() - b.getTime());
  const windowMs = Math.max(0, windowMinutes) * 60_000;
  const result: Date[] = [];
  for (const punch of ordered) {
    if (!result.length || punch.getTime() - result[result.length - 1].getTime() >= windowMs) result.push(punch);
  }
  return result;
}

export function classifyAttendance(input: ClassificationInput): Classification {
  const empty = (status: AttendanceStatus): Classification => ({ status, earlyMinutes: 0, lateMinutes: 0, earlyOutMinutes: 0, overtimeMinutes: 0 });
  if (input.leaveKind) return empty('leave');
  if (input.dayOff) return empty('day_off');
  if (!input.shiftStart || !input.shiftEnd) return empty('unassigned');
  const start = input.shiftStart.getTime(); const end = input.shiftEnd.getTime();
  if (!input.punchIn && !input.punchOut) return empty('absent');
  if (!input.punchIn || !input.punchOut) return empty('incomplete');
  const inTime = input.punchIn.getTime(); const outTime = input.punchOut.getTime();
  const earliest = start - Math.max(0, input.minimumCheckInEarlyMinutes || 0) * 60_000;
  const acceptedIn = Math.max(inTime, earliest);
  const lateRaw = Math.max(0, Math.floor((acceptedIn - start) / 60_000));
  const grace = Math.max(0, input.graceMinutes || 0) + Math.max(0, input.cutoffMinutes || 0);
  if ((input.absenceAfterMinutes || 0) > 0 && lateRaw > input.absenceAfterMinutes!) return empty('absent');
  const lateMinutes = lateRaw <= grace ? 0 : lateRaw;
  const earlyMinutes = Math.max(0, Math.floor((start - inTime) / 60_000));
  const earlyOutMinutes = Math.max(0, Math.floor((end - outTime) / 60_000));
  const overtimeMinutes = Math.max(0, Math.floor((outTime - end) / 60_000));
  const threshold = input.earlyDepartureThresholdMinutes;
  const countedEarlyOut = threshold == null || earlyOutMinutes > threshold + Math.max(0, input.cutoffMinutes || 0) ? earlyOutMinutes : 0;
  const status: AttendanceStatus = lateMinutes > 0 ? 'late' : countedEarlyOut > 0 ? 'early_departure' : overtimeMinutes > 0 ? 'overtime' : earlyMinutes > 0 ? 'early_arrival' : 'on_time';
  return { status, earlyMinutes, lateMinutes, earlyOutMinutes: countedEarlyOut, overtimeMinutes };
}
