/**
 * Quizify AI - Core Application Logic
 * Powered by Google Gemini 2.5 Flash & Vanilla Javascript
 */

// --- Application State ---
const state = {
  apiKey: null,
  quizTitle: 'Custom Quiz',
  questions: [],
  currentQuestionIndex: 0,
  userAnswers: [], // stores: { selectedIndex: number, correctIndex: number, timeSpent: number, isTimeout: boolean }

  // Timer Settings
  timerInterval: null,
  secondsPerQuestion: 45, // Generous 45 seconds answer limit
  questionTimeRemaining: 45,
  questionTimeSpent: 0,
  totalQuizTimeSpent: 0,

  // Custom loading message rotation
  loadingInterval: null,

  // Theme Preference
  theme: 'dark',

  // Gameplay Auto-Advance Handles
  autoAdvanceTimeout: null,
  autoAdvanceInterval: null
};

// --- DOM Cache Elements ---
const DOM = {
  // Navigation, API status & Theme Switcher
  apiStatusPill: document.getElementById('apiStatusPill'),
  apiStatusText: document.getElementById('apiStatusText'),
  resetKeyBtn: document.getElementById('resetKeyBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeToggleIcon: document.getElementById('themeToggleIcon'),

  // Screens
  screenApiKey: document.getElementById('screenApiKey'),
  screenDashboard: document.getElementById('screenDashboard'),
  screenLoader: document.getElementById('screenLoader'),
  screenQuizPlay: document.getElementById('screenQuizPlay'),
  screenResults: document.getElementById('screenResults'),

  // Screen 1: API Configuration
  apiKeyForm: document.getElementById('apiKeyForm'),
  geminiApiKey: document.getElementById('geminiApiKey'),
  toggleApiVisibility: document.getElementById('toggleApiVisibility'),
  toggleIcon: document.getElementById('toggleIcon'),
  apiKeyStatusMsg: document.getElementById('apiKeyStatusMsg'),
  saveApiKeyBtn: document.getElementById('saveApiKeyBtn'),

  // Screen 2: Dashboard Config
  quizConfigForm: document.getElementById('quizConfigForm'),
  customTopic: document.getElementById('customTopic'),
  difficultyGroup: document.getElementById('difficultyGroup'),
  formatGroup: document.getElementById('formatGroup'),
  questionCount: document.getElementById('questionCount'),
  questionCountVal: document.getElementById('questionCountVal'),
  customPrompt: document.getElementById('customPrompt'),
  generateQuizBtn: document.getElementById('generateQuizBtn'),

  // Screen 3: Generation Loader
  loadingTitle: document.getElementById('loadingTitle'),
  loadingSubtitle: document.getElementById('loadingSubtitle'),

  // Screen 4: Quiz Playing
  currentQuestionNum: document.getElementById('currentQuestionNum'),
  totalQuestionsCount: document.getElementById('totalQuestionsCount'),
  timerBox: document.getElementById('timerBox'),
  timerCountdown: document.getElementById('timerCountdown'),
  timerLinearIndicator: document.getElementById('timerLinearIndicator'),
  activeQuestionText: document.getElementById('activeQuestionText'),
  activeOptionsWrapper: document.getElementById('activeOptionsWrapper'),
  nextQuestionBtn: document.getElementById('nextQuestionBtn'),
  activeExplanationReveal: document.getElementById('activeExplanationReveal'),
  activeExplanationText: document.getElementById('activeExplanationText'),

  // Screen 5: Results Scorecard
  scoreRingFill: document.getElementById('scoreRingFill'),
  scoreRadialNum: document.getElementById('scoreRadialNum'),
  resultsHeading: document.getElementById('resultsHeading'),
  resultsSubtitle: document.getElementById('resultsSubtitle'),
  statsCorrectCount: document.getElementById('statsCorrectCount'),
  statsIncorrectCount: document.getElementById('statsIncorrectCount'),
  statsTotalTimeText: document.getElementById('statsTotalTimeText'),
  resultsReviewsContainer: document.getElementById('resultsReviewsContainer'),
  resultsRestartBtn: document.getElementById('resultsRestartBtn'),
  resultsChangeApiKeyBtn: document.getElementById('resultsChangeApiKeyBtn')
};

// --- Initialization & API Key Recovery ---
document.addEventListener('DOMContentLoaded', () => {
  initializeTheme();
  setupEventListeners();
  recoverApiKey();
});

// Try to recover the API key from storage
function recoverApiKey() {
  const cachedKey = localStorage.getItem('quizify_gemini_api_key');
  if (cachedKey) {
    state.apiKey = cachedKey;
    updateStatusPill(true, 'Engine Ready');
    showScreen(DOM.screenDashboard);
  } else {
    updateStatusPill(false, 'No Key Hooked');
    showScreen(DOM.screenApiKey);
  }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
  // Theme Switcher Click Handler
  DOM.themeToggleBtn.addEventListener('click', toggleTheme);

  // Toggle password visibility
  DOM.toggleApiVisibility.addEventListener('click', () => {
    const isPassword = DOM.geminiApiKey.type === 'password';
    DOM.geminiApiKey.type = isPassword ? 'text' : 'password';
    DOM.toggleIcon.className = isPassword ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
  });

  // API Key Form Submission
  DOM.apiKeyForm.addEventListener('submit', handleApiKeySubmit);

  // Clear API key
  DOM.resetKeyBtn.addEventListener('click', disconnectApiKey);
  DOM.resultsChangeApiKeyBtn.addEventListener('click', disconnectApiKey);

  // Topic pill quick selectors
  const topicPills = document.querySelectorAll('.topic-pill');
  topicPills.forEach(pill => {
    pill.addEventListener('click', () => {
      topicPills.forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
      // Clear custom topic input when pill is chosen
      DOM.customTopic.value = '';
    });
  });

  // Clear selected pills when starting to type in the custom topic text field
  DOM.customTopic.addEventListener('input', () => {
    if (DOM.customTopic.value.trim() !== '') {
      document.querySelectorAll('.topic-pill').forEach(pill => pill.classList.remove('selected'));
    }
  });

  // Slider update counter
  DOM.questionCount.addEventListener('input', (e) => {
    DOM.questionCountVal.textContent = e.target.value;
  });

  // Pill group multi-choice toggles
  setupPillGroupBehavior('difficultyGroup');
  setupPillGroupBehavior('formatGroup');
  setupPillGroupBehavior('modelGroup');

  // Quiz submission
  DOM.quizConfigForm.addEventListener('submit', handleQuizGeneration);

  // Play controls
  DOM.nextQuestionBtn.addEventListener('click', advanceQuizFlow);
  DOM.resultsRestartBtn.addEventListener('click', () => {
    showScreen(DOM.screenDashboard);
  });
}

// Helper to manage toggle active class in pill menus
function setupPillGroupBehavior(groupId) {
  const container = document.getElementById(groupId);
  const pills = container.querySelectorAll('.select-pill');
  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('selected'));
      pill.classList.add('selected');
    });
  });
}

