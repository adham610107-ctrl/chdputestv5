let bank = []; 
let currentTest = []; 
let userAnswers = [];
let currentIndex = 0;
let timerInterval;
let timeRemaining = 900; // 15 daqiqa

// SHAXSIY XOTIRA TIZIMI (Multi-user)
let currentUser = null;
let globalStorage = JSON.parse(localStorage.getItem('chdpuUsersData')) || {}; 
let userStats = { learned: [], errors: [] }; // Joriy talaba statiskasi

window.onload = async () => {
    generateChapterButtons();
    await loadAllJSONs();
    
    if (localStorage.getItem('theme') === 'dark') {
        document.getElementById('main-body').classList.add('dark-mode');
    }
};

async function loadAllJSONs() {
    try {
        const files = ['musiqa_nazariyasi.json', 'cholgu_ijrochiligi.json', 'vokal_ijrochiligi.json', 'metodika_repertuar.json'];
        for (let file of files) {
            let res = await fetch(file);
            let data = await res.json();
            let subject = file.split('.')[0];
            
            data = data.map((q, idx) => ({ ...q, id: `${subject}_${idx}`, subject: subject }));
            bank = bank.concat(data);
        }
    } catch (e) {
        console.error("Savollarni yuklashda xatolik!", e);
    }
}

// 1. Tizimga Kirish va Chiqish (Shaxsiy Xotira)
function handleLogin() {
    let nameInput = document.getElementById('student-name').value.trim();
    if (nameInput.length < 3) {
        alert("Iltimos, Ism va Familiyangizni to'liq kiriting!");
        return;
    }
    
    currentUser = nameInput;
    
    // Agar bu ismli talaba avval kirmagan bo'lsa, unga yangi xotira ochiladi
    if (!globalStorage[currentUser]) {
        globalStorage[currentUser] = { learned: [], errors: [] };
    }
    userStats = globalStorage[currentUser]; // Faqat shu talabaning natijalari
    
    document.getElementById('display-student-name').innerText = currentUser;
    updateDashboardStats();
    
    document.getElementById('welcome-screen').classList.replace('active', 'hidden');
    document.getElementById('dashboard-screen').classList.replace('hidden', 'active');
    document.getElementById('global-nav').classList.remove('hidden');
    document.getElementById('main-footer').classList.remove('hidden');
}

function saveUserStats() {
    globalStorage[currentUser] = userStats;
    localStorage.setItem('chdpuUsersData', JSON.stringify(globalStorage));
}

function logout() {
    // Agar test yechilayotgan bo'lsa ogohlantirish
    if (!document.getElementById('test-screen').classList.contains('hidden')) {
        let conf = confirm("Haqiqatan ham testni to'xtatib, tizimdan chiqmoqchimisiz? Natijangiz saqlanmaydi!");
        if(!conf) return;
    }
    
    clearInterval(timerInterval);
    currentUser = null;
    document.getElementById('student-name').value = ''; // Inputni tozalash
    
    document.getElementById('test-screen').classList.replace('active', 'hidden');
    document.getElementById('dashboard-screen').classList.replace('active', 'hidden');
    document.getElementById('global-nav').classList.add('hidden');
    document.getElementById('main-footer').classList.add('hidden');
    document.getElementById('exam-timer').classList.add('hidden');
    document.getElementById('exit-test-btn').classList.add('hidden');
    document.getElementById('question-box').classList.remove('gravity-fall');
    
    document.getElementById('welcome-screen').classList.replace('hidden', 'active');
}

function exitTest() {
    let conf = confirm("Testdan chiqmoqchimisiz? Joriy yechilganlar saqlanmaydi!");
    if(conf) {
        clearInterval(timerInterval);
        document.getElementById('test-screen').classList.replace('active', 'hidden');
        document.getElementById('dashboard-screen').classList.replace('hidden', 'active');
        document.getElementById('exam-timer').classList.add('hidden');
        document.getElementById('exit-test-btn').classList.add('hidden');
        document.getElementById('question-box').classList.remove('gravity-fall');
        updateDashboardStats();
    }
}

// 2. Anti-Cheat & Tungi Rejim
document.addEventListener("visibilitychange", () => {
    if (document.hidden && !document.getElementById('test-screen').classList.contains('hidden')) {
        alert("⚠️ DIQQAT! Boshqa oynaga o'tish yoki qidirish taqiqlanadi. Anti-Cheat tizimi ishlamoqda!");
    }
});

