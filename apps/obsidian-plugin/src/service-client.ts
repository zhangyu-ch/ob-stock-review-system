import { requestUrl } from "obsidian";
import type { OBStockReviewSettings } from "./types";

export class StockReviewServiceClient {
  constructor(private readonly settings: () => OBStockReviewSettings) {}

  private async request<T>(path: string, method: "GET" | "POST", payload?: unknown): Promise<T> {
    const settings = this.settings();
    const base = settings.serviceUrl.replace(/\/$/, "");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (settings.apiToken) headers.Authorization = `Bearer ${settings.apiToken}`;
    const response = await requestUrl({
      url: `${base}${path}`,
      method,
      headers,
      body: payload === undefined ? undefined : JSON.stringify(payload),
      throw: false
    });
    if (response.status < 200 || response.status >= 300) {
      const detail = typeof response.json === "object" ? JSON.stringify(response.json) : response.text;
      throw new Error(`Service request failed (${response.status}): ${detail}`);
    }
    return response.json as T;
  }

  health(): Promise<{ status: string; version: string; ai_provider: string }> {
    return this.request("/health", "GET");
  }

  splitViewpoints(payload: unknown): Promise<any> {
    return this.request("/v1/viewpoints/split", "POST", payload);
  }

  reviewViewpoint(payload: unknown): Promise<any> {
    return this.request("/v1/viewpoints/review", "POST", payload);
  }

  compareAnalyses(payload: unknown): Promise<any> {
    return this.request("/v1/analyses/compare", "POST", payload);
  }

  generateTradePlan(payload: unknown): Promise<any> {
    return this.request("/v1/trades/generate", "POST", payload);
  }

  synthesizeDaily(payload: unknown): Promise<any> {
    return this.request("/v1/daily/synthesize", "POST", payload);
  }

  calculateSignal(payload: unknown): Promise<any> {
    return this.request("/v1/signals/calculate", "POST", payload);
  }

  calculateResonance(payload: unknown): Promise<any> {
    return this.request("/v1/signals/resonance", "POST", payload);
  }

  calculateSignalsFromCsv(payload: unknown): Promise<any> {
    return this.request("/v1/signals/calculate-from-csv", "POST", payload);
  }

  logFeedback(payload: unknown): Promise<{ ok: boolean }> {
    return this.request("/v1/feedback", "POST", payload);
  }
}