// --- Theme Switcher Actions ---
function initializeTheme() {
  const cachedTheme = localStorage.getItem('quizify_theme') || 'dark';
  state.theme = cachedTheme;

  if (cachedTheme === 'light') {
    document.body.classList.add('light-mode');
    DOM.themeToggleIcon.className = 'fa-solid fa-moon';
    DOM.themeToggleBtn.title = 'Switch to Dark Mode';
  } else {
    document.body.classList.remove('light-mode');
    DOM.themeToggleIcon.className = 'fa-solid fa-sun';
    DOM.themeToggleBtn.title = 'Switch to Light Mode';
  }
}

function toggleTheme() {
  const newTheme = state.theme === 'dark' ? 'light' : 'dark';
  state.theme = newTheme;
  localStorage.setItem('quizify_theme', newTheme);

  if (newTheme === 'light') {
    document.body.classList.add('light-mode');
    DOM.themeToggleIcon.className = 'fa-solid fa-moon';
    DOM.themeToggleBtn.title = 'Switch to Dark Mode';
  } else {
    document.body.classList.remove('light-mode');
    DOM.themeToggleIcon.className = 'fa-solid fa-sun';
    DOM.themeToggleBtn.title = 'Switch to Light Mode';
  }
}


// --- Status & Navigation Utilities ---
function showScreen(activeScreen) {
  const screens = [DOM.screenApiKey, DOM.screenDashboard, DOM.screenLoader, DOM.screenQuizPlay, DOM.screenResults];
  screens.forEach(screen => {
    screen.classList.remove('active');
  });
  activeScreen.classList.add('active');

  // Smooth scroll to top of card on transition
  activeScreen.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function updateStatusPill(isConnected, text) {
  if (isConnected) {
    DOM.apiStatusPill.classList.add('active');
    DOM.apiStatusText.textContent = text;
    DOM.resetKeyBtn.style.display = 'inline-flex';
  } else {
    DOM.apiStatusPill.classList.remove('active');
    DOM.apiStatusText.textContent = text;
    DOM.resetKeyBtn.style.display = 'none';
  }
}

// --- API Key Handlers ---
async function handleApiKeySubmit(e) {
  e.preventDefault();
  const inputKey = DOM.geminiApiKey.value.trim();
  if (!inputKey) return;

  setLoadingState(DOM.saveApiKeyBtn, true, 'Validating Key...');
  showStatusMessage(DOM.apiKeyStatusMsg, false); // clear

  try {
    const isValid = await validateGeminiKey(inputKey);
    if (isValid) {
      state.apiKey = inputKey;
      localStorage.setItem('quizify_gemini_api_key', inputKey);

      showStatusMessage(DOM.apiKeyStatusMsg, true, 'API Key verified successfully!');
      updateStatusPill(true, 'Engine Ready');

      setTimeout(() => {
        setLoadingState(DOM.saveApiKeyBtn, false);
        showScreen(DOM.screenDashboard);
      }, 1000);
    }
  } catch (error) {
    console.error('API Verification error:', error);
    showStatusMessage(DOM.apiKeyStatusMsg, false, 'Invalid API Key. Please check the key and verify network access.');
    setLoadingState(DOM.saveApiKeyBtn, false);
  }
}

function disconnectApiKey() {
  state.apiKey = null;
  localStorage.removeItem('quizify_gemini_api_key');
  updateStatusPill(false, 'No Key Hooked');

  // Reset forms
  DOM.geminiApiKey.value = '';
  DOM.apiKeyStatusMsg.style.display = 'none';

  showScreen(DOM.screenApiKey);
}

// Check key validity by pinging Gemini model with a tiny token prompt
async function validateGeminiKey(key) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: "test key integrity. Respond with exactly 'OK'." }]
      }]
    })
  });

  if (!response.ok) {
    throw new Error(`API returned HTTP ${response.status}`);
  }

  const data = await response.json();
  return !!(data.candidates && data.candidates[0]);
}

