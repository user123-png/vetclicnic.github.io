/* "Tyoplyy Hvostik" veterinary clinic. Vanilla script, no libraries.
   Each numbered block owns one feature of the page. */
'use strict';

/* ---------- 0. Browser storage helpers ----------
   localStorage can throw in private mode; the site then simply forgets data. */
function readRaw(key)     { try { return localStorage.getItem(key); } catch (e) { return null; } }
function writeRaw(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* storage unavailable */ } }
function removeKey(key)   { try { localStorage.removeItem(key); } catch (e) { /* storage unavailable */ } }
function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch (e) { return fallback; }
}
function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ } }
const today = () => new Date().toISOString().slice(0, 10);

/* ---------- 1. Mobile menu ---------- */
const nav = document.querySelector('#nav');
const burger = document.querySelector('#burger');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
}
burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ---------- 2. Species tabs ---------- */
const tabs = document.querySelectorAll('.tab');
const serviceCards = document.querySelectorAll('#panel-services .card');
function showSpecies(species) {
  tabs.forEach(tab => {
    const on = tab.dataset.species === species;
    tab.classList.toggle('is-active', on);
    tab.setAttribute('aria-selected', String(on));
  });
  // data-for holds the audience: "dog", "cat" or "dog cat"
  serviceCards.forEach(card => { card.hidden = !card.dataset.for.split(' ').includes(species); });
}
tabs.forEach(tab => tab.addEventListener('click', () => showSpecies(tab.dataset.species)));
showSpecies('dog');   // dogs are shown on first load

/* ---------- 3. Price list: search and categories ---------- */
const priceRows = document.querySelectorAll('#price-table tbody tr');
const searchInput = document.querySelector('#price-search');
const chips = document.querySelectorAll('.chip');
const priceEmpty = document.querySelector('#price-empty');
let category = 'all';
function filterPrice() {
  const query = searchInput.value.trim().toLowerCase();
  let shown = 0;
  priceRows.forEach(row => {
    const okCategory = category === 'all' || row.dataset.cat === category;
    const okText = row.textContent.toLowerCase().includes(query);
    row.hidden = !(okCategory && okText);
    if (!row.hidden) shown++;
  });
  priceEmpty.hidden = shown > 0;
}
chips.forEach(chip => chip.addEventListener('click', () => {
  category = chip.dataset.cat;
  chips.forEach(c => c.classList.toggle('is-active', c === chip));
  filterPrice();
}));
searchInput.addEventListener('input', filterPrice);

/* ---------- 4. Dialogs ---------- */
const booking = document.querySelector('#booking');
const privacy = document.querySelector('#privacy');
const contactDialog = document.querySelector('#contact');
document.addEventListener('click', e => {
  const open = e.target.closest('[data-open-booking]');
  if (open) { booking.showModal(); return; }
  const priv = e.target.closest('[data-open-privacy]');
  if (priv) { e.preventDefault(); privacy.showModal(); return; }
  const close = e.target.closest('[data-close]');
  if (close) { close.closest('dialog').close(); }
});
// Click on the backdrop closes the dialog
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
});
document.querySelector('#bk-date').min = today();   // no booking for a past date

/* Messenger links open a small dialog with the name and the value */
document.querySelectorAll('[data-contact]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    document.querySelector('#contact-title').textContent = link.dataset.contact;
    document.querySelector('#contact-value').textContent = link.dataset.value;
    const button = document.querySelector('#contact-link');
    button.hidden = !link.dataset.button;
    button.href = link.getAttribute('href');
    button.textContent = link.dataset.button || '';
    contactDialog.showModal();
  });
});

/* ---------- 5. Form validation ---------- */
function getError(input) {
  const value = input.value.trim();
  if (input.type === 'checkbox') return input.checked ? '' : 'Нужно согласие';
  if (!value) return 'Заполните поле';
  if (input.type === 'tel' && value.replace(/\D/g, '').length < 10) return 'Введите телефон полностью';
  if (input.minLength > 0 && value.length < input.minLength) return `Минимум ${input.minLength} символов`;
  return '';
}
function validate(form) {
  let ok = true;
  form.querySelectorAll('input, select, textarea').forEach(input => {
    const message = getError(input);
    const field = input.closest('.field');
    field.classList.toggle('has-error', message !== '');
    field.querySelector('.error').textContent = message;
    if (message) ok = false;
  });
  return ok;
}
function setupForm(form, onSuccess) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate(form)) return;
    const success = form.querySelector('.success');
    if (onSuccess) onSuccess();
    form.reset();
    success.hidden = false;
    setTimeout(() => { success.hidden = true; }, 5000);
  });
}
setupForm(document.querySelector('#booking-form'), () => setTimeout(() => booking.close(), 1800));
setupForm(document.querySelector('#callback-form'));

