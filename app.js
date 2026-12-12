/**
 * JPass Studio - Password Analyzer & Strengthener Engine
 * 100% Client-Side Cryptographic Password Intelligence
 */

// Common breached passwords dictionary (top sample)
const COMMON_PASSWORDS = new Set([
  '123456', 'password', '123456789', '12345', 'qwerty', '12345678', '111111', '1234567',
  'dragon', '123123', 'baseball', 'football', 'monkey', 'letmein', 'shadow', 'master',
  '666666', 'superman', 'trustno1', '1234', 'welcome', 'batman', 'princess', 'solo',
  'mustang', 'admin', 'pass123', 'admin123', 'iloveyou', 'sunshine', 'access', 'freedom',
  'hello', 'secret', 'hunter2', 'orange', 'starwars', 'killer', 'test', 'login', 'server',
  'testing', 'apple', 'jordan', 'michael', 'charlie', 'robert', 'matrix', 'computer'
]);

// Curated memorable Diceware wordlist for passphrases
const MEMORABLE_WORDS = [
  'Crimson', 'Falcon', 'Glacier', 'Zenith', 'Rocket', 'Thunder', 'Breeze', 'Cobalt',
  'Quantum', 'Whisper', 'Nebula', 'Anchor', 'Beacon', 'Canyon', 'Dynamo', 'Echo',
  'Frost', 'Galaxy', 'Horizon', 'Ignite', 'Jovian', 'Kinetic', 'Lantern', 'Mirage',
  'Nomad', 'Onyx', 'Pioneer', 'Quasar', 'Radiant', 'Starlight', 'Titan', 'Umbra',
  'Vortex', 'Wander', 'Xenon', 'Yonder', 'Zephyr', 'Aegis', 'Boreal', 'Cipher',
  'Drift', 'Eclipse', 'Fjord', 'Geode', 'Haven', 'Island', 'Jubilee', 'Kestrel'
];

// Common keyboard walk sequences
const KEYBOARD_SEQUENCES = [
  'qwerty', 'asdfgh', 'zxcvbn', 'qwertz', 'azerty',
  '123456', '234567', '345678', '456789', '567890',
  'abcdef', 'bcdefg', 'cdefgh', 'defghi', 'efghij',
  'poiuyt', 'lkjhgf', 'mnbvcx', '654321', 'fedcba'
];

// Web Audio API Sound Synthesizer
class SoundEffects {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  playPop(freq = 600, duration = 0.04) {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.04, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      // Audio autoplay restriction fallback
    }
  }

  playSuccess() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        gain.gain.setValueAtTime(0.05, now + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.15);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.15);
      });
    } catch (e) {}
  }
}

const sfx = new SoundEffects();

// State
let currentAnalysis = null;
let currentStrengthened = '';
let activeStrategy = 'smart';
let simulationInterval = null;
let analysisSaveTimer = null;
let lastSavedPassword = null;
let vaultKey = null;
let vaultIterations = 150000;
const textEncoder = new TextEncoder();

// DOM Elements
const passwordInput = document.getElementById('passwordInput');
const toggleVisibilityBtn = document.getElementById('toggleVisibilityBtn');
const clearInputBtn = document.getElementById('clearInputBtn');
const copyInputBtn = document.getElementById('copyInputBtn');
const strengthLabel = document.getElementById('strengthLabel');
const strengthDesc = document.getElementById('strengthDesc');
const scoreCircleProgress = document.getElementById('scoreCircleProgress');
const scoreCircleLabel = document.getElementById('scoreCircleLabel');
const entropyValue = document.getElementById('entropyValue');
const soundToggleBtn = document.getElementById('soundToggleBtn');

// Database / vault elements
const historyList = document.getElementById('historyList');
const historyCount = document.getElementById('historyCount');
const clearHistoryBtn = document.getElementById('clearHistoryBtn');
const vaultPassphrase = document.getElementById('vaultPassphrase');
const unlockVaultBtn = document.getElementById('unlockVaultBtn');
const vaultStatus = document.getElementById('vaultStatus');
const vaultTitle = document.getElementById('vaultTitle');
const saveVaultBtn = document.getElementById('saveVaultBtn');
const vaultItemsList = document.getElementById('vaultItemsList');
const clearVaultBtn = document.getElementById('clearVaultBtn');
const dbStatusLine = document.getElementById('dbStatusLine');

// Crack scenario elements
const crackOnline = document.getElementById('crackOnline');
const crackOnlineFast = document.getElementById('crackOnlineFast');
const crackOfflineGPU = document.getElementById('crackOfflineGPU');
const crackNationState = document.getElementById('crackNationState');

// Character bars & stats
const distLower = document.getElementById('distLower');
const distUpper = document.getElementById('distUpper');
const distDigit = document.getElementById('distDigit');
const distSymbol = document.getElementById('distSymbol');
const countLower = document.getElementById('countLower');
const countUpper = document.getElementById('countUpper');
const countDigit = document.getElementById('countDigit');
const countSymbol = document.getElementById('countSymbol');
const countLength = document.getElementById('countLength');

