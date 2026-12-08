import {
  AllocationPlanConfig,
  EnvelopeAllocation,
  EnvelopeExecutionStatus,
  EnvelopeKey,
  EnvelopeStatuses,
  ExpenseEntry,
  IncomeEntry,
  MonthlyFixedCharges,
  RecoveryPhaseId,
} from './types';

export interface EnvelopeMeta {
  key: EnvelopeKey;
  label: string;
  shortLabel: string;
  ruleDescription: string;
  grossPercent: number;
  details: string;
  accentHex: string;
  surfaceClass: string;
}

export interface RecoveryPhaseMeta {
  id: RecoveryPhaseId;
  number: 1 | 2 | 3 | 4;
  title: string;
  shortLabel: string;
  monthsLabel: string;
  minMonth: number;
  maxMonth: number | null;
  dimePercent: number;
  resteSplits: {
    essentielles: number;
    epargne: number;
    investissement: number;
    loisirs: number;
  };
  objectiveNote: string;
}

export const RECOVERY_PHASES: RecoveryPhaseMeta[] = [
  {
    id: 'phase_1',
    number: 1,
    title: 'Phase 1 — Poser les premières pierres',
    shortLabel: 'Phase 1 · Mois 1 à 6',
    monthsLabel: 'Mois 1 à 6',
    minMonth: 1,
    maxMonth: 6,
    dimePercent: 10,
    resteSplits: {
      essentielles: 70,
      epargne: 20,
      investissement: 5,
      loisirs: 5,
    },
    objectiveNote: 'Absorber les charges vitales sans toucher à la dîme (10 %) ni à l’épargne (20 % du reste).',
  },
  {
    id: 'phase_2',
    number: 2,
    title: 'Phase 2 — Resserrer et Progresser',
    shortLabel: 'Phase 2 · Mois 7 à 18',
    monthsLabel: 'Mois 7 à 18',
    minMonth: 7,
    maxMonth: 18,
    dimePercent: 10,
    resteSplits: {
      essentielles: 60,
      epargne: 20,
      investissement: 10,
      loisirs: 10,
    },
    objectiveNote: 'Réduire le poids des dépenses à 60 % du reste et doubler la capacité d’investissement.',
  },
  {
    id: 'phase_3',
    number: 3,
    title: 'Phase 3 — Accélérer la bascule',
    shortLabel: 'Phase 3 · Mois 19 à 36',
    monthsLabel: 'Mois 19 à 36',
    minMonth: 19,
    maxMonth: 36,
    dimePercent: 10,
    resteSplits: {
      essentielles: 50,
      epargne: 20,
      investissement: 15,
      loisirs: 15,
    },
    objectiveNote: 'Passer à l’équilibre 50 / 20 / 15 / 15 pour accélérer les actifs productifs.',
  },
  {
    id: 'phase_4',
    number: 4,
    title: 'Phase 4 — Le modèle complet est vécu',
    shortLabel: 'Phase 4 · Mois 37+',
    monthsLabel: 'À partir du mois 37',
    minMonth: 37,
    maxMonth: null,
    dimePercent: 10,
    resteSplits: {
      essentielles: 40,
      epargne: 20,
      investissement: 20,
      loisirs: 20,
    },
    objectiveNote: 'Modèle complet atteint : 10 % dîme non négociable puis 40 / 20 / 20 / 20 sur le reste.',
  },
];

