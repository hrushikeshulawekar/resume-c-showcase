const path = require('path');
const express = require('express');
const analyzeRouter = require('./routes/analyze');

const app = express();

app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api', analyzeRouter);

// Upload errors (file too large, wrong type, etc.)
app.use((err, req, res, next) => {
  res.status(400).json({ error: err.message });
});

module.exports = app;
