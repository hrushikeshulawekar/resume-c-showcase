const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

/**
 * Extracts raw text from an uploaded resume buffer.
 * Supports PDF and DOCX. Plain .txt is passed through as-is.
 */
async function extractText(buffer, mimetype, originalname) {
  const lower = (originalname || '').toLowerCase();

  if (mimetype === 'application/pdf' || lower.endsWith('.pdf')) {
    const data = await pdfParse(buffer);
    return { text: data.text, format: 'pdf', pageCount: data.numpages || 1 };
  }

  if (
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value, format: 'docx', pageCount: null };
  }

  if (mimetype === 'text/plain' || lower.endsWith('.txt')) {
    return { text: buffer.toString('utf-8'), format: 'txt', pageCount: null };
  }

  throw new Error('Unsupported file type. Please upload a PDF, DOCX, or TXT resume.');
}

module.exports = { extractText };
