if (!customElements.get('jl-carousel')) {
  class JlCarousel extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('[data-jl-track]');
      if (!this.track) return;
      this.items = Array.from(this.track.children);
      this.prevButton = this.querySelector('[data-jl-prev]');
      this.nextButton = this.querySelector('[data-jl-next]');
      this.bar = this.querySelector('[data-jl-bar]');
      this.label = this.querySelector('[data-jl-label]');

      this.onScroll = this.onScroll.bind(this);
      this.prevButton?.addEventListener('click', () => this.go(-1));
      this.nextButton?.addEventListener('click', () => this.go(1));
      this.track.addEventListener('scroll', this.onScroll, { passive: true });
      this.resizeObserver = new ResizeObserver(() => this.update());
      this.resizeObserver.observe(this.track);
      this.update();
    }

    disconnectedCallback() {
      this.resizeObserver?.disconnect();
      this.track?.removeEventListener('scroll', this.onScroll);
    }

    step() {
      if (this.items.length < 2) return this.track.clientWidth;
      return this.items[1].offsetLeft - this.items[0].offsetLeft;
    }

    perView() {
      const step = this.step();
      if (!step) return 1;
      return Math.max(1, Math.round((this.track.clientWidth + 1) / step));
    }

    index() {
      const step = this.step();
      if (!step) return 0;
      return Math.round(this.track.scrollLeft / step);
    }

    go(direction) {
      const max = Math.max(0, this.items.length - this.perView());
      const target = Math.min(max, Math.max(0, this.index() + direction));
      this.track.scrollTo({ left: target * this.step(), behavior: 'smooth' });
    }

    onScroll() {
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = null;
        this.update();
      });
    }

    update() {
      const total = this.items.length;
      const perView = Math.min(total, this.perView());
      const maxScroll = this.track.scrollWidth - this.track.clientWidth;
      const atStart = this.track.scrollLeft <= 2;
      const atEnd = this.track.scrollLeft >= maxScroll - 2;
      const index = atEnd ? total - perView : this.index();

      if (this.prevButton) this.prevButton.disabled = atStart;
      if (this.nextButton) this.nextButton.disabled = atEnd;
      this.toggleAttribute('data-static', maxScroll <= 2);

      if (this.bar) {
        const width = (perView / total) * 100;
        this.bar.style.width = `${width}%`;
        this.bar.style.left = `${(index / total) * 100}%`;
      }

      if (this.label) {
        const pad = (n) => String(n).padStart(2, '0');
        const first = index + 1;
        const last = index + perView;
        this.label.textContent =
          perView > 1 ? `${pad(first)}–${pad(last)} / ${pad(total)}` : `${pad(first)} / ${pad(total)}`;
      }
    }
  }

  customElements.define('jl-carousel', JlCarousel);
}
