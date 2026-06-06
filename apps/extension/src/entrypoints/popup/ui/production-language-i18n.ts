import { normalizeLocaleCode } from "~/lib/domains/language/normalization/locale-normalizer";
import { getLocaleNativeLabel } from "~/lib/domains/language/normalization/locale-matcher";

const FALLBACK_ENGINE_ERROR_DETAIL = {
  da: "Den valgte oversaettelsesmotor er ikke klar endnu eller understotter ikke dette sprogpar.",
  de: "Die ausgewahlte Ubersetzungs-Engine ist noch nicht bereit oder unterstutzt dieses Sprachpaar nicht.",
  en: "The selected translation engine is not ready yet or does not support this language pair.",
  es: "El motor de traduccion seleccionado aun no esta listo o no admite este par de idiomas.",
  fr: "Le moteur de traduction selectionne n'est pas encore pret ou ne prend pas en charge cette paire de langues.",
  hi: "चुना गया अनुवाद इंजन अभी तैयार नहीं है या इस भाषा जोड़ी का समर्थन नहीं करता।",
  id: "Mesin terjemahan yang dipilih belum siap atau tidak mendukung pasangan bahasa ini.",
  it: "Il motore di traduzione selezionato non e ancora pronto o non supporta questa coppia di lingue.",
  ja: "選択した翻訳エンジンはまだ準備できていないか、この言語ペアに対応していません。",
  ko: "선택한 번역 엔진이 아직 준비되지 않았거나 이 언어 쌍을 지원하지 않습니다.",
  pt: "O motor de traducao selecionado ainda nao esta pronto ou nao oferece suporte a este par de idiomas.",
  ru: "Выбранный механизм перевода еще не готов или не поддерживает эту языковую пару.",
  tr: "Secilen ceviri motoru henuz hazir degil veya bu dil ciftini desteklemiyor.",
  uk: "Вибраний механізм перекладу ще не готовий або не підтримує цю мовну пару.",
  "zh-CN": "所选翻译引擎尚未就绪，或不支持当前语言对。",
} as const;

const WASM_NMT_LANGUAGE_PACKAGE_LOADING_MESSAGE = {
  da: "Indlaeser offline sprogpakke til {language}...",
  de: "Offline-Sprachpaket fur {language} wird geladen...",
  en: "Loading offline language package for {language}...",
  es: "Cargando paquete de idioma sin conexion para {language}...",
  fr: "Chargement du module de langue hors ligne pour {language}...",
  hi: "{language} के लिए ऑफलाइन भाषा पैक लोड हो रहा है...",
  id: "Memuat paket bahasa offline untuk {language}...",
  it: "Caricamento del pacchetto lingua offline per {language}...",
  ja: "{language} のオフライン言語パックを読み込んでいます...",
  ko: "{language} 오프라인 언어 팩을 불러오는 중...",
  pt: "Carregando pacote de idioma offline para {language}...",
  ru: "Загружается офлайн-пакет языка для {language}...",
  tr: "{language} icin cevrimdisi dil paketi yukleniyor...",
  uk: "Завантажується офлайн-пакет мови для {language}...",
  "zh-CN": "正在加载{language}离线语言包...",
} as const;

type FallbackEngineErrorLocale = keyof typeof FALLBACK_ENGINE_ERROR_DETAIL;

function resolveFallbackEngineErrorLocale(languageCode: string): FallbackEngineErrorLocale {
  const normalizedCode = normalizeLocaleCode(languageCode) ?? languageCode.trim();
  if (normalizedCode in FALLBACK_ENGINE_ERROR_DETAIL) {
    return normalizedCode as FallbackEngineErrorLocale;
  }

  const baseLanguage = normalizedCode.split("-")[0] ?? "";
  if (baseLanguage === "zh") {
    return "zh-CN";
  }

  if (baseLanguage in FALLBACK_ENGINE_ERROR_DETAIL) {
    return baseLanguage as FallbackEngineErrorLocale;
  }

  return "en";
}

export function getProductionLanguageErrorDetail(languageCode: string): string {
  return FALLBACK_ENGINE_ERROR_DETAIL[resolveFallbackEngineErrorLocale(languageCode)];
}

export function getWasmNmtLanguagePackageLoadingMessage(languageCode: string): string {
  const locale = resolveFallbackEngineErrorLocale(languageCode);
  const languageLabel = getLocaleNativeLabel(languageCode);
  return WASM_NMT_LANGUAGE_PACKAGE_LOADING_MESSAGE[locale].replace("{language}", languageLabel);
}
