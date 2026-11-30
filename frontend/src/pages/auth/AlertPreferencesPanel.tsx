import { useEffect, useState } from "react";
import { Bell, Trash2 } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import type { Subscription } from "./monitoringApi";
import { deleteSubscription, listSubscriptions, updateSubscription } from "./monitoringApi";

const inputClass =
  "rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 " +
  "text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none " +
  "focus:ring-2 focus:ring-emerald-500";

export default function AlertPreferencesPanel() {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const errorMessage = (e: unknown) =>
    e instanceof Error ? e.message : "Une erreur est survenue, réessayez.";

  useEffect(() => {
    const refresh = async () => {
      try {
        setSubs(await listSubscriptions());
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setLoading(false);
      }
    };
    void refresh();
  }, []);

  const replace = (updated: Subscription) =>
    setSubs((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));

  const handleToggle = async (s: Subscription) => {
    setError(null);
    try {
      replace(await updateSubscription(s.id, { active: !s.active }));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const handleThreshold = async (s: Subscription, value: string) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0.1 || n === s.thresholdDelta) return;
    setError(null);
    try {
      replace(await updateSubscription(s.id, { thresholdDelta: n }));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const handleDelete = async (s: Subscription) => {
    setError(null);
    try {
      await deleteSubscription(s.id);
      setSubs((prev) => prev.filter((x) => x.id !== s.id));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Card className="p-6 space-y-6">
      <div className="flex items-center gap-2">
        <Bell className="h-5 w-5 text-emerald-600 dark:text-emerald-500" />
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Ressources suivies et gestion des alertes
        </h3>
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Chargement…</p>
      ) : subs.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Aucune ressource suivie pour le moment. Utilisez la page Alertes Email pour suivre un site ou un dépôt.
        </p>
      ) : (
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {subs.map((s) => (
            <li key={s.id} className="py-3 flex items-center gap-4 flex-wrap">
              <span className="text-xs font-semibold px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {s.targetType}
              </span>
              <span className="flex-1 min-w-[12rem] truncate text-sm text-slate-900 dark:text-slate-100">
                {s.targetId}
              </span>

              <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
                Seuil (%)
                <input
                  key={`${s.id}-${s.thresholdDelta}`}
                  type="number"
                  min={0.1}
                  step={0.5}
                  defaultValue={s.thresholdDelta}
                  onBlur={(e) => handleThreshold(s, e.target.value)}
                  className={`${inputClass} w-20`}
                />
              </label>

              <button
                role="switch"
                aria-checked={s.active}
                aria-label={s.active ? "Désactiver le suivi" : "Activer le suivi"}
                onClick={() => handleToggle(s)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  s.active ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    s.active ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>

              <Button variant="ghost" onClick={() => handleDelete(s)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
