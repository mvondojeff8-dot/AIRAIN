import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { BarChart3, Cloud, Compass, HardDrive, TrendingUp, Wallet } from 'lucide-react';
import { AfricanMotifRule, AirainLogo } from './components/AirainLogo';
import { AllocationView } from './components/AllocationView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GrowthView } from './components/GrowthView';
import { LivingStandardView } from './components/LivingStandardView';
import { LoginPage } from './components/LoginPage';
import { MatthieuChatbot } from './components/MatthieuChatbot';
import { ReportsView } from './components/ReportsView';
import { StorageModal } from './components/StorageModal';
import {
  calculateAllocation,
  createDefaultEnvelopeStatuses,
  getDefaultAllocationPlan,
  getIncomeEnvelopeStatus,
  getLocalTodayIso,
} from './lib/allocation';
import {
  auth,
  signInWithGoogle,
  signOutGoogle,
  testFirestoreConnection,
} from './lib/firebase';
import {
  DEFAULT_PROFILE,
  deleteExpenseFromCloud,
  deleteIdeaFromCloud,
  deleteIncomeFromCloud,
  ensureUserDoc,
  fetchCloudStateAndMerge,
  loadLocalState,
  saveLocalState,
  syncExpenseToCloud,
  syncIdeaToCloud,
  syncIncomeToCloud,
} from './lib/storage';
import {
  AirainState,
  AllocationPlanConfig,
  EnvelopeExecutionStatus,
  EnvelopeKey,
  ExpenseEntry,
  GrowthIdea,
  IncomeEntry,
  LivingProfile,
} from './lib/types';

type NavTab = 'allocation' | 'living' | 'growth' | 'reports';

const SESSION_MODE_KEY = 'airain_session_mode';

