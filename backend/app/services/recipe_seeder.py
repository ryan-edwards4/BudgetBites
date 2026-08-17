"""
backend/app/services/recipe_seeder.py

Seeds the database with a curated set of budget-friendly, beginner-friendly recipes
complete with ingredients, macros, step-by-step instructions, and realistic prices.

These recipes are designed for someone with a tight weekly budget ($50-$100/week)
who is new to cooking and wants simple, nutritious meals.

Run via:
  POST /admin/seed-recipes  (internal-only endpoint)
  or directly: python -m backend.app.services.recipe_seeder
"""
from __future__ import annotations

import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Curated recipe data (budget-friendly, beginner-friendly)
# ---------------------------------------------------------------------------

SEED_RECIPES: List[Dict[str, Any]] = [
    {
        "title": "Scrambled Eggs with Toast",
        "prep_time": 5,
        "cook_time": 10,
        "servings": 1,
        "calories": 380,
        "protein": 22.0,
        "carbs": 30.0,
        "fat": 18.0,
        "cost_per_serving": 1.20,
        "tags": ["egg", "gluten", "dairy"],
        "instructions": (
            "Crack 3 eggs into a bowl and beat with a fork until the yolks and whites are fully combined.\n"
            "Heat a non-stick pan over medium-low heat and add a small pat of butter.\n"
            "Pour in the eggs and let them sit for 20 seconds without stirring.\n"
            "Gently push the eggs from the edges to the center with a spatula, forming soft curds.\n"
            "Remove from heat while eggs are still slightly shiny — they'll finish cooking from residual heat.\n"
            "Season with salt and pepper and serve immediately on toasted bread."
        ),
        "ingredients": [
            {"name": "Eggs", "quantity": 3, "unit": "large", "calories_pu": 70, "protein_pu": 6.0, "carbs_pu": 0.5, "fat_pu": 5.0, "price_pu": 0.25, "default_unit": "large"},
            {"name": "Bread", "quantity": 2, "unit": "slices", "calories_pu": 80, "protein_pu": 3.0, "carbs_pu": 15.0, "fat_pu": 1.0, "price_pu": 0.15, "default_unit": "slices"},
            {"name": "Butter", "quantity": 5, "unit": "g", "calories_pu": 7.2, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 0.8, "price_pu": 0.01, "default_unit": "g"},
        ],
    },
    {
        "title": "Peanut Butter Oatmeal",
        "prep_time": 2,
        "cook_time": 5,
        "servings": 1,
        "calories": 420,
        "protein": 16.0,
        "carbs": 52.0,
        "fat": 16.0,
        "cost_per_serving": 0.85,
        "tags": ["peanut"],
        "instructions": (
            "Combine 1/2 cup rolled oats and 1 cup water in a small saucepan.\n"
            "Bring to a boil over medium heat, then reduce to a simmer.\n"
            "Cook, stirring occasionally, for 3-5 minutes until oats are thick and creamy.\n"
            "Stir in 2 tablespoons of peanut butter until fully melted in.\n"
            "Drizzle with honey and add a pinch of salt. Serve immediately."
        ),
        "ingredients": [
            {"name": "Rolled Oats", "quantity": 80, "unit": "g", "calories_pu": 3.89, "protein_pu": 0.17, "carbs_pu": 0.66, "fat_pu": 0.07, "price_pu": 0.004, "default_unit": "g"},
            {"name": "Peanut Butter", "quantity": 32, "unit": "g", "calories_pu": 5.88, "protein_pu": 0.25, "carbs_pu": 0.2, "fat_pu": 0.5, "price_pu": 0.06, "default_unit": "g"},
            {"name": "Honey", "quantity": 15, "unit": "g", "calories_pu": 3.0, "protein_pu": 0.0, "carbs_pu": 0.82, "fat_pu": 0.0, "price_pu": 0.04, "default_unit": "g"},
        ],
    },
    {
        "title": "Chicken Rice Bowl",
        "prep_time": 10,
        "cook_time": 25,
        "servings": 2,
        "calories": 520,
        "protein": 42.0,
        "carbs": 58.0,
        "fat": 10.0,
        "cost_per_serving": 2.80,
        "tags": ["soy"],
        "instructions": (
            "Rinse 1 cup of white rice under cold water until water runs clear.\n"
            "Combine rice with 2 cups of water in a saucepan, bring to a boil, then cover and reduce to low heat for 18 minutes.\n"
            "While rice cooks, slice 2 chicken breasts into thin strips and season with salt, pepper, and garlic powder.\n"
            "Heat a tablespoon of oil in a large pan over medium-high heat.\n"
            "Cook chicken strips for 5-6 minutes, turning occasionally, until golden brown and cooked through.\n"
            "Fluff the cooked rice with a fork. Divide between two bowls, top with chicken.\n"
            "Drizzle with soy sauce and serve with any vegetables you have on hand."
        ),
        "ingredients": [
            {"name": "Chicken Breast", "quantity": 300, "unit": "g", "calories_pu": 1.65, "protein_pu": 0.31, "carbs_pu": 0.0, "fat_pu": 0.036, "price_pu": 0.013, "default_unit": "g"},
            {"name": "White Rice", "quantity": 200, "unit": "g", "calories_pu": 3.65, "protein_pu": 0.07, "carbs_pu": 0.8, "fat_pu": 0.006, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Soy Sauce", "quantity": 15, "unit": "ml", "calories_pu": 0.08, "protein_pu": 0.01, "carbs_pu": 0.007, "fat_pu": 0.0, "price_pu": 0.02, "default_unit": "ml"},
            {"name": "Vegetable Oil", "quantity": 10, "unit": "ml", "calories_pu": 8.84, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 1.0, "price_pu": 0.01, "default_unit": "ml"},
            {"name": "Garlic Powder", "quantity": 3, "unit": "g", "calories_pu": 3.31, "protein_pu": 0.15, "carbs_pu": 0.73, "fat_pu": 0.01, "price_pu": 0.04, "default_unit": "g"},
        ],
    },
    {
        "title": "Black Bean and Rice Burrito Bowl",
        "prep_time": 5,
        "cook_time": 20,
        "servings": 2,
        "calories": 490,
        "protein": 18.0,
        "carbs": 80.0,
        "fat": 7.0,
        "cost_per_serving": 1.60,
        "instructions": (
            "Cook 1 cup of white rice according to package directions.\n"
            "Drain and rinse one can of black beans. Season with cumin, chili powder, salt, and a squeeze of lime.\n"
            "Warm the beans in a small saucepan over medium heat for 3-4 minutes, stirring often.\n"
            "Divide cooked rice between two bowls. Top with warm black beans.\n"
            "Add any toppings you like — salsa, shredded cheese, sour cream, or diced avocado.\n"
            "Squeeze a lime wedge over the top and serve."
        ),
        "ingredients": [
            {"name": "White Rice", "quantity": 200, "unit": "g", "calories_pu": 3.65, "protein_pu": 0.07, "carbs_pu": 0.8, "fat_pu": 0.006, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Black Beans (canned)", "quantity": 400, "unit": "g", "calories_pu": 1.32, "protein_pu": 0.09, "carbs_pu": 0.24, "fat_pu": 0.005, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Cumin", "quantity": 3, "unit": "g", "calories_pu": 3.75, "protein_pu": 0.18, "carbs_pu": 0.44, "fat_pu": 0.22, "price_pu": 0.05, "default_unit": "g"},
            {"name": "Lime", "quantity": 1, "unit": "piece", "calories_pu": 20, "protein_pu": 0.5, "carbs_pu": 7.0, "fat_pu": 0.1, "price_pu": 0.30, "default_unit": "piece"},
        ],
    },
    {
        "title": "Tuna Pasta",
        "prep_time": 5,
        "cook_time": 15,
        "servings": 2,
        "calories": 480,
        "protein": 34.0,
        "carbs": 58.0,
        "fat": 9.0,
        "cost_per_serving": 1.90,
        "tags": ["gluten", "egg", "fish"],
        "instructions": (
            "Bring a large pot of salted water to a boil. Cook pasta according to package directions until al dente.\n"
            "While pasta cooks, drain a can of tuna and mix with 2 tablespoons of mayonnaise, a squeeze of lemon, salt, and pepper.\n"
            "Reserve 1/4 cup of pasta water before draining.\n"
            "Drain pasta and return to pot. Add the tuna mixture and a splash of pasta water to loosen.\n"
            "Stir everything together over low heat for 1 minute.\n"
            "Serve immediately, garnished with black pepper."
        ),
        "ingredients": [
            {"name": "Pasta", "quantity": 200, "unit": "g", "calories_pu": 3.71, "protein_pu": 0.13, "carbs_pu": 0.75, "fat_pu": 0.015, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Canned Tuna", "quantity": 160, "unit": "g", "calories_pu": 1.16, "protein_pu": 0.26, "carbs_pu": 0.0, "fat_pu": 0.01, "price_pu": 0.012, "default_unit": "g"},
            {"name": "Mayonnaise", "quantity": 30, "unit": "g", "calories_pu": 6.8, "protein_pu": 0.1, "carbs_pu": 0.04, "fat_pu": 0.75, "price_pu": 0.02, "default_unit": "g"},
            {"name": "Lemon", "quantity": 0.5, "unit": "piece", "calories_pu": 17, "protein_pu": 0.6, "carbs_pu": 5.4, "fat_pu": 0.2, "price_pu": 0.25, "default_unit": "piece"},
        ],
    },
    {
        "title": "Vegetable Stir Fry with Egg",
        "prep_time": 10,
        "cook_time": 10,
        "servings": 1,
        "calories": 390,
        "protein": 20.0,
        "carbs": 42.0,
        "fat": 14.0,
        "cost_per_serving": 2.10,
        "tags": ["egg", "soy"],
        "instructions": (
            "Cook 1 cup of rice or noodles according to package directions.\n"
            "Heat 1 tablespoon of oil in a large pan or wok over high heat.\n"
            "Add any firm vegetables first (carrots, broccoli) and stir-fry for 2 minutes.\n"
            "Add softer vegetables (peppers, cabbage, mushrooms) and cook another 2 minutes.\n"
            "Push vegetables to the side of the pan and crack in 2 eggs. Scramble them gently.\n"
            "Mix everything together and add 2 tablespoons of soy sauce and a pinch of garlic powder.\n"
            "Serve immediately over your cooked rice or noodles."
        ),
        "ingredients": [
            {"name": "Eggs", "quantity": 2, "unit": "large", "calories_pu": 70, "protein_pu": 6.0, "carbs_pu": 0.5, "fat_pu": 5.0, "price_pu": 0.25, "default_unit": "large"},
            {"name": "Mixed Vegetables (frozen)", "quantity": 200, "unit": "g", "calories_pu": 0.65, "protein_pu": 0.03, "carbs_pu": 0.13, "fat_pu": 0.003, "price_pu": 0.004, "default_unit": "g"},
            {"name": "Soy Sauce", "quantity": 30, "unit": "ml", "calories_pu": 0.08, "protein_pu": 0.01, "carbs_pu": 0.007, "fat_pu": 0.0, "price_pu": 0.02, "default_unit": "ml"},
            {"name": "Vegetable Oil", "quantity": 10, "unit": "ml", "calories_pu": 8.84, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 1.0, "price_pu": 0.01, "default_unit": "ml"},
            {"name": "White Rice", "quantity": 150, "unit": "g", "calories_pu": 3.65, "protein_pu": 0.07, "carbs_pu": 0.8, "fat_pu": 0.006, "price_pu": 0.003, "default_unit": "g"},
        ],
    },
    {
        "title": "Lentil Soup",
        "prep_time": 10,
        "cook_time": 35,
        "servings": 4,
        "calories": 310,
        "protein": 18.0,
        "carbs": 52.0,
        "fat": 3.0,
        "cost_per_serving": 1.10,
        "instructions": (
            "Dice one onion and two cloves of garlic. Peel and dice one carrot and one celery stalk.\n"
            "Heat oil in a large pot over medium heat. Add onion and cook until softened, about 5 minutes.\n"
            "Add garlic, carrot, and celery. Cook another 3 minutes, stirring occasionally.\n"
            "Add 1 cup of red lentils, one can of diced tomatoes, and 4 cups of vegetable broth.\n"
            "Bring to a boil, then reduce heat and simmer for 25 minutes until lentils are very soft.\n"
            "Season with cumin, salt, and pepper. Squeeze in half a lemon.\n"
            "Serve hot with crusty bread."
        ),
        "ingredients": [
            {"name": "Red Lentils", "quantity": 200, "unit": "g", "calories_pu": 3.52, "protein_pu": 0.25, "carbs_pu": 0.63, "fat_pu": 0.011, "price_pu": 0.004, "default_unit": "g"},
            {"name": "Onion", "quantity": 1, "unit": "medium", "calories_pu": 44, "protein_pu": 1.2, "carbs_pu": 10.0, "fat_pu": 0.1, "price_pu": 0.40, "default_unit": "medium"},
            {"name": "Canned Diced Tomatoes", "quantity": 400, "unit": "g", "calories_pu": 0.18, "protein_pu": 0.009, "carbs_pu": 0.038, "fat_pu": 0.002, "price_pu": 0.002, "default_unit": "g"},
            {"name": "Vegetable Broth", "quantity": 800, "unit": "ml", "calories_pu": 0.04, "protein_pu": 0.001, "carbs_pu": 0.007, "fat_pu": 0.001, "price_pu": 0.002, "default_unit": "ml"},
            {"name": "Cumin", "quantity": 5, "unit": "g", "calories_pu": 3.75, "protein_pu": 0.18, "carbs_pu": 0.44, "fat_pu": 0.22, "price_pu": 0.05, "default_unit": "g"},
            {"name": "Lemon", "quantity": 0.5, "unit": "piece", "calories_pu": 17, "protein_pu": 0.6, "carbs_pu": 5.4, "fat_pu": 0.2, "price_pu": 0.25, "default_unit": "piece"},
        ],
    },
    {
        "title": "Banana Yogurt Parfait",
        "prep_time": 5,
        "cook_time": 0,
        "servings": 1,
        "calories": 320,
        "protein": 15.0,
        "carbs": 55.0,
        "fat": 5.0,
        "cost_per_serving": 1.50,
        "tags": ["dairy", "gluten"],
        "instructions": (
            "Peel and slice one banana into coins.\n"
            "Spoon 1 cup of Greek yogurt into a bowl or tall glass.\n"
            "Layer half the banana slices over the yogurt.\n"
            "Sprinkle 2 tablespoons of granola or oats over the banana.\n"
            "Add the remaining banana slices on top.\n"
            "Drizzle with a teaspoon of honey and serve immediately."
        ),
        "ingredients": [
            {"name": "Greek Yogurt", "quantity": 200, "unit": "g", "calories_pu": 0.59, "protein_pu": 0.1, "carbs_pu": 0.035, "fat_pu": 0.02, "price_pu": 0.005, "default_unit": "g"},
            {"name": "Banana", "quantity": 1, "unit": "medium", "calories_pu": 89, "protein_pu": 1.1, "carbs_pu": 23.0, "fat_pu": 0.3, "price_pu": 0.25, "default_unit": "medium"},
            {"name": "Granola", "quantity": 30, "unit": "g", "calories_pu": 4.71, "protein_pu": 0.1, "carbs_pu": 0.64, "fat_pu": 0.2, "price_pu": 0.04, "default_unit": "g"},
            {"name": "Honey", "quantity": 10, "unit": "g", "calories_pu": 3.0, "protein_pu": 0.0, "carbs_pu": 0.82, "fat_pu": 0.0, "price_pu": 0.04, "default_unit": "g"},
        ],
    },
    {
        "title": "Turkey and Cheese Sandwich",
        "prep_time": 5,
        "cook_time": 0,
        "servings": 1,
        "calories": 410,
        "protein": 28.0,
        "carbs": 38.0,
        "fat": 14.0,
        "cost_per_serving": 2.20,
        "tags": ["gluten", "dairy"],
        "instructions": (
            "Lay two slices of bread flat on a clean surface.\n"
            "Spread mustard or mayonnaise on one or both slices.\n"
            "Layer 3-4 slices of deli turkey evenly across one slice of bread.\n"
            "Add one slice of cheese on top of the turkey.\n"
            "Add any veggies you like — lettuce, tomato, or pickles.\n"
            "Top with the second slice of bread, cut in half diagonally, and serve."
        ),
        "ingredients": [
            {"name": "Bread", "quantity": 2, "unit": "slices", "calories_pu": 80, "protein_pu": 3.0, "carbs_pu": 15.0, "fat_pu": 1.0, "price_pu": 0.15, "default_unit": "slices"},
            {"name": "Deli Turkey", "quantity": 90, "unit": "g", "calories_pu": 1.09, "protein_pu": 0.17, "carbs_pu": 0.01, "fat_pu": 0.015, "price_pu": 0.025, "default_unit": "g"},
            {"name": "American Cheese", "quantity": 28, "unit": "g", "calories_pu": 3.57, "protein_pu": 0.18, "carbs_pu": 0.04, "fat_pu": 0.29, "price_pu": 0.04, "default_unit": "g"},
            {"name": "Mustard", "quantity": 10, "unit": "g", "calories_pu": 0.66, "protein_pu": 0.04, "carbs_pu": 0.07, "fat_pu": 0.04, "price_pu": 0.01, "default_unit": "g"},
        ],
    },
    {
        "title": "Spaghetti with Tomato Sauce",
        "prep_time": 5,
        "cook_time": 20,
        "servings": 2,
        "calories": 510,
        "protein": 16.0,
        "carbs": 90.0,
        "fat": 8.0,
        "cost_per_serving": 1.75,
        "tags": ["gluten"],
        "instructions": (
            "Bring a large pot of salted water to a boil and cook spaghetti according to package directions.\n"
            "While pasta cooks, heat 1 tablespoon of olive oil in a pan over medium heat.\n"
            "Add 2 cloves of minced garlic and cook for 1 minute until fragrant (don't let it burn).\n"
            "Pour in one can of crushed tomatoes. Add salt, pepper, and a pinch of Italian seasoning.\n"
            "Simmer the sauce for 10 minutes, stirring occasionally.\n"
            "Drain the pasta and add it to the pan with the sauce. Toss to coat evenly.\n"
            "Serve with grated parmesan cheese if available."
        ),
        "ingredients": [
            {"name": "Spaghetti", "quantity": 200, "unit": "g", "calories_pu": 3.71, "protein_pu": 0.13, "carbs_pu": 0.75, "fat_pu": 0.015, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Canned Crushed Tomatoes", "quantity": 400, "unit": "g", "calories_pu": 0.32, "protein_pu": 0.015, "carbs_pu": 0.07, "fat_pu": 0.003, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Garlic", "quantity": 2, "unit": "cloves", "calories_pu": 4, "protein_pu": 0.2, "carbs_pu": 1.0, "fat_pu": 0.01, "price_pu": 0.10, "default_unit": "cloves"},
            {"name": "Olive Oil", "quantity": 15, "unit": "ml", "calories_pu": 8.84, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 1.0, "price_pu": 0.03, "default_unit": "ml"},
            {"name": "Italian Seasoning", "quantity": 3, "unit": "g", "calories_pu": 2.65, "protein_pu": 0.1, "carbs_pu": 0.61, "fat_pu": 0.07, "price_pu": 0.04, "default_unit": "g"},
        ],
    },
    {
        "title": "Baked Potato with Broccoli and Cheese",
        "prep_time": 5,
        "cook_time": 50,
        "servings": 1,
        "calories": 430,
        "protein": 14.0,
        "carbs": 68.0,
        "fat": 12.0,
        "cost_per_serving": 1.80,
        "tags": ["dairy"],
        "instructions": (
            "Preheat oven to 400°F (200°C).\n"
            "Scrub one large potato thoroughly. Pierce all over with a fork.\n"
            "Rub with a little olive oil and a pinch of salt.\n"
            "Place directly on the oven rack and bake for 45-50 minutes until a fork pierces easily.\n"
            "While potato bakes, steam or microwave 1 cup of broccoli florets until tender, about 3-4 minutes.\n"
            "Remove potato from oven and cut open lengthwise. Fluff the inside with a fork.\n"
            "Top with steamed broccoli and shredded cheese. Let the cheese melt and serve."
        ),
        "ingredients": [
            {"name": "Russet Potato", "quantity": 1, "unit": "large", "calories_pu": 280, "protein_pu": 7.0, "carbs_pu": 64.0, "fat_pu": 0.3, "price_pu": 0.70, "default_unit": "large"},
            {"name": "Broccoli", "quantity": 100, "unit": "g", "calories_pu": 0.34, "protein_pu": 0.028, "carbs_pu": 0.066, "fat_pu": 0.004, "price_pu": 0.004, "default_unit": "g"},
            {"name": "Shredded Cheddar", "quantity": 40, "unit": "g", "calories_pu": 4.0, "protein_pu": 0.25, "carbs_pu": 0.01, "fat_pu": 0.33, "price_pu": 0.05, "default_unit": "g"},
            {"name": "Olive Oil", "quantity": 5, "unit": "ml", "calories_pu": 8.84, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 1.0, "price_pu": 0.03, "default_unit": "ml"},
        ],
    },
    {
        "title": "Greek Salad with Chickpeas",
        "prep_time": 10,
        "cook_time": 0,
        "servings": 2,
        "calories": 350,
        "protein": 14.0,
        "carbs": 38.0,
        "fat": 16.0,
        "cost_per_serving": 2.00,
        "tags": ["dairy"],
        "instructions": (
            "Drain and rinse a can of chickpeas and pat dry.\n"
            "Dice one cucumber, halve 1 cup of cherry tomatoes, and thinly slice half a red onion.\n"
            "Combine vegetables and chickpeas in a large bowl.\n"
            "Add 1/4 cup crumbled feta cheese.\n"
            "For the dressing, whisk together 2 tablespoons olive oil, 1 tablespoon red wine vinegar, a pinch of oregano, salt, and pepper.\n"
            "Pour dressing over salad and toss gently.\n"
            "Serve immediately or refrigerate for up to one hour."
        ),
        "ingredients": [
            {"name": "Chickpeas (canned)", "quantity": 400, "unit": "g", "calories_pu": 1.64, "protein_pu": 0.086, "carbs_pu": 0.27, "fat_pu": 0.026, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Cucumber", "quantity": 1, "unit": "medium", "calories_pu": 16, "protein_pu": 0.65, "carbs_pu": 3.63, "fat_pu": 0.11, "price_pu": 0.60, "default_unit": "medium"},
            {"name": "Cherry Tomatoes", "quantity": 150, "unit": "g", "calories_pu": 0.18, "protein_pu": 0.009, "carbs_pu": 0.038, "fat_pu": 0.002, "price_pu": 0.007, "default_unit": "g"},
            {"name": "Feta Cheese", "quantity": 50, "unit": "g", "calories_pu": 2.64, "protein_pu": 0.14, "carbs_pu": 0.04, "fat_pu": 0.21, "price_pu": 0.06, "default_unit": "g"},
            {"name": "Olive Oil", "quantity": 30, "unit": "ml", "calories_pu": 8.84, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 1.0, "price_pu": 0.03, "default_unit": "ml"},
        ],
    },
    {
        "title": "Fried Rice with Vegetables",
        "prep_time": 5,
        "cook_time": 15,
        "servings": 2,
        "calories": 450,
        "protein": 14.0,
        "carbs": 72.0,
        "fat": 11.0,
        "cost_per_serving": 1.55,
        "tags": ["egg", "soy"],
        "instructions": (
            "This recipe works best with day-old, cold cooked rice — freshly cooked rice will get sticky.\n"
            "Heat a large pan or wok over high heat until very hot. Add 1 tablespoon of oil.\n"
            "Add diced onion and carrot, cook for 2 minutes.\n"
            "Push vegetables to the side and crack 2 eggs into the center. Scramble until just set.\n"
            "Add the cold rice and stir everything together, breaking up any clumps.\n"
            "Add frozen peas and 3 tablespoons of soy sauce. Toss constantly for 3-4 minutes.\n"
            "Season with a pinch of garlic powder and serve immediately."
        ),
        "ingredients": [
            {"name": "White Rice", "quantity": 300, "unit": "g", "calories_pu": 3.65, "protein_pu": 0.07, "carbs_pu": 0.8, "fat_pu": 0.006, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Eggs", "quantity": 2, "unit": "large", "calories_pu": 70, "protein_pu": 6.0, "carbs_pu": 0.5, "fat_pu": 5.0, "price_pu": 0.25, "default_unit": "large"},
            {"name": "Frozen Peas", "quantity": 100, "unit": "g", "calories_pu": 0.81, "protein_pu": 0.054, "carbs_pu": 0.14, "fat_pu": 0.004, "price_pu": 0.003, "default_unit": "g"},
            {"name": "Onion", "quantity": 0.5, "unit": "medium", "calories_pu": 44, "protein_pu": 1.2, "carbs_pu": 10.0, "fat_pu": 0.1, "price_pu": 0.40, "default_unit": "medium"},
            {"name": "Soy Sauce", "quantity": 45, "unit": "ml", "calories_pu": 0.08, "protein_pu": 0.01, "carbs_pu": 0.007, "fat_pu": 0.0, "price_pu": 0.02, "default_unit": "ml"},
            {"name": "Vegetable Oil", "quantity": 15, "unit": "ml", "calories_pu": 8.84, "protein_pu": 0.0, "carbs_pu": 0.0, "fat_pu": 1.0, "price_pu": 0.01, "default_unit": "ml"},
        ],
    },
    {
        "title": "Cottage Cheese with Fruit",
        "prep_time": 3,
        "cook_time": 0,
        "servings": 1,
        "calories": 260,
        "protein": 24.0,
        "carbs": 28.0,
        "fat": 5.0,
        "cost_per_serving": 1.60,
        "tags": ["dairy"],
        "instructions": (
            "Scoop 1 cup of cottage cheese into a bowl.\n"
            "Slice or dice your choice of fresh or canned fruit — peaches, strawberries, or pineapple all work great.\n"
            "Arrange the fruit on top of the cottage cheese.\n"
            "Optionally drizzle with a little honey and sprinkle with cinnamon.\n"
            "Serve immediately as a high-protein breakfast or snack."
        ),
        "ingredients": [
            {"name": "Cottage Cheese", "quantity": 200, "unit": "g", "calories_pu": 0.98, "protein_pu": 0.11, "carbs_pu": 0.034, "fat_pu": 0.042, "price_pu": 0.006, "default_unit": "g"},
            {"name": "Strawberries", "quantity": 100, "unit": "g", "calories_pu": 0.32, "protein_pu": 0.007, "carbs_pu": 0.077, "fat_pu": 0.003, "price_pu": 0.006, "default_unit": "g"},
            {"name": "Honey", "quantity": 10, "unit": "g", "calories_pu": 3.0, "protein_pu": 0.0, "carbs_pu": 0.82, "fat_pu": 0.0, "price_pu": 0.04, "default_unit": "g"},
        ],
    },
]


async def seed_recipes(db) -> Dict[str, int]:
    """
    Insert SEED_RECIPES into the database if they don't already exist.

    Returns a summary dict: { "inserted": N, "skipped": N }
    """
    from sqlalchemy.future import select
    from backend.app.models.recipe import Recipe, Ingredient, RecipeIngredient

    inserted = 0
    skipped = 0

    for recipe_data in SEED_RECIPES:
        # Check if recipe with this exact title already exists
        existing = await db.execute(select(Recipe).where(Recipe.title == recipe_data["title"]))
        if existing.scalars().first():
            logger.info("Skipping existing recipe: %s", recipe_data["title"])
            skipped += 1
            continue

        # Create recipe
        db_recipe = Recipe(
            title=recipe_data["title"],
            instructions=recipe_data["instructions"],
            prep_time=recipe_data["prep_time"],
            cook_time=recipe_data["cook_time"],
            servings=recipe_data["servings"],
            calories=recipe_data["calories"],
            protein=recipe_data["protein"],
            carbs=recipe_data["carbs"],
            fat=recipe_data["fat"],
            cost_per_serving=recipe_data["cost_per_serving"],
            tags=recipe_data.get("tags", []),
        )
        db.add(db_recipe)
        await db.flush()  # get db_recipe.id

        # Create or get ingredients and associate them
        for ing_data in recipe_data.get("ingredients", []):
            # Look up or create ingredient
            ing_res = await db.execute(
                select(Ingredient).where(Ingredient.name.ilike(ing_data["name"]))
            )
            ingredient = ing_res.scalars().first()

            if not ingredient:
                ingredient = Ingredient(
                    name=ing_data["name"],
                    calories_per_unit=ing_data.get("calories_pu"),
                    protein_per_unit=ing_data.get("protein_pu"),
                    carbs_per_unit=ing_data.get("carbs_pu"),
                    fat_per_unit=ing_data.get("fat_pu"),
                    estimated_price_per_unit=ing_data.get("price_pu"),
                    default_unit=ing_data.get("default_unit", "g"),
                )
                db.add(ingredient)
                await db.flush()

            association = RecipeIngredient(
                recipe_id=db_recipe.id,
                ingredient_id=ingredient.id,
                quantity=ing_data["quantity"],
                unit=ing_data["unit"],
            )
            db.add(association)

        await db.commit()
        logger.info("Inserted recipe: %s", recipe_data["title"])
        inserted += 1

    return {"inserted": inserted, "skipped": skipped}
