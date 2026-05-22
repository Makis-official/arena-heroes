import { initScene, addHeroToScene, playBattleAnimation, resetScene, heroGroups } from './scene.js';

const arenaState = {
    heroes: [],
    scanning: false,
    battleInProgress: false,
    minHeroes: 2, // Минимум героев для битвы
};

document.getElementById('btn-scan').addEventListener('click', startScanning);
document.getElementById('btn-close-scanner').addEventListener('click', stopScanning);
document.getElementById('btn-battle').addEventListener('click', startBattle);
document.getElementById('btn-reset').addEventListener('click', resetArena);
document.getElementById('btn-close-result').addEventListener('click', () => {
    document.getElementById('battle-result').classList.remove('active');
});

initScene();

function startScanning() {
    if (arenaState.heroes.length >= 3) {
        alert('Уже отсканировано 3 героя. Нажмите «Новая битва» для сброса.');
        return;
    }
    document.getElementById('scanner-overlay').classList.add('active');
    startQRScanner(onHeroScanned);
}

function stopScanning() {
    document.getElementById('scanner-overlay').classList.remove('active');
    stopQRScanner();
}

async function onHeroScanned(heroData) {
    stopScanning();
    if (arenaState.heroes.length >= 3) return;

    // Проверка на дубликат
    const exists = arenaState.heroes.some(h => h.name === heroData.name);
    if (exists) {
        alert('Этот герой уже на арене!');
        return;
    }

    arenaState.heroes.push(heroData);
    document.getElementById('hero-count').textContent = `${arenaState.heroes.length}/3`;
    
    await addHeroToScene(heroData, arenaState.heroes.length - 1);

    if (navigator.vibrate) navigator.vibrate(100);

    // Активируем кнопку битвы если 2 или 3 героя
    if (arenaState.heroes.length >= arenaState.minHeroes) {
        document.getElementById('btn-battle').disabled = false;
    }
}

function startBattle() {
    if (arenaState.heroes.length < arenaState.minHeroes || arenaState.battleInProgress) return;
    arenaState.battleInProgress = true;
    document.getElementById('btn-battle').disabled = true;
    document.getElementById('btn-scan').disabled = true;

    const result = calculateWinner(arenaState.heroes);
    console.log('Результат битвы:', result);

    playBattleAnimation(heroGroups, result, () => {
        showBattleResult(result);
        arenaState.battleInProgress = false;
        document.getElementById('btn-scan').disabled = false;
    });
}

function calculateWinner(heroes) {
    const scores = heroes.map((h, i) => ({
        index: i,
        name: h.name,
        total: h.stats.strength * 1.2 + h.stats.agility * 1.0 + h.stats.intelligence * 1.1 + h.correctAnswers * 0.5,
    }));
    scores.sort((a, b) => b.total - a.total);
    
    return {
        winner: scores[0],
        second: scores[1] || null,
        loser: scores[2] || null,
        count: scores.length,
    };
}

function showBattleResult(result) {
    const title = document.getElementById('battle-result-title');
    const details = document.getElementById('battle-result-details');
    
    title.textContent = '🏆 ' + result.winner.name + ' — победитель!';
    
    let html = `<b>🥇 1 место:</b> ${result.winner.name} (${result.winner.total.toFixed(1)} очков)<br>`;
    
    if (result.second) {
        html += `<b>🥈 2 место:</b> ${result.second.name} (${result.second.total.toFixed(1)} очков)<br>`;
    }
    
    if (result.loser) {
        html += `<b>🥉 3 место:</b> ${result.loser.name} (${result.loser.total.toFixed(1)} очков)`;
    }
    
    details.innerHTML = html;
    document.getElementById('battle-result').classList.add('active');
}

function resetArena() {
    arenaState.heroes = [];
    arenaState.battleInProgress = false;
    document.getElementById('hero-count').textContent = '0/3';
    document.getElementById('btn-battle').disabled = true;
    document.getElementById('btn-scan').disabled = false;
    document.getElementById('battle-result').classList.remove('active');
    resetScene();
}