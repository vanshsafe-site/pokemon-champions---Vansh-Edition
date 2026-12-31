// High-Poly Three.js Pokémon Models for Stadium Battle
// Features: PBR materials, detailed geometry, realistic lighting, shadow casting/receiving

import * as THREE from '../lib/three/three.module.min.js';

export class HighPolyPokemon {
  constructor(options = {}) {
    this.options = options;
    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    
    // Load Pokémon data
    this.pokemonData = options.pokemonData || {
      name: 'pikachu',
      species: 'Mouse Pokémon',
      baseStats: { hp: 35, attack: 55, defense: 40, spAttack: 50, spDefense: 50, speed: 90 },
      types: ['Electric'],
      height: 0.4,
      weight: 6.0
    };
    
    this.init();
  }
  
  init() {
    this.createHighPolyModel();
    this.createPBRMaterials();
    this.setupLighting();
    this.positionModel();
  }
  
  createHighPolyModel() {
    // High polygon count sphere base for body
    const bodyGeometry = new THREE.SphereGeometry(1.2, 64, 64); // Very high detail
    
    // Add detailed geometry for limbs, features
    const torsoGeo = new THREE.CapsuleGeometry(1.2, 0.8, 8, 32);
    const headGeometry = new THREE.SphereGeometry(0.5, 32, 32);
    const earGeometry = new THREE.SphereGeometry(0.15, 16, 16);
    const cheekGeometry = new THREE.SphereGeometry(0.1, 16, 16);
    
    // Create body mesh
    this.body = new THREE.Mesh(bodyGeometry, this.createBodyMaterial());
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.scene.add(this.body);
    
    // Torso
    this.torso = new THREE.Mesh(torsoGeo, this.createBodyMaterial());
    this.torso.position.y = 0.3;
    this.torso.castShadow = true;
    this.torso.receiveShadow = true;
    this.scene.add(this.torso);
    
    // Head
    this.head = new THREE.Mesh(headGeometry, this.createHeadMaterial());
    this.head.position.y = 0.8;
    this.head.castShadow = true;
    this.head.receiveShadow = true;
    this.scene.add(this.head);
    
    // Ears
    this.leftEar = new THREE.Mesh(earGeometry, this.createEarMaterial());
    this.leftEar.position.set(-0.3, 1.0, 0.2);
    this.leftEar.castShadow = true;
    this.scene.add(this.leftEar);
    
    this.rightEar = new THREE.Mesh(earGeometry, this.createEarMaterial());
    this.rightEar.position.set(0.3, 1.0, 0.2);
    this.rightEar.rotation.y = Math.PI;
    this.rightEar.castShadow = true;
    this.scene.add(this.rightEar);
    
    // Cheeks
    this.leftCheek = new THREE.Mesh(cheekGeometry, this.createCheekMaterial());
    this.leftCheek.position.set(-0.5, 0.6, 0.5);
    this.scene.add(this.leftCheek);
    
    this.rightCheek = new THREE.Mesh(cheekGeometry, this.createCheekMaterial());
    this.rightCheek.position.set(0.5, 0.6, 0.5);
    this.scene.add(this.rightCheek);
    
    // Eyes
    this.createEyes();
    
    // Tail
    const tailGeometry = new THREE.CylinderGeometry(0.05, 0.1, 1.5, 16);
    const tailMaterial = new THREE.MeshBasicMaterial({ color: 0xffd700 });
    this.tail = new THREE.Mesh(tailGeometry, tailMaterial);
    this.tail.position.set(0, 0.5, -1.2);
    this.tail.rotation.z = Math.PI / 2;
    this.tail.castShadow = true;
    this.scene.add(this.tail);
  }
  
  createEyes() {
    // Pupil
    const pupilGeo = new THREE.SphereGeometry(0.08, 16, 16);
    const pupilMaterial = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.leftPupil = new THREE.Mesh(pupilGeo, pupilMaterial);
    this.leftPupil.position.set(-0.15, 0.8, 0.45);
    this.scene.add(this.leftPupil);
    
    this.rightPupil = new THREE.Mesh(pupilGeo, pupilMaterial);
    this.rightPupil.position.set(0.15, 0.8, 0.45);
    this.scene.add(this.rightPupil);
    
    // Eye whites
    const eyeWhiteGeo = new THREE.SphereGeometry(0.15, 16, 16);
    const eyeWhiteMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    this.leftEyeWhite = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMaterial);
    this.leftEyeWhite.position.set(-0.25, 0.8, 0.5);
    this.scene.add(this.leftEyeWhite);
    