// Checklist elements
const checkLength = document.getElementById('checkLength');
const checkUppercase = document.getElementById('checkUppercase');
const checkLowercase = document.getElementById('checkLowercase');
const checkNumbers = document.getElementById('checkNumbers');
const checkSymbols = document.getElementById('checkSymbols');
const checkNoRepeat = document.getElementById('checkNoRepeat');
const checkNoSequence = document.getElementById('checkNoSequence');
const checkNoDictionary = document.getElementById('checkNoDictionary');

// Strengthen elements
const strengthenedPassword = document.getElementById('strengthenedPassword');
const applyStrengthenedBtn = document.getElementById('applyStrengthenedBtn');
const copyStrengthenedBtn = document.getElementById('copyStrengthenedBtn');
const diffBeforeEntropy = document.getElementById('diffBeforeEntropy');
const diffAfterEntropy = document.getElementById('diffAfterEntropy');
const diffBeforeCrack = document.getElementById('diffBeforeCrack');
const diffAfterCrack = document.getElementById('diffAfterCrack');

/**
 * Real-time Password Evaluation Engine
 */
function evaluatePassword(pwd) {
  if (!pwd) {
    return {
      length: 0,
      score: 0,
      label: 'Empty',
      color: '#6b7280',
      description: 'Enter a password to begin real-time cryptographic analysis',
      entropy: 0,
      poolSize: 0,
      hasLower: false,
      hasUpper: false,
      hasDigit: false,
      hasSymbol: false,
      hasRepeat: false,
      hasSequence: false,
      inDictionary: false,
      crackTimes: {
        online: 'Instant',
        onlineFast: 'Instant',
        offlineGPU: 'Instant',
        nationState: 'Instant'
      },
      counts: { lower: 0, upper: 0, digit: 0, symbol: 0 }
    };
  }

  const length = pwd.length;
  let lowerCount = 0;
  let upperCount = 0;
  let digitCount = 0;
  let symbolCount = 0;
  let spaceCount = 0;

  for (let i = 0; i < length; i++) {
    const ch = pwd[i];
    if (/[a-z]/.test(ch)) lowerCount++;
    else if (/[A-Z]/.test(ch)) upperCount++;
    else if (/[0-9]/.test(ch)) digitCount++;
    else if (/\s/.test(ch)) spaceCount++;
    else symbolCount++;
  }

  // Character Pool Size (R)
  let poolSize = 0;
  if (lowerCount > 0) poolSize += 26;
  if (upperCount > 0) poolSize += 26;
  if (digitCount > 0) poolSize += 10;
  if (symbolCount > 0) poolSize += 33;
  if (spaceCount > 0) poolSize += 1;

  // Raw Entropy in bits: E = L * log2(R)
  let rawEntropy = poolSize > 0 ? length * (Math.log2(poolSize)) : 0;

  // Vulnerability & Pattern Checkers
  const lowerPwd = pwd.toLowerCase();
  const inDictionary = COMMON_PASSWORDS.has(lowerPwd);

  // Repetition check: any char repeated 3+ times in a row, or high proportion of duplicates
  const hasConsecutiveRepeat = /(.)\1{2,}/.test(pwd);
  const uniqueChars = new Set(pwd).size;
  const repeatRatio = length > 0 ? (length - uniqueChars) / length : 0;
  const hasHighRepeat = hasConsecutiveRepeat || (length > 5 && repeatRatio > 0.6);

  // Sequence check (e.g., qwerty, 123456, abcdef)
  let hasSequence = false;
  for (const seq of KEYBOARD_SEQUENCES) {
    if (lowerPwd.includes(seq)) {
      hasSequence = true;
      break;
    }
  }

  // Calculate adjusted effective entropy
  let effectiveEntropy = rawEntropy;
  if (inDictionary) effectiveEntropy = Math.min(effectiveEntropy, 10);
  if (hasSequence) effectiveEntropy = Math.max(0, effectiveEntropy - 16);
  if (hasHighRepeat) effectiveEntropy = Math.max(0, effectiveEntropy - (length * 1.5));
  if (length < 8) effectiveEntropy = Math.min(effectiveEntropy, 24);

  // Score calculation (0 to 100)
  let score = 0;

  // Length weight (up to 40 pts)
  if (length >= 16) score += 40;
  else if (length >= 14) score += 34;
  else if (length >= 12) score += 28;
  else if (length >= 8) score += 16;
  else score += length * 2;

  // Character diversity weight (up to 30 pts)
  let charVarieties = 0;
  if (lowerCount > 0) charVarieties++;
  if (upperCount > 0) charVarieties++;
  if (digitCount > 0) charVarieties++;
  if (symbolCount > 0) charVarieties++;
  score += charVarieties * 7.5;

  // Entropy bonus (up to 30 pts)
  const entropyRatio = Math.min(effectiveEntropy / 75, 1);
  score += Math.round(entropyRatio * 30);

  // Penalties
  if (inDictionary) score = Math.min(score, 12);
  if (hasSequence) score = Math.max(0, score - 20);
  if (hasHighRepeat) score = Math.max(0, score - 15);
  if (length < 8) score = Math.min(score, 25);

  score = Math.max(0, Math.min(100, Math.round(score)));

  // Categorize Rating
  let label = 'Very Weak';
  let color = '#ef4444';
  let description = 'Critically vulnerable to instant automated cracking attacks.';

  if (score >= 90) {
    label = 'Fortified (Military-Grade)';
    color = '#8b5cf6';
    description = 'Astronomical cryptographic entropy. Resilient to quantum & supercomputer clusters.';
  } else if (score >= 75) {
    label = 'Strong';
    color = '#10b981';
    description = 'Meets modern zero-trust enterprise security standards.';
  } else if (score >= 50) {
    label = 'Moderate';
    color = '#f59e0b';
    description = 'Fair, but vulnerable to dedicated offline GPU dictionary attacks.';
  } else if (score >= 25) {
    label = 'Weak';
    color = '#f97316';
    description = 'Susceptible to brute-force within hours or days.';
  }

  // Calculate Crack Times
  // Guesses needed on average = 2^(effectiveEntropy - 1)
  const combinations = Math.pow(2, effectiveEntropy);
  const avgGuesses = combinations / 2;

  const crackTimes = {
    online: formatDuration(avgGuesses / 100), // 100/s (rate limited)
    onlineFast: formatDuration(avgGuesses / 10000), // 10k/s
    offlineGPU: formatDuration(avgGuesses / 1e11), // 100 GH/s (Hashcat NTLM/MD5)
    nationState: formatDuration(avgGuesses / 1e13) // 10 TH/s (Massive cluster)
  };

  return {
    length,
    score,
    label,
    color,
    description,
    entropy: Math.round(effectiveEntropy * 10) / 10,
    poolSize,
    hasLower: lowerCount > 0,
    hasUpper: upperCount > 0,
    hasDigit: digitCount > 0,
    hasSymbol: symbolCount > 0,
    hasRepeat: hasHighRepeat,
    hasSequence: hasSequence,
    inDictionary: inDictionary,
    crackTimes,
    counts: { lower: lowerCount, upper: upperCount, digit: digitCount, symbol: symbolCount }
  };
}