function toggleTheme() {
    let body = document.getElementById('main-body');
    body.classList.toggle('dark-mode');
    localStorage.setItem('theme', body.classList.contains('dark-mode') ? 'dark' : 'light');
}

function toggleChapters() {
    document.getElementById('chapters-grid').classList.toggle('hidden');
}

function generateChapterButtons() {
    const grid = document.getElementById('chapters-grid');
    for (let i = 1; i <= 40; i++) {
        let btn = document.createElement('button');
        btn.className = 'chapter-btn';
        let start = (i - 1) * 20 + 1;
        let end = i * 20;
        btn.innerText = `${start}-${end}`;
        btn.onclick = () => startSequentialTest(i);
        grid.appendChild(btn);
    }
}

// 3. Test Mantiqi (Smart Random)
function startTest(subject) {
    let pool = subject === 'mixed' ? bank : bank.filter(q => q.subject === subject);
    
    // O'rganilmagan savollarni izlash
    let available = pool.filter(q => !userStats.learned.includes(q.id));
    if (available.length < 20) available = pool; 

    let selected = shuffleArray(available).slice(0, 20);
    prepareTestSet(selected);
}

function startSequentialTest(chapterNum) {
    let startIdx = (chapterNum - 1) * 20;
    let pool = bank.slice(startIdx, startIdx + 20);
    prepareTestSet(pool); 
}

function startErrorWork() {
    let errorQuestions = bank.filter(q => userStats.errors.includes(q.id));
    let pool = shuffleArray(errorQuestions).slice(0, 20);
    prepareTestSet(pool);
}

function prepareTestSet(sourceQuestions) {
    currentTest = sourceQuestions.map(q => {
        let originalAnswerText = q.options[q.answer];
        let shuffledOptions = shuffleArray([...q.options]);
        let newAnswerIndex = shuffledOptions.indexOf(originalAnswerText);
        return { ...q, options: shuffledOptions, answer: newAnswerIndex };
    });
    initTestUI();
}

function initTestUI() {
    document.getElementById('dashboard-screen').classList.replace('active', 'hidden');
    document.getElementById('test-screen').classList.replace('hidden', 'active');
    
    // Tepadagi elementlarni yoqish
    document.getElementById('exam-timer').classList.remove('hidden');
    document.getElementById('exit-test-btn').classList.remove('hidden');
    document.getElementById('question-box').classList.remove('gravity-fall');
    
    userAnswers = new Array(20).fill(null);
    currentIndex = 0;
    timeRemaining = 900; // 15 min
    clearInterval(timerInterval);
    startTimer();
    
    buildIndicatorMap();
    renderQuestion();
    window.scrollTo(0, 0);
}

function startTimer() {
    timerInterval = setInterval(() => {
        timeRemaining--;
        let m = Math.floor(timeRemaining / 60);
        let s = timeRemaining % 60;
        document.getElementById('exam-timer').innerText = `${m}:${s < 10 ? '0'+s : s}`;
        if (timeRemaining <= 0) {
            clearInterval(timerInterval);
            alert("Vaqt tugadi! Tizim avtomatik tekshiradi.");
            finishExam(true);
        }
    }, 1000);
}

// 4. Test Jarayoni
function buildIndicatorMap() {
    const map = document.getElementById('map');
    map.innerHTML = '';
    for (let i = 0; i < 20; i++) {
        let dot = document.createElement('div');
        dot.className = 'dot';
        dot.id = `dot-${i}`;
        dot.innerText = i + 1;
        dot.onclick = () => { currentIndex = i; renderQuestion(); };
        map.appendChild(dot);
    }
}

function renderQuestion() {
    const q = currentTest[currentIndex];
    const box = document.getElementById('question-box');
    
    box.style.opacity = 0;
    setTimeout(() => {
        box.innerHTML = `
            <h2>${currentIndex + 1}. ${q.q}</h2>
            <div class="options-list">
                ${q.options.map((opt, i) => `
                    <button class="option-btn ${getBtnClass(i)}" onclick="handleSelect(${i}, this)" ${userAnswers[currentIndex] ? 'disabled' : ''}>
                        ${opt}
                    </button>
                `).join('')}
            </div>
        `;
        box.style.opacity = 1;
        updateUIState();
    }, 150);
}

function getBtnClass(optIndex) {
    if (!userAnswers[currentIndex]) return '';
    if (userAnswers[currentIndex].selected === optIndex) {
        return userAnswers[currentIndex].isCorrect ? 'correct-ans' : 'wrong-ans';
    }
    return '';
}

