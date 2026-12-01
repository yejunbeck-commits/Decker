const fileInput = document.getElementById('fileInput');
const stackContainer = document.getElementById('stackContainer');
const emptyState = document.getElementById('emptyState');
const themeToggle = document.getElementById('themeToggle');
const ratioBtn = document.getElementById('ratioBtn');
const ratioLabel = document.getElementById('ratioLabel');
const ratioMenu = document.getElementById('ratioMenu');
const playToggle = document.getElementById('playToggle');
const speedControl = document.getElementById('speedControl');
const controlsWrapper = document.getElementById('controlsWrapper');

let currentRatio = 'ratio-1-1';
let isAnimating = false;
let isPlaying = false;
let autoPlayTimer;
let activeIndex = 0;

const speeds = [
    { label: 'Normal', delay: 1800 },
    { label: 'Fast', delay: 560 },
    { label: 'Slow', delay: 2800 }
];
let currentSpeedIndex = 0;

// ---------- Theme ----------
themeToggle.addEventListener('click', () => {
    const dark = document.body.classList.toggle('dark-mode');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#111111' : '#FEFEFE');
    themeToggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
});


// ---------- Ratio dropdown ----------
function positionRatioMenu() {
    const b = ratioBtn.getBoundingClientRect();
    const w = controlsWrapper.getBoundingClientRect();
    ratioMenu.style.left = `${b.left - w.left + b.width / 2}px`;
}

function openRatioMenu() {
    positionRatioMenu();
    ratioMenu.classList.add('open');
    ratioBtn.classList.add('open');
    ratioBtn.setAttribute('aria-expanded', 'true');
}

function closeRatioMenu() {
    ratioMenu.classList.remove('open');
    ratioBtn.classList.remove('open');
    ratioBtn.setAttribute('aria-expanded', 'false');
}

ratioBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ratioMenu.classList.contains('open') ? closeRatioMenu() : openRatioMenu();
});

ratioMenu.querySelectorAll('button').forEach(opt => {
    opt.addEventListener('click', (e) => {
        e.stopPropagation();
        setRatio(opt.dataset.ratio);
        closeRatioMenu();
    });
});

document.addEventListener('click', (e) => {
    if (!ratioMenu.contains(e.target)) closeRatioMenu();
});
window.addEventListener('resize', closeRatioMenu);
document.querySelector('.controls').addEventListener('scroll', closeRatioMenu);

function setRatio(ratioClass) {
    currentRatio = ratioClass;
    ratioMenu.querySelectorAll('button').forEach(b => {
        b.classList.toggle('on', b.dataset.ratio === ratioClass);
    });
    ratioLabel.textContent = ratioClass === 'ratio-16-9' ? '16:9' : '1:1';

    document.querySelectorAll('.card').forEach(card => {
        card.classList.remove('ratio-1-1', 'ratio-16-9');
        card.classList.add(currentRatio);
    });
    updateStack();
}

// ---------- Speed / Play ----------
speedControl.addEventListener('click', () => {
    currentSpeedIndex = (currentSpeedIndex + 1) % speeds.length;
    const speedSettings = speeds[currentSpeedIndex];

    speedControl.innerHTML = `<span class="speed-prefix">SPEED: </span>${speedSettings.label}`;

    if (isPlaying) {
        clearTimeout(autoPlayTimer);
        scheduleNextCard();
    }
});

playToggle.addEventListener('click', () => {
    togglePlay();
});

function togglePlay() {
    const cards = document.querySelectorAll('.card');
    if (cards.length <= 1) return;

    isPlaying = !isPlaying;
    playToggle.textContent = isPlaying ? 'Pause' : 'Play';
    playToggle.classList.toggle('active', isPlaying);

    if (isPlaying) {
        triggerNextCard();
        scheduleNextCard();
    } else {
        clearTimeout(autoPlayTimer);
    }
}

function scheduleNextCard() {
    const currentDelay = speeds[currentSpeedIndex].delay;
    autoPlayTimer = setTimeout(() => {
        if (isPlaying) {
            triggerNextCard();
            scheduleNextCard();
        }
    }, currentDelay);
}