function showStatusMessage(element, isSuccess, text = '') {
  element.className = 'status-msg ' + (isSuccess ? 'success' : 'error');
  if (text) {
    element.innerHTML = `<i class="fa-solid ${isSuccess ? 'fa-circle-check' : 'fa-circle-xmark'}"></i> <span>${text}</span>`;
    element.style.display = 'flex';
  } else {
    element.style.display = 'none';
  }
}

function setLoadingState(button, isLoading, text = 'Processing...') {
  if (isLoading) {
    button.disabled = true;
    button.dataset.originalHtml = button.innerHTML;
    button.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${text}</span>`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
    }
  }
}

// --- Loading Text Rotation Animation ---
function startLoadingMessageRotation() {
  const loadingPrompts = [
    "Establishing connection to Gemini's neural matrix...",
    "Parsing your request taxonomy...",
    "Injecting educational directives...",
    "Drafting complex distractor responses...",
    "Double checking fact models...",
    "Polishing structured schema formats...",
    "Finalizing custom quiz package..."
  ];

  let index = 0;
  DOM.loadingSubtitle.textContent = loadingPrompts[0];

  state.loadingInterval = setInterval(() => {
    index = (index + 1) % loadingPrompts.length;
    DOM.loadingSubtitle.style.opacity = 0;
    setTimeout(() => {
      DOM.loadingSubtitle.textContent = loadingPrompts[index];
      DOM.loadingSubtitle.style.opacity = 1;
    }, 300);
  }, 2000);
}

function stopLoadingMessageRotation() {
  if (state.loadingInterval) {
    clearInterval(state.loadingInterval);
    state.loadingInterval = null;
  }
}

// --- Quiz Generation Processor ---
async function handleQuizGeneration() {
  // Determine chosen topic
  let selectedTopic = '';
  const selectedPill = document.querySelector('.topic-pill.selected');
  if (selectedPill) {
    selectedTopic = selectedPill.dataset.topic;
  } else {
    selectedTopic = DOM.customTopic.value.trim();
  }

  if (!selectedTopic) {
    alert("Please select a popular category or type a custom topic first.");
    return;
  }

  // Parameters
  const difficulty = document.querySelector('#difficultyGroup .select-pill.selected').dataset.value;
  const format = document.querySelector('#formatGroup .select-pill.selected').dataset.value;
  const count = parseInt(DOM.questionCount.value, 10);
  const instructions = DOM.customPrompt.value.trim();
  const chosenModel = document.querySelector('#modelGroup .select-pill.selected').dataset.value;

  // Reset play state
  state.questions = [];
  state.currentQuestionIndex = 0;
  state.userAnswers = [];
  state.totalQuizTimeSpent = 0;

  // Show loader and animate messages
  showScreen(DOM.screenLoader);
  startLoadingMessageRotation();

  try {
    const quizResponse = await generateQuizFromGemini(selectedTopic, difficulty, format, count, instructions, chosenModel);
    stopLoadingMessageRotation();

    if (quizResponse && quizResponse.questions && quizResponse.questions.length > 0) {
      state.quizTitle = quizResponse.title || `Custom Quiz: ${selectedTopic}`;
      state.questions = quizResponse.questions;

      // Start the quiz
      initializeQuizGameplay();
    } else {
      throw new Error("Invalid or empty quiz data format received.");
    }
  } catch (error) {
    console.error('Quiz creation failed:', error);
    stopLoadingMessageRotation();
    alert("Could not generate quiz. Check your API key limit and network connection. Error: " + error.message);
    showScreen(DOM.screenDashboard);
  }
}

// The heavy-lifter calling Gemini using Structured Outputs JSON schema
async function generateQuizFromGemini(topic, difficulty, format, count, instructions, chosenModel) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${chosenModel}:generateContent?key=${state.apiKey}`;

  const systemPrompt = `You are an expert educator. Create a high-quality quiz about "${topic}". 
Difficulty level: ${difficulty}. 
Total number of questions: ${count}. 
Question formats preferred: ${format}.
Make the questions educational, modern, and engaging. Avoid dry descriptions. For each question, supply 4 distinct choices (or exactly 2 for True/False questions) and include an explanation that elaborates on the concept to teach the user something valuable.
${instructions ? `Follow these custom directives strictly: "${instructions}"` : ''}`;

  const requestBody = {
    contents: [{
      parts: [{ text: systemPrompt }]
    }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                question: { type: "STRING" },
                options: {
                  type: "ARRAY",
                  items: { type: "STRING" }
                },
                correctAnswerIndex: { type: "INTEGER" },
                explanation: { type: "STRING" }
              },
              required: ["question", "options", "correctAnswerIndex", "explanation"]
            }
          }
        },
        required: ["title", "questions"]
      }
    }
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    throw new Error(`Google API responded with code ${response.status}`);
  }

  const result = await response.json();

  // Extract and parse text contents
  const textOutput = result.candidates[0].content.parts[0].text;
  return JSON.parse(textOutput);
}

