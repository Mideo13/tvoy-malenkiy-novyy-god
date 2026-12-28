const START = new Date('2027-01-01T00:00:00+08:00');
const TOTAL = 14;
const STORAGE_KEY = 'little-new-year-progress';

const supabaseClient = window.supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_ANON_KEY
);

function getProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveProgress(progress) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

function getAvailableDays() {
  const elapsed = Math.floor((Date.now() - START.getTime()) / 86400000) + 1;
  return Math.max(0, Math.min(TOTAL, elapsed));
}

async function loadGifts() {
  const grid = document.getElementById('giftGrid');
  grid.innerHTML = '<p>Загружаем подарки...</p>';

  const { data, error } = await supabaseClient
    .from('public_gifts')
    .select('day, title, riddle, image_path, active')
    .eq('active', true)
    .order('day');

  if (error) {
  grid.innerHTML = `
    <p style="color:#ff9999">
      Ошибка загрузки:<br>
      ${error.message}
    </p>
  `;
  console.error(error);
  return;
}

  renderGifts(data || []);
}

function renderGifts(gifts) {
  const grid = document.getElementById('giftGrid');
  const progress = getProgress();
  const available = getAvailableDays();

  grid.innerHTML = '';

  for (let day = 1; day <= TOTAL; day++) {
    const gift = gifts.find(item => Number(item.day) === day);
    const done = progress.includes(day);
    const locked = day > available || !gift;

    const card = document.createElement('button');
    card.className = 'gift-card' +
      (done ? ' completed' : '') +
      (locked ? ' locked' : '');

    card.disabled = locked;

    card.innerHTML = `
      <span class="gift-icon">${done ? '✓' : locked ? '🔒' : '🎁'}</span>
      <span class="gift-day">День ${day}</span>
      <span class="gift-status">${done ? 'Открыт' : locked ? 'Скоро' : 'Ждёт тебя'}</span>
    `;

    if (!locked) {
      card.addEventListener('click', () => openGift(gift));
    }

    grid.appendChild(card);
  }

  document.getElementById('progress').textContent =
    `${progress.length} / ${TOTAL}`;
}

function openGift(gift) {
  alert('Загадка дня ' + gift.day + ' появится здесь на следующем этапе.');
}

loadGifts();