const TABS: Array<{ id: NavTab; label: string; icon: typeof Wallet }> = [
  { id: 'allocation', label: 'Répartition', icon: Wallet },
  { id: 'living', label: 'Niveau de vie', icon: Compass },
  { id: 'growth', label: 'Croissance', icon: TrendingUp },
  { id: 'reports', label: 'États', icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('allocation');
  const [state, setState] = useState<AirainState>(() => loadLocalState());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasEnteredLocal, setHasEnteredLocal] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SESSION_MODE_KEY) === 'local';
    } catch {
      return false;
    }
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const profileSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (profileSyncTimerRef.current) {
        clearTimeout(profileSyncTimerRef.current);
      }
    };
  }, []);

  // Persistance locale systématique à chaque changement
  useEffect(() => {
    saveLocalState(state);
  }, [state]);

  // Validation connexion Firestore au démarrage & écoute authentification Google
  useEffect(() => {
    testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setIsSyncing(true);
        setSyncError(null);
        try {
          const merged = await fetchCloudStateAndMerge(
            firebaseUser.uid,
            loadLocalState(),
            firebaseUser.displayName,
          );
          setState(merged);
          setLastSyncedAt(new Date().toISOString());
        } catch (err) {
          setSyncError(
            err instanceof Error ? err.message : 'Erreur lors de la synchronisation Google.',
          );
        } finally {
          setIsSyncing(false);
        }
      }
    });

    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setSyncError(null);
    setIsSyncing(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Connexion Google annulée ou refusée.');
      setIsSyncing(false);
    }
  };

  const handleContinueLocal = () => {
    try {
      localStorage.setItem(SESSION_MODE_KEY, 'local');
    } catch {
      // Ignore storage quota issues
    }
    setHasEnteredLocal(true);
  };

  const handleOpenLoginPage = () => {
    try {
      localStorage.removeItem(SESSION_MODE_KEY);
    } catch {
      // Ignore
    }
    setHasEnteredLocal(false);
  };

  const handleGoogleSignOut = async () => {
    setSyncError(null);
    await signOutGoogle();
    setLastSyncedAt(null);
    setStorageModalOpen(false);
    handleOpenLoginPage();
  };

  const handleManualSync = async () => {
    if (!user) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const merged = await fetchCloudStateAndMerge(user.uid, state, user.displayName);
      setState(merged);
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Erreur de synchronisation.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAddIncome = (payload: {
    amount: number;
    date: string;
    source: string;
    note?: string;
  }) => {
    const entry: IncomeEntry = {
      id: `inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      amount: Math.round(payload.amount),
      date: payload.date,
      source: payload.source,
      note: payload.note,
      allocation: calculateAllocation(payload.amount, state.profile.allocationPlan, getLocalTodayIso()),
      envelopeStatuses: createDefaultEnvelopeStatuses(),
      createdAtIso: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      incomes: [entry, ...prev.incomes],
    }));

    if (user) {
      syncIncomeToCloud(user.uid, entry, state.profile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur sync revenu.'),
      );
    }
  };

  const handleToggleIncomeEnvelopeStatus = (incomeId: string, envelope: EnvelopeKey) => {
    const target = state.incomes.find((inc) => inc.id === incomeId);
    if (!target) return;

    const current = getIncomeEnvelopeStatus(target, envelope);
    const nextStatus: EnvelopeExecutionStatus = current === 'effectue' ? 'en_attente' : 'effectue';
    const baseStatuses = target.envelopeStatuses ?? createDefaultEnvelopeStatuses();
    const updatedEntry: IncomeEntry = {
      ...target,
      envelopeStatuses: {
        ...baseStatuses,
        [envelope]: nextStatus,
      },
    };

    setState((prev) => ({
      ...prev,
      incomes: prev.incomes.map((inc) => (inc.id === incomeId ? updatedEntry : inc)),
    }));

    if (user) {
      syncIncomeToCloud(user.uid, updatedEntry, state.profile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur mise à jour état.'),
      );
    }
  };

  const handleSetAllEnvelopeStatus = (envelope: EnvelopeKey, nextStatus: EnvelopeExecutionStatus) => {
    const changedEntries: IncomeEntry[] = [];
    const nextIncomes = state.incomes.map((inc) => {
      const current = getIncomeEnvelopeStatus(inc, envelope);
      if (current === nextStatus) return inc;
      const baseStatuses = inc.envelopeStatuses ?? createDefaultEnvelopeStatuses();
      const updated: IncomeEntry = {
        ...inc,
        envelopeStatuses: {
          ...baseStatuses,
          [envelope]: nextStatus,
        },
      };
      changedEntries.push(updated);
      return updated;
    });

    if (changedEntries.length === 0) return;

    setState((prev) => ({
      ...prev,
      incomes: nextIncomes,
    }));

    if (user) {
      for (const entry of changedEntries) {
        syncIncomeToCloud(user.uid, entry, state.profile, user.displayName).catch((err) =>
          setSyncError(err instanceof Error ? err.message : 'Erreur mise à jour état enveloppe.'),
        );
      }
    }
  };

  const handleDeleteIncome = (id: string) => {
    setState((prev) => ({
      ...prev,
      incomes: prev.incomes.filter((i) => i.id !== id),
    }));
    if (user) {
      deleteIncomeFromCloud(user.uid, id).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur suppression revenu.'),
      );
    }
  };

  const handleAddExpense = (payload: {
    amount: number;
    envelope: EnvelopeKey;
    date: string;
    label: string;
  }) => {
    const entry: ExpenseEntry = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      amount: Math.round(payload.amount),
      envelope: payload.envelope,
      date: payload.date,
      label: payload.label,
      createdAtIso: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      expenses: [entry, ...prev.expenses],
    }));

    if (user) {
      syncExpenseToCloud(user.uid, entry, state.profile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur sync dépense.'),
      );
    }
  };

  const handleDeleteExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
    if (user) {
      deleteExpenseFromCloud(user.uid, id).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur suppression dépense.'),
      );
    }
  };

  const handleUpdateProfile = (nextProfile: LivingProfile) => {
    setState((prev) => ({
      ...prev,
      profile: nextProfile,
    }));
    if (user) {
      if (profileSyncTimerRef.current) {
        clearTimeout(profileSyncTimerRef.current);
      }
      profileSyncTimerRef.current = setTimeout(() => {
        ensureUserDoc(user.uid, nextProfile, user.displayName).catch((err) =>
          setSyncError(err instanceof Error ? err.message : 'Erreur sync profil.'),
        );
      }, 800);
    }
  };

  const handleUpdateAllocationPlan = (nextPlan: AllocationPlanConfig) => {
    const updatedProfile: LivingProfile = {
      ...state.profile,
      allocationPlan: nextPlan,
    };
    setState((prev) => ({
      ...prev,
      profile: updatedProfile,
    }));
    if (user) {
      if (profileSyncTimerRef.current) {
        clearTimeout(profileSyncTimerRef.current);
      }
      ensureUserDoc(user.uid, updatedProfile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur sync plan de redressement.'),
      );
    }
  };

  const handleAddCustomSource = (rawLabel: string) => {
    const clean = rawLabel.trim().slice(0, 100);
    if (!clean) return;
    const existing = state.profile.customSources ?? [];
    if (existing.some((s) => s.trim().toLowerCase() === clean.toLowerCase())) {
      return;
    }
    const updatedProfile: LivingProfile = {
      ...state.profile,
      customSources: [clean, ...existing].slice(0, 50),
    };
    setState((prev) => {
      const prevExisting = prev.profile.customSources ?? [];
      if (prevExisting.some((s) => s.trim().toLowerCase() === clean.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        profile: {
          ...prev.profile,
          customSources: [clean, ...prevExisting].slice(0, 50),
        },
      };
    });
    if (user) {
      ensureUserDoc(user.uid, updatedProfile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur sync source de revenu.'),
      );
    }
  };

  const handleRemoveCustomSource = (rawLabel: string) => {
    const targetKey = rawLabel.trim().toLowerCase();
    if (!targetKey) return;
    const existing = state.profile.customSources ?? [];
    const next = existing.filter((s) => s.trim().toLowerCase() !== targetKey);
    if (next.length === existing.length) return;
    const updatedProfile: LivingProfile = {
      ...state.profile,
      customSources: next,
    };
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        customSources: (prev.profile.customSources ?? []).filter(
          (s) => s.trim().toLowerCase() !== targetKey,
        ),
      },
    }));
    if (user) {
      ensureUserDoc(user.uid, updatedProfile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur suppression source de revenu.'),
      );
    }
  };

  const handleAddIdea = (idea: GrowthIdea) => {
    setState((prev) => ({
      ...prev,
      ideas: [idea, ...prev.ideas],
    }));
    if (user) {
      syncIdeaToCloud(user.uid, idea, state.profile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur sync idée.'),
      );
    }
  };

  const handleUpdateIdea = (idea: GrowthIdea) => {
    setState((prev) => ({
      ...prev,
      ideas: prev.ideas.map((i) => (i.id === idea.id ? idea : i)),
    }));
    if (user) {
      syncIdeaToCloud(user.uid, idea, state.profile, user.displayName).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur mise à jour idée.'),
      );
    }
  };

  const handleDeleteIdea = (id: string) => {
    setState((prev) => ({
      ...prev,
      ideas: prev.ideas.filter((i) => i.id !== id),
    }));
    if (user) {
      deleteIdeaFromCloud(user.uid, id).catch((err) =>
        setSyncError(err instanceof Error ? err.message : 'Erreur suppression idée.'),
      );
    }
  };

  const handleImportState = (imported: AirainState) => {
    const normalized: AirainState = {
      incomes: Array.isArray(imported.incomes) ? imported.incomes : [],
      expenses: Array.isArray(imported.expenses) ? imported.expenses : [],
      profile: imported.profile
        ? {
            ...DEFAULT_PROFILE,
            ...imported.profile,
            monthlyFixedCharges: {
              ...DEFAULT_PROFILE.monthlyFixedCharges,
              ...(imported.profile.monthlyFixedCharges ?? {}),
            },
            allocationPlan: imported.profile.allocationPlan
              ? {
                  ...getDefaultAllocationPlan(),
                  ...imported.profile.allocationPlan,
                }
              : getDefaultAllocationPlan(),
          }
        : DEFAULT_PROFILE,
      ideas: Array.isArray(imported.ideas) ? imported.ideas : [],
    };
    setState(normalized);
    if (user) {
      fetchCloudStateAndMerge(user.uid, normalized, user.displayName)
        .then((merged) => setState(merged))
        .catch((err) =>
          setSyncError(err instanceof Error ? err.message : 'Erreur sync import.'),
        );
    }
  };

  const hasLocalData =
    state.incomes.length > 0 || state.expenses.length > 0 || state.ideas.length > 0;

  if (!user && !hasEnteredLocal) {
    return (
      <ErrorBoundary>
        <LoginPage
          isAuthChecking={!authReady}
          isSigningIn={isSyncing}
          authError={syncError}
          hasLocalData={hasLocalData}
          onGoogleSignIn={handleGoogleSignIn}
          onContinueLocal={handleContinueLocal}
          onImportState={handleImportState}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#FAF7F0] text-[#171B18] flex flex-col">
        {/* Top Bar Contract (3 zones strictes, 52px hauteur sur mobile) */}
        <header className="sticky top-0 z-30 bg-[#FAF7F0]/95 backdrop-blur-md border-b border-[#E5DEC9]">
          <AfricanMotifRule />
          <div className="max-w-6xl mx-auto h-13 px-4 sm:px-6 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setActiveTab('allocation')}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#171B18] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AirainLogo variant="mark" size="sm" />
              <span>AIRAIN</span>
            </button>

            <nav className="hidden md:flex items-center gap-6" aria-label="Navigation principale">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                      isActive
                        ? 'text-[#0E5F44] border-[#9C6B21] font-semibold'
                        : 'text-[#5A6058] border-transparent hover:text-[#171B18]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setStorageModalOpen(true)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#E5DEC9] bg-white text-xs font-semibold text-[#171B18] hover:border-[#9C6B21] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {user ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-[#0E5F44]" />
                    <span className="max-w-[110px] truncate">
                      {user.displayName?.split(' ')[0] || 'Google'}
                    </span>
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-[#9C6B21]" />
                    <span>Compte</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Contenu principal */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-12">
          {activeTab === 'allocation' && (
            <AllocationView
              incomes={state.incomes}
              expenses={state.expenses}
              customSources={state.profile.customSources}
              allocationPlan={state.profile.allocationPlan ?? getDefaultAllocationPlan()}
              onUpdateAllocationPlan={handleUpdateAllocationPlan}
              onAddIncome={handleAddIncome}
              onDeleteIncome={handleDeleteIncome}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
              onToggleIncomeEnvelopeStatus={handleToggleIncomeEnvelopeStatus}
              onSetAllEnvelopeStatus={handleSetAllEnvelopeStatus}
              onAddCustomSource={handleAddCustomSource}
              onRemoveCustomSource={handleRemoveCustomSource}
            />
          )}

          {activeTab === 'living' && (
            <LivingStandardView
              profile={state.profile}
              incomes={state.incomes}
              onUpdateProfile={handleUpdateProfile}
            />
          )}

          {activeTab === 'growth' && (
            <GrowthView
              ideas={state.ideas}
              onAddIdea={handleAddIdea}
              onUpdateIdea={handleUpdateIdea}
              onDeleteIdea={handleDeleteIdea}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              incomes={state.incomes}
              expenses={state.expenses}
              customSources={state.profile.customSources}
              allocationPlan={state.profile.allocationPlan}
              onAddCustomSource={handleAddCustomSource}
              onRemoveCustomSource={handleRemoveCustomSource}
            />
          )}
        </main>

        {/* Pied de page discret sur desktop */}
        <footer className="hidden md:block border-t border-[#E5DEC9] bg-white/60">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-[#5A6058]">
            <span>AIRAIN · Gestion financière chrétienne &amp; croissance entrepreneuriale (FCFA)</span>
            <span>Outil d’organisation — ne constitue pas un conseil financier réglementé.</span>
          </div>
        </footer>

        {/* Barre de navigation fixe mobile (zone du pouce, <= 56px, respecte le plafond 15%) */}
        <nav
          aria-label="Navigation mobile"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5DEC9] pb-safe"
        >
          <div className="grid grid-cols-4 h-14 items-center">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive ? 'text-[#0E5F44]' : 'text-[#5A6058]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.8} />
                  <span className="text-[10px] font-semibold tracking-tight whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <StorageModal
          open={storageModalOpen}
          onClose={() => setStorageModalOpen(false)}
          user={user}
          isSyncing={isSyncing}
          syncError={syncError}
          lastSyncedAt={lastSyncedAt}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleSignOut={handleGoogleSignOut}
          onManualSync={handleManualSync}
          onOpenLoginPage={handleOpenLoginPage}
          state={state}
          onImportState={handleImportState}
        />

        <MatthieuChatbot state={state} />
      </div>
    </ErrorBoundary>
  );
}
