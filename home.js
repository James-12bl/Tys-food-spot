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
let hasScrolled = window.scrollY > 0;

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
  const needsLoadButton = hasCachedMore || hasMoreServerMeals || pageLoadError;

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
  const loadButton = needsLoadButton
    ? `<button class="meal-load-trigger" type="button" ${pageLoading ? 'disabled' : ''}>
        ${pageLoading ? 'Loading more meals...' : pageLoadError ? 'Tap to retry loading' : 'Scroll for more meals'}
      </button>`
    : '';

  container.innerHTML = `${mealCards}${emptyMessage}${loadButton}`;
  container.querySelector('.meal-load-trigger')?.addEventListener('click', () => loadMoreMeals(true));

  if (hasScrolled) window.requestAnimationFrame(loadIfNearEnd);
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
  }
}

function loadMoreMeals(retry = false) {
  if (pageLoading) return;
  const meals = getFilteredPopularMeals();
  const hasCachedMore = visibleMealCount < meals.length;

  if (pageLoadError && !retry) {
    if (hasCachedMore) {
      visibleMealCount += MEALS_PAGE_SIZE;
      renderPopularMeals();
    }
    return;
  }
  if (retry) pageLoadError = false;

  if (hasCachedMore) visibleMealCount += MEALS_PAGE_SIZE;
  else if (hasMoreServerMeals) visibleMealCount += MEALS_PAGE_SIZE;
  renderPopularMeals();
  if (hasMoreServerMeals) void loadNextMealsPage();
}

function loadIfNearEnd() {
  const button = document.querySelector('#popularMeals .meal-load-trigger');
  if (!button) return;
  const bounds = button.getBoundingClientRect();
  if (bounds.top <= window.innerHeight + 160 && bounds.bottom >= 0) loadMoreMeals();
}

function handleScroll() {
  hasScrolled = true;
  loadIfNearEnd();
}

function searchMeals() {
  searchTerm = document.getElementById('searchInput').value.trim().toLowerCase();
  visibleMealCount = MEALS_PAGE_SIZE;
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