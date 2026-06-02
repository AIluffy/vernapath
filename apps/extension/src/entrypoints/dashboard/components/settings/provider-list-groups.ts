import type { ProviderWorkspaceTone } from "../../lib/settings-page-model";

export type ProviderFilter = "all" | "local" | "cloud" | "llm";

export interface ProviderListItem {
  providerId: string;
  name: string;
  description: string;
  badges: string[];
  typeLabel: string;
  statusLabel: string;
  statusTone: ProviderWorkspaceTone;
  modelSummary: string;
  connected: boolean;
  inUse: boolean;
  selectable: boolean;
  disabledReason?: string;
  connectLabel: string;
  connectDisabled: boolean;
}

export interface ProviderListGroups {
  connected: ProviderListItem[];
  popular: ProviderListItem[];
  additional: ProviderListItem[];
  visibleAdditional: ProviderListItem[];
  hiddenAdditionalCount: number;
}

const POPULAR_PROVIDER_IDS = [
  "webllm",
  "wasm-nmt",
  "ollama",
  "lmstudio",
  "openai",
  "anthropic",
  "google",
  "google-translate-free",
  "deepl",
  "microsoft-translator",
  "openrouter",
  "github-copilot",
  "vercel",
  "vercel-ai-gateway",
] as const;

const POPULAR_PROVIDER_RANK = new Map<string, number>(
  POPULAR_PROVIDER_IDS.map((providerId, index) => [providerId, index]),
);

const POPULAR_PROVIDER_LIMIT = 7;

interface CreateProviderListGroupsOptions {
  expanded?: boolean;
}

function getPopularRank(item: ProviderListItem): number {
  return POPULAR_PROVIDER_RANK.get(item.providerId) ?? Number.POSITIVE_INFINITY;
}

function compareByPopularity(left: ProviderListItem, right: ProviderListItem): number {
  const rankDiff = getPopularRank(left) - getPopularRank(right);

  if (rankDiff !== 0) {
    return rankDiff;
  }

  return 0;
}

export function createProviderListGroups(
  items: ProviderListItem[],
  options: CreateProviderListGroupsOptions = {},
): ProviderListGroups {
  const connected = items.filter((item) => item.connected);
  const disconnected = items.filter((item) => !item.connected);
  const rankedPopular = disconnected.filter((item) => Number.isFinite(getPopularRank(item)));
  rankedPopular.sort(compareByPopularity);

  const popular =
    rankedPopular.length > 0
      ? rankedPopular.slice(0, POPULAR_PROVIDER_LIMIT)
      : disconnected.slice(0, POPULAR_PROVIDER_LIMIT);
  const popularProviderIds = new Set(popular.map((item) => item.providerId));
  const additional = disconnected.filter((item) => !popularProviderIds.has(item.providerId));
  const visibleAdditional = options.expanded ? additional : [];

  return {
    connected,
    popular,
    additional,
    visibleAdditional,
    hiddenAdditionalCount: additional.length - visibleAdditional.length,
  };
}
