// Quick add from product cards: single-variant products add straight away, others open a
// variant picker dialog. Adds via AJAX, refreshes the cart drawer and bubble without opening it.
(() => {
  if (window.jlQuickAdd) return;
  window.jlQuickAdd = true;

  const ADDED_MS = 2200;
  const L = Object.assign({ addToCart: 'Add to cart', adding: 'Adding…', added: 'Added ✓', soldOut: 'Sold out', unavailable: 'Unavailable', viewDetails: 'View full details →', quantity: 'Quantity' }, window.jlStrings || {});
  const cache = new Map();
  let dialog;
  let state;

  const money = (cents) => {
    const currency = window.Shopify?.currency?.active || 'USD';
    return new Intl.NumberFormat(document.documentElement.lang || undefined, { style: 'currency', currency }).format(
      cents / 100
    );
  };

  const escapeHtml = (text) => {
    const div = document.createElement('div');
    div.textContent = text ?? '';
    return div.innerHTML;
  };

  async function addToCart(variantId, quantity) {
    const drawer = document.querySelector('cart-drawer');
    const sections = drawer ? drawer.getSectionsToRender().map((s) => s.id) : ['cart-icon-bubble'];
    const response = await fetch(`${window.routes?.cart_add_url || '/cart/add'}.js`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items: [{ id: Number(variantId), quantity }], sections, sections_url: window.location.pathname }),
    });
    const data = await response.json();
    if (!response.ok || data.status) throw new Error(data.description || data.message || 'Could not add to cart');
    refreshCart(data.sections || {});
    document.dispatchEvent(new CustomEvent('jl:cart:added', { detail: data }));
    return data;
  }

  // Swap in fresh cart drawer + bubble markup without opening the drawer.
  function refreshCart(sections) {
    const parse = (html, selector) => new DOMParser().parseFromString(html, 'text/html').querySelector(selector);
    if (sections['cart-drawer']) {
      const next = parse(sections['cart-drawer'], '#CartDrawer');
      const current = document.querySelector('#CartDrawer');
      if (next && current) {
        current.innerHTML = next.innerHTML;
        const drawer = document.querySelector('cart-drawer');
        drawer?.classList.remove('is-empty');
        drawer?.querySelector('#CartDrawer-Overlay')?.addEventListener('click', () => drawer.close());
      }
    }
    if (sections['cart-icon-bubble']) {
      const next = parse(sections['cart-icon-bubble'], '.shopify-section');
      const current = document.getElementById('cart-icon-bubble');
      if (next && current) current.innerHTML = next.innerHTML;
    }
    if (window.location.pathname === (window.routes?.cart_url || '/cart')) window.location.reload();
  }

  function flash(button, text, ms = ADDED_MS) {
    const label = button.querySelector('[data-jl-add-text]') || button;
    const original = button.dataset.jlLabel || label.textContent;
    button.dataset.jlLabel = original;
    label.textContent = text;
    button.classList.add('is-added');
    clearTimeout(button._jlTimer);
    button._jlTimer = setTimeout(() => {
      label.textContent = original;
      button.classList.remove('is-added');
    }, ms);
  }

  async function getProduct(handle) {
    if (cache.has(handle)) return cache.get(handle);
    const response = await fetch(`${window.Shopify?.routes?.root || '/'}products/${handle}.js`);
    if (!response.ok) throw new Error('Product not found');
    const product = await response.json();
    cache.set(handle, product);
    return product;
  }

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'jl jl-qa';
    dialog.setAttribute('aria-labelledby', 'JlQaTitle');
    dialog.innerHTML = `
      <div class="jl-qa__box">
        <button type="button" class="jl-qa__close" data-jl-qa-close aria-label="Close">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
        <div class="jl-qa__media"><img class="jl-qa__img" alt="" data-jl-qa-img></div>
        <div class="jl-qa__body">
          <p class="jl-qa__eyebrow" data-jl-qa-type></p>
          <h2 class="jl-qa__title" id="JlQaTitle" data-jl-qa-title></h2>
          <p class="jl-qa__price" data-jl-qa-price></p>
          <div class="jl-qa__options" data-jl-qa-options></div>
          <div class="jl-qa__row">
            <div class="jl-qa__qty">
              <button type="button" data-jl-qa-step="-1" aria-label="Decrease quantity">−</button>
              <label class="visually-hidden" for="JlQaQty">${escapeHtml(L.quantity)}</label>
              <input id="JlQaQty" type="number" min="1" value="1" inputmode="numeric" data-jl-qa-qty>
              <button type="button" data-jl-qa-step="1" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="jl-btn jl-qa__add" data-jl-qa-add><span data-jl-add-text>${escapeHtml(L.addToCart)}</span></button>
          </div>
          <p class="jl-qa__error" role="alert" data-jl-qa-error hidden></p>
          <a class="jl-qa__link" data-jl-qa-link href="#">${escapeHtml(L.viewDetails)}</a>
        </div>
      </div>`;
    document.body.appendChild(dialog);

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.closest('[data-jl-qa-close]')) dialog.close();
      const step = event.target.closest('[data-jl-qa-step]');
      if (step) {
        const input = dialog.querySelector('[data-jl-qa-qty]');
        input.value = Math.max(1, (parseInt(input.value, 10) || 1) + Number(step.dataset.jlQaStep));
      }
      const chip = event.target.closest('[data-jl-qa-value]');
      if (chip && !chip.disabled) {
        const index = Number(chip.dataset.jlQaIndex);
        state.selected[index] = chip.dataset.jlQaValue;
        // Keep later options on a combination that exists, preferring available variants.
        if (!currentVariant() || !currentVariant().available) {
          const fits = (v) => v.options.every((val, i) => i > index || val === state.selected[i]);
          const next = state.product.variants.find((v) => v.available && fits(v)) || state.product.variants.find(fits);
          if (next) state.selected = next.options.slice();
        }
        renderOptions();
      }
      if (event.target.closest('[data-jl-qa-add]')) submitDialog();
    });
    dialog.addEventListener('close', () => state?.trigger?.focus());
    return dialog;
  }

  function currentVariant() {
    return state.product.variants.find((v) => v.options.every((value, i) => value === state.selected[i]));
  }

  function renderOptions() {
    const { product, selected } = state;
    const container = dialog.querySelector('[data-jl-qa-options]');
    container.innerHTML = product.options
      .map((option, index) => {
        const name = typeof option === 'string' ? option : option.name;
        const values = typeof option === 'string' ? [...new Set(product.variants.map((v) => v.options[index]))] : option.values;
        const chips = values
          .map((value) => {
            const prefix = (v) => v.options[index] === value && v.options.every((val, i) => i >= index || val === selected[i]);
            const match = product.variants.some(prefix);
            const available = product.variants.some((v) => v.available && prefix(v));
            const active = selected[index] === value;
            return `<button type="button" class="jl-qa__chip${active ? ' is-active' : ''}${available ? '' : ' is-unavailable'}" aria-pressed="${active}" data-jl-qa-index="${index}" data-jl-qa-value="${escapeHtml(value)}"${match ? '' : ' disabled'}>${escapeHtml(value)}</button>`;
          })
          .join('');
        return `<fieldset class="jl-qa__fieldset"><legend class="jl-qa__legend">${escapeHtml(name)}: <span>${escapeHtml(selected[index] || '')}</span></legend><div class="jl-qa__chips">${chips}</div></fieldset>`;
      })
      .join('');

    const variant = currentVariant();
    const add = dialog.querySelector('[data-jl-qa-add]');
    const label = add.querySelector('[data-jl-add-text]');
    dialog.querySelector('[data-jl-qa-price]').textContent = money(variant ? variant.price : product.price);
    if (!add.classList.contains('is-added')) label.textContent = !variant ? L.unavailable : variant.available ? L.addToCart : L.soldOut;
    add.disabled = !variant || !variant.available;
    const image = variant?.featured_image?.src || product.featured_image;
    if (image) dialog.querySelector('[data-jl-qa-img]').src = `${image}${image.includes('?') ? '&' : '?'}width=900`;
  }

  async function openDialog(handle, trigger) {
    ensureDialog();
    const error = dialog.querySelector('[data-jl-qa-error]');
    error.hidden = true;
    const product = await getProduct(handle);
    const first = product.variants.find((v) => v.available) || product.variants[0];
    state = { product, selected: first.options.slice(), trigger };
    dialog.querySelector('[data-jl-qa-title]').textContent = product.title;
    dialog.querySelector('[data-jl-qa-type]').textContent = product.type || '';
    dialog.querySelector('[data-jl-qa-link]').href = product.url;
    dialog.querySelector('[data-jl-qa-img]').alt = product.title;
    dialog.querySelector('[data-jl-qa-qty]').value = 1;
    const add = dialog.querySelector('[data-jl-qa-add]');
    add.classList.remove('is-added');
    renderOptions();
    if (!dialog.open) dialog.showModal();
  }

  async function submitDialog() {
    const variant = currentVariant();
    const add = dialog.querySelector('[data-jl-qa-add]');
    const error = dialog.querySelector('[data-jl-qa-error]');
    if (!variant || !variant.available || add.getAttribute('aria-busy') === 'true') return;
    add.setAttribute('aria-busy', 'true');
    add.querySelector('[data-jl-add-text]').textContent = L.adding;
    error.hidden = true;
    try {
      const qty = Math.max(1, parseInt(dialog.querySelector('[data-jl-qa-qty]').value, 10) || 1);
      await addToCart(variant.id, qty);
      add.removeAttribute('aria-busy');
      flash(add, L.added);
      if (state.trigger) flash(state.trigger, L.added);
    } catch (e) {
      add.removeAttribute('aria-busy');
      add.querySelector('[data-jl-add-text]').textContent = L.addToCart;
      error.textContent = e.message;
      error.hidden = false;
    }
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-jl-quick-add]');
    if (!button || button.disabled) return;
    event.preventDefault();
    if (button.dataset.jlVariant) {
      if (button.getAttribute('aria-busy') === 'true') return;
      button.setAttribute('aria-busy', 'true');
      const label = button.querySelector('[data-jl-add-text]');
      button.dataset.jlLabel = button.dataset.jlLabel || label.textContent;
      label.textContent = L.adding;
      try {
        await addToCart(button.dataset.jlVariant, 1);
        flash(button, L.added);
      } catch (e) {
        flash(button, e.message, 3000);
      }
      button.removeAttribute('aria-busy');
      return;
    }
    try {
      await openDialog(button.dataset.jlQuickAdd, button);
    } catch (e) {
      window.location.href = `/products/${button.dataset.jlQuickAdd}`;
    }
  });
})();