/**
 * Format duration into human-readable text
 */
function formatDuration(seconds) {
  if (seconds <= 0.05) return 'Instant (<0.05s)';
  if (seconds < 1) return '< 1 second';
  if (seconds < 60) return `${Math.round(seconds)} seconds`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} hours`;
  if (seconds < 31536000) return `${Math.round(seconds / 86400)} days`;
  
  const years = seconds / 31536000;
  if (years < 1000) return `${Math.round(years)} years`;
  if (years < 1e6) return `${(years / 1000).toFixed(1)}k years`;
  if (years < 1e9) return `${(years / 1e6).toFixed(1)} Million years`;
  if (years < 1e12) return `${(years / 1e9).toFixed(1)} Billion years`;
  return 'Trillions of Years (Heat Death)';
}

/**
 * Update UI with Evaluation Results
 */
function renderAnalysis(analysis) {
  currentAnalysis = analysis;

  // Update Strength Label and Bar
  strengthLabel.textContent = analysis.label;
  strengthLabel.style.color = analysis.color;
  strengthDesc.textContent = analysis.description;

  // Radial Score Ring
  // Circumference: 2 * PI * 15.9155 ≈ 100
  scoreCircleProgress.style.strokeDasharray = `${analysis.score}, 100`;
  scoreCircleProgress.style.stroke = analysis.color;
  scoreCircleLabel.textContent = `${analysis.score}%`;
  scoreCircleLabel.style.fill = analysis.color;

  // Entropy Value
  entropyValue.textContent = `${analysis.entropy} bits`;

  // Crack Times
  crackOnline.textContent = analysis.crackTimes.online;
  crackOnlineFast.textContent = analysis.crackTimes.onlineFast;
  crackOfflineGPU.textContent = analysis.crackTimes.offlineGPU;
  crackNationState.textContent = analysis.crackTimes.nationState;

  // Character Composition Counts & Distribution
  const total = analysis.length || 1;
  const pLower = (analysis.counts.lower / total) * 100;
  const pUpper = (analysis.counts.upper / total) * 100;
  const pDigit = (analysis.counts.digit / total) * 100;
  const pSymbol = (analysis.counts.symbol / total) * 100;

  distLower.style.width = `${pLower}%`;
  distUpper.style.width = `${pUpper}%`;
  distDigit.style.width = `${pDigit}%`;
  distSymbol.style.width = `${pSymbol}%`;

  countLower.textContent = analysis.counts.lower;
  countUpper.textContent = analysis.counts.upper;
  countDigit.textContent = analysis.counts.digit;
  countSymbol.textContent = analysis.counts.symbol;
  countLength.textContent = analysis.length;

  // Checklist updates
  updateCheckItem(checkLength, analysis.length >= 12, analysis.length > 0 && analysis.length < 12);
  updateCheckItem(checkUppercase, analysis.hasUpper);
  updateCheckItem(checkLowercase, analysis.hasLower);
  updateCheckItem(checkNumbers, analysis.hasDigit);
  updateCheckItem(checkSymbols, analysis.hasSymbol);
  updateCheckItem(checkNoRepeat, !analysis.hasRepeat);
  updateCheckItem(checkNoSequence, !analysis.hasSequence);
  updateCheckItem(checkNoDictionary, !analysis.inDictionary);

  // Generate Strengthening Recommendations
  generateStrengthenedPassword();
}

function updateCheckItem(element, passed, isWarning = false) {
  const icon = element.querySelector('.check-icon');
  icon.classList.remove('check-pass', 'check-fail', 'check-warning');
  if (passed) {
    icon.classList.add('check-pass');
    icon.innerHTML = '&#10003;';
  } else if (isWarning) {
    icon.classList.add('check-warning');
    icon.innerHTML = '!';
  } else {
    icon.classList.add('check-fail');
    icon.innerHTML = '&#10007;';
  }
}

/**
 * Strengthen Engine: Generate resilient version based on chosen strategy
 */
function generateStrengthenedPassword() {
  const base = passwordInput.value.trim() || 'Password';
  const symbols = ['@', '#', '$', '%', '!', '&', '*', '^', '+', '=', '?'];
  const numbers = ['7', '3', '9', '2', '8', '4', '5'];
  
  let strengthened = '';

  switch (activeStrategy) {
    case 'smart': {
      // Smart Harden: Takes the base, fixes casing, weaves high entropy characters and safe salts
      let chars = base.split('');
      
      // Ensure first character has strong casing
      if (chars.length > 0) {
        chars[0] = chars[0].toUpperCase();
      }

      // Add symbols inside if missing
      const randSym1 = symbols[Math.floor(Math.random() * symbols.length)];
      const randSym2 = symbols[Math.floor(Math.random() * symbols.length)];
      const randNum = Math.floor(100 + Math.random() * 900); // 3-digit pin

      // Replace predictable vowels intelligently with unpredictable separators or leet
      let hardened = chars.map((c, idx) => {
        if (idx === Math.floor(chars.length / 2)) {
          return c + randSym1;
        }
        return c;
      }).join('');

      // If too short, append high-entropy suffix
      if (hardened.length < 14) {
        hardened += `_${randNum}${randSym2}`;
      } else {
        hardened += `${randSym2}${randNum}`;
      }

      strengthened = hardened;
      break;
    }

    case 'xkcd': {
      // Diceware Passphrase mode: 4 vivid words joined with custom separator + number + symbol
      const w1 = MEMORABLE_WORDS[Math.floor(Math.random() * MEMORABLE_WORDS.length)];
      const w2 = MEMORABLE_WORDS[Math.floor(Math.random() * MEMORABLE_WORDS.length)];
      const w3 = MEMORABLE_WORDS[Math.floor(Math.random() * MEMORABLE_WORDS.length)];
      const w4 = MEMORABLE_WORDS[Math.floor(Math.random() * MEMORABLE_WORDS.length)];
      const sep = ['-', '.', '_', '!'][Math.floor(Math.random() * 4)];
      const num = Math.floor(10 + Math.random() * 89);
      strengthened = `${w1}${sep}${w2}${sep}${w3}${sep}${w4}${num}!`;
      break;
    }

    case 'leet': {
      // Leet & Mask Fusion: selective casing mutation + salt
      const leetMap = { a: '@', e: '3', i: '!', o: '0', s: '$', t: '7' };
      let mutated = '';
      for (let i = 0; i < base.length; i++) {
        const char = base[i].toLowerCase();
        if (leetMap[char] && Math.random() > 0.4) {
          mutated += leetMap[char];
        } else if (i % 2 === 0) {
          mutated += base[i].toUpperCase();
        } else {
          mutated += base[i].toLowerCase();
        }
      }
      const endSalt = symbols[Math.floor(Math.random() * symbols.length)] + 
                      Math.floor(1000 + Math.random() * 9000);
      strengthened = `#${mutated}${endSalt}`;
      break;
    }

    case 'crypto': {
      // Cryptographic Aegis: 24-char high-entropy pseudorandom token
      const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-=[]{}';
      const array = new Uint32Array(24);
      if (window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(array);
      } else {
        for (let i = 0; i < 24; i++) array[i] = Math.floor(Math.random() * 1000000);
      }
      strengthened = Array.from(array, n => charset[n % charset.length]).join('');
      break;
    }
  }

  currentStrengthened = strengthened;
  strengthenedPassword.textContent = strengthened;

  // Calculate Diff Stats
  const strengthenedAnalysis = evaluatePassword(strengthened);
  diffBeforeEntropy.textContent = `${currentAnalysis.entropy} bits`;
  diffAfterEntropy.textContent = `${strengthenedAnalysis.entropy} bits (+${Math.max(0, Math.round((strengthenedAnalysis.entropy - currentAnalysis.entropy) * 10) / 10)} bits)`;
  diffAfterEntropy.style.color = '#34d399';

  diffBeforeCrack.textContent = currentAnalysis.crackTimes.offlineGPU;
  diffAfterCrack.textContent = strengthenedAnalysis.crackTimes.offlineGPU;
  diffAfterCrack.style.color = '#34d399';
}