export const ENVELOPES: EnvelopeMeta[] = [
  {
    key: 'dime',
    label: 'Dîmes',
    shortLabel: 'Dîmes',
    ruleDescription: '10 % du revenu brut (non négociable)',
    grossPercent: 10,
    details: 'Prélèvement prioritaire et non négociable sur chaque entrée brute',
    accentHex: '#0F6B4E',
    surfaceClass: 'bg-[#EEF6F2] text-[#0F6B4E]',
  },
  {
    key: 'essentielles',
    label: 'Dépenses essentielles',
    shortLabel: 'Essentielles',
    ruleDescription: '70 % du reste (63 % du brut)',
    grossPercent: 63,
    details: 'Logement, alimentation, transport, santé, scolarité, garde, factures, impôts',
    accentHex: '#1F4E5F',
    surfaceClass: 'bg-[#EEF4F6] text-[#1F4E5F]',
  },
  {
    key: 'epargne',
    label: 'Épargne',
    shortLabel: 'Épargne',
    ruleDescription: '20 % du reste (18 % du brut)',
    grossPercent: 18,
    details: 'Matelas de sécurité et réserve de trésorerie',
    accentHex: '#2E6F40',
    surfaceClass: 'bg-[#EFF5EF] text-[#2E6F40]',
  },
  {
    key: 'investissement',
    label: 'Investissement',
    shortLabel: 'Investissement',
    ruleDescription: '5 % du reste (4,5 % du brut)',
    grossPercent: 4.5,
    details: 'Outils, stock, formation et actifs productifs',
    accentHex: '#8C621B',
    surfaceClass: 'bg-[#F8F3E8] text-[#8C621B]',
  },
  {
    key: 'loisirs',
    label: 'Plaisir, dons et vacances',
    shortLabel: 'Plaisir & Dons',
    ruleDescription: '5 % du reste (4,5 % du brut)',
    grossPercent: 4.5,
    details: 'Détente, générosité libre et repos familial',
    accentHex: '#5C5470',
    surfaceClass: 'bg-[#F3F1F6] text-[#5C5470]',
  },
];

export function createDefaultEnvelopeStatuses(): EnvelopeStatuses {
  return {
    dime: 'en_attente',
    essentielles: 'en_attente',
    epargne: 'en_attente',
    investissement: 'en_attente',
    loisirs: 'en_attente',
  };
}

export function getIncomeEnvelopeStatus(
  income: IncomeEntry,
  key: EnvelopeKey,
): EnvelopeExecutionStatus {
  return income.envelopeStatuses?.[key] ?? 'en_attente';
}

/**
 * Calcule le dimanche suivant la date saisie (YYYY-MM-DD).
 * Ex: mardi 2026-12-08 -> dimanche 2026-12-13.
 * Si saisi un dimanche, le dimanche suivant est à +7 jours.
 */
export function getFollowingSundayIso(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 = Dimanche
  const daysToAdd = dayOfWeek === 0 ? 7 : 7 - dayOfWeek;
  dt.setUTCDate(dt.getUTCDate() + daysToAdd);
  return dt.toISOString().slice(0, 10);
}

export function toLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalTodayIso(): string {
  return toLocalIsoDate(new Date());
}

export function getDefaultAllocationPlan(todayIso: string = getLocalTodayIso()): AllocationPlanConfig {
  return {
    mode: 'recovery',
    recoveryStartDate: todayIso,
    phaseSelection: 'auto',
  };
}

/**
 * Retourne le mois courant du plan de redressement (1-indexé : Mois 1, Mois 2, ...).
 */
export function getElapsedPlanMonth(
  recoveryStartDate: string,
  referenceDateIso: string = getLocalTodayIso(),
): number {
  const [sy, sm, sd] = recoveryStartDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.split('-').map(Number);
  if (!sy || !sm || !sd || !ry || !rm || !rd) return 1;
  const monthDiff = (ry - sy) * 12 + (rm - sm) + (rd >= sd ? 1 : 0);
  return Math.max(1, monthDiff);
}

export function resolveRecoveryPhase(
  planConfig?: AllocationPlanConfig | null,
  referenceDateIso: string = getLocalTodayIso(),
): { phase: RecoveryPhaseMeta; elapsedMonth: number; isManualOverride: boolean } {
  const safePlan = planConfig ?? getDefaultAllocationPlan(referenceDateIso);
  const elapsedMonth = getElapsedPlanMonth(safePlan.recoveryStartDate, referenceDateIso);

  if (safePlan.phaseSelection !== 'auto') {
    const manual = RECOVERY_PHASES.find((p) => p.id === safePlan.phaseSelection);
    if (manual) {
      return { phase: manual, elapsedMonth, isManualOverride: true };
    }
  }

  const autoPhase =
    RECOVERY_PHASES.find(
      (p) => elapsedMonth >= p.minMonth && (p.maxMonth === null || elapsedMonth <= p.maxMonth),
    ) ?? RECOVERY_PHASES[0];

  return { phase: autoPhase, elapsedMonth, isManualOverride: false };
}

