import { getMeals, getMealsCached, addToCart, showToast } from './main.js?v=20261213e';

function toggleSideMenu() {
  document.getElementById('sideMenu').classList.toggle('open');
}

async function renderPopularMeals() {
  const meals = getMealsCached().length > 0 ? getMealsCached() : await getMeals();
  const popular = meals.filter(m => m.popular);
  const container = document.getElementById('popularMeals');
  container.innerHTML = popular.map(meal => `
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
}

function searchMeals() {
  const query = document.getElementById('searchInput').value.toLowerCase();
  const meals = getMealsCached().filter(m => m.popular && m.name.toLowerCase().includes(query));
  const container = document.getElementById('popularMeals');
  if (query === '') { renderPopularMeals(); return; }
  container.innerHTML = meals.map(meal => `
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
}

document.addEventListener('DOMContentLoaded', async () => {
  window.toggleSideMenu = toggleSideMenu;
  window.addToCart = addToCart;

  const hasCachedMeals = getMealsCached().length > 0;
  if (hasCachedMeals) {
    await renderPopularMeals();
  } else {
    document.getElementById('popularMeals').innerHTML =
      '<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:24px;" role="status">Loading popular meals...</p>';
  }
  document.getElementById('popularMealsLoader')?.classList.add('is-hidden');
  const slowLoadTimer = hasCachedMeals ? null : window.setTimeout(() => {
    if (!getMealsCached().length) {
      document.getElementById('popularMeals').innerHTML =
        '<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:24px;" role="status">Popular meals are taking longer than expected. Check your connection.</p>';
    }
  }, 4500);

  try {
    await getMeals();
    await renderPopularMeals();
  } catch (error) {
    console.error('Could not refresh meals from Firestore.', error);
    if (!hasCachedMeals) {
      document.getElementById('popularMeals').innerHTML =
        '<p style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:24px;" role="alert">Could not load meals. Please try again.</p>';
      showToast('Could not load meals. Please check your connection and try again.');
    }
  } finally {
    if (slowLoadTimer !== null) window.clearTimeout(slowLoadTimer);
    document.getElementById('popularMealsLoader')?.classList.add('is-hidden');
  }
});