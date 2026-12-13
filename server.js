const express = require('express');
const multer = require('multer');
const path = require('path');
const { extractText } = require('./utils/parser');
const { analyzeResume } = require('./utils/atsScorer');

const app = express();
const PORT = process.env.PORT || 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ];
    if (allowed.includes(file.mimetype) || /\.(pdf|docx|txt)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, DOCX, or TXT files are allowed'));
    }
  },
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/analyze', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Please attach a PDF, DOCX, or TXT resume.' });
    }

    const { text, format, pageCount } = await extractText(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname
    );

    if (!text || text.trim().length < 30) {
      return res.status(422).json({
        error: 'Could not extract readable text from this file. It may be scanned/image-based — try a text-based PDF or DOCX.',
      });
    }

    const result = analyzeResume(text, format, pageCount);
    res.json({
      filename: req.file.originalname,
      format,
      ...result,
    });
  } catch (err) {
    console.error('Analysis error:', err.message);
    res.status(500).json({ error: err.message || 'Failed to analyze resume.' });
  }
});

// Multer error handler (file too large, wrong type, etc.)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError || err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

app.listen(PORT, () => {
  console.log(`Resume ATS Checker running on port ${PORT}`);
});
