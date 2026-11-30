import { useEffect, useState, type FormEvent } from 'react';
import { Download, Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { apiClient } from '../../api/apiClient';
import { useUserActivity, triggerJsonDownload } from '../../context/UserActivityContext';

interface DomAnalysisResult {
  url: string;
  title: string;
  totalElements: number;
  totalImages: number;
  imagesWithoutAlt: number;
  cssFiles: number;
  scripts: number;
  htmlSizeBytes: number;
}

interface CategoryScore {
  id: string;
  title: string;
  score: number;
}

interface Recommendation {
  id: string;
  title: string;
  description: string;
  score: number;
  displayValue: string;
  savingsMs: number | null;
  savingsBytes: number | null;
}

interface WebAuditResult {
  dom: DomAnalysisResult;
  lighthouse: {
    analyzedUrl: string;
    scores: CategoryScore[];
    recommendations: Recommendation[];
    networkMetrics: {
      totalRequests: number | null;
      totalTransferBytes: number | null;
    };
  } | null;
  ecoIndex: {
    score: number;
    grade: string;
    co2Grams: number;
    waterCl: number;
  } | null;
  lighthouseStatus: string;
  lighthouseError: string | null;
}

export function WebAuditPage() {
  const { recordSearch, toggleFavorite, downloadItem, consumeRestore, items } = useUserActivity();
  const [lastWebActivityId, setLastWebActivityId] = useState<string | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WebAuditResult | null>(null);
  const [recommendationIndex, setRecommendationIndex] = useState(0);

  useEffect(() => {
    const restored = consumeRestore('AUDIT_WEB');
    if (!restored) {
      return;
    }

    const payload = restored.payload as
      | WebAuditResult
      | { url?: string; report?: WebAuditResult }
      | null;

    if (payload && 'dom' in payload) {
      setUrl(payload.dom.url);
      setResult(payload);
    } else if (payload && 'report' in payload && payload.report) {
      setUrl(payload.url || payload.report.dom.url);
      setResult(payload.report);
    } else if (payload && 'url' in payload && payload.url) {
      setUrl(payload.url);
    } else {
      setUrl(restored.title);
    }
    setLastWebActivityId(restored.id);
  }, [consumeRestore]);

  useEffect(() => {
    setRecommendationIndex(0);
  }, [result]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError('');
    setResult(null);

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url.trim());
    } catch {
      setError('Veuillez saisir une adresse URL valide.');
      return;
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      setError('Seules les adresses HTTP et HTTPS sont acceptées.');
      return;
    }

    setLoading(true);

    try {
      const typedResult = await apiClient.post<WebAuditResult>('/web-audit/analyze', {
        url: parsedUrl.toString(),
      });
      setResult(typedResult);
      const webUrl = typedResult?.dom?.url || parsedUrl.toString();
      const ecoScore = typedResult?.ecoIndex?.score;
      const webGrade = typedResult?.ecoIndex?.grade;
      const actId = recordSearch({
        module: 'AUDIT_WEB',
        title: webUrl,
        subtitle: 'EcoIndex ' + String(ecoScore ?? 'N/A') + ' (' + String(webGrade ?? '-') + ') • ' + String(typedResult?.dom?.totalElements ?? 0) + ' éléments DOM',
        route: '/audit-web',
        payload: typedResult,
      });
      setLastWebActivityId(actId);
    } catch (err) {
      if (err instanceof TypeError) {
        setError(
          'Impossible de contacter le backend. Vérifiez que Spring Boot est démarré sur le port 8080.'
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Une erreur est survenue pendant l'audit."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} octets`;
    }

    return `${(bytes / 1024).toFixed(2)} Ko`;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
          Audit Web & EcoIndex
        </h1>

        <p className="mt-2 text-slate-500">
          Analysez les performances et l'impact environnemental de votre site.
        </p>
      </div>

      {/* Formulaire */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          Lancer un nouvel audit
        </h2>

        <p className="mt-2 text-sm text-slate-500">
          Entrez l'adresse du site Web que vous souhaitez analyser.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="website-url"
              className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Adresse du site Web
            </label>

            <input
              id="website-url"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://www.exemple.com"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="rounded-lg bg-emerald-600 px-6 py-3 font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Analyse en cours..." : "Lancer l'audit"}
          </button>
        </form>
      </div>

      {/* Résultats */}
              {result && (
        <div className="space-y-6">
          <Card className="p-4 border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Audit analysé : <strong>{result.dom.url}</strong>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={items.find((i) => i.id === lastWebActivityId)?.isFavorite ? 'primary' : 'secondary'}
                onClick={() => {
                  if (lastWebActivityId) {
                    toggleFavorite(lastWebActivityId);
                  } else {
                    const id = recordSearch({
                      module: 'AUDIT_WEB',
                      title: result.dom?.url || url || 'Audit Web',
                      subtitle: `EcoIndex ${result.ecoIndex?.score ?? 'N/A'}`,
                      route: '/audit-web',
                      payload: result,
                      favorite: true,
                    });
                    setLastWebActivityId(id);
                  }
                }}
              >
                <Star size={14} />
                {items.find((i) => i.id === lastWebActivityId)?.isFavorite ? 'Dans les favoris' : 'Ajouter aux favoris'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  if (lastWebActivityId) {
                    downloadItem(lastWebActivityId);
                  } else {
                    const id = recordSearch({
                      module: 'AUDIT_WEB',
                      title: result.dom?.url || url || 'Audit Web',
                      subtitle: `EcoIndex ${result.ecoIndex?.score ?? 'N/A'}`,
                      route: '/audit-web',
                      payload: result,
                    });
                    setLastWebActivityId(id);
                    triggerJsonDownload('greenops-audit-web.json', result);
                  }
                }}
              >
                <Download size={14} />
                Télécharger
              </Button>
            </div>
          </Card>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Résultats de l'audit
            </h2>
            <p className="mt-1 break-all text-sm text-slate-500">
              {result.dom.url}
            </p>
          </div>

          {/* EcoIndex */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold text-slate-500">EcoIndex</h3>

              {result.ecoIndex ? (
                <>
                  <p className="mt-2 text-4xl font-bold text-emerald-600">
                    {result.ecoIndex.score}
                    <span className="text-lg"> / 100</span>
                  </p>
                  <p className="mt-2 text-slate-700 dark:text-slate-300">
                    Grade : <strong>{result.ecoIndex.grade}</strong>
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm text-amber-600">
                  Données insuffisantes pour calculer l'EcoIndex.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold text-slate-500">
                Émissions estimées
              </h3>

              {result.ecoIndex ? (
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                  {result.ecoIndex.co2Grams} gCO₂eq
                </p>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Non disponible</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-semibold text-slate-500">
                Consommation d'eau estimée
              </h3>

              {result.ecoIndex ? (
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                  {result.ecoIndex.waterCl} cl
                </p>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Non disponible</p>
              )}
            </div>
          </div>

          {/* Analyse DOM */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Analyse technique du site
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {result.dom.title || 'Titre non disponible'}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Metric label="Éléments HTML" value={result.dom.totalElements} />
              <Metric label="Images" value={result.dom.totalImages} />
              <Metric
                label="Images sans attribut alt"
                value={result.dom.imagesWithoutAlt}
              />
              <Metric label="Fichiers CSS" value={result.dom.cssFiles} />
              <Metric label="Scripts JavaScript" value={result.dom.scripts} />
              <Metric
                label="Taille HTML"
                value={formatBytes(result.dom.htmlSizeBytes)}
              />
            </div>
          </div>

          {/* Lighthouse */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Analyse Google Lighthouse
            </h3>

            {result.lighthouseStatus === 'AVAILABLE' && result.lighthouse ? (
              <>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {result.lighthouse.scores.map((category) => (
                    <div
                      key={category.id}
                      className="rounded-lg bg-slate-50 p-4 dark:bg-slate-800"
                    >
                      <p className="text-sm text-slate-500">
                        {category.title}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-emerald-600">
                        {category.score} / 100
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Metric
                    label="Requêtes réseau"
                    value={
                      result.lighthouse.networkMetrics.totalRequests ?? 'N/D'
                    }
                  />
                  <Metric
                    label="Données transférées"
                    value={
                      result.lighthouse.networkMetrics.totalTransferBytes !==
                      null
                        ? formatBytes(
                            result.lighthouse.networkMetrics.totalTransferBytes
                          )
                        : 'N/D'
                    }
                  />
                </div>

                <h4 className="mt-6 font-semibold text-slate-900 dark:text-white">
                  Recommandations Lighthouse
                </h4>

                {result.lighthouse.recommendations.length > 0 ? (
                  <div className="mt-3">
                    {(() => {
                      const recommendations = result.lighthouse.recommendations;
                      const safeIndex = recommendations.length
                        ? Math.min(recommendationIndex, recommendations.length - 1)
                        : 0;
                      const recommendation = recommendations[safeIndex];

                      const previousRecommendation = () => {
                        setRecommendationIndex((current) =>
                          (current - 1 + recommendations.length) % recommendations.length
                        );
                      };
                      const nextRecommendation = () => {
                        setRecommendationIndex((current) =>
                          (current + 1) % recommendations.length
                        );
                      };

                      return (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-emerald-600">
                                Recommandation {safeIndex + 1} / {recommendations.length}
                              </p>
                              <p className="mt-2 font-semibold text-slate-900 dark:text-white">
                                {recommendation.title}
                              </p>
                            </div>
                            {recommendation.displayValue && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                                {recommendation.displayValue}
                              </span>
                            )}
                          </div>

                          <p className="mt-3 line-clamp-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
                            {recommendation.description}
                          </p>

                          <div className="mt-5 flex items-center justify-between gap-3">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={previousRecommendation}
                              aria-label="Recommandation précédente"
                            >
                              <ChevronLeft size={16} />
                              Précédente
                            </Button>

                            <div className="flex max-w-[180px] gap-1.5 overflow-hidden" aria-label="Navigation des recommandations">
                              {recommendations.map((item, index) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  aria-label={`Afficher la recommandation ${index + 1}`}
                                  onClick={() => setRecommendationIndex(index)}
                                  className={`h-2 rounded-full transition-all ${
                                    index === safeIndex
                                      ? 'w-5 bg-emerald-600'
                                      : 'w-2 bg-slate-300 dark:bg-slate-600'
                                  }`}
                                />
                              ))}
                            </div>

                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={nextRecommendation}
                              aria-label="Recommandation suivante"
                            >
                              Suivante
                              <ChevronRight size={16} />
                            </Button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500">
                    Aucune recommandation à afficher.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-amber-600">
                Analyse Lighthouse indisponible.
                {result.lighthouseError
                  ? ` ${result.lighthouseError}`
                  : ' Vérifiez la configuration de Google PageSpeed.'}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Présentation des fonctionnalités */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: 'EcoIndex',
            description: 'Évaluation de la sobriété environnementale.',
          },
          {
            title: 'Performance',
            description: 'Analyse des performances avec PageSpeed Insights.',
          },
          {
            title: 'Hébergement vert',
            description:
              'Vérification avec Green Web Foundation. Cette fonctionnalité sera connectée séparément.',
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
          >
            <h3 className="font-semibold text-slate-900 dark:text-white">
              {item.title}
            </h3>
            <p className="mt-2 text-sm text-slate-500">{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-800">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

export default WebAuditPage;