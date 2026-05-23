<script lang="ts">
  import type { OpenAiCompatibleProviderConfig } from "~/lib/domains/ai/types";
  import type { ProvidersExperimentalModel } from "../../lib/settings-page-model";
  import AiCatalogProvidersSection from "./AiCatalogProvidersSection.svelte";
  import AiGatewaySettingsSection from "./AiGatewaySettingsSection.svelte";
  import ProviderDetailsSection from "./ProviderDetailsSection.svelte";
  import ProviderRouteStatusSection from "./ProviderRouteStatusSection.svelte";
  import SelectedProviderStatusSection from "./SelectedProviderStatusSection.svelte";

  interface Props {
    value: ProvidersExperimentalModel;
    mockTranslationEnabled?: boolean;
    onNativeFirstToggle?: (value: boolean) => void | Promise<void>;
    onOpenCurrentPageLauncherHint?: () => void | Promise<void>;
    onApplyLitePreset?: () => void | Promise<void>;
    onTestOllamaConnection?: () => void | Promise<void>;
    onRefreshOllamaModels?: () => void | Promise<void>;
    onOpenWebLlmSettings?: () => void | Promise<void>;
    onInitializeWasm?: () => void | Promise<void>;
    onRetryWasm?: () => void | Promise<void>;
    onClearWasmCaches?: () => void | Promise<void>;
    onReselectMockProvider?: () => void | Promise<void>;
    onRefreshAiCatalog?: () => void | Promise<void>;
    onAiSmallModelChange?: (value: string) => void | Promise<void>;
    onAiEnabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiDisabledProvidersChange?: (value: string) => void | Promise<void>;
    onAiRetryCountChange?: (value: number) => void | Promise<void>;
    onAiTimeoutChange?: (value: number | false) => void | Promise<void>;
    onAiCatalogMaxAgeChange?: (value: number) => void | Promise<void>;
    onAiProviderEnabledChange?: (providerId: string, value: boolean) => void | Promise<void>;
    onAiCustomProviderChange?: (config: OpenAiCompatibleProviderConfig) => void | Promise<void>;
    onAiProviderBaseUrlChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderDefaultModelChange?: (providerId: string, value: string) => void | Promise<void>;
    onAiProviderApiKeyChange?: (providerId: string, value: string) => void | Promise<void>;
    onRefreshAiProviderHealth?: (providerId: string) => void | Promise<void>;
    onClearAiProviderApiKey?: (providerId: string) => void | Promise<void>;
    onRemoveAiCustomProvider?: (providerId: string) => void | Promise<void>;
    onOllamaAutoDetectChange?: (value: boolean) => void | Promise<void>;
  }

  let {
    value,
    mockTranslationEnabled = false,
    onNativeFirstToggle,
    onOpenCurrentPageLauncherHint,
    onApplyLitePreset,
    onTestOllamaConnection,
    onRefreshOllamaModels,
    onOpenWebLlmSettings,
    onInitializeWasm,
    onRetryWasm,
    onClearWasmCaches,
    onReselectMockProvider,
    onRefreshAiCatalog,
    onAiSmallModelChange,
    onAiEnabledProvidersChange,
    onAiDisabledProvidersChange,
    onAiRetryCountChange,
    onAiTimeoutChange,
    onAiCatalogMaxAgeChange,
    onAiProviderEnabledChange,
    onAiCustomProviderChange,
    onAiProviderBaseUrlChange,
    onAiProviderDefaultModelChange,
    onAiProviderApiKeyChange,
    onRefreshAiProviderHealth,
    onClearAiProviderApiKey,
    onRemoveAiCustomProvider,
    onOllamaAutoDetectChange,
  }: Props = $props();
</script>

<ProviderRouteStatusSection
  {value}
  {onNativeFirstToggle}
  {onOpenCurrentPageLauncherHint}
  {onApplyLitePreset}
/>

<SelectedProviderStatusSection
  {value}
  {mockTranslationEnabled}
  {onTestOllamaConnection}
  {onRefreshOllamaModels}
  {onOpenWebLlmSettings}
  {onInitializeWasm}
  {onRetryWasm}
  {onClearWasmCaches}
  {onReselectMockProvider}
/>

<AiGatewaySettingsSection
  {value}
  {onRefreshAiCatalog}
  {onAiSmallModelChange}
  {onAiEnabledProvidersChange}
  {onAiDisabledProvidersChange}
  {onAiRetryCountChange}
  {onAiTimeoutChange}
  {onAiCatalogMaxAgeChange}
/>

<AiCatalogProvidersSection
  {value}
  {onAiProviderEnabledChange}
  {onAiCustomProviderChange}
  {onAiProviderBaseUrlChange}
  {onAiProviderDefaultModelChange}
  {onAiProviderApiKeyChange}
  {onRefreshAiProviderHealth}
  {onClearAiProviderApiKey}
  {onRemoveAiCustomProvider}
/>

<ProviderDetailsSection {value} {onOllamaAutoDetectChange} />