// --- Gameplay Engine ---
function initializeQuizGameplay() {
  DOM.totalQuestionsCount.textContent = state.questions.length;
  DOM.nextQuestionBtn.textContent = state.questions.length === 1 ? 'Finish Quiz' : 'Next Question';

  showScreen(DOM.screenQuizPlay);
  renderActiveQuestion();
}

function renderActiveQuestion() {
  // Clear any existing active options and auto-advance timers
  clearAutoAdvance();
  DOM.activeExplanationReveal.style.display = 'none';
  DOM.activeExplanationText.textContent = '';
  DOM.activeOptionsWrapper.innerHTML = '';
  DOM.nextQuestionBtn.disabled = true;

  const currentQ = state.questions[state.currentQuestionIndex];
  DOM.currentQuestionNum.textContent = state.currentQuestionIndex + 1;
  DOM.activeQuestionText.textContent = currentQ.question;

  // Question Timer Reset
  state.questionTimeRemaining = state.secondsPerQuestion;
  state.questionTimeSpent = 0;
  updateTimerUI();

  // Render Option buttons
  const badgeLabels = ['A', 'B', 'C', 'D', 'E', 'F'];
  currentQ.options.forEach((optText, index) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.innerHTML = `
      <div class="option-badge">${badgeLabels[index] || (index + 1)}</div>
      <div class="option-text">${escapeHtml(optText)}</div>
      <div class="option-feedback-icon"><i class="fa-solid"></i></div>
    `;

    btn.addEventListener('click', () => handleOptionSelection(index));
    DOM.activeOptionsWrapper.appendChild(btn);
  });

  // Kickstart live question timer countdown
  startQuestionTimer();
}

