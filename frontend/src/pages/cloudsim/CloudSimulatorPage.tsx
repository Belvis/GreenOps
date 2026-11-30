import React, { useEffect, useRef, useState } from "react";
import {
  ShieldCheck,
  Star,
  Download,
  Play,
  AlertCircle,
  CheckCircle2,
  ArrowRightLeft,
  Globe,
  Server,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import { useUserActivity, triggerJsonDownload } from "../../context/UserActivityContext";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Badges";
import {
  CloudApiError,
  detectHostingLocation,
  fetchRegions,
  runSimulation,
  saveFavorite,
} from "./api";
import type {
  HostingDetectionResult,
  RegionSimulationResult,
  SimulationComparisonResult,
} from "./api";
import type { CloudRegion, GdprStatus } from "./types";

interface UiErrorState {
  status: number;
  error: string;
  message: string;
}

function formatGdprLabel(status: GdprStatus | string): string {
  switch (status) {
    case "UE_RGPD":
      return "UE / RGPD";
    case "ADEQUAT":
      return "Adéquation RGPD";
    case "HORS_UE_CLOUD_ACT":
      return "Hors UE (CLOUD Act)";
    default:
      return String(status);
  }
}

function buildSearchLabel(
  sourceUrl: string,
  vcpu: number,
  ramGb: number,
  recommendedZone?: string
): string {
  const cleanUrl = sourceUrl.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (cleanUrl) {
    return cleanUrl;
  }
  const zoneSuffix = recommendedZone ? ` • ${recommendedZone}` : "";
  return `Simulation ${vcpu} vCPU / ${ramGb} Go${zoneSuffix}`;
}

function toUiError(err: unknown, fallbackMessage: string): UiErrorState {
  if (err instanceof CloudApiError) {
    return {
      status: err.status,
      error: err.error,
      message: err.message,
    };
  }
  return {
    status: 500,
    error: "Error",
    message: err instanceof Error ? err.message : fallbackMessage,
  };
}

interface EmissionsChartProps {
  results: RegionSimulationResult[];
  recommendedZoneCode?: string;
  comparisonZoneCode?: string;
  comparisonIsDetected?: boolean;
}

const EmissionsBarChart: React.FC<EmissionsChartProps> = ({
  results,
  recommendedZoneCode,
  comparisonZoneCode,
  comparisonIsDetected,
}) => {
  if (results.length === 0) {
    return null;
  }

  const maxCarbon = Math.max(...results.map((r) => r.carbonGrams), 1);
  const barWidth = 76;
  const gap = 24;
  const chartHeight = 180;
  const width = Math.max(460, results.length * (barWidth + gap) + 40);

  return (
    <Card className="p-6 space-y-4">
      <div>
        <h3 className="text-base font-bold">Comparaison des émissions estimées par région (gCO2eq)</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Vert : région recommandée • Ambre : région actuelle/détectée • Bleu : éligible • Gris : exclu RGPD.
        </p>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${chartHeight + 58}`}
          width="100%"
          height={chartHeight + 58}
          className="min-w-[460px]"
          role="img"
          aria-label="Comparatif des émissions carbone par région"
        >
          {results.map((item, idx) => {
            const ratio = Math.max(0, item.carbonGrams) / maxCarbon;
            const height = Math.round(ratio * (chartHeight - 24));
            const x = 20 + idx * (barWidth + gap);
            const y = chartHeight - height;
            const isRecommended = item.zoneCode === recommendedZoneCode;
            const isCompared = Boolean(comparisonZoneCode) && item.zoneCode === comparisonZoneCode;
            const fill = isRecommended
              ? "#16a34a"
              : isCompared
              ? "#d97706"
              : item.eligibleForRecommendation
              ? "#0284c7"
              : "#94a3b8";

            return (
              <g key={item.zoneCode} transform={`translate(${x}, 0)`}>
                <title>
                  {`${item.displayName} (${item.zoneCode}) : ${item.carbonGrams.toFixed(1)} gCO2eq | PUE ${item.pue.toFixed(2)} | ${item.carbonIntensityGco2PerKwh.toFixed(1)} g/kWh`}
                </title>
                <text
                  x={barWidth / 2}
                  y={Math.max(12, y - 6)}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="currentColor"
                >
                  {item.carbonGrams.toFixed(0)}
                </text>
                <rect
                  x={0}
                  y={y}
                  width={barWidth}
                  height={Math.max(2, height)}
                  rx={6}
                  fill={fill}
                />
                <text
                  x={barWidth / 2}
                  y={chartHeight + 16}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isRecommended || isCompared ? "700" : "500"}
                  fill="currentColor"
                >
                  {item.zoneCode}
                </text>
                <text
                  x={barWidth / 2}
                  y={chartHeight + 32}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                >
                  {isRecommended
                    ? "Recommandé"
                    : isCompared
                    ? comparisonIsDetected
                      ? "Détecté"
                      : "Actuel"
                    : item.eligibleForRecommendation
                    ? "Éligible"
                    : "Exclu RGPD"}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </Card>
  );
};

export const CloudSimulatorPage: React.FC = () => {
  const { userEmail } = useApp();
  const { recordSearch, toggleFavorite, downloadItem, consumeRestore, items } = useUserActivity();
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);

  const [sourceUrl, setSourceUrl] = useState<string>("");
  const [currentZoneCode, setCurrentZoneCode] = useState<string>("");
  const [vcpu, setVcpu] = useState<number>(4);
  const [ramGb, setRamGb] = useState<number>(16);
  const [storageGb, setStorageGb] = useState<number>(250);
  const [hoursPerDay, setHoursPerDay] = useState<number>(24);
  const [durationDays, setDurationDays] = useState<number>(30);
  const [strictRgpd, setStrictRgpd] = useState<boolean>(true);

  const [regions, setRegions] = useState<CloudRegion[]>([]);
  const [simulation, setSimulation] = useState<SimulationComparisonResult | null>(null);
  const [hostingDetection, setHostingDetection] = useState<HostingDetectionResult | null>(null);
  const [submittedSourceUrl, setSubmittedSourceUrl] = useState<string>("");
  const [submittedCurrentZone, setSubmittedCurrentZone] = useState<string>("");
  const [submittedSearchLabel, setSubmittedSearchLabel] = useState<string>("");
  const [lastActivityId, setLastActivityId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [savingFav, setSavingFav] = useState<boolean>(false);
  const [apiError, setApiError] = useState<UiErrorState | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchRegions()
      .then((loadedRegions) => {
        if (active) {
          setRegions(loadedRegions);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setApiError(toUiError(err, "Erreur de chargement des régions"));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const restored = consumeRestore("CLOUD_SIM");
    if (!restored || !restored.payload) {
      return;
    }
    const p = restored.payload as {
      sourceUrl?: string | null;
      currentZoneCode?: string | null;
      hostingDetection?: HostingDetectionResult | null;
      parameters?: {
        vcpu?: number;
        ramGb?: number;
        storageGb?: number;
        hoursPerDay?: number;
        durationDays?: number;
        strictRgpd?: boolean;
      };
      result?: SimulationComparisonResult | null;
    };

    const nextUrl = p.sourceUrl || "";
    const nextZone = p.currentZoneCode || "";
    const nextVcpu = p.parameters?.vcpu ?? 4;
    const nextRam = p.parameters?.ramGb ?? 16;
    const nextStorage = p.parameters?.storageGb ?? 250;
    const nextHours = p.parameters?.hoursPerDay ?? 24;
    const nextDays = p.parameters?.durationDays ?? 30;
    const nextRgpd = p.parameters?.strictRgpd ?? true;

    setSourceUrl(nextUrl);
    setCurrentZoneCode(nextZone);
    setVcpu(nextVcpu);
    setRamGb(nextRam);
    setStorageGb(nextStorage);
    setHoursPerDay(nextHours);
    setDurationDays(nextDays);
    setStrictRgpd(nextRgpd);
    setSubmittedSourceUrl(nextUrl);
    setSubmittedCurrentZone(nextZone);
    setSubmittedSearchLabel(restored.title);
    setHostingDetection(p.hostingDetection ?? null);
    setLastActivityId(restored.id);

    if (p.result) {
      setSimulation(p.result);
    } else {
      runSimulation({
        vcpu: nextVcpu,
        ramGb: nextRam,
        storageGb: nextStorage,
        hoursPerDay: nextHours,
        durationDays: nextDays,
        strictRgpd: nextRgpd,
        sourceUrl: nextUrl || undefined,
        currentZoneCode: nextZone || p.hostingDetection?.mappedZoneCode || undefined,
      })
        .then((res) => setSimulation(res))
        .catch(() => {});
    }
  }, [consumeRestore]);

  function scrollToResults() {
    window.setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  async function handleSimulate(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setApiError(null);
    setInfoMessage(null);

    const trimmedUrl = sourceUrl.trim();
    let detectedInfo: HostingDetectionResult | null = null;

    try {
      if (trimmedUrl) {
        try {
          detectedInfo = await detectHostingLocation(trimmedUrl);
        } catch {
          detectedInfo = null;
        }
      }

      const zoneForComparison =
        currentZoneCode || detectedInfo?.mappedZoneCode || undefined;

      const res = await runSimulation({
        vcpu,
        ramGb,
        storageGb,
        hoursPerDay,
        durationDays,
        strictRgpd,
        sourceUrl: trimmedUrl || undefined,
        currentZoneCode: zoneForComparison,
      });

      const searchLabel = buildSearchLabel(
        trimmedUrl,
        vcpu,
        ramGb,
        res.recommendedRegion.zoneCode
      );

      setHostingDetection(detectedInfo);
      setSimulation(res);
      setSubmittedSourceUrl(trimmedUrl);
      setSubmittedCurrentZone(currentZoneCode);
      setSubmittedSearchLabel(searchLabel);

      const actId = recordSearch({
        module: "CLOUD_SIM",
        title: searchLabel,
        subtitle: `Recommandé : ${res.recommendedRegion.zoneCode} (${res.recommendedRegion.carbonGrams.toFixed(1)} gCO2eq) • ${vcpu} vCPU / ${ramGb} Go`,
        route: "/cloud-simulator",
        payload: {
          sourceUrl: trimmedUrl || null,
          currentZoneCode: currentZoneCode || null,
          hostingDetection: detectedInfo,
          parameters: { vcpu, ramGb, storageGb, hoursPerDay, durationDays, strictRgpd },
          result: res,
        },
      });
      setLastActivityId(actId);
      scrollToResults();
    } catch (err: unknown) {
      setApiError(toUiError(err, "Erreur lors de la simulation"));
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveFavorite() {
    if (!simulation || !lastActivityId) {
      return;
    }

    setSavingFav(true);
    setApiError(null);
    setInfoMessage(null);

    const label = submittedSearchLabel || buildSearchLabel(sourceUrl, vcpu, ramGb);

    try {
      await saveFavorite({
        name: label,
        vcpu,
        ramGb,
        storageGb,
        hoursPerDay,
        durationDays,
      });

      const currentItem = items.find((i) => i.id === lastActivityId);
      if (!currentItem?.isFavorite) {
        toggleFavorite(lastActivityId);
      }

      setInfoMessage(`« ${label} » ajouté aux favoris dans votre profil.`);
    } catch (err: unknown) {
      setApiError(toUiError(err, "Impossible d'enregistrer le favori"));
    } finally {
      setSavingFav(false);
    }
  }

  function handleDownloadReport() {
    if (!simulation) {
      return;
    }

    const label = submittedSearchLabel || buildSearchLabel(sourceUrl, vcpu, ramGb);

    if (lastActivityId) {
      downloadItem(lastActivityId);
    } else {
      const exportData = {
        exportedAt: new Date().toISOString(),
        search: label,
        sourceUrl: submittedSourceUrl || null,
        hostingDetection,
        parameters: { vcpu, ramGb, storageGb, hoursPerDay, durationDays, strictRgpd },
        result: simulation,
      };
      const slug = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      triggerJsonDownload(`greenops-cloudsim-${slug || "rapport"}.json`, exportData);
    }
    setInfoMessage(`Rapport « ${label} » téléchargé et enregistré dans votre profil.`);
  }

  const recommended = simulation?.recommendedRegion;
  const rankedList = simulation?.rankedRegions ?? [];

  const detectedMappedZone = !submittedCurrentZone
    ? hostingDetection?.mappedZoneCode || ""
    : "";
  const effectiveComparisonZone = submittedCurrentZone || detectedMappedZone;
  const isDetectedComparison = !submittedCurrentZone && Boolean(detectedMappedZone);

  const comparedRegionResult = effectiveComparisonZone
    ? rankedList.find((r) => r.zoneCode === effectiveComparisonZone)
    : undefined;

  const isComparedOptimal =
    Boolean(comparedRegionResult) &&
    Boolean(recommended) &&
    comparedRegionResult?.zoneCode === recommended?.zoneCode;

  const carbonSavingsGrams =
    comparedRegionResult && recommended
      ? comparedRegionResult.carbonGrams - recommended.carbonGrams
      : undefined;

  const carbonSavingsPercent =
    comparedRegionResult && recommended && comparedRegionResult.carbonGrams > 0
      ? ((comparedRegionResult.carbonGrams - recommended.carbonGrams) / comparedRegionResult.carbonGrams) * 100
      : undefined;

  const isAlreadyFavorite = Boolean(
    lastActivityId && items.find((i) => i.id === lastActivityId)?.isFavorite
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Simulateur Cloud et Recommandation d'Hébergement</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Comparez les régions d'hébergement selon vos critères d'infrastructure, la sobriété carbone et la conformité RGPD.
        </p>
      </div>

      {apiError && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-sm flex items-center gap-2.5">
          <AlertCircle size={18} className="shrink-0" />
          <span>
            <strong>Erreur ({apiError.status}) :</strong> {apiError.message}
          </span>
        </div>
      )}

      {infoMessage && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2.5">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{infoMessage}</span>
        </div>
      )}

      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Paramètres de simulation</h2>
          <span className="text-xs text-slate-400">Compte : {userEmail || "invité"}</span>
        </div>

        <form onSubmit={handleSimulate} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Globe size={15} className="text-emerald-600" />
                Lien du site web ou dépôt Git (optionnel)
              </span>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://... ou https://github.com/..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Région / Hébergement actuel (optionnel)
              </span>
              <select
                value={currentZoneCode}
                onChange={(e) => setCurrentZoneCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="">Ne pas imposer de région de départ</option>
                {regions.map((reg) => (
                  <option key={reg.zoneCode} value={reg.zoneCode}>
                    {reg.zoneCode} — {reg.displayName} ({formatGdprLabel(reg.gdprStatus)})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">vCPU</span>
              <input
                type="number"
                min={1}
                max={256}
                value={vcpu}
                onChange={(e) => setVcpu(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">RAM (Go)</span>
              <input
                type="number"
                min={1}
                max={2048}
                value={ramGb}
                onChange={(e) => setRamGb(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Stockage NVMe (Go)</span>
              <input
                type="number"
                min={0}
                max={100000}
                value={storageGb}
                onChange={(e) => setStorageGb(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Heures / jour</span>
              <input
                type="number"
                min={1}
                max={24}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Durée (jours)</span>
              <input
                type="number"
                min={1}
                max={365}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none">
            <input
              type="checkbox"
              checked={strictRgpd}
              onChange={(e) => setStrictRgpd(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Mode RGPD strict (exclut Hors UE / CLOUD Act de la recommandation)</span>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={loading}>
              <Play size={16} />
              {loading ? "Simulation en cours..." : "Simuler et comparer les régions"}
            </Button>
          </div>
        </form>
      </Card>

      <div ref={resultsSectionRef} className="scroll-mt-6">
        {simulation && recommended && (
          <div className="space-y-6">
            <Card className="p-4 border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Recherche simulée : <strong>{submittedSearchLabel}</strong>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={isAlreadyFavorite ? "primary" : "secondary"}
                  disabled={savingFav}
                  onClick={handleSaveFavorite}
                >
                  <Star size={14} />
                  {savingFav
                    ? "Enregistrement..."
                    : isAlreadyFavorite
                    ? "Dans les favoris"
                    : "Ajouter aux favoris"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleDownloadReport}
                >
                  <Download size={14} />
                  Télécharger
                </Button>
              </div>
            </Card>

            {(submittedSourceUrl || hostingDetection) && (
              <Card className="p-5 border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                  <Server size={15} className="text-emerald-600" />
                  Diagnostic d'hébergement
                </div>
                {submittedSourceUrl && (
                  <div className="text-sm font-semibold break-all">{submittedSourceUrl}</div>
                )}
                {hostingDetection?.detected && hostingDetection.mappedZoneCode ? (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    IP résolue : <strong>{hostingDetection.ipAddress}</strong> • Localisation confirmée :{" "}
                    <strong>{hostingDetection.countryName || "France"}{hostingDetection.countryCode ? ` (${hostingDetection.countryCode})` : ""}</strong>
                    {hostingDetection.provider ? <> • Fournisseur : <strong>{hostingDetection.provider}</strong></> : null}
                    {" "}• Région associée : <strong>{hostingDetection.mappedZoneCode}</strong>.
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    {hostingDetection?.ipAddress
                      ? `IP résolue : ${hostingDetection.ipAddress}. `
                      : ""}
                    Localisation d'hébergement précise non déterminée avec certitude ; aucune région de départ n'est supposée.
                    {hostingDetection?.detectionMethod ? ` (${hostingDetection.detectionMethod}).` : ""}
                  </p>
                )}
              </Card>
            )}

            <div className={comparedRegionResult ? "grid lg:grid-cols-2 gap-6" : "space-y-6"}>
              {comparedRegionResult && (
                <Card
                  className={`p-6 space-y-2 ${
                    isComparedOptimal
                      ? "border-emerald-200 dark:border-emerald-800"
                      : "border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-amber-700 dark:text-amber-400">
                      <ArrowRightLeft size={16} />
                      {isDetectedComparison
                        ? `Hébergement détecté (${comparedRegionResult.zoneCode})`
                        : `Hébergement actuel (${comparedRegionResult.zoneCode})`}
                    </span>
                    <StatusBadge
                      type={comparedRegionResult.eligibleForRecommendation ? "green" : "warning"}
                      label={
                        isComparedOptimal
                          ? "Optimal selon critères"
                          : formatGdprLabel(comparedRegionResult.gdprStatus)
                      }
                    />
                  </div>
                  <div className="text-lg font-bold">
                    {comparedRegionResult.displayName} ({comparedRegionResult.zoneCode})
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Émissions : <strong>{comparedRegionResult.carbonGrams.toFixed(1)} gCO2eq</strong> • Énergie :{" "}
                    <strong>{comparedRegionResult.energyKwh.toFixed(2)} kWh</strong> • Intensité :{" "}
                    <strong>{comparedRegionResult.carbonIntensityGco2PerKwh.toFixed(1)} gCO2/kWh</strong>
                  </p>
                  {!isComparedOptimal && carbonSavingsGrams !== undefined && (
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300 pt-1">
                      Migration conseillée vers <strong>{recommended.zoneCode}</strong> : gain estimé de{" "}
                      <strong>{Math.max(0, carbonSavingsGrams).toFixed(1)} gCO2eq</strong>
                      {carbonSavingsPercent !== undefined && carbonSavingsPercent > 0
                        ? ` (-${carbonSavingsPercent.toFixed(1)} %)`
                        : ""}
                      .
                    </p>
                  )}
                </Card>
              )}

              <Card className="p-6 border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck size={16} />
                    Alternative recommandée
                  </span>
                  <StatusBadge type="green" label={formatGdprLabel(recommended.gdprStatus)} />
                </div>
                <div className="text-xl font-bold">
                  {recommended.displayName} ({recommended.zoneCode})
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Émissions estimées : <strong>{recommended.carbonGrams.toFixed(1)} gCO2eq</strong> • Énergie :{" "}
                  <strong>{recommended.energyKwh.toFixed(2)} kWh</strong> • Intensité :{" "}
                  <strong>{recommended.carbonIntensityGco2PerKwh.toFixed(1)} gCO2/kWh</strong> • PUE :{" "}
                  <strong>{recommended.pue.toFixed(2)}</strong>
                </p>
              </Card>
            </div>

            <EmissionsBarChart
              results={rankedList}
              recommendedZoneCode={recommended.zoneCode}
              comparisonZoneCode={effectiveComparisonZone}
              comparisonIsDetected={isDetectedComparison}
            />

            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold">Classement comparatif des régions</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                      <th className="py-2.5 px-3">Région</th>
                      <th className="py-2.5 px-3">Statut</th>
                      <th className="py-2.5 px-3">Conformité</th>
                      <th className="py-2.5 px-3">PUE</th>
                      <th className="py-2.5 px-3">Énergie (kWh)</th>
                      <th className="py-2.5 px-3">CO2 (gCO2eq)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rankedList.map((row) => {
                      const isRec = row.zoneCode === recommended.zoneCode;
                      const isComp = Boolean(effectiveComparisonZone) && row.zoneCode === effectiveComparisonZone;
                      return (
                        <tr key={row.zoneCode}>
                          <td className="py-3 px-3 font-medium">
                            {row.displayName} <span className="text-xs text-slate-400">({row.zoneCode})</span>
                          </td>
                          <td className="py-3 px-3 text-xs font-semibold">
                            {isRec ? (
                              <span className="text-emerald-600 dark:text-emerald-400">Recommandé</span>
                            ) : isComp ? (
                              <span className="text-amber-600 dark:text-amber-400">
                                {isDetectedComparison ? "Détecté" : "Actuel"}
                              </span>
                            ) : (
                              <span className="text-slate-400">Alternative</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge
                              type={row.eligibleForRecommendation ? "green" : "warning"}
                              label={formatGdprLabel(row.gdprStatus)}
                            />
                          </td>
                          <td className="py-3 px-3">{row.pue.toFixed(2)}</td>
                          <td className="py-3 px-3">{row.energyKwh.toFixed(2)}</td>
                          <td className="py-3 px-3 font-semibold">{row.carbonGrams.toFixed(1)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        )}
      </div>

      <Card className="p-6 space-y-4">
        <h2 className="text-base font-bold">Référentiel des régions ({regions.length})</h2>
        {regions.length === 0 ? (
          <p className="text-xs text-slate-500">Aucune région chargée.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {regions.map((reg) => (
              <div
                key={reg.zoneCode}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{reg.zoneCode}</span>
                  <StatusBadge
                    type={reg.gdprStatus === "HORS_UE_CLOUD_ACT" ? "warning" : "green"}
                    label={formatGdprLabel(reg.gdprStatus)}
                  />
                </div>
                <div className="text-sm font-medium">{reg.displayName}</div>
                <div className="text-xs text-slate-500">
                  {reg.country} • PUE {reg.pue.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};