// ---------- Keyboard ----------
window.addEventListener('keydown', (e) => {
    if (document.getElementById('exportModal')?.classList.contains('open')) return;

    if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
        return;
    }
    if (e.key === 'Escape') closeRatioMenu();

    if (isPlaying || isAnimating) return;
    const cards = document.querySelectorAll('.card');
    if (cards.length <= 1) return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        triggerNextCard();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        triggerPrevCard();
    }
});

// ---------- Upload ----------
fileInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
        emptyState.style.display = 'none';
    }

    files.forEach(file => {
        const reader = new FileReader();
        reader.onload = (ev) => {
            createCard(ev.target.result);
        };
        reader.readAsDataURL(file);
    });
    fileInput.value = '';
});

function createCard(imageSrc) {
    const card = document.createElement('div');
    card.className = `card ${currentRatio}`;

    const img = document.createElement('img');
    img.src = imageSrc;
    img.draggable = false;

    card.appendChild(img);
    stackContainer.appendChild(card);

    // Click: center card → next, side card → jump to it
    card.addEventListener('click', () => {
        if (isPlaying || isAnimating) return;
        const cards = Array.from(stackContainer.querySelectorAll('.card'));
        const clickedIndex = cards.indexOf(card);
        if (clickedIndex !== activeIndex) {
            isAnimating = true;
            activeIndex = clickedIndex;
            updateStack();
            setTimeout(() => {
                isAnimating = false;
            }, 550);
        } else {
            triggerNextCard();
        }
    });

    updateStack();
}

// ---------- Layout ----------
function getSlot(diff, firstOffset, stepOffset) {
    const a = Math.abs(diff);
    const sign = diff > 0 ? 1 : -1;
    if (a === 0) return { z: 10, y: 0, scale: 1, opacity: 1, pe: 'auto' };
    if (a === 1) return { z: 6, y: sign * firstOffset, scale: 0.54, opacity: 0.95, pe: 'auto' };
    if (a === 2) return { z: 4, y: sign * (firstOffset + stepOffset), scale: 0.54, opacity: 0.95, pe: 'auto' };
    return { z: 1, y: sign * (firstOffset + stepOffset * 2), scale: 0.54, opacity: 0, pe: 'none' };
}

function updateStack() {
    const cards = Array.from(stackContainer.querySelectorAll('.card'));
    const total = cards.length;
    if (total === 0) return;

    const firstOffset = currentRatio === 'ratio-1-1' ? 310 : 272;
    const stepOffset = currentRatio === 'ratio-1-1' ? 236 : 208;

    cards.forEach((card, index) => {
        // Always wrap so the stack is a true loop
        let diff = index - activeIndex;
        if (diff > total / 2) diff -= total;
        if (diff < -total / 2) diff += total;

        const slot = getSlot(diff, firstOffset, stepOffset);
        const prev = card.dataset.diff === undefined ? null : Number(card.dataset.diff);
        card.dataset.diff = diff;

        card.classList.toggle('is-center', diff === 0);
        card.style.zIndex = slot.z;
        card.style.pointerEvents = slot.pe;

        // A card that wraps from one end to the other would otherwise slide
        // across the whole stack behind the others. Teleport it instead.
        const wrapped = prev !== null && Math.abs(diff - prev) > 1;

        if (wrapped) {
            card.style.transition = 'none';
            card.style.opacity = 0;
            card.style.transform = `translateY(${slot.y}px) scale(${slot.scale})`;
            void card.offsetWidth;          // commit the jump without animating
            card.style.transition = '';
            card.style.opacity = slot.opacity; // fade in at the new spot
        } else {
            card.style.transform = `translateY(${slot.y}px) scale(${slot.scale})`;
            card.style.opacity = slot.opacity;
        }
    });
}

function triggerNextCard() {
    if (isAnimating) return;
    const cards = Array.from(stackContainer.querySelectorAll('.card'));
    if (cards.length <= 1) return;

    isAnimating = true;
    activeIndex = (activeIndex + 1) % cards.length;
    updateStack();

    setTimeout(() => {
        isAnimating = false;
    }, 550);
}

function triggerPrevCard() {
    if (isAnimating) return;
    const cards = Array.from(stackContainer.querySelectorAll('.card'));
    if (cards.length <= 1) return;

    isAnimating = true;
    activeIndex = (activeIndex - 1 + cards.length) % cards.length;
    updateStack();

    setTimeout(() => {
        isAnimating = false;
    }, 550);
}