/* ============================================================
   state.js
   アプリ全体で共有する変数・定数
   他のJSファイルから参照・書き換えて使います。
   ============================================================ */


/* ============================================================
   タスクデータ
   tasks["YYYY-MM-DD"] = [{ id, name, cat, timer, priority, note, link, repeat, done }, ...]
   ============================================================ */
let tasks = {};

/* ============================================================
   固定タスク（設定ページで管理）
   fixedTasks = [{ id, name, cat, timer, priority, note, link,
                   repeat, dows, dom, enabled }, ...]
     repeat : 'daily' | 'weekday' | 'weekend' | 'weekly' | 'monthly'
     dows   : [0,1,2…]  ← weekly のとき選択した曜日
     dom    : 1〜31     ← monthly のとき選択した日
   ============================================================ */
let fixedTasks = [];


/* ============================================================
   カテゴリ定義（ラベル・カラー）
   ============================================================ */
const CAT = {
  stretch:  { label: '🧘 ストレッチ', color: 'var(--cat-stretch)'  },
  exercise: { label: '💪 運動',       color: 'var(--cat-exercise)' },
  work:     { label: '💼 仕事',       color: 'var(--cat-work)'     },
  study:    { label: '📚 勉強',       color: 'var(--cat-study)'    },
  life:     { label: '🏠 生活',       color: 'var(--cat-life)'     },
  other:    { label: '📌 その他',     color: 'var(--cat-other)'    },
};

/* 繰り返しラベル */
const REPEAT_LABEL = {
  none:    '',
  daily:   '毎日',
  weekday: '平日',
  weekend: '週末',
  weekly:  '毎週',
  monthly: '毎月',
};

/* 曜日ラベル */
const DOW_LABEL = ['日','月','火','水','木','金','土'];


/* ============================================================
   音声設定
   ============================================================ */
let voiceOn = true;   // 音声案内 ON/OFF
let vRate   = 1.0;    // 読み上げ速度（0.5〜2.0）


/* ============================================================
   ストレッチセッション状態
   ============================================================ */
let sessionTasks = [];   // 実行するストレッチタスクの配列
let sesIdx       = 0;    // 現在のタスクインデックス
let sesPlaying   = false;
let sesDateKey   = null; // セッション対象の日付キー（"YYYY-MM-DD"）


/* ============================================================
   タイマー状態
   ============================================================ */
let timerInt     = null;   // setInterval の ID
let timerRem     = 0;      // 残り秒数
let timerTotal   = 0;      // 初期秒数（リング計算用）
let timerRunning = false;

/* タイマーリングの円周（r=40 のとき 2πr ≈ 251.3） */
const CIRC = 2 * Math.PI * 40;


/* ============================================================
   タスクモーダル状態
   ============================================================ */
let modalMode     = null;    // 'add' | 'edit'
let modalContext  = null;    // 'today' | 'calendar'
let editingId     = null;    // 編集中タスクの ID
let editingKey    = null;    // 編集中タスクの日付キー
let selectedPri   = 'mid';  // 選択中の優先度
let _modalDateKey = null;    // モーダルで操作する対象日


/* ============================================================
   固定タスクモーダル状態
   ============================================================ */
let fixedEditId      = null;  // null = 新規追加モード
let fixedSelectedPri = 'mid';
let fixedSelDows     = [];    // 選択中の曜日（weekly 用）


/* ============================================================
   カレンダー状態
   ============================================================ */
let calYear   = new Date().getFullYear();
let calMonth  = new Date().getMonth();  // 0-indexed（0=1月）
let calSelKey = null;                   // 選択中の日付キー


/* ============================================================
   リンク確認ダイアログ状態
   ============================================================ */
let _pendingLink = '';  // 確認待ちのURL
/* ============================================================
   utils.js
   日付ユーティリティ・フォーマット関数・ID生成
   ============================================================ */


/* ============================================================
   日付キー生成
   ============================================================ */

/** Date → "YYYY-MM-DD" 文字列に変換 */
function dateKey(d) {
  return d.getFullYear() + '-'
    + String(d.getMonth() + 1).padStart(2, '0') + '-'
    + String(d.getDate()).padStart(2, '0');
}

/** 今日の日付キー */
function todayKey()     { return dateKey(new Date()); }

/** 昨日の日付キー */
function yesterdayKey() {
  const d = new Date(); d.setDate(d.getDate() - 1); return dateKey(d);
}

/** 明日の日付キー */
function tomorrowKey()  {
  const d = new Date(); d.setDate(d.getDate() + 1); return dateKey(d);
}

/** 今日から n 日後（マイナスで過去）の日付キー */
function offsetKey(n) {
  const d = new Date(); d.setDate(d.getDate() + n); return dateKey(d);
}


/* ============================================================
   フォーマット関数
   ============================================================ */

/** "YYYY-MM-DD" → 日本語表示（例：2025年6月15日(日)） */
function fmtDate(key) {
  const d = new Date(key + 'T00:00:00');
  return d.getFullYear() + '年'
    + (d.getMonth() + 1) + '月'
    + d.getDate() + '日('
    + DOW_LABEL[d.getDay()] + ')';
}

/** 秒数 → 表示文字列（例：90 → "1分30秒"、30 → "30秒"） */
function fmtSec(s) {
  if (!s || s <= 0) return '';
  if (s >= 60) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + '分' + (r ? r + '秒' : '');
  }
  return s + '秒';
}

