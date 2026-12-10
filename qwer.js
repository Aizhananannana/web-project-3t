const API = "https://www.themealdb.com/api/json/v1/1";
const $ = (id) => document.getElementById(id);
const grid = $("grid"), statusEl = $("status"), modal = $("modal");
let current = [];
let showFavs = false;
let favs = [];
try { favs = JSON.parse(localStorage.getItem("favs") || "[]"); } catch { favs = []; }

async function api(path) {
  const res = await fetch(API + path);
  if (!res.ok) throw new Error("Request failed: " + res.status);
  return res.json();
}

function setStatus(msg) { statusEl.textContent = msg; }

function render(meals) {
  current = meals || [];
  grid.innerHTML = "";
  if (!current.length) { setStatus("No recipes found. Try another search."); return; }
  setStatus(current.length + " recipe" + (current.length > 1 ? "s" : "") + " found");
  current.forEach((m) => {
    const card = document.createElement("div");
    card.className = "card";
    card.tabIndex = 0;
    card.innerHTML = `<img src="${m.strMealThumb}/preview" alt="${m.strMeal}" loading="lazy">
      <h3>${m.strMeal}</h3>
      <button class="heart" aria-label="Toggle favorite">${favs.includes(m.idMeal) ? "♥" : "♡"}</button>`;
    card.addEventListener("click", () => openMeal(m.idMeal));
    card.addEventListener("keydown", (e) => { if (e.key === "Enter") openMeal(m.idMeal); });
    card.querySelector(".heart").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFav(m.idMeal);
      e.target.textContent = favs.includes(m.idMeal) ? "♥" : "♡";
      if (showFavs) loadFavs();
    });
    grid.appendChild(card);
  });
}

function toggleFav(id) {
  favs = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
  try { localStorage.setItem("favs", JSON.stringify(favs)); } catch {}
  $("favCount").textContent = favs.length;
}

async function safe(fn) {
  setStatus("Loading…");
  try { await fn(); } catch (e) { grid.innerHTML = ""; setStatus("Could not load recipes. Check your connection and try again."); }
}

const search = (q) => safe(async () => render((await api("/search.php?s=" + encodeURIComponent(q))).meals));
const byCategory = (c) => safe(async () => render((await api("/filter.php?c=" + encodeURIComponent(c))).meals));
const loadFavs = () => safe(async () => {
  const meals = await Promise.all(favs.map(async (id) => (await api("/lookup.php?i=" + id)).meals[0]));
  render(meals);
  if (!meals.length) setStatus("No favorites yet. Tap ♡ on a recipe to save it.");
});

async function openMeal(id) {
  try {
    const m = (await api("/lookup.php?i=" + id)).meals[0];
    const items = [];
    for (let i = 1; i <= 20; i++) {
      const ing = m["strIngredient" + i];
      if (ing && ing.trim()) items.push(`<li>${m["strMeasure" + i] || ""} ${ing}</li>`);
    }
    $("modalBody").innerHTML = `<div class="detail">
      <img src="${m.strMealThumb}" alt="${m.strMeal}">
      <h2>${m.strMeal}</h2>
      <p class="meta">${m.strCategory} · ${m.strArea}</p>
      <div class="cols"><div><h3>Ingredients</h3><ul>${items.join("")}</ul></div>
      <div><h3>Method</h3><p>${m.strInstructions}</p></div></div>
      <p><button id="closeBtn">Close</button></p></div>`;
    $("closeBtn").onclick = () => modal.close();
    modal.showModal();
  } catch { setStatus("Could not load this recipe."); }
}

$("searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  showFavs = false;
  const q = $("q").value.trim();
  if (q) search(q);
});
$("randomBtn").addEventListener("click", () => openMeal_random());
async function openMeal_random() {
  try { openMeal((await api("/random.php")).meals[0].idMeal); } catch { setStatus("Could not load a random recipe."); }
}
$("favToggle").addEventListener("click", (e) => {
  showFavs = !showFavs;
  e.currentTarget.setAttribute("aria-pressed", showFavs);
  showFavs ? loadFavs() : search("");
});
modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });

(async function init() {
  $("favCount").textContent = favs.length;
  try {
    const cats = (await api("/categories.php")).categories;
    const box = $("categories");
    cats.forEach((c) => {
      const b = document.createElement("button");
      b.textContent = c.strCategory;
      b.onclick = () => {
        box.querySelectorAll("button").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        showFavs = false;
        byCategory(c.strCategory);
      };
      box.appendChild(b);
    });
  } catch {}
  search("");
})();