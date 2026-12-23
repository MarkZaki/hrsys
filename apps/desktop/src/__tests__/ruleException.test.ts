import { describe, expect, it } from 'vitest';
import { mergeRuleOverrideValues } from '../../../api/src/services/rules';

describe('employee rule exception persistence payload', () => {
  it('persists zero and false values and only clears a field when inheritance is explicit', () => {
    const saved = mergeRuleOverrideValues({ lateArrivalRatio: 3, earlyDepartureDeduct: true, overtimeMultiplier: 2 }, {
      lateArrivalRatio: 0, earlyDepartureDeduct: false, overtimeMultiplier: null,
    });
    expect(saved.values).toEqual({ lateArrivalRatio: 0, earlyDepartureDeduct: false });
    expect(saved.changes).toEqual([
      ['lateArrivalRatio', 0],
      ['earlyDepartureDeduct', false],
      ['overtimeMultiplier', null],
    ]);
  });

  it('treats an already inherited field as unchanged and retains unrelated exceptions', () => {
    const saved = mergeRuleOverrideValues({ overtimeMultiplier: 2 }, { lateArrivalRatio: null });
    expect(saved.values).toEqual({ overtimeMultiplier: 2 });
    expect(saved.changes).toEqual([]);
  });
});
