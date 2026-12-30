(() => {
  'use strict';
  const START = new Date('2027-01-01T00:00:00+08:00');
  const STORAGE_KEY = 'little-new-year-progress-v1';
  const BUCKET = 'gift-fragments';
  const TOTAL_DEFAULT = 14;
  let configuredTotal = TOTAL_DEFAULT;
  let gifts = [];
  let currentGift = null;
  let adminPreview = false;
  let previewDay = 0;

  const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  const $ = id => document.getElementById(id);

  function progressGet(){
    try { const v = JSON.parse(localStorage.getItem(STORAGE_KEY)); return Array.isArray(v) ? v.map(Number) : []; }
    catch { return []; }
  }
  function progressSave(v){ localStorage.setItem(STORAGE_KEY, JSON.stringify([...new Set(v)])); }
  function totalDays(){ return Math.max(1, Math.min(60, Number(configuredTotal) || TOTAL_DEFAULT)); }
  function availableDays(){ return Math.max(0, Math.min(totalDays(), Math.floor((Date.now() - START.getTime()) / 86400000) + 1)); }
  function imageUrl(path){ return path ? client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : ''; }
  function setText(id, value){ const el = $(id); if (el) el.textContent = value; }

  async function checkAdminPreview(){
    const params = new URLSearchParams(window.location.search);
    previewDay = Number(params.get('preview')) || 0;
    if (!Number.isInteger(previewDay) || previewDay < 1 || previewDay > 60) return false;
    try {
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError || !sessionData.session) return false;
      const userId = sessionData.session.user.id;
      const { data, error } = await client.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle();
      if (error || !data) return false;
      return true;
    } catch (error) {
      console.warn('Admin preview check failed:', error);
      return false;
    }
  }

  async function loadGifts(){
    const grid = $('giftGrid');
    try {
      adminPreview = await checkAdminPreview();
      const settingsResult = await client.rpc('get_public_settings');
      if (!settingsResult.error && settingsResult.data != null) configuredTotal = Number(settingsResult.data) || TOTAL_DEFAULT;
      const { data, error } = await client.rpc('get_public_gifts');
      if (error) throw error;
      gifts = (data || []).filter(g => g.active !== false).sort((a,b) => Number(a.day) - Number(b.day));
      if (adminPreview) {
        const notice = document.createElement('p');
        notice.className = 'preview-notice';
        notice.textContent = `Режим предварительного просмотра администратора · День ${previewDay}. Прогресс посетительницы не изменится.`;
        grid.parentElement.insertBefore(notice, grid);
      }
      render();
      if (adminPreview) {
        const gift = gifts.find(g => Number(g.day) === previewDay);
        if (gift) openGift(gift);
        else setText('progress', `${progressGet().length} / ${totalDays()} · День ${previewDay} ещё не создан или выключен`);
      }
    } catch(err){
      console.error(err);
      if (grid) grid.innerHTML = '<p class="loading">Не удалось загрузить подарки. Проверь подключение Supabase и SQL-настройки.</p>';
    }
  }

  function render(){
    const grid = $('giftGrid'), done = progressGet(), available = availableDays(), total = totalDays();
    grid.innerHTML = '';
    for (let day = 1; day <= total; day++){
      const gift = gifts.find(g => Number(g.day) === day);
      const completed = done.includes(day);
      const isPreviewTarget = adminPreview && day === previewDay;
      const locked = (day > available || !gift) && !isPreviewTarget;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gift-card' + (completed ? ' completed' : '') + (locked ? ' locked' : '');
      b.disabled = locked;
      const lid = document.createElement('span'); lid.className = 'gift-lid'; lid.setAttribute('aria-hidden', 'true');
      const bow = document.createElement('span'); bow.className = 'gift-bow'; bow.setAttribute('aria-hidden', 'true');
      const icon = document.createElement('span'); icon.className = 'gift-icon'; icon.textContent = completed ? '✓' : locked ? '🔒' : '✦';
      const d = document.createElement('span'); d.className = 'gift-day'; d.textContent = 'День ' + day;
      const s = document.createElement('span'); s.className = 'gift-status';
      s.textContent = isPreviewTarget ? 'Предпросмотр' : completed ? 'Открыт' : locked ? (day > available ? 'Скоро' : 'Готовится') : 'Ждёт тебя';
      b.append(lid, bow, icon, d, s);
      if (!locked && gift) b.addEventListener('click', () => {
        if (b.classList.contains('opening')) return;
        b.classList.add('opening');
        window.setTimeout(() => {
          b.classList.remove('opening');
          openGift(gift);
        }, 560);
      });
      grid.appendChild(b);
    }
    setText('progress', `${done.length} / ${total}`);
    if (done.length >= total && total > 0 && !adminPreview) showFinal();
  }

  function openGift(gift){
    currentGift = gift;
    setText('modalKicker', `ДЕНЬ ${gift.day} · МАЛЕНЬКАЯ ЗАГАДКА`);
    setText('modalTitle', 'Твой сюрприз');
    setText('riddleText', gift.riddle || 'Загадка скоро появится.');
    $('answerInput').value = '';
    $('answerFeedback').textContent = adminPreview ? 'Предпросмотр: правильный ответ не изменит прогресс.' : '';
    $('revealedBlock').classList.add('hidden');
    $('answerInput').disabled = false;
    $('answerButton').disabled = false;
    $('answerButton').textContent = 'Проверить ответ';
    if (progressGet().includes(Number(gift.day)) && !adminPreview) reveal(gift);
    $('giftModal').classList.remove('hidden');
  }

  async function checkAnswer(event){
    event.preventDefault();
    if (!currentGift) return;
    const answer = $('answerInput').value.trim();
    if (!answer) return;
    const button = $('answerButton');
    button.disabled = true;
    button.textContent = 'Проверяем…';
    $('answerFeedback').textContent = '';
    try {
      const { data, error } = await client.rpc('check_gift_answer', { p_day: Number(currentGift.day), p_answer: answer });
      if (error) throw error;
      const correct = data === true || data?.correct === true || data?.[0]?.correct === true;
      if (correct){
        if (!adminPreview){ const p = progressGet(); p.push(Number(currentGift.day)); progressSave(p); }
        $('answerFeedback').textContent = adminPreview ? 'Ответ верный! Предпросмотр не изменил прогресс. ✨' : 'Правильно! ✨';
        reveal(currentGift);
        if (!adminPreview) render();
      } else {
        $('answerFeedback').textContent = 'Почти! Попробуй ещё раз ❤️';
      }
    } catch(err){
      console.error(err);
      $('answerFeedback').textContent = 'Не удалось проверить ответ. Попробуй немного позже.';
    } finally {
      button.disabled = false;
      button.textContent = 'Проверить ответ';
    }
  }

  function reveal(gift){
    $('revealedBlock').classList.remove('hidden');
    const img = $('fragmentImage'), url = imageUrl(gift.image_path);
    if (url){ img.src = url; img.classList.remove('hidden'); }
    else { img.removeAttribute('src'); img.classList.add('hidden'); }
    if (!adminPreview){ $('answerInput').disabled = true; $('answerButton').disabled = true; $('answerButton').textContent = 'Уже открыто'; }
  }

  function showFinal(){
    const gallery = $('finalGallery'); gallery.innerHTML = '';
    gifts.filter(g => g.image_path).sort((a,b) => Number(a.day) - Number(b.day)).forEach(g => {
      const img = document.createElement('img'); img.src = imageUrl(g.image_path); img.alt = 'Сюрприз ' + g.day; gallery.append(img);
    });
    $('finalScreen').classList.remove('hidden');
  }

  $('answerForm').addEventListener('submit', checkAnswer);
  $('closeModal').addEventListener('click', () => $('giftModal').classList.add('hidden'));
  $('giftModal').addEventListener('click', e => { if (e.target === $('giftModal')) $('giftModal').classList.add('hidden'); });
  loadGifts();
})();