// Live Question Timer Countdowns
function startQuestionTimer() {
  if (state.timerInterval) clearInterval(state.timerInterval);
  state.timerActive = true;

  state.timerInterval = setInterval(() => {
    state.questionTimeRemaining--;
    state.questionTimeSpent++;
    state.totalQuizTimeSpent++;

    updateTimerUI();

    if (state.questionTimeRemaining <= 0) {
      clearInterval(state.timerInterval);
      state.timerActive = false;
      handleTimeout();
    }
  }, 1000);
}

function updateTimerUI() {
  DOM.timerCountdown.textContent = `${state.questionTimeRemaining}s`;

  // Linear gauge fill
  const percentage = (state.questionTimeRemaining / state.secondsPerQuestion) * 100;
  DOM.timerLinearIndicator.style.width = `${percentage}%`;

  // Visual warning colors on low clock
  if (state.questionTimeRemaining <= 6) {
    DOM.timerBox.classList.add('warning');
    DOM.timerLinearIndicator.classList.add('warning');
  } else {
    DOM.timerBox.classList.remove('warning');
    DOM.timerLinearIndicator.classList.remove('warning');
  }
}

// Capture option selection, block interaction, display highlights instantly
function handleOptionSelection(selectedIndex) {
  // Turn off timer countdown
  if (state.timerInterval) clearInterval(state.timerInterval);
  state.timerActive = false;

  const currentQ = state.questions[state.currentQuestionIndex];
  const optionButtons = DOM.activeOptionsWrapper.querySelectorAll('.option-btn');

  const isCorrect = selectedIndex === currentQ.correctAnswerIndex;

  // Lock all buttons
  optionButtons.forEach((btn, idx) => {
    btn.disabled = true;

    if (idx === currentQ.correctAnswerIndex) {
      btn.classList.add('correct');
      btn.querySelector('.option-feedback-icon i').className = 'fa-solid fa-circle-check';
    } else if (idx === selectedIndex && !isCorrect) {
      btn.classList.add('incorrect');
      btn.querySelector('.option-feedback-icon i').className = 'fa-solid fa-circle-xmark';
    }
  });

  // Store user response trace
  state.userAnswers.push({
    selectedIndex: selectedIndex,
    correctIndex: currentQ.correctAnswerIndex,
    timeSpent: state.questionTimeSpent,
    isTimeout: false
  });

  // Enable navigation button
  DOM.nextQuestionBtn.disabled = false;

  // Snappy auto-advance for right answer vs study time with insight for wrong answer
  if (isCorrect) {
    triggerAutoAdvance(1500); // Snappy 1.5s delay
  } else {
    DOM.activeExplanationText.textContent = currentQ.explanation;
    DOM.activeExplanationReveal.style.display = 'block';
    triggerAutoAdvance(5000); // Generous 5s delay to study explanation
  }
}

