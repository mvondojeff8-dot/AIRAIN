import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  calculateAllocation,
  formatFCFA,
  formatPercentFr,
  formatShortFCFA,
  getActivePlanDetails,
  getFollowingSundayIso,
  getIncomeEnvelopeStatus,
  getLocalTodayIso,
  isTitheOverdue,
  summarizeEnvelopes,
} from '../lib/allocation';
import {
  AllocationPlanConfig,
  EnvelopeExecutionStatus,
  EnvelopeKey,
  ExpenseEntry,
  IncomeEntry,
} from '../lib/types';
import { IncomeSourcesPanel } from './IncomeSourcesPanel';
import { RecoveryPlanCard } from './RecoveryPlanCard';

interface AllocationViewProps {
  incomes: IncomeEntry[];
  expenses: ExpenseEntry[];
  customSources?: string[];
  allocationPlan: AllocationPlanConfig;
  onUpdateAllocationPlan: (nextPlan: AllocationPlanConfig) => void;
  onAddIncome: (payload: { amount: number; date: string; source: string; note?: string }) => void;
  onDeleteIncome: (id: string) => void;
  onAddExpense: (payload: { amount: number; envelope: EnvelopeKey; date: string; label: string }) => void;
  onDeleteExpense: (id: string) => void;
  onToggleIncomeEnvelopeStatus: (incomeId: string, envelope: EnvelopeKey) => void;
  onSetAllEnvelopeStatus: (envelope: EnvelopeKey, nextStatus: EnvelopeExecutionStatus) => void;
  onAddCustomSource: (label: string) => void;
  onRemoveCustomSource: (label: string) => void;
}

const QUICK_AMOUNTS = [10000, 25000, 50000, 100000];
const SOURCE_PRESETS = ['Prestation client', 'Vente boutique', 'Commission', 'Livraison', 'Honoraires'];

