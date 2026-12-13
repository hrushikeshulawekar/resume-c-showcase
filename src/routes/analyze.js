const express = require('express');
const multer = require('multer');
const { extractText } = require('../services/parser');
const { analyzeResume } = require('../services/atsScorer');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype) || /\.(pdf|docx|txt)$/i.test(file.originalname)) {
      return cb(null, true);
    }
    cb(new Error('Only PDF, DOCX, or TXT files are allowed'));
  },
});

const router = express.Router();

router.post('/analyze', upload.single('resume'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded. Please attach a PDF, DOCX, or TXT resume.' });
  }

  try {
    const { buffer, mimetype, originalname } = req.file;
    const { text, format, pageCount } = await extractText(buffer, mimetype, originalname);

    if (!text || text.trim().length < 30) {
      return res.status(422).json({
        error: 'Could not extract readable text from this file. It may be scanned/image-based — try a text-based PDF or DOCX.',
      });
    }

    res.json({ filename: originalname, format, ...analyzeResume(text, format, pageCount) });
  } catch (err) {
    console.error('Analysis error:', err.message);
    res.status(500).json({ error: err.message || 'Failed to analyze resume.' });
  }
});

module.exports = router;
