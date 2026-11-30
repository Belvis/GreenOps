import { useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Bell, Cloud, Globe, GitBranch, Lock, CheckCircle2 } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useApp } from '../../context/AppContext';
import { useUserActivity } from '../../context/UserActivityContext';

export function DashboardPage() {
  const navigate = useNavigate();
  const { role } = useApp();
  const { lastActivity, openInWorkspace } = useUserActivity();

  const isDev = ['ROLE_DEV', 'ROLE_ADMIN'].includes(role);
  const isInfra = ['ROLE_INFRA', 'ROLE_RSE', 'ROLE_ADMIN'].includes(role);
  const isAdvanced = role !== 'ROLE_USER';

  const modules = [
    {
      id: 'web-audit',
      title: 'Audit Web & Empreinte',
      description: 'Évaluez le poids des pages, les requêtes réseau et l’empreinte carbone d’un site.',
      route: '/audit-web',
      icon: <Globe size={20} />,
      available: true,
      accessLabel: `Accessible — Profil ${role}`,
      accentClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    },
    {
      id: 'git-analyzer',
      title: 'Analyseur Git & CI/CD',
      description: 'Inspectez les dépôts, workflows et pipelines pour identifier les leviers de sobriété.',
      route: '/git-analyzer',
      icon: <GitBranch size={20} />,
      available: isDev,
      accessLabel: isDev ? `Accessible — Profil ${role}` : 'Rôle requis : Développeur',
      accentClass: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
    },
    {
      id: 'cloud-sim',
      title: 'Simulateur Cloud & RGPD',
      description: 'Comparez les régions d’hébergement selon le carbone et la conformité RGPD.',
      route: '/cloud-simulator',
      icon: <Cloud size={20} />,
      available: isInfra,
      accessLabel: isInfra ? `Accessible — Profil ${role}` : 'Rôle requis : Ingénieur Infra',
      accentClass: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300',
    },
    {
      id: 'alerts',
      title: 'Alertes & Seuils',
      description: 'Suivez les dépassements de seuils carbone et les alertes d’exploitation.',
      route: '/alerts',
      icon: <Bell size={20} />,
      available: isAdvanced,
      accessLabel: isAdvanced ? `Accessible — Profil ${role}` : 'Rôle requis : Compte Avancé',
      accentClass: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Tableau de bord GreenOps</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Vue d’ensemble de votre dernière consultation ou de la plateforme, avec accès selon votre profil.
        </p>
      </div>

      <Card className="p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            <Activity size={15} />
            Vue d’ensemble
          </div>
          <span className="text-xs text-slate-400">
            {lastActivity ? 'Dernière consultation du profil' : 'Aucune recherche effectuée'}
          </span>
        </div>

        {lastActivity ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-lg font-bold truncate">{lastActivity.title}</div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{lastActivity.subtitle}</p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                openInWorkspace(lastActivity);
                navigate(lastActivity.route);
              }}
            >
              Reprendre <ArrowRight size={14} />
            </Button>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="text-base font-semibold text-slate-800 dark:text-slate-200">
              Aucune recherche effectuée pour le moment
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Lancez une première analyse dans un des modules ci-dessous pour afficher votre dernière consultation ici.
            </p>
          </div>
        )}
      </Card>

      <div className="grid sm:grid-cols-2 gap-5">
        {modules.map((mod) => (
          <Card key={mod.id} className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className={`p-2.5 rounded-xl ${mod.accentClass}`}>{mod.icon}</div>
                <button
                  type="button"
                  aria-label={`Ouvrir ${mod.title}`}
                  disabled={!mod.available}
                  onClick={() => mod.available && navigate(mod.route)}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {mod.available ? <ArrowRight size={18} /> : <Lock size={18} />}
                </button>
              </div>

              <div>
                <h2 className="text-base font-bold">{mod.title}</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{mod.description}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              {mod.available ? (
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
              ) : (
                <Lock size={14} className="text-amber-600 shrink-0" />
              )}
              <span>{mod.accessLabel}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
