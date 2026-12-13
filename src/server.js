const app = require('./app');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Resume ATS Checker running on port ${PORT}`);
});

// Finish in-flight requests when Kubernetes stops the pod
process.on('SIGTERM', () => server.close(() => process.exit(0)));
