export interface ProviderModelsMessage {
  type: "provider.models";
  payload: {
    providerId: string;
    baseUrl?: string;
  };
}

export interface ProviderModelsResponse {
  ok: true;
  type: "provider.models";
  data: {
    providerId: string;
    models: string[];
    detectedModel?: string;
  };
}
