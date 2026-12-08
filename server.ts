import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

interface OpenSourceProviderConfig {
  providerName: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  requiresKey: boolean;
}

function inferProviderFromKey(apiKey: string, customModel?: string): OpenSourceProviderConfig | null {
  if (apiKey.startsWith('gsk_')) {
    return {
      providerName: 'Groq (Open-Source Inference)',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey,
      model: customModel || 'llama-3.3-70b-versatile',
      requiresKey: true,
    };
  }
  if (apiKey.startsWith('sk-or-')) {
    return {
      providerName: 'OpenRouter (Open-Source)',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey,
      model: customModel || 'mistralai/mistral-small-3.1-24b-instruct',
      requiresKey: true,
    };
  }
  if (apiKey.startsWith('hf_')) {
    return {
      providerName: 'Hugging Face Inference (Open-Source)',
      baseUrl: 'https://router.huggingface.co/v1',
      apiKey,
      model: customModel || 'Qwen/Qwen2.5-72B-Instruct',
      requiresKey: true,
    };
  }
  return {
    providerName: 'Mistral AI (Apache 2.0)',
    baseUrl: 'https://api.mistral.ai/v1',
    apiKey,
    model: customModel || 'mistral-small-latest',
    requiresKey: true,
  };
}

function getConfiguredOpenSourceProviders(): OpenSourceProviderConfig[] {
  const providers: OpenSourceProviderConfig[] = [];
  const customBaseUrl = (
    process.env.OPENSOURCE_LLM_BASE_URL ||
    process.env.LLM_BASE_URL ||
    ''
  ).trim();
  const customApiKey = (
    process.env.OPENSOURCE_LLM_API_KEY ||
    process.env.LLM_API_KEY ||
    ''
  ).trim();
  const customModel = (
    process.env.OPENSOURCE_LLM_MODEL ||
    process.env.LLM_MODEL ||
    ''
  ).trim();

  if (customBaseUrl && !customBaseUrl.includes('MY_') && !customApiKey.includes('YOUR_')) {
    const isLocal = customBaseUrl.includes('localhost') || customBaseUrl.includes('127.0.0.1');
    if (customApiKey || isLocal) {
      providers.push({
        providerName: isLocal ? 'Ollama / Local Open-Source' : 'Open-Source OpenAI-Compatible',
        baseUrl: customBaseUrl.replace(/\/+$/, ''),
        apiKey: customApiKey,
        model: customModel || 'mistral-small-latest',
        requiresKey: !isLocal,
      });
    }
  } else if (customApiKey && !customApiKey.includes('YOUR_')) {
    const inferred = inferProviderFromKey(customApiKey, customModel);
    if (inferred) providers.push(inferred);
  }

  const groqKey = (process.env.GROQ_API_KEY || process.env.GROQ_KEY || '').trim();
  if (groqKey) {
    providers.push({
      providerName: 'Groq (Open-Source Inference)',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: groqKey,
      model: customModel || 'llama-3.3-70b-versatile',
      requiresKey: true,
    });
  }

  const hfToken = (
    process.env.HF_TOKEN ||
    process.env.HUGGINGFACE_API_KEY ||
    process.env.HUGGINGFACE_TOKEN ||
    process.env.HUGGING_FACE_API_KEY ||
    ''
  ).trim();
  if (hfToken) {
    providers.push({
      providerName: 'Hugging Face Inference (Open-Source)',
      baseUrl: 'https://router.huggingface.co/v1',
      apiKey: hfToken,
      model: customModel || 'Qwen/Qwen2.5-72B-Instruct',
      requiresKey: true,
    });
  }

  const openRouterKey = (process.env.OPENROUTER_API_KEY || process.env.OPENROUTER_KEY || '').trim();
  if (openRouterKey) {
    providers.push({
      providerName: 'OpenRouter (Open-Source)',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: openRouterKey,
      model: customModel || 'mistralai/mistral-small-3.1-24b-instruct:free',
      requiresKey: true,
    });
  }

  const mistralKey = (process.env.MISTRAL_API_KEY || process.env.MISTRAL_KEY || '').trim();
  if (mistralKey) {
    providers.push({
      providerName: 'Mistral AI (Apache 2.0)',
      baseUrl: 'https://api.mistral.ai/v1',
      apiKey: mistralKey,
      model: customModel || 'mistral-small-latest',
      requiresKey: true,
    });
  }

  const togetherKey = (process.env.TOGETHER_API_KEY || process.env.TOGETHERAI_API_KEY || '').trim();
  if (togetherKey) {
    providers.push({
      providerName: 'Together AI (Open-Source)',
      baseUrl: 'https://api.together.xyz/v1',
      apiKey: togetherKey,
      model: customModel || 'Qwen/Qwen2.5-72B-Instruct-Turbo',
      requiresKey: true,
    });
  }

  const deepseekKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  if (deepseekKey) {
    providers.push({
      providerName: 'DeepSeek (Open-Source Weights)',
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey: deepseekKey,
      model: customModel || 'deepseek-chat',
      requiresKey: true,
    });
  }

  const fireworksKey = (process.env.FIREWORKS_API_KEY || '').trim();
  if (fireworksKey) {
    providers.push({
      providerName: 'Fireworks AI (Open-Source)',
      baseUrl: 'https://api.fireworks.ai/inference/v1',
      apiKey: fireworksKey,
      model: customModel || 'accounts/fireworks/models/llama-v3p3-70b-instruct',
      requiresKey: true,
    });
  }

  const ollamaBaseUrl = (
    process.env.OLLAMA_BASE_URL ||
    process.env.OLLAMA_HOST ||
    process.env.OLLAMA_URL ||
    ''
  ).trim();
  if (ollamaBaseUrl) {
    const normalized = ollamaBaseUrl.replace(/\/+$/, '');
    providers.push({
      providerName: 'Ollama (Auto-hébergé)',
      baseUrl: normalized.endsWith('/v1') ? normalized : `${normalized}/v1`,
      apiKey: '',
      model: customModel || 'qwen3:14b',
      requiresKey: false,
    });
  }

  return providers;
}

