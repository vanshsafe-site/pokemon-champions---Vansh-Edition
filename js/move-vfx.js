// Bespoke Realistic 3D Move VFX Engine for Pokémon Champions 3D
// Covers every signature move across Greninja, Charizard, Pikachu, Dragonite, Scizor, and Infernape.

import * as THREE from "../lib/three/three.module.min.js";

function makeSoftCircleTexture(inner = "rgba(255,255,255,1)", mid = "rgba(255,255,255,0.5)") {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeWaterStreamTexture() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#0ea5e9";
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 2 === 0 ? "rgba(224,242,254,0.65)" : "rgba(2,132,199,0.55)";
    g.fillRect(Math.random() * 128, Math.random() * 128, 8 + Math.random() * 16, 26 + Math.random() * 36);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 4);
  return t;
}

const SOFT_TEX = makeSoftCircleTexture();
const WATER_TEX = makeWaterStreamTexture();

export function createMoveVfxSystem(scene, camera, onShake) {
  const items = [];

  function addItem(obj) {
    scene.add(obj.mesh);
    items.push(obj);
  }

  function shake(intensity = 0.25, duration = 0.35) {
    if (onShake) onShake(intensity, duration);
  }

  function spawnFlash(pos, colorHex, size = 0.5, life = 0.26) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 16, 16),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(pos);
    addItem({ type: "scaleFade", mesh, life: 0, maxLife: life, scaleEnd: 3.0 });
  }

  function spawnRing(pos, colorHex, inner = 0.25, outer = 0.45, life = 0.36, flatGround = false, scaleEnd = 3.2) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 36),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(pos);
    if (flatGround) mesh.rotation.x = -Math.PI / 2;
    else mesh.lookAt(camera.position);
    addItem({ type: "scaleFade", mesh, life: 0, maxLife: life, scaleEnd });
  }

  function spawnSparks(pos, colorHex, count = 14, speed = 4.2, gravity = 6.5, size = 0.08, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(size, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xffffff : colorHex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      mesh.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * speed * 2,
        Math.random() * speed * 0.9 + 0.8,
        (Math.random() - 0.5) * speed * 2
      );
      addItem({ type: "physics", mesh, vel, gravity, life: 0, maxLife: life * (0.7 + Math.random() * 0.6) });
    }
  }

  function spawnSpritePuff(start, end, colorHex, scaleStart, scaleEnd, life, delay = 0, additive = true) {
    const mat = new THREE.SpriteMaterial({
      map: SOFT_TEX,
      color: colorHex,
      transparent: true,
      opacity: additive ? 0.9 : 0.55,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(start);
    sprite.scale.setScalar(scaleStart);
    addItem({ type: "spriteTravel", mesh: sprite, start: start.clone(), end: end.clone(), scaleStart, scaleEnd, delay, life: 0, maxLife: life });
  }

  function spawnLightningBolt(a, b, colorHex = 0xfef08a, life = 0.22, jitter = 0.35, segments = 8) {
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      if (i > 0 && i < segments) {
        p.x += (Math.random() - 0.5) * jitter;
        p.y += (Math.random() - 0.5) * jitter;
        p.z += (Math.random() - 0.5) * jitter;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
    const line = new THREE.Line(geo, mat);
    addItem({ type: "fade", mesh: line, life: 0, maxLife: life });

    // Glowing core tube for thickness
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, segments * 2, 0.045, 6, false),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    addItem({ type: "fade", mesh: tube, life: 0, maxLife: life });
  }

  function spawnBladeSlash(center, colorHex, rotZ = 0, radius = 1.25, life = 0.34, delay = 0) {
    const geo = new THREE.TorusGeometry(radius, 0.085, 8, 28, Math.PI * 0.85);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(center);
    mesh.lookAt(camera.position);
    mesh.rotation.z += rotZ;
    addItem({ type: "slash", mesh, delay, life: 0, maxLife: life });
  }

  function scheduleHit(delayMs, fn) {
    setTimeout(fn, Math.max(0, delayMs));
  }

  function playMove(moveSlug, fromPos, toPos, fallbackColorHex, onHit) {
    const start = fromPos.clone().add(new THREE.Vector3(0, 1.05, 0));
    const end = toPos.clone().add(new THREE.Vector3(0, 1.05, 0));
    const dir = end.clone().sub(start).normalize();
    const dist = start.distanceTo(end);

    switch (moveSlug) {
      case "water-shuriken": {
        for (let i = 0; i < 5; i++) {
          const g = new THREE.Group();
          const star1 = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.28, 0),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
          );
          star1.scale.set(1.25, 0.16, 0.42);
          const star2 = star1.clone();
          star2.rotation.y = Math.PI / 2;
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
          g.add(star1, star2, core);
          g.position.copy(start);
          addItem({
            type: "spinTravel", mesh: g, start: start.clone(),
            end: end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.3, 0)),
            delay: i * 0.085, life: 0, maxLife: 0.28, spinY: 28,
            onEnd: () => {
              spawnRing(end, 0x38bdf8, 0.18, 0.32, 0.26, false, 2.2);
              spawnSparks(end, 0x7dd3fc, 6, 3.0, 5, 0.05, 0.3);
            },
          });
        }
        scheduleHit(420, () => { shake(0.18, 0.25); if (onHit) onHit(); });
        break;
      }

      case "ice-beam": {
        const beamPts = [];
        for (let i = 0; i <= 10; i++) {
          const p = new THREE.Vector3().lerpVectors(start, end, i / 10);
          if (i > 0 && i < 10) { p.x += (Math.random() - 0.5) * 0.22; p.y += (Math.random() - 0.5) * 0.22; }
          beamPts.push(p);
        }
        const curve = new THREE.CatmullRomCurve3(beamPts);
        const beam = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.11, 10, false),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        const core = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.045, 8, false),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        addItem({ type: "fade", mesh: beam, life: 0, maxLife: 0.55 });
        addItem({ type: "fade", mesh: core, life: 0, maxLife: 0.5 });

        // Ice crystals erupting around defender
        scheduleHit(180, () => {
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const spike = new THREE.Mesh(
              new THREE.ConeGeometry(0.18, 1.35, 5),
              new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 0.6, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.2 })
            );
            spike.position.set(toPos.x + Math.cos(ang) * 0.85, 0.55, toPos.z + Math.sin(ang) * 0.85);
            spike.rotation.set((Math.random() - 0.5) * 0.4, ang, (Math.random() - 0.5) * 0.4);
            addItem({ type: "spike", mesh: spike, life: 0, maxLife: 0.65 });
          }
          spawnSparks(end, 0xe0f2fe, 16, 3.8, 4, 0.07, 0.5);
          shake(0.16, 0.25);
          if (onHit) onHit();
        });
        break;
      }

      case "dark-pulse": {
        for (let i = 0; i < 4; i++) {
          const torus = new THREE.Mesh(
            new THREE.TorusGeometry(0.45, 0.09, 12, 32),
            new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x6b21a8 : 0x1e1b4b, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          torus.position.copy(start);
          torus.lookAt(end);
          addItem({ type: "ringTravel", mesh: torus, start: start.clone(), end: end.clone(), delay: i * 0.09, life: 0, maxLife: 0.42, scaleEnd: 2.6 });
        }
        for (let i = 0; i < 12; i++) {
          spawnSpritePuff(start, end.clone().add(new THREE.Vector3((Math.random()-0.5)*0.7,(Math.random()-0.5)*0.5,0)), 0x581c87, 0.35, 1.1, 0.45, i * 0.03, false);
        }
        scheduleHit(460, () => {
          spawnRing(end, 0xa855f7, 0.2, 0.45, 0.38, false, 3.4);
          spawnSparks(end, 0x9333ea, 14, 3.8, 2, 0.07, 0.42);
          shake(0.22, 0.3);
          if (onHit) onHit();
        });
        break;
      }

      case "hydro-pump": {
        // High-pressure pressurized torrent cylinder with scrolling water texture
        WATER_TEX.needsUpdate = true;
        const outerGeo = new THREE.CylinderGeometry(0.32, 0.22, dist, 20, 1, true);
        outerGeo.rotateX(Math.PI / 2);
        const outer = new THREE.Mesh(
          outerGeo,
          new THREE.MeshBasicMaterial({ map: WATER_TEX, color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        outer.position.copy(start).lerp(end, 0.5);
        outer.lookAt(end);

        const innerGeo = new THREE.CylinderGeometry(0.16, 0.1, dist, 16, 1, true);
        innerGeo.rotateX(Math.PI / 2);
        const inner = new THREE.Mesh(
          innerGeo,
          new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        inner.position.copy(start).lerp(end, 0.5);
        inner.lookAt(end);

        addItem({ type: "waterBeam", mesh: outer, life: 0, maxLife: 0.62 });
        addItem({ type: "fade", mesh: inner, life: 0, maxLife: 0.58 });

        for (let i = 0; i < 20; i++) {
          spawnSpritePuff(start, end.clone().add(new THREE.Vector3((Math.random()-0.5)*0.6,(Math.random()-0.5)*0.6,0)), i % 2 === 0 ? 0x0ea5e9 : 0xe0f2fe, 0.45, 1.35, 0.42, i * 0.02);
        }
        scheduleHit(240, () => {
          spawnRing(end, 0x7dd3fc, 0.25, 0.55, 0.4, false, 3.8);
          spawnSparks(end, 0xbae6fd, 22, 4.8, 7.5, 0.075, 0.52);
          shake(0.32, 0.4);
          if (onHit) onHit();
        });
        break;
      }

      case "flamethrower": {
        const colors = [0xfef08a, 0xfb923c, 0xf97316, 0xef4444];
        for (let i = 0; i < 28; i++) {
          const jitterEnd = end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.55));
          spawnSpritePuff(start, jitterEnd, colors[i % colors.length], 0.32, 1.25, 0.42, i * 0.018);
        }
        // Subtle dark smoke tail
        for (let i = 0; i < 8; i++) {
          spawnSpritePuff(start.clone().lerp(end, 0.4), end.clone().add(new THREE.Vector3(0, 0.8 + Math.random() * 0.5, 0)), 0x1f2937, 0.4, 1.5, 0.65, 0.15 + i * 0.04, false);
        }
        scheduleHit(360, () => {
          spawnFlash(end, 0xf97316, 0.55, 0.32);
          spawnSparks(end, 0xfacc15, 18, 4.4, 3.5, 0.065, 0.5);
          shake(0.24, 0.32);
          if (onHit) onHit();
        });
        break;
      }

      case "air-slash": {
        for (let i = 0; i < 3; i++) {
          const blade = new THREE.Mesh(
            new THREE.TorusGeometry(0.65, 0.06, 8, 24, Math.PI * 0.8),
            new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
          );
          blade.position.copy(start);
          blade.lookAt(end);
          blade.rotation.z = (i - 1) * 0.7;
          addItem({ type: "ringTravel", mesh: blade, start: start.clone(), end: end.clone(), delay: i * 0.08, life: 0, maxLife: 0.28, scaleEnd: 1.8 });
        }
        scheduleHit(320, () => {
          spawnBladeSlash(end, 0xbae6fd, 0.6, 1.1, 0.3);
          spawnSparks(end, 0xffffff, 12, 3.8, 2, 0.05, 0.34);
          shake(0.18, 0.22);
          if (onHit) onHit();
        });
        break;
      }

      case "dragon-pulse": {
        // Serpentine twin spiral ribbons + glowing dragon energy orb
        const ptsA = [], ptsB = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          const base = new THREE.Vector3().lerpVectors(start, end, t);
          const up = new THREE.Vector3(0, 1, 0);
          const side = new THREE.Vector3().crossVectors(dir, up).normalize();
          const ang = t * Math.PI * 5;
          const amp = 0.42 * Math.sin(t * Math.PI);
          ptsA.push(base.clone().addScaledVector(side, Math.cos(ang) * amp).addScaledVector(up, Math.sin(ang) * amp));
          ptsB.push(base.clone().addScaledVector(side, -Math.cos(ang) * amp).addScaledVector(up, -Math.sin(ang) * amp));
        }
        const ribA = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 36, 0.09, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        const ribB = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 36, 0.09, 8, false),
          new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        addItem({ type: "fade", mesh: ribA, life: 0, maxLife: 0.62 });
        addItem({ type: "fade", mesh: ribB, life: 0, maxLife: 0.62 });

        // Dragon energy orb racing down the spiral
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
        );
        orb.position.copy(start);
        addItem({ type: "spinTravel", mesh: orb, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.38, spinY: 14 });

        scheduleHit(360, () => {
          spawnFlash(end, 0xe879f9, 0.6, 0.34);
          spawnRing(end, 0x6366f1, 0.25, 0.55, 0.42, false, 3.8);
          spawnSparks(end, 0xa855f7, 20, 4.5, 2, 0.075, 0.48);
          shake(0.3, 0.38);
          if (onHit) onHit();
        });
        break;
      }

      case "solar-beam": {
        // Golden charge orb above attacker -> blinding emerald-gold beam
        const chargePos = start.clone().add(new THREE.Vector3(0, 1.35, 0));
        spawnFlash(chargePos, 0xfef08a, 0.45, 0.38);
        scheduleHit(240, () => {
          const beamGeo = new THREE.CylinderGeometry(0.28, 0.28, dist, 20);
          beamGeo.rotateX(Math.PI / 2);
          const beam = new THREE.Mesh(
            beamGeo,
            new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          beam.position.copy(start).lerp(end, 0.5);
          beam.lookAt(end);
          const coreGeo = new THREE.CylinderGeometry(0.13, 0.13, dist, 16);
          coreGeo.rotateX(Math.PI / 2);
          const core = new THREE.Mesh(
            coreGeo,
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          core.position.copy(start).lerp(end, 0.5);
          core.lookAt(end);
          addItem({ type: "fade", mesh: beam, life: 0, maxLife: 0.52 });
          addItem({ type: "fade", mesh: core, life: 0, maxLife: 0.48 });

          spawnFlash(end, 0xfef08a, 0.72, 0.36);
          spawnRing(end, 0x84cc16, 0.3, 0.65, 0.42, false, 4.0);
          spawnSparks(end, 0xfde047, 22, 5.0, 2, 0.08, 0.5);
          shake(0.35, 0.42);
          if (onHit) onHit();
        });
        break;
      }

      case "thunderbolt": {
        const sky = end.clone().add(new THREE.Vector3(0, 7.5, 0));
        for (let i = 0; i < 4; i++) {
          scheduleHit(i * 60, () => {
            spawnLightningBolt(sky, end, i % 2 === 0 ? 0xfef08a : 0xffffff, 0.24, 0.85, 10);
          });
        }
        scheduleHit(120, () => {
          spawnFlash(end, 0xfef08a, 0.65, 0.3);
          spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0xfacc15, 0.25, 0.48, 0.38, true, 3.2);
          spawnSparks(end, 0xfde047, 20, 5.2, 5, 0.07, 0.42);
          shake(0.3, 0.36);
          if (onHit) onHit();
        });
        break;
      }

      case "volt-tackle": {
        spawnFlash(start, 0xfacc15, 0.65, 0.3);
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.55, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
        );
        orb.position.copy(start);
        addItem({ type: "spinTravel", mesh: orb, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.3, spinY: 20 });
        for (let i = 0; i < 3; i++) {
          scheduleHit(i * 80, () => spawnLightningBolt(start, end, 0xfef08a, 0.2, 0.55, 8));
        }
        scheduleHit(290, () => {
          spawnFlash(end, 0xffffff, 0.8, 0.34);
          spawnSparks(end, 0xfacc15, 24, 5.6, 5, 0.08, 0.48);
          shake(0.38, 0.45);
          if (onHit) onHit();
        });
        break;
      }

      case "iron-tail": {
        spawnBladeSlash(end, 0xe2e8f0, -0.5, 1.35, 0.34);
        scheduleHit(120, () => {
          spawnBladeSlash(end, 0xffffff, 0.3, 1.2, 0.28);
          spawnSparks(end, 0xcbd5e1, 18, 4.8, 6.5, 0.065, 0.42);
          shake(0.26, 0.3);
          if (onHit) onHit();
        });
        break;
      }

      case "quick-attack": {
        for (let i = 0; i < 8; i++) {
          spawnSpritePuff(start.clone().add(new THREE.Vector3((Math.random()-0.5)*0.4, (Math.random()-0.5)*0.4, 0)), end, 0xffffff, 0.18, 0.55, 0.16, i * 0.015);
        }
        scheduleHit(140, () => {
          spawnFlash(end, 0xffffff, 0.45, 0.2);
          spawnRing(end, 0xf8fafc, 0.15, 0.3, 0.24, false, 2.8);
          shake(0.14, 0.18);
          if (onHit) onHit();
        });
        break;
      }

      case "outrage": {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(1.05, 0.7, 5.5, 20, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        pillar.position.set(toPos.x, 2.6, toPos.z);
        addItem({ type: "fade", mesh: pillar, life: 0, maxLife: 0.65 });
        for (let i = 0; i < 16; i++) {
          const p = new THREE.Vector3(toPos.x + (Math.random()-0.5)*1.2, 0.2, toPos.z + (Math.random()-0.5)*1.2);
          spawnSpritePuff(p, p.clone().add(new THREE.Vector3(0, 3.4, 0)), i % 2 === 0 ? 0xdc2626 : 0x6366f1, 0.4, 1.3, 0.55, i * 0.025);
        }
        scheduleHit(220, () => {
          spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0xf43f5e, 0.3, 0.65, 0.45, true, 4.0);
          spawnSparks(end, 0xfb7185, 22, 5.2, 3, 0.08, 0.5);
          shake(0.42, 0.48);
          if (onHit) onHit();
        });
        break;
      }

      case "extreme-speed": {
        spawnRing(start.clone().lerp(end, 0.35), 0xfef08a, 0.25, 0.45, 0.26, false, 3.5);
        for (let i = 0; i < 10; i++) {
          spawnSpritePuff(start, end, i % 2 === 0 ? 0xffffff : 0xfde047, 0.25, 0.75, 0.18, i * 0.012);
        }
        scheduleHit(150, () => {
          spawnFlash(end, 0xfef08a, 0.6, 0.24);
          spawnBladeSlash(end, 0xffffff, 0.15, 1.4, 0.26);
          shake(0.28, 0.28);
          if (onHit) onHit();
        });
        break;
      }

      case "earthquake": {
        // Massive camera shake + concentric tectonic ground rings + erupting 3D earthen rocks!
        shake(0.55, 0.85);
        for (let i = 0; i < 4; i++) {
          scheduleHit(i * 120, () => {
            spawnRing(new THREE.Vector3(toPos.x, 0.18, toPos.z), i % 2 === 0 ? 0xd97706 : 0x92400e, 0.35, 0.72, 0.55, true, 4.6 + i * 0.6);
          });
        }
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
          const r = 0.6 + Math.random() * 1.45;
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.18 + Math.random() * 0.22, 0),
            new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x78350f : 0xa16207, roughness: 0.9, metalness: 0.05 })
          );
          rock.position.set(toPos.x + Math.cos(ang) * r, 0.05, toPos.z + Math.sin(ang) * r);
          const vel = new THREE.Vector3(Math.cos(ang) * 1.1, 3.8 + Math.random() * 2.6, Math.sin(ang) * 1.1);
          addItem({ type: "rock", mesh: rock, vel, gravity: 11.5, life: 0, maxLife: 0.82 });
        }
        // Dust cloud puffs
        for (let i = 0; i < 12; i++) {
          const base = new THREE.Vector3(toPos.x + (Math.random()-0.5)*1.8, 0.2, toPos.z + (Math.random()-0.5)*1.8);
          spawnSpritePuff(base, base.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xb45309, 0.55, 1.65, 0.7, i * 0.03, false);
        }
        scheduleHit(260, () => {
          if (onHit) onHit();
        });
        break;
      }

      case "fire-punch": {
        const fist = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.45, 1),
          new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
        );
        fist.position.copy(end);
        addItem({ type: "scaleFade", mesh: fist, life: 0, maxLife: 0.34, scaleEnd: 2.2 });
        for (let i = 0; i < 16; i++) {
          spawnSpritePuff(end.clone().add(new THREE.Vector3((Math.random()-0.5)*0.4,(Math.random()-0.5)*0.4,0)), end.clone().add(new THREE.Vector3((Math.random()-0.5)*1.6, 0.8 + Math.random()*1.2, (Math.random()-0.5)*1.6)), i % 2 === 0 ? 0xfef08a : 0xef4444, 0.35, 1.25, 0.45, i * 0.015);
        }
        spawnSparks(end, 0xfb923c, 18, 4.8, 4, 0.07, 0.48);
        shake(0.32, 0.34);
        scheduleHit(120, () => { if (onHit) onHit(); });
        break;
      }

      case "bullet-punch": {
        for (let i = 0; i < 6; i++) {
          const bullet = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 12, 12),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15, emissive: 0x94a3b8, emissiveIntensity: 0.4 })
          );
          bullet.position.copy(start);
          addItem({
            type: "spinTravel", mesh: bullet, start: start.clone(),
            end: end.clone().add(new THREE.Vector3((Math.random()-0.5)*0.45, (Math.random()-0.5)*0.4, 0)),
            delay: i * 0.055, life: 0, maxLife: 0.18, spinY: 10,
            onEnd: () => { spawnRing(end, 0xe2e8f0, 0.1, 0.22, 0.2, false, 2.0); },
          });
        }
        scheduleHit(360, () => {
          spawnSparks(end, 0xffffff, 16, 4.6, 6, 0.06, 0.38);
          shake(0.24, 0.28);
          if (onHit) onHit();
        });
        break;
      }

      case "x-scissor": {
        spawnBladeSlash(end, 0x84cc16, Math.PI * 0.25, 1.45, 0.38);
        spawnBladeSlash(end, 0xbef264, -Math.PI * 0.25, 1.45, 0.38, 0.08);
        scheduleHit(180, () => {
          spawnFlash(end, 0xd9f99d, 0.5, 0.24);
          spawnSparks(end, 0x84cc16, 18, 4.5, 4, 0.07, 0.42);
          shake(0.26, 0.3);
          if (onHit) onHit();
        });
        break;
      }

      case "close-combat": {
        for (let i = 0; i < 7; i++) {
          scheduleHit(i * 75, () => {
            const p = end.clone().add(new THREE.Vector3((Math.random()-0.5)*0.95, (Math.random()-0.5)*0.85, (Math.random()-0.5)*0.5));
            spawnFlash(p, i % 2 === 0 ? 0xf97316 : 0xef4444, 0.28, 0.2);
            spawnRing(p, 0xfef08a, 0.12, 0.26, 0.22, false, 2.4);
            shake(0.18, 0.12);
          });
        }
        scheduleHit(540, () => {
          spawnSparks(end, 0xef4444, 18, 4.8, 5, 0.07, 0.42);
          if (onHit) onHit();
        });
        break;
      }

      case "knock-off": {
        spawnBladeSlash(end, 0x581c87, 0.35, 1.35, 0.34);
        scheduleHit(140, () => {
          spawnSparks(end, 0xc084fc, 16, 5.2, 6, 0.085, 0.5);
          shake(0.22, 0.25);
          if (onHit) onHit();
        });
        break;
      }

      case "flare-blitz": {
        const colors = [0xffffff, 0xfef08a, 0xf97316, 0xdc2626];
        for (let i = 0; i < 32; i++) {
          const offset = new THREE.Vector3((Math.random()-0.5)*0.8, (Math.random()-0.5)*0.8, 0);
          spawnSpritePuff(start.clone().add(offset), end.clone().add(offset.multiplyScalar(0.5)), colors[i % colors.length], 0.45, 1.5, 0.36, i * 0.012);
        }
        scheduleHit(300, () => {
          spawnFlash(end, 0xfef08a, 0.85, 0.36);
          spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0xf97316, 0.3, 0.72, 0.48, true, 4.2);
          spawnSparks(end, 0xef4444, 28, 5.8, 4.5, 0.085, 0.56);
          shake(0.45, 0.5);
          if (onHit) onHit();
        });
        break;
      }

      case "thunder-punch": {
        const fist = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
        );
        fist.position.copy(end);
        addItem({ type: "scaleFade", mesh: fist, life: 0, maxLife: 0.3, scaleEnd: 2.3 });
        for (let i = 0; i < 4; i++) {
          const a = end.clone().add(new THREE.Vector3((Math.random()-0.5)*1.4, (Math.random()-0.5)*1.4, (Math.random()-0.5)*1.4));
          spawnLightningBolt(end, a, 0xfef08a, 0.28, 0.35, 6);
        }
        spawnSparks(end, 0xfde047, 18, 4.8, 4, 0.07, 0.42);
        shake(0.28, 0.32);
        scheduleHit(120, () => { if (onHit) onHit(); });
        break;
      }

      case "mach-punch": {
        const bullet = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
        );
        bullet.position.copy(start);
        addItem({ type: "spinTravel", mesh: bullet, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.16, spinY: 0 });
        for (let i = 0; i < 3; i++) {
          spawnRing(start.clone().lerp(end, 0.25 + i * 0.25), 0xf8fafc, 0.16, 0.3, 0.24, false, 2.8);
        }
        scheduleHit(160, () => {
          spawnFlash(end, 0xffffff, 0.52, 0.22);
          spawnSparks(end, 0xf87171, 16, 4.8, 4, 0.065, 0.38);
          shake(0.26, 0.26);
          if (onHit) onHit();
        });
        break;
      }

      default: {
        for (let i = 0; i < 14; i++) {
          spawnSpritePuff(start, end, fallbackColorHex, 0.25, 0.8, 0.32, i * 0.015);
        }
        scheduleHit(300, () => {
          spawnFlash(end, 0xffffff, 0.48, 0.26);
          spawnRing(end, fallbackColorHex, 0.25, 0.5, 0.35, false, 3.0);
          spawnSparks(end, fallbackColorHex, 14, 4.0, 5, 0.07, 0.42);
          shake(0.2, 0.26);
          if (onHit) onHit();
        });
      }
    }
  }

  function update(dt, elapsed) {
    if (WATER_TEX) WATER_TEX.offset.y = -elapsed * 4.5;

    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (it.delay && it.delay > 0) {
        it.delay -= dt;
        it.mesh.visible = false;
        continue;
      }
      it.mesh.visible = true;
      it.life += dt;
      const p = Math.min(it.life / it.maxLife, 1);

      if (it.type === "scaleFade") {
        it.mesh.scale.setScalar(1 + p * (it.scaleEnd - 1));
        it.mesh.material.opacity = 1 - p;
      } else if (it.type === "fade" || it.type === "waterBeam") {
        it.mesh.material.opacity = 1 - p * p;
      } else if (it.type === "slash") {
        it.mesh.scale.setScalar(0.75 + p * 0.65);
        it.mesh.material.opacity = 1 - p;
      } else if (it.type === "spike") {
        const rise = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
        it.mesh.scale.y = Math.max(0.05, rise);
        it.mesh.material.opacity = Math.max(0, 0.85 * (1 - Math.max(0, p - 0.4) / 0.6));
      } else if (it.type === "spinTravel") {
        it.mesh.position.lerpVectors(it.start, it.end, p);
        it.mesh.rotation.y += dt * (it.spinY || 12);
      } else if (it.type === "ringTravel") {
        it.mesh.position.lerpVectors(it.start, it.end, p);
        it.mesh.scale.setScalar(0.6 + p * (it.scaleEnd - 0.6));
        it.mesh.material.opacity = 1 - p * 0.7;
      } else if (it.type === "spriteTravel") {
        it.mesh.position.lerpVectors(it.start, it.end, p);
        it.mesh.scale.setScalar(it.scaleStart + (it.scaleEnd - it.scaleStart) * p);
        it.mesh.material.opacity = (1 - p) * 0.9;
      } else if (it.type === "physics" || it.type === "rock") {
        it.mesh.position.addScaledVector(it.vel, dt);
        it.vel.y -= it.gravity * dt;
        if (it.type === "rock") {
          it.mesh.rotation.x += dt * 4.5;
          it.mesh.rotation.z += dt * 3.2;
          if (it.mesh.position.y < 0.12) { it.mesh.position.y = 0.12; it.vel.y *= -0.25; }
        }
        if (it.mesh.material.transparent) it.mesh.material.opacity = 1 - p;
      }

      if (p >= 1) {
        if (it.onEnd) it.onEnd();
        scene.remove(it.mesh);
        items.splice(i, 1);
      }
    }
  }

  return { playMove, spawnFlash, spawnRing, spawnSparks, update };
}
