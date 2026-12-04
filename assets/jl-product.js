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
      if (this.zoom && this.slides[index]?.dataset.full) this.zoom.href = this.slides[index].dataset.full;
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
