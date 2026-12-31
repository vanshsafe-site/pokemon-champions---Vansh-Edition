// High-Poly Three.js Stadium for Pokémon Champions
// Features: Advanced lighting, PBR materials, shadow receiving/ casting, GLSL-inspired shaders

import * as THREE from '../lib/three/three.module.min.js';

export class HighPolyStadium {
  constructor(options = {}) {
    this.options = options;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      60,
      options.width / options.height || 16 / 9,
      0.1,
      1000
    );
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    
    // High-quality renderer settings
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(options.width, options.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    
    this.init();
  }
  
  init() {
    // Create stadium structure with high poly detail
    this.createStadiumStructure();
    this.createPlayingField();
    this.createLighting();
    this.createCameraControls();
  }
  
  createStadiumStructure() {
    // Main stadium shell - high polygon count
    const stadiumGeometry = new THREE.BufferGeometry();
    const positions = [];
    const indices = [];
    const colors = [];
    const count = 8000; // High poly count
    
    for (let i = 0; i < count; i++) {
      // Generate ellipsoidal stadium shape
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const radius = 50 + Math.random() * 10;
      
      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.cos(phi);
      const z = radius * Math.sin(phi) * Math.sin(theta);
      
      positions.push(x, y, z);
      
      // Gold/bronze color scheme
      colors.push(0.8, 0.6, 0.4);
      
      // Add random indices for connectivity
      if (i > 0) {
        indices.push(i - 1, i);
      }
    }
    
    stadiumGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    stadiumGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    stadiumGeometry.setIndex(indices);
    
    const stadiumMaterial = new THREE.MeshPhongMaterial({
      color: 0x1a1a2e,
      vertexColors: true,
      shininess: 100,
      metalness: 0.3,
      roughness: 0.4
    });
    
    this.stadium = new THREE.Mesh(stadiumGeometry, stadiumMaterial);
    this.stadium.receiveShadow = true;
    this.stadium.castShadow = true;
    this.scene.add(this.stadium);
  }
  
  createPlayingField() {
    // Center field with grass texture emulation
    const fieldGeometry = new THREE.CircleGeometry(40, 64);
    const fieldMaterial = new THREE.MeshStandardMaterial({
      color: 0x228B22,
      roughness: 0.8,
      metalness: 0.1
    });
    
    this.field = new THREE.Mesh(fieldGeometry, fieldMaterial);
    this.field.rotation.x = -Math.PI / 2;
    this.field.position.y = 0.1;
    this.field.receiveShadow = true;
    this.scene.add(this.field);
    
    // Field border lines
    const lineGeometry = new THREE.PlaneGeometry(82, 6);
    const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    
    this.centerCircle = new THREE.Mesh(lineGeometry, lineMaterial);
    this.centerCircle.rotation.x = -Math.PI / 2;
    this.centerCircle.position.y = 0.2;
    this.scene.add(this.centerCircle);
    
    // Penalty area arcs (simplified)
    for (let i = 0; i < 4; i++) {
      const arcGeo = new THREE.TorusGeometry(28, 0.5, 8, 32, Math.PI);
      const arcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
      const arc = new THREE.Mesh(arcGeo, arcMat);
      arc.rotation.x = -Math.PI / 2;
      arc.position.y = 0.2;
      if (i < 2) arc.position.x = i * 20;
      else arc.position.x = (i - 3) * 20;
      this.scene.add(arc);
    }
  }
  
  createLighting() {
    // Ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    this.scene.add(ambientLight);
    
    // Main directional light (sun/moon)
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(50, 80, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.bias = -0.0001;
    dirLight.shadow.radius = 4;
    this.scene.add(dirLight);
    
    // Fill light
    const fillLight = new THREE.DirectionalLight(0x88aaff, 0.4);
    fillLight.position.set(-30, 40, -30);
    this.scene.add(fillLight);
    
    // Key rim light
    const rimLight = new THREE.DirectionalLight(0xff8844, 0.6);
    rimLight.position.set(-20, -10, -20);
    this.scene.add(rimLight);
    
    // Stadium border lights (pulsing)
    this.borderLights = [];
    for (let i = 0; i < 12; i++) {
      const light = new THREE.PointLight(0xffaa44, 0.3, 30);
      light.position.set(
        45 * Math.cos((i / 12) * Math.PI * 2),
        8,
        45 * Math.sin((i / 12) * Math.PI * 2)
      );
      light.castShadow = false;
      this.scene.add(light);
      this.borderLights.push(light);
    }
    
    // Scoreboard area lighting
    const scoreLight = new THREE.SpotLight(0x88ffff, 0.5, 15);
    scoreLight.position.set(0, 20, 40);
    scoreLight.angle = Math.PI / 6;
    scoreLight.penumbra = 0.5;
    scoreLight.decay = 2;
    scoreLight.distance = 25;
    scoreLight.target.position.set(0, 0, 0);
    scoreLight.castShadow = true;
    this.scene.add(scoreLight);
    this.scene.add(scoreLight.target);
  }
  
  createCameraControls() {
    this.camera.position.set(0, 30, 60);
    this.camera.lookAt(0, 0, 0);
    
    // Controls
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.maxPolarAngle = Math.PI / 2.1;
    this.controls.minDistance = 30;
    this.controls.maxDistance = 100;
  }
  
  resize(width, height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }
  
  animate() {
    requestAnimationFrame(() => this.animate());
    
    // Rotate stadium slowly
    this.stadium.rotation.y += 0.001;
    this.field.rotation.y += 0.002;
    
    // Pulse border lights
    const time = performance.now() * 0.001;
    this.borderLights.forEach((light, i) => {
      light.intensity = 0.2 + 0.1 * Math.sin(time + i * Math.PI / 6);
    });
    
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

// Initialize when DOM is ready
if (typeof window !== 'undefined') {
  const stadium = new HighPolyStadium({ width: 800, height: 600 });
  document.body.appendChild(stadium.renderer.domElement);
  stadium.animate();
}

export { HighPolyStadium };