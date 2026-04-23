/* =========================================================
   保險法規 11412 精選考題 · 互動邏輯
   ========================================================= */

// ---------- localStorage helpers ----------
const LS = {
  STATS: 'exam_stats_shiwu_v1',
  WRONG: 'exam_wrong_ids_shiwu_v1',
};

function loadStats() {
  try { return JSON.parse(localStorage.getItem(LS.STATS)) || { answered: 0, correct: 0 }; }
  catch { return { answered: 0, correct: 0 }; }
}
function saveStats(s) { localStorage.setItem(LS.STATS, JSON.stringify(s)); }

function loadWrong() {
  try { return JSON.parse(localStorage.getItem(LS.WRONG)) || []; }
  catch { return []; }
}
function saveWrong(arr) { localStorage.setItem(LS.WRONG, JSON.stringify(arr)); }

function addWrong(id) {
  const w = loadWrong();
  if (!w.includes(id)) { w.push(id); saveWrong(w); }
}
function removeWrong(id) {
  const w = loadWrong().filter(x => x !== id);
  saveWrong(w);
}

// ---------- utils ----------
function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
function $(sel) { return document.querySelector(sel); }
function $$(sel) { return Array.from(document.querySelectorAll(sel)); }
function starText(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); }

const CHAPTER_ORDER = ['第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '第七章', '附錄'];
const CHAPTER_TITLES = {
  '第一章': '風險管理與風險分類',
  '第二章': '人身保險的基本概念',
  '第三章': '壽險業現況與發展',
  '第四章': '壽險保險費與保單利益計算',
  '第五章': '人身保險商品（年金・微型・健康・長照）',
  '第六章': '契約選擇與業務員招攬',
  '第七章': '保單活化・行銷通路・售後服務',
  '附錄':   '醫療理賠・計算題補充',
};

// ---------- state ----------
const state = {
  currentView: 'home',
  quiz: null,        // { questions, answers, index, startedAt }
  setup: { chapter: 'all', star: 'all', count: '20', order: 'random' },
};

// =========================================================
//  首頁渲染
// =========================================================
function renderHome() {
  const stats = loadStats();
  const wrongIds = loadWrong();

  $('#stat-total').textContent = QUESTIONS.length;
  $('#stat-answered').textContent = stats.answered;
  $('#stat-accuracy').textContent = stats.answered
    ? Math.round(stats.correct / stats.answered * 100)
    : '—';
  $('#stat-wrong').textContent = wrongIds.length;
  $('#total-q-display').textContent = QUESTIONS.length;

  // 章節卡片
  const chGrid = $('#chapter-grid');
  chGrid.innerHTML = CHAPTER_ORDER.map(ch => {
    const n = CHAPTER_STATS[ch] || 0;
    return `
      <div class="chapter-card" data-jump-chapter="${ch}">
        <div class="c-name">${ch}</div>
        <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">${CHAPTER_TITLES[ch] || ''}</div>
        <div class="c-count">${n} 題</div>
        <div class="c-action">開始測驗 →</div>
      </div>`;
  }).join('');

  chGrid.querySelectorAll('[data-jump-chapter]').forEach(card => {
    card.addEventListener('click', () => {
      state.setup.chapter = card.dataset.jumpChapter;
      state.setup.star = 'all';
      syncSetupChips();
      switchView('quiz-setup');
    });
  });

  // 星級卡片
  const stGrid = $('#star-grid');
  const starCounts = { 3: 0, 2: 0, 1: 0 };
  QUESTIONS.forEach(q => { starCounts[q.star] = (starCounts[q.star] || 0) + 1; });
  stGrid.innerHTML = [3, 2, 1].map(s => {
    const label = s === 3 ? '必考題' : s === 2 ? '重點題' : '一般題';
    return `
      <div class="chapter-card" data-jump-star="${s}">
        <div class="c-name">${starText(s)}</div>
        <div style="font-size:12.5px;color:var(--text-muted);margin-bottom:8px;">${label}</div>
        <div class="c-count">${starCounts[s]} 題</div>
        <div class="c-action">開始測驗 →</div>
      </div>`;
  }).join('');

  stGrid.querySelectorAll('[data-jump-star]').forEach(card => {
    card.addEventListener('click', () => {
      state.setup.chapter = 'all';
      state.setup.star = card.dataset.jumpStar;
      syncSetupChips();
      switchView('quiz-setup');
    });
  });
}

// =========================================================
//  View 切換
// =========================================================
function switchView(name) {
  state.currentView = name;
  $$('.view').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + name);
  if (target) target.classList.add('active');

  // 同步 nav 狀態；quiz / result 屬於測驗模式組
  const navName = ['quiz', 'result'].includes(name) ? 'quiz-setup' : name;
  $$('.nav button').forEach(b => {
    b.classList.toggle('active', b.dataset.view === navName);
  });

  // 進入各頁時的 refresh 動作
  if (name === 'home') renderHome();
  if (name === 'quiz-setup') { updateSetupPreview(); }
  if (name === 'browse') renderBrowse();
  if (name === 'wrong') renderWrongList();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================
//  測驗設定
// =========================================================
function syncSetupChips() {
  $$('#chip-chapter .chip').forEach(c =>
    c.classList.toggle('active', c.dataset.chapter === state.setup.chapter));
  $$('#chip-star .chip').forEach(c =>
    c.classList.toggle('active', c.dataset.star === state.setup.star));
  $$('#chip-count .chip').forEach(c =>
    c.classList.toggle('active', c.dataset.count === state.setup.count));
  $$('#chip-order .chip').forEach(c =>
    c.classList.toggle('active', c.dataset.order === state.setup.order));
  updateSetupPreview();
}

function filterQuestions(opt) {
  return QUESTIONS.filter(q => {
    if (opt.chapter !== 'all' && q.chapter !== opt.chapter) return false;
    if (opt.star !== 'all' && String(q.star) !== String(opt.star)) return false;
    return true;
  });
}

function updateSetupPreview() {
  const pool = filterQuestions(state.setup);
  const want = state.setup.count === 'all' ? pool.length : Math.min(Number(state.setup.count), pool.length);
  $('#setup-count-preview').textContent = want;
  const btn = $('#btn-start-quiz');
  btn.disabled = want === 0;
  btn.textContent = want === 0 ? '目前條件下無題目' : `開始測驗（${want} 題）`;
}

function bindSetupChips() {
  const bind = (sel, key) => {
    $$(sel + ' .chip').forEach(c => {
      c.addEventListener('click', () => {
        const val = c.dataset[key];
        state.setup[key] = val;
        $$(sel + ' .chip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        updateSetupPreview();
      });
    });
  };
  bind('#chip-chapter', 'chapter');
  bind('#chip-star', 'star');
  bind('#chip-count', 'count');
  bind('#chip-order', 'order');
}

// =========================================================
//  測驗流程
// =========================================================
function startQuiz(customQuestions) {
  let qs;
  if (customQuestions && customQuestions.length) {
    qs = customQuestions;
  } else {
    const pool = filterQuestions(state.setup);
    const want = state.setup.count === 'all' ? pool.length : Math.min(Number(state.setup.count), pool.length);
    const ordered = state.setup.order === 'random' ? shuffle(pool) : pool.slice().sort((a, b) => a.id - b.id);
    qs = ordered.slice(0, want);
  }
  if (!qs.length) return;

  state.quiz = {
    questions: qs,
    answers: new Array(qs.length).fill(null), // 0..3 user choice (0-indexed)
    index: 0,
    startedAt: Date.now(),
  };
  switchView('quiz');
  renderQuiz();
}

function renderQuiz() {
  const { questions, answers, index } = state.quiz;
  const q = questions[index];

  $('#q-current').textContent = index + 1;
  $('#q-total').textContent = questions.length;

  const correctCnt = answers.filter((a, i) => a !== null && a === questions[i].answer - 1).length;
  const wrongCnt = answers.filter((a, i) => a !== null && a !== questions[i].answer - 1).length;
  $('#q-score-text').textContent = `正確 ${correctCnt} · 錯誤 ${wrongCnt}`;

  const pct = Math.round((index + 1) / questions.length * 100);
  $('#progress-fill').style.width = pct + '%';

  // Meta
  $('#q-meta').innerHTML = `
    <span class="q-meta-item">題號 ${q.id}</span>
    <span class="q-meta-item">${q.chapter}</span>
    <span class="q-meta-item star">${starText(q.star)}</span>
  `;

  // Question text
  $('#q-text').textContent = q.question;

  // Options
  const userAnswer = answers[index];
  const answered = userAnswer !== null;
  const correctIdx = q.answer - 1;

  const optsHtml = q.options.map((opt, i) => {
    const letter = String.fromCharCode(65 + i); // A B C D
    let cls = 'option';
    if (answered) {
      if (i === correctIdx) cls += ' correct';
      else if (i === userAnswer) cls += ' wrong';
    } else if (i === userAnswer) {
      cls += ' selected';
    }
    return `
      <button class="${cls}" data-opt-idx="${i}" ${answered ? 'disabled' : ''}>
        <span class="option-label">${letter}</span>
        <span class="option-text">${opt}</span>
      </button>`;
  }).join('');

  $('#q-options').innerHTML = optsHtml;

  $$('#q-options .option').forEach(btn => {
    btn.addEventListener('click', () => onAnswerClick(Number(btn.dataset.optIdx)));
  });

  // Feedback + explanation
  const fb = $('#q-feedback');
  if (answered) {
    const correct = userAnswer === correctIdx;
    fb.innerHTML = `
      <div class="result-banner ${correct ? 'correct' : 'wrong'}">
        <span class="indicator">${correct ? '✓' : '✗'}</span>
        <span>${correct ? '答對了！' : '答錯了'}</span>
      </div>
      <div class="explanation">
        <div class="explanation-title">詳解</div>
        <div class="explanation-answer">正確答案：${String.fromCharCode(65 + correctIdx)}．${q.options[correctIdx]}</div>
        <div>${q.explanation || '（無詳解）'}</div>
      </div>`;
  } else {
    fb.innerHTML = '';
  }

  // Navigation buttons
  $('#btn-prev').disabled = index === 0;
  $('#btn-next').disabled = index === questions.length - 1;
  $('#btn-next').textContent = index === questions.length - 1 ? '最後一題' : '下一題';

  renderMiniList();
}

function renderMiniList() {
  const { questions, answers, index } = state.quiz;
  const wrap = $('#q-mini-list');
  wrap.innerHTML = questions.map((q, i) => {
    let cls = 'qmini';
    if (i === index) cls += ' current';
    if (answers[i] !== null) {
      cls += ' answered';
      cls += answers[i] === q.answer - 1 ? ' correct' : ' wrong';
    }
    return `<button class="${cls}" data-jump="${i}">${i + 1}</button>`;
  }).join('');
  wrap.querySelectorAll('[data-jump]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.quiz.index = Number(btn.dataset.jump);
      renderQuiz();
    });
  });
}

