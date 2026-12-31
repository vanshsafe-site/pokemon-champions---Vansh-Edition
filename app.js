// Main Application - Pokémon Champions 3D Battle Simulator
// High-poly stadium, Pokémon models, move VFX, and battle system

import * as THREE from './lib/three/three.module.min.js';
import { HighPolyStadium } from './stadium.js';
import { HighPolyPokemon } from './pokemon-model.js';
import { playMoveVFX } from './move-vfx.js';

// Scene and renderer
const scene = new THREE.Scene();
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.body.appendChild(renderer.domElement);

// Camera
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 30, 60);
camera.lookAt(0, 0, 0);

// Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.maxPolarAngle = Math.PI / 2.1;
controls.minDistance = 30;
controls.maxDistance = 100;

// High-poly stadium
const stadium = new HighPolyStadium({ width: window.innerWidth, height: window.innerHeight });
scene.add(stadium.scene);

// Create Pokémon models
const playerPokemon = new HighPolyPokemon({ pokemonData: { name: 'pikachu', types: ['Electric'], height: 0.4, weight: 6.0 } });
playerPokemon.body.position.set(-8, 0, 0);
playerPokemon.head.position.set(-8, 0.8, 0);
scene.add(playerPokemon.scene);

const opponentPokemon = new HighPolyPokemon({ pokemonData: { name: 'squirtle', types: ['Water'], height: 0.5, weight: 7.5 } });
opponentPokemon.body.position.set(8, 0, 0);
opponentPokemon.head.position.set(8, 0.8, 0);
scene.add(opponentPokemon.scene);

// Lighting setup (enhanced for high poly)
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
mainLight.position.set(20, 50, 20);
mainLight.castShadow = true;
mainLight.shadow.mapSize.width = 4096;
mainLight.shadow.mapSize.height = 4096;
mainLight.shadow.bias = -0.0001;
mainLight.shadow.radius = 4;
scene.add(mainLight);

const fillLight = new THREE.DirectionalLight(0x88aaff, 0.4);
fillLight.position.set(-20, 30, -20);
scene.add(fillLight);

// Type-colored rim light based on Pokémon types
const rimLight = new THREE.DirectionalLight(0xff6644, 0.3);
rimLight.position.set(-10, -10, -10);
scene.add(rimLight);

// Battle UI elements
const battleUI = {
  // Turn indicator
  turnElement: document.createElement('div'),
  // Move buttons
  moveButtons: [],
  // Status messages
  messageElement: document.createElement('div')
};

// Initialize battle UI
function initBattleUI() {
  const uiContainer = document.createElement('div');
  uiContainer.style.position = 'absolute';
  uiContainer.style.bottom = '0';
  uiContainer.style.left = '0';
  uiContainer.style.right = '0';
  uiContainer.style.padding = '20px';
  uiContainer.style.background: 'rgba(0,0,0,0.7)';
  uiContainer.style.color = '#fff';
  uiContainer.style.fontFamily = 'sans-serif';
  uiContainer.style.display = 'flex';
  uiContainer.style.justifyContent = 'space-between';
  uiContainer.style.alignItems = 'flex-end';
  uiContainer.style.gap = '20px';
  
  // Turn indicator
  battleUI.turnElement = document.createElement('div');
  battleUI.turnElement.style.fontSize = '18px';
  battleUI.turnElement.style.fontWeight = 'bold';
  battleUI.turnElement.style.textTransform = 'uppercase';
  
  // Move buttons container
  const movesContainer = document.createElement('div');
  movesContainer.style.display = 'grid';
  movesContainer.style.gridTemplateColumns = 'repeat(4, 1fr)';
  movesContainer.style.gap = '10px';
  
  // Create move buttons (4 example moves)
  const exampleMoves = ['tackle', 'quick-attack', 'ember', 'water-gun'];
  exampleMoves.forEach((move, index) => {
    const btn = document.createElement('button');
    btn.textContent = move.replace(/-/g, ' ').toUpperCase();
    btn.style.padding = '8px 16px';
    btn.style.fontSize = '14px';
    btn.style.cursor = 'pointer';
    btn.onclick = () => executeMove(move);
    movesContainer.appendChild(btn);
  });
  
  battleUI.moveButtons = document.querySelectorAll('#move-btns button') || [];
  
  // Message area
  battleUI.messageElement = document.createElement('div');
  battleUI.messageElement.style.fontSize = '14px';
  battleUI.messageElement.style.marginTop = '10px';
  battleUI.messageElement.style.minHeight = '20px';
  
  uiContainer.appendChild(battleUI.turnElement);
  uiContainer.appendChild(movesContainer);
  uiContainer.appendChild(battleUI.messageElement);
  document.body.appendChild(uiContainer);
}

// Execute a move
async function executeMove(moveName) {
  battleUI.messageElement.textContent = `Executing ${moveName}...`;
  
  // Play move VFX
  const moveData = playMoveVFX(moveName);
  
  if (moveData) {
    // Animate Pokémon
    playerPokemon.animateHit();
    opponentPokemon.animateHit();
    
    // Camera cut to move focus
    const originalPos = camera.position.clone();
    camera.position.set(0, 20, 30);
    camera.lookAt(0, 0, 0);
    
    // Wait for animation
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Return to normal camera position
    camera.position.copy(originalPos);
    
    battleUI.messageElement.textContent = '';
  }
}

// Initialize UI
initBattleUI();

// Game state
let currentTurn = 1;
let playerTurn = true;

// Animation loop
function animate() {
  requestAnimationFrame(animate);
  
  // Update controls
  controls.update();
  
  // Update Pokémon animations
  playerPokemon.update();
  opponentPokemon.update();
  
  // Rotate stadium
  stadium.update?.();
  
  // Render
  renderer.render(scene, camera);
}

// Start animation
animate();

// Handle resize
window.addEventListener('resize', () => {
  const width = window.innerWidth;
  const height = window.innerHeight;
  
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  
  stadium.resize(width, height);
});

// Export for module systems
export { scene, renderer, camera, controls, executeMove, currentTurn, playerTurn };