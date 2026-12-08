import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import {
  formatFCFA,
  formatShortFCFA,
  getActivePlanDetails,
  summarizeEnvelopes,
  toLocalIsoDate,
} from '../lib/allocation';
import { AllocationPlanConfig, ExpenseEntry, IncomeEntry } from '../lib/types';
import { IncomeSourcesPanel } from './IncomeSourcesPanel';

interface ReportsViewProps {
  incomes: IncomeEntry[];
  expenses: ExpenseEntry[];
  customSources?: string[];
  allocationPlan?: AllocationPlanConfig;
  onAddCustomSource?: (label: string) => void;
  onRemoveCustomSource?: (label: string) => void;
}

type PeriodPreset = 'week' | 'month' | 'quarter' | 'year' | 'custom';

function toIsoDate(d: Date): string {
  return toLocalIsoDate(d);
}

function getPresetRange(preset: PeriodPreset): { start: string; end: string } {
  const now = new Date();
  const end = toIsoDate(now);
  const start = new Date(now);

  if (preset === 'week') {
    const day = now.getDay();
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(now.getDate() - diffToMonday);
  } else if (preset === 'month') {
    start.setDate(1);
  } else if (preset === 'quarter') {
    const currentQuarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
    start.setMonth(currentQuarterStartMonth, 1);
  } else if (preset === 'year') {
    start.setMonth(0, 1);
  }

  return { start: toIsoDate(start), end };
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  incomes,
  expenses,
  customSources = [],
  allocationPlan,
  onAddCustomSource,
  onRemoveCustomSource,
}) => {
  const planEnvelopes = useMemo(
    () => getActivePlanDetails(allocationPlan).envelopes,
    [allocationPlan],
  );
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const initialRange = useMemo(() => getPresetRange('month'), []);
  const [customStart, setCustomStart] = useState(initialRange.start);
  const [customEnd, setCustomEnd] = useState(initialRange.end);

  const activeRange = useMemo(() => {
    if (preset === 'custom') {
      return {
        start: customStart <= customEnd ? customStart : customEnd,
        end: customEnd >= customStart ? customEnd : customStart,
      };
    }
    return getPresetRange(preset);
  }, [preset, customStart, customEnd]);

  const filteredIncomes = useMemo(
    () =>
      incomes.filter((i) => i.date >= activeRange.start && i.date <= activeRange.end),
    [incomes, activeRange],
  );

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((e) => e.date >= activeRange.start && e.date <= activeRange.end),
    [expenses, activeRange],
  );

  const summary = useMemo(
    () => summarizeEnvelopes(filteredIncomes, filteredExpenses),
    [filteredIncomes, filteredExpenses],
  );

  const totalIncome = useMemo(
    () => filteredIncomes.reduce((acc, i) => acc + i.amount, 0),
    [filteredIncomes],
  );
  const totalExpenses = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amount, 0),
    [filteredExpenses],
  );

  const maxEnvelopeValue = useMemo(() => {
    let maxVal = 1;
    for (const env of planEnvelopes) {
      const s = summary[env.key];
      maxVal = Math.max(maxVal, s.allocated, s.spent);
    }
    return maxVal;
  }, [summary, planEnvelopes]);

  // Agrégation chronologique des entrées irrégulières par date
  const timelineSeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const inc of filteredIncomes) {
      map.set(inc.date, (map.get(inc.date) ?? 0) + inc.amount);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14);
  }, [filteredIncomes]);

  const maxTimelineVal = useMemo(
    () => Math.max(1, ...timelineSeries.map(([, val]) => val)),
    [timelineSeries],
  );

  const handleExportCsv = () => {
    const header = 'Enveloppe;Alloue_FCFA;Depense_FCFA;Ecart_FCFA;Utilisation_%\n';
    const rows = planEnvelopes
      .map((env) => {
        const s = summary[env.key];
        return `${env.label};${s.allocated};${s.spent};${s.remaining};${s.usagePercent}%`;
      })
      .join('\n');
    const bom = '\uFEFF';
    const blob = new Blob([bom + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `airain-etat-${activeRange.start}-au-${activeRange.end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Barre de sélection de période */}
      <section className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#171B18]">États périodiques</h1>
            <p className="text-xs text-[#5A6058] mt-0.5">
              Période du <span className="font-mono font-semibold text-[#171B18]">{activeRange.start}</span> au{' '}
              <span className="font-mono font-semibold text-[#171B18]">{activeRange.end}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold text-[#171B18] flex items-center gap-2 hover:border-[#0E5F44] transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#0E5F44]" />
            Exporter CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl w-fit max-w-full overflow-x-auto">
          {(
            [
              { id: 'week', label: 'Semaine' },
              { id: 'month', label: 'Mois' },
              { id: 'quarter', label: 'Trimestre' },
              { id: 'year', label: 'Année' },
              { id: 'custom', label: 'Dates libres' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                preset === item.id
                  ? 'bg-[#0E5F44] text-white'
                  : 'text-[#5A6058] hover:text-[#171B18]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-w-md">
            <div className="space-y-1">
              <label htmlFor="report-start" className="block text-xs font-semibold text-[#171B18]">
                Date de début
              </label>
              <input
                id="report-start"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="report-end" className="block text-xs font-semibold text-[#171B18]">
                Date de fin
              </label>
              <input
                id="report-end"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3 text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Cartes KPI de la période */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
          <div className="text-xs text-[#5A6058]">Revenus bruts saisis</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#171B18] mt-1">
            {formatFCFA(totalIncome)}
          </div>
          <div className="text-xs text-[#5A6058] mt-1">
            {filteredIncomes.length} entrée{filteredIncomes.length > 1 ? 's' : ''}
          </div>
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
          <div className="text-xs text-[#5A6058]">Dépenses réelles saisies</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#171B18] mt-1">
            {formatFCFA(totalExpenses)}
          </div>
          <div className="text-xs text-[#5A6058] mt-1">
            {filteredExpenses.length} dépense{filteredExpenses.length > 1 ? 's' : ''}
          </div>
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
          <div className="text-xs text-[#5A6058]">Solde net de la période</div>
          <div
            className={`text-2xl font-bold font-mono tabular-nums mt-1 ${
              totalIncome - totalExpenses >= 0 ? 'text-[#0E5F44]' : 'text-[#B42318]'
            }`}
          >
            {formatFCFA(totalIncome - totalExpenses)}
          </div>
          <div className="text-xs text-[#5A6058] mt-1">Écart global entrées / sorties</div>
        </div>
      </section>

      {/* Graphiques SVG : Alloué vs Dépensé + Chronologie des entrées */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171B18]">Alloué vs Dépensé par enveloppe</h2>
            <div className="flex items-center gap-3 text-[11px] text-[#5A6058]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0E5F44]" />
                Alloué
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#171B18]" />
                Dépensé
              </span>
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            {planEnvelopes.map((env) => {
              const s = summary[env.key];
              const allocPct = Math.round((s.allocated / maxEnvelopeValue) * 100);
              const spentPct = Math.round((s.spent / maxEnvelopeValue) * 100);
              return (
                <div key={env.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#171B18]">{env.shortLabel}</span>
                    <span className="font-mono tabular-nums text-[#5A6058]">
                      {formatShortFCFA(s.allocated)} / {formatShortFCFA(s.spent)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-full rounded-full bg-[#FAF7F0] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0E5F44]"
                        style={{ width: `${allocPct}%` }}
                      />
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#FAF7F0] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${spentPct}%`,
                          backgroundColor: s.isOverspent ? '#B42318' : '#171B18',
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-[#171B18]">Évolution des entrées sur la période</h2>
            <p className="text-xs text-[#5A6058]">
              Visualisation des jours d’encaissement (jusqu’aux 14 dernières journées actives)
            </p>
          </div>

          {timelineSeries.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#5A6058]">
              Aucune entrée d’argent sur cette période.
            </div>
          ) : (
            <div className="w-full pt-2">
              <svg viewBox="0 0 420 170" className="w-full h-44 overflow-visible" role="img" aria-label="Graphique des revenus par date">
                <line x1="0" y1="140" x2="420" y2="140" stroke="#E5DEC9" strokeWidth="1" />
                {timelineSeries.map(([dateStr, val], idx) => {
                  const barSlot = 420 / timelineSeries.length;
                  const barW = Math.min(28, Math.max(10, barSlot * 0.56));
                  const x = idx * barSlot + (barSlot - barW) / 2;
                  const barH = Math.max(6, (val / maxTimelineVal) * 116);
                  const y = 140 - barH;
                  return (
                    <g key={dateStr}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx="4"
                        fill="#0E5F44"
                      />
                      <text
                        x={x + barW / 2}
                        y="156"
                        textAnchor="middle"
                        fontSize="9"
                        fill="#5A6058"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {dateStr.slice(5)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </section>

      {/* Tableau détaillé des écarts par enveloppe */}
      <section className="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5DEC9]">
          <h2 className="text-base font-bold text-[#171B18]">Tableau comparatif par enveloppe</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5DEC9] bg-[#FAF7F0] text-[11px] font-semibold text-[#5A6058]">
                <th className="py-3 px-4">Enveloppe</th>
                <th className="py-3 px-4 text-right">Alloué</th>
                <th className="py-3 px-4 text-right">Dépensé</th>
                <th className="py-3 px-4 text-right">Écart</th>
                <th className="py-3 px-4 text-right">État</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9] text-xs sm:text-sm">
              {planEnvelopes.map((env) => {
                const s = summary[env.key];
                return (
                  <tr key={env.key}>
                    <td className="py-3.5 px-4 font-semibold text-[#171B18]">{env.label}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#171B18]">
                      {formatShortFCFA(s.allocated)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#5A6058]">
                      {formatShortFCFA(s.spent)}
                    </td>
                    <td
                      className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums ${
                        s.isOverspent ? 'text-[#B42318]' : 'text-[#0E5F44]'
                      }`}
                    >
                      {s.remaining >= 0 ? '+' : ''}
                      {formatShortFCFA(s.remaining)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {s.isOverspent ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B42318]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Dépassement
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-[#0E5F44]">
                          Conforme ({s.usagePercent}%)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Classement des sources de revenus sur la période */}
      <IncomeSourcesPanel
        incomes={filteredIncomes}
        customSources={customSources}
        subtitle={`Classement du ${activeRange.start} au ${activeRange.end} par montant rapporté`}
        onAddCustomSource={onAddCustomSource}
        onRemoveCustomSource={onRemoveCustomSource}
      />
    </div>
  );
};
