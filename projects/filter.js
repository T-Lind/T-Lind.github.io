// The unfiltered gallery and every project URL also work without JavaScript.
(() => {
  const filters = document.querySelector('.project-filters');
  const cards = document.querySelectorAll('#gallery > a');
  const count = filters.querySelector('output');

  function select(category) {
    let shown = 0;
    for (const card of cards) {
      card.hidden = category !== 'all' && card.dataset.category !== category;
      if (!card.hidden) shown++;
    }
    for (const button of filters.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === category));
    }
    count.textContent = shown + (shown === 1 ? ' project' : ' projects');
  }

  filters.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    select(button.value);
    const url = new URL(location.href);
    if (button.value === 'all') url.searchParams.delete('category');
    else url.searchParams.set('category', button.value);
    history.replaceState(null, '', url);
  });
  const category = new URLSearchParams(location.search).get('category');
  select(Array.from(cards).some(card => card.dataset.category === category) ? category : 'all');
  filters.hidden = false;
})();
