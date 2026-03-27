<script lang="ts">
  import appConfig from "~/app.config";
  import StartupDashboard from "~/components/dashboard/StartupDashboard.svelte";
</script>

<StartupDashboard
  surface="sidepanel"
  title={appConfig.pageTitles.sidepanel}
/>
