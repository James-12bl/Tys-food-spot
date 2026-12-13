import {
  MEALS_PAGE_SIZE,
  getMealsPage,
  getMealsCached,
  cacheMealsPage,
  addToCart,
  showToast
} from './main.js?v=20261213f';

function toggleSideMenu() {
  document.getElementById('sideMenu').classList.toggle('open');
}

let serverMeals = [];
let pageCursor = null;
let hasMoreServerMeals = true;
let pageLoading = false;
let pageLoadError = false;
let visibleMealCount = MEALS_PAGE_SIZE;
let searchTerm = '';
let scrollLoadArmed = true;
let pendingAutoLoad = false;

function getLoadedMeals() {
  const mealsById = new Map(getMealsCached().map(meal => [meal.id, meal]));
  serverMeals.forEach(meal => mealsById.set(meal.id, meal));
  return [...mealsById.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function getFilteredPopularMeals() {
  return getLoadedMeals().filter(meal =>
    meal.popular && meal.name.toLowerCase().includes(searchTerm)
  );
}

function renderPopularMeals() {
  const container = document.getElementById('popularMeals');
  const meals = getFilteredPopularMeals();
  const visibleMeals = meals.slice(0, visibleMealCount);
  const hasCachedMore = visibleMealCount < meals.length;
  const needsScrollSentinel = hasCachedMore || hasMoreServerMeals || pageLoadError;

  const mealCards = visibleMeals.map(meal => `
    <div class="meal-card">
      <div class="meal-img-wrap">
        <img src="${meal.image}" alt="${meal.name}" loading="lazy">
        <span class="meal-badge"><i class="fas fa-star"></i> Popular</span>
        <button class="add-btn" onclick="window.addToCart('${meal.id}')"><i class="fas fa-plus"></i></button>
      </div>
      <div class="meal-info">
        <h3 class="meal-name">${meal.name}</h3>
        <p class="meal-desc">${meal.desc}</p>
        <div class="meal-footer">
          <span class="meal-price">N${meal.price.toLocaleString()} <small>/ ${meal.priceUnit === 'portion' ? 'portion' : 'item'}</small></span>
          <span class="meal-rating"><i class="fas fa-star"></i> ${meal.rating}</span>
        </div>
      </div>
    </div>
  `).join('');

  const emptyMessage = meals.length > 0
    ? ''
    : pageLoading
      ? '<p class="meal-load-message" role="status">Loading popular meals...</p>'
      : pageLoadError
        ? '<p class="meal-load-message" role="alert">Could not load meals. Please try again.</p>'
        : hasMoreServerMeals
          ? '<p class="meal-load-message" role="status">Looking for popular meals...</p>'
          : '<p class="meal-load-message" role="status">No popular meals found.</p>';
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
  renderPopularMeals();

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
    renderPopularMeals();
    document.getElementById('popularMealsLoader')?.classList.add('is-hidden');
    if (pendingAutoLoad) {
      pendingAutoLoad = false;
      loadMoreMeals();
    }
  }
}

function loadMoreMeals() {
  const meals = getFilteredPopularMeals();
  const hasCachedMore = visibleMealCount < meals.length;

  if (pageLoading) {
    pendingAutoLoad = true;
    return;
  }

  if (pageLoadError) pageLoadError = false;

  if (hasCachedMore) visibleMealCount += MEALS_PAGE_SIZE;
  else if (hasMoreServerMeals) visibleMealCount += MEALS_PAGE_SIZE;
  renderPopularMeals();
  if (hasMoreServerMeals) void loadNextMealsPage();
}

function loadIfNearEnd() {
  const sentinel = document.querySelector('#popularMeals .meal-scroll-sentinel');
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

function searchMeals() {
  searchTerm = document.getElementById('searchInput').value.trim().toLowerCase();
  visibleMealCount = MEALS_PAGE_SIZE;
  scrollLoadArmed = true;
  renderPopularMeals();
}

document.addEventListener('DOMContentLoaded', async () => {
  window.toggleSideMenu = toggleSideMenu;
  window.addToCart = addToCart;
  window.searchMeals = searchMeals;
  window.addEventListener('scroll', handleScroll, { passive: true });

  const hasCachedMeals = getMealsCached().length > 0;
  if (hasCachedMeals) {
    renderPopularMeals();
  } else {
    document.getElementById('popularMeals').innerHTML =
      '<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:24px;" role="status">Loading popular meals...</p>';
  }
  if (hasCachedMeals) document.getElementById('popularMealsLoader')?.classList.add('is-hidden');
  void loadNextMealsPage();
});