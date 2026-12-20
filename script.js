
(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  const STORAGE_KEY = 'nexus-mind-grid-stats-v1';

  const state = {
    mode: 'pvp',
    difficulty: 'beginner',
    board: Array(9).fill(null),
    current: 'X',
    active: false,
    thinking: false,
    sound: true,
    matchNumber: 1,
    combo: 0,
    lastWinner: null,
    stats: loadStats()
  };

  // AUDIO ENGINE

  const audio = {
    context: null,

    tone(frequency, duration = 0.09, type = 'sine',
         volume = 0.035, endFrequency = frequency) {

      if (!state.sound) return;

      try {
        const AudioContext =
          window.AudioContext || window.webkitAudioContext;

        if (!AudioContext) return;

        this.context ||= new AudioContext();

        if (this.context.state === 'suspended') {
          this.context.resume();
        }

        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();

        oscillator.type = type;

        oscillator.frequency.setValueAtTime(
          frequency,
          this.context.currentTime
        );

        oscillator.frequency.exponentialRampToValueAtTime(
          Math.max(1, endFrequency),
          this.context.currentTime + duration
        );

        gain.gain.setValueAtTime(
          volume,
          this.context.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
          0.001,
          this.context.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(this.context.destination);

        oscillator.start();
        oscillator.stop(this.context.currentTime + duration);

      } catch (_) {
        // Audio is an optional enhancement.
      }
    },

    move(mark) {
      this.tone(
        mark === 'X' ? 510 : 370,
        .13,
        'triangle',
        .035,
        mark === 'X' ? 780 : 590
      );
    },

    win() {
      this.tone(440, .18, 'sine', .04, 660);

      setTimeout(() => {
        this.tone(660, .22, 'sine', .04, 990);
      }, 120);

      setTimeout(() => {
        this.tone(880, .3, 'triangle', .035, 1320);
      }, 260);
    },

    lose() {
      this.tone(300, .25, 'sawtooth', .025, 115);
    },

    draw() {
      this.tone(330, .18, 'triangle', .025, 260);
    },

    hover() {
      this.tone(720, .035, 'sine', .008, 820);
    }
  };

  // LOAD SAVED STATISTICS

  function loadStats() {

    const fallback = {
      total: 0,
      player: 0,
      ai: 0,
      draws: 0,
      streak: 0,
      bestStreak: 0
    };

    try {

      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY)
      );

      return saved && typeof saved === 'object'
        ? { ...fallback, ...saved }
        : fallback;

    } catch (_) {

      return fallback;

    }
  }

  // SAVE STATISTICS

  function saveStats() {

    try {

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(state.stats)
      );

    } catch (_) {

      showToast(
        'Statistics could not be saved in this browser.'
      );

    }

    renderStats();
  }

  function renderStats() {

    $('#stat-total').textContent =
      state.stats.total;

    $('#stat-player').textContent =
      state.stats.player;

    $('#stat-ai').textContent =
      state.stats.ai;

    $('#stat-draw').textContent =
      state.stats.draws;

    $('#stat-streak').textContent =
      state.stats.streak;

    $('#streak-fill').style.width =
      `${Math.min(100, state.stats.streak * 20)}%`;
  }

  // NOTIFICATION

  function showToast(message) {

    const toast = $('#toast');

    toast.textContent = message;

    toast.classList.add('show');

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2100);
  }

  // SCREEN NAVIGATION

  function showScreen(screenId) {

    $$('.screen').forEach(screen => {

      screen.classList.toggle(
        'active',
        screen.id === screenId
      );

    });
  }

  // MODE SELECTION

  function updateModeUI() {

    $$('.mode-card').forEach(button => {

      button.classList.toggle(
        'selected',
        button.dataset.mode === state.mode
      );

    });

    $('#difficulty-wrap').style.display =
      state.mode === 'ai' ? 'block' : 'none';

    $('#entity-o-subtitle').textContent =
      state.mode === 'ai'
        ? 'NEURAL OPPONENT / O'
        : 'PLAYER TWO / O';
  }

  // START A NEW MATCH

  function startMatch() {

    state.board = Array(9).fill(null);
    state.current = 'X';
    state.active = true;
    state.thinking = false;
    state.combo = 0;
    state.lastWinner = null;

    state.matchNumber += 1;

    $('#match-id').textContent =
      `NX-${String(state.matchNumber).padStart(4, '0')}`;

    $('#result-overlay').classList.remove('visible');

    $('#result-overlay').setAttribute(
      'aria-hidden',
      'true'
    );

    $('#entity-o-subtitle').textContent =
      state.mode === 'ai'
        ? `AI / ${state.difficulty.toUpperCase()}`
        : 'PLAYER TWO / O';

    $('#ai-message-text').textContent =
      state.mode === 'ai'
        ? 'I am listening. Make your move.'
        : 'Two minds enter. One grid awaits.';

    $('#energy-fill').style.width = '0%';
    $('#energy-value').textContent = '00%';

    $('#energy-caption').textContent =
      'BUILD YOUR MOMENTUM';

    $('#win-beam').className = 'win-beam';

    $('#board-status').classList.remove('thinking');

    $$('.cell').forEach(cell => {

      cell.className = 'cell';
      cell.disabled = false;
      cell.innerHTML = '';

    });

    updateTurnUI();

    showScreen('game-screen');
  }

  // UPDATE TURN INFORMATION

  function updateTurnUI() {

    const isX = state.current === 'X';

    $('#entity-x').classList.toggle('active', isX);
    $('#entity-o').classList.toggle('active', !isX);

    $('#turn-name').textContent =
      isX ? 'CYBER PHOENIX' : 'VOID ORACLE';

    $('#turn-name').style.color =
      isX ? 'var(--cyan)' : 'var(--purple)';

    $('.turn-readout').style.borderLeftColor =
      isX ? 'var(--cyan)' : 'var(--purple)';

    $('#turn-caption').textContent =
      state.thinking
        ? 'PROCESSING RESPONSE...'
        : 'AWAITING INPUT';

    $('#status-text').textContent =
      state.thinking
        ? 'NEURAL NETWORK PROCESSING'
        : `${isX ? 'CYBER PHOENIX' : 'VOID ORACLE'} TO MOVE`;

    $('#board-status .status-dot').style.background =
      isX ? 'var(--cyan)' : 'var(--purple)';

    $('#board-status .status-dot').style.boxShadow =
      `0 0 9px ${isX ? 'var(--cyan)' : 'var(--purple)'}`;

    $$('.cell').forEach((cell, index) => {

      cell.disabled =
        !state.active ||
        state.thinking ||
        Boolean(state.board[index]);

    });
  }

  // COMBO ENERGY

  function updateEnergy() {

    const energy = Math.min(100, state.combo * 20);

    $('#energy-fill').style.width =
      `${energy}%`;

    $('#energy-value').textContent =
      `${String(energy).padStart(2, '0')}%`;

    $('#energy-caption').textContent =
      energy >= 100
        ? 'MAXIMUM RESONANCE'
        : energy >= 60
          ? 'MOMENTUM BUILDING'
          : 'BUILD YOUR MOMENTUM';
  }

  // PLACE X OR O

  function placeMark(index) {

    if (
      !state.active ||
      state.thinking ||
      state.board[index]
    ) return;

    const mark = state.current;

    state.board[index] = mark;

    state.combo += 1;

    const cell = $(
      `.cell[data-index="${index}"]`
    );

    cell.classList.add(
      mark === 'X' ? 'mark-x' : 'mark-o'
    );

    cell.setAttribute(
      'aria-label',
      `${cell.getAttribute('aria-label')}, ${mark}`
    );

    cell.disabled = true;

    audio.move(mark);

    updateEnergy();

    const outcome = getOutcome(state.board);

    if (outcome) {

      finishMatch(outcome);

      return;
    }

    state.current =
      mark === 'X' ? 'O' : 'X';

    updateTurnUI();

    if (
      state.mode === 'ai' &&
      state.current === 'O'
    ) {
      scheduleAI();
    }
  }

  // WIN AND DRAW DETECTION

  function getOutcome(board) {

    for (const line of WIN_LINES) {

      const [a, b, c] = line;

      if (
        board[a] &&
        board[a] === board[b] &&
        board[a] === board[c]
      ) {

        return {
          winner: board[a],
          line
        };
      }
    }

    if (board.every(Boolean)) {

      return {
        winner: 'draw',
        line: []
      };
    }

    return null;
  }

  // FINISH MATCH

  function finishMatch(outcome) {

    state.active = false;
    state.thinking = false;

    state.lastWinner = outcome.winner;

    $$('.cell').forEach(cell => {
      cell.disabled = true;
    });

    if (outcome.winner === 'draw') {

      state.stats.total += 1;
      state.stats.draws += 1;
      state.stats.streak = 0;

      audio.draw();

      $('#result-emblem').textContent = '◇';

      $('#result-title').textContent =
        'GRID STALEMATE';

      $('#result-title').style.color =
        '#f1c878';

      $('#result-description').textContent =
        'Neither intelligence could claim control. The universe remains in balance.';

      $('#ai-message-text').textContent =
        'A perfect equilibrium. For now.';

      $('#status-text').textContent =
        'MATCH ENDED // DRAW';

    } else {

      state.stats.total += 1;

      const playerWon = outcome.winner === 'X';

      if (playerWon) {

        state.stats.player += 1;

        state.stats.streak += 1;

        state.stats.bestStreak = Math.max(
          state.stats.bestStreak,
          state.stats.streak
        );

      } else {

        state.stats.ai += 1;
        state.stats.streak = 0;

      }

      // Highlight winning cells

      outcome.line.forEach(index => {

        $(`.cell[data-index="${index}"]`)
          .classList.add('winner-cell');

      });

      showWinBeam(outcome.line);

      if (state.mode === 'ai' && !playerWon) {

        audio.lose();

        $('#result-emblem').textContent = '⌬';

        $('#result-title').textContent =
          'ORACLE PREVAILED';

        $('#result-title').style.color =
          'var(--purple)';

        $('#result-description').textContent =
          'The Void Oracle saw the pattern before it emerged. The grid belongs to the machine.';

        $('#ai-message-text').textContent =
          'The outcome was within my predictions.';

      } else {

        audio.win();

        $('#result-emblem').textContent = '✦';

        $('#result-title').textContent =
          playerWon
            ? 'GRID DOMINATED'
            : 'VOID ASCENDANT';

        $('#result-title').style.color =
          playerWon
            ? 'var(--cyan)'
            : 'var(--purple)';

        $('#result-description').textContent =
          `${playerWon ? 'Cyber Phoenix' : 'Void Oracle'} has aligned the grid and claimed control.`;

        $('#ai-message-text').textContent =
          playerWon
            ? 'An impressive display of intelligence.'
            : 'A decisive victory.';

      }

      $('#status-text').textContent =
        `MATCH ENDED // ${outcome.winner} WINS`;
    }

    saveStats();

    updateTurnUI();

    setTimeout(() => {

      $('#result-overlay').classList.add('visible');

      $('#result-overlay').setAttribute(
        'aria-hidden',
        'false'
      );

    }, 650);
  }

  // WINNING LINE EFFECT

  function showWinBeam(line) {

    const beam = $('#win-beam');

    const positions = {

      '0,1,2': [50, 0],
      '3,4,5': [50, 0],
      '6,7,8': [50, 0],

      '0,3,6': [50, 90],
      '1,4,7': [50, 90],
      '2,5,8': [50, 90],

      '0,4,8': [50, 45],
      '2,4,6': [50, -45]

    };

    const [top, angle] =
      positions[line.join(',')] || [50, 0];

    beam.style.top = `${top}%`;
    beam.style.left = '6%';

    beam.style.transform =
      `rotate(${angle}deg)`;

    beam.classList.add('show');
  }

  // AI THINKING

  function scheduleAI() {

    state.thinking = true;

    updateTurnUI();

    const messages = [
      'Calculating your next move...',
      'Interesting strategy.',
      'I predicted that.',
      'Your move was anticipated.'
    ];

    $('#ai-message-text').textContent =
      messages[Math.floor(Math.random() * messages.length)];

    $('#ai-message').classList.add('thinking');

    const delay =
      state.difficulty === 'beginner'
        ? 550
        : state.difficulty === 'strategic'
          ? 800
          : 1050;

    setTimeout(() => {

      if (
        !state.active ||
        state.current !== 'O'
      ) return;

      const move = chooseAIMove(
        state.board,
        state.difficulty
      );

      state.thinking = false;

      $('#ai-message').classList.remove('thinking');

      placeMark(move);

    }, delay);
  }

  // AI DIFFICULTY ENGINE

  function chooseAIMove(board, difficulty) {

    const valid = board
      .map((value, index) => value ? -1 : index)
      .filter(index => index >= 0);

    // BEGINNER: RANDOM VALID MOVE

    if (difficulty === 'beginner') {

      return valid[
        Math.floor(Math.random() * valid.length)
      ];
    }

    // Find immediate winning or blocking move

    const findImmediate = (mark) => {

      for (const index of valid) {

        const copy = board.slice();

        copy[index] = mark;

        if (getOutcome(copy)?.winner === mark) {
          return index;
        }
      }

      return null;
    };

    // First, win if possible

    const winningMove = findImmediate('O');

    if (winningMove !== null) {
      return winningMove;
    }

    // Otherwise, block player

    const blockingMove = findImmediate('X');

    if (blockingMove !== null) {
      return blockingMove;
    }

    // STRATEGIC AI

    if (difficulty === 'strategic') {

      // Take center

      if (board[4] === null) {
        return 4;
      }

      // Prefer corners

      const corners = [0, 2, 6, 8]
        .filter(index => board[index] === null);

      if (corners.length) {

        return corners[
          Math.floor(Math.random() * corners.length)
        ];
      }

      return valid[
        Math.floor(Math.random() * valid.length)
      ];
    }

    // IMPOSSIBLE AI: MINIMAX

    let bestScore = -Infinity;
    let bestMoves = [];

    for (const index of valid) {

      const copy = board.slice();

      copy[index] = 'O';

      const score = minimax(copy, false, 0);

      if (score > bestScore) {

        bestScore = score;
        bestMoves = [index];

      } else if (score === bestScore) {

        bestMoves.push(index);

      }
    }

    return bestMoves[
      Math.floor(Math.random() * bestMoves.length)
    ];
  }

  // MINIMAX ALGORITHM

  function minimax(board, isMaximizing, depth) {

    const outcome = getOutcome(board);

    if (outcome?.winner === 'O') {
      return 10 - depth;
    }

    if (outcome?.winner === 'X') {
      return depth - 10;
    }

    if (outcome?.winner === 'draw') {
      return 0;
    }

    if (isMaximizing) {

      let best = -Infinity;

      for (let i = 0; i < 9; i++) {

        if (!board[i]) {

          board[i] = 'O';

          best = Math.max(
            best,
            minimax(board, false, depth + 1)
          );

          board[i] = null;
        }
      }

      return best;
    }

    let best = Infinity;

    for (let i = 0; i < 9; i++) {

      if (!board[i]) {

        board[i] = 'X';

        best = Math.min(
          best,
          minimax(board, true, depth + 1)
        );

        board[i] = null;
      }
    }

    return best;
  }

  // RESTART MATCH

  function resetMatch() {
    startMatch();
  }

  // SOUND CONTROL

  function toggleSound() {

    state.sound = !state.sound;

    $('#sound-icon').textContent =
      state.sound ? '♫' : '♪̸';

    $('#sound-toggle').setAttribute(
      'aria-label',
      state.sound ? 'Mute sound' : 'Unmute sound'
    );

    showToast(
      state.sound ? 'Sound enabled' : 'Sound muted'
    );

    if (state.sound) {
      audio.tone(650, .08, 'sine', .025, 850);
    }
  }

  // RESET STATISTICS

  function resetStatistics() {

    if (
      !window.confirm(
        'Reset all saved NEXUS statistics?'
      )
    ) return;

    state.stats = {
      total: 0,
      player: 0,
      ai: 0,
      draws: 0,
      streak: 0,
      bestStreak: 0
    };

    saveStats();

    showToast('Statistics reset.');
  }

  // BACKGROUND PARTICLE ANIMATION

  function initParticles() {

    const canvas = $('#particle-field');
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles = [];

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    function resize() {

      const dpr = Math.min(
        window.devicePixelRatio || 1,
        2
      );

      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      particles = Array.from(
        {
          length: Math.min(
            95,
            Math.floor(width / 15)
          )
        },
        () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: Math.random() * 1.4 + .25,
          speed: Math.random() * .22 + .04,
          alpha: Math.random() * .55 + .12,
          drift: (Math.random() - .5) * .12
        })
      );
    }

    function draw() {

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {

        ctx.beginPath();

        ctx.arc(
          p.x,
          p.y,
          p.radius,
          0,
          Math.PI * 2
        );

        ctx.fillStyle =
          `rgba(139, 205, 255, ${p.alpha})`;

        ctx.fill();

        if (!reduced) {

          p.y -= p.speed;
          p.x += p.drift;

          if (p.y < -4) {

            p.y = height + 4;
            p.x = Math.random() * width;

          }

          if (p.x < -4 || p.x > width + 4) {
            p.drift *= -1;
          }
        }
      }

      if (!reduced) {
        requestAnimationFrame(draw);
      }
    }

    resize();
    draw();

    window.addEventListener('resize', resize);
  }

  // EVENT LISTENERS

  function bindEvents() {

    // Game mode

    $$('.mode-card').forEach(button => {

      button.addEventListener('click', () => {

        state.mode = button.dataset.mode;

        updateModeUI();

        audio.hover();

      });
    });

    // AI difficulty

    $$('.difficulty-option').forEach(button => {

      button.addEventListener('click', () => {

        state.difficulty = button.dataset.difficulty;

        $$('.difficulty-option').forEach(option => {

          option.classList.toggle(
            'selected',
            option === button
          );

        });

        audio.hover();

      });
    });

    // Start game

    $('#play-button').addEventListener(
      'click',
      startMatch
    );

    // Board interaction

    $$('.cell').forEach(cell => {

      cell.addEventListener('click', () => {

        placeMark(Number(cell.dataset.index));

      });

      cell.addEventListener('mouseenter', () => {

        if (!cell.disabled) {
          audio.hover();
        }

      });
    });

    // Restart

    $('#restart-button').addEventListener(
      'click',
      resetMatch
    );

    // Return to menu

    $('#menu-button').addEventListener('click', () => {

      state.active = false;
      state.thinking = false;

      $('#ai-message').classList.remove('thinking');

      $('#result-overlay').classList.remove('visible');

      showScreen('menu-screen');

    });

    // Play again

    $('#play-again-button').addEventListener(
      'click',
      startMatch
    );

    // Result menu

    $('#result-menu-button').addEventListener(
      'click',
      () => {

        $('#result-overlay').classList.remove('visible');

        $('#result-overlay').setAttribute(
          'aria-hidden',
          'true'
        );

        showScreen('menu-screen');

      }
    );

    // Sound

    $('#sound-toggle').addEventListener(
      'click',
      toggleSound
    );

    // Reset statistics

    $('#reset-stats').addEventListener(
      'click',
      resetStatistics
    );

    // Close result overlay

    $('#result-overlay').addEventListener(
      'click',
      event => {

        if (event.target === $('#result-overlay')) {

          $('#result-overlay').classList.remove('visible');

          $('#result-overlay').setAttribute(
            'aria-hidden',
            'true'
          );

        }

      }
    );

    // Escape key

    document.addEventListener('keydown', event => {

      if (
        event.key === 'Escape' &&
        $('#result-overlay').classList.contains('visible')
      ) {

        $('#result-overlay').classList.remove('visible');

        $('#result-overlay').setAttribute(
          'aria-hidden',
          'true'
        );

      }
    });
  }

  // INITIALIZE NEXUS

  updateModeUI();

  renderStats();

  bindEvents();

  initParticles();

})();
