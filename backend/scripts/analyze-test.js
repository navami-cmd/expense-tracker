require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const db = require('../db');

const MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.log('Usage: node scripts/analyze-test.js <path-to-bill>');
    process.exit(1);
  }

  const mimeType = MIME[path.extname(file).toLowerCase()];
  if (!mimeType) {
    console.log('Please use a jpg, png, webp or pdf file');
    process.exit(1);
  }

  // the categories the AI is allowed to choose from
  const [cats] = await db.query("SELECT id, name FROM categories WHERE type = 'expense' ORDER BY name");
  const names = cats.map((c) => c.name);

  const prompt = `You are reading a bill or receipt. Reply with ONLY a JSON object with these fields:
- merchant: the shop or company name (string)
- date: the bill date as YYYY-MM-DD, or null if not visible
- total: the final amount paid as a number, with no currency symbol
- currency: for example "INR", or null if not visible
- category: exactly one of [${names.join(', ')}], or null if none fits
- confidence: a number from 0 to 1 for how sure you are about the total and category
If something is not readable, use null instead of guessing. Choose the category that best fits what was bought.`;

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    contents: [
      { inlineData: { mimeType, data: fs.readFileSync(file).toString('base64') } },
      { text: prompt },
    ],
    config: { responseMimeType: 'application/json', temperature: 0 },
  });

  console.log('Raw answer from Gemini:');
  console.log(response.text);

  const data = JSON.parse(response.text);
  const match = cats.find((c) => c.name === data.category);
  console.log('\nMatched category id in your database:', match ? match.id : 'none');
  process.exit(0);
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});