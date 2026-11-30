import React, { createContext, useContext, useEffect, useState } from "react";
import { apiClient } from "../api/apiClient";
import { useApp } from "./AppContext";

export type ActivityModule =
  | "WEB_AUDIT"
  | "GIT_ANALYZER"
  | "CLOUD_SIM"
  | "ALERTS"
  | "AUDIT_WEB"
  | "GIT_CI";

export interface UserActivityItem {
  id: string;
  module: ActivityModule;
  title: string;
  subtitle: string;
  route: string;
  createdAt: string;
  isFavorite: boolean;
  isDownloaded: boolean;
  downloadedAt?: string;
  payload?: unknown;
}

export type ActivityItem = UserActivityItem;

export interface NewActivityInput {
  module: ActivityModule;
  title: string;
  subtitle: string;
  route: string;
  payload?: unknown;
  favorite?: boolean;
  downloaded?: boolean;
}

interface UserActivityContextValue {
  items: UserActivityItem[];
  lastActivity: UserActivityItem | null;
  pendingRestore: UserActivityItem | null;
  recentItems: UserActivityItem[];
  favoriteItems: UserActivityItem[];
  downloadedItems: UserActivityItem[];
  recordSearch: (input: NewActivityInput) => string;
  toggleFavorite: (id: string) => void;
  downloadItem: (id: string) => void;
  removeItem: (id: string) => void;
  openInWorkspace: (item: UserActivityItem) => void;
  consumeRestore: (module: ActivityModule) => UserActivityItem | null;
  clearAll: () => void;
}

const STORAGE_KEY_PREFIX = "greenops_user_activity_v1";

function getStorageKey(userEmail: string): string {
  const normalized = userEmail.trim().toLowerCase();
  return normalized ? `${STORAGE_KEY_PREFIX}:${normalized}` : `${STORAGE_KEY_PREFIX}:guest`;
}

function loadInitialItems(storageKey: string): UserActivityItem[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function triggerJsonDownload(filename: string, data: unknown): void {
  try {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch {
    // Fallback silencieux si l'environnement bloque le téléchargement
  }
}

const UserActivityContext = createContext<UserActivityContextValue | undefined>(undefined);

export const UserActivityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userEmail, isAuthenticated } = useApp();
  const storageKey = getStorageKey(userEmail);
  const [items, setItems] = useState<UserActivityItem[]>(() => loadInitialItems(storageKey));
  const [pendingRestore, setPendingRestore] = useState<UserActivityItem | null>(null);

  useEffect(() => {
    setPendingRestore(null);
    if (!isAuthenticated) {
      setItems([]);
      return;
    }

    const localItems = loadInitialItems(storageKey);
    setItems(localItems);
    let cancelled = false;
    void apiClient
      .get<UserActivityItem[]>("/activity")
      .then((serverItems) => {
        if (cancelled || !Array.isArray(serverItems)) {
          return;
        }
        if (serverItems.length > 0) {
          setItems(serverItems);
        } else if (localItems.length > 0) {
          for (const item of localItems) {
            void apiClient
              .post<UserActivityItem>("/activity", {
                id: item.id,
                module: item.module,
                title: item.title,
                subtitle: item.subtitle,
                route: item.route,
                favorite: item.isFavorite,
                downloaded: item.isDownloaded,
                payload: item.payload ?? null,
              })
              .catch(() => {});
          }
        } else {
          setItems([]);
        }
      })
      .catch(() => {
        // Fallback sur le cache local si le serveur est temporairement indisponible
      });

    return () => {
      cancelled = true;
    };
  }, [storageKey, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Ignorer erreurs quota
    }
  }, [items, storageKey, isAuthenticated]);

  function recordSearch(input: NewActivityInput): string {
    const id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();
    const newEntry: UserActivityItem = {
      id,
      module: input.module,
      title: input.title,
      subtitle: input.subtitle,
      route: input.route,
      createdAt: now,
      isFavorite: Boolean(input.favorite),
      isDownloaded: Boolean(input.downloaded),
      downloadedAt: input.downloaded ? now : undefined,
      payload: input.payload,
    };
    setItems((prev) => [newEntry, ...prev]);

    if (isAuthenticated) {
      void apiClient
        .post<UserActivityItem>("/activity", {
          id,
          module: input.module,
          title: input.title,
          subtitle: input.subtitle,
          route: input.route,
          favorite: Boolean(input.favorite),
          downloaded: Boolean(input.downloaded),
          payload: input.payload ?? null,
        })
        .catch(() => {});
    }

    return id;
  }

  function toggleFavorite(id: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
      )
    );
    if (isAuthenticated) {
      void apiClient.patch<UserActivityItem>(`/activity/${encodeURIComponent(id)}/favorite`).catch(() => {});
    }
  }

  function downloadItem(id: string) {
    const target = items.find((i) => i.id === id);
    if (!target) {
      return;
    }
    const slug = target.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    triggerJsonDownload(`greenops-${slug || target.module.toLowerCase()}.json`, {
      exportedAt: new Date().toISOString(),
      ...target,
    });

    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, isDownloaded: true, downloadedAt: item.downloadedAt || now }
          : item
      )
    );
    if (isAuthenticated) {
      void apiClient.patch<UserActivityItem>(`/activity/${encodeURIComponent(id)}/download`).catch(() => {});
    }
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (isAuthenticated) {
      void apiClient.delete<void>(`/activity/${encodeURIComponent(id)}`).catch(() => {});
    }
  }

  function openInWorkspace(item: UserActivityItem) {
    setPendingRestore(item);
  }

  function consumeRestore(module: ActivityModule): UserActivityItem | null {
    const normalizeModule = (value: ActivityModule): "WEB" | "GIT" | "CLOUD" | "ALERTS" => {
      if (value === "WEB_AUDIT" || value === "AUDIT_WEB") return "WEB";
      if (value === "GIT_ANALYZER" || value === "GIT_CI") return "GIT";
      if (value === "CLOUD_SIM") return "CLOUD";
      return "ALERTS";
    };

    if (!pendingRestore || normalizeModule(pendingRestore.module) !== normalizeModule(module)) {
      return null;
    }
    const match = pendingRestore;
    setPendingRestore(null);
    return match;
  }

  function clearAll() {
    setItems([]);
    setPendingRestore(null);
  }

  const lastActivity = items.length > 0 ? items[0] : null;
  const recentItems = items;
  const favoriteItems = items.filter((item) => item.isFavorite);
  const downloadedItems = items.filter((item) => item.isDownloaded);

  return (
    <UserActivityContext.Provider
      value={{
        items,
        lastActivity,
        recentItems,
        favoriteItems,
        downloadedItems,
        pendingRestore,
        recordSearch,
        toggleFavorite,
        downloadItem,
        removeItem,
        openInWorkspace,
        consumeRestore,
        clearAll,
      }}
    >
      {children}
    </UserActivityContext.Provider>
  );
};

export function useUserActivity(): UserActivityContextValue {
  const ctx = useContext(UserActivityContext);
  if (!ctx) {
    throw new Error("useUserActivity doit être utilisé dans un UserActivityProvider");
  }
  return ctx;
}
