// Local development server: npm run dev  →  http://localhost:5000
const app = require("./app");
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`\n🌸 Moments & Milestones API running on http://localhost:${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/api/health`);
  console.log(`   Enquiries: http://localhost:${PORT}/api/enquiries`);
  console.log(`   Packages: http://localhost:${PORT}/api/packages\n`);
});

module.exports = app;
