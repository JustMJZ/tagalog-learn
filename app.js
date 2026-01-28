// Tagalog Learning App - Main Application

// State
let currentScreen = 'menu';
let currentCategory = null;
let currentCardIndex = 0;
let currentCards = [];
let learnedInSession = new Set();

let quizType = 'multiple';
let quizQuestions = [];
let currentQuizIndex = 0;
let quizScore = 0;
let quizAnswers = [];

// Progress stored in localStorage
let progress = {
  learned: {},           // { wordId: timestamp }
  streak: 0,
  lastVisit: null,
  quizzesTaken: 0,
  quizCorrect: 0,
  quizTotal: 0,
};

// DOM Elements
const app = document.getElementById('app');
const backBtn = document.getElementById('back-btn');
const statsBtn = document.getElementById('stats-btn');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  loadProgress();
  updateStreak();
  setupEventListeners();
  renderCategories();
  renderPhrases();
  updateDailyWord();
  updateProgressScreen();
  registerServiceWorker();
});

// Service Worker Registration
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
      .then(reg => console.log('Service Worker registered'))
      .catch(err => console.log('Service Worker registration failed:', err));
  }
}

// Local Storage
function loadProgress() {
  const saved = localStorage.getItem('tagalog-progress');
  if (saved) {
    progress = { ...progress, ...JSON.parse(saved) };
  }
}

function saveProgress() {
  localStorage.setItem('tagalog-progress', JSON.stringify(progress));
}

function updateStreak() {
  const today = new Date().toDateString();
  const lastVisit = progress.lastVisit;

  if (!lastVisit) {
    progress.streak = 1;
  } else if (lastVisit === today) {
    // Same day, no change
  } else {
    const last = new Date(lastVisit);
    const now = new Date(today);
    const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      progress.streak++;
    } else if (diffDays > 1) {
      progress.streak = 1;
    }
  }

  progress.lastVisit = today;
  saveProgress();
}

// Navigation
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
  currentScreen = screenId;

  // Show/hide back button
  if (screenId === 'menu') {
    backBtn.classList.add('hidden');
  } else {
    backBtn.classList.remove('hidden');
  }
}

function goBack() {
  switch (currentScreen) {
    case 'flashcard':
      showScreen('categories');
      break;
    case 'quiz':
    case 'quiz-results':
      showScreen('quiz-menu');
      break;
    default:
      showScreen('menu');
  }
}

// Event Listeners
function setupEventListeners() {
  // Navigation
  backBtn.addEventListener('click', goBack);

  // Menu items
  document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', () => {
      const screen = item.dataset.screen;
      showScreen(screen);
    });
  });

  // Stats button
  statsBtn.addEventListener('click', showStatsModal);
  document.getElementById('close-modal').addEventListener('click', () => {
    document.getElementById('stats-modal').classList.add('hidden');
  });

  // Flashcard events
  document.getElementById('flashcard-inner').addEventListener('click', flipCard);
  document.getElementById('speak-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    speakCurrent();
  });
  document.getElementById('speak-slow-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    speakCurrentSlow();
  });
  document.getElementById('card-prev').addEventListener('click', prevCard);
  document.getElementById('card-next').addEventListener('click', nextCard);
  document.getElementById('card-know').addEventListener('click', markAsKnown);

  // Quiz events
  document.querySelectorAll('.quiz-option').forEach(opt => {
    opt.addEventListener('click', () => {
      quizType = opt.dataset.quiz;
      startQuiz();
    });
  });
  document.getElementById('quiz-submit').addEventListener('click', checkTypingAnswer);
  document.getElementById('quiz-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') checkTypingAnswer();
  });
  document.getElementById('quiz-next').addEventListener('click', nextQuestion);
  document.getElementById('retry-quiz').addEventListener('click', () => startQuiz());
  document.getElementById('back-menu').addEventListener('click', () => showScreen('menu'));

  // Progress
  document.getElementById('reset-progress').addEventListener('click', resetProgress);
}

