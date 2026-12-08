import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Info,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  formatFCFA,
  formatPercentFr,
  getActivePlanDetails,
  sumMonthlyCharges,
} from '../lib/allocation';
import {
  HousingType,
  IncomeEntry,
  LivingAnalysisResult,
  LivingProfile,
  MaritalStatus,
  MonthlyFixedCharges,
} from '../lib/types';

interface LivingStandardViewProps {
  profile: LivingProfile;
  incomes: IncomeEntry[];
  onUpdateProfile: (next: LivingProfile) => void;
}

const CHARGE_FIELDS: Array<{ key: keyof MonthlyFixedCharges; label: string; hint: string }> = [
  { key: 'logement', label: 'Logement / Loyer', hint: 'Loyer ou entretien mensuel' },
  { key: 'alimentation', label: 'Alimentation', hint: 'Marché, provisions foyer' },
  { key: 'transport', label: 'Transport', hint: 'Carburant, taxi, moto' },
  { key: 'sante', label: 'Santé', hint: 'Pharmacie, consultations' },
  { key: 'scolarite', label: 'Scolarité', hint: 'Provision mensuelle lissée' },
  { key: 'garde', label: 'Garde des enfants', hint: 'Nounou, crèche, périscolaire' },
  { key: 'factures', label: 'Factures', hint: 'ENEO, Camwater, téléphone, internet' },
  { key: 'impots', label: 'Impôts & charges obligatoires', hint: 'Patente, taxes, cotisations' },
];

const CITIES_CM = ['Douala', 'Yaoundé', 'Bafoussam', 'Garoua', 'Bamenda', 'Limbé', 'Kribi'];

