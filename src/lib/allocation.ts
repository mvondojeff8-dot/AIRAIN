import {
  EnvelopeAllocation,
  EnvelopeExecutionStatus,
  EnvelopeKey,
  EnvelopeStatuses,
  ExpenseEntry,
  IncomeEntry,
  MonthlyFixedCharges,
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

export const ENVELOPES: EnvelopeMeta[] = [
  {
    key: 'dime',
    label: 'Dîmes',
    shortLabel: 'Dîmes',
    ruleDescription: '20 % du revenu brut (prélevés en premier)',
    grossPercent: 20,
    details: 'Prélèvement prioritaire sur chaque entrée brute',
    accentHex: '#0F6B4E',
    surfaceClass: 'bg-[#EEF6F2] text-[#0F6B4E]',
  },
  {
    key: 'essentielles',
    label: 'Dépenses essentielles',
    shortLabel: 'Essentielles',
    ruleDescription: '40 % du reste (32 % du brut)',
    grossPercent: 32,
    details: 'Logement, alimentation, transport, santé, scolarité, garde, factures, impôts',
    accentHex: '#1F4E5F',
    surfaceClass: 'bg-[#EEF4F6] text-[#1F4E5F]',
  },
  {
    key: 'epargne',
    label: 'Épargne',
    shortLabel: 'Épargne',
    ruleDescription: '20 % du reste (16 % du brut)',
    grossPercent: 16,
    details: 'Matelas de sécurité et réserve de trésorerie',
    accentHex: '#2E6F40',
    surfaceClass: 'bg-[#EFF5EF] text-[#2E6F40]',
  },
  {
    key: 'investissement',
    label: 'Investissement',
    shortLabel: 'Investissement',
    ruleDescription: '20 % du reste (16 % du brut)',
    grossPercent: 16,
    details: 'Outils, stock, formation et actifs productifs',
    accentHex: '#8C621B',
    surfaceClass: 'bg-[#F8F3E8] text-[#8C621B]',
  },
  {
    key: 'loisirs',
    label: 'Loisirs, dons et vacances',
    shortLabel: 'Loisirs & dons',
    ruleDescription: '20 % du reste (16 % du brut)',
    grossPercent: 16,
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
 * Formule déterministe AIRAIN :
 * 1) 20 % du revenu brut -> Dîmes
 * 2) Sur le reste (80 %) : 40 % essentielles, 20 % épargne, 20 % investissement, 20 % loisirs/dons/vacances.
 * Test de contrôle : 100 000 F -> 20 000 / 32 000 / 16 000 / 16 000 / 16 000.
 */
export function calculateAllocation(grossAmount: number): EnvelopeAllocation {
  const safeGross = Math.max(0, Math.round(grossAmount));
  const dime = Math.round(safeGross * 0.2);
  const reste = safeGross - dime;

  const essentielles = Math.round(reste * 0.4);
  const epargne = Math.round(reste * 0.2);
  const investissement = Math.round(reste * 0.2);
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