// Daily Word
function updateDailyWord() {
  const allWords = Object.values(VOCABULARY).flat();
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
  const word = allWords[dayOfYear % allWords.length];

  document.getElementById('daily-word-content').innerHTML = `
    <div>
      <span class="daily-tagalog">${word.tagalog}</span><br>
      <span class="daily-english">${word.english}</span>
    </div>
    <button class="daily-speak" onclick="speak('${word.tagalog}')">&#128266;</button>
  `;
}

// Text-to-Speech using ResponsiveVoice
function speak(text) {
  // Check if ResponsiveVoice is available
  if (typeof responsiveVoice !== 'undefined') {
    // Cancel any ongoing speech
    responsiveVoice.cancel();

    // Use Filipino voice with optimized settings
    responsiveVoice.speak(text, "Filipino Female", {
      pitch: 1,
      rate: 0.85,  // Slightly slower for clearer pronunciation
      volume: 1,
      onend: function() {
        console.log("Finished speaking");
      }
    });
  } else if ('speechSynthesis' in window) {
    // Fallback to browser TTS if ResponsiveVoice not loaded
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fil-PH';

    const voices = speechSynthesis.getVoices();
    const filipinoVoice = voices.find(v => v.lang.includes('fil') || v.lang.includes('tl'));
    if (filipinoVoice) {
      utterance.voice = filipinoVoice;
    }

    utterance.rate = 0.85;
    speechSynthesis.speak(utterance);
  }
}

// Speak slowly (for learning mode)
function speakSlow(text) {
  if (typeof responsiveVoice !== 'undefined') {
    responsiveVoice.cancel();
    responsiveVoice.speak(text, "Filipino Female", {
      pitch: 1,
      rate: 0.6,  // Much slower for difficult words
      volume: 1
    });
  } else {
    speak(text); // Fallback
  }
}

function speakCurrent() {
  if (currentCards[currentCardIndex]) {
    speak(currentCards[currentCardIndex].tagalog);
  }
}

function speakCurrentSlow() {
  if (currentCards[currentCardIndex]) {
    speakSlow(currentCards[currentCardIndex].tagalog);
  }
}

// Categories
function renderCategories() {
  const container = document.getElementById('category-list');
  container.innerHTML = CATEGORIES.map(cat => {
    const words = VOCABULARY[cat.id] || [];
    const learnedCount = words.filter(w => progress.learned[`${cat.id}-${w.tagalog}`]).length;
    const percent = words.length ? Math.round((learnedCount / words.length) * 100) : 0;

    return `
      <button class="category-card" onclick="selectCategory('${cat.id}')">
        <span class="category-emoji">${cat.emoji}</span>
        <span class="category-name">${cat.name}</span>
        <span class="category-count">${words.length} words</span>
        <div class="category-bar">
          <div class="category-bar-fill" style="width: ${percent}%"></div>
        </div>
      </button>
    `;
  }).join('');
}

function selectCategory(categoryId) {
  currentCategory = categoryId;
  currentCards = [...VOCABULARY[categoryId]];
  currentCardIndex = 0;
  learnedInSession.clear();

  // Shuffle cards
  shuffleArray(currentCards);

  showScreen('flashcard');
  renderFlashcard();
}

// Flashcards
function renderFlashcard() {
  if (!currentCards.length) return;

  const card = currentCards[currentCardIndex];
  document.getElementById('card-tagalog').textContent = card.tagalog;
  document.getElementById('card-english').textContent = card.english;
  document.getElementById('card-pronunciation').textContent = card.pronunciation || '';

  // Update counter and progress
  document.getElementById('card-counter').textContent = `${currentCardIndex + 1} / ${currentCards.length}`;
  document.getElementById('card-progress').style.width = `${((currentCardIndex + 1) / currentCards.length) * 100}%`;

  // Reset flip state
  document.getElementById('flashcard-inner').classList.remove('flipped');

  // Update know button state
  const wordId = `${currentCategory}-${card.tagalog}`;
  const knowBtn = document.getElementById('card-know');
  if (progress.learned[wordId] || learnedInSession.has(wordId)) {
    knowBtn.textContent = 'Learned ✓';
    knowBtn.style.background = '#9e9e9e';
  } else {
    knowBtn.textContent = 'I know this ✓';
    knowBtn.style.background = '';
  }
}