// Automatically reveal answers on timeout
function handleTimeout() {
  const currentQ = state.questions[state.currentQuestionIndex];
  const optionButtons = DOM.activeOptionsWrapper.querySelectorAll('.option-btn');

  optionButtons.forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === currentQ.correctAnswerIndex) {
      btn.classList.add('correct');
      btn.querySelector('.option-feedback-icon i').className = 'fa-solid fa-circle-check';
    }
  });

  state.userAnswers.push({
    selectedIndex: -1, // representing timeout
    correctIndex: currentQ.correctAnswerIndex,
    timeSpent: state.secondsPerQuestion,
    isTimeout: true
  });

  DOM.nextQuestionBtn.disabled = false;

  // Reveal explanation and trigger 5s auto-advance
  DOM.activeExplanationText.textContent = currentQ.explanation;
  DOM.activeExplanationReveal.style.display = 'block';
  triggerAutoAdvance(5000);
}

function advanceQuizFlow() {
  clearAutoAdvance();
  state.currentQuestionIndex++;

  if (state.currentQuestionIndex < state.questions.length) {
    if (state.currentQuestionIndex === state.questions.length - 1) {
      DOM.nextQuestionBtn.innerHTML = `
        <span>Finish Quiz</span>
        <i class="fa-solid fa-flag-checkered"></i>
      `;
    }
    renderActiveQuestion();
  } else {
    // We are done! Compute results
    finishQuizAndShowResults();
  }
}

// --- Results Scorecard Engine ---
function finishQuizAndShowResults() {
  if (state.timerInterval) clearInterval(state.timerInterval);

  let correctCount = 0;
  let incorrectCount = 0;

  state.userAnswers.forEach(ans => {
    if (ans.selectedIndex === ans.correctIndex) correctCount++;
    else incorrectCount++;
  });

  const totalQuestions = state.questions.length;
  const scorePercent = Math.round((correctCount / totalQuestions) * 100);

  // Update Statistics metrics
  DOM.statsCorrectCount.textContent = correctCount;
  DOM.statsIncorrectCount.textContent = incorrectCount;
  DOM.statsTotalTimeText.textContent = `${state.totalQuizTimeSpent}s`;
  DOM.scoreRadialNum.textContent = `${scorePercent}%`;

  // Animate circular progress ring
  // Circumference of R=70 circle is ~440.
  const circumference = 440;
  const dashoffset = circumference - (circumference * scorePercent) / 100;

  // Set values synchronously and trigger animation after simple frame delay
  DOM.scoreRingFill.style.strokeDasharray = circumference;
  DOM.scoreRingFill.style.strokeDashoffset = circumference;

  setTimeout(() => {
    DOM.scoreRingFill.style.strokeDashoffset = dashoffset;
  }, 150);

  // Tailor title and encouraging remarks
  if (scorePercent === 100) {
    DOM.resultsHeading.textContent = "Perfect Score! 🏆";
    DOM.resultsSubtitle.textContent = "You fully mastered the topic with total comprehension.";
  } else if (scorePercent >= 80) {
    DOM.resultsHeading.textContent = "Outstanding Mind! 🧠";
    DOM.resultsSubtitle.textContent = "Superb depth of logic. Almost flawless!";
  } else if (scorePercent >= 50) {
    DOM.resultsHeading.textContent = "Great Attempt! 👍";
    DOM.resultsSubtitle.textContent = "Solid understanding. review the explanation sheets to refine your details.";
  } else {
    DOM.resultsHeading.textContent = "Keep Learning! 📚";
    DOM.resultsSubtitle.textContent = "A great foundation. Try again to push your knowledge higher.";
  }

  // Draw Explanation Review List
  renderDetailedReviews();

  showScreen(DOM.screenResults);
}

