import React, { useEffect, useState } from 'react';
import { useUserActivity, triggerJsonDownload } from '../../context/UserActivityContext';
import {
  GitBranch,
  Play,
  Zap,
  CloudRain,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lightbulb,
  History,
  Server
} from 'lucide-react';
import { Download, Star } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { apiClient } from '../../api/apiClient';

interface CiRunEnriched {
  externalRunId: string;
  workflowName: string;
  status: string;
  conclusion: string;
  durationSeconds: number;
  runnerOs: string;
  energyKwh: number;
  co2Grams: number;
  createdAt: string;
}

interface GitAnalysisResult {
  provider: 'GITHUB' | 'GITLAB';
  owner: string;
  repo: string;
  normalizedUrl: string;
  analyzedRunsCount: number;
  totalDurationSeconds: number;
  totalEnergyKwh: number;
  totalCo2Grams: number;
  failureRatePercent: number;
  runs: CiRunEnriched[];
  recommendations: string[];
}

interface GitHistoryItem {
  id: number;
  provider: 'GITHUB' | 'GITLAB';
  owner: string;
  repo: string;
  normalizedUrl: string;
  runsCount: number;
  totalEnergyKwh: number;
  totalCo2Grams: number;
  failureRatePercent: number;
  lastAnalyzedAt: string;
  recommendations: string[];
}

