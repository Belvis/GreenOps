import {
  createFavorite,
  deleteFavorite,
  detectHostingLocation,
  fetchFavorites,
  runSimulation,
} from "../../api/cloudSimApi";
import type { CloudRegion } from "./types";

export {
  CloudApiError,
  deleteFavorite,
  detectHostingLocation,
  fetchFavorites,
  runSimulation,
} from "../../api/cloudSimApi";
export type {
  ApiErrorResponse,
  CloudSimulation,
  HostingDetectionResult,
  RegionSimulationResult,
  SaveFavoritePayload,
  SimulatePayload,
  SimulationComparisonResult,
} from "../../api/cloudSimApi";

export const saveFavorite = createFavorite;

export async function fetchRegions(): Promise<CloudRegion[]> {
  const token = localStorage.getItem("greenops_token");
  const response = await fetch("/api/cloud/regions", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 401) {
    localStorage.removeItem("greenops_token");
    localStorage.removeItem("greenops_user");
    window.location.href = "/login";
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }
  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status} lors du chargement des régions`);
  }
  return (await response.json()) as CloudRegion[];
}