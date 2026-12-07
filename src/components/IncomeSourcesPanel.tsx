import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Plus, Trash2, X } from 'lucide-react';
import { formatFCFA, formatShortFCFA, summarizeIncomeSources } from '../lib/allocation';
import { IncomeEntry } from '../lib/types';

interface IncomeSourcesPanelProps {
  incomes: IncomeEntry[];
  customSources?: string[];
  subtitle?: string;
  selectedSourceKey?: string | null;
  onSelectSource?: (sourceKey: string | null, sourceLabel: string) => void;
  onQuickAddFromSource?: (sourceLabel: string) => void;
  onAddCustomSource?: (label: string) => void;
  onRemoveCustomSource?: (label: string) => void;
}

export const IncomeSourcesPanel: React.FC<IncomeSourcesPanelProps> = ({
  incomes,
  customSources = [],
  subtitle = 'Classées de la source qui rapporte le plus à la plus modeste',
  selectedSourceKey = null,
  onSelectSource,
  onQuickAddFromSource,
  onAddCustomSource,
  onRemoveCustomSource,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSourceLabel, setNewSourceLabel] = useState('');

  const sources = useMemo(
    () => summarizeIncomeSources(incomes, customSources),
    [incomes, customSources],
  );
  const topAmount = sources[0]?.totalAmount || 1;
  const totalGross = useMemo(
    () => incomes.reduce((acc, inc) => acc + inc.amount, 0),
    [incomes],
  );

  const handleSubmitNewSource = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newSourceLabel.trim().slice(0, 100);
    if (!cleaned || !onAddCustomSource) return;
    onAddCustomSource(cleaned);
    setNewSourceLabel('');
    setShowAddForm(false);
  };

  return (
    <section className="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5DEC9] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-base font-bold text-[#171B18]">Mes sources de revenus</h2>
            {sources.length > 0 && (
              <span className="text-xs font-mono font-semibold text-[#0E5F44] tabular-nums">
                {sources.length} source{sources.length > 1 ? 's' : ''} · {formatFCFA(totalGross)}
              </span>
            )}
          </div>
          <p className="text-xs text-[#5A6058] mt-0.5">{subtitle}</p>
        </div>

        {onAddCustomSource && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#EDF5F1] border border-[#0E5F44]/25 text-xs font-semibold text-[#0E5F44] hover:bg-[#E1F0E9] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {showAddForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                Fermer
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Ajouter une source de revenu
              </>
            )}
          </button>
        )}
      </div>

      {showAddForm && onAddCustomSource && (
        <form
          onSubmit={handleSubmitNewSource}
          className="px-5 py-4 bg-[#FAF7F0] border-b border-[#E5DEC9] flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1 space-y-1.5">
            <label htmlFor="new-custom-source" className="block text-xs font-semibold text-[#171B18]">
              Nom de la source de revenu
            </label>
            <input
              id="new-custom-source"
              type="text"
              maxLength={100}
              autoFocus
              value={newSourceLabel}
              onChange={(e) => setNewSourceLabel(e.target.value)}
              placeholder="Ex : Consulting, Boutique en ligne, Location, Formation..."
              className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-white px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setNewSourceLabel('');
                setShowAddForm(false);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5DEC9] bg-white text-xs font-semibold text-[#5A6058] hover:text-[#171B18]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={!newSourceLabel.trim()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0E5F44] text-white text-xs font-semibold hover:bg-[#0A4833] disabled:opacity-40 transition-colors"
            >
              Enregistrer
            </button>
          </div>
        </form>
      )}

      {sources.length === 0 ? (
        <div className="p-6 text-center text-xs text-[#5A6058]">
          Aucune source de revenu enregistrée sur cette sélection.
        </div>
      ) : (
        <ul className="divide-y divide-[#E5DEC9]">
          {sources.map((src, idx) => {
            const widthPct =
              src.totalAmount > 0
                ? Math.max(4, Math.round((src.totalAmount / topAmount) * 100))
                : 0;
            const rankLabel = String(idx + 1).padStart(2, '0');
            const isSelected = selectedSourceKey === src.key;

            return (
              <li
                key={src.key}
                className={`px-5 py-3.5 transition-colors ${
                  isSelected ? 'bg-[#EDF5F1]/70' : 'hover:bg-[#FAF7F0]/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-xs font-mono font-bold text-[#0E5F44] shrink-0">
                          {rankLabel}.
                        </span>
                        {onSelectSource && !src.isCustomOnly ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectSource(isSelected ? null : src.key, src.label)
                            }
                            className="text-sm font-bold text-[#171B18] hover:text-[#0E5F44] truncate text-left transition-colors"
                          >
                            {src.label}
                          </button>
                        ) : (
                          <span className="text-sm font-bold text-[#171B18] truncate">
                            {src.label}
                          </span>
                        )}
                      </div>

                      <span className="text-sm font-bold font-mono tabular-nums text-[#171B18] shrink-0">
                        {formatFCFA(src.totalAmount)}
                      </span>
                    </div>

                    <div className="h-2 w-full rounded-full bg-[#FAF7F0] border border-[#E5DEC9] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: idx === 0 ? '#0E5F44' : '#1D6B52',
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6058] font-mono tabular-nums">
                      {src.count > 0 ? (
                        <>
                          <span>
                            {src.sharePercent} % du total · {src.count} entrée{src.count > 1 ? 's' : ''} · Moy. {formatShortFCFA(src.averageAmount)}
                          </span>
                          <span>Dernière : {src.lastDate}</span>
                        </>
                      ) : (
                        <span>0 entrée · Source prête pour saisie</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {src.isCustomOnly && onRemoveCustomSource && (
                      <button
                        type="button"
                        onClick={() => onRemoveCustomSource(src.label)}
                        title={`Retirer la source ${src.label}`}
                        aria-label={`Retirer la source ${src.label}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-[#5A6058] hover:text-[#B42318] hover:border-[#B42318]/40 hover:bg-[#FEF3F2] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    {onQuickAddFromSource && (
                      <button
                        type="button"
                        onClick={() => onQuickAddFromSource(src.label)}
                        title={`Saisir un nouveau revenu depuis ${src.label}`}
                        aria-label={`Nouveau revenu ${src.label}`}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-[#0E5F44] hover:border-[#0E5F44] hover:bg-[#EDF5F1] transition-colors"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
