// Cart page: quantity steppers submit the cart form; discount codes apply through /discount/<code>.
(() => {
  const form = document.querySelector('[data-jl-cart-form]');
  if (!form) return;
  let timer;

  const submitUpdate = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      form.classList.add('is-updating');
      form.submit();
    }, 400);
  };

  form.addEventListener('click', (event) => {
    const step = event.target.closest('[data-jl-qty]');
    if (!step) return;
    const input = step.parentElement.querySelector('[data-jl-qty-input]');
    const next = Math.max(0, (parseInt(input.value, 10) || 0) + Number(step.dataset.jlQty));
    input.value = next;
    submitUpdate();
  });

  form.addEventListener('change', (event) => {
    if (event.target.matches('[data-jl-qty-input]')) submitUpdate();
  });

  const codeInput = form.querySelector('[data-jl-discount]');
  const applyCode = () => {
    const code = codeInput?.value.trim();
    if (!code) {
      codeInput?.focus();
      return;
    }
    window.location.href = `/discount/${encodeURIComponent(code)}?redirect=${encodeURIComponent(window.routes?.cart_url || '/cart')}`;
  };
  form.querySelector('[data-jl-discount-apply]')?.addEventListener('click', applyCode);
  codeInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyCode();
    }
  });
})();
