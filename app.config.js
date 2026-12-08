// Extends app.json.
// - EXPO_BASE_URL: set by the GitHub Pages workflow so the web build works under /<repo>/.
// - EXPO_SINGLE_FILE=1: bundles every screen into one script so the web build can be
//   packed into a single shareable HTML file (scripts/build_single_html.py).
module.exports = ({ config }) => {
  const single = process.env.EXPO_SINGLE_FILE === '1';
  const plugins = (config.plugins ?? []).map((p) => (single && p === 'expo-router' ? ['expo-router', { asyncRoutes: false }] : p));
  return {
    ...config,
    plugins,
    experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL || '' },
  };
};