function flipCard() {
  document.getElementById('flashcard-inner').classList.toggle('flipped');
}

function nextCard() {
  if (currentCardIndex < currentCards.length - 1) {
    currentCardIndex++;
    renderFlashcard();
  }
}

function prevCard() {
  if (currentCardIndex > 0) {
    currentCardIndex--;
    renderFlashcard();
  }
}

function markAsKnown() {
  const card = currentCards[currentCardIndex];
  const wordId = `${currentCategory}-${card.tagalog}`;

  if (!progress.learned[wordId]) {
    progress.learned[wordId] = Date.now();
    learnedInSession.add(wordId);
    saveProgress();
    renderCategories();
    updateProgressScreen();
  }

  // Auto-advance to next card
  if (currentCardIndex < currentCards.length - 1) {
    setTimeout(() => {
      currentCardIndex++;
      renderFlashcard();
    }, 300);
  } else {
    renderFlashcard();
  }
}

// Quiz
function startQuiz() {
  const count = parseInt(document.getElementById('quiz-count').value);

  // Gather all words
  const allWords = Object.entries(VOCABULARY).flatMap(([catId, words]) =>
    words.map(w => ({ ...w, category: catId }))
  );

  // Shuffle and select
  shuffleArray(allWords);
  quizQuestions = allWords.slice(0, count);
  currentQuizIndex = 0;
  quizScore = 0;
  quizAnswers = [];

  showScreen('quiz');
  renderQuestion();
}

function renderQuestion() {
  const question = quizQuestions[currentQuizIndex];
  const questionEl = document.getElementById('quiz-question');
  const optionsEl = document.getElementById('quiz-options');
  const typingEl = document.getElementById('quiz-typing');
  const feedbackEl = document.getElementById('quiz-feedback');
  const nextBtn = document.getElementById('quiz-next');

  // Update progress
  document.getElementById('quiz-counter').textContent = `${currentQuizIndex + 1} / ${quizQuestions.length}`;
  document.getElementById('quiz-score').textContent = `Score: ${quizScore}`;
  document.getElementById('quiz-progress').style.width = `${((currentQuizIndex) / quizQuestions.length) * 100}%`;

  // Reset UI
  feedbackEl.classList.add('hidden');
  nextBtn.classList.add('hidden');
  optionsEl.innerHTML = '';
  typingEl.classList.add('hidden');

  if (quizType === 'multiple') {
    questionEl.innerHTML = `
      <span class="word">${question.tagalog}</span>
      <span class="instruction">What does this mean?</span>
    `;

    // Generate options (1 correct + 3 wrong)
    const options = generateOptions(question);
    optionsEl.classList.remove('hidden');
    optionsEl.innerHTML = options.map(opt => `
      <button onclick="checkAnswer(this, '${escapeHtml(opt)}', '${escapeHtml(question.english)}')">${opt}</button>
    `).join('');

  } else if (quizType === 'typing') {
    questionEl.innerHTML = `
      <span class="word">${question.tagalog}</span>
      <span class="instruction">Type the English translation</span>
    `;
    optionsEl.classList.add('hidden');
    typingEl.classList.remove('hidden');
    document.getElementById('quiz-input').value = '';
    document.getElementById('quiz-input').focus();

  } else if (quizType === 'listening') {
    questionEl.innerHTML = `
      <button class="listen-btn" onclick="speak('${escapeHtml(question.tagalog)}')">&#128266;</button>
      <span class="instruction">Listen and choose the meaning</span>
    `;

    // Auto-play audio
    setTimeout(() => speak(question.tagalog), 500);

    const options = generateOptions(question);
    optionsEl.classList.remove('hidden');
    optionsEl.innerHTML = options.map(opt => `
      <button onclick="checkAnswer(this, '${escapeHtml(opt)}', '${escapeHtml(question.english)}')">${opt}</button>
    `).join('');
  }
}

