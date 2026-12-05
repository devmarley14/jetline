// Header search overlay: live product suggestions from Shopify's predictive search API.
if (!customElements.get('jl-search')) {
  class JlSearch extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('[data-jl-search-input]');
      this.grid = this.querySelector('[data-jl-search-grid]');
      this.label = this.querySelector('[data-jl-search-label]');
      this.none = this.querySelector('[data-jl-search-none]');
      this.noneQ = this.querySelector('[data-jl-search-none-q]');
      this.clear = this.querySelector('[data-jl-search-clear]');
      this.allLinks = Array.from(this.querySelectorAll('[data-jl-search-all]'));
      this.initial = this.grid.innerHTML;
      this.initialLabel = this.label.textContent;
      this.cache = new Map();
      this.money = new Intl.NumberFormat(this.dataset.locale || undefined, {
        style: 'currency',
        currency: this.dataset.currency || 'USD',
      });

      this.input.addEventListener('input', () => this.onInput());
      this.clear.addEventListener('click', () => {
        setTimeout(() => {
          this.onInput();
          this.input.focus();
        });
      });
      this.querySelectorAll('[data-jl-search-term]').forEach((chip) =>
        chip.addEventListener('click', (event) => {
          event.preventDefault();
          this.input.value = chip.dataset.jlSearchTerm;
          this.onInput(true);
          this.input.focus();
        })
      );
      if (this.input.value) this.onInput(true);
    }

    onInput(now = false) {
      const q = this.input.value.trim();
      this.clear.hidden = !q;
      const href = q ? `${window.routes?.search_url || '/search'}?q=${encodeURIComponent(q)}&options%5Bprefix%5D=last` : window.routes?.search_url || '/search';
      this.allLinks.forEach((link) => (link.href = href));
      clearTimeout(this.timer);
      if (!q) {
        this.grid.innerHTML = this.initial;
        this.label.textContent = this.initialLabel;
        this.none.hidden = true;
        return;
      }
      this.timer = setTimeout(() => this.search(q), now ? 0 : 250);
    }

    async search(q) {
      try {
        let products = this.cache.get(q);
        if (!products) {
          const url = `${window.routes?.predictive_search_url || '/search/suggest'}.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=8&resources[options][unavailable_products]=last`;
          const response = await fetch(url, { headers: { Accept: 'application/json' } });
          const data = await response.json();
          products = data?.resources?.results?.products || [];
          this.cache.set(q, products);
        }
        if (this.input.value.trim() !== q) return;
        this.render(q, products);
      } catch (error) {
        this.label.textContent = 'Press enter to search';
      }
    }

    render(q, products) {
      const count = products.length;
      const L = Object.assign({ resultsFor: '[count] results for', resultFor: '[count] result for' }, window.jlStrings || {});
      this.label.textContent = count ? `${(count === 1 ? L.resultFor : L.resultsFor).replace('[count]', count)} “${q.toUpperCase()}”` : '';
      this.none.hidden = count > 0;
      this.noneQ.textContent = q;
      this.grid.innerHTML = products
        .map((p) => {
          const img = p.featured_image?.url || p.image;
          const src = img ? `${img}${img.includes('?') ? '&' : '?'}width=500` : '';
          const price = Number(p.price) ? this.money.format(Number(p.price)) : '';
          return `<li><a class="jl-search__card" href="${p.url}">
            <span class="jl-search__card-media">${src ? `<img class="jl-search__card-img" src="${src}" alt="" loading="lazy">` : ''}</span>
            <span class="jl-search__card-copy"><span class="jl-search__card-name">${this.escape(p.title)}</span>${p.type ? `<span class="jl-search__card-sub">${this.escape(p.type)}</span>` : ''}</span>
            <span class="jl-search__card-price">${price}</span></a></li>`;
        })
        .join('');
    }

    escape(text) {
      const div = document.createElement('div');
      div.textContent = text || '';
      return div.innerHTML;
    }
  }

  customElements.define('jl-search', JlSearch);
}
