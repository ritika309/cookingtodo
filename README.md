# CookFlow Planner

A lightweight meal-planning prototype for a hackathon.

## Features
- Personalization form for diet, budget, allergies, and cuisine
- Breakfast, lunch, and dinner selection
- Grocery list generation
- Substitution suggestions
- Simple budget estimate
- Local storage persistence

## Run locally
1. Install dependencies: npm install
2. Set a Gemini API key if you want the live AI path:
   - $env:GEMINI_API_KEY="your-key"
   - $env:AI_PROVIDER="gemini"
3. Start the API: node server.js
4. Start the app: npm run dev
5. Open http://localhost:5173

## Build
- npm run build