/**
 * Copy to Clipboard with Toast Notification
 */
async function copyToClipboard(text, message = 'Copied to clipboard!') {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
    sfx.playSuccess();
  } catch (err) {
    // Fallback for older browsers
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    showToast(message);
  }
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <span style="color:#10b981;">&#10003;</span>
    <span>${msg}</span>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

/**
 * Event Listeners & Interactive Wiring
 */
passwordInput.addEventListener('input', (e) => {
  sfx.playPop(500 + Math.min(e.target.value.length * 20, 600));
  renderAnalysis(evaluatePassword(e.target.value));
  scheduleAnalysisSave(e.target.value);
});

toggleVisibilityBtn.addEventListener('click', () => {
  const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
  passwordInput.setAttribute('type', type);
  toggleVisibilityBtn.innerHTML = type === 'password' ? '&#128065;' : '&#128584;';
  sfx.playPop(400);
});

clearInputBtn.addEventListener('click', () => {
  passwordInput.value = '';
  passwordInput.focus();
  renderAnalysis(evaluatePassword(''));
  sfx.playPop(300);
});

copyInputBtn.addEventListener('click', () => {
  if (passwordInput.value) {
    copyToClipboard(passwordInput.value, 'Original password copied!');
  }
});

applyStrengthenedBtn.addEventListener('click', () => {
  if (currentStrengthened) {
    passwordInput.value = currentStrengthened;
    renderAnalysis(evaluatePassword(currentStrengthened));
    scheduleAnalysisSave(currentStrengthened);
    showToast('Applied strengthened password!');
    sfx.playSuccess();
  }
});