function onAnswerClick(idx) {
  const { questions, answers, index } = state.quiz;
  if (answers[index] !== null) return; // already answered

  const q = questions[index];
  answers[index] = idx;

  // 記錄到 localStorage
  const stats = loadStats();
  stats.answered += 1;
  if (idx === q.answer - 1) {
    stats.correct += 1;
    removeWrong(q.id); // 答對就從錯題集移除
  } else {
    addWrong(q.id);
  }
  saveStats(stats);

  renderQuiz();
}

function nextQuestion() {
  if (state.quiz.index < state.quiz.questions.length - 1) {
    state.quiz.index += 1;
    renderQuiz();
  }
}
function prevQuestion() {
  if (state.quiz.index > 0) {
    state.quiz.index -= 1;
    renderQuiz();
  }
}

function finishQuiz() {
  const { questions, answers } = state.quiz;
  const total = questions.length;
  const correct = answers.filter((a, i) => a !== null && a === questions[i].answer - 1).length;
  const wrong = answers.filter((a, i) => a !== null && a !== questions[i].answer - 1).length;
  const unanswered = answers.filter(a => a === null).length;
  const pct = total ? Math.round(correct / total * 100) : 0;

  $('#final-correct').textContent = correct;
  $('#final-total').textContent = total;
  $('#final-percent').textContent = pct + '%';
  $('#final-wrong').textContent = wrong;
  $('#final-unanswered').textContent = unanswered;

  const verdict = $('#final-verdict');
  verdict.classList.remove('excellent', 'good', 'practice');
  if (pct >= 90) {
    verdict.classList.add('excellent');
    verdict.textContent = '實力堅強！這個章節可以安心過了。';
  } else if (pct >= 70) {
    verdict.classList.add('good');
    verdict.textContent = '不錯，再衝一下錯題就很穩了。';
  } else {
    verdict.classList.add('practice');
    verdict.textContent = '還要再加強，建議先看詳解，再打錯題集。';
  }

  switchView('result');
}

