if (!customElements.get('jl-gallery')) {
  class JlGallery extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('[data-jl-track]');
      if (!this.track) return;
      this.slides = Array.from(this.track.children);
      this.thumbs = Array.from(this.querySelectorAll('[data-jl-thumb]'));
      this.prevButton = this.querySelector('[data-jl-prev]');
      this.nextButton = this.querySelector('[data-jl-next]');
      this.label = this.querySelector('[data-jl-label]');
      this.zoom = this.querySelector('[data-jl-zoom]');
      this.zoom?.addEventListener('click', () => this.openLightbox(this.current));
      this.slides.forEach((slide, i) => {
        const img = slide.querySelector('img');
        if (!img) return;
        img.style.cursor = 'zoom-in';
        img.addEventListener('click', () => this.openLightbox(i));
      });

      this.prevButton?.addEventListener('click', () => this.goTo(this.current - 1));
      this.nextButton?.addEventListener('click', () => this.goTo(this.current + 1));
      this.thumbs.forEach((thumb) =>
        thumb.addEventListener('click', () => this.goTo(Number(thumb.dataset.jlThumb)))
      );
      this.track.addEventListener(
        'scroll',
        () => {
          if (this.frame) return;
          this.frame = requestAnimationFrame(() => {
            this.frame = null;
            this.sync();
          });
        },
        { passive: true }
      );
      this.current = 0;
      this.sync();
    }

    goTo(index) {
      const target = Math.min(this.slides.length - 1, Math.max(0, index));
      this.track.scrollTo({ left: target * this.track.clientWidth, behavior: 'smooth' });
      this.setCurrent(target);
    }

    // Full-screen gallery popup with every product image (no navigation away from the page).
    openLightbox(start = 0) {
      const L = Object.assign({ close: 'Close', prev: 'Previous image', next: 'Next image', zoom: 'Image gallery' }, window.jlStrings || {});
      const images = this.slides
        .map((slide) => ({ src: slide.dataset.full, alt: slide.querySelector('img')?.alt || '' }))
        .filter((img) => img.src);
      if (!images.length) return;
      const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
      const lb = document.createElement('dialog');
      lb.className = 'jl jl-lb';
      lb.setAttribute('aria-label', L.zoom);
      lb.innerHTML = `
        <div class="jl-lb__top">
          <span class="jl-lb__counter" aria-live="polite" data-lb-counter></span>
          <button type="button" class="jl-lb__close" data-lb-close aria-label="${esc(L.close)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
        <div class="jl-lb__stage">
          <button type="button" class="jl-lb__nav jl-lb__nav--prev" data-lb-prev aria-label="${esc(L.prev)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>
          </button>
          <ul class="jl-lb__track jl-track" data-lb-track>
            ${images.map((img) => `<li class="jl-lb__slide"><img src="${esc(img.src)}" alt="${esc(img.alt)}" loading="lazy" class="jl-lb__img"></li>`).join('')}
          </ul>
          <button type="button" class="jl-lb__nav jl-lb__nav--next" data-lb-next aria-label="${esc(L.next)}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
          </button>
        </div>
        ${images.length > 1 ? `<div class="jl-lb__thumbs jl-noscroll">${images.map((img, i) => `<button type="button" class="jl-lb__thumb" data-lb-thumb="${i}" aria-label="${i + 1} / ${images.length}"><img src="${esc(img.src.replace(/width=\d+/, 'width=200'))}" alt=""></button>`).join('')}</div>` : ''}`;
      document.body.appendChild(lb);

      const track = lb.querySelector('[data-lb-track]');
      const counter = lb.querySelector('[data-lb-counter]');
      const thumbs = Array.from(lb.querySelectorAll('[data-lb-thumb]'));
      const prev = lb.querySelector('[data-lb-prev]');
      const next = lb.querySelector('[data-lb-next]');
      let index = start;
      const pad = (n) => String(n).padStart(2, '0');
      const update = (i) => {
        index = Math.min(images.length - 1, Math.max(0, i));
        counter.textContent = `${pad(index + 1)} / ${pad(images.length)}`;
        prev.disabled = index === 0;
        next.disabled = index === images.length - 1;
        thumbs.forEach((t, n) => {
          t.setAttribute('aria-current', String(n === index));
          if (n === index) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        });
      };
      const go = (i, smooth = true) => {
        update(i);
        track.scrollTo({ left: index * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
      };
      track.addEventListener('scroll', () => {
        cancelAnimationFrame(lb._raf);
        lb._raf = requestAnimationFrame(() => update(Math.round(track.scrollLeft / (track.clientWidth || 1))));
      }, { passive: true });
      lb.addEventListener('click', (e) => {
        if (e.target.closest('[data-lb-close]')) lb.close();
        else if (e.target.closest('[data-lb-prev]')) go(index - 1);
        else if (e.target.closest('[data-lb-next]')) go(index + 1);
        else if (e.target.closest('[data-lb-thumb]')) go(Number(e.target.closest('[data-lb-thumb]').dataset.lbThumb));
      });
      lb.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
      });
      lb.addEventListener('close', () => {
        this.goTo(index);
        lb.remove();
        this.zoom?.focus();
      });
      lb.showModal();
      requestAnimationFrame(() => go(start, false));
    }

    goToMedia(mediaId) {
      const index = this.slides.findIndex((slide) => slide.dataset.mediaId === String(mediaId));
      if (index > -1) this.goTo(index);
    }

    sync() {
      const width = this.track.clientWidth || 1;
      this.setCurrent(Math.round(this.track.scrollLeft / width));
    }

    setCurrent(index) {
      this.current = index;
      const total = this.slides.length;
      const pad = (n) => String(n).padStart(2, '0');
      if (this.label) this.label.textContent = `${pad(index + 1)} / ${pad(total)}`;
      if (this.prevButton) this.prevButton.disabled = index === 0;
      if (this.nextButton) this.nextButton.disabled = index === total - 1;
      this.thumbs.forEach((thumb, i) => {
        thumb.setAttribute('aria-current', i === index ? 'true' : 'false');
        if (i === index) thumb.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
    }
  }

  customElements.define('jl-gallery', JlGallery);
}