/* ---------- 6. Reviews: stored locally, own ones can be deleted ---------- */
const reviewsList = document.querySelector('#reviews-list');
const reviewsEmpty = document.querySelector('#reviews-empty');
const reviewForm = document.querySelector('#review-form');
let reviews = readJSON('reviews', []);
// Reviews saved before ids existed get an index so they can be deleted too
reviews.forEach((review, i) => { if (review.id === undefined) review.id = i; });

// The list lives in the visitor's browser, so every review in it is their own
function showReview(review) {
  const box = document.createElement('article');
  box.className = 'review';
  // textContent inserts plain text, so submitted markup cannot run on the page
  box.innerHTML = '<strong></strong><p></p>';
  box.querySelector('strong').textContent = review.name;
  box.querySelector('p').textContent = review.text;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'review__delete';
  remove.textContent = 'Удалить';
  remove.dataset.id = review.id;
  box.append(remove);
  reviewsList.append(box);
  reviewsEmpty.hidden = true;
}
reviews.forEach(showReview);

// Delete by id: update the array, the storage and the page
reviewsList.addEventListener('click', e => {
  const button = e.target.closest('.review__delete');
  if (!button) return;
  const id = Number(button.dataset.id);
  reviews = reviews.filter(review => review.id !== id);
  writeJSON('reviews', reviews);
  button.closest('.review').remove();
  reviewsEmpty.hidden = reviews.length > 0;   // bring the placeholder back when empty
});

reviewForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!validate(reviewForm)) return;
  const review = {
    id: Date.now(),   // timestamp works as a unique id
    name: reviewForm.querySelector('#rv-name').value.trim(),
    text: reviewForm.querySelector('#rv-text').value.trim()
  };
  reviews.push(review);
  writeJSON('reviews', reviews);
  showReview(review);
  reviewForm.reset();
});

/* ---------- 7. Cookie notice ---------- */
const cookie = document.querySelector('#cookie');
cookie.hidden = readRaw('cookieOk') === 'yes';
document.querySelector('#cookie-ok').addEventListener('click', () => {
  writeRaw('cookieOk', 'yes');
  cookie.hidden = true;
});

/* ---------- 8. Reveal blocks on scroll ----------
   The js class enables hiding only when the script runs: without it the page stays visible. */
if ('IntersectionObserver' in window) {
  document.documentElement.classList.add('js');
  const reveals = document.querySelectorAll('.section h2, .card, .promo, .doctor, .steps li, .article, .faq, .review');
  const watcher = new IntersectionObserver(items => {
    items.forEach(item => {
      if (item.isIntersecting) { item.target.classList.add('is-in'); watcher.unobserve(item.target); }
    });
  }, { threshold: 0.1 });
  reveals.forEach(el => { el.classList.add('reveal'); watcher.observe(el); });
}

/* ---------- 9. My pet ---------- */
const petForm = document.querySelector('#pet-form');
const petCard = document.querySelector('#pet-card');
const petDate = document.querySelector('#pt-date');
petDate.max = today();   // a vaccination cannot be in the future

/* Faces are constants; user text never goes into markup */
const CAT_ART = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="pet-art__head" d="M14 46 V19 L25 27 Q32 25 39 27 L50 19 V46 Q50 55 32 55 Q14 55 14 46 Z"/><ellipse class="pet-art__dark" cx="25" cy="37" rx="3" ry="4"/><ellipse class="pet-art__dark" cx="39" cy="37" rx="3" ry="4"/><path class="pet-art__dark" d="M29.5 43.5 H34.5 L32 46.5 Z"/><path class="pet-art__line" d="M32 46.5 V48.5 M32 48.5 Q29.5 51 27.5 49.5 M32 48.5 Q34.5 51 36.5 49.5" fill="none" stroke-width="1.4" stroke-linecap="round"/><path class="pet-art__line" d="M8 40 L18 42 M8 47 L18 45 M56 40 L46 42 M56 47 L46 45" fill="none" stroke-width="2" stroke-linecap="round"/></svg>';
const DOG_ART = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="pet-art__ear" d="M13 18 Q4 34 13 48 Q21 48 22 36 L21 18 Z"/><path class="pet-art__ear" d="M51 18 Q60 34 51 48 Q43 48 42 36 L43 18 Z"/><rect class="pet-art__head" x="17" y="12" width="30" height="40" rx="15"/><ellipse class="pet-art__snout" cx="32" cy="42" rx="9.5" ry="7.5"/><circle class="pet-art__dark" cx="25" cy="30" r="2.8"/><circle class="pet-art__dark" cx="39" cy="30" r="2.8"/><ellipse class="pet-art__dark" cx="32" cy="38" rx="4.2" ry="3"/><path class="pet-art__line" d="M32 41 V45 M32 45 Q29 48 26.5 46.5 M32 45 Q35 48 37.5 46.5" fill="none" stroke-width="1.5" stroke-linecap="round"/></svg>';
const PET_EMPTY = '<p class="empty">Здесь появится карточка вашего питомца.</p>';