// =========================================================
//  瀏覽模式
// =========================================================
function renderBrowse() {
  const kw = ($('#browse-search').value || '').trim().toLowerCase();
  const ch = $('#browse-chapter').value;
  const st = $('#browse-star').value;

  const list = QUESTIONS.filter(q => {
    if (ch !== 'all' && q.chapter !== ch) return false;
    if (st !== 'all' && String(q.star) !== st) return false;
    if (kw) {
      const hay = (q.question + ' ' + q.options.join(' ') + ' ' + (q.explanation || '')).toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });

  $('#browse-count').textContent = list.length;

  $('#browse-list').innerHTML = list.map(q => {
    const correctIdx = q.answer - 1;
    const opts = q.options.map((o, i) => {
      const letter = String.fromCharCode(65 + i);
      return `<li class="${i === correctIdx ? 'correct-opt' : ''}">${letter}．${escapeHtml(o)}</li>`;
    }).join('');
    return `
      <details class="browse-item">
        <summary>
          <div style="display:flex;gap:8px;align-items:baseline;margin-bottom:4px;flex-wrap:wrap;">
            <span style="font-family:var(--font-serif);color:var(--text-muted);font-size:12.5px;">#${q.id}</span>
            <span style="font-size:12.5px;color:var(--accent-text);">${q.chapter}</span>
            <span style="font-size:12.5px;color:var(--warning);">${starText(q.star)}</span>
          </div>
          <div class="q-text-brief">${escapeHtml(q.question)}</div>
        </summary>
        <ol class="options-brief">${opts}</ol>
        <div class="explanation">
          <div class="explanation-title">詳解</div>
          <div class="explanation-answer">正確答案：${String.fromCharCode(65 + correctIdx)}．${escapeHtml(q.options[correctIdx])}</div>
          <div>${escapeHtml(q.explanation || '（無詳解）')}</div>
        </div>
      </details>`;
  }).join('') || `<p style="color:var(--text-muted);text-align:center;padding:40px 0;">沒有符合條件的題目</p>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// =========================================================
//  錯題集
// =========================================================
function renderWrongList() {
  const wrongIds = loadWrong();
  const list = wrongIds.map(id => QUESTIONS.find(q => q.id === id)).filter(Boolean);
  const wrap = $('#wrong-list');

  $('#btn-quiz-wrong').disabled = list.length === 0;
  $('#btn-clear-wrong').disabled = list.length === 0;

  if (!list.length) {
    wrap.innerHTML = `<p style="color:var(--text-muted);text-align:center;padding:40px 0;">目前沒有錯題。答錯的題目會自動進來這裡。</p>`;
    return;
  }

  wrap.innerHTML = list.map(q => {
    const correctIdx = q.answer - 1;
    const opts = q.options.map((o, i) => {
      const letter = String.fromCharCode(65 + i);
      return `<li class="${i === correctIdx ? 'correct-opt' : ''}">${letter}．${escapeHtml(o)}</li>`;
    }).join('');
    return `
      <details class="browse-item" open>
        <summary>
          <div style="display:flex;gap:8px;align-items:baseline;margin-bottom:4px;flex-wrap:wrap;">
            <span style="font-family:var(--font-serif);color:var(--text-muted);font-size:12.5px;">#${q.id}</span>
            <span style="font-size:12.5px;color:var(--accent-text);">${q.chapter}</span>
            <span style="font-size:12.5px;color:var(--warning);">${starText(q.star)}</span>
          </div>
          <div class="q-text-brief">${escapeHtml(q.question)}</div>
        </summary>
        <ol class="options-brief">${opts}</ol>
        <div class="explanation">
          <div class="explanation-title">詳解</div>
          <div class="explanation-answer">正確答案：${String.fromCharCode(65 + correctIdx)}．${escapeHtml(q.options[correctIdx])}</div>
          <div>${escapeHtml(q.explanation || '（無詳解）')}</div>
        </div>
      </details>`;
  }).join('');
}

// =========================================================
//  事件綁定
// =========================================================
function bindEvents() {
  // Nav
  $$('.nav button').forEach(b => {
    b.addEventListener('click', () => switchView(b.dataset.view));
  });

  // Setup chips
  bindSetupChips();

  // Start quiz
  $('#btn-start-quiz').addEventListener('click', () => startQuiz());

  // Quiz nav
  $('#btn-prev').addEventListener('click', prevQuestion);
  $('#btn-next').addEventListener('click', nextQuestion);
  $('#btn-submit-quiz').addEventListener('click', () => {
    if (confirm('確定要結束本次測驗並查看結果嗎？')) finishQuiz();
  });

  // Result
  $('#btn-review-result').addEventListener('click', () => {
    // 跳回測驗頁（保留已作答狀態）— 這裡直接改回到第一題 review
    state.quiz.index = 0;
    switchView('quiz');
    renderQuiz();
  });
  $('#btn-restart').addEventListener('click', () => {
    state.quiz = null;
    switchView('quiz-setup');
  });

  // Browse
  $('#browse-search').addEventListener('input', renderBrowse);
  $('#browse-chapter').addEventListener('change', renderBrowse);
  $('#browse-star').addEventListener('change', renderBrowse);

  // Wrong list
  $('#btn-quiz-wrong').addEventListener('click', () => {
    const wrongIds = loadWrong();
    const qs = wrongIds.map(id => QUESTIONS.find(q => q.id === id)).filter(Boolean);
    const ordered = state.setup.order === 'random' ? shuffle(qs) : qs.slice().sort((a, b) => a.id - b.id);
    if (ordered.length) startQuiz(ordered);
  });
  $('#btn-clear-wrong').addEventListener('click', () => {
    if (confirm('確定要清空錯題集嗎？')) {
      saveWrong([]);
      renderWrongList();
      renderHome();
    }
  });
}

// =========================================================
//  啟動
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
  bindEvents();
  syncSetupChips();
  renderHome();
});
