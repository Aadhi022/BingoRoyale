(() => {
  'use strict';

  /* =========================================================
     CONSTANTS & STORAGE
     ========================================================= */
  const STORAGE_KEYS = {
    playerId: 'nr_bingo_playerId',
    name: 'nr_bingo_name',
    avatar: 'nr_bingo_avatar',
    roomCode: 'nr_bingo_roomCode',
    muted: 'nr_bingo_muted',
  };

  const SETUP_DURATION_MS = 30_000;
  const TURN_DURATION_MS = 15_000;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 27; // r = 27 -> 169.646

  const AVATAR_CATALOG = [
    { id: 'crown-fox', label: 'Crown Fox' },
    { id: 'neon-cat', label: 'Neon Cat' },
    { id: 'royal-owl', label: 'Royal Owl' },
    { id: 'mystic-wolf', label: 'Mystic Wolf' },
    { id: 'cyber-bear', label: 'Cyber Bear' },
    { id: 'golden-lion', label: 'Golden Lion' },
    { id: 'star-panda', label: 'Star Panda' },
    { id: 'velvet-raven', label: 'Velvet Raven' },
  ];

  /* =========================================================
     ILLUSTRATED SVG AVATARS (Unique gradient IDs per render)
     ========================================================= */
  let svgUid = 0;

  function renderAvatarSvg(avatarId) {
    const u = `av${++svgUid}`;
    const id = AVATAR_CATALOG.some((a) => a.id === avatarId) ? avatarId : 'crown-fox';

    switch (id) {
      case 'crown-fox':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#3B0764"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient>
            <linearGradient id="${u}fur" x1="15" y1="20" x2="65" y2="70"><stop offset="0%" stop-color="#FB923C"/><stop offset="100%" stop-color="#EA580C"/></linearGradient>
            <linearGradient id="${u}cr" x1="25" y1="6" x2="55" y2="24"><stop offset="0%" stop-color="#FFF0A8"/><stop offset="100%" stop-color="#D99B26"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <circle cx="40" cy="40" r="34" fill="#F5C451" fill-opacity="0.08"/>
          <path d="M18 22L28 40L15 44L18 22Z" fill="#EA580C"/>
          <path d="M62 22L52 40L65 44L62 22Z" fill="#EA580C"/>
          <path d="M21 26L27 38L20 40L21 26Z" fill="#FED7AA"/>
          <path d="M59 26L53 38L60 40L59 26Z" fill="#FED7AA"/>
          <path d="M17 44C17 31 28 24 40 24C52 24 63 31 63 44C63 57 52 67 40 67C28 67 17 57 17 44Z" fill="url(#${u}fur)"/>
          <path d="M20 48C27 52 33 55 40 67C47 55 53 52 60 48C58 60 49 67 40 67C31 67 22 60 20 48Z" fill="#FFF7ED"/>
          <ellipse cx="30" cy="44" rx="4.2" ry="4.6" fill="#18181B"/>
          <ellipse cx="50" cy="44" rx="4.2" ry="4.6" fill="#18181B"/>
          <circle cx="31.5" cy="42.5" r="1.5" fill="#FFF"/>
          <circle cx="51.5" cy="42.5" r="1.5" fill="#FFF"/>
          <path d="M36 53L44 53L40 58L36 53Z" fill="#1F1235"/>
          <path d="M28 23L31 12L40 19L49 12L52 23H28Z" fill="url(#${u}cr)" stroke="#FFF3C4" stroke-width="1.2" stroke-linejoin="round"/>
        </svg>`;

      case 'neon-cat':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#4C1D95"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
            <linearGradient id="${u}cat" x1="20" y1="18" x2="62" y2="68"><stop offset="0%" stop-color="#E879F9"/><stop offset="100%" stop-color="#7E22CE"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <path d="M18 18L34 30L18 42V18Z" fill="url(#${u}cat)"/>
          <path d="M62 18L46 30L62 42V18Z" fill="url(#${u}cat)"/>
          <path d="M22 24L31 31L22 37V24Z" fill="#67E8F9"/>
          <path d="M58 24L49 31L58 37V24Z" fill="#67E8F9"/>
          <rect x="17" y="27" width="46" height="39" rx="20" fill="url(#${u}cat)"/>
          <path d="M22 43C22 39 26 37 31 37H49C54 37 58 39 58 43C58 48 54 51 49 51H43L40 48L37 51H31C26 51 22 48 22 43Z" fill="#0F172A"/>
          <rect x="26" y="42" width="9" height="4" rx="2" fill="#22D3EE"/>
          <rect x="45" y="42" width="9" height="4" rx="2" fill="#22D3EE"/>
          <path d="M37 54H43L40 57.5L37 54Z" fill="#FDE047"/>
          <path d="M26 55L13 53M26 59L14 61M54 55L67 53M54 59L66 61" stroke="#F5D0FE" stroke-width="2" stroke-linecap="round"/>
        </svg>`;

      case 'royal-owl':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#1E1B4B"/><stop offset="100%" stop-color="#312E81"/></linearGradient>
            <linearGradient id="${u}body" x1="18" y1="16" x2="62" y2="70"><stop offset="0%" stop-color="#60A5FA"/><stop offset="100%" stop-color="#4338CA"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <path d="M20 20L32 28L22 36L20 20Z" fill="#F5C451"/>
          <path d="M60 20L48 28L58 36L60 20Z" fill="#F5C451"/>
          <ellipse cx="40" cy="46" rx="23" ry="24" fill="url(#${u}body)"/>
          <ellipse cx="40" cy="54" rx="14" ry="13" fill="#E0E7FF"/>
          <circle cx="30" cy="40" r="10" fill="#1E1B4B" stroke="#F5C451" stroke-width="2.2"/>
          <circle cx="50" cy="40" r="10" fill="#1E1B4B" stroke="#F5C451" stroke-width="2.2"/>
          <circle cx="30" cy="40" r="4.8" fill="#FDE047"/>
          <circle cx="50" cy="40" r="4.8" fill="#FDE047"/>
          <circle cx="31.5" cy="38.5" r="1.8" fill="#1E1B4B"/>
          <circle cx="51.5" cy="38.5" r="1.8" fill="#1E1B4B"/>
          <path d="M36 47H44L40 55L36 47Z" fill="#F5C451"/>
        </svg>`;

      case 'mystic-wolf':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#0F172A"/><stop offset="100%" stop-color="#3B0764"/></linearGradient>
            <linearGradient id="${u}coat" x1="16" y1="16" x2="64" y2="68"><stop offset="0%" stop-color="#94A3B8"/><stop offset="100%" stop-color="#334155"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <path d="M19 14L34 30L16 39L19 14Z" fill="#64748B"/>
          <path d="M61 14L46 30L64 39L61 14Z" fill="#64748B"/>
          <path d="M22 21L30 30L20 35L22 21Z" fill="#C084FC"/>
          <path d="M58 21L50 30L60 35L58 21Z" fill="#C084FC"/>
          <path d="M15 44L23 26L40 23L57 26L65 44L56 61L40 69L24 61L15 44Z" fill="url(#${u}coat)"/>
          <path d="M24 47L40 42L56 47L51 61L40 68L29 61L24 47Z" fill="#E2E8F0"/>
          <path d="M25 41L35 44L27 46L25 41Z" fill="#A855F7"/>
          <path d="M55 41L45 44L53 46L55 41Z" fill="#A855F7"/>
          <path d="M40 27L43 34L40 38L37 34L40 27Z" fill="#F5C451"/>
          <ellipse cx="40" cy="56" rx="5" ry="3.6" fill="#0F172A"/>
        </svg>`;

      case 'cyber-bear':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#064E3B"/><stop offset="100%" stop-color="#0F172A"/></linearGradient>
            <linearGradient id="${u}fur" x1="18" y1="20" x2="62" y2="68"><stop offset="0%" stop-color="#34D399"/><stop offset="100%" stop-color="#0D9488"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <circle cx="22" cy="24" r="10" fill="#0D9488"/>
          <circle cx="58" cy="24" r="10" fill="#0D9488"/>
          <circle cx="22" cy="24" r="5" fill="#F5C451"/>
          <circle cx="58" cy="24" r="5" fill="#F5C451"/>
          <rect x="16" y="23" width="48" height="44" rx="21" fill="url(#${u}fur)"/>
          <ellipse cx="40" cy="53" rx="14" ry="11" fill="#CCFBF1"/>
          <circle cx="29" cy="39" r="4.2" fill="#062825"/>
          <circle cx="51" cy="39" r="4.2" fill="#062825"/>
          <circle cx="30.5" cy="37.5" r="1.5" fill="#6EE7B7"/>
          <circle cx="52.5" cy="37.5" r="1.5" fill="#6EE7B7"/>
          <ellipse cx="40" cy="49" rx="4.8" ry="3.4" fill="#062825"/>
          <path d="M34 56Q40 60 46 56" stroke="#062825" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M22 31H58" stroke="#F5C451" stroke-width="2" stroke-dasharray="4 4" stroke-linecap="round"/>
        </svg>`;

      case 'golden-lion':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#451A03"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient>
            <linearGradient id="${u}mane" x1="10" y1="10" x2="70" y2="70"><stop offset="0%" stop-color="#FDE047"/><stop offset="50%" stop-color="#D97706"/><stop offset="100%" stop-color="#92400E"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <circle cx="40" cy="42" r="28" fill="url(#${u}mane)"/>
          <circle cx="24" cy="24" r="7" fill="#B45309"/>
          <circle cx="56" cy="24" r="7" fill="#B45309"/>
          <circle cx="40" cy="43" r="19" fill="#FBBF24"/>
          <ellipse cx="40" cy="52" rx="9" ry="7" fill="#FEF3C7"/>
          <circle cx="32" cy="40" r="3.6" fill="#291202"/>
          <circle cx="48" cy="40" r="3.6" fill="#291202"/>
          <circle cx="33" cy="39" r="1.2" fill="#FFF"/>
          <circle cx="49" cy="39" r="1.2" fill="#FFF"/>
          <path d="M36.5 47H43.5L40 51.5L36.5 47Z" fill="#78350F"/>
          <path d="M35 55Q40 58 45 55" stroke="#78350F" stroke-width="2" stroke-linecap="round"/>
        </svg>`;

      case 'star-panda':
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#831843"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <circle cx="21" cy="23" r="10" fill="#18181B"/>
          <circle cx="59" cy="23" r="10" fill="#18181B"/>
          <circle cx="40" cy="44" r="24" fill="#F8FAFC"/>
          <ellipse cx="29" cy="42" rx="7" ry="8.5" transform="rotate(-14 29 42)" fill="#18181B"/>
          <ellipse cx="51" cy="42" rx="7" ry="8.5" transform="rotate(14 51 42)" fill="#18181B"/>
          <circle cx="30" cy="42" r="2.8" fill="#FDE047"/>
          <circle cx="50" cy="42" r="2.8" fill="#FDE047"/>
          <ellipse cx="40" cy="52" rx="4.2" ry="3" fill="#18181B"/>
          <path d="M35 57Q40 61 45 57" stroke="#18181B" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="20" cy="52" r="4" fill="#F472B6" fill-opacity="0.55"/>
          <circle cx="60" cy="52" r="4" fill="#F472B6" fill-opacity="0.55"/>
          <path d="M40 16L42 21L47 21.5L43.2 24.8L44.5 30L40 27.2L35.5 30L36.8 24.8L33 21.5L38 21L40 16Z" fill="#F5C451"/>
        </svg>`;

      case 'velvet-raven':
      default:
        return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="${u}bg" x1="0" y1="0" x2="80" y2="80"><stop offset="0%" stop-color="#312E81"/><stop offset="100%" stop-color="#090D1E"/></linearGradient>
            <linearGradient id="${u}hd" x1="20" y1="15" x2="60" y2="68"><stop offset="0%" stop-color="#6366F1"/><stop offset="100%" stop-color="#1E1B4B"/></linearGradient>
          </defs>
          <rect width="80" height="80" rx="22" fill="url(#${u}bg)"/>
          <path d="M22 25C22 16 32 14 42 15C55 16 62 28 60 44C58 58 49 67 38 67C26 67 19 56 20 43L22 25Z" fill="url(#${u}hd)"/>
          <path d="M43 41L66 47L43 56V41Z" fill="#F5C451"/>
          <path d="M43 47L66 47L43 51V47Z" fill="#D99B26"/>
          <circle cx="35" cy="37" r="6" fill="#090D1E"/>
          <circle cx="35" cy="37" r="3" fill="#E879F9"/>
          <circle cx="36.2" cy="35.8" r="1.2" fill="#FFF"/>
          <path d="M24 22L36 17L30 27" stroke="#A855F7" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
    }
  }

  /* =========================================================
     WEB AUDIO SYNTH (Subtle, optional, mute-persisted)
     ========================================================= */
  class SoundEngine {
    constructor() {
      this.muted = localStorage.getItem(STORAGE_KEYS.muted) === '1';
      this.ctx = null;
    }

    ensureCtx() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem(STORAGE_KEYS.muted, this.muted ? '1' : '0');
      return this.muted;
    }

    tone(freq, duration = 0.09, type = 'sine', volume = 0.08, delay = 0) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    tap() {
      this.tone(520, 0.05, 'triangle', 0.06);
    }

    swap() {
      this.tone(420, 0.06, 'sine', 0.06, 0);
      this.tone(620, 0.07, 'sine', 0.06, 0.05);
    }

    call() {
      this.tone(587.33, 0.12, 'triangle', 0.09, 0);
      this.tone(880, 0.18, 'sine', 0.07, 0.06);
    }

    lineComplete() {
      this.tone(523.25, 0.16, 'triangle', 0.09, 0);
      this.tone(659.25, 0.18, 'triangle', 0.09, 0.08);
      this.tone(783.99, 0.24, 'triangle', 0.1, 0.16);
    }

    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.11, i * 0.1));
    }

    chat() {
      this.tone(680, 0.05, 'sine', 0.04);
    }
  }

  /* =========================================================
     CLIENT STATE
     ========================================================= */
  const sound = new SoundEngine();
  const socket = io({ autoConnect: true });

  function getOrCreatePlayerId() {
    let id = localStorage.getItem(STORAGE_KEYS.playerId);
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : `p_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);
      localStorage.setItem(STORAGE_KEYS.playerId, id);
    }
    return id;
  }

  const app = {
    playerId: getOrCreatePlayerId(),
    name: localStorage.getItem(STORAGE_KEYS.name) || '',
    avatar: localStorage.getItem(STORAGE_KEYS.avatar) || 'crown-fox',
    savedRoomCode: localStorage.getItem(STORAGE_KEYS.roomCode) || '',
    room: null,
    serverOffset: 0,
    // Setup local editing state
    setupBoard: new Array(25).fill(null),
    setupSelectedIdx: null,
    setupLocked: false,
    setupSyncedRound: null,
    // Playing state tracking for diff animations & sounds
    prevCallSeq: 0,
    prevLineIds: new Set(),
    prevPhase: null,
    isCalling: false,
    // Chat
    chatOpen: false,
    unreadCount: 0,
    renderedChatIds: new Set(),
    // Post-game board inspector
    inspectPlayerId: null,
    // Timers
    timerRaf: null,
  };

  /* =========================================================
     DOM REFERENCES
     ========================================================= */
  const els = {
    views: {
      home: document.getElementById('view-home'),
      lobby: document.getElementById('view-lobby'),
      setup: document.getElementById('view-setup'),
      playing: document.getElementById('view-playing'),
    },
    headerRoomPill: document.getElementById('header-room-pill'),
    headerRoomCode: document.getElementById('header-room-code'),
    soundToggleBtn: document.getElementById('sound-toggle-btn'),
    soundIconOn: document.getElementById('sound-icon-on'),
    soundIconOff: document.getElementById('sound-icon-off'),
    chatToggleBtn: document.getElementById('chat-toggle-btn'),
    chatUnreadBadge: document.getElementById('chat-unread-badge'),
    leaveRoomBtn: document.getElementById('leave-room-btn'),
    // Home
    rejoinBanner: document.getElementById('rejoin-banner'),
    rejoinMeta: document.getElementById('rejoin-meta'),
    rejoinBtn: document.getElementById('rejoin-btn'),
    rejoinDismissBtn: document.getElementById('rejoin-dismiss-btn'),
    nameInput: document.getElementById('player-name-input'),
    avatarPicker: document.getElementById('avatar-picker'),
    selectedAvatarName: document.getElementById('selected-avatar-name'),
    createRoomBtn: document.getElementById('create-room-btn'),
    roomCodeInput: document.getElementById('room-code-input'),
    joinRoomBtn: document.getElementById('join-room-btn'),
    homeError: document.getElementById('home-error'),
    // Lobby
    lobbyRoomCode: document.getElementById('lobby-room-code'),
    copyCodeBtn: document.getElementById('copy-code-btn'),
    copyCodeLabel: document.getElementById('copy-code-label'),
    lobbyPlayerCount: document.getElementById('lobby-player-count'),
    lobbySeats: document.getElementById('lobby-seats'),
    lobbyLeaveBtn: document.getElementById('lobby-leave-btn'),
    lobbyWaitNote: document.getElementById('lobby-wait-note'),
    startGameBtn: document.getElementById('start-game-btn'),
    // Setup
    setupRoundBadge: document.getElementById('setup-round-badge'),
    setupInstruction: document.getElementById('setup-instruction'),
    setupTimerOrb: document.getElementById('setup-timer-orb'),
    setupTimerRing: document.getElementById('setup-timer-ring'),
    setupTimerText: document.getElementById('setup-timer-text'),
    setupBoard: document.getElementById('setup-board'),
    setupLockedOverlay: document.getElementById('setup-locked-overlay'),
    setupFilledCount: document.getElementById('setup-filled-count'),
    setupFilledBar: document.getElementById('setup-filled-bar'),
    setupNextNum: document.getElementById('setup-next-num'),
    setupAutofillBtn: document.getElementById('setup-autofill-btn'),
    setupClearBtn: document.getElementById('setup-clear-btn'),
    setupReadyBtn: document.getElementById('setup-ready-btn'),
    setupPlayerPills: document.getElementById('setup-player-pills'),
    // Playing
    gamePlayerBar: document.getElementById('game-player-bar'),
    turnIndicatorDot: document.getElementById('turn-indicator-dot'),
    turnStatusText: document.getElementById('turn-status-text'),
    turnTimerPill: document.getElementById('turn-timer-pill'),
    turnBarFill: document.getElementById('turn-bar-fill'),
    lastCalledBadge: document.getElementById('last-called-badge'),
    lastCalledNumber: document.getElementById('last-called-number'),
    lastCalledMeta: document.getElementById('last-called-meta'),
    bingoLetters: Array.from(document.querySelectorAll('.bingo-letter')),
    bingoLineCaption: document.getElementById('bingo-line-caption'),
    playBoardFrame: document.getElementById('play-board-frame'),
    playBoard: document.getElementById('play-board'),
    playLinesSvg: document.getElementById('play-lines-svg'),
    calledCount: document.getElementById('called-count'),
    calledHistory: document.getElementById('called-history'),
    // Game Over Modal
    modalGameover: document.getElementById('modal-gameover'),
    gameoverBadge: document.getElementById('gameover-badge'),
    gameoverTitle: document.getElementById('gameover-title'),
    gameoverWinners: document.getElementById('gameover-winners'),
    inspectTabs: document.getElementById('inspect-tabs'),
    inspectBoardMeta: document.getElementById('inspect-board-meta'),
    inspectBoard: document.getElementById('inspect-board'),
    inspectLinesSvg: document.getElementById('inspect-lines-svg'),
    gameoverLeaveBtn: document.getElementById('gameover-leave-btn'),
    rematchStatus: document.getElementById('rematch-status'),
    rematchBtn: document.getElementById('rematch-btn'),
    // Chat
    chatDrawer: document.getElementById('chat-drawer'),
    chatRoomTag: document.getElementById('chat-room-tag'),
    chatCloseBtn: document.getElementById('chat-close-btn'),
    chatMessages: document.getElementById('chat-messages'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    // Layers
    reactionLayer: document.getElementById('reaction-layer'),
    toastContainer: document.getElementById('toast-container'),
  };

  /* =========================================================
     HELPERS
     ========================================================= */
  function showToast(text, isError = false) {
    const el = document.createElement('div');
    el.className = isError ? 'toast error' : 'toast';
    el.textContent = text;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function showHomeError(msg) {
    if (!msg) {
      els.homeError.classList.add('hidden');
      els.homeError.textContent = '';
      return;
    }
    els.homeError.textContent = msg;
    els.homeError.classList.remove('hidden');
  }

  function switchView(name) {
    Object.entries(els.views).forEach(([key, section]) => {
      section.classList.toggle('active', key === name);
    });
    const inRoom = name !== 'home';
    els.headerRoomPill.classList.toggle('hidden', !inRoom);
    els.chatToggleBtn.classList.toggle('hidden', !inRoom);
    els.leaveRoomBtn.classList.toggle('hidden', !inRoom);
    if (!inRoom) {
      setChatOpen(false);
      els.modalGameover.classList.add('hidden');
    }
  }

  function getCrownSvg() {
    return `<svg viewBox="0 0 28 22" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M2 18L5 5L10.5 11L14 2L17.5 11L23 5L26 18H2Z" fill="#F5C451" stroke="#FFF4C2" stroke-width="1.3" stroke-linejoin="round"/>
      <rect x="3" y="19.2" width="22" height="2.4" rx="1.2" fill="#D99B26"/>
    </svg>`;
  }

  function updateSoundIcons() {
    els.soundIconOn.classList.toggle('hidden', sound.muted);
    els.soundIconOff.classList.toggle('hidden', !sound.muted);
  }

  function getNextMissingNumber(board) {
    const used = new Set(board.filter((v) => Number.isInteger(v)));
    for (let n = 1; n <= 25; n++) {
      if (!used.has(n)) return n;
    }
    return null;
  }

  function isBoardComplete(board) {
    return Array.isArray(board) && board.length === 25 && board.every((v) => Number.isInteger(v) && v >= 1 && v <= 25);
  }

  function randomShuffleBoard() {
    const nums = Array.from({ length: 25 }, (_, i) => i + 1);
    for (let i = nums.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    return nums;
  }

  function copyRoomCode() {
    const code = app.room?.code;
    if (!code) return;
    navigator.clipboard?.writeText(code).then(
      () => {
        els.copyCodeLabel.textContent = 'Copied!';
        showToast(`Room code ${code} copied`);
        setTimeout(() => {
          els.copyCodeLabel.textContent = 'Copy';
        }, 1600);
      },
      () => {
        showToast(`Room code: ${code}`);
      }
    );
  }

  function saveActiveRoom(code, playerId) {
    if (playerId) {
      app.playerId = playerId;
      localStorage.setItem(STORAGE_KEYS.playerId, playerId);
    }
    app.savedRoomCode = code;
    localStorage.setItem(STORAGE_KEYS.roomCode, code);
  }

  function clearActiveRoom() {
    app.savedRoomCode = '';
    localStorage.removeItem(STORAGE_KEYS.roomCode);
  }

  /* =========================================================
     HOME VIEW: PROFILE & AVATAR PICKER
     ========================================================= */
  function initAvatarPicker() {
    els.avatarPicker.innerHTML = '';
    for (const av of AVATAR_CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'avatar-option';
      btn.dataset.avatarId = av.id;
      btn.title = av.label;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-label', av.label);
      btn.innerHTML = renderAvatarSvg(av.id);
      btn.addEventListener('click', () => {
        app.avatar = av.id;
        localStorage.setItem(STORAGE_KEYS.avatar, av.id);
        sound.tap();
        updateSelectedAvatarUI();
      });
      els.avatarPicker.appendChild(btn);
    }
    updateSelectedAvatarUI();
  }

  function updateSelectedAvatarUI() {
    const buttons = els.avatarPicker.querySelectorAll('.avatar-option');
    buttons.forEach((btn) => {
      const active = btn.dataset.avatarId === app.avatar;
      btn.classList.toggle('selected', active);
      btn.setAttribute('aria-checked', String(active));
    });
    const found = AVATAR_CATALOG.find((a) => a.id === app.avatar);
    els.selectedAvatarName.textContent = found ? found.label : '';
  }

  function checkSavedSessionBanner() {
    if (!app.savedRoomCode) {
      els.rejoinBanner.classList.add('hidden');
      return;
    }
    socket.emit(
      'room:check',
      { code: app.savedRoomCode, playerId: app.playerId, name: app.name },
      (res) => {
        if (res && res.ok) {
          const phaseLabel =
            res.phase === 'lobby'
              ? 'In Lobby'
              : res.phase === 'setup'
              ? 'Board Setup'
              : res.phase === 'playing'
              ? 'In Progress'
              : 'Summary';
          els.rejoinMeta.textContent = `Room ${res.code} • ${phaseLabel} • ${res.playerCount} player${res.playerCount === 1 ? '' : 's'}`;
          els.rejoinBanner.classList.remove('hidden');
        } else {
          clearActiveRoom();
          els.rejoinBanner.classList.add('hidden');
        }
      }
    );
  }

  function validateProfileName() {
    const raw = els.nameInput.value.replace(/\s+/g, ' ').trim();
    if (!raw) {
      showHomeError('Please enter your display name first.');
      els.nameInput.focus();
      return null;
    }
    app.name = raw.slice(0, 18);
    els.nameInput.value = app.name;
    localStorage.setItem(STORAGE_KEYS.name, app.name);
    showHomeError('');
    return app.name;
  }

  /* =========================================================
     RENDER: ROOM STATE DISPATCHER
     ========================================================= */
  function applyRoomState(state) {
    const isNewRoom = !app.room || app.room.code !== state.code;
    if (isNewRoom) {
      app.renderedChatIds.clear();
      els.chatMessages.innerHTML = '';
      app.unreadCount = 0;
      updateUnreadBadge();
      app.prevCallSeq = 0;
      app.prevLineIds = new Set();
      app.setupSyncedRound = null;
      app.inspectPlayerId = null;
    }

    app.room = state;
    app.serverOffset = state.serverNow - Date.now();
    app.isCalling = false;

    els.headerRoomCode.textContent = state.code;
    els.chatRoomTag.textContent = state.code;

    // Sync chat history cleanly (deduplicated)
    if (Array.isArray(state.chat)) {
      for (const msg of state.chat) {
        appendChatMessage(msg, false);
      }
    }

    const phaseChanged = app.prevPhase !== state.phase;
    app.prevPhase = state.phase;

    if (state.phase === 'lobby') {
      els.modalGameover.classList.add('hidden');
      switchView('lobby');
      renderLobby(state);
    } else if (state.phase === 'setup') {
      els.modalGameover.classList.add('hidden');
      if (app.setupSyncedRound !== state.roundNumber) {
        app.setupSyncedRound = state.roundNumber;
        app.setupBoard = Array.isArray(state.me.board) ? state.me.board.slice() : new Array(25).fill(null);
        app.setupSelectedIdx = null;
      }
      app.setupLocked = Boolean(state.me.ready);
      if (app.setupLocked && Array.isArray(state.me.board)) {
        app.setupBoard = state.me.board.slice();
      }
      switchView('setup');
      renderSetup(state);
    } else if (state.phase === 'playing') {
      els.modalGameover.classList.add('hidden');
      switchView('playing');
      renderPlaying(state);
    } else if (state.phase === 'finished') {
      switchView('playing');
      renderPlaying(state);
      renderGameOverModal(state);
      if (phaseChanged) {
        sound.win();
      }
    }

    startTimerLoop();
  }

  /* =========================================================
     RENDER: LOBBY
     ========================================================= */
  function renderLobby(state) {
    els.lobbyRoomCode.textContent = state.code;
    els.lobbyPlayerCount.textContent = `${state.players.length} / ${state.maxPlayers}`;

    els.lobbySeats.innerHTML = '';
    for (let i = 0; i < state.maxPlayers; i++) {
      const p = state.players[i];
      const card = document.createElement('div');

      if (!p) {
        card.className = 'seat-card empty';
        const label = document.createElement('span');
        label.textContent = `Seat ${i + 1}`;
        label.style.fontWeight = '700';
        label.style.fontSize = '0.84rem';
        const sub = document.createElement('span');
        sub.textContent = 'Open';
        sub.style.fontSize = '0.72rem';
        card.appendChild(label);
        card.appendChild(sub);
        els.lobbySeats.appendChild(card);
        continue;
      }

      card.className = 'seat-card' + (p.id === state.me.id ? ' is-self' : '');
      card.dataset.playerId = p.id;

      const wrap = document.createElement('div');
      wrap.className = 'seat-avatar-wrap';
      wrap.innerHTML = renderAvatarSvg(p.avatar);

      if (p.isHost) {
        const crown = document.createElement('div');
        crown.className = 'crown-badge';
        crown.innerHTML = getCrownSvg();
        wrap.appendChild(crown);
      }

      const dot = document.createElement('span');
      dot.className = 'conn-dot' + (!p.connected ? (p.reconnecting ? ' reconnecting' : ' offline') : '');
      wrap.appendChild(dot);

      const nameEl = document.createElement('div');
      nameEl.className = 'seat-name';
      nameEl.textContent = p.name + (p.id === state.me.id ? ' (You)' : '');

      const tag = document.createElement('div');
      if (!p.connected) {
        tag.className = 'seat-tag recon-tag';
        tag.textContent = p.reconnecting ? 'Reconnecting...' : 'Offline';
      } else if (p.isHost) {
        tag.className = 'seat-tag host-tag';
        tag.textContent = 'HOST';
      } else {
        tag.className = 'seat-tag';
        tag.textContent = 'READY';
      }

      card.appendChild(wrap);
      card.appendChild(nameEl);
      card.appendChild(tag);
      els.lobbySeats.appendChild(card);
    }

    const canStart = state.me.isHost && state.players.length >= state.minPlayers;
    els.startGameBtn.classList.toggle('hidden', !state.me.isHost);
    els.startGameBtn.disabled = !canStart;

    if (!state.me.isHost) {
      els.lobbyWaitNote.textContent = 'Waiting for the host to start the game...';
    } else if (state.players.length < state.minPlayers) {
      els.lobbyWaitNote.textContent = `Need ${state.minPlayers - state.players.length} more player to start.`;
    } else {
      els.lobbyWaitNote.textContent = 'Ready to deal!';
    }
  }

  /* =========================================================
     RENDER: SETUP
     ========================================================= */
  function renderSetup(state) {
    els.setupRoundBadge.textContent = `Round ${state.roundNumber}`;
    els.setupLockedOverlay.classList.toggle('hidden', !app.setupLocked);

    const filledCount = app.setupBoard.filter((v) => Number.isInteger(v)).length;
    const nextNum = getNextMissingNumber(app.setupBoard);
    els.setupFilledCount.textContent = `${filledCount} / 25`;
    els.setupFilledBar.style.width = `${(filledCount / 25) * 100}%`;
    els.setupNextNum.textContent = nextNum === null ? '✓' : String(nextNum);

    if (app.setupLocked) {
      els.setupInstruction.textContent = 'Your board is locked in! Waiting for other players...';
    } else if (app.setupSelectedIdx !== null) {
      els.setupInstruction.textContent = `Selected #${app.setupBoard[app.setupSelectedIdx]} — tap another tile to swap or move it.`;
    } else if (filledCount < 25) {
      els.setupInstruction.textContent = `Tap empty tiles to place ${nextNum}, tap filled tiles to swap, or press Auto-Fill.`;
    } else {
      els.setupInstruction.textContent = 'All 25 tiles placed! Tap any two tiles to swap, or lock in with Ready!';
    }

    els.setupAutofillBtn.disabled = app.setupLocked;
    els.setupClearBtn.disabled = app.setupLocked || filledCount === 0;
    els.setupReadyBtn.disabled = app.setupLocked || filledCount !== 25;
    els.setupReadyBtn.querySelector('span').textContent = app.setupLocked ? 'Locked In' : 'Ready!';

    renderSetupGrid();

    // Readiness pills
    els.setupPlayerPills.innerHTML = '';
    for (const p of state.players) {
      const row = document.createElement('div');
      row.className = 'status-pill-row';
      row.dataset.playerId = p.id;

      const left = document.createElement('div');
      left.className = 'status-pill-left';
      const av = document.createElement('div');
      av.className = 'status-pill-avatar';
      av.innerHTML = renderAvatarSvg(p.avatar);
      const nm = document.createElement('span');
      nm.className = 'status-pill-name';
      nm.textContent = p.name + (p.id === state.me.id ? ' (You)' : '');
      left.appendChild(av);
      left.appendChild(nm);

      const badge = document.createElement('span');
      if (!p.connected) {
        badge.className = 'ready-badge waiting';
        badge.textContent = p.reconnecting ? 'Reconnecting' : 'Offline';
      } else if (p.ready) {
        badge.className = 'ready-badge';
        badge.textContent = 'Ready';
      } else {
        badge.className = 'ready-badge waiting';
        badge.textContent = 'Arranging';
      }

      row.appendChild(left);
      row.appendChild(badge);
      els.setupPlayerPills.appendChild(row);
    }
  }

  function renderSetupGrid(popIndices = []) {
    els.setupBoard.innerHTML = '';
    const popSet = new Set(popIndices);
    const nextNum = getNextMissingNumber(app.setupBoard);

    for (let i = 0; i < 25; i++) {
      const val = app.setupBoard[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cell';
      btn.disabled = app.setupLocked;

      if (val === null) {
        btn.classList.add('empty');
        btn.textContent = app.setupSelectedIdx !== null ? '⇄' : (nextNum ? `+${nextNum}` : '');
      } else {
        btn.textContent = String(val);
      }

      if (app.setupSelectedIdx === i) {
        btn.classList.add('swap-selected');
      }
      if (popSet.has(i)) {
        btn.classList.add('pop');
      }

      btn.addEventListener('click', () => handleSetupCellClick(i));
      els.setupBoard.appendChild(btn);
    }
  }

  function syncSetupDraft() {
    socket.emit('setup:draft', { board: app.setupBoard });
  }

  function handleSetupCellClick(idx) {
    if (app.setupLocked || !app.room || app.room.phase !== 'setup') return;
    const val = app.setupBoard[idx];

    // If a cell is already selected -> swap/move/deselect
    if (app.setupSelectedIdx !== null) {
      if (app.setupSelectedIdx === idx) {
        app.setupSelectedIdx = null;
        sound.tap();
        renderSetup(app.room);
        return;
      }
      const from = app.setupSelectedIdx;
      const temp = app.setupBoard[from];
      app.setupBoard[from] = app.setupBoard[idx];
      app.setupBoard[idx] = temp;
      app.setupSelectedIdx = null;
      sound.swap();
      syncSetupDraft();
      renderSetup(app.room);
      renderSetupGrid([from, idx]);
      return;
    }

    // Nothing selected: if empty -> manual fill next number 1..25
    if (val === null) {
      const next = getNextMissingNumber(app.setupBoard);
      if (next !== null) {
        app.setupBoard[idx] = next;
        sound.tap();
        syncSetupDraft();
        renderSetup(app.room);
        renderSetupGrid([idx]);
      }
      return;
    }

    // Nothing selected & tile filled -> select it for tap-to-swap
    app.setupSelectedIdx = idx;
    sound.tap();
    renderSetup(app.room);
  }

  /* =========================================================
     RENDER: PLAYING
     ========================================================= */
  function renderPlaying(state) {
    const calledSet = new Set(state.calledNumbers);
    const isMyTurn = state.phase === 'playing' && state.turnPlayerId === state.me.id;
    const activePlayer = state.players.find((p) => p.id === state.turnPlayerId);

    // 1. Player Bar (Strict Privacy: avatar, name, connection status, active turn glow ONLY)
    els.gamePlayerBar.innerHTML = '';
    for (const p of state.players) {
      const isTurn = state.phase === 'playing' && p.id === state.turnPlayerId;
      const chip = document.createElement('div');
      chip.className = 'player-chip' + (isTurn ? ' active-turn' : '') + (!p.connected ? ' disconnected' : '');
      chip.dataset.playerId = p.id;

      const wrap = document.createElement('div');
      wrap.className = 'chip-avatar-wrap';
      wrap.innerHTML = renderAvatarSvg(p.avatar);

      if (p.isHost) {
        const crown = document.createElement('div');
        crown.className = 'crown-badge';
        crown.style.width = '18px';
        crown.style.height = '14px';
        crown.style.top = '-8px';
        crown.innerHTML = getCrownSvg();
        wrap.appendChild(crown);
      }

      const dot = document.createElement('span');
      dot.className = 'conn-dot' + (!p.connected ? (p.reconnecting ? ' reconnecting' : ' offline') : '');
      dot.style.width = '11px';
      dot.style.height = '11px';
      wrap.appendChild(dot);

      const info = document.createElement('div');
      info.className = 'chip-info';
      const nm = document.createElement('div');
      nm.className = 'chip-name';
      nm.textContent = p.name + (p.id === state.me.id ? ' (You)' : '');

      const st = document.createElement('div');
      if (!p.connected) {
        st.className = 'chip-status reconnecting';
        st.textContent = p.reconnecting ? 'Reconnecting...' : 'Offline';
      } else if (state.phase === 'finished' && state.winnerIds?.includes(p.id)) {
        st.className = 'chip-status';
        st.style.color = '#FFE082';
        st.textContent = 'Winner!';
      } else if (isTurn) {
        st.className = 'chip-status';
        st.textContent = p.id === state.me.id ? 'Your turn' : 'Calling...';
      } else {
        st.className = 'chip-status';
        st.textContent = 'Waiting';
      }

      info.appendChild(nm);
      info.appendChild(st);
      chip.appendChild(wrap);
      chip.appendChild(info);
      els.gamePlayerBar.appendChild(chip);
    }

    // 2. Turn Status & Last Called Spotlight
    els.turnIndicatorDot.classList.toggle('my-turn', isMyTurn);
    els.turnStatusText.classList.toggle('my-turn', isMyTurn);
    if (state.phase === 'finished') {
      els.turnStatusText.textContent = 'Match Complete';
      els.turnTimerPill.textContent = 'END';
      els.turnBarFill.style.width = '0%';
    } else if (isMyTurn) {
      els.turnStatusText.textContent = 'YOUR TURN — Pick a number!';
    } else if (activePlayer) {
      els.turnStatusText.textContent = activePlayer.connected
        ? `${activePlayer.name}'s turn to call`
        : `${activePlayer.name} disconnected (auto-call)...`;
    }

    const last = state.lastCalled;
    if (last) {
      els.lastCalledBadge.classList.remove('empty');
      els.lastCalledNumber.textContent = String(last.number);
      els.lastCalledMeta.textContent = last.auto ? `Auto (${last.byName})` : `by ${last.byName}`;
      if (last.seq !== app.prevCallSeq) {
        app.prevCallSeq = last.seq;
        sound.call();
        els.lastCalledBadge.classList.remove('pop-number');
        void els.lastCalledBadge.offsetWidth;
        els.lastCalledBadge.classList.add('pop-number');
      }
    } else {
      els.lastCalledBadge.classList.add('empty');
      els.lastCalledNumber.textContent = '--';
      els.lastCalledMeta.textContent = 'No calls yet';
    }

    // 3. Private B-I-N-G-O Letters (Self Only)
    const lineCount = state.me.lineCount || 0;
    els.bingoLetters.forEach((el, idx) => {
      el.classList.toggle('lit', idx < lineCount);
    });
    els.bingoLineCaption.textContent = `${lineCount} / 5 lines`;

    // Detect newly completed lines for sound & strike animation
    const currentLineIds = new Set((state.me.completedLines || []).map((l) => l.id));
    const newlyCompletedIds = [];
    for (const id of currentLineIds) {
      if (!app.prevLineIds.has(id)) newlyCompletedIds.push(id);
    }
    if (newlyCompletedIds.length > 0 && state.phase === 'playing') {
      sound.lineComplete();
    }

    // 4. Private 5x5 Board
    els.playBoardFrame.classList.toggle('my-turn-glow', isMyTurn);
    els.playBoard.classList.toggle('my-turn', isMyTurn);
    els.playBoard.classList.toggle('not-my-turn', !isMyTurn);

    const lineCells = new Set();
    for (const line of state.me.completedLines || []) {
      for (const c of line.cells) lineCells.add(c);
    }

    els.playBoard.innerHTML = '';
    for (let i = 0; i < 25; i++) {
      const num = state.me.board[i];
      const marked = calledSet.has(num);
      const isLatest = last && last.number === num;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cell';
      btn.textContent = num == null ? '' : String(num);
      btn.dataset.index = String(i);

      if (marked) btn.classList.add('marked');
      if (isLatest) btn.classList.add('just-called');
      if (lineCells.has(i)) btn.classList.add('in-line');

      btn.disabled = !isMyTurn || marked;
      btn.addEventListener('click', () => handleCallNumber(num));
      els.playBoard.appendChild(btn);
    }

    // Draw SVG glowing strike-through beams accurately over cells
    drawStrikeLines(els.playBoard, els.playLinesSvg, state.me.completedLines || [], newlyCompletedIds, 'play');
    app.prevLineIds = currentLineIds;

    // 5. Called History Ribbon
    els.calledCount.textContent = String(state.calledNumbers.length);
    els.calledHistory.innerHTML = '';
    for (let i = state.calledNumbers.length - 1; i >= 0; i--) {
      const n = state.calledNumbers[i];
      const chip = document.createElement('span');
      chip.className = 'history-chip' + (i === state.calledNumbers.length - 1 ? ' latest' : '');
      chip.textContent = String(n);
      els.calledHistory.appendChild(chip);
    }
  }

  function handleCallNumber(num) {
    if (!app.room || app.room.phase !== 'playing') return;
    if (app.room.turnPlayerId !== app.room.me.id) return;
    if (app.isCalling) return;
    if (app.room.calledNumbers.includes(num)) return;

    app.isCalling = true;
    sound.tap();
    socket.emit('game:call', { number: num }, (res) => {
      if (!res || !res.ok) {
        app.isCalling = false;
        if (res && res.error) showToast(res.error, true);
      }
    });
  }

  /* =========================================================
     SVG STRIKE-THROUGH LINE RENDERER (Exact Cell Centers)
     ========================================================= */
  function drawStrikeLines(gridEl, svgEl, lines, animateIds = [], prefix = 'play') {
    const gradId = `${prefix}StrikeGrad`;
    const glowId = `${prefix}StrikeGlow`;

    svgEl.innerHTML = `
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#C084FC" />
          <stop offset="32%" stop-color="#FFE082" />
          <stop offset="68%" stop-color="#F5C451" />
          <stop offset="100%" stop-color="#A855F7" />
        </linearGradient>
        <filter id="${glowId}" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
    `;

    if (!lines.length) return;
    const animateSet = new Set(animateIds);

    requestAnimationFrame(() => {
      const gridRect = gridEl.getBoundingClientRect();
      if (!gridRect.width || !gridRect.height) return;

      svgEl.setAttribute('viewBox', `0 0 ${gridRect.width} ${gridRect.height}`);
      const cells = gridEl.querySelectorAll('.cell');

      for (const line of lines) {
        const firstCell = cells[line.cells[0]];
        const lastCell = cells[line.cells[line.cells.length - 1]];
        if (!firstCell || !lastCell) continue;

        const r1 = firstCell.getBoundingClientRect();
        const r2 = lastCell.getBoundingClientRect();
        const x1 = r1.left - gridRect.left + r1.width / 2;
        const y1 = r1.top - gridRect.top + r1.height / 2;
        const x2 = r2.left - gridRect.left + r2.width / 2;
        const y2 = r2.top - gridRect.top + r2.height / 2;

        // Extend slightly past cell centers for a bold pen-and-paper strike feel
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const pad = Math.min(r1.width, r1.height) * 0.24;
        const sx = x1 - (dx / len) * pad;
        const sy = y1 - (dy / len) * pad;
        const ex = x2 + (dx / len) * pad;
        const ey = y2 + (dy / len) * pad;

        const el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        el.setAttribute('x1', sx.toFixed(1));
        el.setAttribute('y1', sy.toFixed(1));
        el.setAttribute('x2', ex.toFixed(1));
        el.setAttribute('y2', ey.toFixed(1));
        el.setAttribute('stroke', `url(#${gradId})`);
        el.setAttribute('stroke-width', prefix === 'inspect' ? '6.5' : '9.5');
        el.setAttribute('stroke-linecap', 'round');
        el.setAttribute('filter', `url(#${glowId})`);
        el.setAttribute('opacity', '0.92');

        if (animateSet.has(line.id)) {
          el.classList.add('strike-line', 'animate-draw');
        }

        svgEl.appendChild(el);
      }
    });
  }

  /* =========================================================
     POST-GAME MODAL & FINAL BOARD INSPECTOR
     ========================================================= */
  function renderGameOverModal(state) {
    els.modalGameover.classList.remove('hidden');

    const finalBoards = state.finalBoards || [];
    const winners = finalBoards.filter((b) => b.isWinner);
    const isCoWin = winners.length > 1;
    const iWon = winners.some((w) => w.id === state.me.id);

    els.gameoverBadge.textContent = isCoWin ? 'SIMULTANEOUS BINGO' : 'MATCH COMPLETE';
    els.gameoverTitle.textContent = isCoWin
      ? 'CO-WINNERS!'
      : iWon
      ? 'YOU WON BINGO!'
      : `${winners[0]?.name || 'Player'} Wins!`;

    els.gameoverWinners.innerHTML = '';
    for (const w of winners) {
      const pill = document.createElement('div');
      pill.className = 'winner-pill';
      const av = document.createElement('div');
      av.className = 'winner-pill-avatar';
      av.innerHTML = renderAvatarSvg(w.avatar);
      const txt = document.createElement('span');
      txt.textContent = `${w.name} • ${w.lineCount} lines`;
      pill.appendChild(av);
      pill.appendChild(txt);
      els.gameoverWinners.appendChild(pill);
    }

    // Tabs to inspect everyone's final boards
    if (!app.inspectPlayerId || !finalBoards.some((b) => b.id === app.inspectPlayerId)) {
      app.inspectPlayerId = winners[0]?.id || state.me.id;
    }

    els.inspectTabs.innerHTML = '';
    for (const b of finalBoards) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'inspect-tab' + (b.id === app.inspectPlayerId ? ' active' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(b.id === app.inspectPlayerId));

      const nm = document.createElement('span');
      nm.textContent = (b.isWinner ? '👑 ' : '') + b.name;
      const ln = document.createElement('span');
      ln.className = 'tab-lines';
      ln.textContent = `(${b.lineCount})`;

      tab.appendChild(nm);
      tab.appendChild(ln);
      tab.addEventListener('click', () => {
        app.inspectPlayerId = b.id;
        sound.tap();
        renderGameOverModal(app.room);
      });
      els.inspectTabs.appendChild(tab);
    }

    const activeBoard = finalBoards.find((b) => b.id === app.inspectPlayerId) || finalBoards[0];
    if (activeBoard) {
      els.inspectBoardMeta.textContent = `${activeBoard.name}'s Final Board — ${activeBoard.lineCount} completed line${activeBoard.lineCount === 1 ? '' : 's'}`;
      const calledSet = new Set(state.calledNumbers);
      els.inspectBoard.innerHTML = '';
      for (let i = 0; i < 25; i++) {
        const num = activeBoard.board[i];
        const cell = document.createElement('div');
        cell.className = 'cell' + (calledSet.has(num) ? ' marked' : '');
        cell.textContent = num == null ? '' : String(num);
        els.inspectBoard.appendChild(cell);
      }
      drawStrikeLines(els.inspectBoard, els.inspectLinesSvg, activeBoard.completedLines || [], [], 'inspect');
    }

    // Rematch readiness
    const connectedPlayers = state.players.filter((p) => p.connected);
    const readyCount = connectedPlayers.filter((p) => p.rematchReady).length;
    const totalNeeded = Math.max(2, connectedPlayers.length);
    els.rematchStatus.textContent = `${readyCount} / ${totalNeeded} ready`;
    els.rematchBtn.textContent = state.me.rematchReady ? 'Cancel Ready' : 'Play Again';
    els.rematchBtn.classList.toggle('btn-violet', Boolean(state.me.rematchReady));
    els.rematchBtn.classList.toggle('btn-gold', !state.me.rematchReady);
  }

  /* =========================================================
     SMOOTH CLIENT COUNTDOWN TIMERS
     ========================================================= */
  function startTimerLoop() {
    if (app.timerRaf) cancelAnimationFrame(app.timerRaf);

    const tick = () => {
      const room = app.room;
      if (!room) return;
      const now = Date.now() + app.serverOffset;

      if (room.phase === 'setup' && room.setupEndsAt) {
        const remMs = Math.max(0, room.setupEndsAt - now);
        const remSec = Math.ceil(remMs / 1000);
        const ratio = Math.min(1, remMs / SETUP_DURATION_MS);
        els.setupTimerText.textContent = String(remSec);
        els.setupTimerRing.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
        els.setupTimerOrb.classList.toggle('urgent', remSec <= 8);
      } else if (room.phase === 'playing' && room.turnEndsAt) {
        const remMs = Math.max(0, room.turnEndsAt - now);
        const remSec = Math.ceil(remMs / 1000);
        const ratio = Math.min(1, remMs / TURN_DURATION_MS);
        els.turnTimerPill.textContent = `${remSec}s`;
        els.turnTimerPill.classList.toggle('urgent', remSec <= 5);
        els.turnBarFill.style.width = `${ratio * 100}%`;
        els.turnBarFill.classList.toggle('urgent', remSec <= 5);
      }

      if (room.phase === 'setup' || room.phase === 'playing') {
        app.timerRaf = requestAnimationFrame(tick);
      }
    };

    app.timerRaf = requestAnimationFrame(tick);
  }

  /* =========================================================
     CHAT DRAWER & QUICK REACTIONS
     ========================================================= */
  function setChatOpen(open) {
    app.chatOpen = open;
    els.chatDrawer.classList.toggle('open', open);
    els.chatDrawer.setAttribute('aria-hidden', String(!open));
    if (open) {
      app.unreadCount = 0;
      updateUnreadBadge();
      els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
      setTimeout(() => els.chatInput.focus(), 200);
    }
  }

  function updateUnreadBadge() {
    if (app.unreadCount > 0) {
      els.chatUnreadBadge.textContent = app.unreadCount > 9 ? '9+' : String(app.unreadCount);
      els.chatUnreadBadge.classList.remove('hidden');
    } else {
      els.chatUnreadBadge.classList.add('hidden');
    }
  }

  function appendChatMessage(msg, isLive = true) {
    if (!msg || !msg.id || app.renderedChatIds.has(msg.id)) return;
    app.renderedChatIds.add(msg.id);

    if (msg.system) {
      const sys = document.createElement('div');
      sys.className = 'chat-system';
      sys.textContent = msg.text;
      els.chatMessages.appendChild(sys);
    } else {
      const isSelf = app.room && msg.playerId === app.room.me.id;
      const row = document.createElement('div');
      row.className = 'chat-msg' + (isSelf ? ' self' : '');

      const av = document.createElement('div');
      av.className = 'chat-msg-avatar';
      av.innerHTML = renderAvatarSvg(msg.avatar || 'crown-fox');

      const bubble = document.createElement('div');
      bubble.className = 'chat-bubble';
      if (!isSelf) {
        const sender = document.createElement('div');
        sender.className = 'chat-sender';
        sender.textContent = msg.name;
        bubble.appendChild(sender);
      }
      const txt = document.createElement('div');
      txt.textContent = msg.text;
      bubble.appendChild(txt);

      row.appendChild(av);
      row.appendChild(bubble);
      els.chatMessages.appendChild(row);

      if (isLive && !isSelf && !app.chatOpen) {
        app.unreadCount += 1;
        updateUnreadBadge();
        sound.chat();
      }
    }

    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  function spawnFloatingReaction(payload) {
    const { playerId, name, emoji } = payload;
    // Locate sender avatar element in current visible view
    const anchor = document.querySelector(`.view.active [data-player-id="${playerId}"]`);
    let x = window.innerWidth * 0.5 + (Math.random() * 80 - 40);
    let y = window.innerHeight * 0.72;

    if (anchor) {
      const rect = anchor.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        x = rect.left + rect.width / 2 + (Math.random() * 20 - 10);
        y = Math.max(64, rect.top + 10);
      }
    }

    const node = document.createElement('div');
    node.className = 'floating-reaction';
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.textContent = emoji;

    const tag = document.createElement('span');
    tag.className = 'react-sender';
    tag.textContent = name;
    node.appendChild(tag);

    els.reactionLayer.appendChild(node);
    setTimeout(() => node.remove(), 1950);
  }

  /* =========================================================
     EVENT BINDINGS
     ========================================================= */
  els.soundToggleBtn.addEventListener('click', () => {
    sound.toggleMute();
    updateSoundIcons();
    if (!sound.muted) sound.tap();
  });

  els.headerRoomPill.addEventListener('click', copyRoomCode);
  els.copyCodeBtn.addEventListener('click', copyRoomCode);

  els.chatToggleBtn.addEventListener('click', () => setChatOpen(!app.chatOpen));
  els.chatCloseBtn.addEventListener('click', () => setChatOpen(false));

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = els.chatInput.value.trim();
    if (!text) return;
    socket.emit('chat:send', { text });
    els.chatInput.value = '';
  });

  document.querySelectorAll('.react-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const emoji = btn.dataset.emoji;
      if (!app.room || !emoji) return;
      socket.emit('room:reaction', { emoji });
      sound.tap();
    });
  });

  // Home actions
  els.createRoomBtn.addEventListener('click', () => {
    const name = validateProfileName();
    if (!name) return;
    els.createRoomBtn.disabled = true;
    socket.emit('room:create', { playerId: app.playerId, name, avatar: app.avatar }, (res) => {
      els.createRoomBtn.disabled = false;
      if (!res || !res.ok) {
        showHomeError(res?.error || 'Could not create room.');
        return;
      }
      saveActiveRoom(res.code, res.playerId);
      sound.tap();
      applyRoomState(res.state);
    });
  });

  function joinRoomWithCode(code) {
    const name = els.nameInput.value.replace(/\s+/g, ' ').trim();
    const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (cleanCode.length !== 5) {
      showHomeError('Enter a valid 5-character room code.');
      els.roomCodeInput.focus();
      return;
    }
    // Save name if provided (fallback rejoin by name uses it)
    if (name) {
      app.name = name.slice(0, 18);
      localStorage.setItem(STORAGE_KEYS.name, app.name);
    }
    showHomeError('');
    els.joinRoomBtn.disabled = true;

    socket.emit(
      'room:join',
      { code: cleanCode, playerId: app.playerId, name: app.name, avatar: app.avatar },
      (res) => {
        els.joinRoomBtn.disabled = false;
        if (!res || !res.ok) {
          showHomeError(res?.error || 'Could not join room.');
          return;
        }
        saveActiveRoom(res.code, res.playerId);
        sound.tap();
        if (res.rejoined) showToast('Welcome back! Seat restored.');
        applyRoomState(res.state);
      }
    );
  }

  els.joinRoomBtn.addEventListener('click', () => joinRoomWithCode(els.roomCodeInput.value));
  els.roomCodeInput.addEventListener('input', () => {
    els.roomCodeInput.value = els.roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  });
  els.roomCodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinRoomWithCode(els.roomCodeInput.value);
  });

  els.rejoinBtn.addEventListener('click', () => {
    if (app.savedRoomCode) joinRoomWithCode(app.savedRoomCode);
  });
  els.rejoinDismissBtn.addEventListener('click', () => {
    clearActiveRoom();
    els.rejoinBanner.classList.add('hidden');
  });

  // Lobby actions
  els.startGameBtn.addEventListener('click', () => {
    sound.tap();
    socket.emit('game:start', {}, (res) => {
      if (!res || !res.ok) showToast(res?.error || 'Could not start game.', true);
    });
  });

  // Leave room helper
  function handleLeaveRoom() {
    socket.emit('room:leave', {}, () => {
      clearActiveRoom();
      app.room = null;
      app.prevPhase = null;
      app.setupSyncedRound = null;
      switchView('home');
      els.rejoinBanner.classList.add('hidden');
      showToast('You left the room.');
    });
  }

  els.leaveRoomBtn.addEventListener('click', handleLeaveRoom);
  els.lobbyLeaveBtn.addEventListener('click', handleLeaveRoom);
  els.gameoverLeaveBtn.addEventListener('click', handleLeaveRoom);

  // Setup actions
  els.setupAutofillBtn.addEventListener('click', () => {
    if (app.setupLocked) return;
    app.setupBoard = randomShuffleBoard();
    app.setupSelectedIdx = null;
    sound.swap();
    syncSetupDraft();
    renderSetup(app.room);
    renderSetupGrid(Array.from({ length: 25 }, (_, i) => i));
  });

  els.setupClearBtn.addEventListener('click', () => {
    if (app.setupLocked) return;
    app.setupBoard = new Array(25).fill(null);
    app.setupSelectedIdx = null;
    sound.tap();
    syncSetupDraft();
    renderSetup(app.room);
  });

  els.setupReadyBtn.addEventListener('click', () => {
    if (app.setupLocked || !isBoardComplete(app.setupBoard)) return;
    els.setupReadyBtn.disabled = true;
    sound.tap();
    socket.emit('setup:ready', { board: app.setupBoard }, (res) => {
      if (!res || !res.ok) {
        els.setupReadyBtn.disabled = false;
        showToast(res?.error || 'Complete your board first.', true);
        return;
      }
      app.setupLocked = true;
      renderSetup(app.room);
    });
  });

  // Rematch
  els.rematchBtn.addEventListener('click', () => {
    sound.tap();
    socket.emit('game:rematch', {}, (res) => {
      if (!res || !res.ok) showToast(res?.error || 'Could not request rematch.', true);
    });
  });

  // Re-align SVG strike lines on viewport resize
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!app.room) return;
      if (app.room.phase === 'playing' || app.room.phase === 'finished') {
        drawStrikeLines(els.playBoard, els.playLinesSvg, app.room.me.completedLines || [], [], 'play');
      }
      if (app.room.phase === 'finished' && app.room.finalBoards) {
        const active = app.room.finalBoards.find((b) => b.id === app.inspectPlayerId);
        if (active) {
          drawStrikeLines(els.inspectBoard, els.inspectLinesSvg, active.completedLines || [], [], 'inspect');
        }
      }
    }, 100);
  });

  /* =========================================================
     SOCKET EVENTS
     ========================================================= */
  socket.on('connect', () => {
    // Auto-restore seamlessly if socket temporarily dropped while inside a room
    if (app.room && app.room.code) {
      socket.emit(
        'room:join',
        { code: app.room.code, playerId: app.playerId, name: app.name, avatar: app.avatar },
        (res) => {
          if (res && res.ok) {
            saveActiveRoom(res.code, res.playerId);
            applyRoomState(res.state);
          }
        }
      );
    } else {
      checkSavedSessionBanner();
    }
  });

  socket.on('room:state', (state) => {
    applyRoomState(state);
  });

  socket.on('chat:message', (msg) => {
    appendChatMessage(msg, true);
  });

  socket.on('room:reaction', (payload) => {
    spawnFloatingReaction(payload);
  });

  socket.on('disconnect', () => {
    if (app.room) {
      showToast('Connection lost — reconnecting...', true);
    }
  });

  socket.on('session:replaced', (payload) => {
    app.room = null;
    app.prevPhase = null;
    switchView('home');
    showToast(payload?.message || 'Session opened in another window.', true);
  });

  /* =========================================================
     INIT
     ========================================================= */
  els.nameInput.value = app.name;
  updateSoundIcons();
  initAvatarPicker();
  switchView('home');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
})();
