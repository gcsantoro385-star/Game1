// --- Basic Setup ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const baseWidth = 800, baseHeight = 600;
canvas.width = baseWidth; canvas.height = baseHeight;

// --- Sound ---
// Note: Tone.js is loaded in index.html, so it's available here.
const collisionSound = new Tone.Synth({
  oscillator:{type:'fmsquare'},
  envelope:{attack:0.01,decay:0.2,sustain:0.1,release:0.1}
}).toDestination();
const powerupSound = new Tone.Synth({oscillator:{type:'triangle'}}).toDestination();
const bossHitSound = new Tone.Synth({oscillator:{type:'sine'}}).toDestination();

// --- Assets (placeholders) ---
const assets = {
  player: new Image(),
  bullet: new Image(),
  asteroid: new Image(),
  chaser: new Image(),
  dodger: new Image(),
  shieldPowerUp: new Image(),
  fuelPowerUp: new Image(),
  rapidPowerUp: new Image(),
  boss: new Image(),
};
assets.player.src = 'https://placehold.co/64x64/00ffff/000000?text=Player';
assets.bullet.src = 'https://placehold.co/16x16/ffff00/000000?text=!'; 
assets.asteroid.src = 'https://placehold.co/64x64/ff0000/ffffff?text=A';
assets.chaser.src = 'https://placehold.co/50x50/ff8800/ffffff?text=C';
assets.dodger.src = 'https://placehold.co/50x50/ff00ff/ffffff?text=D';
assets.shieldPowerUp.src = 'https://placehold.co/40x40/00ff00/000000?text=S';
assets.fuelPowerUp.src = 'https://placehold.co/40x40/ffffff/000000?text=F';
assets.rapidPowerUp.src = 'https://placehold.co/40x40/00ffff/000000?text=R'; // Rapid Fire
assets.boss.src = 'https://placehold.co/160x100/8800ff/ffffff?text=BOSS';

// --- Game State ---
let score = 0;
let gameOver = false;
let gameStarted = false; // Initial state is FALSE
const keys = {};

// Boss state
let bossActive = false;
let boss = null;

// --- Player ---
class Player {
  constructor(){
    this.width = 64; this.height = 64;
    this.x = canvas.width/2 - this.width/2;
    this.y = canvas.height - this.height - 20;
    this.speed = 7;
    this.bullets = [];

    // Shooting: use cooldownMax (frames) and cooldownTimer
    this.shootCooldownMax = 15; // default frames between shots
    this.shootCooldownTimer = 0;

    // Rapid fire management
    this.rapidFireTimer = 0; // frames remaining of rapid fire

    // Fuel and shield
    this.maxFuel = 100; this.fuel = this.maxFuel;
    this.shieldActive = false; this.shieldTimer = 0;
  }

  update(deltaTime){
    // Movement
    if (keys['ArrowLeft'] && this.x > 0) this.x -= this.speed;
    if (keys['ArrowRight'] && this.x < canvas.width - this.width) this.x += this.speed;

    // Shooting
    if (keys[' '] && this.shootCooldownTimer <= 0){
      this.shoot();
      this.shootCooldownTimer = this.shootCooldownMax;
    }
    if (this.shootCooldownTimer > 0) this.shootCooldownTimer--;

    // Rapid fire timer tick
    if (this.rapidFireTimer > 0){
      this.rapidFireTimer--;
      if (this.rapidFireTimer <= 0){
        // restore normal cooldown
        this.shootCooldownMax = 15;
      }
    }

    // Bullets update (iterate backwards to safely splice)
    for (let i = this.bullets.length - 1; i >= 0; i--){
      const b = this.bullets[i];
      b.update();
      if (b.y < -50) this.bullets.splice(i,1);
    }

    // Fuel drain
    this.fuel -= 0.05;
    if (this.fuel <= 0) gameOver = true;

    // Shield timer
    if (this.shieldActive){
      this.shieldTimer--;
      if (this.shieldTimer <= 0) this.shieldActive = false;
    }
  }