export interface ActivePlanDetails {
  mode: 'recovery' | 'standard';
  dimePercent: number;
  restePercent: number;
  resteSplits: {
    essentielles: number;
    epargne: number;
    investissement: number;
    loisirs: number;
  };
  essentialGrossRatio: number;
  label: string;
  formulaSummary: string;
  activePhase: RecoveryPhaseMeta | null;
  elapsedMonth: number;
  isManualOverride: boolean;
  envelopes: EnvelopeMeta[];
}

function roundPercentOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

export function formatPercentFr(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

export function getActivePlanDetails(
  planConfig?: AllocationPlanConfig | null,
  referenceDateIso: string = getLocalTodayIso(),
): ActivePlanDetails {
  const safePlan = planConfig ?? getDefaultAllocationPlan(referenceDateIso);

  if (safePlan.mode === 'standard') {
    const dimePercent = 20;
    const restePercent = 80;
    const resteSplits = { essentielles: 40, epargne: 20, investissement: 20, loisirs: 20 };
    const envelopes: EnvelopeMeta[] = [
      {
        ...ENVELOPES[0],
        ruleDescription: '20 % du revenu brut (prélevés en premier)',
        grossPercent: 20,
        details: 'Prélèvement prioritaire sur chaque entrée brute',
      },
      {
        ...ENVELOPES[1],
        ruleDescription: '40 % du reste (32 % du brut)',
        grossPercent: 32,
      },
      {
        ...ENVELOPES[2],
        ruleDescription: '20 % du reste (16 % du brut)',
        grossPercent: 16,
      },
      {
        ...ENVELOPES[3],
        ruleDescription: '20 % du reste (16 % du brut)',
        grossPercent: 16,
      },
      {
        ...ENVELOPES[4],
        label: 'Loisirs, dons et vacances',
        shortLabel: 'Loisirs & dons',
        ruleDescription: '20 % du reste (16 % du brut)',
        grossPercent: 16,
      },
    ];
    return {
      mode: 'standard',
      dimePercent,
      restePercent,
      resteSplits,
      essentialGrossRatio: 0.32,
      label: 'Modèle Classique AIRAIN',
      formulaSummary: '20 % brut puis 40 / 20 / 20 / 20',
      activePhase: null,
      elapsedMonth: 1,
      isManualOverride: false,
      envelopes,
    };
  }

  const { phase, elapsedMonth, isManualOverride } = resolveRecoveryPhase(safePlan, referenceDateIso);
  const dimePercent = phase.dimePercent; // 10 % non négociable
  const restePercent = 100 - dimePercent; // 90 %
  const { essentielles, epargne, investissement, loisirs } = phase.resteSplits;

  const grossEssen = roundPercentOneDecimal((restePercent * essentielles) / 100);
  const grossEpargne = roundPercentOneDecimal((restePercent * epargne) / 100);
  const grossInvest = roundPercentOneDecimal((restePercent * investissement) / 100);
  const grossLoisirs = roundPercentOneDecimal((restePercent * loisirs) / 100);

  const envelopes: EnvelopeMeta[] = [
    {
      ...ENVELOPES[0],
      ruleDescription: `${dimePercent} % du revenu brut (non négociable)`,
      grossPercent: dimePercent,
      details: 'La dîme revient à 10 % et reste non négociable sur chaque entrée brute',
    },
    {
      ...ENVELOPES[1],
      ruleDescription: `${essentielles} % du reste (${formatPercentFr(grossEssen)} % du brut)`,
      grossPercent: grossEssen,
    },
    {
      ...ENVELOPES[2],
      ruleDescription: `${epargne} % du reste (${formatPercentFr(grossEpargne)} % du brut)`,
      grossPercent: grossEpargne,
    },
    {
      ...ENVELOPES[3],
      ruleDescription: `${investissement} % du reste (${formatPercentFr(grossInvest)} % du brut)`,
      grossPercent: grossInvest,
    },
    {
      ...ENVELOPES[4],
      label: 'Plaisir, dons et vacances',
      shortLabel: 'Plaisir & Dons',
      ruleDescription: `${loisirs} % du reste (${formatPercentFr(grossLoisirs)} % du brut)`,
      grossPercent: grossLoisirs,
    },
  ];

  return {
    mode: 'recovery',
    dimePercent,
    restePercent,
    resteSplits: phase.resteSplits,
    essentialGrossRatio: (restePercent * essentielles) / 10000,
    label: phase.title,
    formulaSummary: `10 % dîme puis ${essentielles} / ${epargne} / ${investissement} / ${loisirs}`,
    activePhase: phase,
    elapsedMonth,
    isManualOverride,
    envelopes,
  };
}

/**
 * Une dîme non exécutée ("en_attente") devient "en_retard" dès que le dimanche suivant est passé.
 */
export function isTitheOverdue(income: IncomeEntry, referenceDateIso?: string): boolean {
  if (getIncomeEnvelopeStatus(income, 'dime') === 'effectue') {
    return false;
  }
  const todayIso = referenceDateIso ?? getLocalTodayIso();
  const dueSunday = getFollowingSundayIso(income.date);
  return todayIso > dueSunday;
}

/**
 * Formule déterministe AIRAIN selon le plan actif :
 * - Plan de redressement (dîme 10 % non négociable + Phases 1 à 4 : 70/20/5/5 -> 60/20/10/10 -> 50/20/15/15 -> 40/20/20/20)
 * - ou Modèle Classique (dîme 20 % + 40/20/20/20).
 */
export function calculateAllocation(
  grossAmount: number,
  planConfig?: AllocationPlanConfig | null,
  referenceDateIso?: string,
): EnvelopeAllocation {
  const safeGross = Math.max(0, Math.round(grossAmount));
  const active = getActivePlanDetails(planConfig, referenceDateIso);
  const dime = Math.round((safeGross * active.dimePercent) / 100);
  const reste = safeGross - dime;

  const essentielles = Math.round((reste * active.resteSplits.essentielles) / 100);
  const epargne = Math.round((reste * active.resteSplits.epargne) / 100);
  const investissement = Math.round((reste * active.resteSplits.investissement) / 100);
  const loisirs = reste - essentielles - epargne - investissement;

  return {
    dime,
    essentielles,
    epargne,
    investissement,
    loisirs,
  };
}

export function formatFCFA(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('fr-FR')} FCFA`;
}

export function formatShortFCFA(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('fr-FR')} F`;
}

