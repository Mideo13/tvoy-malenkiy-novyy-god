(() => {
  'use strict';

  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );

  const $ = id => document.getElementById(id);
  const BUCKET = 'gift-fragments';

  let user = null;
  let records = [];

  async function isAdmin(id) {
    const { data, error } = await client
      .from('admin_users')
      .select('user_id')
      .eq('user_id', id)
      .maybeSingle();

    if (error) throw error;
    return !!data;
  }

  async function login(e) {
    e.preventDefault();
    $('loginMessage').textContent = 'Входим…';

    const { data, error } = await client.auth.signInWithPassword({
      email: $('email').value.trim(),
      password: $('password').value
    });

    if (error) {
      $('loginMessage').textContent = 'Ошибка входа: ' + error.message;
      return;
    }

    user = data.user;

    try {
      if (!(await isAdmin(user.id))) {
        await client.auth.signOut();
        $('loginMessage').textContent =
          'У этого аккаунта нет прав администратора.';
        return;
      }

      $('loginPanel').classList.add('hidden');
      $('editorPanel').classList.remove('hidden');

      await loadRecords();
    } catch (err) {
      $('loginMessage').textContent =
        'Не удалось проверить права: ' + err.message;
    }
  }

  async function loadRecords() {
    const { data, error } = await client
      .from('gifts')
      .select('day,title,riddle,answer,image_path,active')
      .order('day');

    if (error) {
      $('adminMessage').textContent =
        'Ошибка загрузки: ' + error.message;
      return;
    }

    records = data || [];

    const setting = await client.rpc('get_public_settings');

    if (!setting.error && setting.data != null) {
      $('totalDays').value = setting.data;
    }

    renderEditor();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function normalizeAnswer(value) {
    return String(value)
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  }

  function renderEditor() {
    const root = $('giftList');
    root.innerHTML = '';

    for (let day = 1; day <= 60; day++) {
      const gift = records.find(
        item => Number(item.day) === day
      ) || {
        day,
        title: '',
        riddle: '',
        answer: '',
        image_path: '',
        active: false
      };

      const section = document.createElement('section');
      section.className = 'gift-edit';

      section.innerHTML = `
        <h3>День ${day}</h3>

        <div class="row">
          <label>
            Внутреннее название
            <input data-field="title"
              value="${escapeHtml(gift.title || '')}">
          </label>

          <label>
            Ответ
            <input data-field="answer"
              value="${escapeHtml(gift.answer || '')}">
          </label>
        </div>

        <label>
          Загадка
          <textarea data-field="riddle">${escapeHtml(gift.riddle || '')}</textarea>
        </label>

        <label>
          Фото-фрагмент
          <input data-field="photo" type="file" accept="image/*">
        </label>

        <img
          class="preview ${gift.image_path ? '' : 'hidden'}"
          alt="Загруженное фото"
          ${gift.image_path
            ? `src="${client.storage.from(BUCKET).getPublicUrl(gift.image_path).data.publicUrl}"`
            : ''}
        >

        <label>
          <input
            data-field="active"
            type="checkbox"
            ${gift.active ? 'checked' : ''}
            style="display:inline;width:auto"
          >
          Активно
        </label>

        <button type="button" data-save>
          Сохранить день ${day}
        </button>

        <button type="button" data-preview>
          Предпросмотр дня ${day}
        </button>

        <div data-preview-panel hidden
          style="margin-top:15px;padding:15px;border:1px solid #596078;border-radius:12px;background:#111522">

          <h3>Предпросмотр дня ${day}</h3>

          <p data-preview-riddle></p>

          <label>
            Проверить ответ
            <input data-preview-answer
              type="text"
              placeholder="Введи ответ на загадку">
          </label>

          <button type="button" data-check-answer>
            Проверить ответ
          </button>

          <p data-preview-result></p>

          <img data-preview-image
            alt="Фрагмент подарка"
            style="display:none;max-width:100%;max-height:300px;object-fit:contain;border-radius:10px">

          <button type="button" data-close-preview>
            Закрыть предпросмотр
          </button>
        </div>
      `;

      section.querySelector('[data-save]')
        .addEventListener('click', () => saveGift(section, day, gift));

      setupPreview(section, day, gift);

      root.appendChild(section);
    }
  }

  function setupPreview(section, day, gift) {
    const panel = section.querySelector('[data-preview-panel]');
    const openButton = section.querySelector('[data-preview]');
    const closeButton = section.querySelector('[data-close-preview]');
    const checkButton = section.querySelector('[data-check-answer]');

    const riddle = section.querySelector('[data-preview-riddle]');
    const answerInput = section.querySelector('[data-preview-answer]');
    const result = section.querySelector('[data-preview-result]');
    const image = section.querySelector('[data-preview-image]');

    openButton.addEventListener('click', () => {
      const get = field =>
        section.querySelector(`[data-field="${field}"]`);

      riddle.textContent = get('riddle').value.trim()
        || 'Загадка пока не заполнена.';

      answerInput.value = '';
      result.textContent = '';
      image.style.display = 'none';
      image.removeAttribute('src');

      panel.hidden = false;
      panel.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
    });

    closeButton.addEventListener('click', () => {
      panel.hidden = true;
    });

    checkButton.addEventListener('click', () => {
      const get = field =>
        section.querySelector(`[data-field="${field}"]`);

      const correct = normalizeAnswer(get('answer').value);
      const entered = normalizeAnswer(answerInput.value);

      result.textContent = '';
      image.style.display = 'none';

      if (!correct) {
        result.textContent = 'Сначала укажи правильный ответ в настройках.';
        return;
      }

      if (!entered) {
        result.textContent = 'Введи ответ.';
        return;
      }

      if (entered !== correct) {
        result.textContent = 'Пока неправильный ответ. Попробуй ещё раз.';
        return;
      }

      result.textContent = 'Правильно! Вот фрагмент подарка 🎁';

      const file = get('photo').files[0];

      if (file) {
        image.src = URL.createObjectURL(file);
        image.style.display = 'block';
      } else if (gift.image_path) {
        image.src = client.storage
          .from(BUCKET)
          .getPublicUrl(gift.image_path).data.publicUrl;

        image.style.display = 'block';
      } else {
        result.textContent += ' Фото пока не загружено.';
      }
    });
  }

  async function saveGift(section, day, oldGift) {
    $('adminMessage').textContent =
      'Сохраняем день ' + day + '…';

    const get = field =>
      section.querySelector(`[data-field="${field}"]`);

    let path = oldGift.image_path || '';
    const file = get('photo').files[0];

    try {
      if (file) {
        const ext = (file.name.split('.').pop() || 'jpg')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '');

        path = `day-${day}-${Date.now()}.${ext}`;

        const { error: uploadError } = await client
          .storage
          .from(BUCKET)
          .upload(path, file, {
            upsert: true,
            contentType: file.type || 'image/jpeg'
          });

        if (uploadError) throw uploadError;

        if (oldGift.image_path) {
          await client.storage
            .from(BUCKET)
            .remove([oldGift.image_path]);
        }
      }

      const row = {
        day,
        title: get('title').value.trim(),
        riddle: get('riddle').value.trim(),
        answer: get('answer').value.trim(),
        image_path: path || null,
        active: get('active').checked
      };

      const { error } = await client
        .from('gifts')
        .upsert(row, { onConflict: 'day' });

      if (error) throw error;

      $('adminMessage').textContent =
        'День ' + day + ' сохранён.';

      await loadRecords();

    } catch (err) {
      console.error(err);
      $('adminMessage').textContent =
        'Ошибка: ' + err.message;
    }
  }

  $('loginForm').addEventListener('submit', login);

  $('logoutButton').addEventListener('click', async () => {
    await client.auth.signOut();
    user = null;

    $('editorPanel').classList.add('hidden');
    $('loginPanel').classList.remove('hidden');
  });

  $('saveSettings').addEventListener('click', async () => {
    const days = Math.max(
      1,
      Math.min(60, Number($('totalDays').value) || 14)
    );

    $('totalDays').value = days;

    const { error } = await client
      .from('site_settings')
      .upsert(
        { id: 1, total_days: days },
        { onConflict: 'id' }
      );

    $('adminMessage').textContent = error
      ? 'Не удалось сохранить настройку: ' + error.message
      : 'Количество дней сохранено для всех посетителей.';
  });

  client.auth.getSession().then(async ({ data }) => {
    if (data.session) {
      user = data.session.user;

      try {
        if (await isAdmin(user.id)) {
          $('loginPanel').classList.add('hidden');
          $('editorPanel').classList.remove('hidden');
          await loadRecords();
        }
      } catch (error) {
        console.error(error);
      }
    }
  });

})();