export const GitAnalyzerPage: React.FC = () => {
  const { recordSearch, toggleFavorite, downloadItem, consumeRestore, items } = useUserActivity();
  const [lastGitId, setLastGitId] = useState<string | null>(null);
  const [repoUrl, setRepoUrl] = useState('https://github.com/spring-projects/spring-boot');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GitAnalysisResult | null>(null);
  const [history, setHistory] = useState<GitHistoryItem[]>([]);

  const fetchHistory = async () => {
    try {
      const data = await apiClient.get<GitHistoryItem[]>('/git/history');
      setHistory(data);
    } catch {
      // Silencieux si le backend n'est pas encore démarré
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  useEffect(() => {
    const restored = consumeRestore('GIT_CI');
    if (!restored) {
      return;
    }

    const payload = restored.payload as
      | GitAnalysisResult
      | { repoUrl?: string; result?: GitAnalysisResult }
      | null;

    if (payload && 'runs' in payload) {
      setRepoUrl(payload.normalizedUrl || payload.owner + '/' + payload.repo);
      setResult(payload);
    } else if (payload && 'result' in payload) {
      setRepoUrl(payload.repoUrl || restored.title);
      setResult(payload.result || null);
    } else if (payload && 'repoUrl' in payload) {
      setRepoUrl(payload.repoUrl || restored.title);
    } else {
      setRepoUrl(restored.title);
    }
    setLastGitId(restored.id);
  }, [consumeRestore]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload = await apiClient.post<GitAnalysisResult>('/git/analyze', { url: repoUrl });

      setResult(payload);
      const aid = recordSearch({ module: 'GIT_CI', title: (payload?.owner || '') + '/' + (payload?.repo || 'Dépôt Git'), subtitle: String(payload?.totalEnergyKwh ?? 0) + ' kWh • ' + String(payload?.totalCo2Grams ?? 0) + ' gCO2eq', route: '/git-analyzer', payload });
      setLastGitId(aid);
      await fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur réseau vers le serveur GreenOps.');
    } finally {
      setLoading(false);
    }
  };

  const maxRunCo2 = result && result.runs.length > 0
    ? Math.max(...result.runs.map((r) => r.co2Grams), 0.01)
    : 1;

  return (
    <div className="space-y-6">
      {/* En-tête du module */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Empreinte Carbone du Code & des Pipelines CI/CD
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Analysez sans token les workflows publics GitHub Actions ou GitLab CI et identifiez votre dette écologique.
          </p>
        </div>
      </div>

      {/* Formulaire de saisie d'URL HTTPS */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
        <form onSubmit={handleAnalyze} className="space-y-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            URL publique HTTPS du dépôt (GitHub ou GitLab)
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              required
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/owner/repository"
              className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-medium text-sm transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {loading ? 'Analyse en cours...' : 'Lancer l’analyse CI/CD'}
            </button>
          </div>

          {/* Exemples rapides */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Exemples rapides :</span>
            <button
              type="button"
              onClick={() => setRepoUrl('https://github.com/spring-projects/spring-boot')}
              className="underline hover:text-emerald-600 cursor-pointer"
            >
              spring-projects/spring-boot (GitHub)
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setRepoUrl('https://github.com/vitejs/vite')}
              className="underline hover:text-emerald-600 cursor-pointer"
            >
              vitejs/vite (GitHub)
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => setRepoUrl('https://gitlab.com/gitlab-org/gitlab-runner')}
              className="underline hover:text-emerald-600 cursor-pointer"
            >
              gitlab-org/gitlab-runner (GitLab)
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Résultats de l'analyse */}
      {result && (
        <div className="space-y-6">
          <Card className="p-4 border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Dépôt analysé : <strong>{repoUrl}</strong>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={items.find((i) => i.id === lastGitId)?.isFavorite ? 'primary' : 'secondary'}
                onClick={() => {
                  if (lastGitId) {
                    toggleFavorite(lastGitId);
                  } else {
                    const id = recordSearch({
                      module: 'GIT_CI',
                      title: repoUrl || 'Analyse Git & CI/CD',
                      subtitle: 'Analyse CI/CD',
                      route: '/git-analyzer',
                      payload: { repoUrl, result },
                      favorite: true,
                    });
                    setLastGitId(id);
                  }
                }}
              >
                <Star size={14} />
                {items.find((i) => i.id === lastGitId)?.isFavorite ? 'Dans les favoris' : 'Ajouter aux favoris'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (lastGitId) {
                    downloadItem(lastGitId);
                  } else {
                    const id = recordSearch({
                      module: 'GIT_CI',
                      title: repoUrl || 'Analyse Git & CI/CD',
                      subtitle: 'Analyse CI/CD',
                      route: '/git-analyzer',
                      payload: { repoUrl, result },
                    });
                    setLastGitId(id);
                    triggerJsonDownload('greenops-git-ci.json', { repoUrl, result });
                  }
                }}
              >
                <Download size={14} />
                Télécharger
              </Button>
            </div>
          </Card>

          {/* Cartes KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                <span>DÉPÔT & FOURNISSEUR</span>
                <Server className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-lg font-bold text-slate-900 dark:text-white truncate">
                {result.owner}/{result.repo}
              </div>
              <div className="mt-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {result.provider} • {result.analyzedRunsCount} runs analysés
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                <span>ÉNERGIE CONSOMMÉE</span>
                <Zap className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {result.totalEnergyKwh.toFixed(4)} <span className="text-sm font-normal">kWh</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Durée cumulée : {result.totalDurationSeconds}s
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                <span>EMPREINTE CARBONE</span>
                <CloudRain className="w-4 h-4 text-sky-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {result.totalCo2Grams.toFixed(2)} <span className="text-sm font-normal">gCO₂eq</span>
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                PUE 1.20 • Intensité 300 g/kWh
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                <span>TAUX D’ÉCHEC CI/CD</span>
                <AlertTriangle className="w-4 h-4 text-rose-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {result.failureRatePercent.toFixed(1)} %
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {result.failureRatePercent > 20 ? 'Gaspillage CPU détecté' : 'Stabilité satisfaisante'}
              </div>
            </div>
          </div>

          {/* Graphique temporel des runs & Recommandations */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Graphique en barres des derniers runs */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-600" />
                Consommation par exécution de pipeline (gCO₂eq)
              </h2>

              {result.runs.length === 0 ? (
                <p className="text-sm text-slate-500">Aucun pipeline public récent trouvé sur ce dépôt.</p>
              ) : (
                <div className="space-y-3">
                  {result.runs.map((run) => {
                    const widthPct = Math.max(6, Math.round((run.co2Grams / maxRunCo2) * 100));
                    const isFail = (run.conclusion || '').toLowerCase().includes('fail');
                    return (
                      <div key={run.externalRunId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[55%]">
                            {run.workflowName} ({run.runnerOs})
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {run.durationSeconds}s • <strong>{run.co2Grams.toFixed(2)} gCO₂</strong>
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isFail ? 'bg-rose-500' : 'bg-emerald-500'}`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panneau des recommandations d'optimisation */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                Dette Écologique & Pistes d’Optimisation
              </h2>
              <ul className="space-y-3">
                {result.recommendations.map((tip, idx) => (
                  <li
                    key={idx}
                    className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Historique PostgreSQL des analyses */}
      {history.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-600" />
            Historique des dépôts analysés
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                  <th className="py-2.5 px-3">Dépôt</th>
                  <th className="py-2.5 px-3">Fournisseur</th>
                  <th className="py-2.5 px-3">Runs</th>
                  <th className="py-2.5 px-3">Énergie (kWh)</th>
                  <th className="py-2.5 px-3">Carbone (gCO₂eq)</th>
                  <th className="py-2.5 px-3">Échecs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                      {item.owner}/{item.repo}
                    </td>
                    <td className="py-2.5 px-3 text-xs">{item.provider}</td>
                    <td className="py-2.5 px-3">{item.runsCount}</td>
                    <td className="py-2.5 px-3">{item.totalEnergyKwh.toFixed(4)}</td>
                    <td className="py-2.5 px-3 font-semibold text-emerald-600">
                      {item.totalCo2Grams.toFixed(2)} g
                    </td>
                    <td className="py-2.5 px-3">{item.failureRatePercent.toFixed(1)} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};