export const LivingStandardView: React.FC<LivingStandardViewProps> = ({
  profile,
  incomes,
  onUpdateProfile,
}) => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const declaredTotalMonthly = useMemo(
    () => sumMonthlyCharges(profile.monthlyFixedCharges),
    [profile.monthlyFixedCharges],
  );

  const activePlan = useMemo(
    () => getActivePlanDetails(profile.allocationPlan),
    [profile.allocationPlan],
  );
  const essentialRatio = activePlan.essentialGrossRatio;
  const essentialPercentLabel = formatPercentFr(Math.round(essentialRatio * 1000) / 10);

  // Calcul honnête de la moyenne mensuelle à partir des entrées saisies
  const incomeMetrics = useMemo(() => {
    const total = incomes.reduce((acc, i) => acc + i.amount, 0);
    if (incomes.length === 0) {
      return {
        activeMonths: 0,
        averageMonthlyGross: 0,
        essentialMonthly: 0,
      };
    }
    const distinctMonths = new Set(incomes.map((i) => i.date.slice(0, 7)));
    const activeMonths = Math.max(1, distinctMonths.size);
    const averageMonthlyGross = Math.round(total / activeMonths);
    const essentialMonthly = Math.round(averageMonthlyGross * essentialRatio);
    return { activeMonths, averageMonthlyGross, essentialMonthly };
  }, [incomes, essentialRatio]);

  // Selon la phase active, essentialRatio du brut finance les dépenses essentielles
  const requiredMonthlyGross = useMemo(
    () => (declaredTotalMonthly > 0 ? Math.ceil(declaredTotalMonthly / essentialRatio) : 0),
    [declaredTotalMonthly, essentialRatio],
  );

  const growthGapMonthly = Math.max(0, requiredMonthlyGross - incomeMetrics.averageMonthlyGross);
  const essentialDeficitMonthly = Math.max(0, declaredTotalMonthly - incomeMetrics.essentialMonthly);
  const weeklyGrossTarget = Math.ceil(requiredMonthlyGross / 4.33);

  const handleChargeChange = (key: keyof MonthlyFixedCharges, raw: string) => {
    const num = Math.max(0, parseInt(raw.replace(/\D/g, ''), 10) || 0);
    onUpdateProfile({
      ...profile,
      monthlyFixedCharges: {
        ...profile.monthlyFixedCharges,
        [key]: num,
      },
    });
  };

  const handleRunAnalysis = async () => {
    setAiError(null);
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/ai/living-standard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maritalStatus: profile.maritalStatus,
          childrenCount: profile.childrenCount,
          city: profile.city,
          housingType: profile.housingType,
          monthlyFixedCharges: profile.monthlyFixedCharges,
          declaredTotalMonthly,
          averageMonthlyIncome: incomeMetrics.averageMonthlyGross,
          essentialAllocation32: incomeMetrics.essentialMonthly,
          essentialGrossPercent: Math.round(essentialRatio * 1000) / 10,
          activePlanLabel: `${activePlan.label} (${activePlan.formulaSummary})`,
          growthGapMonthly,
          requiredMonthlyGross,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Impossible d'obtenir l'analyse IA.");
      }

      const analysisResult: LivingAnalysisResult = {
        diagnosticCroissance: data.analysis?.diagnosticCroissance || '',
        reperesSources: Array.isArray(data.analysis?.reperesSources) ? data.analysis.reperesSources : [],
        leviersPrioritaires: Array.isArray(data.analysis?.leviersPrioritaires) ? data.analysis.leviersPrioritaires : [],
        avertissement:
          data.analysis?.avertissement ||
          "AIRAIN n'est pas un conseiller financier et ne garantit aucun rendement.",
        groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : [],
        generatedAt: data.generatedAt || new Date().toISOString(),
      };

      onUpdateProfile({
        ...profile,
        lastAnalysis: analysisResult,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Synthèse Cap de Croissance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#5A6058]">
                Cap de croissance · Couverture à {essentialPercentLabel} % du revenu brut ({activePlan.label})
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#171B18] mt-1">
                {growthGapMonthly > 0
                  ? `Déficit à combler : ${formatFCFA(growthGapMonthly)} / mois`
                  : declaredTotalMonthly > 0
                    ? 'Vos charges essentielles sont couvertes'
                    : 'Renseignez vos charges normales'}
              </h1>
            </div>
            <TrendingUp className="w-6 h-6 text-[#0E5F44] shrink-0" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-3.5">
              <div className="text-xs text-[#5A6058]">Charges essentielles foyer</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#171B18] mt-1">
                {formatFCFA(declaredTotalMonthly)}
              </div>
            </div>
            <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-3.5">
              <div className="text-xs text-[#5A6058]">
                Entrées moy. ({incomeMetrics.activeMonths} mois)
              </div>
              <div className="text-base font-bold font-mono tabular-nums text-[#171B18] mt-1">
                {formatFCFA(incomeMetrics.averageMonthlyGross)}
              </div>
            </div>
            <div className="bg-[#EDF5F1] border border-[#0E5F44]/25 rounded-xl p-3.5">
              <div className="text-xs text-[#0E5F44] font-medium">Objectif brut mensuel</div>
              <div className="text-base font-bold font-mono tabular-nums text-[#0E5F44] mt-1">
                {formatFCFA(requiredMonthlyGross)}
              </div>
            </div>
          </div>

          {declaredTotalMonthly > 0 && (
            <p className="text-xs text-[#5A6058] leading-relaxed">
              Pour financer <span className="font-mono font-semibold text-[#171B18]">{formatFCFA(declaredTotalMonthly)}</span> de charges essentielles tout en prélevant vos {activePlan.dimePercent} % de dîmes et en préservant votre épargne ({formatPercentFr(activePlan.envelopes[2].grossPercent)} %), investissement ({formatPercentFr(activePlan.envelopes[3].grossPercent)} %) et plaisir-dons ({formatPercentFr(activePlan.envelopes[4].grossPercent)} %), votre activité doit générer environ{' '}
              <span className="font-mono font-semibold text-[#0E5F44]">{formatFCFA(weeklyGrossTarget)} / semaine</span>.
              {essentialDeficitMonthly > 0 && (
                <> Écart actuel sur l’enveloppe essentielles : <span className="font-mono font-semibold text-[#B45309]">{formatFCFA(essentialDeficitMonthly)} / mois</span>.</>
              )}
            </p>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-[#171B18]">Analyse IA sourcée &amp; datée</h2>
            <p className="text-xs text-[#5A6058] leading-relaxed">
              L’assistant recherche des repères économiques publics datés au Cameroun et propose des leviers concrets pour combler votre écart de croissance, sans jamais inventer de statistique.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={isAnalyzing || declaredTotalMonthly <= 0}
              onClick={handleRunAnalysis}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0A4833] disabled:opacity-45 transition-colors"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Recherche &amp; analyse en cours...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Analyser mon cap de croissance
                </>
              )}
            </button>

            <p className="text-[11px] text-[#5A6058] flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0E5F44]" />
              <span>AIRAIN n’est pas un conseiller financier et ne garantit aucun rendement.</span>
            </p>
          </div>
        </div>
      </section>

      {aiError && (
        <div className="bg-[#FEF3F2] border border-[#B42318]/25 rounded-xl p-4 text-sm text-[#B42318] flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Analyse indisponible</p>
            <p className="text-xs mt-0.5">{aiError}</p>
          </div>
        </div>
      )}

      {/* Résultat Analyse IA */}
      {profile.lastAnalysis && (
        <section className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5DEC9] pb-3">
            <h2 className="text-lg font-bold text-[#171B18]">Diagnostic &amp; Leviers de croissance</h2>
            <span className="text-xs text-[#5A6058]">
              Généré le {new Date(profile.lastAnalysis.generatedAt).toLocaleDateString('fr-FR')}
            </span>
          </div>

          <p className="text-sm text-[#171B18] leading-relaxed">
            {profile.lastAnalysis.diagnosticCroissance}
          </p>

          {profile.lastAnalysis.leviersPrioritaires.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#171B18]">Leviers d’action prioritaires</h3>
              <ul className="space-y-2">
                {profile.lastAnalysis.leviersPrioritaires.map((lever, idx) => (
                  <li
                    key={idx}
                    className="text-sm text-[#171B18] bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl px-4 py-3"
                  >
                    <span className="font-mono font-bold text-[#0E5F44] mr-2">0{idx + 1}.</span>
                    {lever}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {profile.lastAnalysis.reperesSources.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-[#171B18]">Repères cités (avec source &amp; date)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profile.lastAnalysis.reperesSources.map((rep, idx) => (
                  <div key={idx} className="border border-[#E5DEC9] rounded-xl p-3.5 bg-[#FAF7F0] space-y-1">
                    <div className="text-xs font-semibold text-[#171B18]">{rep.indicateur}</div>
                    <div className="text-sm font-mono font-bold text-[#0E5F44]">{rep.valeur}</div>
                    <div className="text-[11px] text-[#5A6058]">
                      Source : {rep.source} · Date : {rep.date}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {profile.lastAnalysis.groundingSources.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#E5DEC9]">
              <h3 className="text-xs font-semibold text-[#5A6058]">Sources web consultées</h3>
              <div className="flex flex-wrap gap-3">
                {profile.lastAnalysis.groundingSources.map((src, idx) => (
                  <a
                    key={idx}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E5F44] hover:underline"
                  >
                    <span>{src.title}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-[#5A6058] italic pt-2 border-t border-[#E5DEC9]">
            {profile.lastAnalysis.avertissement}
          </p>
        </section>
      )}

      {/* Formulaire Situation & Charges Normales */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171B18]">Votre situation familiale</h2>

          <div className="space-y-2">
            <label htmlFor="marital-status" className="block text-xs font-semibold text-[#171B18]">
              Statut matrimonial
            </label>
            <select
              id="marital-status"
              value={profile.maritalStatus}
              onChange={(e) =>
                onUpdateProfile({ ...profile, maritalStatus: e.target.value as MaritalStatus })
              }
              className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
            >
              <option value="celibataire">Célibataire</option>
              <option value="marie">Marié(e) / En couple</option>
              <option value="couple_enfants">En couple avec enfants</option>
              <option value="parent_solo">Parent solo</option>
            </select>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#171B18]">Nombre d’enfants à charge</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Diminuer le nombre d'enfants"
                onClick={() =>
                  onUpdateProfile({
                    ...profile,
                    childrenCount: Math.max(0, profile.childrenCount - 1),
                  })
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-lg font-bold text-[#171B18] hover:border-[#0E5F44]"
              >
                −
              </button>
              <span className="min-w-[48px] text-center text-lg font-bold font-mono tabular-nums text-[#171B18]">
                {profile.childrenCount}
              </span>
              <button
                type="button"
                aria-label="Augmenter le nombre d'enfants"
                onClick={() =>
                  onUpdateProfile({
                    ...profile,
                    childrenCount: Math.min(30, profile.childrenCount + 1),
                  })
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-lg font-bold text-[#171B18] hover:border-[#0E5F44]"
              >
                +
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="city-cm" className="block text-xs font-semibold text-[#171B18]">
              Ville au Cameroun
            </label>
            <input
              id="city-cm"
              type="text"
              maxLength={80}
              value={profile.city}
              onChange={(e) => onUpdateProfile({ ...profile, city: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
            />
            <div className="flex flex-wrap gap-1.5">
              {CITIES_CM.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => onUpdateProfile({ ...profile, city })}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    profile.city === city
                      ? 'bg-[#0E5F44] text-white'
                      : 'bg-[#FAF7F0] border border-[#E5DEC9] text-[#5A6058] hover:text-[#171B18]'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-[#171B18]">Situation de logement</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'locataire', label: 'Locataire' },
                  { id: 'proprietaire', label: 'Propriétaire' },
                  { id: 'heberge', label: 'Hébergé' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateProfile({ ...profile, housingType: opt.id as HousingType })}
                  className={`min-h-[44px] px-2 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                    profile.housingType === opt.id
                      ? 'bg-[#0E5F44] text-white border-[#0E5F44]'
                      : 'bg-[#FAF7F0] border-[#E5DEC9] text-[#171B18]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#171B18]">
                Charges mensuelles essentielles normales
              </h2>
              <p className="text-xs text-[#5A6058]">
                Estimez vos besoins mensuels réels en FCFA (base du calcul d’objectif brut).
              </p>
            </div>
            <span className="text-sm font-mono font-bold text-[#0E5F44] tabular-nums">
              Total : {formatFCFA(declaredTotalMonthly)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {CHARGE_FIELDS.map((field) => {
              const val = profile.monthlyFixedCharges[field.key];
              return (
                <div key={field.key} className="space-y-1.5">
                  <label htmlFor={`charge-${field.key}`} className="block text-xs font-semibold text-[#171B18]">
                    {field.label}
                  </label>
                  <div className="relative">
                    <input
                      id={`charge-${field.key}`}
                      type="text"
                      inputMode="numeric"
                      value={val > 0 ? val.toLocaleString('fr-FR') : ''}
                      placeholder="0"
                      onChange={(e) => handleChargeChange(field.key, e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 pr-14 text-sm font-mono font-semibold tabular-nums text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-[#5A6058]">
                      FCFA
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5A6058]">{field.hint}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