function generateOptions(correctQuestion) {
  const allWords = Object.values(VOCABULARY).flat();
  const wrongAnswers = allWords
    .filter(w => w.english !== correctQuestion.english)
    .map(w => w.english);

  shuffleArray(wrongAnswers);
  const options = [correctQuestion.english, ...wrongAnswers.slice(0, 3)];
  shuffleArray(options);

  return options;
}

function checkAnswer(button, selected, correct) {
  const buttons = document.querySelectorAll('#quiz-options button');
  buttons.forEach(btn => btn.disabled = true);

  const isCorrect = normalizeAnswer(selected) === normalizeAnswer(correct);
  const question = quizQuestions[currentQuizIndex];

  if (isCorrect) {
    button.classList.add('correct');
    quizScore++;
    showFeedback(true);
  } else {
    button.classList.add('incorrect');
    // Highlight correct answer
    buttons.forEach(btn => {
      if (normalizeAnswer(btn.textContent) === normalizeAnswer(correct)) {
        btn.classList.add('correct');
      }
    });
    showFeedback(false, correct);
  }

  quizAnswers.push({
    tagalog: question.tagalog,
    correct: question.english,
    selected: selected,
    isCorrect
  });

  document.getElementById('quiz-next').classList.remove('hidden');
}

function checkTypingAnswer() {
  const input = document.getElementById('quiz-input');
  const userAnswer = input.value.trim();
  const question = quizQuestions[currentQuizIndex];
  const correct = question.english;

  const isCorrect = normalizeAnswer(userAnswer) === normalizeAnswer(correct);

  if (isCorrect) {
    quizScore++;
    showFeedback(true);
  } else {
    showFeedback(false, correct);
  }

  quizAnswers.push({
    tagalog: question.tagalog,
    correct: correct,
    selected: userAnswer,
    isCorrect
  });

  input.disabled = true;
  document.getElementById('quiz-submit').disabled = true;
  document.getElementById('quiz-next').classList.remove('hidden');
}

