import React, { useState } from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronUp, Compass, Lock } from 'lucide-react';
import {
  ActivePlanDetails,
  calculateAllocation,
  formatShortFCFA,
  getLocalTodayIso,
  RECOVERY_PHASES,
} from '../lib/allocation';
import { AllocationPlanConfig, RecoveryPhaseSelection } from '../lib/types';

interface RecoveryPlanCardProps {
  planConfig: AllocationPlanConfig;
  activePlan: ActivePlanDetails;
  onUpdatePlan: (nextPlan: AllocationPlanConfig) => void;
}

export const RecoveryPlanCard: React.FC<RecoveryPlanCardProps> = ({
  planConfig,
  activePlan,
  onUpdatePlan,
}) => {
  const [expanded, setExpanded] = useState(true);
  const todayIso = getLocalTodayIso();

  const handleModeChange = (mode: 'recovery' | 'standard') => {
    onUpdatePlan({
      ...planConfig,
      mode,
    });
  };

  const handleStartDateChange = (nextDate: string) => {
    onUpdatePlan({
      ...planConfig,
      recoveryStartDate: nextDate || todayIso,
    });
  };

  const handlePhaseSelect = (selection: RecoveryPhaseSelection) => {
    onUpdatePlan({
      ...planConfig,
      mode: 'recovery',
      phaseSelection: selection,
    });
  };

  const progressPercent = Math.min(100, Math.round((activePlan.elapsedMonth / 37) * 100));
  const sampleAllocation = calculateAllocation(100000, planConfig, todayIso);

  const nextMilestoneText = (() => {
    if (activePlan.mode === 'standard') {
      return 'Modèle Classique actif (20 % prémices + 40 / 20 / 20 / 20).';
    }
    if (!activePlan.activePhase) return '';
    if (activePlan.isManualOverride) {
      return `Phase ${activePlan.activePhase.number} forcée manuellement (mois ${activePlan.elapsedMonth} depuis le ${planConfig.recoveryStartDate}).`;
    }
    if (activePlan.activePhase.number === 1) {
      const monthsLeft = Math.max(1, 7 - activePlan.elapsedMonth);
      return `Mois ${activePlan.elapsedMonth} sur 37 · Passage automatique en Phase 2 dans ${monthsLeft} mois.`;
    }
    if (activePlan.activePhase.number === 2) {
      const monthsLeft = Math.max(1, 19 - activePlan.elapsedMonth);
      return `Mois ${activePlan.elapsedMonth} sur 37 · Passage automatique en Phase 3 dans ${monthsLeft} mois.`;
    }
    if (activePlan.activePhase.number === 3) {
      const monthsLeft = Math.max(1, 37 - activePlan.elapsedMonth);
      return `Mois ${activePlan.elapsedMonth} sur 37 · Modèle complet (Phase 4) dans ${monthsLeft} mois.`;
    }
    return `Mois ${activePlan.elapsedMonth} · Phase 4 atteinte : vous vivez le modèle complet.`;
  })();

  return (
    <section className="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
      <div className="h-1 w-full bg-[#9C6B21]" />

      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Compass className="w-4 h-4 text-[#9C6B21] shrink-0" />
              <h2 className="font-display text-lg font-bold text-[#171B18]">
                {activePlan.mode === 'recovery'
                  ? 'Plan de redressement financier'
                  : 'Modèle Classique AIRAIN'}
              </h2>
              <span className="text-xs font-mono font-semibold text-[#754D12] bg-[#F9F3E6] border border-[#9C6B21]/25 px-2.5 py-0.5 rounded-md">
                {activePlan.mode === 'recovery' && activePlan.activePhase
                  ? `Phase ${activePlan.activePhase.number} · Dîme 10 % non négociable`
                  : 'Dîme 20 % · 40 / 20 / 20 / 20'}
              </span>
            </div>
            <p className="text-xs text-[#5A6058]">
              {activePlan.mode === 'recovery' && activePlan.activePhase
                ? `${activePlan.activePhase.title} (${activePlan.activePhase.monthsLabel}) — Sur les 90 % restants : ${activePlan.resteSplits.essentielles} % Dépenses / ${activePlan.resteSplits.epargne} % Épargne / ${activePlan.resteSplits.investissement} % Invest. / ${activePlan.resteSplits.loisirs} % Plaisir-Dons`
                : 'Répartition complète : 20 % Dîmes sur le brut, puis 40 % Essentielles / 20 % Épargne / 20 % Investissement / 20 % Loisirs & Dons.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl">
              <button
                type="button"
                onClick={() => handleModeChange('recovery')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activePlan.mode === 'recovery'
                    ? 'bg-[#0E5F44] text-white'
                    : 'text-[#5A6058] hover:text-[#171B18]'
                }`}
              >
                Redressement (10 %)
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('standard')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activePlan.mode === 'standard'
                    ? 'bg-[#171B18] text-white'
                    : 'text-[#5A6058] hover:text-[#171B18]'
                }`}
              >
                Classique (20 %)
              </button>
            </div>

            {activePlan.mode === 'recovery' && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                aria-expanded={expanded}
                aria-label={expanded ? 'Réduire le plan de redressement' : 'Afficher les 4 phases'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-[#5A6058] hover:text-[#171B18] transition-colors"
              >
                {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {activePlan.mode === 'recovery' && expanded && (
          <div className="space-y-4 pt-2 border-t border-[#E5DEC9]">
            {/* Barre de progression temporelle + Date de début + Mode auto */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-4">
              <div className="lg:col-span-6 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#171B18] inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#9C6B21]" />
                    Dîme fixée à 10 % (non négociable)
                  </span>
                  <span className="font-mono font-bold text-[#0E5F44] tabular-nums">
                    Mois {activePlan.elapsedMonth} / 37+
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white border border-[#E5DEC9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#0E5F44] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#5A6058]">{nextMilestoneText}</p>
              </div>

              <div className="lg:col-span-6 flex flex-wrap items-end justify-start lg:justify-end gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="recovery-start-date"
                    className="block text-[11px] font-semibold text-[#171B18]"
                  >
                    Date de début du plan
                  </label>
                  <div className="relative">
                    <input
                      id="recovery-start-date"
                      type="date"
                      value={planConfig.recoveryStartDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="min-h-[40px] rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-mono font-medium text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handlePhaseSelect('auto')}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    planConfig.phaseSelection === 'auto'
                      ? 'bg-[#0E5F44] border-[#0E5F44] text-white'
                      : 'bg-white border-[#E5DEC9] text-[#171B18] hover:border-[#0E5F44]'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Progression auto
                </button>
              </div>
            </div>

            {/* Frise interactive des 4 phases */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {RECOVERY_PHASES.map((phase) => {
                const isActive = activePlan.activePhase?.id === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => handlePhaseSelect(phase.id)}
                    className={`text-left rounded-xl border p-3.5 space-y-2 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#EDF5F1] border-[#0E5F44] ring-1 ring-[#0E5F44]/20'
                        : 'bg-[#FAF7F0] border-[#E5DEC9] hover:border-[#9C6B21]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-mono font-bold uppercase tracking-wide ${
                          isActive ? 'text-[#0E5F44]' : 'text-[#754D12]'
                        }`}
                      >
                        Phase {phase.number} · {phase.monthsLabel}
                      </span>
                      {isActive && <CheckCircle2 className="w-4 h-4 text-[#0E5F44] shrink-0" />}
                    </div>

                    <h3 className="text-xs font-bold text-[#171B18] leading-snug">
                      {phase.title.replace(/^Phase \d — /, '')}
                    </h3>

                    <div className="grid grid-cols-2 gap-1 text-[11px] font-mono tabular-nums text-[#171B18] pt-1">
                      <span className="bg-white/80 border border-[#E5DEC9] rounded px-1.5 py-0.5">
                        Dép. {phase.resteSplits.essentielles}%
                      </span>
                      <span className="bg-white/80 border border-[#E5DEC9] rounded px-1.5 py-0.5">
                        Éparg. {phase.resteSplits.epargne}%
                      </span>
                      <span className="bg-white/80 border border-[#E5DEC9] rounded px-1.5 py-0.5">
                        Invest. {phase.resteSplits.investissement}%
                      </span>
                      <span className="bg-white/80 border border-[#E5DEC9] rounded px-1.5 py-0.5">
                        Plaisir {phase.resteSplits.loisirs}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Rappel concret sur 100 000 FCFA */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6058] pt-1">
              <span>
                {activePlan.activePhase?.objectiveNote} (Cliquez une phase pour la tester ou l’appliquer manuellement.)
              </span>
              <span className="font-mono font-semibold text-[#171B18] tabular-nums">
                100 000 F → {formatShortFCFA(sampleAllocation.dime)} / {formatShortFCFA(sampleAllocation.essentielles)} /{' '}
                {formatShortFCFA(sampleAllocation.epargne)} / {formatShortFCFA(sampleAllocation.investissement)} /{' '}
                {formatShortFCFA(sampleAllocation.loisirs)}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
