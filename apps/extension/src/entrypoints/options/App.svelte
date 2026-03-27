<script lang="ts">
  import appConfig from "~/app.config";
  import StartupDashboard from "~/components/dashboard/StartupDashboard.svelte";
</script>

<StartupDashboard
  surface="options"
  title={appConfig.pageTitles.options}
/>
