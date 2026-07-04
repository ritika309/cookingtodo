import './style.css';
import { buildStructuredPlan, getMealSuggestions, mealCatalog } from './logic.js';

const app = document.querySelector('#app');
const storageKey = 'cookflow-preferences';

function createApp() {
  const state = {
    preferences: loadPreferences(),
    selectedMeals: loadSelectedMeals(),
    plan: null,
    loading: false,
    statusMessage: ''
  };

  app.innerHTML = `
    <main class="app-shell">
      <section class="hero">
        <div>
          <p class="eyebrow">Hackathon prototype</p>
          <h1>CookFlow Planner</h1>
          <p class="hero-copy">Personalized meal ideas, a grocery list, substitutions, and a simple budget estimate in one view.</p>
        </div>
        <div class="hero-card">
          <h2>Quick setup</h2>
          <p>Tell us your preferences once and we will tailor the plan.</p>
        </div>
      </section>

      <section class="panel">
        <h2>1. Your preferences</h2>
        <form id="preferences-form" class="grid-form">
          <label>
            Name
            <input name="name" value="${state.preferences.name || ''}" placeholder="Alex" />
          </label>
          <label>
            Diet
            <select name="diet">
              <option value="any" ${state.preferences.diet === 'any' ? 'selected' : ''}>Any</option>
              <option value="vegetarian" ${state.preferences.diet === 'vegetarian' ? 'selected' : ''}>Vegetarian</option>
              <option value="vegan" ${state.preferences.diet === 'vegan' ? 'selected' : ''}>Vegan</option>
              <option value="high-protein" ${state.preferences.diet === 'high-protein' ? 'selected' : ''}>High protein</option>
              <option value="low-carb" ${state.preferences.diet === 'low-carb' ? 'selected' : ''}>Low carb</option>
              <option value="gluten-free" ${state.preferences.diet === 'gluten-free' ? 'selected' : ''}>Gluten free</option>
              <option value="keto" ${state.preferences.diet === 'keto' ? 'selected' : ''}>Keto</option>
              <option value="pescatarian" ${state.preferences.diet === 'pescatarian' ? 'selected' : ''}>Pescatarian</option>
              <option value="dairy-free" ${state.preferences.diet === 'dairy-free' ? 'selected' : ''}>Dairy free</option>
            </select>
          </label>
          <label>
            Budget (₹)
            <input name="budget" type="number" min="200" step="50" value="${state.preferences.budget || 800}" />
          </label>
          <label>
            Allergies / dislikes
            <input name="allergies" value="${state.preferences.allergies || ''}" placeholder="nuts, shellfish" />
          </label>
          <label>
            Cuisine
            <input name="cuisine" value="${state.preferences.cuisine || ''}" placeholder="Indian, Asian" />
          </label>
          <button type="submit">Save preferences</button>
        </form>
        <div class="saved-state">
          <h3>Saved locally</h3>
          <p>Preferences are stored in your browser under <strong>cookflow-preferences</strong> and <strong>cookflow-selected-meals</strong>.</p>
          <div class="saved-summary">
            <span>${state.preferences.name ? `Name: ${state.preferences.name}` : 'Name: not set'}</span>
            <span>${state.preferences.diet ? `Diet: ${state.preferences.diet}` : 'Diet: any'}</span>
            <span>${state.preferences.budget ? `Budget: ₹${state.preferences.budget}` : 'Budget: ₹800'}</span>
          </div>
        </div>
      </section>

      <section class="panel">
        <h2>2. Pick your meals</h2>
        <p class="helper-text">These are general suggestions based on your preferences, so you can still explore a few options.</p>
        <div class="meal-grid">
          ${renderMealCards(state)}
        </div>
      </section>

      <section class="panel">
        <h2>3. Generate plan</h2>
        <button id="generate-btn" class="primary-btn">Generate meal plan</button>
        ${state.statusMessage ? `<p class="status-message">${state.statusMessage}</p>` : ''}
        <div id="plan-output">${renderPlan(state.plan)}</div>
      </section>
    </main>
  `;

  bindEvents(state);
}

