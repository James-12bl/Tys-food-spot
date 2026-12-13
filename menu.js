import {
  MEALS_PAGE_SIZE,
  getMealsPage,
  getMealsCached,
  cacheMealsPage,
  addToCart,
  showToast,
  hidePageLoader
} from './main.js?v=20261213f';

let currentCategory = 'all';
let selectedExtras = {};
let selectedSides = {};
let serverMeals = [];
let pageCursor = null;
let hasMoreServerMeals = true;
let pageLoading = false;
let pageLoadError = false;
let visibleMealCount = MEALS_PAGE_SIZE;
let scrollLoadArmed = true;
let pendingAutoLoad = false;

function getLoadedMeals() {
  const mealsById = new Map(getMealsCached().map(meal => [meal.id, meal]));
  serverMeals.forEach(meal => mealsById.set(meal.id, meal));
  return [...mealsById.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function getFilteredMeals() {
  const search = document.getElementById('menuSearch').value.trim().toLowerCase();
  return getLoadedMeals().filter(meal =>
    (currentCategory === 'all' || meal.category === currentCategory) &&
    meal.name.toLowerCase().includes(search)
  );
}

function setCategory(cat) {
  currentCategory = cat;
  visibleMealCount = MEALS_PAGE_SIZE;
  scrollLoadArmed = true;
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.cat === cat));
  const titles = { all: 'All Meals', rice: 'Rice Dishes', pasta: 'Pasta', grills: 'Grills', soups: 'Soups', drinks: 'Drinks', desserts: 'Desserts' };
  document.getElementById('menuTitle').textContent = titles[cat] || 'All Meals';
  renderMenu();
}

function renderMenu() {
  const meals = getFilteredMeals();
  const visibleMeals = meals.slice(0, visibleMealCount);
  const hasCachedMore = visibleMealCount < meals.length;
  const needsScrollSentinel = hasCachedMore || hasMoreServerMeals || pageLoadError;
  document.getElementById('mealCount').textContent = `${meals.length}${hasMoreServerMeals ? '+' : ''} items`;
  const container = document.getElementById('menuMeals');
  const mealCards = visibleMeals.map(meal => `
    <div class="meal-card">
      <div class="meal-img-wrap">
        <img src="${meal.image}" alt="${meal.name}" loading="lazy">
        ${meal.popular ? '<span class="meal-badge"><i class="fas fa-star"></i> Popular</span>' : ''}
        <button class="add-btn" onclick="openMealModal('${meal.id}')"><i class="fas fa-plus"></i></button>
      </div>
      <div class="meal-info">
        <h3 class="meal-name">${meal.name}</h3>
        <p class="meal-desc">${meal.desc}</p>
        <div class="meal-footer">
          <span class="meal-price">N${meal.price.toLocaleString()} <small>/ ${meal.priceUnit === 'portion' ? 'portion' : 'item'}</small></span>
          <span class="meal-rating"><i class="fas fa-star"></i> ${meal.rating}</span>
        </div>
        ${(meal.extras || []).length > 0 || (meal.sides || []).length > 0 ? `
          <div style="margin-top:6px;font-size:11px;color:var(--text-muted);">
            ${(meal.extras || []).length > 0 ? `<span><i class="fas fa-plus-circle"></i> ${meal.extras.length} extras</span>` : ''}
            ${(meal.sides || []).length > 0 ? `<span style="margin-left:8px"><i class="fas fa-leaf"></i> ${meal.sides.length} sides</span>` : ''}
          </div>
        ` : ''}
      </div>
    </div>
  `).join('');

  const emptyMessage = meals.length > 0
    ? ''
    : pageLoading
      ? '<p class="meal-load-message" role="status">Loading meals...</p>'
      : pageLoadError
        ? '<p class="meal-load-message" role="alert">Could not load meals. Please try again.</p>'
        : hasMoreServerMeals
          ? '<p class="meal-load-message" role="status">Looking for meals...</p>'
          : '<p class="meal-load-message" role="status">No meals found.</p>';
  const scrollSentinel = needsScrollSentinel
    ? '<div class="meal-scroll-sentinel" aria-hidden="true"></div>'
    : '';
  const loadingSpinner = pageLoading
    ? '<div class="meal-loading-spinner" role="status" aria-label="Loading more meals"></div>'
    : '';

  container.innerHTML = `${mealCards}${emptyMessage}${loadingSpinner}${scrollSentinel}`;
}

