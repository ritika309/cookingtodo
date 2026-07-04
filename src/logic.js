const mealCatalog = [
  {
    id: 'overnight-oats',
    name: 'Overnight Oats',
    mealType: 'breakfast',
    tags: ['vegetarian', 'quick'],
    ingredients: ['oats', 'banana', 'milk', 'chia seeds', 'peanut butter'],
    budget: 120,
    substitution: 'Swap milk for oat milk or almond milk.'
  },
  {
    id: 'masala-omelette',
    name: 'Masala Omelette',
    mealType: 'breakfast',
    tags: ['vegetarian', 'high-protein', 'quick'],
    ingredients: ['eggs', 'onion', 'tomato', 'spices', 'bread'],
    budget: 140,
    substitution: 'Try tofu scramble for an easy vegetarian swap.'
  },
  {
    id: 'avocado-toast',
    name: 'Avocado Toast',
    mealType: 'breakfast',
    tags: ['vegetarian', 'quick'],
    ingredients: ['bread', 'avocado', 'egg', 'lemon', 'salt'],
    budget: 160,
    substitution: 'Use hummus instead of avocado.'
  },
  {
    id: 'chicken-wrap',
    name: 'Chicken Wrap',
    mealType: 'lunch',
    tags: ['high-protein', 'quick'],
    ingredients: ['tortilla', 'chicken', 'lettuce', 'tomato', 'yogurt'],
    budget: 220,
    substitution: 'Swap chicken for tofu or chickpeas.'
  },
  {
    id: 'veggie-pasta',
    name: 'Veggie Pasta',
    mealType: 'lunch',
    tags: ['vegetarian', 'quick'],
    ingredients: ['pasta', 'spinach', 'tomato', 'garlic', 'parmesan'],
    budget: 180,
    substitution: 'Use gluten-free pasta if needed.'
  },
  {
    id: 'salmon-bowl',
    name: 'Salmon Bowl',
    mealType: 'dinner',
    tags: ['high-protein', 'pescatarian', 'quick'],
    ingredients: ['salmon', 'rice', 'cucumber', 'soy sauce', 'sesame'],
    budget: 260,
    substitution: 'Use tofu for a cheaper vegetarian option.'
  },
  {
    id: 'stir-fry',
    name: 'Veggie Stir Fry',
    mealType: 'dinner',
    tags: ['vegetarian', 'high-protein', 'quick', 'vegan'],
    ingredients: ['rice', 'broccoli', 'carrot', 'soy sauce', 'tofu'],
    budget: 240,
    substitution: 'Swap tofu for chicken if preferred.'
  },
  {
    id: 'dal-rice-bowl',
    name: 'Dal Rice Bowl',
    mealType: 'dinner',
    tags: ['vegetarian', 'high-protein', 'quick', 'vegan'],
    ingredients: ['dal', 'rice', 'spinach', 'onion', 'spices'],
    budget: 200,
    substitution: 'Add paneer if you want a richer version.'
  }
];

function normalizePreferences(preferences = {}) {
  const diet = (preferences.diet || '').toLowerCase();
  const allergies = (preferences.allergies || '').toLowerCase();
  const budget = Number(preferences.budget || 800);
  const cuisine = (preferences.cuisine || '').toLowerCase();

  return { diet, allergies, budget, cuisine };
}

function getPreferenceMatchScore(meal, preferences = {}) {
  const { diet, allergies, cuisine } = normalizePreferences(preferences);
  let score = 0;

  if (diet && diet !== 'any') {
    if (meal.tags.includes(diet)) score += 4;
    else if (diet === 'high-protein' && meal.tags.includes('high-protein')) score += 3;
    else if (diet === 'vegan' && meal.tags.includes('vegan')) score += 3;
    else if (diet === 'vegetarian' && meal.tags.includes('vegetarian')) score += 3;
    else if (diet === 'gluten-free' && meal.tags.includes('gluten-free')) score += 3;
    else if (diet === 'low-carb' && meal.tags.includes('low-carb')) score += 2;
    else if (diet === 'keto' && meal.tags.includes('keto')) score += 2;
    else if (diet === 'pescatarian' && meal.tags.includes('pescatarian')) score += 2;
    else if (diet === 'dairy-free' && meal.tags.includes('dairy-free')) score += 2;
  }

  if (cuisine && cuisine !== 'any' && meal.name.toLowerCase().includes(cuisine)) score += 1;
  if (allergies && meal.ingredients.some((ingredient) => allergies.includes(ingredient))) score -= 5;

  return score;
}

function getMatchReason(meal, preferences = {}) {
  const { diet, cuisine } = normalizePreferences(preferences);

  if (diet && diet !== 'any' && meal.tags.includes(diet)) {
    return `Good fit for ${diet.replace('-', ' ')}.`;
  }

  if (cuisine && cuisine !== 'any' && meal.name.toLowerCase().includes(cuisine)) {
    return `Matches ${cuisine} flavors.`;
  }

  if (diet && diet !== 'any' && meal.tags.some((tag) => tag.includes(diet) || tag.includes('high-protein') || tag.includes('vegetarian'))) {
    return `A general suggestion for ${diet.replace('-', ' ')}.`;
  }

  return 'A general suggestion for your plan.';
}

function getMealSuggestions(mealType, preferences = {}) {
  return mealCatalog
    .filter((meal) => meal.mealType === mealType)
    .map((meal) => ({
      ...meal,
      score: getPreferenceMatchScore(meal, preferences),
      reason: getMatchReason(meal, preferences)
    }))
    .sort((a, b) => b.score - a.score);
}

function filterMeals(mealType, preferences = {}) {
  return getMealSuggestions(mealType, preferences);
}

function buildFallbackPlan(selectedMeals = [], preferences = {}) {
  const meals = selectedMeals.length ? selectedMeals : [
    getMealSuggestions('breakfast', preferences)[0],
    getMealSuggestions('lunch', preferences)[0],
    getMealSuggestions('dinner', preferences)[0]
  ];

  const ingredients = [];
  const substitutions = [];
  let totalBudget = 0;

  meals.forEach((meal) => {
    totalBudget += meal.budget;
    meal.ingredients.forEach((ingredient) => {
      if (!ingredients.includes(ingredient)) ingredients.push(ingredient);
    });
    substitutions.push({ meal: meal.name, suggestion: meal.substitution });
  });

  const { budget } = normalizePreferences(preferences);
  const budgetFit = totalBudget <= budget ? 'Within budget' : 'Over budget';

  return {
    provider: 'fallback',
    summary: `A balanced plan for ${preferences.name || 'you'} with ${budgetFit.toLowerCase()} at an estimated ₹${totalBudget}.`,
    meals: meals.map((meal) => ({ name: meal.name, mealType: meal.mealType, budget: meal.budget })),
    groceryList: ingredients,
    substitutions,
    totalBudget,
    budgetFit,
    note: 'Ready for local Ollama or cloud provider integration.'
  };
}

function buildStructuredPlan(selectedMeals = [], preferences = {}) {
  return buildFallbackPlan(selectedMeals, preferences);
}

export { buildStructuredPlan, buildFallbackPlan, filterMeals, getMealSuggestions, mealCatalog, normalizePreferences };