function renderMealCards(state) {
  return ['breakfast', 'lunch', 'dinner'].map((mealType) => {
    const options = getMealSuggestions(mealType, state.preferences);
    const selected = state.selectedMeals.find((meal) => meal.mealType === mealType);
    return `
      <div class="meal-card">
        <h3>${mealType}</h3>
        <div class="options-list">
          ${options.map((meal) => `
            <button class="meal-option ${selected?.id === meal.id ? 'selected' : ''}" data-meal-id="${meal.id}" data-meal-type="${meal.mealType}">
              <div class="meal-copy">
                <strong>${meal.name}</strong>
                <span class="reason">${meal.reason}</span>
              </div>
              <span class="price">₹${meal.budget}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function renderPlan(plan) {
  if (!plan) {
    return `<div class="empty-state">Choose meals and generate a plan to see your grocery list and budget.</div>`;
  }

  return `
    <div class="plan-card">
      <p class="plan-summary">${plan.summary}</p>
      <div class="stats-row">
        <div><strong>Total budget</strong><span>₹${plan.totalBudget}</span></div>
        <div><strong>Budget fit</strong><span>${plan.budgetFit}</span></div>
      </div>
      <h3>Meals</h3>
      <ul>${plan.meals.map((meal) => `<li>${meal.name} · ${meal.mealType}</li>`).join('')}</ul>
      <h3>Grocery list</h3>
      <ul>${plan.groceryList.map((item) => `<li>${item}</li>`).join('')}</ul>
      <h3>Substitutions</h3>
      <ul>${plan.substitutions.map((item) => `<li>${item.meal}: ${item.suggestion}</li>`).join('')}</ul>
      <p class="muted">${plan.note}</p>
    </div>
  `;
}

function bindEvents(state) {
  document.getElementById('preferences-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const preferences = Object.fromEntries(formData.entries());
    preferences.budget = Number(preferences.budget || 800);
    state.preferences = preferences;
    savePreferences(preferences);
    createApp();
  });

  document.querySelectorAll('.meal-option').forEach((button) => {
    button.addEventListener('click', () => {
      const mealId = button.dataset.mealId;
      const mealType = button.dataset.mealType;
      const nextMeal = mealCatalog.find((meal) => meal.id === mealId);
      state.selectedMeals = state.selectedMeals.filter((meal) => meal.mealType !== mealType);
      state.selectedMeals.push({ ...nextMeal, mealType });
      saveSelectedMeals(state.selectedMeals);
      createApp();
    });
  });

  document.getElementById('generate-btn').addEventListener('click', async () => {
    state.loading = true;
    state.statusMessage = 'Generating your plan...';
    createApp();

    try {
      const response = await fetch('/api/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferences: state.preferences,
          meals: state.selectedMeals
        })
      });

      if (!response.ok) throw new Error('network error');
      const data = await response.json();
      state.plan = data;
      state.statusMessage = data.provider === 'gemini' ? 'Plan generated with Gemini.' : 'Plan generated with fallback logic.';
    } catch (error) {
      state.plan = buildStructuredPlan(state.selectedMeals, state.preferences);
      state.statusMessage = 'Gemini was unavailable, so the fallback plan was used.';
    }

    state.loading = false;
    createApp();
  });
}

function loadPreferences() {
  const saved = localStorage.getItem(storageKey);
  return saved ? JSON.parse(saved) : {};
}

function loadSelectedMeals() {
  const saved = localStorage.getItem('cookflow-selected-meals');
  return saved ? JSON.parse(saved) : [];
}

function savePreferences(preferences) {
  localStorage.setItem(storageKey, JSON.stringify(preferences));
}

function saveSelectedMeals(meals) {
  localStorage.setItem('cookflow-selected-meals', JSON.stringify(meals));
}

createApp();