/** HTML属性として安全に使えるよう特殊文字をエスケープ */
function escAttr(s) {
  return (s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}


/* ============================================================
   ユニークID生成
   ============================================================ */

/** 短いランダムID（タスク・固定タスクの識別子） */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
/* ============================================================
   data.js
   データの保存・読み込み・初期化・固定タスク適用
   ============================================================ */


/* ============================================================
   保存・読み込み（localStorage）
   ============================================================ */

/** 全データを localStorage に保存 */
function saveData() {
  localStorage.setItem('flexTask3', JSON.stringify({
    tasks,
    fixedTasks,
    voiceOn,
    vRate,
  }));
}

/** localStorage からデータを読み込む */
function loadData() {
  const s = localStorage.getItem('flexTask3');
  if (!s) { addSampleTasks(); return; }

  try {
    const d = JSON.parse(s);
    tasks      = d.tasks      || {};
    fixedTasks = d.fixedTasks || [];
    voiceOn    = d.voiceOn !== undefined ? d.voiceOn : true;
    vRate      = d.vRate || 1.0;

    // 音声コントロールに読み込んだ値を反映
    document.getElementById('vRate').value = vRate;
    document.getElementById('rateVal').textContent = vRate.toFixed(1);
  } catch(e) {
    // 読み込み失敗時はサンプルデータで初期化
    addSampleTasks();
  }
}


/* ============================================================
   サンプルデータ（初回起動時のみ追加）
   ============================================================ */

function addSampleTasks() {
  const tk  = todayKey();
  const yk  = yesterdayKey();
  const tmk = tomorrowKey();

  tasks = {
    [yk]: [
      { id:uid(), name:'朝のストレッチ',   cat:'stretch',  timer:30, priority:'mid',  note:'首・肩・ハムストリングス', link:'', repeat:'none', done:true  },
      { id:uid(), name:'英語の勉強',        cat:'study',    timer:0,  priority:'high', note:'',                         link:'', repeat:'none', done:true  },
    ],
    [tk]: [
      { id:uid(), name:'首横ストレッチ',    cat:'stretch',  timer:20, priority:'mid',  note:'耳を肩に近づけゆっくり', link:'', repeat:'none', done:false },
      { id:uid(), name:'ハムストリングスS', cat:'stretch',  timer:30, priority:'mid',  note:'膝を伸ばして前傾',       link:'', repeat:'none', done:false },
      { id:uid(), name:'メール確認',        cat:'work',     timer:0,  priority:'high', note:'',                       link:'', repeat:'none', done:false },
    ],
    [tmk]: [
      { id:uid(), name:'股関節ストレッチ',  cat:'stretch',  timer:45, priority:'mid',  note:'鳩のポーズ。左右それぞれ', link:'', repeat:'none', done:false },
      { id:uid(), name:'ミーティング準備', cat:'work',     timer:0,  priority:'high', note:'アジェンダ確認',           link:'', repeat:'none', done:false },
    ],
  };

  // サンプル固定タスク
  fixedTasks = [
    { id:uid(), name:'首横ストレッチ',  cat:'stretch', timer:20, priority:'mid',  note:'耳を肩に近づけゆっくり', link:'', repeat:'daily',   dows:[], dom:null, enabled:true },
    { id:uid(), name:'メールチェック',  cat:'work',    timer:0,  priority:'high', note:'',                       link:'', repeat:'weekday', dows:[], dom:null, enabled:true },
    { id:uid(), name:'週次レビュー',    cat:'work',    timer:0,  priority:'mid',  note:'',                       link:'', repeat:'weekly',  dows:[1],dom:null, enabled:true },
  ];

  saveData();
}


/* ============================================================
   固定タスクの自動適用（起動時・設定保存時）
   ============================================================ */

/** 今日の日付に固定タスクを適用する */
function applyFixedTasks() {
  const tk    = todayKey();
  const today = new Date();
  const dow   = today.getDay();   // 0=日〜6=土
  const dom   = today.getDate();  // 1〜31

  fixedTasks.forEach(ft => {
    if (!ft.enabled) return;  // 無効なテンプレートはスキップ

    // 繰り返し条件を評価
    let match = false;
    if      (ft.repeat === 'daily')   match = true;
    else if (ft.repeat === 'weekday') match = dow >= 1 && dow <= 5;
    else if (ft.repeat === 'weekend') match = dow === 0 || dow === 6;
    else if (ft.repeat === 'weekly')  match = (ft.dows || []).includes(dow);
    else if (ft.repeat === 'monthly') match = ft.dom === dom;

    if (!match) return;

    // 今日分に同じ固定タスクがすでに存在するかチェック
    const already = (tasks[tk] || []).some(t => t._fixedSrc === ft.id);
    if (already) return;

    // タスクを追加（_fixedSrc で固定タスクとの紐付けを保持）
    if (!tasks[tk]) tasks[tk] = [];
    tasks[tk].push({
      id:        uid(),
      name:      ft.name,
      cat:       ft.cat,
      timer:     ft.timer,
      priority:  ft.priority,
      note:      ft.note,
      link:      ft.link || '',
      repeat:    'none',
      done:      false,
      _fixedSrc: ft.id,
    });
  });

  saveData();
}


/* ============================================================
   エクスポート・インポート
   ============================================================ */

/** データを JSON ファイルとして保存 */
function exportData() {
  const blob = new Blob(
    [JSON.stringify({ tasks, fixedTasks, voiceOn, vRate }, null, 2)],
    { type: 'application/json' }
  );
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href = url;
  a.download = `flex-task-${todayKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('保存しました', 'ok');
}

/** ファイル選択ダイアログを開く */
function importData() { document.getElementById('impFile').click(); }

/** ファイル読み込み処理 */
function handleImport(e) {
  const f = e.target.files[0];
  if (!f) return;

  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const d = JSON.parse(ev.target.result);
      if (d.tasks)                 tasks      = d.tasks;
      if (d.fixedTasks)            fixedTasks = d.fixedTasks;
      if (d.voiceOn !== undefined) voiceOn    = d.voiceOn;
      if (d.vRate)                 vRate      = d.vRate;

      document.getElementById('vRate').value         = vRate;
      document.getElementById('rateVal').textContent = vRate.toFixed(1);

      updateVBtn();
      saveData();
      renderHome();
      renderCalendar();
      renderSettings();
      showToast('読み込みました', 'ok');
    } catch {
      showToast('読み込みに失敗しました', 'err');
    }
  };
  reader.readAsText(f);
  e.target.value = '';
}
/* ============================================================
   home.js
   ホームページの描画・タスクカード・
   タスク操作（完了/削除）・リンク確認ダイアログ・
   タスク追加/編集モーダル
   ============================================================ */


/* ============================================================
   ページ切り替え
   ============================================================ */

function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + page).classList.remove('hidden');
  document.getElementById('nav-' + page).classList.add('active');
  if (page === 'calendar') { renderCalendar(); if (calSelKey) renderCalDetail(calSelKey); }
  if (page === 'settings') renderSettings();
}


/* ============================================================
   ホームページ描画
   ============================================================ */

/** ホーム全体を再描画 */
function renderHome() {
  renderTodayBar();
  renderTodayList();
  renderNeighbor();
}

/** 今日バーの日付と進捗を更新 */
function renderTodayBar() {
  const list  = tasks[todayKey()] || [];
  const done  = list.filter(t => t.done).length;
  const total = list.length;
  const pct   = total > 0 ? (done / total * 100) : 0;
  document.getElementById('todayProgressBar').style.width  = pct + '%';
  document.getElementById('todayProgressText').textContent = done + ' / ' + total;
}

/** 今日のタスク一覧を描画 */
function renderTodayList() {
  const list = tasks[todayKey()] || [];
  const el   = document.getElementById('todayList');

  // ストレッチタスクが未完了であればセッション開始ボタンと音声バーを表示
  const hasStretch = list.some(t => t.cat === 'stretch' && !t.done);
  document.getElementById('stretchSessionBtn').style.display = hasStretch ? 'inline-flex' : 'none';
  document.getElementById('voiceStrip').style.display        = hasStretch ? 'flex'        : 'none';

  if (!list.length) {
    el.innerHTML = `<div class="empty">
      <div class="empty-icon">✅</div>
      <p>今日のタスクがありません<br>＋追加ボタンで追加できます</p>
    </div>`;
    return;
  }

  el.innerHTML = '';
  // 優先度順（high → mid → low）に並べる
  const order = { high: 0, mid: 1, low: 2 };
  [...list]
    .sort((a, b) => (order[a.priority] || 1) - (order[b.priority] || 1))
    .forEach(t => el.appendChild(mkTaskCard(t, todayKey())));
}

/** 昨日・明日のプレビューを描画 */
function renderNeighbor() {
  const yk  = yesterdayKey();
  const tmk = tomorrowKey();
  const yd  = new Date(yk  + 'T00:00:00');
  const td  = new Date(tmk + 'T00:00:00');

  document.getElementById('yesterdayLabel').textContent =
    (yd.getMonth() + 1) + '月' + yd.getDate() + '日（昨日）';
  document.getElementById('tomorrowLabel').textContent  =
    (td.getMonth() + 1) + '月' + td.getDate() + '日（明日）';

  renderNeighborList('yesterdayList', 'yesterdayCount', yk);
  renderNeighborList('tomorrowList',  'tomorrowCount',  tmk);
}

/** 昨日または明日のミニリストを描画（最大5件） */
function renderNeighborList(listId, countId, key) {
  const list = tasks[key] || [];
  document.getElementById(countId).textContent = list.length ? list.length + '件' : '';
  const el = document.getElementById(listId);

  if (!list.length) {
    el.innerHTML = `<div class="empty" style="min-height:28px"><p>タスクなし</p></div>`;
    return;
  }

  el.innerHTML = '';
  list.slice(0, 5).forEach(t => {
    const cfg = CAT[t.cat] || CAT.other;
    const row = document.createElement('div');
    row.className = 'mini-task' + (t.done ? ' done' : '');
    row.innerHTML = `
      <span class="mini-dot" style="background:${cfg.color}"></span>
      <span class="mini-name">${t.name}</span>
      ${t.timer > 0 ? `<span class="mini-timer">⏱${fmtSec(t.timer)}</span>` : ''}`;
    el.appendChild(row);
  });

  if (list.length > 5) {
    const m = document.createElement('div');
    m.className = 'mini-task';
    m.style.cssText = 'color:var(--mu);font-size:0.68rem;padding-left:5px';
    m.textContent = `…他 ${list.length - 5} 件`;
    el.appendChild(m);
  }
}

/** 昨日・明日のカードから、カレンダーのその日付へジャンプ */
function jumpToDate(offset) {
  const key = offsetKey(offset);
  const d   = new Date(key + 'T00:00:00');
  calYear   = d.getFullYear();
  calMonth  = d.getMonth();
  calSelKey = key;
  showPage('calendar');
  renderCalendarHeader();
  renderCalendar();
  renderCalDetail(key);
}


/* ============================================================
   タスクカード生成
   ============================================================ */

/** タスク1件のカード要素を生成して返す */
function mkTaskCard(t, key) {
  const cfg  = CAT[t.cat] || CAT.other;
  const card = document.createElement('div');
  card.className   = 'task-card' + (t.done ? ' done' : '') + (t.link ? ' has-link' : '');
  card.dataset.pri = t.priority || 'mid';

  // リンクがある場合：カード全体タップで確認ダイアログを開く
  if (t.link) {
    card.onclick = (e) => askOpenLink(e, t.link);
  }

  // リンクアイコン（URLがある場合のみ右上に表示）
  const linkIndicator = t.link ? `<span class="link-indicator">🔗</span>` : '';

  card.innerHTML = `
    ${linkIndicator}
    <div class="task-check" onclick="stopAndToggle(event,'${key}','${t.id}')">${t.done ? '✓' : ''}</div>
    <div class="task-info">
      <div class="task-name">${t.name}</div>
      <div class="task-meta">
        <span class="cat-tag" style="color:${cfg.color};border:1px solid ${cfg.color}44">${cfg.label}</span>
        ${t.timer > 0 ? `<span class="timer-tag">⏱ ${fmtSec(t.timer)}</span>` : ''}
      </div>
      ${t.note ? `<div class="task-note">${t.note}</div>` : ''}
    </div>
    <div class="task-actions">
      <button class="task-act-btn"     onclick="stopAndEdit(event,'${key}','${t.id}')">✎</button>
      <button class="task-act-btn del" onclick="stopAndDelete(event,'${key}','${t.id}')">✕</button>
    </div>`;
  return card;
}

// カードへのイベント伝播を止めてから完了トグル
function stopAndToggle(e, key, id) { e.stopPropagation(); toggleDone(key, id); }

// カードへのイベント伝播を止めてから編集モーダルを開く
function stopAndEdit(e, key, id)   { e.stopPropagation(); openEditModal(key, id); }

// カードへのイベント伝播を止めてから削除
function stopAndDelete(e, key, id) { e.stopPropagation(); deleteTask(key, id); }


/* ============================================================
   タスク操作（完了チェック・削除）
   ============================================================ */

/** チェックボックスで完了状態をトグル */
function toggleDone(key, id) {
  const t = (tasks[key] || []).find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;
  saveData();
  renderHome();
  if (calSelKey === key) renderCalDetail(key);
  renderCalendar();
}

/** タスクを削除 */
function deleteTask(key, id) {
  if (!tasks[key]) return;
  tasks[key] = tasks[key].filter(t => t.id !== id);
  saveData();
  renderHome();
  if (calSelKey === key) renderCalDetail(key);
  renderCalendar();
  showToast('削除しました');
}


/* ============================================================
   リンク確認ダイアログ
   ============================================================ */

/** リンク付きカードをタップしたとき呼ばれる */
function askOpenLink(event, url) {
  event.stopPropagation();
  if (!url) return;
  _pendingLink = url;
  document.getElementById('confirmUrlText').textContent = url;
  document.getElementById('linkConfirmOverlay').classList.remove('hidden');
}

/** 確認ダイアログ — 「開く」ボタン */
function confirmOpenLink() {
  if (_pendingLink) window.open(_pendingLink, '_blank', 'noopener,noreferrer');
  closeLinkConfirmDialog();
}

/** 確認ダイアログを閉じる */
function closeLinkConfirmDialog() {
  _pendingLink = '';
  document.getElementById('linkConfirmOverlay').classList.add('hidden');
}

/** オーバーレイクリックで閉じる */
function closeLinkConfirm(e) {
  if (e.target === document.getElementById('linkConfirmOverlay')) closeLinkConfirmDialog();
}


/* ============================================================
   タスク追加・編集モーダル
   ============================================================ */

/** 追加モーダルを開く */
function openAddModal(context) {
  modalMode    = 'add';
  modalContext = context;
  editingId    = null;
  editingKey   = null;
  _modalDateKey = context === 'calendar' ? (calSelKey || todayKey()) : todayKey();

  document.getElementById('modalTitle').textContent = 'タスクを追加';
  document.getElementById('mName').value   = '';
  document.getElementById('mCat').value    = 'stretch';
  document.getElementById('mTimer').value  = '';
  document.getElementById('mDate').value   = _modalDateKey;
  document.getElementById('mNote').value   = '';
  document.getElementById('mLink').value   = '';
  selectPri('mid');

  document.getElementById('modalOverlay').classList.remove('hidden');
  setTimeout(() => document.getElementById('mName').focus(), 100);
}

/** 編集モーダルを開く */
function openEditModal(key, id) {
  const t = (tasks[key] || []).find(x => x.id === id);
  if (!t) return;

  modalMode   = 'edit';
  editingId   = id;
  editingKey  = key;
  _modalDateKey = key;

  document.getElementById('modalTitle').textContent = 'タスクを編集';
  document.getElementById('mName').value   = t.name;
  document.getElementById('mCat').value    = t.cat || 'other';
  document.getElementById('mTimer').value  = t.timer > 0 ? t.timer : '';
  document.getElementById('mDate').value   = key;
  document.getElementById('mNote').value   = t.note || '';
  document.getElementById('mLink').value   = t.link || '';
  selectPri(t.priority || 'mid');

  document.getElementById('modalOverlay').classList.remove('hidden');
}

/** モーダルを閉じる */
function closeModal() {
  document.getElementById('modalOverlay').classList.add('hidden');
}

/** オーバーレイクリックで閉じる */
function closeModalOutside(e) {
  if (e.target === document.getElementById('modalOverlay')) closeModal();
}

/** 優先度ボタンの選択状態を変更 */
function selectPri(pri) {
  selectedPri = pri;
  document.querySelectorAll('#modalOverlay .pri-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.pri === pri);
  });
}

/** タイマープリセットボタン押下 */
function sp(s) { document.getElementById('mTimer').value = s > 0 ? s : ''; }

/** モーダルの内容を保存 */
function saveModal() {
  const name = document.getElementById('mName').value.trim();
  if (!name) { showToast('名前を入力してください', 'err'); return; }

  const tv     = document.getElementById('mTimer').value;
  const timer  = (tv === '' || tv === '0') ? 0 : Math.max(0, parseInt(tv) || 0);
  const newKey = document.getElementById('mDate').value || todayKey();
  const cat    = document.getElementById('mCat').value;
  const note   = document.getElementById('mNote').value.trim();
  const link   = document.getElementById('mLink').value.trim();

  if (modalMode === 'add') {
    if (!tasks[newKey]) tasks[newKey] = [];
    tasks[newKey].push({
      id: uid(), name, cat, timer,
      priority: selectedPri, note, link, repeat: 'none', done: false,
    });
    showToast(`「${name}」を追加しました`, 'ok');

  } else {
    // 編集モード
    if (!tasks[editingKey]) tasks[editingKey] = [];
    const idx = tasks[editingKey].findIndex(x => x.id === editingId);
    if (idx !== -1) {
      const updated = { ...tasks[editingKey][idx], name, cat, timer, priority: selectedPri, note, link };
      if (newKey !== editingKey) {
        // 日付変更：元の日付から削除して新しい日付に追加
        tasks[editingKey].splice(idx, 1);
        if (!tasks[newKey]) tasks[newKey] = [];
        tasks[newKey].push(updated);
      } else {
        tasks[editingKey][idx] = updated;
      }
    }
    showToast('保存しました', 'ok');
  }

  saveData();
  closeModal();
  renderHome();
  if (calSelKey) renderCalDetail(calSelKey);
  renderCalendar();
}


/* ============================================================
   トースト通知（右下に一時表示）
   ============================================================ */

function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className   = 'toast show ' + type;
  setTimeout(() => t.className = 'toast', 2400);
}
/* ============================================================
   calendar.js
   カレンダーページの描画・選択日詳細
   ============================================================ */


/* ============================================================
   カレンダーヘッダー（年月表示）
   ============================================================ */

function renderCalendarHeader() {
  document.getElementById('calMonthLabel').textContent =
    calYear + '年 ' + (calMonth + 1) + '月';
}

/** 月を移動（dir: -1=前月, +1=次月） */
function moveMonth(dir) {
  calMonth += dir;
  if (calMonth > 11) { calMonth = 0;  calYear++; }
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  renderCalendarHeader();
  renderCalendar();
}

/** 今日の月へ戻る */
function goToday() {
  calYear   = new Date().getFullYear();
  calMonth  = new Date().getMonth();
  calSelKey = todayKey();
  renderCalendarHeader();
  renderCalendar();
  renderCalDetail(calSelKey);
}


/* ============================================================
   カレンダーグリッド描画
   ============================================================ */

function renderCalendar() {
  const grid = document.getElementById('calGrid');
  grid.innerHTML = '';

  const tk       = todayKey();
  const first    = new Date(calYear, calMonth, 1);
  const last     = new Date(calYear, calMonth + 1, 0);
  const startDow = first.getDay();  // 月初の曜日（0=日〜6=土）

  // 先月末の空白セル
  for (let i = 0; i < startDow; i++) {
    const blank = document.createElement('div');
    blank.className = 'cal-cell cal-other';
    grid.appendChild(blank);
  }

  // 今月の日
  for (let d = 1; d <= last.getDate(); d++) {
    const key  = calYear + '-'
      + String(calMonth + 1).padStart(2, '0') + '-'
      + String(d).padStart(2, '0');
    const list = tasks[key] || [];
    const dow  = new Date(key + 'T00:00:00').getDay();

    const cell = document.createElement('div');
    cell.className = 'cal-cell'
      + (key === tk        ? ' cal-today'    : '')
      + (key === calSelKey ? ' cal-selected' : '')
      + (dow === 0         ? ' cal-sun'      : '')
      + (dow === 6         ? ' cal-sat'      : '');
    cell.onclick = () => { calSelKey = key; renderCalendar(); renderCalDetail(key); };

    // 日付番号
    const num = document.createElement('div');
    num.className   = 'cal-day-num';
    num.textContent = d;
    cell.appendChild(num);

    // カテゴリ別カラードット（最大6個）
    if (list.length > 0) {
      const dots = document.createElement('div');
      dots.className = 'cal-task-dots';

      // カテゴリ順で並べてドット表示
      const catOrder = ['stretch', 'exercise', 'work', 'study', 'life', 'other'];
      [...list]
        .sort((a, b) => catOrder.indexOf(a.cat) - catOrder.indexOf(b.cat))
        .slice(0, 6)
        .forEach(t => {
          const dot = document.createElement('div');
          dot.className = 'cal-task-dot';
          const cfg = CAT[t.cat] || CAT.other;
          // 完了済みはグレー
          dot.style.background = t.done ? 'var(--mu)' : cfg.color;
          dots.appendChild(dot);
        });
      cell.appendChild(dots);

      // 全タスク完了のとき ✓ バッジ
      const doneCount = list.filter(t => t.done).length;
      if (doneCount > 0 && doneCount === list.length) {
        const badge = document.createElement('div');
        badge.className   = 'cal-done-badge';
        badge.textContent = '✓';
        badge.style.color = 'var(--ac)';
        cell.appendChild(badge);
      }
    }

    grid.appendChild(cell);
  }
}


/* ============================================================
   選択日の詳細（右カラム）描画
   ============================================================ */

function renderCalDetail(key) {
  const list   = tasks[key] || [];
  const addBtn = document.getElementById('calAddBtn');
  const prog   = document.getElementById('calDetailProgress');

  // ヘッダー更新
  document.getElementById('calDetailDate').textContent = fmtDate(key);

  // 進捗バー
  const done  = list.filter(t => t.done).length;
  const total = list.length;
  if (total > 0) {
    prog.style.display = 'flex';
    prog.innerHTML = `
      <div class="cal-detail-progress-bar-wrap"
           style="flex:1;height:3px;background:var(--bd);border-radius:2px;overflow:hidden">
        <div class="cal-detail-progress-bar" style="width:${done / total * 100}%"></div>
      </div>
      <span class="cal-detail-progress-text">${done} / ${total} 完了</span>`;
  } else {
    prog.style.display = 'none';
  }

  // サブテキスト（曜日と件数）
  const d   = new Date(key + 'T00:00:00');
  const sub = DOW_LABEL[d.getDay()] + '曜日'
    + (total > 0 ? ' · ' + total + '件' : ' · タスクなし');
  document.getElementById('calDetailSub').textContent = sub;

  addBtn.style.display = 'inline-flex';

  const panelsEl = document.getElementById('calTaskPanels');

  if (!list.length) {
    panelsEl.innerHTML = `<div class="empty">
      <div class="empty-icon">📭</div>
      <p>この日のタスクはありません</p>
    </div>`;
    return;
  }

  // カテゴリ順にグループ化してパネル表示
  panelsEl.innerHTML = '';
  const catOrder = ['stretch', 'work', 'study', 'exercise', 'life', 'other'];

  catOrder.forEach(cat => {
    const group = list.filter(t => t.cat === cat);
    if (!group.length) return;

    const cfg          = CAT[cat] || CAT.other;
    const panel        = document.createElement('div');
    panel.className    = 'cat-panel';
    const doneInGroup  = group.filter(t => t.done).length;

    // カテゴリパネルのヘッダー
    panel.innerHTML = `
      <div class="cat-panel-header">
        <span class="cat-panel-dot" style="background:${cfg.color}"></span>
        <span class="cat-panel-label">${cfg.label}</span>
        <span class="cat-panel-line"></span>
        <span class="cat-panel-count">${doneInGroup}/${group.length}</span>
      </div>`;

    // ストレッチカテゴリのみセッション開始ボタンを追加
    if (cat === 'stretch' && group.some(t => !t.done)) {
      const sb = document.createElement('div');
      sb.className = 'cat-session-btn';
      sb.innerHTML = `
        <button class="btn btn-o btn-xs"
                onclick="startStretchSessionFromDate('${key}')">
          🧘 ストレッチセッション開始
        </button>`;
      panel.appendChild(sb);
    }

    // タスクカード一覧
    const tl = document.createElement('div');
    tl.className = 'task-list';
    group.forEach(t => tl.appendChild(mkTaskCard(t, key)));
    panel.appendChild(tl);

    panelsEl.appendChild(panel);
  });
}
/* ============================================================
   settings.js
   設定ページの描画・固定タスクモーダル
   ============================================================ */


/* ============================================================
   設定ページ描画
   ============================================================ */

function renderSettings() {
  const el = document.getElementById('fixedTaskList');

  if (!fixedTasks.length) {
    el.innerHTML = `<div class="fixed-empty">
      <div class="fixed-empty-icon">⚙</div>
      <p>固定タスクがまだありません。<br>「＋ 新規作成」ボタンで追加してください。</p>
    </div>`;
    return;
  }

  el.innerHTML = '';
  fixedTasks.forEach(ft => el.appendChild(mkFixedCard(ft)));
}

/** 固定タスク1件のカード要素を生成して返す */
function mkFixedCard(ft) {
  const cfg = CAT[ft.cat] || CAT.other;
  const card = document.createElement('div');
  card.className = 'fixed-card' + (ft.enabled ? '' : ' disabled');

  // スケジュールラベルを組み立て
  let scheduleText = REPEAT_LABEL[ft.repeat] || ft.repeat;
  if (ft.repeat === 'weekly' && ft.dows && ft.dows.length > 0) {
    scheduleText = '毎週 ' + ft.dows.map(d => DOW_LABEL[d] + '曜').join('・');
  } else if (ft.repeat === 'monthly' && ft.dom) {
    scheduleText = '毎月' + ft.dom + '日';
  }

  const linkBadge = ft.link ? `<span class="timer-tag">🔗</span>` : '';

  card.innerHTML = `
    <label class="toggle-switch">
      <input type="checkbox" ${ft.enabled ? 'checked' : ''}
             onchange="toggleFixedEnabled('${ft.id}', this.checked)">
      <div class="toggle-track"></div>
      <div class="toggle-thumb"></div>
    </label>
    <div class="fixed-info">
      <div class="fixed-name">${ft.name}</div>
      <div class="fixed-meta">
        <span class="cat-tag" style="color:${cfg.color};border:1px solid ${cfg.color}44">${cfg.label}</span>
        <span class="schedule-badge">↻ ${scheduleText}</span>
        ${ft.timer > 0 ? `<span class="timer-tag">⏱ ${fmtSec(ft.timer)}</span>` : ''}
        ${linkBadge}
      </div>
      ${ft.note ? `<div class="task-note">${ft.note}</div>` : ''}
    </div>
    <div class="fixed-actions">
      <button class="btn btn-g   btn-xs" onclick="openFixedModal('${ft.id}')">✎</button>
      <button class="btn btn-del btn-xs" onclick="deleteFixed('${ft.id}')">✕</button>
    </div>`;
  return card;
}

/** 有効・無効トグル */
function toggleFixedEnabled(id, enabled) {
  const ft = fixedTasks.find(x => x.id === id);
  if (!ft) return;
  ft.enabled = enabled;
  saveData();
  renderSettings();
  showToast(enabled ? '有効にしました' : '無効にしました', 'ok');
}

/** 固定タスクを削除 */
function deleteFixed(id) {
  fixedTasks = fixedTasks.filter(x => x.id !== id);
  saveData();
  renderSettings();
  showToast('削除しました');
}


/* ============================================================
   固定タスクモーダル
   ============================================================ */

/** 固定タスクモーダルを開く（id=null で新規追加） */
function openFixedModal(id) {
  fixedEditId  = id;
  fixedSelDows = [];

  if (id === null) {
    // 新規作成
    document.getElementById('fixedModalTitle').textContent = '固定タスクを追加';
    document.getElementById('fmName').value    = '';
    document.getElementById('fmCat').value     = 'stretch';
    document.getElementById('fmTimer').value   = '';
    document.getElementById('fmRepeat').value  = 'daily';
    document.getElementById('fmDom').value     = '';
    document.getElementById('fmNote').value    = '';
    document.getElementById('fmLink').value    = '';
    document.getElementById('fmEnabled').checked = true;
    selectFixedPri('mid');
  } else {
    // 編集
    const ft = fixedTasks.find(x => x.id === id);
    if (!ft) return;

    document.getElementById('fixedModalTitle').textContent = '固定タスクを編集';
    document.getElementById('fmName').value    = ft.name;
    document.getElementById('fmCat').value     = ft.cat    || 'stretch';
    document.getElementById('fmTimer').value   = ft.timer > 0 ? ft.timer : '';
    document.getElementById('fmRepeat').value  = ft.repeat || 'daily';
    document.getElementById('fmDom').value     = ft.dom    || '';
    document.getElementById('fmNote').value    = ft.note   || '';
    document.getElementById('fmLink').value    = ft.link   || '';
    document.getElementById('fmEnabled').checked = ft.enabled !== false;
    fixedSelDows = [...(ft.dows || [])];
    selectFixedPri(ft.priority || 'mid');
  }

  onFmRepeatChange();
  renderDowBtns();
  document.getElementById('fixedModalOverlay').classList.remove('hidden');
  setTimeout(() => document.getElementById('fmName').focus(), 100);
}

/** 固定タスクモーダルを閉じる */
function closeFixedModal() {
  document.getElementById('fixedModalOverlay').classList.add('hidden');
}

/** オーバーレイクリックで閉じる */
function closeFixedModalOutside(e) {
  if (e.target === document.getElementById('fixedModalOverlay')) closeFixedModal();
}

/** 固定タスクモーダル内の優先度ボタン選択 */
function selectFixedPri(pri) {
  fixedSelectedPri = pri;
  document.querySelectorAll('#fixedModalOverlay .pri-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.pri === pri);
  });
}

/** タイマープリセット（固定タスクモーダル用） */
function fps(s) { document.getElementById('fmTimer').value = s > 0 ? s : ''; }

/** 繰り返し種別変更時に曜日・日付フィールドを表示切り替え */
function onFmRepeatChange() {
  const val = document.getElementById('fmRepeat').value;
  document.getElementById('fmDowField').style.display = val === 'weekly'  ? '' : 'none';
  document.getElementById('fmDomField').style.display = val === 'monthly' ? '' : 'none';
}

/** 曜日ボタンの選択状態を描画 */
function renderDowBtns() {
  document.querySelectorAll('.dow-btn').forEach(b => {
    b.classList.toggle('active', fixedSelDows.includes(parseInt(b.dataset.dow)));
  });
}

/** 曜日ボタンのON/OFFトグル */
function toggleDow(d) {
  if (fixedSelDows.includes(d)) {
    fixedSelDows = fixedSelDows.filter(x => x !== d);
  } else {
    fixedSelDows.push(d);
    fixedSelDows.sort((a, b) => a - b);
  }
  renderDowBtns();
}

/** 固定タスクモーダルの保存 */
function saveFixedModal() {
  const name = document.getElementById('fmName').value.trim();
  if (!name) { showToast('名前を入力してください', 'err'); return; }

  const tv      = document.getElementById('fmTimer').value;
  const timer   = (tv === '' || tv === '0') ? 0 : Math.max(0, parseInt(tv) || 0);
  const repeat  = document.getElementById('fmRepeat').value;
  const domVal  = parseInt(document.getElementById('fmDom').value) || null;

  // バリデーション
  if (repeat === 'weekly' && fixedSelDows.length === 0) {
    showToast('曜日を1つ以上選択してください', 'err'); return;
  }
  if (repeat === 'monthly' && (!domVal || domVal < 1 || domVal > 31)) {
    showToast('日付を1〜31で入力してください', 'err'); return;
  }

  const data = {
    name,
    cat:      document.getElementById('fmCat').value,
    timer,
    priority: fixedSelectedPri,
    note:     document.getElementById('fmNote').value.trim(),
    link:     document.getElementById('fmLink').value.trim(),
    repeat,
    dows:     repeat === 'weekly'  ? [...fixedSelDows] : [],
    dom:      repeat === 'monthly' ? domVal            : null,
    enabled:  document.getElementById('fmEnabled').checked,
  };

  if (fixedEditId === null) {
    fixedTasks.push({ id: uid(), ...data });
    showToast('固定タスクを追加しました', 'ok');
  } else {
    const idx = fixedTasks.findIndex(x => x.id === fixedEditId);
    if (idx !== -1) fixedTasks[idx] = { ...fixedTasks[idx], ...data };
    showToast('保存しました', 'ok');
  }

  saveData();
  closeFixedModal();
  renderSettings();

  // 今日分に即反映
  applyFixedTasks();
  renderHome();
}
/* ============================================================
   session.js
   ストレッチセッション・タイマー・音声読み上げ・
   キーボードショートカット・アプリ初期化
   ============================================================ */


/* ============================================================
   ストレッチセッション
   ============================================================ */

/** 今日のストレッチセッションを開始 */
function startStretchSession() {
  startStretchSessionFromDate(todayKey());
}

/** 指定した日付のストレッチセッションを開始 */
function startStretchSessionFromDate(key) {
  const stretchTasks = (tasks[key] || []).filter(t => t.cat === 'stretch' && !t.done);
  if (!stretchTasks.length) {
    showToast('未完了のストレッチタスクがありません', 'err');
    return;
  }

  stopTimer();
  window.speechSynthesis.cancel();
  sessionTasks = stretchTasks;
  sesDateKey   = key;
  sesIdx       = 0;
  sesPlaying   = true;

  document.getElementById('sessionOverlay').classList.remove('hidden');
  renderSesCard();
}

/** セッションを終了してオーバーレイを閉じる */
function closeSession() {
  stopTimer();
  window.speechSynthesis.cancel();
  sesPlaying = false;
  document.getElementById('sessionOverlay').classList.add('hidden');
  renderHome();
  if (calSelKey === sesDateKey) renderCalDetail(sesDateKey);
  renderCalendar();
}

/** 現在のストレッチカードを描画 */
function renderSesCard() {
  stopTimer();
  const t = sessionTasks[sesIdx];
  if (!t) { renderSesDone(); return; }

  const cfg      = CAT[t.cat] || CAT.other;
  const num      = sesIdx + 1;
  const total    = sessionTasks.length;
  const nextT    = sessionTasks[sesIdx + 1];
  const hasTimer = t.timer > 0;

  document.getElementById('sessionContent').innerHTML = `
    <button class="ses-close" onclick="closeSession()">✕</button>

    <div class="speak-ind" id="spInd">
      <span></span><span></span><span></span><span></span>
    </div>

    <div class="ses-status">${num} / ${total}</div>
    <div class="ses-num">${String(num).padStart(2, '0')}</div>
    <div class="ses-name">${t.name}</div>
    <div class="ses-meta" style="color:${cfg.color}">${cfg.label}</div>

    ${hasTimer ? `
      <div class="timer-wrap">
        <svg class="t-svg" width="96" height="96" viewBox="0 0 88 88">
          <circle class="t-track" cx="44" cy="44" r="40"/>
          <circle class="t-prog" id="tRing" cx="44" cy="44" r="40"
            stroke-dasharray="${CIRC}" stroke-dashoffset="0"/>
        </svg>
        <div class="t-center">
          <div class="t-sec" id="tDisp">${t.timer}</div>
          <div class="t-unit">秒</div>
        </div>
      </div>
      <div class="timer-btns">
        <button class="tbtn" id="tBtn" onclick="toggleTimer()">⏸</button>
        <button class="reset-btn" onclick="resetTimer()">↺</button>
      </div>
    ` : `
      <div class="no-timer">タイマーなし — 自分のペースで</div>
    `}

    ${t.note ? `<div class="ses-note">${t.note}</div>` : ''}

    <div class="ses-progress">
      <div class="ses-progress-bar" style="width:${num / total * 100}%"></div>
    </div>

    <div class="ses-nav">
      <button class="pbtn"           onclick="sesPrev()"   title="前へ">◀</button>
      <button class="pbtn pbtn-main" onclick="sesNext()"   title="次へ・完了">▶</button>
      <button class="pbtn"           onclick="sesReread()" title="再読み上げ">🔊</button>
    </div>

    ${nextT ? `
      <div class="ses-next">
        <span class="ses-next-label">NEXT</span>
        <span class="ses-next-name">${nextT.name}</span>
        ${nextT.timer > 0 ? `<span class="ses-next-t">⏱${fmtSec(nextT.timer)}</span>` : ''}
      </div>
    ` : ''}`;

  // タイマー初期化
  if (hasTimer) initTimer(t.timer);

  // 読み上げ完了後にタイマーを自動スタート
  if (voiceOn) {
    speakThenTimer(sesSpeechText(t, num, total), hasTimer);
  } else if (hasTimer) {
    startTimer();
  }
}

/** セッション完了画面を描画 */
function renderSesDone() {
  sesPlaying = false;
  stopTimer();
  document.getElementById('sessionContent').innerHTML = `
    <button class="ses-close" onclick="closeSession()">✕</button>
    <div class="ses-done">
      <div class="dicon">🎉</div>
      <h2>お疲れ様！</h2>
      <p>${sessionTasks.length}種目のストレッチ完了</p>
      <div class="dbtn-row">
        <button class="btn btn-p" onclick="closeSession()">閉じる</button>
      </div>
    </div>`;
  if (voiceOn) speak('お疲れ様でした！ストレッチが完了です！');
}

/** 次へ（タスクを完了マークして次へ進む） */
function sesNext() {
  window.speechSynthesis.cancel();
  stopTimer();

  // 元のタスクデータに完了マークを付ける
  const t = sessionTasks[sesIdx];
  if (t) {
    const real = (tasks[sesDateKey] || []).find(x => x.id === t.id);
    if (real) { real.done = true; saveData(); }
  }

  sesIdx++;
  if (sesIdx >= sessionTasks.length) { renderSesDone(); return; }
  renderSesCard();
}

/** 前へ */
function sesPrev() {
  window.speechSynthesis.cancel();
  stopTimer();
  if (sesIdx > 0) sesIdx--;
  renderSesCard();
}

/** 現在のタスクを再読み上げ */
function sesReread() {
  window.speechSynthesis.cancel();
  if (sesIdx < sessionTasks.length) {
    const t = sessionTasks[sesIdx];
    speakThenTimer(sesSpeechText(t, sesIdx + 1, sessionTasks.length), t.timer > 0);
  }
}

/** 読み上げテキスト生成 */
function sesSpeechText(t, num, total) {
  let s = `${num}番。${t.name}。`;
  if (t.timer > 0) s += fmtSec(t.timer) + '。';
  if (t.note)      s += t.note;
  return s;
}


/* ============================================================
   タイマー制御
   ============================================================ */

/** タイマーを指定秒数で初期化 */
function initTimer(s) {
  timerTotal = s;
  timerRem   = s;
  timerRunning = false;
  updateTimerUI();
}

/** ▶ / ⏸ トグル */
function toggleTimer() {
  if (timerRunning) pauseTimer(); else startTimer();
}

/** タイマーを開始 */
function startTimer() {
  if (timerRem <= 0) return;
  timerRunning = true;

  const btn = document.getElementById('tBtn');
  if (btn) { btn.textContent = '⏸'; btn.classList.add('running'); btn.classList.remove('done'); }

  timerInt = setInterval(() => {
    timerRem = Math.max(0, timerRem - 1);
    updateTimerUI();

    // 残り10秒のみ読み上げ
    if (voiceOn && timerRem === 10) speak('あと10秒');

    if (timerRem <= 0) {
      clearInterval(timerInt);
      timerRunning = false;
      onTimerDone();
    }
  }, 1000);
}

/** タイマーを一時停止 */
function pauseTimer() {
  clearInterval(timerInt);
  timerRunning = false;
  const btn = document.getElementById('tBtn');
  if (btn) { btn.textContent = '▶'; btn.classList.remove('running', 'done'); }
}

/** タイマーを完全停止（画面遷移時など） */
function stopTimer() {
  clearInterval(timerInt);
  timerInt     = null;
  timerRunning = false;
}

/** タイマーをリセット（元の秒数に戻す） */
function resetTimer() {
  stopTimer();
  const t = sessionTasks[sesIdx];
  if (t && t.timer > 0) {
    timerRem   = t.timer;
    timerTotal = t.timer;
    updateTimerUI();
  }
  const btn = document.getElementById('tBtn');
  if (btn) { btn.textContent = '▶'; btn.classList.remove('running', 'done'); }
}

/** タイマーのリング・数字・色を更新 */
function updateTimerUI() {
  const d = document.getElementById('tDisp');
  const r = document.getElementById('tRing');
  if (!d || !r) return;

  const rem = Math.max(0, timerRem);
  d.textContent = rem;

  // リングの進捗（残り秒数 / 初期秒数 で比率計算）
  r.style.strokeDashoffset = CIRC * (1 - rem / Math.max(1, timerTotal));

  // 色の変化
  d.classList.remove('warn', 'danger');
  r.classList.remove('warn', 'danger');
  if (rem <= 5 && rem > 0) {
    // 残り5秒以下：赤
    d.classList.add('danger');
    r.classList.add('danger');
  } else if (rem <= Math.max(8, timerTotal * 0.25)) {
    // 残り25%以下：オレンジ
    d.classList.add('warn');
    r.classList.add('warn');
  }
}

/** タイマー終了時の処理 */
function onTimerDone() {
  const d   = document.getElementById('tDisp');
  const btn = document.getElementById('tBtn');
  if (d)   { d.textContent = '✓'; d.classList.remove('warn', 'danger'); }
  if (btn) { btn.textContent = '✓'; btn.classList.remove('running'); btn.classList.add('done'); }
  if (voiceOn) speak('終了です。次へ進みます。');
  // 1.5秒後に自動で次へ
  setTimeout(() => { if (sesPlaying) sesNext(); }, 1500);
}


/* ============================================================
   音声読み上げ
   ============================================================ */

/** 読み上げ → 完了後にタイマーを自動スタート */
function speakThenTimer(text, shouldStart) {
  if (!window.speechSynthesis) { if (shouldStart) startTimer(); return; }
  window.speechSynthesis.cancel();

  const u    = new SpeechSynthesisUtterance(text);
  u.lang     = 'ja-JP';
  u.rate     = vRate;
  u.pitch    = 1.0;

  u.onstart = () => { const el = document.getElementById('spInd'); if (el) el.classList.add('on'); };
  u.onend   = () => { const el = document.getElementById('spInd'); if (el) el.classList.remove('on'); if (shouldStart) startTimer(); };
  u.onerror = () => { const el = document.getElementById('spInd'); if (el) el.classList.remove('on'); if (shouldStart) startTimer(); };

  const jp = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('ja'));
  if (jp) u.voice = jp;
  window.speechSynthesis.speak(u);
}

/** 通常読み上げ（タイマー連動なし） */
function speak(text) {
  if (!voiceOn || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();

  const u    = new SpeechSynthesisUtterance(text);
  u.lang     = 'ja-JP';
  u.rate     = vRate;
  u.pitch    = 1.0;

  u.onstart = () => { const el = document.getElementById('spInd'); if (el) el.classList.add('on'); };
  u.onend   = () => { const el = document.getElementById('spInd'); if (el) el.classList.remove('on'); };
  u.onerror = () => { const el = document.getElementById('spInd'); if (el) el.classList.remove('on'); };

  const jp = window.speechSynthesis.getVoices().find(v => v.lang.startsWith('ja'));
  if (jp) u.voice = jp;
  window.speechSynthesis.speak(u);
}

/** 音声 ON/OFF トグル */
function toggleVoice() {
  voiceOn = !voiceOn;
  updateVBtn();
  saveData();
  if (voiceOn) speak('音声をオンにしました');
}

/** 音声ボタンの表示を更新 */
function updateVBtn() {
  const b = document.getElementById('vBtn');
  b.textContent       = voiceOn ? '🔊 ON' : '🔇 OFF';
  b.style.borderColor = voiceOn ? 'var(--ac)' : '';
  b.style.color       = voiceOn ? 'var(--ac)' : '';
}

/** 音声テスト */
function testVoice() { speak('テストです。音声案内が有効です。'); }

/** 速度スライダー変更 */
function setRate(v) {
  vRate = parseFloat(v);
  document.getElementById('rateVal').textContent = vRate.toFixed(1);
  saveData();
}


/* ============================================================
   キーボードショートカット
   ============================================================
   セッション中:
     →         : 次へ（完了マーク）
     ←         : 前へ
     スペース   : タイマー 開始/停止
     Esc        : セッションを閉じる
     R          : 再読み上げ

   モーダル中:
     Esc        : 閉じる
     Enter      : 保存（テキストエリア以外）
   ============================================================ */

document.addEventListener('keydown', e => {
  const session   = document.getElementById('sessionOverlay');
  const modal     = document.getElementById('modalOverlay');
  const fixModal  = document.getElementById('fixedModalOverlay');
  const linkConf  = document.getElementById('linkConfirmOverlay');

  const inSession  = !session.classList.contains('hidden');
  const inModal    = !modal.classList.contains('hidden');
  const inFixModal = !fixModal.classList.contains('hidden');
  const inLink     = !linkConf.classList.contains('hidden');

  // Esc で各オーバーレイを閉じる
  if (e.key === 'Escape') {
    if (inSession)  { closeSession();           return; }
    if (inModal)    { closeModal();             return; }
    if (inFixModal) { closeFixedModal();        return; }
    if (inLink)     { closeLinkConfirmDialog(); return; }
  }

  // Enter でモーダル保存
  if (inModal    && e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { saveModal();      return; }
  if (inFixModal && e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { saveFixedModal(); return; }

  // セッション中のナビ操作
  if (!inSession) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); sesNext(); }
  if (e.key === 'ArrowLeft')  { e.preventDefault(); sesPrev(); }
  if (e.key === ' ')          { e.preventDefault(); toggleTimer(); }
  if (e.key === 'r' || e.key === 'R') sesReread();
});


/* ============================================================
   アプリ初期化（最後に実行）
   ============================================================ */

// ブラウザが音声リストを非同期で読み込むため、変更イベントで再取得
window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();

function init() {
  loadData();
  applyFixedTasks();           // 固定タスクを今日に適用
  renderHome();
  renderCalendarHeader();
  renderCalendar();
  renderSettings();
  updateVBtn();
  document.getElementById('todayDateLabel').textContent = fmtDate(todayKey());
}

init();