function renderDetailedReviews() {
  DOM.resultsReviewsContainer.innerHTML = '';
  const badgeLabels = ['A', 'B', 'C', 'D', 'E', 'F'];

  state.questions.forEach((q, qIdx) => {
    const userAns = state.userAnswers[qIdx];
    const itemDiv = document.createElement('div');
    itemDiv.className = 'review-item';

    let optionsHtml = '';
    q.options.forEach((optText, optIdx) => {
      let statusClass = '';
      let icon = '';

      const isCorrectOption = optIdx === q.correctAnswerIndex;
      const isUserChoice = optIdx === userAns.selectedIndex;

      if (isCorrectOption) {
        statusClass = 'should-have-picked';
        icon = '<i class="fa-solid fa-circle-check" style="color: var(--color-success);"></i>';
      }

      if (isUserChoice) {
        if (isCorrectOption) {
          statusClass = 'user-picked-correct';
          icon = '<i class="fa-solid fa-circle-check" style="color: var(--color-success);"></i>';
        } else {
          statusClass = 'user-picked-incorrect';
          icon = '<i class="fa-solid fa-circle-xmark" style="color: var(--color-error);"></i>';
        }
      }

      optionsHtml += `
        <div class="review-opt ${statusClass}">
          ${icon || `<span style="font-weight:700; width: 14px; display:inline-block;">${badgeLabels[optIdx]}</span>`}
          <span style="margin-left: 0.25rem;">${escapeHtml(optText)}</span>
        </div>
      `;
    });

    const isTimeout = userAns.isTimeout;
    const answeredText = isTimeout ?
      `<span style="color: var(--color-error); font-weight: 600;"><i class="fa-solid fa-hourglass-end"></i> Timeout</span>` :
      (userAns.selectedIndex === q.correctAnswerIndex ?
        `<span style="color: var(--color-success); font-weight: 600;"><i class="fa-solid fa-check"></i> Correct</span>` :
        `<span style="color: var(--color-error); font-weight: 600;"><i class="fa-solid fa-x"></i> Incorrect</span>`
      );

    itemDiv.innerHTML = `
      <div class="review-question">
        <span class="review-question-num">Q${qIdx + 1}.</span>
        <span>${escapeHtml(q.question)}</span>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.5rem;">
        Your answer: ${answeredText} &bull; Time spent: <strong>${userAns.timeSpent}s</strong>
      </div>
      <div class="review-options">
        ${optionsHtml}
      </div>
      <div class="review-explanation">
        <i class="fa-solid fa-lightbulb" style="color: var(--color-primary); margin-right: 0.25rem;"></i>
        <strong>Insight:</strong> ${escapeHtml(q.explanation)}
      </div>
    `;

    DOM.resultsReviewsContainer.appendChild(itemDiv);
  });
}

// Simple HTML escaping helper for defense-in-depth against prompt injection
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// --- Gameplay Auto-Advance Core ---
function clearAutoAdvance() {
  if (state.autoAdvanceTimeout) {
    clearTimeout(state.autoAdvanceTimeout);
    state.autoAdvanceTimeout = null;
  }
  if (state.autoAdvanceInterval) {
    clearInterval(state.autoAdvanceInterval);
    state.autoAdvanceInterval = null;
  }

  // Re-establish original button labels if we have active questions loaded
  if (state.questions && state.questions.length > 0) {
    const isLast = state.currentQuestionIndex === state.questions.length - 1;
    DOM.nextQuestionBtn.innerHTML = isLast ?
      `<span>Finish Quiz</span> <i class="fa-solid fa-flag-checkered"></i>` :
      `<span>Next Question</span> <i class="fa-solid fa-arrow-right-long"></i>`;
  }
}

function triggerAutoAdvance(delayMs) {
  clearAutoAdvance();

  let secondsLeft = Math.ceil(delayMs / 1000);
  const isLast = state.currentQuestionIndex === state.questions.length - 1;
  const actionLabel = isLast ? 'Finish Quiz' : 'Next Question';
  const iconHtml = isLast ? '<i class="fa-solid fa-flag-checkered"></i>' : '<i class="fa-solid fa-arrow-right-long"></i>';

  DOM.nextQuestionBtn.innerHTML = `<span>${actionLabel} (Auto in ${secondsLeft}s)</span> ${iconHtml}`;

  // Update button visual countdown every second
  state.autoAdvanceInterval = setInterval(() => {
    secondsLeft--;
    if (secondsLeft > 0) {
      DOM.nextQuestionBtn.innerHTML = `<span>${actionLabel} (Auto in ${secondsLeft}s)</span> ${iconHtml}`;
    } else {
      clearInterval(state.autoAdvanceInterval);
      state.autoAdvanceInterval = null;
    }
  }, 1000);

  // Execute auto-advance
  state.autoAdvanceTimeout = setTimeout(() => {
    clearAutoAdvance();
    advanceQuizFlow();
  }, delayMs);
}
