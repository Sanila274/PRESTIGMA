// Extends app.json. EXPO_BASE_URL is set by the GitHub Pages workflow so the
// web build works under https://<user>.github.io/<repo>/.
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL || '' },
});
