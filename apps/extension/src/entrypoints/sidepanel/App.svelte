<script lang="ts">
  import appConfig from "~/app.config";
  import StartupDashboard from "~/modules/ui/StartupDashboard.svelte";
</script>

<StartupDashboard
  surface="sidepanel"
  title={appConfig.pageTitles.sidepanel}
/>