export function sumMonthlyCharges(charges: MonthlyFixedCharges): number {
  return (
    charges.logement +
    charges.alimentation +
    charges.transport +
    charges.sante +
    charges.scolarite +
    charges.garde +
    charges.factures +
    charges.impots
  );
}

export type EnvelopeGlobalExecutionState = 'effectue' | 'en_attente' | 'en_retard';

export interface EnvelopeSummary {
  key: EnvelopeKey;
  allocated: number;
  spent: number;
  remaining: number;
  isOverspent: boolean;
  overspentBy: number;
  usagePercent: number;
  executedAmount: number;
  pendingAmount: number;
  overdueAmount: number;
  overdueCount: number;
  pendingCount: number;
  executionState: EnvelopeGlobalExecutionState;
}

export function summarizeEnvelopes(
  incomes: IncomeEntry[],
  expenses: ExpenseEntry[],
  referenceDateIso?: string,
): Record<EnvelopeKey, EnvelopeSummary> {
  const todayIso = referenceDateIso ?? getLocalTodayIso();

  const allocatedTotals: EnvelopeAllocation = {
    dime: 0,
    essentielles: 0,
    epargne: 0,
    investissement: 0,
    loisirs: 0,
  };

  const executedTotals: EnvelopeAllocation = {
    dime: 0,
    essentielles: 0,
    epargne: 0,
    investissement: 0,
    loisirs: 0,
  };

  const pendingTotals: EnvelopeAllocation = {
    dime: 0,
    essentielles: 0,
    epargne: 0,
    investissement: 0,
    loisirs: 0,
  };

  const pendingCounts: Record<EnvelopeKey, number> = {
    dime: 0,
    essentielles: 0,
    epargne: 0,
    investissement: 0,
    loisirs: 0,
  };

  let overdueDimeAmount = 0;
  let overdueDimeCount = 0;

  for (const inc of incomes) {
    for (const env of ENVELOPES) {
      const amt = inc.allocation[env.key];
      allocatedTotals[env.key] += amt;
      const status = getIncomeEnvelopeStatus(inc, env.key);
      if (status === 'effectue') {
        executedTotals[env.key] += amt;
      } else {
        pendingTotals[env.key] += amt;
        pendingCounts[env.key] += 1;
        if (env.key === 'dime' && isTitheOverdue(inc, todayIso)) {
          overdueDimeAmount += amt;
          overdueDimeCount += 1;
        }
      }
    }
  }

  const spentTotals: EnvelopeAllocation = {
    dime: 0,
    essentielles: 0,
    epargne: 0,
    investissement: 0,
    loisirs: 0,
  };

  for (const exp of expenses) {
    spentTotals[exp.envelope] += exp.amount;
  }

  const result = {} as Record<EnvelopeKey, EnvelopeSummary>;
  for (const env of ENVELOPES) {
    const allocated = allocatedTotals[env.key];
    const spent = spentTotals[env.key];
    const remaining = allocated - spent;
    const isOverspent = spent > allocated;
    const overspentBy = isOverspent ? spent - allocated : 0;
    const usagePercent = allocated > 0 ? Math.round((spent / allocated) * 100) : spent > 0 ? 100 : 0;

    const overdueAmount = env.key === 'dime' ? overdueDimeAmount : 0;
    const overdueCount = env.key === 'dime' ? overdueDimeCount : 0;
    const pendingCount = pendingCounts[env.key];

    let executionState: EnvelopeGlobalExecutionState = 'effectue';
    if (overdueCount > 0) {
      executionState = 'en_retard';
    } else if (pendingCount > 0 || incomes.length === 0) {
      executionState = 'en_attente';
    }

    result[env.key] = {
      key: env.key,
      allocated,
      spent,
      remaining,
      isOverspent,
      overspentBy,
      usagePercent,
      executedAmount: executedTotals[env.key],
      pendingAmount: pendingTotals[env.key],
      overdueAmount,
      overdueCount,
      pendingCount,
      executionState,
    };
  }

  return result;
}

