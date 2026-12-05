// Collection / search results behaviour: mobile filters toggle, sort select, load more.
(() => {
  if (window.jlStoreInit) return;
  window.jlStoreInit = true;
  const L = Object.assign({ filters: 'Filters', hideFilters: 'Hide filters', loading: 'Loading…', showing: 'Showing [shown] of [total] products' }, window.jlStrings || {});

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-jl-filters-toggle]');
    if (toggle) {
      const panel = document.getElementById(toggle.getAttribute('aria-controls'));
      if (!panel) return;
      const open = !panel.classList.contains('is-open');
      panel.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      const label = toggle.querySelector('[data-jl-filters-label]');
      if (label) label.textContent = open ? L.hideFilters : L.filters;
      return;
    }

    const close = event.target.closest('[data-jl-filters-close]');
    if (close) {
      const panel = close.closest('[data-jl-filters]');
      panel?.classList.remove('is-open');
      const button = document.querySelector(`[aria-controls="${panel?.id}"]`);
      if (button) {
        button.setAttribute('aria-expanded', 'false');
        const label = button.querySelector('[data-jl-filters-label]');
        if (label) label.textContent = L.filters;
        button.focus();
      }
      return;
    }

    const more = event.target.closest('[data-jl-more]');
    if (more) {
      event.preventDefault();
      loadMore(more);
    }
  });

  document.addEventListener('change', (event) => {
    const sort = event.target.closest('[data-jl-sort]');
    if (!sort) return;
    const url = new URL(window.location.href);
    url.searchParams.set('sort_by', sort.value);
    url.searchParams.delete('page');
    window.location.href = url.toString();
  });

  async function loadMore(button) {
    if (button.getAttribute('aria-busy') === 'true') return;
    button.setAttribute('aria-busy', 'true');
    const label = button.textContent;
    button.textContent = L.loading;
    try {
      const response = await fetch(button.href);
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const grid = button.closest('section').querySelector('[data-jl-grid]');
      const nextGrid = doc.querySelector('[data-jl-grid]');
      if (!grid || !nextGrid) throw new Error('No grid');
      grid.append(...Array.from(nextGrid.children));

      const total = Number(button.dataset.total) || grid.children.length;
      const shown = grid.children.length;
      const section = button.closest('section');
      const shownLabel = section.querySelector('[data-jl-shown]');
      if (shownLabel) shownLabel.textContent = L.showing.replace('[shown]', shown).replace('[total]', total);
      const bar = section.querySelector('[data-jl-bar]');
      if (bar) bar.style.width = `${Math.round((shown / total) * 100)}%`;

      const nextButton = doc.querySelector('[data-jl-more]');
      if (nextButton) {
        button.href = nextButton.href;
        button.textContent = label;
        button.removeAttribute('aria-busy');
      } else {
        button.remove();
      }
    } catch (error) {
      window.location.href = button.href;
    }
  }
})();
