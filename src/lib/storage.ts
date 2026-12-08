import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { getDefaultAllocationPlan } from './allocation';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AirainState,
  AllocationPlanConfig,
  ExpenseEntry,
  GrowthIdea,
  IncomeEntry,
  LivingProfile,
} from './types';

const STORAGE_KEY = 'airain_local_state_v1';

export const DEFAULT_PROFILE: LivingProfile = {
  maritalStatus: 'celibataire',
  childrenCount: 0,
  city: 'Douala',
  housingType: 'locataire',
  monthlyFixedCharges: {
    logement: 0,
    alimentation: 0,
    transport: 0,
    sante: 0,
    scolarite: 0,
    garde: 0,
    factures: 0,
    impots: 0,
  },
  customSources: [],
  allocationPlan: getDefaultAllocationPlan(),
  lastAnalysis: null,
};

export const DEFAULT_STATE: AirainState = {
  incomes: [],
  expenses: [],
  profile: DEFAULT_PROFILE,
  ideas: [],
};

export function loadLocalState(): AirainState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AirainState>;
    return {
      incomes: Array.isArray(parsed.incomes) ? parsed.incomes : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      profile: parsed.profile
        ? {
            ...DEFAULT_PROFILE,
            ...parsed.profile,
            monthlyFixedCharges: {
              ...DEFAULT_PROFILE.monthlyFixedCharges,
              ...(parsed.profile.monthlyFixedCharges ?? {}),
            },
            allocationPlan: parsed.profile.allocationPlan
              ? {
                  ...getDefaultAllocationPlan(),
                  ...parsed.profile.allocationPlan,
                }
              : getDefaultAllocationPlan(),
          }
        : DEFAULT_PROFILE,
      ideas: Array.isArray(parsed.ideas) ? parsed.ideas : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveLocalState(state: AirainState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Impossible de sauvegarder localement:', err);
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

function sanitizeAllocationPlan(plan?: AllocationPlanConfig | null): AllocationPlanConfig {
  const fallback = getDefaultAllocationPlan();
  if (!plan) return fallback;
  const mode = plan.mode === 'standard' ? 'standard' : 'recovery';
  const recoveryStartDate = /^\d{4}-\d{2}-\d{2}$/.test(plan.recoveryStartDate || '')
    ? plan.recoveryStartDate
    : fallback.recoveryStartDate;
  const validSelections = ['auto', 'phase_1', 'phase_2', 'phase_3', 'phase_4'];
  const phaseSelection = validSelections.includes(plan.phaseSelection) ? plan.phaseSelection : 'auto';
  return { mode, recoveryStartDate, phaseSelection };
}

export async function ensureUserDoc(uid: string, profile: LivingProfile, displayName?: string | null) {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      ...(displayName ? { displayName: displayName.slice(0, 100) } : {}),
      maritalStatus: profile.maritalStatus,
      childrenCount: Math.max(0, Math.min(30, Math.round(profile.childrenCount))),
      city: (profile.city || 'Douala').slice(0, 80),
      housingType: profile.housingType,
      monthlyFixedCharges: {
        logement: Math.max(0, Math.round(profile.monthlyFixedCharges.logement)),
        alimentation: Math.max(0, Math.round(profile.monthlyFixedCharges.alimentation)),
        transport: Math.max(0, Math.round(profile.monthlyFixedCharges.transport)),
        sante: Math.max(0, Math.round(profile.monthlyFixedCharges.sante)),
        scolarite: Math.max(0, Math.round(profile.monthlyFixedCharges.scolarite)),
        garde: Math.max(0, Math.round(profile.monthlyFixedCharges.garde)),
        factures: Math.max(0, Math.round(profile.monthlyFixedCharges.factures)),
        impots: Math.max(0, Math.round(profile.monthlyFixedCharges.impots)),
      },
      customSources: (profile.customSources || [])
        .map((s) => s.trim().slice(0, 100))
        .filter(Boolean)
        .slice(0, 50),
      allocationPlan: sanitizeAllocationPlan(profile.allocationPlan),
      updatedAt: serverTimestamp(),
      ...(snap.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: snap.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncIncomeToCloud(
  uid: string,
  entry: IncomeEntry,
  profile: LivingProfile,
  displayName?: string | null,
  skipEnsureUser = false,
) {
  if (!skipEnsureUser) {
    await ensureUserDoc(uid, profile, displayName);
  }
  const safeId = sanitizeId(entry.id);
  const docPath = `users/${uid}/incomes/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'incomes', safeId);
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      amount: Math.max(1, Math.round(entry.amount)),
      date: entry.date.slice(0, 10),
      source: entry.source.trim().slice(0, 100) || 'Revenu',
      ...(entry.note ? { note: entry.note.trim().slice(0, 300) } : {}),
      allocation: {
        dime: Math.round(entry.allocation.dime),
        essentielles: Math.round(entry.allocation.essentielles),
        epargne: Math.round(entry.allocation.epargne),
        investissement: Math.round(entry.allocation.investissement),
        loisirs: Math.round(entry.allocation.loisirs),
      },
      envelopeStatuses: {
        dime: entry.envelopeStatuses?.dime ?? 'en_attente',
        essentielles: entry.envelopeStatuses?.essentielles ?? 'en_attente',
        epargne: entry.envelopeStatuses?.epargne ?? 'en_attente',
        investissement: entry.envelopeStatuses?.investissement ?? 'en_attente',
        loisirs: entry.envelopeStatuses?.loisirs ?? 'en_attente',
      },
      updatedAt: serverTimestamp(),
      ...(existingSnap.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existingSnap.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteIncomeFromCloud(uid: string, id: string) {
  const safeId = sanitizeId(id);
  const docPath = `users/${uid}/incomes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'incomes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function syncExpenseToCloud(
  uid: string,
  entry: ExpenseEntry,
  profile: LivingProfile,
  displayName?: string | null,
  skipEnsureUser = false,
) {
  if (!skipEnsureUser) {
    await ensureUserDoc(uid, profile, displayName);
  }
  const safeId = sanitizeId(entry.id);
  const docPath = `users/${uid}/expenses/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'expenses', safeId);
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      amount: Math.max(1, Math.round(entry.amount)),
      envelope: entry.envelope,
      date: entry.date.slice(0, 10),
      label: entry.label.trim().slice(0, 120) || 'Dépense',
      updatedAt: serverTimestamp(),
      ...(existingSnap.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existingSnap.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteExpenseFromCloud(uid: string, id: string) {
  const safeId = sanitizeId(id);
  const docPath = `users/${uid}/expenses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'expenses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function syncIdeaToCloud(
  uid: string,
  idea: GrowthIdea,
  profile: LivingProfile,
  displayName?: string | null,
  skipEnsureUser = false,
) {
  if (!skipEnsureUser) {
    await ensureUserDoc(uid, profile, displayName);
  }
  const safeId = sanitizeId(idea.id);
  const docPath = `users/${uid}/ideas/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'ideas', safeId);
    const existingSnap = await getDoc(ref);
    const payload = {
      ownerId: uid,
      title: idea.title.trim().slice(0, 120) || 'Idée',
      domain: idea.domain.trim().slice(0, 80) || 'Entrepreneuriat',
      stage: idea.stage,
      estimatedCapital: Math.max(0, Math.round(idea.estimatedCapital)),
      ...(idea.notes ? { notes: idea.notes.slice(0, 800) } : {}),
      advice: (idea.advice || []).slice(0, 12).map((s) => s.slice(0, 500)),
      learningPlan: (idea.learningPlan || []).slice(0, 12).map((s) => s.slice(0, 500)),
      launchPlan: (idea.launchPlan || []).slice(0, 12).map((s) => s.slice(0, 500)),
      trainingLinks: (idea.trainingLinks || []).slice(0, 12).map((l) => ({
        title: l.title.slice(0, 200),
        url: l.url.slice(0, 500),
        isPaid: Boolean(l.isPaid),
        ...(l.sourceDate ? { sourceDate: l.sourceDate.slice(0, 120) } : {}),
      })),
      searchSuggestions: (idea.searchSuggestions || []).slice(0, 12).map((s) => s.slice(0, 500)),
      checklist: (idea.checklist || []).slice(0, 30).map((c) => ({
        id: sanitizeId(c.id).slice(0, 64),
        label: c.label.slice(0, 240),
        done: Boolean(c.done),
      })),
      updatedAt: serverTimestamp(),
      ...(existingSnap.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    await setDoc(ref, payload, { merge: existingSnap.exists() });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteIdeaFromCloud(uid: string, id: string) {
  const safeId = sanitizeId(id);
  const docPath = `users/${uid}/ideas/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'ideas', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function fetchCloudStateAndMerge(
  uid: string,
  localState: AirainState,
  displayName?: string | null,
): Promise<AirainState> {
  await ensureUserDoc(uid, localState.profile, displayName);

  let cloudProfile = localState.profile;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      const data = userSnap.data();
      const cloudSources = Array.isArray(data.customSources) ? (data.customSources as string[]) : [];
      const localSources = Array.isArray(localState.profile.customSources) ? localState.profile.customSources : [];
      const mergedSourcesMap = new Map<string, string>();
      for (const s of [...cloudSources, ...localSources]) {
        const clean = String(s).trim();
        if (clean && !mergedSourcesMap.has(clean.toLowerCase())) {
          mergedSourcesMap.set(clean.toLowerCase(), clean);
        }
      }
      cloudProfile = {
        ...localState.profile,
        maritalStatus: data.maritalStatus ?? localState.profile.maritalStatus,
        childrenCount: typeof data.childrenCount === 'number' ? data.childrenCount : localState.profile.childrenCount,
        city: data.city ?? localState.profile.city,
        housingType: data.housingType ?? localState.profile.housingType,
        monthlyFixedCharges: data.monthlyFixedCharges ?? localState.profile.monthlyFixedCharges,
        customSources: Array.from(mergedSourcesMap.values()).slice(0, 50),
        allocationPlan: data.allocationPlan
          ? sanitizeAllocationPlan(data.allocationPlan as AllocationPlanConfig)
          : sanitizeAllocationPlan(localState.profile.allocationPlan),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let cloudIncomes: IncomeEntry[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'incomes'), where('ownerId', '==', uid), limit(250));
    const snap = await getDocs(q);
    cloudIncomes = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        amount: data.amount,
        date: data.date,
        source: data.source,
        note: data.note,
        allocation: data.allocation,
        envelopeStatuses: data.envelopeStatuses,
        createdAtIso: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
      } as IncomeEntry;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/incomes`);
  }

  let cloudExpenses: ExpenseEntry[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'expenses'), where('ownerId', '==', uid), limit(250));
    const snap = await getDocs(q);
    cloudExpenses = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        amount: data.amount,
        envelope: data.envelope,
        date: data.date,
        label: data.label,
        createdAtIso: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
      } as ExpenseEntry;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/expenses`);
  }

  let cloudIdeas: GrowthIdea[] = [];
  try {
    const q = query(collection(db, 'users', uid, 'ideas'), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    cloudIdeas = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        domain: data.domain,
        stage: data.stage,
        estimatedCapital: data.estimatedCapital,
        notes: data.notes,
        advice: data.advice ?? [],
        learningPlan: data.learningPlan ?? [],
        launchPlan: data.launchPlan ?? [],
        trainingLinks: data.trainingLinks ?? [],
        searchSuggestions: data.searchSuggestions ?? [],
        checklist: data.checklist ?? [],
        createdAtIso: data.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
      } as GrowthIdea;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/ideas`);
  }

  // Fusionner par ID sans doublons et pousser les entrées purement locales vers le cloud
  const incomeMap = new Map<string, IncomeEntry>();
  for (const item of cloudIncomes) incomeMap.set(sanitizeId(item.id), item);
  for (const item of localState.incomes) {
    const key = sanitizeId(item.id);
    if (!incomeMap.has(key)) {
      incomeMap.set(key, item);
      await syncIncomeToCloud(uid, item, cloudProfile, displayName, true);
    }
  }

  const expenseMap = new Map<string, ExpenseEntry>();
  for (const item of cloudExpenses) expenseMap.set(sanitizeId(item.id), item);
  for (const item of localState.expenses) {
    const key = sanitizeId(item.id);
    if (!expenseMap.has(key)) {
      expenseMap.set(key, item);
      await syncExpenseToCloud(uid, item, cloudProfile, displayName, true);
    }
  }

  const ideaMap = new Map<string, GrowthIdea>();
  for (const item of cloudIdeas) ideaMap.set(sanitizeId(item.id), item);
  for (const item of localState.ideas) {
    const key = sanitizeId(item.id);
    if (!ideaMap.has(key)) {
      ideaMap.set(key, item);
      await syncIdeaToCloud(uid, item, cloudProfile, displayName, true);
    }
  }

  return {
    incomes: Array.from(incomeMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
    expenses: Array.from(expenseMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
    profile: cloudProfile,
    ideas: Array.from(ideaMap.values()),
  };
}