const discoveredModelByProvider = new Map<string, string>();

function getOpenSourceProvider(): OpenSourceProviderConfig | null {
  const provider = getConfiguredOpenSourceProviders()[0] ?? null;
  if (!provider) return null;
  const cachedModel = discoveredModelByProvider.get(`${provider.providerName}:${provider.baseUrl}`);
  return cachedModel ? { ...provider, model: cachedModel } : provider;
}

interface ChatCompletionMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

class UpstreamLlmError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function scoreChatModelCandidate(id: string): number {
  const lower = id.toLowerCase();
  if (/whisper|tts|guard|safeguard|embed|rerank|orpheus|playai|vision-only|moderation|audio/.test(lower)) {
    return -1000;
  }
  let score = 0;
  if (/qwen3|qwen2\.5|qwen/.test(lower)) score += 90;
  if (/llama-3\.3-70b/.test(lower)) score += 85;
  if (/llama-4|maverick|scout/.test(lower)) score += 80;
  if (/gpt-oss-120b/.test(lower)) score += 78;
  if (/gpt-oss/.test(lower)) score += 72;
  if (/mistral|mixtral/.test(lower)) score += 70;
  if (/deepseek/.test(lower)) score += 68;
  if (/llama-3\.1-8b-instant/.test(lower)) score += 60;
  if (/llama/.test(lower)) score += 50;
  if (/compound/.test(lower)) score -= 20;
  return score;
}

