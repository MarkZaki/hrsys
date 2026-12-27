import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel,
  Grid, InputLabel, MenuItem, Radio, RadioGroup, Select, Stack, Switch, TextField, Tooltip, Typography,
} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SaveRounded from '@mui/icons-material/SaveRounded';
import toast from 'react-hot-toast';
import api from '../apiWrapper';
import PageHeader from '../components/PageHeader';
import SectionCard from '../components/SectionCard';
import { formatDate, formatDateTime, formatNumber } from '../format';

type RuleDef = { key: string; label: string; help: string; kind: 'number' | 'boolean' | 'select' | 'text'; options?: Array<[string, string]>; min?: number; max?: number; step?: string };
const definitions: RuleDef[] = [
  { key: 'earlyDepartureRatio', label: 'earlyDepartureRatio', help: 'earlyDepartureRatioHelp', kind: 'number', min: 0, max: 100, step: '0.1' },
  { key: 'earlyDepartureDeduct', label: 'earlyDepartureDeduct', help: 'earlyDepartureDeductHelp', kind: 'boolean' },
  { key: 'earlyDepartureUnit', label: 'earlyDepartureUnit', help: 'earlyDepartureUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours']] },
  { key: 'lateArrivalRatio', label: 'lateArrivalRatio', help: 'lateArrivalRatioHelp', kind: 'number', min: 0, max: 100, step: '0.1' },
  { key: 'lateArrivalDeduct', label: 'lateArrivalDeduct', help: 'lateArrivalDeductHelp', kind: 'boolean' },
  { key: 'lateArrivalUnit', label: 'lateArrivalUnit', help: 'lateArrivalUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours']] },
  { key: 'earlyArrivalRatio', label: 'earlyArrivalRatio', help: 'earlyArrivalRatioHelp', kind: 'number', min: 0, max: 100, step: '0.1' },
  { key: 'absenceCalculation', label: 'absenceCalculation', help: 'absenceCalculationHelp', kind: 'select', options: [['with_permission', 'withPermission'], ['without_permission', 'withoutPermission']] },
  { key: 'absenceWithPermissionDays', label: 'absenceWithPermissionDays', help: 'absenceWithPermissionDaysHelp', kind: 'number', min: 0, max: 365, step: '0.1' },
  { key: 'absenceWithoutPermissionDays', label: 'absenceWithoutPermissionDays', help: 'absenceWithoutPermissionDaysHelp', kind: 'number', min: 0, max: 365, step: '0.1' },
  { key: 'absenceCalculationUnit', label: 'absenceCalculationUnit', help: 'absenceCalculationUnitHelp', kind: 'select', options: [['days', 'unitDays'], ['hours', 'unitHours']] },
  { key: 'earlyDepartureThreshold', label: 'earlyDepartureThreshold', help: 'earlyDepartureThresholdHelp', kind: 'number', min: 0, max: 10080, step: '1' },
  { key: 'earlyDepartureThresholdUnit', label: 'earlyDepartureThresholdUnit', help: 'thresholdUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours'], ['days', 'unitDays']] },
  { key: 'absenceAfter', label: 'absenceAfter', help: 'absenceAfterHelp', kind: 'number', min: 0, max: 10080, step: '1' },
  { key: 'absenceAfterUnit', label: 'absenceAfterUnitLabel', help: 'thresholdUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours'], ['days', 'unitDays']] },
  { key: 'latenessGrace', label: 'latenessGrace', help: 'latenessGraceHelp', kind: 'number', min: 0, max: 10080, step: '1' },
  { key: 'latenessGraceUnit', label: 'latenessGraceUnitLabel', help: 'thresholdUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours'], ['days', 'unitDays']] },
  { key: 'minimumCheckInEarly', label: 'minimumCheckInEarly', help: 'minimumCheckInEarlyHelp', kind: 'number', min: 0, max: 10080, step: '1' },
  { key: 'minimumCheckInUnit', label: 'minimumCheckInUnitLabel', help: 'thresholdUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours'], ['days', 'unitDays']] },
  { key: 'departureDeviceIp', label: 'departureDeviceIp', help: 'deviceIpHelp', kind: 'text' },
  { key: 'checkInDeviceIp', label: 'checkInDeviceIp', help: 'deviceIpHelp', kind: 'text' },
  { key: 'singlePunchHalfDay', label: 'singlePunchHalfDay', help: 'singlePunchHalfDayHelp', kind: 'boolean' },
  { key: 'monthlyRateFactor', label: 'monthlyRateFactor', help: 'monthlyRateFactorHelp', kind: 'number', min: 0, max: 100, step: '0.1' },
  { key: 'cutoff', label: 'cutoff', help: 'cutoffHelp', kind: 'number', min: 0, max: 10080, step: '1' },
  { key: 'cutoffUnit', label: 'cutoffUnitLabel', help: 'thresholdUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours'], ['days', 'unitDays']] },
  { key: 'overtimeMultiplier', label: 'overtimeMultiplier', help: 'overtimeMultiplierHelp', kind: 'number', min: 0, max: 100, step: '0.1' },
  { key: 'overtimeUnit', label: 'overtimeUnit', help: 'overtimeUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours']] },
  { key: 'payrollPeriod', label: 'payrollPeriod', help: 'payrollPeriodHelp', kind: 'select', options: [['weekly', 'weekly'], ['monthly', 'monthly']] },
  { key: 'workDaysPerWeek', label: 'workDaysPerWeek', help: 'workDaysPerWeekHelp', kind: 'number', min: 1, max: 7, step: '1' },
  { key: 'hoursPerWorkday', label: 'hoursPerWorkday', help: 'hoursPerWorkdayHelp', kind: 'number', min: 0.25, max: 24, step: '0.25' },
  { key: 'weekStartsOn', label: 'weekStartsOn', help: 'weekStartsOnHelp', kind: 'select', options: [['0', 'day_sun'], ['1', 'day_mon'], ['2', 'day_tue'], ['3', 'day_wed'], ['4', 'day_thu'], ['5', 'day_fri'], ['6', 'day_sat']] },
  { key: 'duplicatePunchWindow', label: 'duplicatePunchWindow', help: 'duplicatePunchWindowHelp', kind: 'number', min: 0, max: 10080, step: '1' },
  { key: 'duplicatePunchWindowUnit', label: 'duplicatePunchWindowUnit', help: 'thresholdUnitHelp', kind: 'select', options: [['minutes', 'unitMinutes'], ['hours', 'unitHours']] },
];
const localDateString = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
interface EmployeeOption { id: string; fullName: string; employeeCode: string }
interface HistoryItem { id: string; field: string; scope: string; oldValue?: string | null; newValue?: string | null; changedByName?: string | null; changedAt: string; effectiveFrom?: string | null }