export interface IncomeSourceSummary {
  key: string;
  label: string;
  totalAmount: number;
  count: number;
  averageAmount: number;
  sharePercent: number;
  lastDate: string;
  isCustomOnly: boolean;
}

/**
 * Regroupe les entrées de revenus par source (insensible à la casse), inclut les
 * sources personnalisées sans entrée à 0 F, et classe par montant total décroissant.
 */
export function summarizeIncomeSources(
  incomes: IncomeEntry[],
  customSources: string[] = [],
): IncomeSourceSummary[] {
  const totalGross = incomes.reduce((acc, inc) => acc + inc.amount, 0);
  const grouped = new Map<
    string,
    { label: string; totalAmount: number; count: number; lastDate: string; isCustomOnly: boolean }
  >();

  for (const inc of incomes) {
    const cleanLabel = inc.source.trim() || 'Autre';
    const key = cleanLabel.toLowerCase();
    const prev = grouped.get(key);
    if (!prev) {
      grouped.set(key, {
        label: cleanLabel,
        totalAmount: inc.amount,
        count: 1,
        lastDate: inc.date,
        isCustomOnly: false,
      });
    } else {
      prev.totalAmount += inc.amount;
      prev.count += 1;
      if (inc.date > prev.lastDate) {
        prev.lastDate = inc.date;
      }
    }
  }

  for (const rawCustom of customSources) {
    const clean = rawCustom.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!grouped.has(key)) {
      grouped.set(key, {
        label: clean,
        totalAmount: 0,
        count: 0,
        lastDate: '',
        isCustomOnly: true,
      });
    }
  }

  return Array.from(grouped.entries())
    .map(([key, item]) => ({
      key,
      label: item.label,
      totalAmount: item.totalAmount,
      count: item.count,
      averageAmount: item.count > 0 ? Math.round(item.totalAmount / item.count) : 0,
      sharePercent: totalGross > 0 ? Math.round((item.totalAmount / totalGross) * 1000) / 10 : 0,
      lastDate: item.lastDate,
      isCustomOnly: item.isCustomOnly,
    }))
    .sort((a, b) => {
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label, 'fr');
    });
}