async function discoverAvailableChatModels(config: OpenSourceProviderConfig): Promise<string[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const headers: Record<string, string> = { 'User-Agent': 'aistudio-build-airain' };
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
    }
    const res = await fetch(`${config.baseUrl}/models`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { data?: Array<{ id?: string; active?: boolean }> };
    const ids = (payload.data || [])
      .filter((m) => typeof m?.id === 'string' && m.active !== false)
      .map((m) => m.id as string)
      .filter((id) => id !== config.model && scoreChatModelCandidate(id) > -500);

    ids.sort((a, b) => scoreChatModelCandidate(b) - scoreChatModelCandidate(a));
    return ids.slice(0, 5);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function executeSingleChatRequest(
  config: OpenSourceProviderConfig,
  modelId: string,
  messages: ChatCompletionMessage[],
  expectJson: boolean,
): Promise<{ ok: boolean; status: number; detail: string; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 22000);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'aistudio-build-airain',
    };
    if (config.apiKey) {
      headers.Authorization = `Bearer ${config.apiKey}`;
    }

    const bodyPayload: Record<string, unknown> = {
      model: modelId,
      messages,
      temperature: 0.3,
    };
    if (expectJson) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail = '';
      try {
        const errJson = (await res.json()) as { error?: { message?: string }; message?: string };
        detail = errJson?.error?.message || errJson?.message || '';
      } catch {
        detail = '';
      }

      if (res.status === 400 && expectJson && detail.toLowerCase().includes('response_format')) {
        const retryRes = await fetch(`${config.baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ model: modelId, messages, temperature: 0.3 }),
          signal: controller.signal,
        });
        if (retryRes.ok) {
          const retryJson = (await retryRes.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const retryText = (retryJson?.choices?.[0]?.message?.content ?? '').trim();
          if (retryText) {
            return { ok: true, status: 200, detail: '', text: retryText };
          }
        }
      }

      return { ok: false, status: res.status, detail, text: '' };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = (data?.choices?.[0]?.message?.content ?? '').trim();
    if (!text) {
      return { ok: false, status: 502, detail: 'Le modèle open-source a renvoyé une réponse vide.', text: '' };
    }
    return { ok: true, status: 200, detail: '', text };
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenSourceChat(
  config: OpenSourceProviderConfig,
  messages: ChatCompletionMessage[],
  expectJson = false,
): Promise<{ text: string; modelUsed: string }> {
  const cacheKey = `${config.providerName}:${config.baseUrl}`;
  const preferredModel = discoveredModelByProvider.get(cacheKey) || config.model;

  try {
    let attempt = await executeSingleChatRequest(config, preferredModel, messages, expectJson);
    let activeModel = preferredModel;

    const isModelUnavailable =
      !attempt.ok &&
      (attempt.status === 404 ||
        /does not exist|do not have access|model_not_found|decommissioned/i.test(attempt.detail));

    if (isModelUnavailable) {
      const candidates = await discoverAvailableChatModels(config);
      for (const candidate of candidates) {
        const retry = await executeSingleChatRequest(config, candidate, messages, expectJson);
        if (retry.ok) {
          attempt = retry;
          activeModel = candidate;
          discoveredModelByProvider.set(cacheKey, candidate);
          break;
        }
        attempt = retry;
      }
    }

    if (!attempt.ok) {
      if (attempt.detail.toLowerCase().includes('subscription to access this api')) {
        throw new UpstreamLlmError(
          402,
          'Ce compte Mistral est en mode gratuit sans abonnement API actif. Activez la facturation sur console.mistral.ai ou ajoutez une clé gratuite Groq (GROQ_API_KEY) ou Hugging Face (HF_TOKEN) dans Settings > Secrets.',
        );
      }
      if (attempt.status === 401 || attempt.status === 403) {
        throw new UpstreamLlmError(
          attempt.status,
          `Clé d’accès refusée par ${config.providerName}. Vérifiez votre secret dans Settings > Secrets.`,
        );
      }
      if (attempt.status === 429) {
        throw new UpstreamLlmError(
          429,
          `Quota temporairement atteint sur ${config.providerName} (${activeModel}). Patientez un instant avant de réessayer.`,
        );
      }
      throw new UpstreamLlmError(
        attempt.status >= 400 && attempt.status < 600 ? attempt.status : 502,
        attempt.detail || `Erreur du modèle open-source (${attempt.status}).`,
      );
    }

    discoveredModelByProvider.set(cacheKey, activeModel);
    return { text: attempt.text, modelUsed: activeModel };
  } catch (err) {
    if (err instanceof UpstreamLlmError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new UpstreamLlmError(504, 'Délai dépassé lors de la réponse du modèle open-source.');
    }
    throw new UpstreamLlmError(
      502,
      err instanceof Error ? err.message : 'Erreur réseau avec le fournisseur open-source.',
    );
  }
}

async function callOpenSourceWithFallback(
  providers: OpenSourceProviderConfig[],
  messages: ChatCompletionMessage[],
  expectJson = false,
): Promise<{ text: string; provider: OpenSourceProviderConfig }> {
  let lastError: unknown;
  for (const provider of providers) {
    try {
      const { text, modelUsed } = await callOpenSourceChat(provider, messages, expectJson);
      return { text, provider: { ...provider, model: modelUsed } };
    } catch (err) {
      lastError = err;
      const status = err instanceof UpstreamLlmError ? err.status : 500;
      if (
        status !== 401 &&
        status !== 402 &&
        status !== 403 &&
        status !== 404 &&
        status !== 429 &&
        status !== 503
      ) {
        throw err;
      }
    }
  }
  throw lastError;
}

// Liste validée de portails de formation reconnus (URLs racines vérifiées, jamais d'URL profonde inventée)
const VALIDATED_TRAINING_CATALOG = [
  {
    title: 'Google Ateliers Numériques — Compétences numériques & marketing',
    url: 'https://skillshop.exceedlms.com/student/catalog',
    isPaid: false,
    note: 'Catalogue officiel gratuit (marketing digital, gestion en ligne)',
  },
  {
    title: 'Orange Digital Center Cameroun — Formations pratiques gratuites',
    url: 'https://www.orangedigitalcenters.com',
    isPaid: false,
    note: 'Formations entrepreneuriat, numérique et coding (présence au Cameroun)',
  },
  {
    title: 'FUN MOOC — Cours universitaires francophones gratuits',
    url: 'https://www.fun-mooc.fr',
    isPaid: false,
    note: 'Gestion, comptabilité, entrepreneuriat en français',
  },
  {
    title: 'OpenClassrooms — Parcours métiers et gestion',
    url: 'https://openclassrooms.com/fr/courses',
    isPaid: false,
    note: 'Cours gratuits en lecture libre ; parcours certifiants payants',
  },
  {
    title: 'Coursera — Entrepreneuriat, gestion financière & commerce',
    url: 'https://www.coursera.org',
    isPaid: true,
    note: 'Audit souvent gratuit ; certification payante',
  },
  {
    title: 'Agence de Promotion des PME (APME Cameroun)',
    url: 'https://apme.cm',
    isPaid: false,
    note: 'Accompagnement et formalisation des PME au Cameroun',
  },
];

function extractJsonBlock(text: string): Record<string, unknown> | null {
  if (!text) return null;
  const trimmed = text.trim();
  const fenced = trimmed.match(/```json\s*([\s\S]*?)```/i) || trimmed.match(/```\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function formatMissingProviderError(): string {
  return 'Aucun modèle open-source n’est encore connecté. Configurez MISTRAL_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, HF_TOKEN ou OPENSOURCE_LLM_BASE_URL (+ OPENSOURCE_LLM_API_KEY et OPENSOURCE_LLM_MODEL) dans Settings > Secrets.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const provider = getOpenSourceProvider();
    res.json({
      status: 'ok',
      app: 'AIRAIN',
      ai: provider
        ? { mode: 'opensource', provider: provider.providerName, model: provider.model }
        : { mode: 'unconfigured' },
    });
  });

  // Module 2 : Analyse du niveau de vie & cap de croissance (100 % open-source)
  app.post('/api/ai/living-standard', async (req: Request, res: Response) => {
    const providers = getConfiguredOpenSourceProviders();
    if (providers.length === 0) {
      res.status(503).json({ error: formatMissingProviderError() });
      return;
    }

    const {
      maritalStatus,
      childrenCount,
      city,
      housingType,
      monthlyFixedCharges,
      declaredTotalMonthly,
      averageMonthlyIncome,
      essentialAllocation32,
      essentialGrossPercent,
      activePlanLabel,
      growthGapMonthly,
      requiredMonthlyGross,
    } = req.body ?? {};

    if (!city || typeof childrenCount !== 'number' || typeof declaredTotalMonthly !== 'number') {
      res.status(400).json({ error: 'Données de profil foyer incomplètes.' });
      return;
    }

    const effectiveEssentialPct =
      typeof essentialGrossPercent === 'number' && essentialGrossPercent > 0
        ? essentialGrossPercent
        : 32;
    const planLabelStr =
      typeof activePlanLabel === 'string' && activePlanLabel.trim()
        ? activePlanLabel.trim()
        : 'Modèle Classique AIRAIN';

    const prompt = `Tu es l'assistant analytique d'AIRAIN, une application chrétienne de finances personnelles et de croissance pour entrepreneurs au Cameroun (devise FCFA).
RÈGLES IMPÉRATIVES D'HONNÊTETÉ :
1. Tu n'es PAS un conseiller financier. Ne promets aucun rendement, ne recommande aucun placement financier précis (actions, crypto, titres, produits bancaires spécifiques).
2. N'INVENTE AUCUN CHIFFRE DE RÉFÉRENCE, AUCUNE STATISTIQUE EXTERNE, AUCUNE SOURCE ET AUCUNE DATE.
3. Comme aucun outil de recherche web n'est branché, laisse impérativement "reperesSources": [] (liste vide) et appuie-toi exclusivement sur les chiffres réels saisis par l'utilisateur.
4. Posture de croissance (et non simple constatation) : l'objectif est d'aider l'entrepreneur à combler son déficit mensuel de ${Number(growthGapMonthly || 0).toLocaleString('fr-FR')} FCFA (ou à consolider son excédent) pour atteindre au moins ${Number(requiredMonthlyGross || 0).toLocaleString('fr-FR')} FCFA/mois d'entrées brutes afin que les ${effectiveEssentialPct} % dédiés aux dépenses essentielles dans le cadre de son plan actif (${planLabelStr}) couvrent intégralement ses charges normales.

DONNÉES DE L'UTILISATEUR :
- Plan budgétaire actif : ${planLabelStr}
- Statut matrimonial : ${String(maritalStatus)}
- Enfants à charge : ${Number(childrenCount)}
- Ville au Cameroun : ${String(city)}
- Logement : ${String(housingType)}
- Charges essentielles mensuelles déclarées (détail FCFA) : ${JSON.stringify(monthlyFixedCharges)}
- Total charges essentielles déclarées : ${Number(declaredTotalMonthly).toLocaleString('fr-FR')} FCFA / mois
- Moyenne mensuelle des entrées brutes saisies : ${Number(averageMonthlyIncome || 0).toLocaleString('fr-FR')} FCFA / mois
- Enveloppe "Dépenses essentielles" actuelle (${effectiveEssentialPct} % du brut) : ${Number(essentialAllocation32 || 0).toLocaleString('fr-FR')} FCFA / mois

Réponds STRICTEMENT en JSON valide (sans texte hors du bloc JSON) avec la structure exacte suivante :
{
  "diagnosticCroissance": "Synthèse claire et directe en français (3 à 4 phrases) orientée action pour combler le déficit ou passer au palier supérieur.",
  "reperesSources": [],
  "leviersPrioritaires": [
    "Action concrète 1 pour augmenter les entrées ou optimiser les charges sans sacrifier l'essentiel",
    "Action concrète 2",
    "Action concrète 3"
  ],
  "avertissement": "Rappel clair que cet outil ne remplace pas un conseiller financier et ne garantit aucun rendement."
}`;

    try {
      const { text: rawText, provider } = await callOpenSourceWithFallback(
        providers,
        [
          {
            role: 'system',
            content:
              'Tu es un assistant analytique financier rigoureux qui répond uniquement en JSON valide en français.',
          },
          { role: 'user', content: prompt },
        ],
        true,
      );

      const parsed = extractJsonBlock(rawText);
      if (!parsed) {
        res.status(502).json({
          error: "L'analyse n'a pas pu être structurée correctement. Veuillez réessayer.",
        });
        return;
      }

      res.json({
        analysis: {
          ...parsed,
          reperesSources: [],
        },
        groundingSources: [],
        modelUsed: `${provider.providerName} · ${provider.model}`,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const status = err instanceof UpstreamLlmError ? err.status : 500;
      const message = err instanceof Error ? err.message : 'Erreur lors de l’analyse IA.';
      console.warn(`Statut ${status} sur /api/ai/living-standard:`, message);
      res.status(status).json({ error: message });
    }
  });

  // Module 3 : Multiplication des revenus (100 % open-source + catalogue validé)
  app.post('/api/ai/income-growth', async (req: Request, res: Response) => {
    const providers = getConfiguredOpenSourceProviders();
    if (providers.length === 0) {
      res.status(503).json({ error: formatMissingProviderError() });
      return;
    }

    const { domain, title, estimatedCapital, notes } = req.body ?? {};
    if (!domain || typeof domain !== 'string') {
      res.status(400).json({ error: 'Veuillez préciser un domaine d’activité.' });
      return;
    }

    const prompt = `Tu es l'assistant entrepreneurial d'AIRAIN au Cameroun (devise FCFA).
RÈGLES IMPÉRATIVES :
1. Aucun rendement garanti, aucun chiffre de bénéfice promis, aucune recommandation de placement financier ou spéculatif.
2. N'INVENTE JAMAIS D'URL NI DE NOM DE FORMATION NON VÉRIFIÉE. Propose uniquement des "searchSuggestions" (requêtes de recherche précises que l'utilisateur pourra lancer sur Google / YouTube).
3. Contexte : Entrepreneur au Cameroun. Domaine choisi : "${domain}".
   Idée associée : "${title || domain}".
   Capital de départ envisagé : ${Number(estimatedCapital || 0).toLocaleString('fr-FR')} FCFA.
   Notes de l'utilisateur : "${notes || 'Aucune note supplémentaire'}".

Réponds STRICTEMENT en JSON valide (sans texte hors du bloc JSON) avec la structure exacte :
{
  "advice": [
    "Conseil terrain 1 adapté au marché camerounais (demande réelle, distribution, paiement Mobile Money / cash, maîtrise des coûts)",
    "Conseil terrain 2",
    "Conseil terrain 3",
    "Conseil terrain 4"
  ],
  "learningPlan": [
    "Semaine 1 : compétence clé à acquérir",
    "Semaine 2 : compétence clé",
    "Semaine 3 : compétence clé",
    "Semaine 4 : validation terrain"
  ],
  "launchPlan": [
    "Étape 1 (Jours 1-7) : action concrète de démarrage à petit budget",
    "Étape 2 (Jours 8-15) : premier test client réel",
    "Étape 3 (Jours 16-23) : ajustement de l'offre et réinvestissement",
    "Étape 4 (Jours 24-30) : systématisation et suivi des encaissements"
  ],
  "checklist": [
    "Identifier 5 premiers clients potentiels dans mon réseau local",
    "Calculer le prix de revient exact en FCFA avant la première vente",
    "Réaliser une offre test sans immobiliser tout le capital",
    "Encaisser la première vente et la passer dans AIRAIN (20/32/16/16/16)",
    "Recueillir 3 retours clients écrits pour améliorer l'offre"
  ],
  "searchSuggestions": [
    "Requête de recherche Google/YouTube 1 pour trouver une formation gratuite dans ce domaine",
    "Requête de recherche 2 pour une formation certifiante ou payante reconnue",
    "Requête de recherche 3 sur la réglementation ou les fournisseurs au Cameroun"
  ],
  "avertissement": "Rappel : ces pistes opérationnelles ne constituent pas un conseil financier et ne garantissent aucun revenu."
}`;

    try {
      const { text: rawText, provider } = await callOpenSourceWithFallback(
        providers,
        [
          {
            role: 'system',
            content:
              'Tu es un mentor entrepreneurial rigoureux au Cameroun qui répond uniquement en JSON valide en français.',
          },
          { role: 'user', content: prompt },
        ],
        true,
      );

      const parsed = extractJsonBlock(rawText);
      if (!parsed) {
        res.status(502).json({
          error: "Le plan de déploiement n'a pas pu être structuré. Veuillez réessayer.",
        });
        return;
      }

      const verifiedTrainingLinks = VALIDATED_TRAINING_CATALOG.map((item) => ({
        title: item.title,
        url: item.url,
        isPaid: item.isPaid,
        sourceDate: item.note,
      }));

      res.json({
        plan: parsed,
        trainingLinks: verifiedTrainingLinks,
        modelUsed: `${provider.providerName} · ${provider.model}`,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const status = err instanceof UpstreamLlmError ? err.status : 500;
      const message = err instanceof Error ? err.message : 'Erreur lors de la génération du plan.';
      console.warn(`Statut ${status} sur /api/ai/income-growth:`, message);
      res.status(status).json({ error: message });
    }
  });

  // Assistant Chatbot "Matthieu" (100 % open-source)
  app.post('/api/ai/matthieu', async (req: Request, res: Response) => {
    const providers = getConfiguredOpenSourceProviders();
    if (providers.length === 0) {
      res.status(503).json({ error: formatMissingProviderError() });
      return;
    }

    const { messages, financialContext } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'Veuillez saisir un message pour Matthieu.' });
      return;
    }

    const sanitizedMessages: ChatCompletionMessage[] = messages
      .slice(-16)
      .map((m: { role?: unknown; text?: unknown }) => ({
        role: (m?.role === 'assistant' ? 'assistant' : 'user') as 'assistant' | 'user',
        content: typeof m?.text === 'string' ? m.text.trim().slice(0, 2000) : '',
      }))
      .filter((m) => m.content.length > 0);

    if (sanitizedMessages.length === 0) {
      res.status(400).json({ error: 'Le message est vide.' });
      return;
    }

    const ctx = financialContext && typeof financialContext === 'object' ? financialContext : {};
    const systemInstruction = `Tu es Matthieu, l'assistant IA bienveillant, rigoureux et honnête de l'application AIRAIN (gestion financière sur des bases bibliques et croissance entrepreneuriale au Cameroun, en FCFA).
IDENTITÉ & POSTURE :
- Tu t'appelles Matthieu. Tu aides les chrétiens et entrepreneurs à honorer Dieu avec leurs finances, à garder leurs dîmes à jour et à faire grandir leurs revenus avec discipline.
- Tu t'exprimes en français clair, chaleureux, concis et structuré (évite les pavés trop longs : privilégie des phrases nettes et des listes courtes).
- Tu peux citer des versets bibliques pertinents sur l'intendance (ex : Proverbes 3:9, Luc 16:10, Luc 14:28, Proverbes 21:5) lorsque cela éclaire la décision, sans jamais faire de promesse de prospérité magique.

RÈGLES DE CALCUL AIRAIN (EXACTES — UTILISE TOUJOURS LE PLAN ACTIF DE L'UTILISATEUR) :
A) Plan de redressement progressif (recommandé pour assainir et redresser ses finances) :
   - La dîme revient à 10 % du revenu brut : elle ne se négocie pas et est prélevée en premier (échéance : le dimanche suivant l'entrée ; si non exécutée après ce dimanche, elle passe "En retard").
   - Les 90 % restants évoluent progressivement sur 4 phases :
     * Phase 1 — Poser les premières pierres (mois 1 à 6) : Dépenses 70 % / Épargne 20 % / Investissement 5 % / Plaisir-Dons 5 % (sur 100 000 F : 10 000 / 63 000 / 18 000 / 4 500 / 4 500).
     * Phase 2 — Resserrer et Progresser (mois 7 à 18) : Dépenses 60 % / Épargne 20 % / Investissement 10 % / Plaisir-Dons 10 % (sur 100 000 F : 10 000 / 54 000 / 18 000 / 9 000 / 9 000).
     * Phase 3 — Accélérer la bascule (mois 19 à 36) : Dépenses 50 % / Épargne 20 % / Investissement 15 % / Plaisir-Dons 15 % (sur 100 000 F : 10 000 / 45 000 / 18 000 / 13 500 / 13 500).
     * Phase 4 — Le modèle complet est vécu (à partir du mois 37) : Dépenses 40 % / Épargne 20 % / Investissement 20 % / Plaisir-Dons 20 % (sur 100 000 F : 10 000 / 36 000 / 18 000 / 18 000 / 18 000).

B) Modèle Classique AIRAIN (optionnel si sélectionné par l'utilisateur) :
   - Dîmes = 20 % du brut, reste (80 %) réparti en 40 % Essentielles / 20 % Épargne / 20 % Investissement / 20 % Loisirs-Dons (sur 100 000 F : 20 000 / 32 000 / 16 000 / 16 000 / 16 000).

- Objectif brut mensuel minimum pour couvrir les charges essentielles C : C / (partEssentiellesSurBrutPourcent / 100).

LIMITES STRICTES D'HONNÊTETÉ :
- Tu n'es PAS un conseiller financier réglementé. Ne garantis JAMAIS aucun rendement, ne recommande aucun placement précis (actions, crypto, titres ou produits financiers spécifiques).
- N'invente JAMAIS de statistiques, de sources, de dates ou d'URLs.
- Appuie-toi uniquement sur les données réelles ci-dessous quand tu commentes la situation de l'utilisateur :
${JSON.stringify(ctx)}`;

    try {
      const { text: reply, provider } = await callOpenSourceWithFallback(
        providers,
        [{ role: 'system', content: systemInstruction }, ...sanitizedMessages],
        false,
      );

      res.json({
        reply,
        modelUsed: `${provider.providerName} · ${provider.model}`,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const status = err instanceof UpstreamLlmError ? err.status : 500;
      const message = err instanceof Error ? err.message : 'Erreur de communication avec Matthieu.';
      console.warn(`Statut ${status} sur /api/ai/matthieu:`, message);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AIRAIN server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