export const AllocationView: React.FC<AllocationViewProps> = ({
  incomes,
  expenses,
  customSources = [],
  allocationPlan,
  onUpdateAllocationPlan,
  onAddIncome,
  onDeleteIncome,
  onAddExpense,
  onDeleteExpense,
  onToggleIncomeEnvelopeStatus,
  onSetAllEnvelopeStatus,
  onAddCustomSource,
  onRemoveCustomSource,
}) => {
  const today = getLocalTodayIso();
  const activePlan = useMemo(
    () => getActivePlanDetails(allocationPlan, today),
    [allocationPlan, today],
  );
  const planEnvelopes = activePlan.envelopes;

  // Saisie express revenu (<10s)
  const [drawerMode, setDrawerMode] = useState<'none' | 'income' | 'expense'>('none');
  const [incomeAmountRaw, setIncomeAmountRaw] = useState<string>('');
  const [incomeDate, setIncomeDate] = useState<string>(today);
  const [incomeSource, setIncomeSource] = useState<string>('Prestation client');
  const [incomeNote, setIncomeNote] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Saisie facultative dépense
  const [expenseAmountRaw, setExpenseAmountRaw] = useState<string>('');
  const [expenseEnvelope, setExpenseEnvelope] = useState<EnvelopeKey>('essentielles');
  const [expenseDate, setExpenseDate] = useState<string>(today);
  const [expenseLabel, setExpenseLabel] = useState<string>('');

  // Filtre journal
  const [journalFilter, setJournalFilter] = useState<'tous' | 'revenus' | 'depenses'>('tous');
  const [selectedSourceKey, setSelectedSourceKey] = useState<string | null>(null);

  const recentSources = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of [...customSources, ...SOURCE_PRESETS]) {
      const clean = s.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    for (const inc of incomes.slice(0, 8)) {
      const clean = inc.source.trim();
      if (clean && !map.has(clean.toLowerCase())) {
        map.set(clean.toLowerCase(), clean);
      }
    }
    return Array.from(map.values()).slice(0, 10);
  }, [incomes, customSources]);

  const parsedIncomeAmount = Math.max(0, parseInt(incomeAmountRaw.replace(/\D/g, ''), 10) || 0);
  const previewAllocation = useMemo(
    () => calculateAllocation(parsedIncomeAmount, allocationPlan, today),
    [parsedIncomeAmount, allocationPlan, today],
  );
  const controlSampleAllocation = useMemo(
    () => calculateAllocation(100000, allocationPlan, today),
    [allocationPlan, today],
  );

  const envelopeSummary = useMemo(
    () => summarizeEnvelopes(incomes, expenses, today),
    [incomes, expenses, today],
  );

  const totalGross = useMemo(
    () => incomes.reduce((acc, item) => acc + item.amount, 0),
    [incomes],
  );
  const totalSpent = useMemo(
    () => expenses.reduce((acc, item) => acc + item.amount, 0),
    [expenses],
  );
  const overspentEnvelopes = useMemo(
    () => planEnvelopes.filter((env) => envelopeSummary[env.key].isOverspent),
    [planEnvelopes, envelopeSummary],
  );

  const overdueTithes = envelopeSummary.dime.overdueCount;
  const overdueTitheAmount = envelopeSummary.dime.overdueAmount;

  const effectiveSelectedSourceKey = useMemo(() => {
    if (!selectedSourceKey) return null;
    const stillExists = incomes.some(
      (inc) => (inc.source.trim() || 'Autre').toLowerCase() === selectedSourceKey,
    );
    return stillExists ? selectedSourceKey : null;
  }, [incomes, selectedSourceKey]);

  const combinedJournal = useMemo(() => {
    const items: Array<
      | {
          kind: 'income';
          id: string;
          date: string;
          title: string;
          subtitle: string;
          amount: number;
          createdAtIso: string;
          income: IncomeEntry;
        }
      | {
          kind: 'expense';
          id: string;
          date: string;
          title: string;
          subtitle: string;
          amount: number;
          createdAtIso: string;
        }
    > = [];

    if (journalFilter !== 'depenses') {
      for (const inc of incomes) {
        const sourceKey = (inc.source.trim() || 'Autre').toLowerCase();
        if (effectiveSelectedSourceKey && sourceKey !== effectiveSelectedSourceKey) continue;
        items.push({
          kind: 'income',
          id: inc.id,
          date: inc.date,
          title: inc.source,
          subtitle: inc.note
            ? inc.note
            : `Dîme ${formatShortFCFA(inc.allocation.dime)} · Essentielles ${formatShortFCFA(inc.allocation.essentielles)}`,
          amount: inc.amount,
          createdAtIso: inc.createdAtIso,
          income: inc,
        });
      }
    }

    if (journalFilter !== 'revenus' && !effectiveSelectedSourceKey) {
      for (const exp of expenses) {
        const meta = planEnvelopes.find((e) => e.key === exp.envelope);
        items.push({
          kind: 'expense',
          id: exp.id,
          date: exp.date,
          title: exp.label,
          subtitle: meta ? meta.label : exp.envelope,
          amount: exp.amount,
          createdAtIso: exp.createdAtIso,
        });
      }
    }

    return items.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.createdAtIso.localeCompare(a.createdAtIso);
    });
  }, [incomes, expenses, journalFilter, effectiveSelectedSourceKey, planEnvelopes]);

  const showToast = (msg: string) => {
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3200);
  };

  const handleSubmitIncome = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedIncomeAmount <= 0) return;
    onAddIncome({
      amount: parsedIncomeAmount,
      date: incomeDate || today,
      source: incomeSource.trim() || 'Revenu',
      note: incomeNote.trim() || undefined,
    });
    setIncomeAmountRaw('');
    setIncomeNote('');
    setDrawerMode('none');
    showToast(`Revenu de ${formatFCFA(parsedIncomeAmount)} réparti dans les 5 enveloppes.`);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedExp = Math.max(0, parseInt(expenseAmountRaw.replace(/\D/g, ''), 10) || 0);
    if (parsedExp <= 0) return;
    onAddExpense({
      amount: parsedExp,
      envelope: expenseEnvelope,
      date: expenseDate || today,
      label: expenseLabel.trim() || 'Dépense',
    });
    setExpenseAmountRaw('');
    setExpenseLabel('');
    setDrawerMode('none');
    showToast(`Dépense de ${formatFCFA(parsedExp)} enregistrée.`);
  };

  return (
    <div className="space-y-6">
      {/* En-tête synthétique & actions rapides */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#5A6058]">
              Total des entrées réparties · {activePlan.label} ({activePlan.formulaSummary})
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#171B18] font-mono tabular-nums">
              {formatFCFA(totalGross)}
            </h1>
            <p className="text-sm text-[#5A6058] tabular-nums">
              Dépenses facultatives saisies : <span className="font-semibold text-[#171B18]">{formatFCFA(totalSpent)}</span>
              {' · '}
              Solde cumulé disponible : <span className="font-semibold text-[#0E5F44]">{formatFCFA(totalGross - totalSpent)}</span>
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setDrawerMode(drawerMode === 'income' ? 'none' : 'income')}
              className="flex-1 sm:flex-initial min-h-[48px] px-5 py-3 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0A4833] active:scale-[0.99] transition-all whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Nouveau revenu
            </button>
            <button
              type="button"
              onClick={() => setDrawerMode(drawerMode === 'expense' ? 'none' : 'expense')}
              className="flex-1 sm:flex-initial min-h-[48px] px-5 py-3 rounded-xl bg-[#FAF7F0] border border-[#E5DEC9] text-[#171B18] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#F3EFE6] active:scale-[0.99] transition-all whitespace-nowrap"
            >
              <Minus className="w-4 h-4 text-[#5A6058]" />
              Saisir une dépense
            </button>
          </div>
        </div>

        {/* Alertes Dîmes en retard / Dépassement / Test de contrôle */}
        <div className="lg:col-span-5 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          {overdueTithes > 0 || overspentEnvelopes.length > 0 ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-[#B42318]">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h2 className="text-sm font-bold">Vigilance prioritaire</h2>
              </div>

              {overdueTithes > 0 && (
                <div className="text-xs bg-[#FEF3F2] border border-[#B42318]/30 rounded-xl px-3.5 py-2.5 text-[#7A271A] space-y-1">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span>Dîmes en retard ({overdueTithes})</span>
                    <span className="font-mono tabular-nums">{formatFCFA(overdueTitheAmount)}</span>
                  </div>
                  <p className="text-[11px]">
                    Le dimanche suivant est passé sans exécution (ce n’est pas bon). Régularisez ou marquez comme effectué ci-dessous.
                  </p>
                </div>
              )}

              {overspentEnvelopes.length > 0 && (
                <ul className="space-y-2">
                  {overspentEnvelopes.map((env) => {
                    const sum = envelopeSummary[env.key];
                    return (
                      <li
                        key={env.key}
                        className="text-xs bg-[#FEF3F2] border border-[#B42318]/20 rounded-xl px-3 py-2.5 text-[#7A271A] flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold">{env.label}</span>
                        <span className="font-mono tabular-nums font-bold">
                          Dépassement de {formatFCFA(sum.overspentBy)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#0E5F44]">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <h2 className="text-sm font-bold">Discipline des enveloppes respectée</h2>
              </div>
              <p className="text-xs text-[#5A6058] leading-relaxed">
                Aucune dîme en retard et aucun dépassement. Exemple de contrôle pour <span className="font-mono font-semibold text-[#171B18]">100 000 F</span> :
              </p>
              <div className="grid grid-cols-5 gap-1.5 pt-1 text-center">
                {planEnvelopes.map((env) => (
                  <div key={env.key} className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-lg py-1.5 px-1">
                    <div className="text-[10px] text-[#5A6058] truncate">{env.shortLabel}</div>
                    <div className="text-[11px] font-mono font-semibold text-[#171B18] tabular-nums">
                      {controlSampleAllocation[env.key].toLocaleString('fr-FR')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-[11px] text-[#5A6058] border-t border-[#E5DEC9] pt-3">
            Chaque enveloppe suit son état (<span className="font-semibold text-[#171B18]">Effectué</span> ou <span className="font-semibold text-[#171B18]">En attente</span>). La dîme passe <span className="font-semibold text-[#B42318]">En retard</span> dès le lundi suivant si elle n’est pas exécutée.
          </p>
        </div>
      </section>

      <RecoveryPlanCard
        planConfig={allocationPlan}
        activePlan={activePlan}
        onUpdatePlan={(next) => {
          onUpdateAllocationPlan(next);
          showToast(
            next.mode === 'recovery'
              ? 'Plan de redressement mis à jour.'
              : 'Modèle Classique (20 %) activé.',
          );
        }}
      />

      {feedbackMsg && (
        <div
          role="status"
          className="bg-[#EDF5F1] border border-[#0E5F44]/25 text-[#0E5F44] rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between gap-3"
        >
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="p-1 rounded-lg hover:bg-[#0E5F44]/10"
            aria-label="Fermer la notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tiroir Saisie Express Revenu (< 10 secondes) */}
      {drawerMode === 'income' && (
        <section className="bg-white border border-[#0E5F44]/40 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#171B18]">Saisie express d’un revenu</h2>
              <p className="text-xs text-[#5A6058]">
                {activePlan.dimePercent} % de dîmes sont prélevés sur le brut ; les {activePlan.restePercent} % restants sont ventilés en {activePlan.resteSplits.essentielles} / {activePlan.resteSplits.epargne} / {activePlan.resteSplits.investissement} / {activePlan.resteSplits.loisirs}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerMode('none')}
              aria-label="Fermer la saisie"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5A6058] hover:bg-[#FAF7F0]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmitIncome} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-2">
                <label htmlFor="income-amount" className="block text-xs font-semibold text-[#171B18]">
                  Montant brut reçu (FCFA)
                </label>
                <div className="relative">
                  <input
                    id="income-amount"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    placeholder="Ex : 100 000"
                    value={incomeAmountRaw}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      setIncomeAmountRaw(digits ? Number(digits).toLocaleString('fr-FR') : '');
                    }}
                    className="w-full min-h-[52px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-4 pr-16 text-xl font-bold font-mono tabular-nums text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#5A6058]">
                    FCFA
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {QUICK_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        const next = parsedIncomeAmount + amt;
                        setIncomeAmountRaw(next.toLocaleString('fr-FR'));
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5DEC9] bg-[#FAF7F0] text-xs font-mono font-semibold text-[#171B18] hover:border-[#0E5F44] hover:text-[#0E5F44] transition-colors"
                    >
                      +{amt.toLocaleString('fr-FR')} F
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIncomeAmountRaw((100000).toLocaleString('fr-FR'))}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-dashed border-[#0E5F44]/40 text-xs font-medium text-[#0E5F44] hover:bg-[#EDF5F1] transition-colors"
                  >
                    Tester 100 000 F
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="income-date" className="block text-xs font-semibold text-[#171B18]">
                  Date de l’entrée
                </label>
                <input
                  id="income-date"
                  type="date"
                  value={incomeDate}
                  onChange={(e) => setIncomeDate(e.target.value)}
                  className="w-full min-h-[52px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm font-medium text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
                <p className="text-[11px] text-[#5A6058]">
                  Échéance dîme : dim. {getFollowingSundayIso(incomeDate || today)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="income-source" className="block text-xs font-semibold text-[#171B18]">
                  Source du revenu
                </label>
                <input
                  id="income-source"
                  type="text"
                  maxLength={100}
                  value={incomeSource}
                  onChange={(e) => setIncomeSource(e.target.value)}
                  placeholder="Ex : Prestation client, Vente..."
                  className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {recentSources.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setIncomeSource(src)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                        incomeSource === src
                          ? 'bg-[#0E5F44] text-white'
                          : 'bg-[#FAF7F0] border border-[#E5DEC9] text-[#5A6058] hover:text-[#171B18]'
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="income-note" className="block text-xs font-semibold text-[#171B18]">
                  Note (facultatif)
                </label>
                <input
                  id="income-note"
                  type="text"
                  maxLength={300}
                  value={incomeNote}
                  onChange={(e) => setIncomeNote(e.target.value)}
                  placeholder="Client, facture ou précision utile..."
                  className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
              </div>
            </div>

            {/* Prévisualisation en temps réel de la répartition */}
            <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#171B18]">Aperçu immédiat de la répartition</span>
                <span className="font-mono tabular-nums text-[#5A6058]">
                  Reste après dîmes : {formatFCFA(Math.max(0, parsedIncomeAmount - previewAllocation.dime))}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {planEnvelopes.map((env) => (
                  <div key={env.key} className="bg-white border border-[#E5DEC9] rounded-xl p-2.5">
                    <div className="text-[11px] font-medium text-[#5A6058] truncate">{env.shortLabel}</div>
                    <div className="text-sm font-bold font-mono tabular-nums text-[#171B18] mt-0.5">
                      {formatShortFCFA(previewAllocation[env.key])}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDrawerMode('none')}
                className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#E5DEC9] text-sm font-semibold text-[#5A6058] hover:text-[#171B18]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={parsedIncomeAmount <= 0}
                className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold hover:bg-[#0A4833] disabled:opacity-40 transition-colors"
              >
                Enregistrer &amp; Répartir
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tiroir Saisie Dépense Facultative */}
      {drawerMode === 'expense' && (
        <section className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#171B18]">Saisir une dépense (facultatif)</h2>
              <p className="text-xs text-[#5A6058]">
                Rattachez la dépense à une enveloppe pour suivre vos écarts réels.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerMode('none')}
              aria-label="Fermer la saisie"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5A6058] hover:bg-[#FAF7F0]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmitExpense} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label htmlFor="expense-amount" className="block text-xs font-semibold text-[#171B18]">
                  Montant dépensé (FCFA)
                </label>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  placeholder="Ex : 15 000"
                  value={expenseAmountRaw}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setExpenseAmountRaw(digits ? Number(digits).toLocaleString('fr-FR') : '');
                  }}
                  className="w-full min-h-[48px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-4 text-lg font-bold font-mono tabular-nums text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="expense-label" className="block text-xs font-semibold text-[#171B18]">
                  Libellé
                </label>
                <input
                  id="expense-label"
                  type="text"
                  maxLength={120}
                  value={expenseLabel}
                  onChange={(e) => setExpenseLabel(e.target.value)}
                  placeholder="Ex : Loyer, Marché, ENEO, Scolarité..."
                  className="w-full min-h-[48px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="expense-date" className="block text-xs font-semibold text-[#171B18]">
                  Date
                </label>
                <input
                  id="expense-date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  className="w-full min-h-[48px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm font-medium text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#171B18]">Enveloppe concernée</span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {planEnvelopes.map((env) => (
                  <button
                    key={env.key}
                    type="button"
                    onClick={() => setExpenseEnvelope(env.key)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors ${
                      expenseEnvelope === env.key
                        ? 'bg-[#0E5F44] text-white border-[#0E5F44]'
                        : 'bg-[#FAF7F0] text-[#171B18] border-[#E5DEC9] hover:border-[#0E5F44]/50'
                    }`}
                  >
                    {env.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setDrawerMode('none')}
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#E5DEC9] text-sm font-semibold text-[#5A6058]"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={(parseInt(expenseAmountRaw.replace(/\D/g, ''), 10) || 0) <= 0}
                className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#171B18] text-white text-sm font-semibold hover:bg-[#2A302C] disabled:opacity-40 transition-colors"
              >
                Enregistrer la dépense
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Grille des 5 Enveloppes avec État d'exécution */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-bold text-[#171B18]">Vos 5 enveloppes</h2>
          <span className="text-xs text-[#5A6058]">
            Suivi d’exécution : Effectué, En attente ou En retard
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {planEnvelopes.map((env) => {
            const sum = envelopeSummary[env.key];
            const progressWidth = Math.min(100, sum.usagePercent);
            const hasIncomes = incomes.length > 0;
            const isOverdue = sum.executionState === 'en_retard';
            const isAllExecuted = hasIncomes && sum.executionState === 'effectue';

            const isDime = env.key === 'dime';

            return (
              <article
                key={env.key}
                className={`rounded-2xl border p-5 space-y-4 flex flex-col justify-between ${
                  sum.isOverspent || isOverdue
                    ? 'bg-white border-[#B42318]/45'
                    : isDime
                      ? 'bg-[#FFFDF8] border-[#9C6B21]/40'
                      : 'bg-white border-[#E5DEC9]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#171B18]">{env.label}</h3>
                      <p className="text-xs text-[#5A6058] mt-0.5">{env.ruleDescription}</p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                        isDime ? 'text-[#9C6B21]' : 'text-[#5A6058]'
                      }`}
                    >
                      {formatPercentFr(env.grossPercent)} % brut
                    </span>
                  </div>

                  {/* État d'exécution de l'enveloppe */}
                  <div className="flex items-center justify-between gap-2 border-y border-[#E5DEC9] py-2.5 text-xs">
                    <span className="text-[#5A6058] font-medium">État</span>
                    {!hasIncomes ? (
                      <span className="text-[#5A6058] font-medium">En attente d’entrée</span>
                    ) : isOverdue ? (
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#B42318]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>En retard ({formatShortFCFA(sum.overdueAmount)})</span>
                      </span>
                    ) : isAllExecuted ? (
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0E5F44]">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Effectué</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#B45309]">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>En attente ({formatShortFCFA(sum.pendingAmount)})</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-[#5A6058]">Disponible restant</span>
                      <span
                        className={`text-xl font-bold font-mono tabular-nums ${
                          sum.isOverspent ? 'text-[#B42318]' : 'text-[#171B18]'
                        }`}
                      >
                        {formatFCFA(sum.remaining)}
                      </span>
                    </div>

                    {/* Barre de consommation */}
                    <div className="h-2 w-full rounded-full bg-[#FAF7F0] border border-[#E5DEC9] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${progressWidth}%`,
                          backgroundColor: sum.isOverspent ? '#B42318' : env.accentHex,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#5A6058] font-mono tabular-nums pt-0.5">
                      <span>Alloué : {formatShortFCFA(sum.allocated)}</span>
                      <span>Dépensé : {formatShortFCFA(sum.spent)}</span>
                    </div>

                    {hasIncomes && (
                      <div className="flex items-center justify-between text-[11px] text-[#5A6058] font-mono tabular-nums">
                        <span>Exécuté : {formatShortFCFA(sum.executedAmount)}</span>
                        <span>En attente : {formatShortFCFA(sum.pendingAmount)}</span>
                      </div>
                    )}
                  </div>

                  {isOverdue && (
                    <div className="flex items-start gap-2 text-xs font-semibold text-[#B42318] bg-[#FEF3F2] border border-[#B42318]/20 rounded-xl px-3 py-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Dimanche suivant passé sans exécution (ce n’est pas bon).
                      </span>
                    </div>
                  )}

                  {sum.isOverspent ? (
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#B42318] bg-[#FEF3F2] border border-[#B42318]/20 rounded-xl px-3 py-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Dépassement de {formatFCFA(sum.overspentBy)}</span>
                    </div>
                  ) : !isOverdue ? (
                    <p className="text-xs text-[#5A6058] leading-relaxed">{env.details}</p>
                  ) : null}
                </div>

                {hasIncomes && (
                  <button
                    type="button"
                    onClick={() =>
                      onSetAllEnvelopeStatus(env.key, isAllExecuted ? 'en_attente' : 'effectue')
                    }
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                      isAllExecuted
                        ? 'bg-[#FAF7F0] border-[#E5DEC9] text-[#5A6058] hover:text-[#171B18]'
                        : isOverdue
                          ? 'bg-[#B42318] border-[#B42318] text-white hover:bg-[#991B1B]'
                          : isDime
                            ? 'bg-[#9C6B21] border-[#9C6B21] text-white hover:bg-[#754D12]'
                            : 'bg-[#0E5F44] border-[#0E5F44] text-white hover:bg-[#0A4833]'
                    }`}
                  >
                    {isAllExecuted ? (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        Remettre en attente
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Marquer tout effectué
                      </>
                    )}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Mes sources de revenus (classées par montant rapporté) */}
      <IncomeSourcesPanel
        incomes={incomes}
        customSources={customSources}
        subtitle="Classées de la source qui rapporte le plus à la moins élevée (touchez une source pour filtrer le journal)"
        selectedSourceKey={effectiveSelectedSourceKey}
        onSelectSource={(key) => {
          setSelectedSourceKey(key);
          if (key) setJournalFilter('revenus');
        }}
        onQuickAddFromSource={(sourceLabel) => {
          setIncomeSource(sourceLabel);
          setDrawerMode('income');
        }}
        onAddCustomSource={(label) => {
          onAddCustomSource(label);
          showToast(`Source « ${label} » ajoutée à votre liste.`);
        }}
        onRemoveCustomSource={(label) => {
          onRemoveCustomSource(label);
          showToast(`Source « ${label} » retirée.`);
        }}
      />

      {/* Journal des mouvements avec état par enveloppe sur chaque revenu */}
      <section className="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5DEC9] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#171B18]">Journal des mouvements</h2>
              {effectiveSelectedSourceKey && (
                <button
                  type="button"
                  onClick={() => setSelectedSourceKey(null)}
                  className="text-xs font-semibold text-[#0E5F44] hover:underline"
                >
                  Afficher toutes les sources
                </button>
              )}
            </div>
            <p className="text-xs text-[#5A6058]">
              {incomes.length} revenu{incomes.length > 1 ? 's' : ''} · {expenses.length} dépense{expenses.length > 1 ? 's' : ''}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl">
            {(
              [
                { id: 'tous', label: 'Tout' },
                { id: 'revenus', label: 'Revenus' },
                { id: 'depenses', label: 'Dépenses' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setJournalFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  journalFilter === tab.id
                    ? 'bg-white text-[#171B18] shadow-xs border border-[#E5DEC9]'
                    : 'text-[#5A6058] hover:text-[#171B18]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {combinedJournal.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-[#171B18]">Aucune opération enregistrée pour l’instant</p>
            <p className="text-xs text-[#5A6058] max-w-md mx-auto">
              Appuyez sur « Nouveau revenu » pour saisir votre première rentrée d’argent en moins de 10 secondes et voir la répartition automatique.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E5DEC9]">
            {combinedJournal.slice(0, 30).map((item) => (
              <li
                key={`${item.kind}-${item.id}`}
                className="px-5 py-4 space-y-3 hover:bg-[#FAF7F0]/60 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        item.kind === 'income'
                          ? 'bg-[#EDF5F1] text-[#0E5F44]'
                          : 'bg-[#FAF7F0] border border-[#E5DEC9] text-[#5A6058]'
                      }`}
                    >
                      {item.kind === 'income' ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#171B18] truncate">{item.title}</p>
                      <p className="text-xs text-[#5A6058] truncate">
                        {item.date} · {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        item.kind === 'income' ? 'text-[#0E5F44]' : 'text-[#171B18]'
                      }`}
                    >
                      {item.kind === 'income' ? '+' : '−'}
                      {formatShortFCFA(item.amount)}
                    </span>
                    <button
                      type="button"
                      aria-label="Supprimer cette ligne"
                      onClick={() =>
                        item.kind === 'income' ? onDeleteIncome(item.id) : onDeleteExpense(item.id)
                      }
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5A6058] hover:text-[#B42318] hover:bg-[#FEF3F2] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Contrôle individuel d'état par enveloppe pour chaque entrée de revenu */}
                {item.kind === 'income' && (
                  <div className="pl-12 space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {planEnvelopes.map((env) => {
                        const status = getIncomeEnvelopeStatus(item.income, env.key);
                        const isOverdue = env.key === 'dime' && isTitheOverdue(item.income, today);
                        const amt = item.income.allocation[env.key];
                        const dueSunday = env.key === 'dime' ? getFollowingSundayIso(item.income.date) : null;

                        return (
                          <button
                            key={env.key}
                            type="button"
                            onClick={() => onToggleIncomeEnvelopeStatus(item.id, env.key)}
                            title={
                              env.key === 'dime' && dueSunday
                                ? `Échéance dîme : dimanche ${dueSunday}`
                                : `Basculer l'état ${env.label}`
                            }
                            className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1 ${
                              status === 'effectue'
                                ? 'bg-[#EDF5F1] border-[#0E5F44]/35 text-[#0E5F44]'
                                : isOverdue
                                  ? 'bg-[#FEF3F2] border-[#B42318]/45 text-[#B42318]'
                                  : 'bg-[#FAF7F0] border-[#E5DEC9] text-[#171B18] hover:border-[#0E5F44]/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                              <span className="truncate">{env.shortLabel}</span>
                              {status === 'effectue' ? (
                                <Check className="w-3.5 h-3.5 shrink-0" />
                              ) : isOverdue ? (
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Clock className="w-3.5 h-3.5 shrink-0 text-[#B45309]" />
                              )}
                            </div>
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="text-[11px] font-mono tabular-nums font-bold">
                                {formatShortFCFA(amt)}
                              </span>
                              <span className="text-[10px] font-semibold">
                                {status === 'effectue'
                                  ? 'Effectué'
                                  : isOverdue
                                    ? 'En retard'
                                    : 'En attente'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {isTitheOverdue(item.income, today) && (
                      <p className="text-[11px] font-medium text-[#B42318]">
                        Dîme prévue pour le dimanche {getFollowingSundayIso(item.income.date)} non exécutée — en retard (ce n’est pas bon).
                      </p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
