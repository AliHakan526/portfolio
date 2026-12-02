const gallery = document.querySelector('#hobby-gallery');
const controls = [];

for (const card of gallery.querySelectorAll('.hobby-card')) {
  const button = card.querySelector('.hobby-toggle');
  const caption = card.querySelector('figcaption');
  const name = caption.querySelector('strong').textContent;
  let pinned = false;

  function setOpen(open) {
    card.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('span').textContent = `${open ? 'Hide' : 'Show'} ${name} description`;
    caption.hidden = !open;
  }
  function close() {
    pinned = false;
    setOpen(false);
  }
  function reveal() {
    controls.forEach(control => { if (control.card !== card) control.close(); });
    setOpen(true);
  }
  controls.push({ card, close });
  button.hidden = false;
  setOpen(false);

  // Native button activation supports touch, Enter, and Space.
  button.addEventListener('click', () => {
    const open = button.getAttribute('aria-expanded') !== 'true';
    pinned = open;
    if (open) reveal();
    else setOpen(false);
  });
  button.addEventListener('focus', () => {
    if (button.matches(':focus-visible')) reveal();
  });
  button.addEventListener('blur', () => { if (!pinned) setOpen(false); });
  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') reveal();
  });
  card.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !pinned && !button.matches(':focus-visible')) setOpen(false);
  });
}

document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.hobby-card')) controls.forEach(control => control.close());
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') controls.forEach(control => control.close());
});