function handleSelect(optIndex, btnElement) {
    const qData = currentTest[currentIndex];
    const isCorrect = optIndex === qData.answer;
    
    userAnswers[currentIndex] = { selected: optIndex, isCorrect: isCorrect };

    if (isCorrect) {
        btnElement.classList.add('correct-ans');
        if (!userStats.learned.includes(qData.id)) userStats.learned.push(qData.id);
        userStats.errors = userStats.errors.filter(id => id !== qData.id);
    } else {
        btnElement.classList.add('wrong-ans');
        if (!userStats.errors.includes(qData.id)) userStats.errors.push(qData.id);
    }

    saveUserStats(); // Shaxsiy statistika saqlanadi
    
    let buttons = document.querySelectorAll('.option-btn');
    buttons.forEach(b => b.disabled = true);

    updateUIState();

    setTimeout(() => {
        let nextEmpty = userAnswers.findIndex(ans => ans === null);
        if (nextEmpty !== -1) {
            currentIndex = nextEmpty;
            renderQuestion();
        }
    }, 600);
}

function move(step) {
    let next = currentIndex + step;
    if (next >= 0 && next < 20) {
        currentIndex = next;
        renderQuestion();
    }
}

function updateUIState() {
    let answered = userAnswers.filter(a => a !== null).length;
    let correct = userAnswers.filter(a => a && a.isCorrect).length;
    let wrong = userAnswers.filter(a => a && !a.isCorrect).length;

    document.getElementById('progress-bar').style.width = `${(answered / 20) * 100}%`;
    document.getElementById('score-correct').innerText = correct;
    document.getElementById('score-wrong').innerText = wrong;

    for (let i = 0; i < 20; i++) {
        let dot = document.getElementById(`dot-${i}`);
        dot.className = 'dot';
        if (i === currentIndex) dot.classList.add('active-dot');
        if (userAnswers[i]) {
            dot.classList.add(userAnswers[i].isCorrect ? 'correct' : 'wrong');
        }
    }

    if (answered === 20) {
        document.getElementById('finish-trigger').classList.remove('hidden');
    } else {
        document.getElementById('finish-trigger').classList.add('hidden');
    }
}

// 5. 100% Shart va Animatsiyalar
function finishExam(force = false) {
    clearInterval(timerInterval);
    let correctCount = userAnswers.filter(a => a && a.isCorrect).length;
    
    if (correctCount < 20) {
        alert(`Natija: ${correctCount}/20. Xatolaringiz bor!\n100% natija bo'lmaguncha ushbu savollar o'rinlari va variantlari almashtirilib qaytadan beriladi.`);
        
        currentTest = shuffleArray(currentTest).map(q => {
            let originalAnswerText = q.options[q.answer];
            let shuffledOptions = shuffleArray([...q.options]);
            let newAnswerIndex = shuffledOptions.indexOf(originalAnswerText);
            return { ...q, options: shuffledOptions, answer: newAnswerIndex };
        });
        
        initTestUI(); 
    } else {
        triggerWinAnimation();
    }
}

function triggerWinAnimation() {
    document.getElementById('question-box').classList.add('gravity-fall');
    
    var duration = 4000;
    var end = Date.now() + duration;
    (function frame() {
        confetti({ particleCount: 7, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#27AE60', '#F1C40F', '#3498DB'] });
        confetti({ particleCount: 7, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#27AE60', '#F1C40F', '#3498DB'] });
        if (Date.now() < end) requestAnimationFrame(frame);
    }());

    setTimeout(() => {
        alert("🎉 MUKAMMAL! Siz 20 ta savolga 100% to'g'ri javob berdingiz.");
        document.getElementById('exit-test-btn').classList.add('hidden');
        document.getElementById('exam-timer').classList.add('hidden');
        backToDashboard();
    }, 2500);
}

function backToDashboard() {
    document.getElementById('test-screen').classList.replace('active', 'hidden');
    document.getElementById('dashboard-screen').classList.replace('hidden', 'active');
    updateDashboardStats();
}

function updateDashboardStats() {
    document.getElementById('total-learned').innerText = userStats.learned.length;
    document.getElementById('total-errors').innerText = userStats.errors.length;
    
    let errBtn = document.getElementById('error-work-btn');
    errBtn.innerText = `Xatolar ustida ishlash (${userStats.errors.length})`;
    errBtn.disabled = userStats.errors.length === 0;
}

function shuffleArray(array) {
    let arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}


