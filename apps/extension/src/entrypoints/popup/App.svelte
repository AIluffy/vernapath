<script lang="ts">
  import appConfig from "~/app.config";
  import StartupDashboard from "~/components/dashboard/StartupDashboard.svelte";
</script>

<StartupDashboard
  surface="popup"
  title={appConfig.pageTitles.popup}
  compact={true}
/>