async function loadNextMealsPage() {
  if (pageLoading || !hasMoreServerMeals) return;
  const hadNoLoadedMeals = getLoadedMeals().length === 0;
  pageLoading = true;
  pageLoadError = false;
  renderMenu();

  try {
    const page = await getMealsPage(pageCursor);
    serverMeals.push(...page.meals);
    pageCursor = page.cursor;
    hasMoreServerMeals = page.hasMore;
    cacheMealsPage(page.meals);
  } catch (error) {
    pageLoadError = true;
    console.error('Could not load another meals page from Firestore.', error);
    if (hadNoLoadedMeals) showToast('Could not load meals. Please check your connection and try again.');
  } finally {
    pageLoading = false;
    renderMenu();
    hidePageLoader();
    if (pendingAutoLoad) {
      pendingAutoLoad = false;
      loadMoreMeals();
    }
  }
}

function loadMoreMeals() {
  const meals = getFilteredMeals();
  const hasCachedMore = visibleMealCount < meals.length;

  if (pageLoading) {
    pendingAutoLoad = true;
    return;
  }

  if (pageLoadError) pageLoadError = false;

  if (hasCachedMore) visibleMealCount += MEALS_PAGE_SIZE;
  else if (hasMoreServerMeals) visibleMealCount += MEALS_PAGE_SIZE;
  renderMenu();
  if (hasMoreServerMeals) void loadNextMealsPage();
}

function loadIfNearEnd() {
  const sentinel = document.querySelector('#menuMeals .meal-scroll-sentinel');
  if (!sentinel) {
    scrollLoadArmed = true;
    return;
  }
  const bounds = sentinel.getBoundingClientRect();
  const isNearEnd = bounds.top <= window.innerHeight + 160 && bounds.bottom >= 0;
  if (!isNearEnd) {
    scrollLoadArmed = true;
    return;
  }
  if (scrollLoadArmed) {
    scrollLoadArmed = false;
    loadMoreMeals();
  }
}

function handleScroll() {
  window.requestAnimationFrame(loadIfNearEnd);
}

