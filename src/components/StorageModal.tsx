import React, { useRef } from 'react';
import { User } from 'firebase/auth';
import { Cloud, Download, HardDrive, LogIn, LogOut, RefreshCw, ShieldCheck, Upload, X } from 'lucide-react';
import { AirainState } from '../lib/types';
import { AirainLogo } from './AirainLogo';

interface StorageModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isSyncing: boolean;
  syncError: string | null;
  lastSyncedAt: string | null;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onManualSync: () => Promise<void>;
  onOpenLoginPage: () => void;
  state: AirainState;
  onImportState: (imported: AirainState) => void;
}

export const StorageModal: React.FC<StorageModalProps> = ({
  open,
  onClose,
  user,
  isSyncing,
  syncError,
  lastSyncedAt,
  onGoogleSignIn,
  onGoogleSignOut,
  onManualSync,
  onOpenLoginPage,
  state,
  onImportState,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = React.useState<string | null>(null);

  if (!open) return null;

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `airain-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AirainState;
      if (parsed && Array.isArray(parsed.incomes) && Array.isArray(parsed.expenses)) {
        onImportState(parsed);
        onClose();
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171B18]/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="storage-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-[#E5DEC9] shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-[#E5DEC9] rounded-full mx-auto my-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5DEC9]">
          <div className="flex items-center gap-3">
            <AirainLogo variant="mark" size="sm" />
            <div>
              <h2 id="storage-modal-title" className="font-display text-lg font-bold text-[#171B18]">
                Compte &amp; Sauvegarde
              </h2>
              <p className="text-xs text-[#5A6058]">
                Confidentialité locale ou synchronisation Google
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5A6058] hover:bg-[#FAF7F0] hover:text-[#171B18] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Mode local */}
          <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#E5DEC9] space-y-2">
            <div className="flex items-center gap-2.5">
              <HardDrive className="w-5 h-5 text-[#9C6B21]" />
              <h3 className="text-sm font-semibold text-[#171B18]">
                Stockage local actif sur cet appareil
              </h3>
            </div>
            <p className="text-xs text-[#5A6058] leading-relaxed">
              Vos entrées de revenus, dépenses, profil et idées sont enregistrés directement sur votre appareil. Vous pouvez utiliser AIRAIN sans créer de compte.
            </p>
          </div>

          {/* Synchronisation Google optionnelle */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-[#0E5F44]" />
              <h3 className="text-sm font-semibold text-[#171B18]">
                Synchronisation en ligne (Compte Google)
              </h3>
            </div>

            {user ? (
              <div className="p-4 rounded-xl border border-[#0E5F44]/30 bg-[#EDF5F1] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#171B18] truncate">
                      {user.displayName || 'Compte Google connecté'}
                    </p>
                    <p className="text-xs text-[#5A6058] truncate">{user.email}</p>
                    {lastSyncedAt && (
                      <p className="text-xs text-[#0E5F44] mt-1 font-mono tabular-nums">
                        Dernière synchronisation : {new Date(lastSyncedAt).toLocaleTimeString('fr-FR')}
                      </p>
                    )}
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#0E5F44] shrink-0" />
                </div>

                {syncError && (
                  <p className="text-xs text-[#B42318] bg-white/80 rounded-lg p-2 border border-[#B42318]/20">
                    {syncError}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={onManualSync}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0E5F44] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#0A4833] disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? 'Synchronisation...' : 'Synchroniser'}
                  </button>
                  <button
                    type="button"
                    onClick={onGoogleSignOut}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#E5DEC9] text-[#171B18] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#FAF7F0] transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    Déconnecter
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#5A6058] leading-relaxed">
                  Optionnel : connectez un compte Google pour sauvegarder et retrouver vos données sur plusieurs téléphones ou navigateurs.
                </p>
                {syncError && (
                  <p className="text-xs text-[#B42318] bg-[#FEF3F2] rounded-lg p-2.5 border border-[#B42318]/20">
                    {syncError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onGoogleSignIn}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0E5F44] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#0A4833] disabled:opacity-60 transition-colors"
                >
                  <Cloud className="w-4 h-4" />
                  Connecter mon compte Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLoginPage();
                  }}
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] text-xs font-semibold text-[#754D12] hover:text-[#171B18] flex items-center justify-center gap-2 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  Afficher la page de connexion
                </button>
              </div>
            )}
          </div>

          {/* Export / Import manuel JSON */}
          <div className="pt-4 border-t border-[#E5DEC9] space-y-3">
            <h3 className="text-sm font-semibold text-[#171B18]">
              Sauvegarde manuelle (fichier local)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E5DEC9] bg-white text-xs font-semibold text-[#171B18] flex items-center justify-center gap-2 hover:bg-[#FAF7F0] transition-colors"
              >
                <Download className="w-4 h-4 text-[#0E5F44]" />
                Exporter JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#E5DEC9] bg-white text-xs font-semibold text-[#171B18] flex items-center justify-center gap-2 hover:bg-[#FAF7F0] transition-colors"
              >
                <Upload className="w-4 h-4 text-[#0E5F44]" />
                Importer JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {importError && (
              <p className="text-xs text-[#B42318] bg-[#FEF3F2] border border-[#B42318]/20 rounded-lg p-2.5">
                {importError}
              </p>
            )}
          </div>

          <p className="text-[11px] text-[#5A6058] leading-relaxed border-t border-[#E5DEC9] pt-3">
            AIRAIN est un outil d’organisation financière personnelle et entrepreneuriale. L’application ne fournit pas de conseil financier réglementé et ne garantit aucun rendement.
          </p>
        </div>
      </div>
    </div>
  );
};