function showPet(pet) {
  const done = new Date(pet.date);
  const next = new Date(done);
  next.setFullYear(done.getFullYear() + 1);   // booster is due in one year
  const days = Math.ceil((next - new Date()) / 86400000);
  let status = 'ok', text = `Осталось дней: ${days}`;
  if (days < 0)        { status = 'late'; text = 'Пора на прививку: срок прошёл'; }
  else if (days <= 30) { status = 'soon'; text = `Скоро: осталось дней — ${days}`; }

  petCard.innerHTML =
    '<div class="pet__head"><span class="avatar avatar--pet"></span><div><h3></h3><p></p></div></div>' +
    '<p class="pet__next">Следующая прививка: <strong></strong></p>' +
    '<p class="pet__status"></p>' +
    '<div class="pet__buttons"><button class="btn btn--accent" type="button" data-open-booking>Записаться</button>' +
    '<button class="link" type="button" id="pet-clear">Удалить данные</button></div>';

  petCard.querySelector('.avatar').innerHTML = pet.species === 'Кошка' ? CAT_ART : DOG_ART;
  petCard.querySelector('h3').textContent = pet.name;
  petCard.querySelector('.pet__head p').textContent =
    `${pet.species} · последняя прививка ${done.toLocaleDateString('ru-RU')}`;
  petCard.querySelector('.pet__next strong').textContent = next.toLocaleDateString('ru-RU');
  const badge = petCard.querySelector('.pet__status');
  badge.textContent = text;
  badge.className = 'pet__status pet__status--' + status;

  petCard.querySelector('#pet-clear').addEventListener('click', () => {
    removeKey('pet');
    petCard.innerHTML = PET_EMPTY;
  });
}
const savedPet = readJSON('pet', null);
if (savedPet) showPet(savedPet);
petForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!validate(petForm)) return;
  const pet = {
    name: petForm.querySelector('#pt-name').value.trim(),
    species: petForm.querySelector('#pt-species').value,
    date: petDate.value
  };
  writeJSON('pet', pet);
  showPet(pet);
  petForm.reset();
});

/* ---------- 10. Light and dark theme ---------- */
const root = document.documentElement;
const themeButton = document.querySelector('#theme-toggle');
function setTheme(name, remember) {
  root.dataset.theme = name;
  themeButton.setAttribute('aria-pressed', String(name === 'dark'));
  if (remember) writeRaw('theme', name);
}
// The theme is already applied in <head> before paint; here we only sync the button
setTheme(root.dataset.theme === 'dark' ? 'dark' : 'light', false);
themeButton.addEventListener('click', () => {
  root.classList.add('theme-fade');
  setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
  setTimeout(() => root.classList.remove('theme-fade'), 600);
});

/* ---------- 11. Highlight the current section in the menu ---------- */
const navLinks = Array.from(nav.querySelectorAll('a[href^="#"]'));
const watched = navLinks
  .map(link => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);
if ('IntersectionObserver' in window && watched.length) {
  const spy = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link =>
        link.classList.toggle('is-current', link.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  watched.forEach(section => spy.observe(section));
}

/* ---------- 12. Doctor photos ----------
   If img/doctors/N.jpg exists it replaces the initials circle, otherwise initials stay. */
document.querySelectorAll('.doctor[data-photo]').forEach(card => {
  const probe = new Image();
  probe.onload = () => {
    const img = document.createElement('img');
    img.className = 'doctor__photo';
    img.src = card.dataset.photo;
    img.alt = card.querySelector('h3').textContent;
    img.loading = 'lazy';
    img.width = 96; img.height = 96;
    card.replaceChild(img, card.querySelector('.avatar'));
  };
  probe.src = card.dataset.photo;
});