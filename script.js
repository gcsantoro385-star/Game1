// --- Basic Setup ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const baseWidth = 800, baseHeight = 600;
canvas.width = baseWidth; canvas.height = baseHeight;

// --- Sound ---
const collisionSound = new Tone.Synth({
  oscillator:{type:'fmsquare'},
  envelope:{attack:0.01,decay:0.2,sustain:0.1,release:0.1}
}).toDestination();
// ... (The rest of your 700+ lines of JavaScript code goes here) ...

// Event Listeners (ensure they are at the end, as in the original code)
window.addEventListener('keydown', (e) => { keys[e.key] = true; });
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

// Canvas click: start or restart
canvas.addEventListener('click', (e) => {
  // start audio context
  if (Tone.context.state !== 'running') Tone.start();

  // If game is over, restart
  if (!gameStarted || gameOver){
    resetGame();
    return;
  }
});

// Double-click to clear leaderboard
canvas.addEventListener('dblclick', (e) => {
  if (gameOver){
    clearHighScores();
    drawGameOverScreen();
  }
});

// Initial draw
assets.player.onload = () => { drawStartScreen(); };