copyStrengthenedBtn.addEventListener('click', () => {
  if (currentStrengthened) {
    copyToClipboard(currentStrengthened, 'Strengthened password copied!');
  }
});

// Quick Sample Buttons
document.querySelectorAll('.sample-tag').forEach(tag => {
  tag.addEventListener('click', () => {
    const val = tag.getAttribute('data-val');
    passwordInput.value = val;
    renderAnalysis(evaluatePassword(val));
    scheduleAnalysisSave(val);
    sfx.playPop(450);
  });
});

// Strategy Selector Cards
document.querySelectorAll('.strategy-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.strategy-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    activeStrategy = card.getAttribute('data-strategy');
    generateStrengthenedPassword();
    sfx.playPop(550);
  });
});

// Navigation Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const tab = btn.getAttribute('data-tab');
    document.getElementById('analyzerTab').style.display = tab === 'analyzer' ? 'block' : 'none';
    document.getElementById('simulatorTab').style.display = tab === 'simulator' ? 'block' : 'none';
    document.getElementById('generatorTab').style.display = tab === 'generator' ? 'block' : 'none';
    document.getElementById('historyTab').style.display = tab === 'history' ? 'block' : 'none';

    if (tab === 'simulator') {
      setupSimulator();
    }
    if (tab === 'history') {
      refreshHistoryView();
    }
    sfx.playPop(420);
  });
});

// Sound Toggle
soundToggleBtn.addEventListener('click', () => {
  sfx.muted = !sfx.muted;
  soundToggleBtn.innerHTML = sfx.muted ? '&#128263;' : '&#128266;';
  showToast(sfx.muted ? 'Audio Muted' : 'Audio Enabled');
});

/**
 * Tab 2: Attack Simulator Visualizer
 */
const simTargetDisplay = document.getElementById('simTargetDisplay');
const simTrialCount = document.getElementById('simTrialCount');
const simElapsedTime = document.getElementById('simElapsedTime');
const simStatusBadge = document.getElementById('simStatusBadge');
const startSimBtn = document.getElementById('startSimBtn');
const simModeSelect = document.getElementById('simModeSelect');

function setupSimulator() {
  const target = simModeSelect.value === 'original' 
    ? (passwordInput.value || 'admin123') 
    : (currentStrengthened || 'Falcon-Glacier-Rocket-Titan99!');
  
  simTargetDisplay.textContent = target;
  simTrialCount.textContent = '0';
  simElapsedTime.textContent = '0.00s';
  simStatusBadge.textContent = 'Ready';
  simStatusBadge.style.color = '#38bdf8';
}

simModeSelect.addEventListener('change', setupSimulator);

