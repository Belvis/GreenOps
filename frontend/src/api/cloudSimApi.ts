export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  message: string;
}

export class CloudApiError extends Error {
  public readonly status: number;
  public readonly error: string;
  public readonly timestamp: string;

  constructor(payload: ApiErrorResponse) {
    super(payload.message);
    this.name = "CloudApiError";
    this.status = payload.status;
    this.error = payload.error;
    this.timestamp = payload.timestamp;
  }
}

export interface HostingDetectionResult {
  host: string;
  ipAddress: string;
  countryCode: string;
  countryName: string;
  provider: string;
  mappedZoneCode: string;
  detectionMethod: string;
  detected: boolean;
}

export interface SimulatePayload {
  vcpu: number;
  ramGb: number;
  storageGb: number;
  hoursPerDay: number;
  durationDays: number;
  strictRgpd?: boolean;
  sourceUrl?: string;
  currentZoneCode?: string;
}

export interface RegionSimulationResult {
  zoneCode: string;
  displayName: string;
  country: string;
  pue: number;
  gdprStatus: string;
  legalNote?: string;
  carbonIntensityGco2PerKwh: number;
  itPowerKw: number;
  energyKwh: number;
  carbonGrams: number;
  eligibleForRecommendation: boolean;
}

export interface SimulationComparisonResult {
  itPowerKw: number;
  averageCarbonGrams: number;
  recommendedRegion: RegionSimulationResult;
  deltaCarbonGramsVsAverage: number;
  deltaCarbonPercentVsAverage: number;
  rankedRegions: RegionSimulationResult[];
}

export interface SaveFavoritePayload {
  userId?: number | null;
  name?: string | null;
  vcpu: number;
  ramGb: number;
  storageGb: number;
  hoursPerDay: number;
  durationDays: number;
}

export interface CloudSimulation {
  id: number;
  userId: number | null;
  name: string;
  vcpu: number;
  ramGb: number;
  storageGb: number;
  hoursPerDay: number;
  durationDays: number;
  favorite: boolean;
  createdAt: string;
}

const API_BASE = "/api/cloud";

function authHeaders(contentType = false): Record<string, string> {
  const headers: Record<string, string> = {};
  const token = localStorage.getItem("greenops_token");
  if (contentType) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

async function parseError(response: Response): Promise<CloudApiError> {
  if (response.status === 401) {
    localStorage.removeItem("greenops_token");
    localStorage.removeItem("greenops_user");
    window.location.href = "/login";
    return new CloudApiError({
      timestamp: new Date().toISOString(),
      status: 401,
      error: "UNAUTHORIZED",
      message: "Session expirée. Veuillez vous reconnecter.",
    });
  }
  try {
    const data = await readJson<Partial<ApiErrorResponse>>(response);
    return new CloudApiError({
      timestamp: data?.timestamp ?? new Date().toISOString(),
      status: data?.status ?? response.status,
      error: data?.error ?? response.statusText,
      message: data?.message ?? `Erreur HTTP ${response.status}`,
    });
  } catch (error) {
    if (error instanceof CloudApiError) {
      return error;
    }
    return new CloudApiError({
      timestamp: new Date().toISOString(),
      status: response.status,
      error: response.statusText,
      message: `Erreur HTTP ${response.status}`,
    });
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) {
    return null as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new CloudApiError({
      timestamp: new Date().toISOString(),
      status: 502,
      error: "BAD_GATEWAY",
      message: "Le serveur a renvoyé une réponse non JSON. Vérifiez que le backend Spring Boot est démarré.",
    });
  }
}

export async function detectHostingLocation(url: string): Promise<HostingDetectionResult> {
  const response = await fetch(`${API_BASE}/detect-hosting?url=${encodeURIComponent(url)}`, {
    headers: authHeaders(),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return readJson<HostingDetectionResult>(response);
}

export async function runSimulation(payload: SimulatePayload): Promise<SimulationComparisonResult> {
  const response = await fetch(`${API_BASE}/simulate`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return readJson<SimulationComparisonResult>(response);
}

export async function fetchFavorites(userId?: number): Promise<CloudSimulation[]> {
  const url = userId != null
    ? `${API_BASE}/favorites?userId=${encodeURIComponent(String(userId))}`
    : `${API_BASE}/favorites`;
  const response = await fetch(url, { headers: authHeaders() });
  if (!response.ok) {
    throw await parseError(response);
  }
  return readJson<CloudSimulation[]>(response);
}

export async function createFavorite(payload: SaveFavoritePayload): Promise<CloudSimulation> {
  const response = await fetch(`${API_BASE}/favorites`, {
    method: "POST",
    headers: authHeaders(true),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseError(response);
  }
  return readJson<CloudSimulation>(response);
}

export async function deleteFavorite(id: number): Promise<void> {
  const response = await fetch(`${API_BASE}/favorites/${id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!response.ok && response.status !== 404) {
    throw await parseError(response);
  }
}