if (!customElements.get('jl-product')) {
  class JlProduct extends HTMLElement {
    connectedCallback() {
      const json = this.querySelector('[data-jl-variants]');
      this.variants = json ? JSON.parse(json.textContent) : [];
      this.selects = Array.from(this.querySelectorAll('[data-jl-option]'));
      this.idInput = this.querySelector('form [name="id"]');
      this.addButton = this.querySelector('form [name="add"]');
      this.addLabel = this.querySelector('[data-jl-add-label]');
      this.price = this.querySelector('[data-jl-price]');
      this.compare = this.querySelector('[data-jl-compare]');
      this.stock = this.querySelector('[data-jl-stock]');
      this.gallery = this.querySelector('jl-gallery');
      this.labels = {
        add: this.addLabel?.textContent.trim() || 'Add to cart',
        soldOut: window.variantStrings?.soldOut || 'Sold out',
        unavailable: window.variantStrings?.unavailable || 'Unavailable',
      };
      if (this.addButton && !this.addButton.disabled) this.labels.add = this.addLabel.textContent.trim();

      this.selects.forEach((select) => select.addEventListener('change', () => this.onChange()));

      this.buyNow = this.querySelector('[data-jl-buy-now]');
      this.buyNow?.addEventListener('click', () => this.onBuyNow());
    }

    onChange() {
      const values = this.selects.map((select) => select.value);
      this.selects.forEach((select) => {
        const output = this.querySelector(`[data-jl-option-value="${select.dataset.jlOption}"]`);
        if (output) output.textContent = select.value;
      });

      const variant = this.variants.find((v) => v.options.every((value, i) => value === values[i]));
      this.render(variant);
    }

    render(variant) {
      if (!variant) {
        this.setButton(false, this.labels.unavailable);
        if (this.stock) this.stock.innerHTML = `<strong>${this.labels.unavailable}</strong>`;
        return;
      }

      if (this.idInput) {
        this.idInput.value = variant.id;
        this.idInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (this.price) this.price.textContent = variant.price;
      if (this.compare) {
        this.compare.hidden = !variant.compare;
        if (variant.compare) this.compare.textContent = variant.compare;
      }
      if (this.stock) {
        this.stock.innerHTML = variant.available
          ? '<strong>In stock</strong> and ready to ship'
          : `<strong>${this.labels.soldOut}</strong>`;
      }
      this.setButton(variant.available, variant.available ? this.labels.add : this.labels.soldOut);

      if (variant.media && this.gallery?.goToMedia) this.gallery.goToMedia(variant.media);

      const url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      window.history.replaceState({}, '', url.toString());
    }

    async onBuyNow() {
      const form = this.querySelector('form[data-type="add-to-cart-form"]');
      if (!form || this.buyNow.disabled) return;
      this.buyNow.disabled = true;
      try {
        const response = await fetch(`${window.routes?.cart_add_url || '/cart/add'}.js`, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(form),
        });
        if (!response.ok) throw new Error((await response.json()).description || 'Error');
        window.location.href = '/checkout';
      } catch (error) {
        const wrapper = this.querySelector('.product-form__error-message-wrapper');
        if (wrapper) {
          wrapper.hidden = false;
          wrapper.querySelector('.product-form__error-message').textContent = error.message;
        }
        this.buyNow.disabled = false;
      }
    }

    setButton(enabled, label) {
      if (!this.addButton) return;
      this.addButton.disabled = !enabled;
      this.addButton.removeAttribute('aria-disabled');
      if (this.addLabel) this.addLabel.textContent = label;
      if (this.buyNow) this.buyNow.disabled = !enabled;
    }
  }

  customElements.define('jl-product', JlProduct);
}
