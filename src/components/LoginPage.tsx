import React, { useRef, useState } from 'react';
import { ArrowRight, HardDrive, ShieldCheck, Upload } from 'lucide-react';
import { AirainState } from '../lib/types';
import { AfricanMotifRule, AirainLogo } from './AirainLogo';

interface LoginPageProps {
  isAuthChecking: boolean;
  isSigningIn: boolean;
  authError: string | null;
  hasLocalData: boolean;
  onGoogleSignIn: () => Promise<void>;
  onContinueLocal: () => void;
  onImportState: (imported: AirainState) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  isAuthChecking,
  isSigningIn,
  authError,
  hasLocalData,
  onGoogleSignIn,
  onContinueLocal,
  onImportState,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AirainState;
      if (parsed && Array.isArray(parsed.incomes) && Array.isArray(parsed.expenses)) {
        onImportState(parsed);
        onContinueLocal();
      } else {
        setImportError('Ce fichier ne correspond pas à une sauvegarde AIRAIN valide.');
      }
    } catch {
      setImportError('Impossible de lire ce fichier JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#171B18] flex flex-col justify-between">
      <AfricanMotifRule />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Colonne éditoriale : Valeurs bibliques, finance & enracinement africain */}
          <section className="lg:col-span-7 flex flex-col justify-between gap-8 py-2">
            <div className="space-y-6">
              <AirainLogo variant="lockup" size="lg" />

              <div className="space-y-4">
                <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-[#171B18] leading-[1.15] text-balance">
                  Honorez Dieu avec vos finances et bâtissez une croissance durable.
                </h1>
                <p className="text-base text-[#5A6058] leading-relaxed max-w-2xl">
                  Conçue pour les entrepreneurs et foyers chrétiens au Cameroun et en Afrique : chaque entrée en FCFA est répartie avec rigueur, les prémices en premier, puis vos charges, votre épargne et vos investissements.
                </p>
              </div>

              <blockquote className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-1.5">
                <p className="font-display text-base sm:text-lg font-semibold text-[#171B18] leading-snug">
                  « Honore l’Éternel avec tes biens, et avec les prémices de tout ton revenu. »
                </p>
                <footer className="text-xs font-medium text-[#754D12]">
                  Proverbes 3 : 9 · Fondement de la règle AIRAIN
                </footer>
              </blockquote>
            </div>

            {/* Règle chiffrée du Plan de redressement — transparence immédiate */}
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 space-y-3.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-bold text-[#171B18]">
                  Plan de redressement · Exemple sur 100 000 FCFA (Phase 1)
                </h2>
                <span className="text-xs font-mono text-[#5A6058] tabular-nums">
                  10 % dîme puis 70 / 20 / 5 / 5 → 40 / 20 / 20 / 20
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {[
                  { label: 'Dîmes (10 %)', amount: '10 000 F', accent: 'text-[#9C6B21] bg-[#F9F3E6] border-[#9C6B21]/25' },
                  { label: 'Dépenses', amount: '63 000 F', accent: 'text-[#171B18] bg-[#FAF7F0] border-[#E5DEC9]' },
                  { label: 'Épargne', amount: '18 000 F', accent: 'text-[#0E5F44] bg-[#EDF5F1] border-[#0E5F44]/20' },
                  { label: 'Invest.', amount: '4 500 F', accent: 'text-[#0E5F44] bg-[#EDF5F1] border-[#0E5F44]/20' },
                  { label: 'Plaisir & Dons', amount: '4 500 F', accent: 'text-[#754D12] bg-[#FAF7F0] border-[#E5DEC9]' },
                ].map((cell) => (
                  <div key={cell.label} className={`rounded-xl border px-3 py-2.5 ${cell.accent}`}>
                    <div className="text-[11px] font-medium truncate opacity-85">{cell.label}</div>
                    <div className="text-sm font-mono font-bold tabular-nums mt-0.5">{cell.amount}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Colonne droite : Panneau de connexion */}
          <section className="lg:col-span-5 flex flex-col justify-center">
            <div className="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
              <div className="h-1 w-full bg-[#9C6B21]" />

              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-1.5">
                  <h2 className="font-display text-2xl font-bold text-[#171B18]">
                    Connexion à votre espace
                  </h2>
                  <p className="text-sm text-[#5A6058] leading-relaxed">
                    Synchronisez vos enveloppes et projets en ligne avec Google ou travaillez uniquement sur cet appareil.
                  </p>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318] leading-relaxed"
                  >
                    {authError}
                  </div>
                )}

                {importError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318]"
                  >
                    {importError}
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={isAuthChecking || isSigningIn}
                    onClick={onGoogleSignIn}
                    className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold hover:bg-[#0A4833] disabled:opacity-60 transition-colors flex items-center justify-center gap-3 cursor-pointer"
                  >
                    <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                        />
                      </svg>
                    </span>
                    <span>
                      {isSigningIn
                        ? 'Connexion Google en cours...'
                        : isAuthChecking
                          ? 'Vérification de session...'
                          : 'Se connecter avec Google'}
                    </span>
                  </button>

                  <div className="relative flex items-center py-1.5">
                    <div className="flex-1 border-t border-[#E5DEC9]" />
                    <span className="px-3 text-xs text-[#5A6058]">ou</span>
                    <div className="flex-1 border-t border-[#E5DEC9]" />
                  </div>

                  <button
                    type="button"
                    onClick={onContinueLocal}
                    className="w-full min-h-[50px] px-5 py-3 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-[#171B18] text-sm font-semibold hover:border-[#9C6B21] hover:bg-[#F3EFE6] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2.5 text-left">
                      <HardDrive className="w-4 h-4 text-[#9C6B21] shrink-0" />
                      <span>
                        {hasLocalData
                          ? 'Reprendre mes données locales'
                          : 'Continuer sur cet appareil uniquement'}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#5A6058] shrink-0" />
                  </button>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E5DEC9]">
                  <div className="flex items-start gap-2.5 text-xs text-[#5A6058] leading-relaxed">
                    <ShieldCheck className="w-4 h-4 text-[#0E5F44] shrink-0 mt-0.5" />
                    <span>
                      Vos données restent privées sur votre appareil par défaut. La connexion Google ajoute une sauvegarde chiffrée pour changer de téléphone sans rien perdre.
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#754D12] hover:text-[#171B18] transition-colors py-1"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Restaurer une sauvegarde locale (.json)
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#E5DEC9] bg-white/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6058]">
          <span>AIRAIN · Gestion financière chrétienne &amp; croissance entrepreneuriale (FCFA)</span>
          <span>Outil d’organisation — ne constitue pas un conseil financier réglementé.</span>
        </div>
      </footer>
    </div>
  );
};
