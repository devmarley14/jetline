// "Pair it with" upsell in the cart drawer: add the item and re-render the drawer in place.
if (!window.jlCartDrawerUpsell) {
  window.jlCartDrawerUpsell = true;

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-jl-upsell]');
    if (!button || button.disabled) return;

    const drawer = document.querySelector('cart-drawer');
    button.disabled = true;
    try {
      const response = await fetch(`${window.routes?.cart_add_url || '/cart/add'}.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          items: [{ id: Number(button.dataset.jlUpsell), quantity: 1 }],
          sections: drawer ? drawer.getSectionsToRender().map((section) => section.id) : [],
          sections_url: window.location.pathname,
        }),
      });
      const state = await response.json();
      if (!response.ok) throw new Error(state.description || 'Error');
      if (window.location.pathname === (window.routes?.cart_url || '/cart')) {
        window.location.reload();
      } else if (drawer && state.sections) {
        drawer.renderContents(state);
      } else {
        window.location.href = window.routes?.cart_url || '/cart';
      }
    } catch (error) {
      button.disabled = false;
      const errors = document.getElementById('CartDrawer-CartErrors');
      if (errors) errors.textContent = error.message;
    }
  });
}