startSimBtn.addEventListener('click', () => {
  if (simulationInterval) {
    clearInterval(simulationInterval);
    simulationInterval = null;
    startSimBtn.textContent = 'Launch Attack Simulation';
    simStatusBadge.textContent = 'Stopped';
    return;
  }

  const target = simModeSelect.value === 'original' 
    ? (passwordInput.value || 'admin123') 
    : (currentStrengthened || 'Falcon-Glacier-Rocket-Titan99!');

  const analysis = evaluatePassword(target);
  const isWeak = analysis.score < 50;
  
  startSimBtn.textContent = 'Stop Simulation';
  simStatusBadge.textContent = 'Brute-forcing in progress...';
  simStatusBadge.style.color = '#f59e0b';

  let trials = 0;
  const startTime = Date.now();
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';

  simulationInterval = setInterval(() => {
    trials += 48291;
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    
    // Scramble preview
    let scrambled = '';
    for (let i = 0; i < target.length; i++) {
      scrambled += chars[Math.floor(Math.random() * chars.length)];
    }
    simTargetDisplay.textContent = scrambled;
    simTrialCount.textContent = trials.toLocaleString();
    simElapsedTime.textContent = `${elapsed}s`;

    // If password is weak, crack it quickly after 2 seconds to prove point!
    if (isWeak && elapsed > 2.2) {
      clearInterval(simulationInterval);
      simulationInterval = null;
      simTargetDisplay.textContent = target;
      simTargetDisplay.style.color = '#ef4444';
      simStatusBadge.textContent = `CRACKED in ${elapsed}s! (${trials.toLocaleString()} trials)`;
      simStatusBadge.style.color = '#ef4444';
      startSimBtn.textContent = 'Re-run Simulation';
      sfx.playPop(200);
      showToast('Weak password breached!');
    } else if (!isWeak && elapsed > 8.0) {
      // For strong passwords, demonstrate resistance
      clearInterval(simulationInterval);
      simulationInterval = null;
      simTargetDisplay.textContent = target;
      simTargetDisplay.style.color = '#10b981';
      simStatusBadge.textContent = `EXHAUSTED: Strong entropy resisted. Estimated remaining: ${analysis.crackTimes.offlineGPU}`;
      simStatusBadge.style.color = '#10b981';
      startSimBtn.textContent = 'Re-run Simulation';
      sfx.playSuccess();
      showToast('Strong password successfully resisted attack!');
    }
  }, 40);
});

/**
 * Tab 3: Custom Generator Controller
 */
const genLengthSlider = document.getElementById('genLengthSlider');
const genLengthVal = document.getElementById('genLengthVal');
const optUpper = document.getElementById('optUpper');
const optLower = document.getElementById('optLower');
const optNumbers = document.getElementById('optNumbers');
const optSymbols = document.getElementById('optSymbols');
const optNoAmbiguous = document.getElementById('optNoAmbiguous');
const generatedOutput = document.getElementById('generatedOutput');
const generateNewBtn = document.getElementById('generateNewBtn');
const copyGeneratedBtn = document.getElementById('copyGeneratedBtn');
const sendToAnalyzerBtn = document.getElementById('sendToAnalyzerBtn');

genLengthSlider.addEventListener('input', (e) => {
  genLengthVal.textContent = e.target.value;
  generateCustomPassword();
});

[optUpper, optLower, optNumbers, optSymbols, optNoAmbiguous].forEach(opt => {
  opt.addEventListener('change', generateCustomPassword);
});

function generateCustomPassword() {
  const length = parseInt(genLengthSlider.value, 10);
  let charset = '';
  
  let lowers = 'abcdefghijklmnopqrstuvwxyz';
  let uppers = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let digits = '0123456789';
  let symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

  if (optNoAmbiguous.checked) {
    lowers = lowers.replace(/[ilo]/g, '');
    uppers = uppers.replace(/[IO]/g, '');
    digits = digits.replace(/[01]/g, '');
    symbols = symbols.replace(/[|;:.<>]/g, '');
  }

  if (optLower.checked) charset += lowers;
  if (optUpper.checked) charset += uppers;
  if (optNumbers.checked) charset += digits;
  if (optSymbols.checked) charset += symbols;

  if (!charset) {
    generatedOutput.textContent = 'Select at least one character set';
    return;
  }

  const array = new Uint32Array(length);
  if (window.crypto && window.crypto.getRandomValues) {
    window.crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i++) array[i] = Math.floor(Math.random() * 1000000);
  }

  const pwd = Array.from(array, n => charset[n % charset.length]).join('');
  generatedOutput.textContent = pwd;
}

generateNewBtn.addEventListener('click', () => {
  generateCustomPassword();
  sfx.playPop(620);
});

copyGeneratedBtn.addEventListener('click', () => {
  if (generatedOutput.textContent) {
    copyToClipboard(generatedOutput.textContent, 'Generated password copied!');
  }
});

sendToAnalyzerBtn.addEventListener('click', () => {
  if (generatedOutput.textContent) {
    passwordInput.value = generatedOutput.textContent;
    document.querySelector('[data-tab="analyzer"]').click();
    renderAnalysis(evaluatePassword(passwordInput.value));
    scheduleAnalysisSave(passwordInput.value);
    showToast('Sent to Analyzer!');
  }
});

/**
 * Local SQLite database: analysis history, shared dictionary and encrypted vault.
 * All traffic goes to the Python server bound to 127.0.0.1 - never the internet.
 */

function bytesToBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

