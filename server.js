import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStructuredPlan } from './src/logic.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const distPath = path.join(__dirname, 'dist');
const indexPath = path.join(distPath, 'index.html');

app.use(cors());
app.use(express.json());
app.use(express.static(distPath));

const AI_PROVIDER = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.1:8b';
const OLLAMA_ENABLED = process.env.USE_OLLAMA === 'true';

function extractJsonPayload(rawText) {
  if (!rawText) return {};

  const cleaned = String(rawText)
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const candidate = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;

  try {
    return JSON.parse(candidate);
  } catch (error) {
    return {};
  }
}

function normalizeGeminiPlan(parsedPlan, preferences, meals) {
  return {
    provider: 'gemini',
    summary: parsedPlan.summary || `A tailored plan for ${preferences.name || 'you'}.`,
    meals: Array.isArray(parsedPlan.meals) ? parsedPlan.meals : meals.map((meal) => ({ name: meal.name, mealType: meal.mealType, budget: meal.budget })),
    groceryList: Array.isArray(parsedPlan.groceryList) ? parsedPlan.groceryList : [],
    substitutions: Array.isArray(parsedPlan.substitutions) ? parsedPlan.substitutions : [],
    totalBudget: Number(parsedPlan.totalBudget || 0),
    budgetFit: parsedPlan.budgetFit || 'Within budget',
    note: parsedPlan.note || 'Generated with Gemini.'
  };
}

async function generatePlanWithGemini(preferences, meals) {
  if (AI_PROVIDER !== 'gemini' || !GEMINI_API_KEY) return null;

  const prompt = `You are a meal planner. Return JSON only with these keys: summary, meals, groceryList, substitutions, totalBudget, budgetFit, note. Use the user preferences and selected meals to produce a realistic plan. User preferences: ${JSON.stringify(preferences)}. Selected meals: ${JSON.stringify(meals)}`;

  if (!GEMINI_API_KEY) {
    console.warn('Gemini API key is missing. Set GEMINI_API_KEY in a .env file or terminal environment.');
    return null;
  }

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 500,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!response.ok) throw new Error('gemini unavailable');

    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = extractJsonPayload(raw);

    return normalizeGeminiPlan(parsed, preferences, meals);
  } catch (error) {
    return null;
  }
}

async function generatePlanWithOllama(preferences, meals) {
  if (!OLLAMA_ENABLED) return null;

  const prompt = `You are a meal planner. Return JSON only with these keys: summary, meals, groceryList, substitutions, totalBudget, budgetFit, note. User preferences: ${JSON.stringify(preferences)}. Selected meals: ${JSON.stringify(meals)}`;

  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
        format: 'json'
      })
    });

    if (!response.ok) throw new Error('ollama unavailable');

    const data = await response.json();
    const raw = data.response || '{}';
    const parsed = JSON.parse(raw);

    return {
      provider: 'ollama',
      ...parsed,
      note: parsed.note || 'Generated locally with Ollama.'
    };
  } catch (error) {
    return null;
  }
}

app.post('/api/plan', async (req, res) => {
  const { preferences = {}, meals = [] } = req.body;
  const geminiPlan = await generatePlanWithGemini(preferences, meals);
  const ollamaPlan = AI_PROVIDER === 'ollama' ? await generatePlanWithOllama(preferences, meals) : null;
  const plan = geminiPlan || ollamaPlan || buildStructuredPlan(meals, preferences);
  res.json(plan);
});

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  if (!fs.existsSync(indexPath)) {
    return res.status(404).send('Frontend build not found. Run npm run build first.');
  }
  res.sendFile(indexPath);
});

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`CookFlow API listening on http://localhost:${port}`);
  console.log(`AI provider: ${AI_PROVIDER}`);
  console.log(`Gemini model: ${GEMINI_MODEL}`);
  console.log(`Gemini key configured: ${Boolean(GEMINI_API_KEY)}`);
});