function normalizeAnswer(str) {
  return str.toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function showFeedback(isCorrect, correctAnswer = '') {
  const feedbackEl = document.getElementById('quiz-feedback');
  feedbackEl.classList.remove('hidden', 'correct', 'incorrect');
  feedbackEl.classList.add(isCorrect ? 'correct' : 'incorrect');

  if (isCorrect) {
    feedbackEl.textContent = 'Correct! Magaling!';
  } else {
    feedbackEl.textContent = `Incorrect. The answer is: ${correctAnswer}`;
  }
}

function nextQuestion() {
  currentQuizIndex++;

  if (currentQuizIndex >= quizQuestions.length) {
    showQuizResults();
  } else {
    // Reset UI for typing quiz
    document.getElementById('quiz-input').disabled = false;
    document.getElementById('quiz-submit').disabled = false;
    renderQuestion();
  }
}

function showQuizResults() {
  // Update stats
  progress.quizzesTaken++;
  progress.quizCorrect += quizScore;
  progress.quizTotal += quizQuestions.length;
  saveProgress();
  updateProgressScreen();

  showScreen('quiz-results');

  const percent = Math.round((quizScore / quizQuestions.length) * 100);
  document.getElementById('results-score').textContent = `${percent}%`;

  let message;
  if (percent === 100) message = 'Perfect! Napakagaling! 🎉';
  else if (percent >= 80) message = 'Great job! Magaling! 👏';
  else if (percent >= 60) message = 'Good effort! Keep practicing! 💪';
  else message = 'Keep learning! You\'ll get better! 📚';

  document.getElementById('results-message').textContent = message;

  // Show breakdown
  const breakdown = document.getElementById('results-breakdown');
  const wrongAnswers = quizAnswers.filter(a => !a.isCorrect);

  if (wrongAnswers.length > 0) {
    breakdown.innerHTML = `
      <h4>Review these words:</h4>
      ${wrongAnswers.map(a => `
        <div class="result-item wrong">
          <span>${a.tagalog}</span>
          <span>${a.correct}</span>
        </div>
      `).join('')}
    `;
  } else {
    breakdown.innerHTML = '<p>You got everything right!</p>';
  }
}

// Phrases
function renderPhrases() {
  const tabsContainer = document.getElementById('phrase-categories');
  tabsContainer.innerHTML = PHRASE_CATEGORIES.map((cat, i) => `
    <button class="phrase-tab ${i === 0 ? 'active' : ''}" onclick="selectPhraseCategory('${cat.id}', this)">
      ${cat.name}
    </button>
  `).join('');

  selectPhraseCategory('essential', tabsContainer.querySelector('.phrase-tab'));
}

function selectPhraseCategory(categoryId, button) {
  // Update active tab
  document.querySelectorAll('.phrase-tab').forEach(t => t.classList.remove('active'));
  if (button) button.classList.add('active');

  // Render phrases
  const phrases = PHRASES[categoryId] || [];
  const container = document.getElementById('phrase-list');

  container.innerHTML = phrases.map(phrase => `
    <div class="phrase-card">
      <div class="phrase-text">
        <div class="phrase-tagalog">${phrase.tagalog}</div>
        <div class="phrase-english">${phrase.english}</div>
      </div>
      <button class="phrase-speak" onclick="speak('${escapeHtml(phrase.tagalog)}')">&#128266;</button>
    </div>
  `).join('');
}

// Progress Screen
function updateProgressScreen() {
  const learnedCount = Object.keys(progress.learned).length;
  const totalWords = Object.values(VOCABULARY).flat().length;
  const accuracy = progress.quizTotal > 0
    ? Math.round((progress.quizCorrect / progress.quizTotal) * 100)
    : 0;

  document.getElementById('stat-learned').textContent = learnedCount;
  document.getElementById('stat-streak').textContent = progress.streak;
  document.getElementById('stat-quizzes').textContent = progress.quizzesTaken;
  document.getElementById('stat-accuracy').textContent = `${accuracy}%`;

  // Modal stats
  document.getElementById('modal-learned').textContent = learnedCount;
  document.getElementById('modal-streak').textContent = progress.streak;
  document.getElementById('modal-accuracy').textContent = `${accuracy}%`;

  // Category progress
  const catProgress = document.getElementById('category-progress');
  catProgress.innerHTML = CATEGORIES.map(cat => {
    const words = VOCABULARY[cat.id] || [];
    const learned = words.filter(w => progress.learned[`${cat.id}-${w.tagalog}`]).length;
    const percent = words.length ? Math.round((learned / words.length) * 100) : 0;

    return `
      <div class="progress-item">
        <div class="progress-item-header">
          <span class="progress-item-name">${cat.emoji} ${cat.name}</span>
          <span class="progress-item-count">${learned} / ${words.length}</span>
        </div>
        <div class="progress-bar">
          <div style="width: ${percent}%; background: var(--success);"></div>
        </div>
      </div>
    `;
  }).join('');
}

function showStatsModal() {
  updateProgressScreen();
  document.getElementById('stats-modal').classList.remove('hidden');
}

function resetProgress() {
  if (confirm('Are you sure you want to reset all progress? This cannot be undone.')) {
    progress = {
      learned: {},
      streak: 0,
      lastVisit: new Date().toDateString(),
      quizzesTaken: 0,
      quizCorrect: 0,
      quizTotal: 0,
    };
    saveProgress();
    renderCategories();
    updateProgressScreen();
    alert('Progress has been reset.');
  }
}

// Utilities
function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function escapeHtml(text) {
  return text.replace(/'/g, "\\'").replace(/"/g, '\\"');
}

// Make functions available globally for onclick handlers
window.selectCategory = selectCategory;
window.selectPhraseCategory = selectPhraseCategory;
window.speak = speak;
window.speakSlow = speakSlow;