type ScheduledOverride = { effectiveFrom: string; overrides: Record<string, unknown> };
const RulesPage: React.FC = () => {
  const { t } = useTranslation();
  const [globalRules, setGlobalRules] = useState<Record<string, unknown>>({});
  const [globalDraft, setGlobalDraft] = useState<Record<string, unknown>>({});
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [overrides, setOverrides] = useState<Record<string, unknown>>({});
  const [overrideDraft, setOverrideDraft] = useState<Record<string, unknown>>({});
  const [scheduledOverrides, setScheduledOverrides] = useState<ScheduledOverride[]>([]);
  const [activeScheduledDate, setActiveScheduledDate] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [overrideNames, setOverrideNames] = useState<Array<{ id: string; fullName: string; fields: string[]; scheduledEffectiveFrom?: string | null }>>([]);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingEmployee, setSavingEmployee] = useState(false);
  const [pendingSave, setPendingSave] = useState<'global' | 'employee' | 'reset' | null>(null);
  const [effectiveChoice, setEffectiveChoice] = useState<'current' | 'next' | 'custom'>('next');
  const [customEffectiveDate, setCustomEffectiveDate] = useState('');
  const [impact, setImpact] = useState<{ employeesAffected: number; closedPeriod: { startsOn: string; endsOn: string } | null } | null>(null);

  const loadPage = useCallback(async () => {
    const [rules, people] = await Promise.all([api.get('/rules'), api.get<EmployeeOption[]>('/employees')]);
    setGlobalRules(rules.data.global);
    setGlobalDraft(rules.data.global);
    setOverrideNames(rules.data.employeesWithOverrides);
    setHistory(rules.data.history);
    setEmployees(people.data);
  }, []);

  useEffect(() => { void loadPage().catch(() => toast.error(t('rulesLoadFailed'))); }, [loadPage, t]);

  const applyEmployeeRuleState = (data: { overrides?: Record<string, unknown>; effective?: Record<string, unknown>; global?: Record<string, unknown>; scheduled?: ScheduledOverride[] }, preferEffectiveDate?: string) => {
    const activeOverrides = data.overrides || {};
    const scheduled = data.scheduled || [];
    const baseEffective = data.effective || data.global || globalRules;
    setScheduledOverrides(scheduled);
    if (preferEffectiveDate) {
      const match = scheduled.find((item) => item.effectiveFrom === preferEffectiveDate);
      if (match) {
        setOverrides(match.overrides || {});
        setOverrideDraft({ ...baseEffective, ...(match.overrides || {}) });
        setActiveScheduledDate(match.effectiveFrom);
        return;
      }
    }
    const latestScheduled = scheduled.length > 0 ? scheduled[scheduled.length - 1] : null;
    if (Object.keys(activeOverrides).length === 0 && latestScheduled && Object.keys(latestScheduled.overrides || {}).length > 0) {
      setOverrides(latestScheduled.overrides || {});
      setOverrideDraft({ ...baseEffective, ...(latestScheduled.overrides || {}) });
      setActiveScheduledDate(latestScheduled.effectiveFrom);
    } else {
      setOverrides(activeOverrides);
      setOverrideDraft(baseEffective);
      setActiveScheduledDate(null);
    }
  };

  const loadEmployee = async (id: string) => {
    setSelectedEmployee(id);
    if (!id) { setOverrides({}); setOverrideDraft({}); setEmployeeName(''); setScheduledOverrides([]); setActiveScheduledDate(null); return; }
    try {
      const { data } = await api.get(`/rules/employees/${id}`);
      setEmployeeName(data.employee.fullName);
      applyEmployeeRuleState(data);
    } catch { toast.error(t('rulesLoadFailed')); }
  };

  const saveGlobal = () => { setEffectiveChoice('next'); setPendingSave('global'); };
  const saveEmployee = () => { setEffectiveChoice('next'); setPendingSave('employee'); };
  const resetEmployeeRules = () => { setEffectiveChoice('next'); setPendingSave('reset'); };

  const effectiveDateValue = () => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const weekStart = Number(globalRules.weekStartsOn ?? 0);
    start.setDate(start.getDate() - ((start.getDay() - weekStart + 7) % 7));
    if (effectiveChoice === 'current') return localDateString(start);
    if (effectiveChoice === 'next') start.setDate(start.getDate() + 7);
    return effectiveChoice === 'custom' ? customEffectiveDate : localDateString(start);
  };

  useEffect(() => {
    if (!pendingSave) { setImpact(null); return; }
    const effectiveFrom = effectiveDateValue();
    if (!effectiveFrom) { setImpact(null); return; }
    void api.get('/rules/impact', { params: { effectiveFrom, ...(pendingSave !== 'global' ? { employeeId: selectedEmployee } : {}) } }).then(({ data }) => setImpact(data)).catch(() => setImpact(null));
  }, [pendingSave, effectiveChoice, customEffectiveDate, selectedEmployee, globalRules.weekStartsOn]);

  const confirmRuleSave = async () => {
    if (!pendingSave) return;
    const effectiveFrom = effectiveDateValue();
    if (!effectiveFrom || (effectiveChoice === 'custom' && !customEffectiveDate)) { toast.error(t('ruleEffectiveDateInvalid')); return; }
    setSavingGlobal(pendingSave === 'global'); setSavingEmployee(pendingSave !== 'global');
    try {
      if (pendingSave === 'global') {
        await api.put('/rules', { values: globalDraft, effectiveFrom });
        toast.success(t('rulesSavedEffective', { date: formatDate(`${effectiveFrom}T00:00:00`) }));
        await loadPage();
        if (selectedEmployee) await loadEmployee(selectedEmployee);
      } else {
        const payload = pendingSave === 'reset'
          ? Object.fromEntries(definitions.map(({ key }) => [key, null]))
          : Object.fromEntries(definitions.map(({ key }) => [
            key,
            Object.prototype.hasOwnProperty.call(overrides, key)
              ? (overrideDraft[key] !== undefined ? overrideDraft[key] : (globalRules[key] ?? null))
              : null,
          ]));
        const { data } = await api.put(`/rules/employees/${selectedEmployee}`, { overrides: payload, effectiveFrom });
        applyEmployeeRuleState(data, pendingSave === 'reset' ? undefined : effectiveFrom);
        toast.success(t(pendingSave === 'reset' ? 'employeeRulesReset' : 'employeeRulesSavedEffective', { date: formatDate(`${effectiveFrom}T00:00:00`) }));
        await loadPage();
      }
      setPendingSave(null);
    } catch (error) {
      const data = (error as { response?: { data?: { error?: string } } }).response?.data;
      toast.error(data?.error === 'RULE_DATE_IN_CLOSED_PERIOD' ? t('ruleDateClosedPeriod') : (data?.error || t('rulesSaveFailed')));
    } finally { setSavingGlobal(false); setSavingEmployee(false); }
  };

  const renderInput = (field: RuleDef, values: Record<string, unknown>, update: (key: string, value: unknown) => void, disabled = false) => {
    const value = values[field.key] ?? '';
    const helper = <Tooltip title={t(field.help)}><InfoOutlined color="action" fontSize="small" /></Tooltip>;
    if (field.kind === 'boolean') return <FormControlLabel disabled={disabled} sx={{ m: 0, minHeight: 56 }} control={<Checkbox disabled={disabled} checked={Boolean(value)} onChange={(event) => update(field.key, event.target.checked)} />} label={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><span>{field.key === 'singlePunchHalfDay' ? t(value ? 'enabled' : 'disabled') : t(value ? 'deduct' : 'doNotDeduct')}</span>{helper}</Stack>} />;
    if (field.kind === 'select') return <FormControl fullWidth size="small" disabled={disabled}><InputLabel>{t(field.label)}</InputLabel><Select value={String(value)} label={t(field.label)} onChange={(event) => update(field.key, field.key === 'weekStartsOn' ? Number(event.target.value) : event.target.value)}>{field.options?.map(([option, label]) => <MenuItem key={option} value={option}>{t(label)}</MenuItem>)}</Select></FormControl>;
    return <TextField fullWidth disabled={disabled} size="small" type={field.kind === 'number' ? 'number' : 'text'} label={<Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>{t(field.label)}{helper}</Stack>} value={value} onChange={(event) => update(field.key, field.kind === 'number' ? (event.target.value === '' ? null : Number(event.target.value)) : event.target.value)} slotProps={{ htmlInput: { min: field.min, max: field.max, step: field.step } }} />;
  };

  const overriddenFieldCount = useMemo(() => Object.keys(overrides).length, [overrides]);
  const ruleValueText = (value: string | null) => {
    if (value === null) return t('inherited');
    try {
      const parsed = JSON.parse(value) as unknown;
      if (typeof parsed === 'boolean') return t(parsed ? 'enabled' : 'disabled');
      if (typeof parsed === 'number') return formatNumber(parsed);
      if (typeof parsed === 'string') {
        const key = ({ with_permission: 'withPermission', without_permission: 'withoutPermission', minutes: 'unitMinutes', hours: 'unitHours', days: 'unitDays' } as Record<string, string>)[parsed] || parsed;
        return t(key, { defaultValue: parsed });
      }
    } catch { /* older history values may not be JSON encoded */ }
    return value;
  };

  return <Stack spacing={3}>
    <PageHeader title={t('ruleSettingsTitle')} subtitle={t('ruleSettingsSubtitle')} />
    <SectionCard>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
          <Box><Typography variant="h6">{t('globalRules')}</Typography><Typography variant="body2" color="text.secondary">{t('globalRulesHint')}</Typography></Box>
          <Button variant="contained" startIcon={<SaveRounded />} disabled={savingGlobal || !Object.keys(globalDraft).length} onClick={() => void saveGlobal()}>{savingGlobal ? t('saving') : t('saveRules')}</Button>
        </Stack>
        <Grid container spacing={2}>
          {definitions.map((field) => <Grid key={field.key} size={{ xs: 12, sm: 6, lg: 4 }}>{renderInput(field, globalDraft, (key, value) => setGlobalDraft((current) => ({ ...current, [key]: value })))}</Grid>)}
        </Grid>
        <Alert severity="info">{t('rulesApplyFuture')}</Alert>
      </Stack>
    </SectionCard>

    <SectionCard><Stack spacing={2.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', alignItems: { xs: 'stretch', sm: 'center' } }}>
        <Box><Typography variant="h6">{t('employeeOverrides')}</Typography><Typography variant="body2" color="text.secondary">{t('employeeOverridesHint')}</Typography></Box>
        <Chip label={t('employeesWithOverrides', { count: overrideNames.length })} variant="outlined" />
      </Stack>
      <FormControl fullWidth size="small"><InputLabel>{t('selectEmployee')}</InputLabel><Select value={selectedEmployee} label={t('selectEmployee')} onChange={(event) => void loadEmployee(event.target.value)}><MenuItem value="">{t('selectEmployee')}</MenuItem>{employees.map((employee) => <MenuItem key={employee.id} value={employee.id}>{employee.fullName} · {employee.employeeCode}</MenuItem>)}</Select></FormControl>
      {overrideNames.length > 0 && <Stack direction="row" gap={0.75} sx={{ flexWrap: 'wrap' }}>{overrideNames.map((employee) => <Chip key={employee.id} size="small" label={employee.scheduledEffectiveFrom ? `${employee.fullName} (${employee.fields.length}) · ${formatDate(`${employee.scheduledEffectiveFrom}T00:00:00`)}` : `${employee.fullName} (${employee.fields.length})`} variant="outlined" onClick={() => void loadEmployee(employee.id)} />)}</Stack>}
      {!selectedEmployee ? <Typography color="text.secondary">{t('chooseEmployeeForOverrides')}</Typography> : <>
        <Alert severity="info">{t('overrideSelected', { name: employeeName, count: overriddenFieldCount })}</Alert>
        {activeScheduledDate ? (
          <Alert severity="info">{t('scheduledOverrideBanner', { date: formatDate(`${activeScheduledDate}T00:00:00`) })}</Alert>
        ) : scheduledOverrides.length > 0 && (
          <Alert
            severity="info"
            action={<Button color="inherit" size="small" onClick={() => {
              const latest = scheduledOverrides[scheduledOverrides.length - 1];
              setOverrides(latest.overrides || {});
              setOverrideDraft((current) => ({ ...current, ...(latest.overrides || {}) }));
              setActiveScheduledDate(latest.effectiveFrom);
            }}>{t('loadScheduledOverrides')}</Button>}
          >
            {t('scheduledOverrideBannerPending', { date: formatDate(`${scheduledOverrides[scheduledOverrides.length - 1].effectiveFrom}T00:00:00`) })}
          </Alert>
        )}
        <Grid container spacing={2}>
          {definitions.map((field) => {
            const inherited = !Object.prototype.hasOwnProperty.call(overrides, field.key);
            return <Grid key={field.key} size={{ xs: 12, sm: 6, lg: 4 }}>
              <Stack spacing={0.75}>
                <FormControlLabel control={<Switch size="small" checked={inherited} onChange={(event) => {
                  if (event.target.checked) setOverrides((current) => { const next = { ...current }; delete next[field.key]; return next; });
                  else { setOverrides((current) => ({ ...current, [field.key]: true })); setOverrideDraft((current) => ({ ...current, [field.key]: globalRules[field.key] })); }
                }} />} label={<Typography variant="caption" color="text.secondary">{t(inherited ? 'inheritGlobal' : 'overrideGlobal')}</Typography>} />
                {renderInput(field, overrideDraft, (key, value) => setOverrideDraft((current) => ({ ...current, [key]: value })), inherited)}
              </Stack>
            </Grid>;
          })}
        </Grid>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}><Button variant="contained" startIcon={<SaveRounded />} disabled={savingEmployee} onClick={() => void saveEmployee()}>{savingEmployee ? t('saving') : t('saveEmployeeRules')}</Button><Button disabled={savingEmployee || overriddenFieldCount === 0} onClick={() => void resetEmployeeRules()}>{t('resetAllOverrides')}</Button></Box>
      </>}
    </Stack></SectionCard>

    <SectionCard><Stack spacing={1.5}>
      <Typography variant="h6">{t('ruleChangeHistory')}</Typography>
      {history.length === 0 ? <Typography color="text.secondary">{t('noRuleChanges')}</Typography> : history.map((entry) => <Stack key={entry.id} direction={{ xs: 'column', sm: 'row' }} spacing={0.5} sx={{ py: 1, borderBottom: 1, borderColor: 'divider', justifyContent: 'space-between' }}>
        <Typography variant="body2" fontWeight={650}>{t(entry.field)} · {entry.scope === 'global' ? t('globalScope') : t('employeeScope')}</Typography>
        <Typography variant="caption" color="text.secondary">{entry.changedByName || t('unknownActor')} · {formatDateTime(entry.changedAt)} · {t('ruleEffectiveFrom')}: {entry.effectiveFrom ? formatDate(`${entry.effectiveFrom.slice(0, 10)}T00:00:00`) : t('notRecorded')} · {ruleValueText(entry.oldValue ?? null)} → {ruleValueText(entry.newValue ?? null)}</Typography>
      </Stack>)}
    </Stack></SectionCard>
    <Dialog open={Boolean(pendingSave)} onClose={() => setPendingSave(null)} fullWidth maxWidth="sm">
      <DialogTitle>{t('ruleEffectiveTitle')}</DialogTitle>
      <DialogContent><Stack spacing={1.5} sx={{ pt: 1 }}>
        <Typography variant="body2" color="text.secondary">{t('ruleEffectiveHelp')}</Typography>
        <RadioGroup value={effectiveChoice} onChange={(event) => setEffectiveChoice(event.target.value as 'current' | 'next' | 'custom')}>
          <FormControlLabel value="current" control={<Radio />} label={t('ruleEffectiveCurrentWeek')} />
          <FormControlLabel value="next" control={<Radio />} label={t('ruleEffectiveNextWeek')} />
          <FormControlLabel value="custom" control={<Radio />} label={t('ruleEffectiveCustom')} />
        </RadioGroup>
        {effectiveChoice === 'custom' && <TextField type="date" label={t('ruleEffectiveDate')} value={customEffectiveDate} onChange={(event) => setCustomEffectiveDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />}
        {impact && <Alert severity={impact.closedPeriod ? 'error' : 'info'}>{impact.closedPeriod ? t('ruleDateClosedPeriod') : t('ruleImpactEmployees', { employees: formatNumber(impact.employeesAffected), date: formatDate(`${effectiveDateValue()}T00:00:00`) })}</Alert>}
        <Alert severity="warning">{t('ruleImpactEstimateUnavailable')}</Alert>
      </Stack></DialogContent>
      <DialogActions><Button onClick={() => setPendingSave(null)}>{t('cancel')}</Button><Button variant="contained" disabled={Boolean(impact?.closedPeriod) || (effectiveChoice === 'custom' && !customEffectiveDate) || savingGlobal || savingEmployee} onClick={() => void confirmRuleSave()}>{savingGlobal || savingEmployee ? t('saving') : t('applyRules')}</Button></DialogActions>
    </Dialog>
  </Stack>;
};

export default RulesPage;