function openMealModal(mealId) {
  const meal = getMealsCached().find(m => m.id === mealId);
  if (!meal) return;
  selectedExtras[mealId] = [];
  selectedSides[mealId] = [];
  
  let extrasHtml = '';
  if ((meal.extras || []).length > 0) {
    extrasHtml = `
      <div style="margin:14px 0 8px;">
        <h4 style="font-size:14px;margin-bottom:8px;"><i class="fas fa-plus-circle"></i> Additional Orders (Extras)</h4>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${meal.extras.map((extra, idx) => `
            <label style="display:flex;align-items:center;gap:6px;padding:8px 12px;background:#f8f9fa;border-radius:8px;cursor:pointer;font-size:13px;">
              <input type="checkbox" onchange="toggleExtra('${mealId}', ${idx}, this.checked)">
              <span>${extra.name} <strong style="color:var(--primary)">+N${extra.price.toLocaleString()}</strong></span>
            </label>
          `).join('')}
        </div>
      </div>`;
  }
  
  let sidesHtml = '';
  if ((meal.sides || []).length > 0) {
    sidesHtml = `
      <div style="margin:14px 0 8px;">
        <h4 style="font-size:14px;margin-bottom:8px;"><i class="fas fa-leaf"></i> Portion / Side Items</h4>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${meal.sides.map((side, idx) => `
            <label style="display:flex;align-items:center;gap:6px;padding:8px 12px;background:#f8f9fa;border-radius:8px;cursor:pointer;font-size:13px;">
              <input type="checkbox" onchange="toggleSide('${mealId}', ${idx}, this.checked)">
              <span>${side.name} <strong style="color:var(--primary)">+N${side.price.toLocaleString()}</strong></span>
            </label>
          `).join('')}
        </div>
      </div>`;
  }
  
  const modal = document.createElement('div');
  modal.id = 'mealModal';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);display:flex;align-items:center;justify-content:center;z-index:1000;padding:16px;';
  modal.innerHTML = `
    <div style="background:#fff;border-radius:16px;max-width:420px;width:90%;max-height:85vh;overflow-y:auto;padding:20px;position:relative;">
      <button onclick="closeMealModal()" style="position:absolute;top:12px;right:12px;background:none;border:none;font-size:20px;cursor:pointer;color:#999;"><i class="fas fa-times"></i></button>
      <img src="${meal.image}" style="width:100%;height:200px;object-fit:cover;border-radius:12px;margin-bottom:12px;" alt="${meal.name}">
      <h3 style="font-size:20px;margin-bottom:4px;">${meal.name}</h3>
      <p style="color:var(--text-muted);font-size:13px;margin-bottom:8px;">${meal.desc}</p>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
        <span style="font-size:22px;font-weight:700;color:var(--primary);">N${meal.price.toLocaleString()} <small>/ ${meal.priceUnit === 'portion' ? 'portion' : 'item'}</small></span>
        <span style="font-size:13px;color:#ffc107;"><i class="fas fa-star"></i> ${meal.rating}</span>
      </div>
      ${extrasHtml}
      ${sidesHtml}
      <button onclick="addMealToCart('${mealId}')" style="width:100%;margin-top:16px;padding:14px;background:var(--primary);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer;">
        <i class="fas fa-shopping-cart"></i> Add to Cart
      </button>
    </div>`;
  document.body.appendChild(modal);
  document.body.style.overflow = 'hidden';
}

function closeMealModal() {
  const modal = document.getElementById('mealModal');
  if (modal) { modal.remove(); document.body.style.overflow = ''; }
}

function toggleExtra(mealId, idx, checked) {
  const meal = getMealsCached().find(m => m.id === mealId);
  if (!meal || !meal.extras[idx]) return;
  if (checked) selectedExtras[mealId].push(meal.extras[idx]);
  else selectedExtras[mealId] = selectedExtras[mealId].filter(e => e.name !== meal.extras[idx].name);
}

function toggleSide(mealId, idx, checked) {
  const meal = getMealsCached().find(m => m.id === mealId);
  if (!meal || !meal.sides[idx]) return;
  if (checked) selectedSides[mealId].push(meal.sides[idx]);
  else selectedSides[mealId] = selectedSides[mealId].filter(s => s.name !== meal.sides[idx].name);
}

function addMealToCart(mealId) {
  addToCart(mealId, selectedExtras[mealId] || [], selectedSides[mealId] || []);
  closeMealModal();
}

function filterMenu() {
  visibleMealCount = MEALS_PAGE_SIZE;
  scrollLoadArmed = true;
  renderMenu();
}

document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const cat = urlParams.get('cat') || 'all';
  window.setCategory = setCategory;
  window.filterMenu = filterMenu;
  window.openMealModal = openMealModal;
  window.closeMealModal = closeMealModal;
  window.toggleExtra = toggleExtra;
  window.toggleSide = toggleSide;
  window.addMealToCart = addMealToCart;
  window.addToCart = addToCart;
  window.addEventListener('scroll', handleScroll, { passive: true });

  const hasCachedMeals = getMealsCached().length > 0;
  if (hasCachedMeals) {
    setCategory(cat);
  } else {
    document.getElementById('menuMeals').innerHTML =
      '<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:40px;" role="status">Loading meals...</p>';
  }
  hidePageLoader();
  void loadNextMealsPage();
});