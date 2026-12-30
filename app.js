(() => {
  'use strict';

  const DATA = window.NY_DATA;
  const STORAGE_KEY = 'ny2027_polina_sasha_state_v1';

  const BINGO_LINES = [
    // Rows
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    [10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24],
    // Cols
    [0, 5, 10, 15, 20],
    [1, 6, 11, 16, 21],
    [2, 7, 12, 17, 22],
    [3, 8, 13, 18, 23],
    [4, 9, 14, 19, 24],
    // Diagonals
    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20]
  ];

  function defaultState() {
    return {
      tab: 'cookies',
      cookiePlayer: 'polina',
      openedCookies: {}, // cookieId -> true
      earlyUnlocked: {}, // cookieId -> true
      bingoUnlocked: false,
      bingoPlayer: 'polina',
      bingoMode: 'step', // 'step' | 'all'
      bingoStep: 1, // 1..25
      bingoMarked: { polina: {}, sasha: {} } // itemNumber -> true
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      const validTabs = ['cookies', 'bingo', 'music'];
      const merged = {
        ...defaultState(),
        ...parsed,
        bingoMarked: {
          polina: (parsed.bingoMarked && parsed.bingoMarked.polina) || {},
          sasha: (parsed.bingoMarked && parsed.bingoMarked.sasha) || {}
        }
      };
      if (!validTabs.includes(merged.tab)) merged.tab = 'cookies';
      return merged;
    } catch (_) {
      return defaultState();
    }
  }

  let state = loadState();
  let activeModalCookie = null;
  let confirmAction = null;
  let toastTimer = null;
  let confettiTimer = null;
  let confettiAnimId = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  // DOM
  const els = {
    garlandBulbs: document.getElementById('garlandBulbs'),
    tabBtns: document.querySelectorAll('.tab-btn'),
    panels: {
      cookies: document.getElementById('panel-cookies'),
      bingo: document.getElementById('panel-bingo'),
      music: document.getElementById('panel-music')
    },

    cookiePlayerPolina: document.getElementById('cookiePlayerPolina'),
    cookiePlayerSasha: document.getElementById('cookiePlayerSasha'),
    cookieOpenedStat: document.getElementById('cookieOpenedStat'),
    cookieCountdown: document.getElementById('cookieCountdown'),
    cookiesGrid: document.getElementById('cookiesGrid'),

    bingoShield: document.getElementById('bingoShield'),
    unlockBingoBtn: document.getElementById('unlockBingoBtn'),
    bingoGame: document.getElementById('bingoGame'),
    bingoPlayerPolina: document.getElementById('bingoPlayerPolina'),
    bingoPlayerSasha: document.getElementById('bingoPlayerSasha'),
    bingoModeStep: document.getElementById('bingoModeStep'),
    bingoModeAll: document.getElementById('bingoModeAll'),
    bingoHideBtn: document.getElementById('bingoHideBtn'),
    bingoResetBtn: document.getElementById('bingoResetBtn'),
    bingoCallerBox: document.getElementById('bingoCallerBox'),
    callerBadge: document.getElementById('callerBadge'),
    callerPrevBtn: document.getElementById('callerPrevBtn'),
    callerNextBtn: document.getElementById('callerNextBtn'),
    callerText: document.getElementById('callerText'),
    bingoMarkedStat: document.getElementById('bingoMarkedStat'),
    bingoLinesStat: document.getElementById('bingoLinesStat'),
    bingoGrid: document.getElementById('bingoGrid'),

    cookieModal: document.getElementById('cookieModal'),
    cookieModalChip: document.getElementById('cookieModalChip'),
    cookieModalClose: document.getElementById('cookieModalClose'),
    crackStage: document.getElementById('crackStage'),
    cookieModalTitle: document.getElementById('cookieModalTitle'),
    crackSub: document.getElementById('crackSub'),
    crackCookieBtn: document.getElementById('crackCookieBtn'),
    cookieVisual: document.getElementById('cookieVisual'),
    revealedStage: document.getElementById('revealedStage'),
    fortuneText: document.getElementById('fortuneText'),
    fortuneImg: document.getElementById('fortuneImg'),
    downloadArtBtn: document.getElementById('downloadArtBtn'),
    cookieDoneBtn: document.getElementById('cookieDoneBtn'),

    confirmModal: document.getElementById('confirmModal'),
    confirmTitle: document.getElementById('confirmTitle'),
    confirmDesc: document.getElementById('confirmDesc'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmOkBtn: document.getElementById('confirmOkBtn'),

    confettiCanvas: document.getElementById('confettiCanvas'),
    toast: document.getElementById('toast')
  };

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2600);
  }

  function updateScrollLock() {
    const open = !els.cookieModal.hidden || !els.confirmModal.hidden;
    document.body.classList.toggle('modal-open', open);
  }

  // Гирлянда
  function initGarland() {
    const colors = ['#ffd166', '#ff5c7c', '#2ec4b6', '#4cc9f0', '#ff9f1c', '#c77dff'];
    const count = 20;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const b = document.createElement('span');
      b.className = 'bulb';
      const wave = Math.sin((i / (count - 1)) * Math.PI * 4);
      b.style.setProperty('--bulb-color', colors[i % colors.length]);
      b.style.setProperty('--drop', `${Math.round(11 + Math.abs(wave) * 13)}px`);
      b.style.setProperty('--dur', `${(1.8 + (i % 5) * 0.32).toFixed(2)}s`);
      b.style.setProperty('--delay', `${((i % 6) * 0.25).toFixed(2)}s`);
      frag.appendChild(b);
    }
    els.garlandBulbs.appendChild(frag);
  }

  // Расписание печенек
  function getSlotDate(slotNum) {
    const s = DATA.schedule.find((x) => x.slot === slotNum);
    return new Date(s.year, s.month, s.day, s.hour, s.minute, 0, 0);
  }

  function getSlotLabel(slotNum) {
    const s = DATA.schedule.find((x) => x.slot === slotNum);
    return s ? s.label : '';
  }

  function isCookieUnlockedByTime(cookie) {
    if (state.openedCookies[cookie.id] || state.earlyUnlocked[cookie.id]) return true;
    return Date.now() >= getSlotDate(cookie.slot).getTime();
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (h >= 24) {
      const d = Math.floor(h / 24);
      const remH = h % 24;
      return `${d}д ${pad(remH)}:${pad(m)}:${pad(s)}`;
    }
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  // Мягкий звук хруста печенья (Web Audio)
  function playCrunchSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        const env = Math.pow(1 - i / bufferSize, 2.2);
        data[i] = (Math.random() * 2 - 1) * env * 0.35;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      noise.connect(filter);
      filter.connect(ctx.destination);
      noise.start();
    } catch (_) {}
  }

  // Конфетти
  function burstConfetti(durationMs = 2400) {
    const canvas = els.confettiCanvas;
    canvas.hidden = false;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    const colors = ['#ffd166', '#ff5c7c', '#2ec4b6', '#4cc9f0', '#c77dff', '#ffffff'];
    const parts = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: -10 - Math.random() * 160,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.2 + Math.random() * 3.0,
      a: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.16
    }));

    cancelAnimationFrame(confettiAnimId);
    clearTimeout(confettiTimer);

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.a += p.spin;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      confettiAnimId = requestAnimationFrame(tick);
    };
    confettiAnimId = requestAnimationFrame(tick);

    confettiTimer = setTimeout(() => {
      cancelAnimationFrame(confettiAnimId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.hidden = true;
    }, durationMs);
  }

  // Вкладки
  function renderTabs() {
    els.tabBtns.forEach((btn) => {
      const active = btn.dataset.tab === state.tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    Object.keys(els.panels).forEach((key) => {
      els.panels[key].hidden = key !== state.tab;
    });
  }

  // Раздел 1: Печенья
  function renderCookies() {
    const p = state.cookiePlayer;
    els.cookiePlayerPolina.classList.toggle('is-active', p === 'polina');
    els.cookiePlayerSasha.classList.toggle('is-active', p === 'sasha');

    const list = DATA.cookies[p];
    const openedCount = list.filter((c) => state.openedCookies[c.id]).length;
    els.cookieOpenedStat.textContent = `Открыто: ${openedCount} из ${list.length}`;

    updateCountdownLabel();

    const frag = document.createDocumentFragment();
    list.forEach((cookie) => {
      const opened = Boolean(state.openedCookies[cookie.id]);
      const unlocked = isCookieUnlockedByTime(cookie);
      const timeLabel = getSlotLabel(cookie.slot);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cookie-tile';
      if (opened) {
        btn.classList.add('is-opened');
      } else if (unlocked) {
        btn.classList.add('is-ready');
      } else {
        btn.classList.add('is-locked');
      }

      const timeEl = document.createElement('span');
      timeEl.className = 'tile-time';
      timeEl.textContent = timeLabel;
      btn.appendChild(timeEl);

      if (opened) {
        const img = document.createElement('img');
        img.className = 'tile-thumb';
        img.src = cookie.img;
        img.alt = '';
        img.onerror = () => {
          const fallback = document.createElement('span');
          fallback.className = 'tile-icon';
          fallback.setAttribute('aria-hidden', 'true');
          fallback.textContent = '✨';
          img.replaceWith(fallback);
        };
        btn.appendChild(img);
      } else {
        const ico = document.createElement('span');
        ico.className = 'tile-icon';
        ico.setAttribute('aria-hidden', 'true');
        ico.textContent = unlocked ? '🥠' : '🔒';
        btn.appendChild(ico);
      }

      const st = document.createElement('span');
      st.className = 'tile-state';
      st.textContent = opened ? 'Открыто ✓' : unlocked ? 'Разломить!' : `В ${timeLabel}`;
      btn.appendChild(st);

      btn.addEventListener('click', () => handleCookieClick(cookie));
      frag.appendChild(btn);
    });

    els.cookiesGrid.innerHTML = '';
    els.cookiesGrid.appendChild(frag);
  }

  function updateCountdownLabel() {
    const now = Date.now();
    const list = DATA.cookies[state.cookiePlayer];
    const nextLocked = list.find((c) => !isCookieUnlockedByTime(c));
    if (!nextLocked) {
      els.cookieCountdown.textContent = 'Все 12 печенек доступны ✨';
      return;
    }
    const targetMs = getSlotDate(nextLocked.slot).getTime();
    const diff = targetMs - now;
    if (diff <= 0) {
      renderCookies();
      return;
    }
    els.cookieCountdown.textContent = `В ${getSlotLabel(nextLocked.slot)} · через ${formatDuration(diff)}`;
  }

  function handleCookieClick(cookie) {
    const opened = Boolean(state.openedCookies[cookie.id]);
    const unlocked = isCookieUnlockedByTime(cookie);
    const label = getSlotLabel(cookie.slot);

    if (!unlocked) {
      const diff = getSlotDate(cookie.slot).getTime() - Date.now();
      openConfirm({
        title: `Печенье на ${label} ещё греется 🥠`,
        desc: `Оно откроется по расписанию 31 декабря в ${label} (через ${formatDuration(diff)}). Хочешь подождать или открыть раньше времени?`,
        cancelLabel: 'Подожду',
        okLabel: 'Открыть раньше',
        onOk: () => {
          state.earlyUnlocked[cookie.id] = true;
          saveState();
          renderCookies();
          openCookieModal(cookie, false);
        }
      });
      return;
    }

    openCookieModal(cookie, opened);
  }

  function openCookieModal(cookie, alreadyOpened) {
    activeModalCookie = cookie;
    const playerName = state.cookiePlayer === 'polina' ? 'Полина' : 'Саша';
    const label = getSlotLabel(cookie.slot);

    els.cookieModalChip.textContent = `${playerName} · ${label}`;
    els.cookieModalTitle.textContent = `Печенье на ${label}`;
    els.cookieVisual.classList.remove('is-shaking', 'is-cracked');

    if (alreadyOpened) {
      els.crackStage.hidden = true;
      els.revealedStage.hidden = false;
      els.fortuneText.textContent = cookie.text;
      els.fortuneImg.src = cookie.img;
      els.downloadArtBtn.href = cookie.img;
      els.downloadArtBtn.download = `predskazanie-2027-${cookie.id}.jpg`;
    } else {
      els.crackStage.hidden = false;
      els.revealedStage.hidden = true;
      els.fortuneText.textContent = '';
      els.fortuneImg.src = '';
    }

    els.cookieModal.hidden = false;
    updateScrollLock();
  }

  function closeCookieModal() {
    activeModalCookie = null;
    els.cookieModal.hidden = true;
    updateScrollLock();
  }

  function crackActiveCookie() {
    if (!activeModalCookie) return;
    const cookie = activeModalCookie;
    els.crackCookieBtn.disabled = true;
    els.cookieVisual.classList.add('is-shaking');
    playCrunchSound();

    setTimeout(() => {
      els.cookieVisual.classList.remove('is-shaking');
      els.cookieVisual.classList.add('is-cracked');
    }, 340);

    setTimeout(() => {
      state.openedCookies[cookie.id] = true;
      saveState();

      els.fortuneText.textContent = cookie.text;
      els.fortuneImg.src = cookie.img;
      els.downloadArtBtn.href = cookie.img;
      els.downloadArtBtn.download = `predskazanie-2027-${cookie.id}.jpg`;

      els.crackStage.hidden = true;
      els.revealedStage.hidden = false;
      els.crackCookieBtn.disabled = false;

      renderCookies();
      burstConfetti(1900);
    }, 780);
  }

  // Раздел 2: Бинго
  function getBingoWinningCells(player) {
    const board = DATA.bingoBoards[player];
    const marked = state.bingoMarked[player] || {};
    const winCells = new Set();
    let lineCount = 0;

    BINGO_LINES.forEach((line) => {
      const complete = line.every((idx) => Boolean(marked[board[idx]]));
      if (complete) {
        lineCount += 1;
        line.forEach((idx) => winCells.add(idx));
      }
    });
    return { winCells, lineCount };
  }

  function renderBingo() {
    els.bingoShield.hidden = state.bingoUnlocked;
    els.bingoGame.hidden = !state.bingoUnlocked;
    if (!state.bingoUnlocked) return;

    const p = state.bingoPlayer;
    els.bingoPlayerPolina.classList.toggle('is-active', p === 'polina');
    els.bingoPlayerSasha.classList.toggle('is-active', p === 'sasha');
    els.bingoModeStep.classList.toggle('is-active', state.bingoMode === 'step');
    els.bingoModeAll.classList.toggle('is-active', state.bingoMode === 'all');

    const isStep = state.bingoMode === 'step';
    els.bingoCallerBox.hidden = !isStep;
    if (isStep) {
      const numStr = String(state.bingoStep).padStart(2, '0');
      els.callerBadge.textContent = `Пункт ${numStr} из 25`;
      els.callerText.textContent = DATA.bingoItems[state.bingoStep];
      els.callerPrevBtn.disabled = state.bingoStep <= 1;
      els.callerNextBtn.disabled = state.bingoStep >= 25;
    }

    const board = DATA.bingoBoards[p];
    const marked = state.bingoMarked[p] || {};
    const markedCount = Object.values(marked).filter(Boolean).length;
    const { winCells, lineCount } = getBingoWinningCells(p);

    els.bingoMarkedStat.textContent = `Отмечено: ${markedCount} из 25`;
    els.bingoLinesStat.textContent = lineCount > 0 ? `🎉 БИНГО! Линий: ${lineCount}` : 'Линий: 0';
    els.bingoLinesStat.classList.toggle('has-bingo', lineCount > 0);

    const frag = document.createDocumentFragment();
    board.forEach((itemNum, idx) => {
      const isRevealed = !isStep || itemNum <= state.bingoStep;
      const isMarked = Boolean(marked[itemNum]);
      const isCurrent = isStep && itemNum === state.bingoStep;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bingo-cell';
      if (!isRevealed) {
        btn.classList.add('is-uncalled');
        btn.disabled = true;
      } else {
        if (isCurrent) btn.classList.add('is-current');
        if (isMarked) btn.classList.add('is-marked');
        if (winCells.has(idx)) btn.classList.add('is-bingo-line');
      }

      const numSpan = document.createElement('span');
      numSpan.className = 'bingo-cell-num';
      numSpan.textContent = String(itemNum).padStart(2, '0');
      btn.appendChild(numSpan);

      if (isRevealed) {
        const txt = document.createElement('span');
        txt.className = 'bingo-cell-text';
        txt.textContent = DATA.bingoItems[itemNum];
        btn.appendChild(txt);

        btn.addEventListener('click', () => {
          const prevLines = getBingoWinningCells(p).lineCount;
          state.bingoMarked[p][itemNum] = !state.bingoMarked[p][itemNum];
          saveState();
          const nextLines = getBingoWinningCells(p).lineCount;
          renderBingo();
          if (nextLines > prevLines) {
            burstConfetti(2800);
            showToast('🎉 БИНГО! Собрана линия из 5!');
          }
        });
      }

      frag.appendChild(btn);
    });

    els.bingoGrid.innerHTML = '';
    els.bingoGrid.appendChild(frag);
  }

  // Подтверждение
  function openConfirm({ title, desc, cancelLabel = 'Отмена', okLabel = 'Да', onOk }) {
    els.confirmTitle.textContent = title;
    els.confirmDesc.textContent = desc;
    els.confirmCancelBtn.textContent = cancelLabel;
    els.confirmOkBtn.textContent = okLabel;
    confirmAction = onOk;
    els.confirmModal.hidden = false;
    updateScrollLock();
  }

  function closeConfirm() {
    confirmAction = null;
    els.confirmModal.hidden = true;
    updateScrollLock();
  }

  // События
  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.dataset.tab;
      saveState();
      renderTabs();
      if (state.tab === 'cookies') renderCookies();
      if (state.tab === 'bingo') renderBingo();
    });
  });

  els.cookiePlayerPolina.addEventListener('click', () => {
    state.cookiePlayer = 'polina';
    saveState();
    renderCookies();
  });
  els.cookiePlayerSasha.addEventListener('click', () => {
    state.cookiePlayer = 'sasha';
    saveState();
    renderCookies();
  });

  els.cookieModalClose.addEventListener('click', closeCookieModal);
  els.cookieDoneBtn.addEventListener('click', closeCookieModal);
  els.crackCookieBtn.addEventListener('click', crackActiveCookie);

  els.unlockBingoBtn.addEventListener('click', () => {
    openConfirm({
      title: 'Открыть Бинго 2026?',
      desc: 'Если вы ещё не начинаете игру, лучше оставить карточку закрытой до 31 декабря, чтобы сохранить сюрприз!',
      cancelLabel: 'Оставить закрытым',
      okLabel: 'Да, открыть',
      onOk: () => {
        state.bingoUnlocked = true;
        saveState();
        renderBingo();
      }
    });
  });

  els.bingoHideBtn.addEventListener('click', () => {
    state.bingoUnlocked = false;
    saveState();
    renderBingo();
  });

  els.bingoPlayerPolina.addEventListener('click', () => {
    state.bingoPlayer = 'polina';
    saveState();
    renderBingo();
  });
  els.bingoPlayerSasha.addEventListener('click', () => {
    state.bingoPlayer = 'sasha';
    saveState();
    renderBingo();
  });

  els.bingoModeStep.addEventListener('click', () => {
    state.bingoMode = 'step';
    saveState();
    renderBingo();
  });
  els.bingoModeAll.addEventListener('click', () => {
    state.bingoMode = 'all';
    saveState();
    renderBingo();
  });

  els.callerPrevBtn.addEventListener('click', () => {
    if (state.bingoStep > 1) {
      state.bingoStep -= 1;
      saveState();
      renderBingo();
    }
  });
  els.callerNextBtn.addEventListener('click', () => {
    if (state.bingoStep < 25) {
      state.bingoStep += 1;
      saveState();
      renderBingo();
    }
  });

  els.bingoResetBtn.addEventListener('click', () => {
    openConfirm({
      title: 'Сбросить отметки в Бинго?',
      desc: 'Все отметки на текущей карточке очистятся, а счётчик пунктов вернётся к 01.',
      cancelLabel: 'Отмена',
      okLabel: 'Сбросить',
      onOk: () => {
        state.bingoMarked[state.bingoPlayer] = {};
        state.bingoStep = 1;
        saveState();
        renderBingo();
        showToast('Карточка Бинго очищена');
      }
    });
  });

  els.confirmCancelBtn.addEventListener('click', closeConfirm);
  els.confirmOkBtn.addEventListener('click', () => {
    const fn = confirmAction;
    closeConfirm();
    if (typeof fn === 'function') fn();
  });

  // Запуск
  initGarland();
  renderTabs();
  renderCookies();
  renderBingo();

  setInterval(() => {
    if (state.tab === 'cookies') {
      updateCountdownLabel();
    }
  }, 1000);
})();
