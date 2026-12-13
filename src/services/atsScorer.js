// Heuristic ATS (Applicant Tracking System) friendliness + resume quality scorer.
// No external AI call — pure rule-based analysis so it runs fully offline in the container.

const SECTION_KEYWORDS = {
  summary: ['summary', 'objective', 'profile', 'about me'],
  experience: ['experience', 'employment history', 'work history', 'professional experience'],
  education: ['education', 'academic background', 'qualifications'],
  skills: ['skills', 'technical skills', 'core competencies', 'technologies'],
  projects: ['projects', 'personal projects', 'key projects'],
  certifications: ['certifications', 'certificates', 'licenses'],
};

const ACTION_VERBS = [
  'led', 'built', 'developed', 'designed', 'implemented', 'managed', 'created',
  'improved', 'increased', 'reduced', 'optimized', 'automated', 'launched',
  'delivered', 'architected', 'deployed', 'migrated', 'streamlined', 'spearheaded',
  'coordinated', 'analyzed', 'engineered', 'resolved', 'mentored', 'orchestrated',
  'configured', 'maintained', 'monitored', 'scaled', 'integrated',
];

const COMMON_TECH_KEYWORDS = [
  'javascript', 'python', 'java', 'react', 'node', 'aws', 'azure', 'gcp', 'docker',
  'kubernetes', 'terraform', 'jenkins', 'ci/cd', 'git', 'sql', 'linux', 'ansible',
  'devops', 'agile', 'scrum', 'rest api', 'microservices', 'monitoring', 'prometheus',
  'grafana', 'communication', 'leadership', 'problem solving', 'teamwork',
];

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_REGEX = /(\+?\d{1,3}[-.\s]?)?\(?\d{3,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/;
const LINKEDIN_REGEX = /linkedin\.com\/[a-zA-Z0-9\-_/]+/i;
const URL_REGEX = /(https?:\/\/|www\.)[^\s)]+/i;

function countMatches(text, terms) {
  const lower = text.toLowerCase();
  return terms.filter((t) => lower.includes(t));
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function scoreContactInfo(text) {
  let score = 0;
  const found = [];
  const missing = [];

  if (EMAIL_REGEX.test(text)) { score += 4; found.push('Email address'); } else { missing.push('Email address'); }
  if (PHONE_REGEX.test(text)) { score += 3; found.push('Phone number'); } else { missing.push('Phone number'); }
  if (LINKEDIN_REGEX.test(text)) { score += 2; found.push('LinkedIn profile'); } else { missing.push('LinkedIn profile'); }
  if (URL_REGEX.test(text)) { score += 1; found.push('Portfolio/website link'); } else { missing.push('Portfolio or GitHub link'); }

  return { label: 'Contact Info', score, max: 10, found, missing };
}

function scoreSections(text) {
  const lower = text.toLowerCase();
  let score = 0;
  const found = [];
  const missing = [];
  const weights = { summary: 3, experience: 6, education: 4, skills: 5, projects: 1, certifications: 1 };

  for (const [section, keywords] of Object.entries(SECTION_KEYWORDS)) {
    const has = keywords.some((k) => lower.includes(k));
    if (has) {
      score += weights[section] || 2;
      found.push(section.charAt(0).toUpperCase() + section.slice(1));
    } else {
      missing.push(section.charAt(0).toUpperCase() + section.slice(1));
    }
  }

  return { label: 'Resume Sections', score: clamp(score, 0, 20), max: 20, found, missing };
}

function scoreFormatting(text, format, pageCount) {
  let score = 0;
  const notes = [];
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // File format
  if (format === 'pdf' || format === 'docx') {
    score += 5;
    notes.push(`✓ ${format.toUpperCase()} is a well-supported ATS format`);
  } else {
    score += 2;
    notes.push('Plain text detected — fine for parsing but confirm final resume is PDF/DOCX');
  }

  // Length check
  if (wordCount >= 350 && wordCount <= 900) {
    score += 5;
    notes.push(`✓ Good length (${wordCount} words, roughly 1 page)`);
  } else if (wordCount < 350) {
    score += 2;
    notes.push(`⚠ Resume seems short (${wordCount} words) — consider adding more detail`);
  } else {
    score += 3;
    notes.push(`⚠ Resume is long (${wordCount} words) — consider trimming to 1-2 pages`);
  }

  // Bullet point usage (heuristic: line breaks + dash/bullet chars)
  const bulletLines = (text.match(/(^|\n)\s*[•\-\*▪●]\s+/g) || []).length;
  if (bulletLines >= 5) {
    score += 5;
    notes.push(`✓ Uses bullet points (${bulletLines} detected) for scannability`);
  } else {
    score += 1;
    notes.push('⚠ Few or no bullet points detected — ATS parsers and recruiters prefer bulleted achievements');
  }

  // Excessive special characters (tables/graphics often break ATS parsing)
  const specialCharRatio = (text.match(/[^\w\s.,\-@()/%:]/g) || []).length / Math.max(wordCount, 1);
  if (specialCharRatio < 0.05) {
    score += 5;
    notes.push('✓ Minimal special characters/graphics — parses cleanly in most ATS');
  } else {
    score += 1;
    notes.push('⚠ High density of special characters/symbols — avoid tables, icons, or text boxes, which many ATS cannot parse');
  }

  if (pageCount && pageCount > 2) {
    notes.push(`⚠ PDF has ${pageCount} pages — aim for 1-2 pages for most roles`);
  }

  return { label: 'ATS Formatting', score: clamp(score, 0, 20), max: 20, notes, wordCount };
}

function scoreKeywords(text) {
  const matchedTech = countMatches(text, COMMON_TECH_KEYWORDS);
  const score = clamp(Math.round((matchedTech.length / COMMON_TECH_KEYWORDS.length) * 20), 0, 20);
  return {
    label: 'Keyword Relevance',
    score,
    max: 20,
    found: matchedTech,
    missing: COMMON_TECH_KEYWORDS.filter((k) => !matchedTech.includes(k)).slice(0, 8),
  };
}

function scoreAchievements(text) {
  let score = 0;
  const notes = [];

  const matchedVerbs = countMatches(text, ACTION_VERBS);
  const verbScore = clamp(matchedVerbs.length * 0.9, 0, 7);
  score += verbScore;
  notes.push(
    matchedVerbs.length > 0
      ? `✓ Found ${matchedVerbs.length} strong action verb(s): ${matchedVerbs.slice(0, 6).join(', ')}`
      : '⚠ No strong action verbs found (e.g. "led", "built", "improved") — weak verbs reduce impact'
  );

  const numberMatches = text.match(/\d+(\.\d+)?%?/g) || [];
  const quantScore = clamp(numberMatches.length * 0.45, 0, 8);
  score += quantScore;
  notes.push(
    numberMatches.length >= 3
      ? `✓ Resume includes ${numberMatches.length} quantifiable metrics (numbers/%) — great for demonstrating impact`
      : '⚠ Few quantified achievements found — add metrics like "reduced deployment time by 40%"'
  );

  return { label: 'Achievements & Impact', score: clamp(Math.round(score), 0, 15), max: 15, notes };
}

function scoreReadability(text) {
  let score = 0;
  const notes = [];

  const sentences = text.split(/[.!?]\s/).filter((s) => s.trim().length > 3);
  const words = text.trim().split(/\s+/).filter(Boolean);
  const avgSentenceLen = sentences.length ? words.length / sentences.length : 0;

  if (avgSentenceLen > 0 && avgSentenceLen <= 22) {
    score += 7;
    notes.push('✓ Sentences/bullets are concise and readable');
  } else {
    score += 3;
    notes.push('⚠ Sentences run long — keep bullets short and punchy (under ~20 words)');
  }

  const firstPersonCount = (text.match(/\b(I|me|my|myself)\b/gi) || []).length;
  if (firstPersonCount <= 2) {
    score += 8;
    notes.push('✓ Avoids first-person pronouns (standard resume convention)');
  } else {
    score += 3;
    notes.push(`⚠ Uses first-person pronouns ${firstPersonCount} times — resumes typically drop "I/my"`);
  }

  return { label: 'Readability & Style', score: clamp(score, 0, 15), max: 15, notes };
}

function buildVerdict(totalScore) {
  if (totalScore >= 85) return { level: 'Excellent', message: 'Your resume is highly ATS-friendly and well structured.' };
  if (totalScore >= 70) return { level: 'Good', message: 'Solid resume — a few tweaks will push it into top-tier ATS territory.' };
  if (totalScore >= 50) return { level: 'Needs Improvement', message: 'Several gaps could cause ATS systems or recruiters to miss key info.' };
  return { level: 'Poor', message: 'Significant restructuring recommended before applying.' };
}

function analyzeResume(text, format, pageCount) {
  const contact = scoreContactInfo(text);
  const sections = scoreSections(text);
  const formatting = scoreFormatting(text, format, pageCount);
  const keywords = scoreKeywords(text);
  const achievements = scoreAchievements(text);
  const readability = scoreReadability(text);

  const categories = [contact, sections, formatting, keywords, achievements, readability];
  const totalScore = categories.reduce((sum, c) => sum + c.score, 0);
  const maxScore = categories.reduce((sum, c) => sum + c.max, 0);
  const percentage = Math.round((totalScore / maxScore) * 100);

  const verdict = buildVerdict(percentage);

  const suggestions = [];
  if (contact.missing.length) suggestions.push(`Add missing contact info: ${contact.missing.join(', ')}`);
  if (sections.missing.length) suggestions.push(`Add missing resume sections: ${sections.missing.join(', ')}`);
  if (keywords.found.length < 8) suggestions.push('Include more role-relevant technical/soft-skill keywords to pass ATS keyword filters');
  suggestions.push(...formatting.notes.filter((n) => n.startsWith('⚠')));
  suggestions.push(...achievements.notes.filter((n) => n.startsWith('⚠')));
  suggestions.push(...readability.notes.filter((n) => n.startsWith('⚠')));

  return {
    percentage,
    totalScore,
    maxScore,
    verdict,
    categories: categories.map((c) => ({ label: c.label, score: c.score, max: c.max })),
    details: { contact, sections, formatting, keywords, achievements, readability },
    suggestions: suggestions.slice(0, 10),
    wordCount: formatting.wordCount,
  };
}

module.exports = { analyzeResume };