function maskPassword(password) {
  if (!password) return '';
  if (password.length <= 2) return '•'.repeat(password.length);
  return password[0] + '•'.repeat(Math.min(password.length - 2, 16)) + password[password.length - 1];
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function scoreColor(score) {
  if (score >= 90) return '#8b5cf6';
  if (score >= 75) return '#10b981';
  if (score >= 50) return '#f59e0b';
  if (score >= 25) return '#f97316';
  return '#ef4444';
}

function scheduleAnalysisSave(password) {
  if (!password || !window.JPassDB || !JPassDB.available) return;
  clearTimeout(analysisSaveTimer);
  analysisSaveTimer = setTimeout(async () => {
    if (password === lastSavedPassword) return;
    try {
      const a = evaluatePassword(password);
      await JPassDB.saveAnalysis({
        masked_password: maskPassword(password),
        length: a.length,
        score: a.score,
        label: a.label,
        entropy: a.entropy,
        pool_size: a.poolSize,
        has_lower: a.hasLower,
        has_upper: a.hasUpper,
        has_digit: a.hasDigit,
        has_symbol: a.hasSymbol,
        has_repeat: a.hasRepeat,
        has_sequence: a.hasSequence,
        in_dictionary: a.inDictionary,
        crack_online: a.crackTimes.online,
        crack_online_fast: a.crackTimes.onlineFast,
        crack_offline_gpu: a.crackTimes.offlineGPU,
        crack_nation_state: a.crackTimes.nationState,
        count_lower: a.counts.lower,
        count_upper: a.counts.upper,
        count_digit: a.counts.digit,
        count_symbol: a.counts.symbol
      });
      lastSavedPassword = password;
      if (document.querySelector('.tab-btn.active')?.dataset.tab === 'history') {
        refreshHistoryView();
      }
      refreshStats();
    } catch (err) {
      console.warn('[JPassDB] analysis history not saved:', err.message);
    }
  }, 700);
}

async function refreshStats() {
  if (!JPassDB.available) return;
  try {
    const s = await JPassDB.stats();
    dbStatusLine.textContent = `SQLite connected • ${s.analyses} analyses • ${s.saved_passwords} saved • ${s.breached_passwords + s.keyboard_sequences} dictionary entries`;
  } catch (err) {
    dbStatusLine.textContent = `Database unavailable: ${err.message}`;
  }
}

async function loadDictionaryFromDB() {
  if (!JPassDB.available) {
    dbStatusLine.textContent = 'Offline mode — run run.py to enable the local database';
    return;
  }
  try {
    const dict = await JPassDB.getDictionary();
    dict.breachedPasswords.forEach(word => COMMON_PASSWORDS.add(word.toLowerCase()));
    dict.keyboardSequences.forEach(seq => {
      const value = seq.toLowerCase();
      if (!KEYBOARD_SEQUENCES.includes(value)) KEYBOARD_SEQUENCES.push(value);
    });
    renderAnalysis(evaluatePassword(passwordInput.value));
    await refreshStats();
  } catch (err) {
    dbStatusLine.textContent = `Database unavailable (${err.message}) — using built-in lists`;
  }
}

async function refreshHistoryView() {
  if (!JPassDB.available) {
    historyList.innerHTML = '<div class="empty-state">Database offline. Run <code>python run.py</code> to enable analysis history.</div>';
    return;
  }
  try {
    const items = await JPassDB.getHistory(50);
    historyCount.textContent = items.length;
    if (!items.length) {
      historyList.innerHTML = '<div class="empty-state">No analyses saved yet. Type a password in the Analyzer tab to start logging.</div>';
      return;
    }
    historyList.innerHTML = items.map(item => `
      <div class="history-row">
        <div class="history-main">
          <span class="history-pwd">${escapeHtml(item.masked_password)}</span>
          <span class="history-meta">${escapeHtml(item.created_at)} • ${item.length} chars • ${item.entropy} bits</span>
        </div>
        <span class="history-score" style="color:${scoreColor(item.score)}">${item.score}%</span>
        <span class="history-label">${escapeHtml(item.label)}</span>
      </div>
    `).join('');
  } catch (err) {
    historyList.innerHTML = `<div class="empty-state">Could not load history: ${escapeHtml(err.message)}</div>`;
  }
}

async function deriveVaultKey(passphrase, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw', textEncoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function unlockVault() {
  if (!JPassDB.available) {
    showToast('Run run.py to enable the encrypted vault');
    return;
  }
  const passphrase = vaultPassphrase.value;
  if (!passphrase) {
    showToast('Enter a vault passphrase first');
    return;
  }
  try {
    let meta = await JPassDB.getVaultMeta();
    if (!meta.initialized) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const verifierIv = crypto.getRandomValues(new Uint8Array(12));
      const freshKey = await deriveVaultKey(passphrase, salt, vaultIterations);
      const verifier = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: verifierIv }, freshKey, textEncoder.encode('JPASS_VAULT_OK')
      );
      await JPassDB.initVault({
        salt: bytesToBase64(salt),
        iterations: String(vaultIterations),
        verifier_iv: bytesToBase64(verifierIv),
        verifier_ciphertext: bytesToBase64(new Uint8Array(verifier))
      });
      meta = await JPassDB.getVaultMeta();
      showToast('New encrypted vault created');
    }

    vaultIterations = parseInt(meta.iterations, 10) || 150000;
    const key = await deriveVaultKey(passphrase, base64ToBytes(meta.salt), vaultIterations);
    if (meta.verifier_ciphertext) {
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: base64ToBytes(meta.verifier_iv) },
        key,
        base64ToBytes(meta.verifier_ciphertext)
      );
    }
    vaultKey = key;
    vaultPassphrase.value = '';
    vaultStatus.textContent = 'Unlocked';
    vaultStatus.style.color = '#10b981';
    await renderVaultItems();
    sfx.playSuccess();
  } catch (err) {
    vaultKey = null;
    vaultStatus.textContent = 'Locked — wrong passphrase?';
    vaultStatus.style.color = '#ef4444';
    showToast('Could not unlock vault (wrong passphrase?)');
  }
}

