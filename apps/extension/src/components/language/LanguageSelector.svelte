<script lang="ts">
  import SearchableSelect, {
    type SearchableSelectOption,
  } from "~/components/selectors/SearchableSelect.svelte";
  import { getLocaleNativeLabel } from "~/lib/language/normalization/locale-matcher";

  export interface LanguageSelectorOption {
    code: string;
    label: string;
  }

  interface Props {
    value?: string;
    options: LanguageSelectorOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyLabel?: string;
    disabled?: boolean;
    triggerClass?: string;
    contentClass?: string;
    usePortal?: boolean;
    id?: string;
    onSelect?: (value: string) => void | Promise<void>;
  }

  let {
    value = $bindable(""),
    options,
    placeholder = "Select language",
    searchPlaceholder = "Search languages",
    emptyLabel = "No language matches this search.",
    disabled = false,
    triggerClass = "",
    contentClass = "",
    usePortal = true,
    id,
    onSelect,
  }: Props = $props();
  const selectorOptions = $derived(
    options.map(
      (option) => {
        const displayLabel =
          option.code === "auto" ? option.label : getLocaleNativeLabel(option.code);

        return {
          value: option.code,
          label: displayLabel,
          keywords:
            option.code === "auto"
              ? [option.code]
              : [option.code, option.label, displayLabel],
        } satisfies SearchableSelectOption;
      },
    ),
  );
</script>

<SearchableSelect
  {id}
  bind:value
  options={selectorOptions}
  {placeholder}
  {searchPlaceholder}
  {emptyLabel}
  {disabled}
  {triggerClass}
  {contentClass}
  {usePortal}
  {onSelect}
/>
