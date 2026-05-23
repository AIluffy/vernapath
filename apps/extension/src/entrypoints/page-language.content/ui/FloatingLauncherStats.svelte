<script lang="ts">
  interface Props {
    switchModeLabel: string;
    choiceCountLabel: string;
    confidenceScore: number;
    capabilitySourceLabel: string;
  }

  let { switchModeLabel, choiceCountLabel, confidenceScore, capabilitySourceLabel }: Props =
    $props();
</script>

<dl class="launcher-stats" aria-label="Language switch metadata">
  <div class="launcher-stat">
    <dt>Mode</dt>
    <dd>{switchModeLabel}</dd>
  </div>

  <div class="launcher-stat">
    <dt>Choices</dt>
    <dd>{choiceCountLabel}</dd>
  </div>

  <div class="launcher-stat">
    <dt>Confidence</dt>
    <dd>{confidenceScore}%</dd>
  </div>

  <div class="launcher-stat">
    <dt>Source</dt>
    <dd>{capabilitySourceLabel}</dd>
  </div>
</dl>

<style>
  .launcher-stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0;
    margin: 0;
    border: 1px solid hsl(var(--border) / 0.8);
    border-radius: 0.95rem;
    overflow: hidden;
    background: hsl(var(--muted) / 0.16);
  }

  .launcher-stat {
    display: grid;
    gap: 0.2rem;
    padding: 0.7rem 0.8rem;
    min-width: 0;
    background: hsl(var(--background) / 0.66);
    border-right: 1px solid hsl(var(--border) / 0.8);
    border-bottom: 1px solid hsl(var(--border) / 0.8);
  }

  .launcher-stat:nth-child(2n) {
    border-right: 0;
  }

  .launcher-stat:nth-last-child(-n + 2) {
    border-bottom: 0;
  }

  .launcher-stat dt {
    font-size: 0.64rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    line-height: 1;
    color: hsl(var(--muted-foreground));
    text-transform: uppercase;
  }

  .launcher-stat dd {
    margin: 0;
    font-size: 0.82rem;
    font-weight: 600;
    line-height: 1.25;
    color: hsl(var(--foreground));
    text-transform: capitalize;
    overflow-wrap: anywhere;
  }

  @media (max-width: 420px) {
    .launcher-stats {
      grid-template-columns: 1fr;
    }

    .launcher-stat {
      border-right: 0;
      border-bottom: 1px solid hsl(var(--border) / 0.8);
    }

    .launcher-stat:last-child {
      border-bottom: 0;
    }
  }
</style>