async function renderVaultItems() {
  if (!vaultKey) {
    vaultItemsList.innerHTML = '<div class="empty-state">Unlock the vault to see saved passwords.</div>';
    return;
  }
  try {
    const items = await JPassDB.getVaultItems();
    if (!items.length) {
      vaultItemsList.innerHTML = '<div class="empty-state">Nothing saved yet. Enter a password in the Analyzer tab, then click “Save current password”.</div>';
      return;
    }
    vaultItemsList.innerHTML = items.map(item => `
      <div class="vault-row">
        <div class="vault-main">
          <span class="vault-title">${escapeHtml(item.title)}</span>
          <span class="vault-meta">${escapeHtml(item.created_at)} • ${item.length} chars • ${escapeHtml(item.label)}</span>
        </div>
        <span class="vault-secret" data-id="${item.id}" data-iv="${escapeHtml(item.iv)}" data-cipher="${escapeHtml(item.ciphertext)}" data-revealed="false">••••••••</span>
        <button class="vault-action reveal" data-id="${item.id}">Reveal</button>
        <button class="vault-action remove" data-id="${item.id}">Delete</button>
      </div>
    `).join('');
  } catch (err) {
    vaultItemsList.innerHTML = `<div class="empty-state">Could not load vault: ${escapeHtml(err.message)}</div>`;
  }
}

async function saveVaultPassword() {
  if (!vaultKey) {
    showToast('Unlock the vault first');
    return;
  }
  const password = passwordInput.value;
  if (!password) {
    showToast('Enter a password in the Analyzer tab first');
    return;
  }
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv }, vaultKey, textEncoder.encode(password)
    );
    const a = currentAnalysis || evaluatePassword(password);
    await JPassDB.saveVaultItem({
      title: vaultTitle.value.trim() || 'Untitled',
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(encrypted)),
      score: a.score,
      label: a.label,
      length: password.length
    });
    vaultTitle.value = '';
    showToast('Password encrypted and saved to vault');
    await renderVaultItems();
    await refreshStats();
    sfx.playSuccess();
  } catch (err) {
    showToast(`Save failed: ${err.message}`);
  }
}

vaultItemsList.addEventListener('click', async (event) => {
  const button = event.target.closest('button.vault-action');
  if (!button || !vaultKey) return;
  const id = button.dataset.id;

  if (button.classList.contains('remove')) {
    if (!confirm('Delete this saved password permanently?')) return;
    await JPassDB.deleteVaultItem(id);
    showToast('Saved password deleted');
    await renderVaultItems();
    await refreshStats();
    return;
  }

  if (button.classList.contains('reveal')) {
    const secret = vaultItemsList.querySelector(`.vault-secret[data-id="${id}"]`);
    if (!secret) return;
    if (secret.dataset.revealed === 'true') {
      secret.textContent = '••••••••';
      secret.dataset.revealed = 'false';
      button.textContent = 'Reveal';
      return;
    }
    try {
      const decoder = new TextDecoder();
      const plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: base64ToBytes(secret.dataset.iv) },
        vaultKey,
        base64ToBytes(secret.dataset.cipher)
      );
      secret.textContent = decoder.decode(plain);
      secret.dataset.revealed = 'true';
      button.textContent = 'Hide';
    } catch (err) {
      showToast('Could not decrypt this entry');
    }
  }
});

unlockVaultBtn.addEventListener('click', unlockVault);
saveVaultBtn.addEventListener('click', saveVaultPassword);

clearHistoryBtn.addEventListener('click', async () => {
  if (!JPassDB.available || !confirm('Clear all analysis history?')) return;
  await JPassDB.deleteAnalysis();
  lastSavedPassword = null;
  await refreshHistoryView();
  await refreshStats();
  showToast('Analysis history cleared');
});

clearVaultBtn.addEventListener('click', async () => {
  if (!JPassDB.available || !confirm('Delete ALL saved passwords? This cannot be undone.')) return;
  await JPassDB.deleteVaultItem();
  await renderVaultItems();
  await refreshStats();
  showToast('Vault emptied');
});

// Initial boot
const defaultPassword = 'P@ssw0rd2024!';
passwordInput.value = defaultPassword;
renderAnalysis(evaluatePassword(defaultPassword));
generateCustomPassword();
loadDictionaryFromDB();
