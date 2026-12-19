// Viz · the page views' public API (window.V). Each view returns HTML for #content;
// `after` hooks draw charts once the HTML is in place.
{
  const VX = window.VX;
  window.V = {
    home: VX.home, competitors: VX.competitors, topics: VX.topicsView, models: VX.modelsView, prompts: VX.promptsView,
    citations: VX.citations, runs: VX.runsView, alerts: () => VX.alertsCard(false), audit: VX.audit, settings: VX.settings,
    onboarding: VX.onboarding, recommendations: VX.recsView, recCounts: VX.recCounts, scheduleCard: VX.scheduleCard,
    auditResult: VX.auditResult, computeAlerts: VX.computeAlerts
  };
}
