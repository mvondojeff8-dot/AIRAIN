import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, RotateCcw, Send, X } from 'lucide-react';
import {
  formatFCFA,
  getActivePlanDetails,
  getLocalTodayIso,
  summarizeEnvelopes,
  summarizeIncomeSources,
  sumMonthlyCharges,
} from '../lib/allocation';
import { AirainState } from '../lib/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timeLabel: string;
}

interface MatthieuChatbotProps {
  state: AirainState;
}

const STARTER_PROMPTS = [
  'Fais le point sur mes enveloppes et dîmes',
  'Répartis 150 000 FCFA selon mon plan actif',
  'Explique-moi les 4 phases du plan de redressement',
  'Un principe biblique pour discipliner mes finances',
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: 'matthieu-welcome',
    role: 'assistant',
    text: 'Paix et grâce ! Je suis Matthieu, votre assistant d’intendance AIRAIN. Posez-moi une question sur votre Plan de redressement (dîme 10 % non négociable, Phases 1 à 4), vos enveloppes, vos charges ou vos projets en FCFA.',
    timeLabel: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  };
}

export const MatthieuChatbot: React.FC<MatthieuChatbotProps> = ({ state }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, isSending]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [open]);

  const financialContext = useMemo(() => {
    const today = getLocalTodayIso();
    const activePlan = getActivePlanDetails(state.profile.allocationPlan, today);
    const summary = summarizeEnvelopes(state.incomes, state.expenses, today);
    const totalGross = state.incomes.reduce((acc, i) => acc + i.amount, 0);
    const totalSpent = state.expenses.reduce((acc, e) => acc + e.amount, 0);
    const declaredMonthlyCharges = sumMonthlyCharges(state.profile.monthlyFixedCharges);
    const requiredMonthlyGross =
      declaredMonthlyCharges > 0 ? Math.ceil(declaredMonthlyCharges / activePlan.essentialGrossRatio) : 0;
    const distinctMonths = new Set(state.incomes.map((i) => i.date.slice(0, 7)));
    const avgMonthlyGross =
      state.incomes.length > 0 ? Math.round(totalGross / Math.max(1, distinctMonths.size)) : 0;
    const topSources = summarizeIncomeSources(state.incomes, state.profile.customSources)
      .slice(0, 5)
      .map((s) => `${s.label}: ${formatFCFA(s.totalAmount)} (${s.count} entrées)`);

    return {
      ville: state.profile.city,
      situation: `${state.profile.maritalStatus}, ${state.profile.childrenCount} enfant(s)`,
      planActif: {
        mode: activePlan.mode,
        libelle: activePlan.label,
        formule: activePlan.formulaSummary,
        dimePourcentBrut: activePlan.dimePercent,
        moisPlan: activePlan.elapsedMonth,
        repartitionRestePourcent: activePlan.resteSplits,
        partEssentiellesSurBrutPourcent: Math.round(activePlan.essentialGrossRatio * 1000) / 10,
      },
      totalRevenusBrutsFCFA: totalGross,
      totalDepensesSaisiesFCFA: totalSpent,
      nombreEntrees: state.incomes.length,
      dimesEnRetardNombre: summary.dime.overdueCount,
      dimesEnRetardMontantFCFA: summary.dime.overdueAmount,
      dimesEnAttenteMontantFCFA: summary.dime.pendingAmount,
      enveloppes: {
        dime: { alloue: summary.dime.allocated, depense: summary.dime.spent, etat: summary.dime.executionState },
        essentielles: { alloue: summary.essentielles.allocated, depense: summary.essentielles.spent, etat: summary.essentielles.executionState },
        epargne: { alloue: summary.epargne.allocated, depense: summary.epargne.spent, etat: summary.epargne.executionState },
        investissement: { alloue: summary.investissement.allocated, depense: summary.investissement.spent, etat: summary.investissement.executionState },
        loisirs: { alloue: summary.loisirs.allocated, depense: summary.loisirs.spent, etat: summary.loisirs.executionState },
      },
      chargesMensuellesDeclareesFCFA: declaredMonthlyCharges,
      moyenneMensuelleEntreesFCFA: avgMonthlyGross,
      objectifBrutMensuelFCFA: requiredMonthlyGross,
      ecartCroissanceMensuelFCFA: Math.max(0, requiredMonthlyGross - avgMonthlyGross),
      topSourcesRevenus: topSources,
      nombreIdeesCroissance: state.ideas.length,
    };
  }, [state]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    setErrorMsg(null);
    const nowLabel = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timeLabel: nowLabel,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsSending(true);

    try {
      const apiMessages = nextMessages
        .filter((m) => m.id !== 'matthieu-welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/ai/matthieu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          financialContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Matthieu est temporairement indisponible.');
      }

      const replyMsg: ChatMessage = {
        id: `mat_${Date.now()}`,
        role: 'assistant',
        text: String(data.reply || ''),
        timeLabel: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, replyMsg]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de connexion avec Matthieu.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleResetChat = () => {
    setMessages([createWelcomeMessage()]);
    setErrorMsg(null);
  };

  return (
    <>
      {/* Bouton d'ouverture flottant */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ouvrir le chatbot Matthieu"
          className="fixed bottom-18 right-4 md:bottom-6 md:right-6 z-40 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[#171B18] text-white border border-[#9C6B21]/60 shadow-lg hover:bg-[#262C27] active:scale-[0.98] transition-all inline-flex items-center gap-2.5 cursor-pointer"
        >
          <span className="w-7 h-7 rounded-lg bg-[#9C6B21] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
            M
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Matthieu</span>
          <MessageCircle className="w-4 h-4 text-[#E5DEC9] shrink-0 hidden sm:block" />
        </button>
      )}

      {/* Fenêtre / Tiroir du Chatbot Matthieu */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-end justify-end bg-[#171B18]/35 sm:bg-transparent sm:pointer-events-none p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="matthieu-title"
        >
          <section className="pointer-events-auto w-full sm:w-[420px] h-[86vh] sm:h-[600px] max-h-[88vh] bg-white border border-[#E5DEC9] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            {/* Barre Airain en tête */}
            <div className="h-1 w-full bg-[#9C6B21] shrink-0" />

            <header className="px-4 py-3.5 border-b border-[#E5DEC9] bg-[#FAF7F0] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#9C6B21] text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                  M
                </div>
                <div className="min-w-0">
                  <h2 id="matthieu-title" className="font-display text-base font-bold text-[#171B18] leading-tight">
                    Matthieu
                  </h2>
                  <p className="text-[11px] text-[#5A6058] truncate">
                    Assistant d’intendance AIRAIN · FCFA
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Nouvelle discussion"
                  aria-label="Nouvelle discussion"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A6058] hover:text-[#171B18] hover:bg-white transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fermer Matthieu"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5A6058] hover:text-[#171B18] hover:bg-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Zone des messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-white">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#0E5F44] text-white rounded-br-sm'
                        : 'bg-[#FAF7F0] border border-[#E5DEC9] text-[#171B18] rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] font-mono text-[#5A6058] mt-1 px-1 tabular-nums">
                    {msg.role === 'user' ? 'Vous' : 'Matthieu'} · {msg.timeLabel}
                  </span>
                </div>
              ))}

              {/* Suggestions de démarrage quand la conversation débute */}
              {messages.length === 1 && !isSending && (
                <div className="pt-1 space-y-2">
                  <p className="text-[11px] font-medium text-[#5A6058]">Questions rapides :</p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] hover:border-[#9C6B21] text-xs font-medium text-[#171B18] text-left transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isSending && (
                <div className="flex items-start">
                  <div className="bg-[#FAF7F0] border border-[#E5DEC9] rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-[#5A6058]">
                    Matthieu prépare sa réponse...
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#B42318]/25 bg-[#FEF3F2] px-3.5 py-2.5 text-xs text-[#B42318]"
                >
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Zone de saisie */}
            <div className="border-t border-[#E5DEC9] bg-[#FAF7F0] p-3 space-y-2 shrink-0 pb-safe">
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={1500}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Écrire à Matthieu..."
                  className="flex-1 min-h-[44px] rounded-xl border border-[#E5DEC9] bg-white px-3.5 text-sm text-[#171B18] focus:outline-none focus:ring-2 focus:ring-[#0E5F44]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isSending}
                  aria-label="Envoyer le message"
                  className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#0E5F44] text-white flex items-center justify-center hover:bg-[#0A4833] disabled:opacity-40 transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              <p className="text-[10px] text-[#5A6058] text-center">
                Matthieu est un assistant IA — il ne remplace pas un conseiller financier.
              </p>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
