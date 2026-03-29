<script lang="ts">
  interface Props {
    name:
      | "logo"
      | "shield"
      | "chip"
      | "spark"
      | "server"
      | "cube"
      | "database"
      | "routing"
      | "quality"
      | "feather"
      | "bolt"
      | "globe"
      | "check";
    className?: string;
  }

  let { name, className = "h-5 w-5" }: Props = $props();
</script>

<svg
  class={className}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {#if name === "logo"}
    <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5Z" />
    <path d="M8 10.5h8" />
    <path d="M8 13.5h5" />
  {:else if name === "shield"}
    <path d="M12 3 5 6v5c0 4.5 2.8 7.8 7 10 4.2-2.2 7-5.5 7-10V6l-7-3Z" />
    <path d="m9.5 12 1.8 1.8 3.6-4" />
  {:else if name === "chip"}
    <rect x="7" y="7" width="10" height="10" rx="2" />
    <path d="M9 1v4M15 1v4M9 19v4M15 19v4M19 9h4M19 15h4M1 9h4M1 15h4" />
  {:else if name === "spark"}
    <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
  {:else if name === "server"}
    <rect x="4" y="4" width="16" height="6" rx="2" />
    <rect x="4" y="14" width="16" height="6" rx="2" />
    <path d="M8 7h.01M8 17h.01M14 7h4M14 17h4" />
  {:else if name === "cube"}
    <path d="m12 3 7 4v10l-7 4-7-4V7l7-4Z" />
    <path d="M12 12 5 8m7 4 7-4m-7 4v9" />
  {:else if name === "database"}
    <ellipse cx="12" cy="6" rx="7" ry="3" />
    <path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
    <path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
  {:else if name === "routing"}
    <path d="M6 6h6a3 3 0 0 1 3 3v9" />
    <path d="m10 18 5 0" />
    <path d="m14 6 4 0v4" />
    <circle cx="6" cy="6" r="2" />
    <circle cx="18" cy="6" r="2" />
    <circle cx="15" cy="18" r="2" />
  {:else if name === "quality"}
    <path d="m12 3 2.6 5.2L20 9l-4 3.9.9 5.6L12 16l-4.9 2.5.9-5.6L4 9l5.4-.8L12 3Z" />
  {:else if name === "feather"}
    <path d="M20 4c-6 0-10 4-12 12 3 1 7 0 10-3 3-3 4-7 2-9Z" />
    <path d="M8 16 4 20" />
  {:else if name === "bolt"}
    <path d="M13 2 6 13h5l-1 9 8-12h-5l0-8Z" />
  {:else if name === "globe"}
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  {:else}
    <path d="m5 12 4.5 4.5L19 7" />
  {/if}
</svg>
