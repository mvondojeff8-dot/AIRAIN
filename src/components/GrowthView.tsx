import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { formatFCFA } from '../lib/allocation';
import { GrowthIdea, IdeaStage } from '../lib/types';

interface GrowthViewProps {
  ideas: GrowthIdea[];
  onAddIdea: (idea: GrowthIdea) => void;
  onUpdateIdea: (idea: GrowthIdea) => void;
  onDeleteIdea: (id: string) => void;
}

const DOMAIN_SUGGESTIONS = [
  'Agro-transformation locale',
  'E-commerce WhatsApp',
  'Services numériques & B2B',
  'Logistique & livraison urbaine',
  'Élevage & aviculture',
  'Formation pratique & coaching',
];

const STAGE_LABELS: Record<IdeaStage, string> = {
  idee: 'Idée',
  preparation: 'En préparation',
  lancement: 'En lancement',
  actif: 'Actif',
};

export const GrowthView: React.FC<GrowthViewProps> = ({
  ideas,
  onAddIdea,
  onUpdateIdea,
  onDeleteIdea,
}) => {
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [domain, setDomain] = useState('Agro-transformation locale');
  const [capitalRaw, setCapitalRaw] = useState('');
  const [notes, setNotes] = useState('');

  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(ideas[0]?.id ?? null);
  const [generatingForId, setGeneratingForId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [newTaskText, setNewTaskText] = useState('');

  const selectedIdea = ideas.find((i) => i.id === selectedIdeaId) || ideas[0] || null;

  const handleCreateIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !domain.trim()) return;
    const capital = Math.max(0, parseInt(capitalRaw.replace(/\D/g, ''), 10) || 0);
    const created: GrowthIdea = {
      id: `idea_${Date.now()}`,
      title: title.trim(),
      domain: domain.trim(),
      stage: 'idee',
      estimatedCapital: capital,
      notes: notes.trim() || undefined,
      advice: [],
      learningPlan: [],
      launchPlan: [],
      trainingLinks: [],
      searchSuggestions: [],
      checklist: [],
      createdAtIso: new Date().toISOString(),
    };
    onAddIdea(created);
    setSelectedIdeaId(created.id);
    setTitle('');
    setCapitalRaw('');
    setNotes('');
    setShowNewForm(false);
  };

  const handleGeneratePlan = async (idea: GrowthIdea) => {
    setAiError(null);
    setGeneratingForId(idea.id);
    try {
      const res = await fetch('/api/ai/income-growth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: idea.domain,
          title: idea.title,
          estimatedCapital: idea.estimatedCapital,
          notes: idea.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Impossible de générer le plan.');
      }

      const plan = data.plan || {};
      const checklistItems = Array.isArray(plan.checklist)
        ? plan.checklist.map((label: string, idx: number) => ({
            id: `step_${Date.now()}_${idx}`,
            label: String(label),
            done: false,
          }))
        : idea.checklist;

      onUpdateIdea({
        ...idea,
        advice: Array.isArray(plan.advice) ? plan.advice : [],
        learningPlan: Array.isArray(plan.learningPlan) ? plan.learningPlan : [],
        launchPlan: Array.isArray(plan.launchPlan) ? plan.launchPlan : [],
        searchSuggestions: Array.isArray(plan.searchSuggestions) ? plan.searchSuggestions : [],
        trainingLinks: Array.isArray(data.trainingLinks) ? data.trainingLinks : [],
        checklist: checklistItems.length > 0 ? checklistItems : idea.checklist,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Erreur réseau.');
    } finally {
      setGeneratingForId(null);
    }
  };

  const toggleChecklistItem = (idea: GrowthIdea, itemId: string) => {
    const nextChecklist = idea.checklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c,
    );
    onUpdateIdea({ ...idea, checklist: nextChecklist });
  };

  const handleAddCustomTask = (e: React.FormEvent, idea: GrowthIdea) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    onUpdateIdea({
      ...idea,
      checklist: [
        ...idea.checklist,
        { id: `task_${Date.now()}`, label: newTaskText.trim(), done: false },
      ],
    });
    setNewTaskText('');
  };

  return (
    <div className="space-y-6">
      {/* En-tête Module 3 */}
      <section className="bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="text-xl sm:text-2xl font-bold text-[#171B18]">
            Multiplication des revenus &amp; Déploiement
          </h1>
          <p className="text-xs sm:text-sm text-[#5A6058] leading-relaxed">
            Notez vos pistes d’activités, obtenez un plan d’apprentissage et de lancement concret pour le marché camerounais, et suivez chaque étape jusqu’aux premiers encaissements. Aucun gain garanti.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm(!showNewForm)}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#0A4833] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Nouvelle idée
        </button>
      </section>

      {/* Formulaire Nouvelle Idée */}
      {showNewForm && (
        <section className="bg-white border border-[#0E5F44]/40 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171B18]">Ajouter une piste de revenu</h2>
          <form onSubmit={handleCreateIdea} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="idea-title" className="block text-xs font-semibold text-[#171B18]">
                  Titre de l’idée ou offre
                </label>
                <input
                  id="idea-title"
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex : Jus naturels conditionnés pour bureaux à Douala"
                  className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="idea-capital" className="block text-xs font-semibold text-[#171B18]">
                  Capital de départ envisagé (FCFA)
                </label>
                <input
                  id="idea-capital"
                  type="text"
                  inputMode="numeric"
                  value={capitalRaw}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setCapitalRaw(digits ? Number(digits).toLocaleString('fr-FR') : '');
                  }}
                  placeholder="Ex : 50 000"
                  className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm font-mono font-semibold tabular-nums text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="idea-domain" className="block text-xs font-semibold text-[#171B18]">
                Domaine choisi
              </label>
              <input
                id="idea-domain"
                type="text"
                required
                maxLength={80}
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
              />
              <div className="flex flex-wrap gap-1.5">
                {DOMAIN_SUGGESTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDomain(d)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      domain === d
                        ? 'bg-[#0E5F44] text-white'
                        : 'bg-[#FAF7F0] border border-[#E5DEC9] text-[#5A6058] hover:text-[#171B18]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="idea-notes" className="block text-xs font-semibold text-[#171B18]">
                Notes rapides (clients visés, contraintes, atouts)
              </label>
              <textarea
                id="idea-notes"
                rows={2}
                maxLength={800}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-3 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
              />
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E5DEC9] text-sm font-semibold text-[#5A6058]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold hover:bg-[#0A4833]"
              >
                Ajouter au carnet
              </button>
            </div>
          </form>
        </section>
      )}

      {aiError && (
        <div className="bg-[#FEF3F2] border border-[#B42318]/25 rounded-xl p-4 text-sm text-[#B42318] flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{aiError}</span>
        </div>
      )}

      {/* Liste des idées + Espace de déploiement */}
      {ideas.length === 0 ? (
        <div className="bg-white border border-[#E5DEC9] rounded-2xl p-8 text-center space-y-3">
          <Lightbulb className="w-8 h-8 text-[#0E5F44] mx-auto" />
          <h2 className="text-base font-bold text-[#171B18]">Votre carnet d’idées est vide</h2>
          <p className="text-xs text-[#5A6058] max-w-md mx-auto">
            Ajoutez une première idée ou un domaine à explorer. Vous pourrez ensuite générer un plan d’apprentissage, un plan de lancement sur 30 jours et des pistes de formation vérifiées.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Colonne gauche : Carnet */}
          <aside className="lg:col-span-4 space-y-2.5">
            {ideas.map((idea) => {
              const doneCount = idea.checklist.filter((c) => c.done).length;
              const totalCount = idea.checklist.length;
              const isSelected = selectedIdea?.id === idea.id;
              return (
                <div
                  key={idea.id}
                  onClick={() => setSelectedIdeaId(idea.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedIdeaId(idea.id);
                  }}
                  className={`w-full text-left rounded-2xl border p-4 cursor-pointer transition-colors space-y-2 ${
                    isSelected
                      ? 'bg-white border-[#0E5F44] shadow-xs'
                      : 'bg-white border-[#E5DEC9] hover:border-[#0E5F44]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#171B18] leading-snug">{idea.title}</h3>
                    <button
                      type="button"
                      aria-label="Supprimer cette idée"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteIdea(idea.id);
                      }}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5A6058] hover:text-[#B42318] hover:bg-[#FEF3F2]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#5A6058]">
                    {idea.domain} · {STAGE_LABELS[idea.stage]} · Capital {formatFCFA(idea.estimatedCapital)}
                  </p>
                  {totalCount > 0 && (
                    <div className="text-[11px] font-mono text-[#0E5F44]">
                      Déploiement : {doneCount}/{totalCount} étapes validées
                    </div>
                  )}
                </div>
              );
            })}
          </aside>

          {/* Colonne droite : Plan & Suivi du déploiement */}
          {selectedIdea && (
            <div className="lg:col-span-8 bg-white border border-[#E5DEC9] rounded-2xl p-5 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#5A6058]">
                    {selectedIdea.domain} · Capital estimé : {formatFCFA(selectedIdea.estimatedCapital)}
                  </p>
                  <h2 className="text-xl font-bold text-[#171B18]">{selectedIdea.title}</h2>
                  {selectedIdea.notes && (
                    <p className="text-xs text-[#5A6058] pt-1">{selectedIdea.notes}</p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={generatingForId === selectedIdea.id}
                  onClick={() => handleGeneratePlan(selectedIdea)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0E5F44] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#0A4833] disabled:opacity-50 whitespace-nowrap"
                >
                  {generatingForId === selectedIdea.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Structuration IA...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      {selectedIdea.launchPlan.length > 0 ? 'Actualiser le plan IA' : 'Générer plan & formations'}
                    </>
                  )}
                </button>
              </div>

              {/* Sélecteur d'étape de déploiement */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-[#171B18]">Étape de déploiement</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['idee', 'preparation', 'lancement', 'actif'] as IdeaStage[]).map((stage) => (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => onUpdateIdea({ ...selectedIdea, stage })}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                        selectedIdea.stage === stage
                          ? 'bg-[#0E5F44] text-white border-[#0E5F44]'
                          : 'bg-[#FAF7F0] border-[#E5DEC9] text-[#5A6058] hover:text-[#171B18]'
                      }`}
                    >
                      {STAGE_LABELS[stage]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Conseils + Plans */}
              {selectedIdea.advice.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#171B18]">Conseils terrain</h3>
                    <ul className="space-y-2 text-xs text-[#171B18] leading-relaxed list-disc pl-4">
                      {selectedIdea.advice.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#171B18]">Plan d’apprentissage</h3>
                    <ul className="space-y-2 text-xs text-[#171B18] leading-relaxed list-disc pl-4">
                      {selectedIdea.learningPlan.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-xl p-4 space-y-2">
                    <h3 className="text-xs font-bold text-[#171B18]">Plan de lancement</h3>
                    <ul className="space-y-2 text-xs text-[#171B18] leading-relaxed list-disc pl-4">
                      {selectedIdea.launchPlan.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Formations vérifiées & Suggestions de recherche */}
              {(selectedIdea.trainingLinks.length > 0 || selectedIdea.searchSuggestions.length > 0) && (
                <div className="space-y-4 pt-2 border-t border-[#E5DEC9]">
                  {selectedIdea.trainingLinks.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-[#171B18]">
                        Portails de formation vérifiés (catalogue validé)
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {selectedIdea.trainingLinks.map((link, idx) => (
                          <a
                            key={idx}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-3 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] hover:border-[#0E5F44] transition-colors flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#171B18] truncate">{link.title}</p>
                              <p className="text-[11px] text-[#5A6058] mt-0.5">
                                {link.isPaid ? 'Payant / Certification' : 'Gratuit'}
                                {link.sourceDate ? ` · ${link.sourceDate}` : ''}
                              </p>
                            </div>
                            <ExternalLink className="w-4 h-4 text-[#0E5F44] shrink-0 mt-0.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedIdea.searchSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-[#171B18]">
                        Suggestions de recherche (pour explorer sans lien inventé)
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {selectedIdea.searchSuggestions.map((q, idx) => (
                          <a
                            key={idx}
                            href={`https://www.google.com/search?q=${encodeURIComponent(q)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3 py-2 rounded-xl border border-[#E5DEC9] bg-white hover:border-[#0E5F44] text-xs font-medium text-[#171B18] inline-flex items-center gap-2 transition-colors"
                          >
                            <Search className="w-3.5 h-3.5 text-[#0E5F44] shrink-0" />
                            <span>{q}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Suivi du déploiement (Checklist interactive) */}
              <div className="space-y-3 pt-2 border-t border-[#E5DEC9]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#171B18]">Suivi du déploiement</h3>
                  {selectedIdea.checklist.length > 0 && (
                    <span className="text-xs font-mono font-semibold text-[#0E5F44] tabular-nums">
                      {selectedIdea.checklist.filter((c) => c.done).length} / {selectedIdea.checklist.length}
                    </span>
                  )}
                </div>

                {selectedIdea.checklist.length > 0 && (
                  <ul className="space-y-2">
                    {selectedIdea.checklist.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleChecklistItem(selectedIdea, item.id)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] hover:bg-white text-left flex items-center gap-3 transition-colors"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              item.done
                                ? 'bg-[#0E5F44] border-[#0E5F44] text-white'
                                : 'bg-white border-[#5A6058]/40'
                            }`}
                          >
                            {item.done && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <span
                            className={`text-xs sm:text-sm ${
                              item.done ? 'line-through text-[#5A6058]' : 'text-[#171B18]'
                            }`}
                          >
                            {item.label}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={(e) => handleAddCustomTask(e, selectedIdea)} className="flex gap-2">
                  <input
                    type="text"
                    maxLength={240}
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    placeholder="Ajouter une action de déploiement..."
                    className="flex-1 min-h-[44px] rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                  />
                  <button
                    type="submit"
                    disabled={!newTaskText.trim()}
                    className="min-h-[44px] px-4 rounded-xl bg-[#171B18] text-white text-xs font-semibold hover:bg-[#2A302C] disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    Ajouter
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
