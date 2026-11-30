import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, AlertCircle, TrendingDown } from "lucide-react";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { useUserActivity } from "../context/UserActivityContext";
import {
  createSubscription,
  listRecentAlerts,
  type AlertEvent,
  type TargetType,
} from "./auth/monitoringApi";

export const AlertsPage: React.FC = () => {
  const { recordSearch, consumeRestore } = useUserActivity();
  const [targetId, setTargetId] = useState<string>("");
  const [targetType, setTargetType] = useState<TargetType>("WEB");
  const [thresholdDelta, setThresholdDelta] = useState<number>(10);
  const [recentAlerts, setRecentAlerts] = useState<AlertEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const restored = consumeRestore("ALERTS");
    if (!restored) {
      return;
    }
    const p = restored.payload as { targetId?: string; targetType?: TargetType; thresholdDelta?: number } | null;
    setTargetId(p?.targetId || restored.title);
    if (p?.targetType) setTargetType(p.targetType);
    if (typeof p?.thresholdDelta === "number") setThresholdDelta(p.thresholdDelta);
  }, [consumeRestore]);

  useEffect(() => {
    void listRecentAlerts()
      .then(setRecentAlerts)
      .catch((err: unknown) => {
        setErrorMessage(
          err instanceof Error ? err.message : "Impossible de charger le récapitulatif des alertes."
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  async function handleFollow(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = targetId.trim();
    if (!trimmed) {
      return;
    }

    setInfoMessage(null);
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const created = await createSubscription({
        targetType,
        targetId: trimmed,
        thresholdDelta,
      });
      recordSearch({
        module: "ALERTS",
        title: created.targetId,
        subtitle: `${created.targetType === "GIT" ? "Dépôt Git" : "Site web"} • Seuil : ${created.thresholdDelta} %`,
        route: "/alerts",
        payload: {
          targetType: created.targetType,
          targetId: created.targetId,
          thresholdDelta: created.thresholdDelta,
        },
      });
      setTargetId("");
      setInfoMessage(
        `« ${created.targetId} » est maintenant suivi (seuil ${created.thresholdDelta} %). Retrouvez la liste complète dans Mon profil.`
      );
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Impossible d'enregistrer le suivi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Alertes Email</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Suivez un site web ou un dépôt Git pour recevoir un email lorsqu'il dépasse votre seuil de dérive. La gestion de votre liste complète se fait dans Mon profil.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm flex items-center gap-2.5"
        >
          <AlertCircle size={18} className="shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {infoMessage && (
        <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-sm flex items-center gap-2.5">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{infoMessage}</span>
        </div>
      )}

      <Card className="p-6 space-y-5">
        <h2 className="text-base font-bold">Suivre une ressource</h2>

        <form onSubmit={handleFollow} className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5 text-sm sm:col-span-2">
              <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Bell size={15} className="text-emerald-600" />
                URL du site ou du dépôt
              </span>
              <input
                type="text"
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="https://exemple.fr ou https://github.com/owner/repository"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Type</span>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as TargetType)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="WEB">Site web</option>
                <option value="GIT">Dépôt Git</option>
              </select>
            </label>
          </div>

          <div className="max-w-xs">
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Seuil de déclenchement (%)
              </span>
              <input
                type="number"
                required
                min={0.1}
                step={0.5}
                value={thresholdDelta}
                onChange={(e) => setThresholdDelta(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="pt-1">
            <Button type="submit" disabled={submitting}>
              <Bell size={16} />
              Suivre
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <TrendingDown className="h-5 w-5 text-emerald-600 dark:text-emerald-500" />
          <h2 className="text-base font-bold">
            Récapitulatif des 5 derniers changements détectés
          </h2>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Chargement…</p>
        ) : recentAlerts.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Aucun changement détecté pour le moment sur vos ressources suivies.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {recentAlerts.map((alert) => (
              <li
                key={alert.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {alert.targetType}
                    </span>
                    <strong className="truncate">{alert.targetId}</strong>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Score : {alert.previousScore.toFixed(1)} → {alert.currentScore.toFixed(1)} •
                    Variation : {alert.deltaPercent >= 0 ? "+" : ""}
                    {alert.deltaPercent.toFixed(1)} % (seuil {alert.thresholdDelta} %)
                    {alert.gradeDropped ? " • Note EcoIndex dégradée" : ""}
                  </p>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right shrink-0 space-y-1">
                  <div>{new Date(alert.createdAt).toLocaleString("fr-FR")}</div>
                  <div
                    className={
                      alert.emailSent
                        ? "text-emerald-600 dark:text-emerald-400 font-medium"
                        : "text-amber-600 dark:text-amber-400 font-medium"
                    }
                  >
                    {alert.emailSent ? "Email envoyé" : "Email non envoyé"}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};