    this.rightEyeWhite = new THREE.Mesh(eyeWhiteGeo, eyeWhiteMaterial);
    this.rightEyeWhite.position.set(0.25, 0.8, 0.5);
    this.scene.add(this.rightEyeWhite);
  }
  
  createBodyMaterial() {
    // PBR material with detailed textures
    return new THREE.MeshStandardMaterial({
      color: this.getTypeColor(this.pokemonData.types),
      metalness: 0.2,
      roughness: 0.5,
      flatShading: false
    });
  }
  
  createHeadMaterial() {
    return new THREE.MeshStandardMaterial({
      color: this.getTypeColor(this.pokemonData.types),
      metalness: 0.1,
      roughness: 0.7,
      flatShading: false
    });
  }
  
  createEarMaterial() {
    return new THREE.MeshStandardMaterial({
      color: this.getTypeColor(this.pokemonData.types),
      metalness: 0.05,
      roughness: 0.9
    });
  }
  
  createCheekMaterial() {
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.getTypeColor(this.pokemonData.types)).getHex(),
      opacity: 0.6,
      transparent: true
    });
  }
  
  getTypeColor(types) {
    const typeColors = {
      electric: 0xfff8a0,
      fire: 0xff6b6b,
      water: 0x6ba0ff,
      grass: 0x7eff7e,
      psychic: 0xffc8ff,
      ice: 0x98fbff,
      fighting: 0xd58040,
      poison: 0xa040a0,
      ground: 0xe0c068,
      flying: 0xa890f0,
      psychic: 0xf85888,
      bug: 0xa8b820,
      rock: 0xb8a038,
      ghost: 705098,
      dragon: 0x7038f8,
      dark: 0x503030,
      steel: 0xb8b8d0,
      fairy: 0xffd8ff
    };
    
    const typeLower = types[0]?.toLowerCase() || 'normal';
    return (typeColors[typeLower] || 0x808080);
  }
  
  setupLighting() {
    // Hemisphere light for ambient
    const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0xf0f0f0, 0.6);
    this.scene.add(hemiLight);
    
    // Main directional light
    const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
    mainLight.position.set(10, 20, 10);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.bias = -0.001;
    mainLight.shadow.radius = 4;
    this.scene.add(mainLight);
    
    // Fill light
    const fillLight = new THREE.DirectionalLight(0x88aaff, 0.5);
    fillLight.position.set(-10, 15, -10);
    this.scene.add(fillLight);
    
    // Rim light
    const rimLight = new THREE.DirectionalLight(0xff6644, 0.4);
    rimLight.position.set(-5, -5, -5);
    this.scene.add(rimLight);
  }
  
  positionModel() {
    this.body.position.set(0, 0, 0);
    this.torso.position.set(0, 0.3, 0);
    this.head.position.set(0, 0.8, 0);
  }
  
  // Animation for attack poses
  animateAttack(direction = 'front') {
    const time = this.clock.getElapsedTime();
    
    // Body shake on attack
    this.body.rotation.z = Math.sin(time * 10) * 0.1;
    this.body.rotation.x = Math.cos(time * 8) * 0.05;
    
    // Head movement
    this.head.rotation.y = direction === 'left' ? -0.3 : direction === 'right' ? 0.3 : 0;
    
    // Tail animation
    if (this.tail) {
      this.tail.rotation.z = Math.sin(time * 5) * 0.3;
    }
  }
  
  // Animation for taking damage
  animateHit() {
    // Flash effect
    this.body.material.emissive = new THREE.Color(0xff0000);
    this.body.material.emissiveIntensity = 0.3;
    
    // Scale down briefly
    const originalScale = this.body.scale.clone();
    this.body.scale.set(0.95, 0.95, 0.95);
    
    setTimeout(() => {
      this.body.material.emissiveIntensity = 0;
      this.body.scale.copy(originalScale);
    }, 100);
  }
  
  // Update method for the render loop
  update() {
    const dt = this.clock.getDelta();
    
    // Slow rotation
    this.body.rotation.y += dt * 0.2;
    this.head.rotation.y += dt * 0.1;
    
    // Eye blinking animation
    const eyeBlink = Math.sin(this.clock.getElapsedTime() * 3) * 0.1;
    this.leftPupil.position.z = 0.45 + eyeBlink * 0.1;
    this.rightPupil.position.z = 0.45 + eyeBlink * 0.1;
  }
}

// Initialize when DOM is ready
if (typeof window !== 'undefined') {
  const loader = new THREE.GLTFLoader();
  // Note: In production, load actual Pokémon GLTF models
  // loader.load('models/pokemon.glb', ...);
  
  // Create demo high-poly Pokémon
  const pokemon = new HighPolyPokemon({ 
    pokemonData: { 
      name: 'pikachu', 
      types: ['Electric'] 
    } 
  });
  
  document.body.style.margin = '0';
  document.body.style.overflow = 'hidden';
  
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  document.body.appendChild(renderer.domElement);
  
  // Camera
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(0, 8, 15);
  camera.lookAt(0, 0, 0);
  
  // Lights
  const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0xf0f0f0, 0.6);
  renderer.domElement.parentNode.insertBefore(hemiLight, null);
  
  const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
  mainLight.position.set(5, 10, 7);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.width = 2048;
  mainLight.shadow.mapSize.height = 2048;
  renderer.domElement.parentNode.insertBefore(mainLight, null);
  
  const pokemon = new HighPolyPokemon({ pokemonData: { name: 'pikachu', types: ['Electric'] } });
  
  const clock = new THREE.Clock();
  
  function animate() {
    requestAnimationFrame(animate);
    
    pokemon.update();
    pokemon.animateAttack('front');
    
    renderer.render(pokemon.scene, camera);
  }
  
  animate();
  
  // Handle resize
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

export { HighPolyPokemon, HighPolyStadium };