  draw(){
    ctx.drawImage(assets.player, this.x, this.y, this.width, this.height);

    // shield visual
    if (this.shieldActive){
      ctx.beginPath();
      ctx.arc(this.x + this.width/2, this.y + this.height/2, this.width/2 + 10, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(0,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    }

    // bullets
    this.bullets.forEach(b => b.draw());
  }

  shoot(){
    // Slight offset so bullet originates at center top of player
    this.bullets.push(new Bullet(this.x + this.width/2, this.y));
  }

  activateShield(){
    this.shieldActive = true; this.shieldTimer = 300; // 5s at 60fps
  }
  addFuel(){
    this.fuel = Math.min(this.maxFuel, this.fuel + 40);
  }

  activateRapidFire(durationFrames = 300, newCooldown = 4){
    powerupSound.triggerAttackRelease("C4", "8n");
    this.shootCooldownMax = newCooldown;
    this.rapidFireTimer = durationFrames;
  }
}

// --- Bullet ---
class Bullet {
  constructor(x,y){
    this.width = 16; this.height = 16;
    this.x = x - this.width/2; this.y = y;
    this.speed = 10;
  }
  update(){ this.y -= this.speed; }
  draw(){ ctx.drawImage(assets.bullet, this.x, this.y, this.width, this.height); }
}

// --- Competitor base ---
class Competitor {
  constructor(image, width, height, speed){
    this.image = image; this.width = width; this.height = height;
    this.x = Math.random() * (canvas.width - this.width);
    this.y = -this.height;
    this.speed = speed;
  }
  update(){ this.y += this.speed; }
  draw(){ ctx.drawImage(this.image, this.x, this.y, this.width, this.height); }
}
class Asteroid extends Competitor {
  constructor(){ super(assets.asteroid, 64, 64, Math.random()*2 + 2); }
}
class Chaser extends Competitor {
  constructor(){ super(assets.chaser, 50, 50, Math.random()*1.5 + 1); }
  update(){
    super.update();
    if (player.x > this.x) this.x += this.speed * 0.5; else this.x -= this.speed * 0.5;
  }
}
class Dodger extends Competitor {
  constructor(){ super(assets.dodger, 50, 50, Math.random()*3 + 3); }
  update(){
    super.update();
    player.bullets.forEach(bullet => {
      const dist = Math.hypot(bullet.x - this.x, bullet.y - this.y);
      if (dist < 150){
        if (bullet.x < this.x) this.x += 2; else this.x -= 2;
      }
    });
    if (this.x < 0) this.x = 0;
    if (this.x > canvas.width - this.width) this.x = canvas.width - this.width;
  }
}

// --- PowerUps ---
class PowerUp {
  constructor(image, width=40, height=40){
    this.image = image; this.width = width; this.height = height;
    this.x = Math.random() * (canvas.width - this.width);
    this.y = -this.height; this.speed = 2;
    this.type = 'generic';
  }
  update(){ this.y += this.speed; }
  draw(){ ctx.drawImage(this.image, this.x, this.y, this.width, this.height); }
}
class ShieldPowerUp extends PowerUp { constructor(){ super(assets.shieldPowerUp); this.type = 'shield'; } }
class FuelPowerUp extends PowerUp { constructor(){ super(assets.fuelPowerUp); this.type = 'fuel'; } }
class RapidPowerUp extends PowerUp { constructor(){ super(assets.rapidPowerUp); this.type = 'rapid'; } }

// --- Boss ---
class Boss {
  constructor(){
    this.width = 160; this.height = 100;
    this.x = canvas.width/2 - this.width/2; this.y = -this.height;
    this.speedY = 2;
    this.speedX = 3;
    this.health = 50;
    this.maxHealth = 50;
    this.entryComplete = false;
    this.moveDir = 1;
    this.attackTimer = 120; // frames between attacks
    this.bullets = []; // boss projectiles
  }

  update(){
    // enter screen then start pattern
    if (!this.entryComplete){
      this.y += this.speedY;
      if (this.y >= 40) this.entryComplete = true;
      return;
    }
    // horizontal oscillation
    this.x += this.speedX * this.moveDir;
    if (this.x <= 0 || this.x >= canvas.width - this.width) this.moveDir *= -1;

    // occasional speed change / pattern
    if (Math.random() < 0.003) this.moveDir *= -1;

    // attack timer
    this.attackTimer--;
    if (this.attackTimer <= 0){
      this.attack();
      this.attackTimer = 90; // next attack
    }

    // update boss bullets
    for (let i = this.bullets.length - 1; i >= 0; i--){
      const b = this.bullets[i]; b.y += b.speed;
      if (b.y > canvas.height + 50) this.bullets.splice(i,1);
    }
  }

  draw(){
    ctx.drawImage(assets.boss, this.x, this.y, this.width, this.height);
    // health bar
    ctx.fillStyle = 'black'; ctx.fillRect(this.x, this.y - 12, this.width, 8);
    ctx.fillStyle = 'red'; ctx.fillRect(this.x, this.y - 12, (this.health/this.maxHealth)*this.width, 8);
    // draw boss bullets
    this.bullets.forEach(b => {
      ctx.fillStyle = 'orange';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
  }

  attack(){
    // fire 3 bullets in a spread
    const centerX = this.x + this.width/2;
    for (let i = -1; i <= 1; i++){
      this.bullets.push({ x: centerX + i*16, y: this.y + this.height, w:8, h:16, speed:4 + Math.abs(i) });
    }
  }

  takeHit(damage=1){
    this.health -= damage;
    bossHitSound.triggerAttackRelease("G3", "16n");
  }
}

// --- Game objects initialization ---
let player = new Player();
let competitors = [];
let powerUps = [];
let competitorSpawnTimer = 100;
let powerUpSpawnTimer = 500;

// --- Reset / Start (Called on click to start a new game) ---
function resetGame(){
  player = new Player();
  competitors = []; powerUps = [];
  score = 0; gameOver = false; 
  gameStarted = true; // Set to true when starting
  competitorSpawnTimer = 100; powerUpSpawnTimer = 500;
  bossActive = false; boss = null;
  // NO requestAnimationFrame call here; the main loop is already running.
}

// --- Collision detection (robust splicing with reverse loops) ---
function checkCollisions(){
  // Player bullets vs competitors
  for (let bIdx = player.bullets.length - 1; bIdx >= 0; bIdx--){
    const bullet = player.bullets[bIdx];
    // boss hit
    if (bossActive && boss){
      if (bullet.x < boss.x + boss.width && bullet.x + bullet.width > boss.x &&
          bullet.y < boss.y + boss.height && bullet.y + bullet.height > boss.y){
        // hit boss
        player.bullets.splice(bIdx,1);
        boss.takeHit(1);
        if (boss.health <= 0){
          // Boss defeated
          score += 500; // big bonus
          bossActive = false; boss = null;
          // resume spawning by resetting spawn timer
          competitorSpawnTimer = 120;
        }
        continue; // skip competitor checks for this bullet
      }
    }

    // normal competitors
    for (let cIdx = competitors.length - 1; cIdx >= 0; cIdx--){
      const comp = competitors[cIdx];
      if (bullet.x < comp.x + comp.width && bullet.x + bullet.width > comp.x &&
          bullet.y < comp.y + comp.height && bullet.y + bullet.height > comp.y){
        // hit
        player.bullets.splice(bIdx,1);
        competitors.splice(cIdx,1);
        score += 10;
        break; // break competitor loop for this bullet
      }
    }
  }

  // Player vs competitors
  if (!player.shieldActive){
    for (let i = competitors.length - 1; i >= 0; i--){
      const c = competitors[i];
      if (player.x < c.x + c.width && player.x + player.width > c.x &&
          player.y < c.y + c.height && player.y + player.height > c.y){
        collisionSound.triggerAttackRelease("C2", "8n");
        gameOver = true;
        return;
      }
    }
  }

  // Player vs boss bullets
  if (bossActive && boss){
    for (let i = boss.bullets.length - 1; i >= 0; i--){
      const b = boss.bullets[i];
      if (player.x < b.x + b.w && player.x + player.width > b.x &&
          player.y < b.y + b.h && player.y + player.height > b.y){
        boss.bullets.splice(i,1);
        if (!player.shieldActive){
          collisionSound.triggerAttackRelease("C2","8n");
          gameOver = true; return;
        }
      }
    }
  }

  // Player vs PowerUps
  for (let pIdx = powerUps.length - 1; pIdx >= 0; pIdx--){
    const p = powerUps[pIdx];
    if (player.x < p.x + p.width && player.x + player.width > p.x &&
        player.y < p.y + p.height && player.y + player.height > p.y){
      powerUps.splice(pIdx,1);
      if (p instanceof ShieldPowerUp) player.activateShield();
      else if (p instanceof FuelPowerUp) player.addFuel();
      else if (p instanceof RapidPowerUp) player.activateRapidFire(300, 4); // ~5s at 60fps, cooldown=4
    }
  }
}

// --- Spawning logic ---
function handleSpawning(){
  if (bossActive) return; // no normal spawns while boss is active

  competitorSpawnTimer--;
  if (competitorSpawnTimer <= 0){
    const rand = Math.random();
    if (rand < 0.6) competitors.push(new Asteroid());
    else if (rand < 0.85) competitors.push(new Chaser());
    else competitors.push(new Dodger());
    competitorSpawnTimer = Math.max(20, 100 - score / 20);
  }

  powerUpSpawnTimer--;
  if (powerUpSpawnTimer <= 0){
    // include the new rapid fire powerup occasionally
    const r = Math.random();
    if (r < 0.35) powerUps.push(new ShieldPowerUp());
    else if (r < 0.7) powerUps.push(new FuelPowerUp());
    else powerUps.push(new RapidPowerUp());
    powerUpSpawnTimer = Math.random() * 300 + 200;
  }

  // Boss trigger
  if (!bossActive && score >= 1000){
    // clear normal enemies and spawn boss
    competitors = [];
    bossActive = true;
    boss = new Boss();
  }
}

// --- Drawing / UI ---
function drawUI(){
  // Score
  ctx.fillStyle = 'white';
  ctx.font = '30px Orbitron';
  ctx.fillText(`Score: ${score}`, 20, 40);

  // Fuel bar
  ctx.fillStyle = '#555';
  ctx.fillRect(canvas.width - 220, 20, 200, 25);
  const fuelColor = player.fuel < 25 ? 'red' : 'green';
  ctx.fillStyle = fuelColor;
  ctx.fillRect(canvas.width - 220, 20, (player.fuel / player.maxFuel) * 200, 25);
  ctx.strokeStyle = 'white';
  ctx.strokeRect(canvas.width - 220, 20, 200, 25);
  ctx.fillStyle = 'white';
  ctx.font = '16px Orbitron';
  ctx.fillText('FUEL', canvas.width - 270, 38);

  // Rapid fire indicator
  if (player.rapidFireTimer > 0){
    ctx.fillStyle = '#00ffcc';
    ctx.font = '16px Orbitron';
    ctx.fillText('RAPID FIRE!', canvas.width/2 - 50, 40);
  }
}

// Draw Start Screen
function drawStartScreen(){
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = 'white'; ctx.textAlign='center';
  ctx.font = '50px Orbitron';
  ctx.fillText('SPACE SHOOTER', canvas.width/2, canvas.height/2 - 60);
  ctx.font = '24px Orbitron';
  ctx.fillText('Use Arrow Keys to Move, Space to Shoot', canvas.width/2, canvas.height/2);
  ctx.font = '30px Orbitron'; ctx.fillStyle = '#00ffff';
  ctx.fillText('Click to Start', canvas.width/2, canvas.height/2 + 60);
}

// --- High Score Leaderboard (localStorage) ---
const HS_KEY = 'space_shooter_highscores_v1';

function saveHighScore(newScore){
  const raw = localStorage.getItem(HS_KEY);
  let arr = raw ? JSON.parse(raw) : [];
  // store as {name,score,date}
  const name = 'You'; // could prompt later for player name
  arr.push({name, score: newScore, date: new Date().toISOString()});
  // sort desc and keep top 5
  arr.sort((a,b) => b.score - a.score);
  arr = arr.slice(0,5);
  localStorage.setItem(HS_KEY, JSON.stringify(arr));
}

function getHighScores(){
  const raw = localStorage.getItem(HS_KEY);
  return raw ? JSON.parse(raw) : [];
}

function clearHighScores(){
  localStorage.removeItem(HS_KEY);
}

// Draw Game Over + leaderboard
function drawGameOverScreen(){
  // dim background
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0,0,canvas.width,canvas.height);

  ctx.fillStyle = 'red'; ctx.textAlign='center';
  ctx.font = '70px Orbitron';
  ctx.fillText('GAME OVER', canvas.width/2, canvas.height/2 - 120);

  ctx.fillStyle = 'white'; ctx.font = '30px Orbitron';
  ctx.fillText(`Final Score: ${score}`, canvas.width/2, canvas.height/2 - 60);

  // Save score and show leaderboard
  saveHighScore(score);
  const scores = getHighScores();

  ctx.font = '22px Orbitron';
  ctx.fillText('High Scores', canvas.width/2, canvas.height/2 - 10);

  // list top 5
  ctx.textAlign = 'left';
  const startX = canvas.width/2 - 120;
  let y = canvas.height/2 + 20;
  ctx.font = '20px Orbitron';
  for (let i = 0; i < 5; i++){
    const entry = scores[i];
    const line = entry ? `${i+1}. ${entry.name} — ${entry.score}` : `${i+1}. ---`;
    ctx.fillText(line, startX, y);
    y += 30;
  }

  // Buttons: Click to play again, and small clear leaderboard text
  ctx.textAlign = 'center';
  ctx.font = '24px Orbitron';
  ctx.fillStyle = '#00ffff';
  ctx.fillText('Click to Play Again', canvas.width/2, canvas.height/2 + 160);

  ctx.font = '14px Orbitron';
  ctx.fillStyle = '#aaa';
  ctx.fillText('Double-click here to clear top scores', canvas.width/2, canvas.height/2 + 190);
}

// --- Main game loop (runs constantly) ---
let lastTime = 0;
function gameLoop(timestamp){

  if (gameOver){
    drawGameOverScreen();
    requestAnimationFrame(gameLoop); // Keep the loop running to listen for restart click
    return;
  }

  // *NEW*: If the game hasn't officially started, draw the start screen and wait for click
  if (!gameStarted){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    drawStartScreen();
    requestAnimationFrame(gameLoop); // Keep the loop running to listen for start click
    return;
  }
  
  const deltaTime = timestamp - lastTime;
  lastTime = timestamp;

  // Clear
  ctx.clearRect(0,0,canvas.width,canvas.height);

  // Update
  player.update(deltaTime);
  for (let i = competitors.length - 1; i >= 0; i--){
    const c = competitors[i];
    c.update();
    if (c.y > canvas.height + 50) competitors.splice(i,1);
  }
  for (let i = powerUps.length - 1; i >= 0; i--){
    const p = powerUps[i]; p.update();
    if (p.y > canvas.height + 50) powerUps.splice(i,1);
  }

  if (bossActive && boss){
    boss.update();
  }

  // Spawning & boss-check
  handleSpawning();

  // Collisions
  checkCollisions();

  // Draw
  player.draw();
  competitors.forEach(c => c.draw());
  powerUps.forEach(p => p.draw());
  if (bossActive && boss) boss.draw();

  // Draw UI
  drawUI();

  // Next frame
  requestAnimationFrame(gameLoop);
}

// --- Event Listeners ---
window.addEventListener('keydown', (e) => { keys[e.key] = true; });
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

// Canvas click: start or restart
canvas.addEventListener('click', (e) => {
  // start audio context
  if (Tone.context.state !== 'running') Tone.start();

  // If game is over OR if it's on the initial start screen, start a new game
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

// --- INITIAL GAME START ---
// The loop starts immediately. It will draw the start screen since gameStarted is initially false.
requestAnimationFrame(gameLoop);