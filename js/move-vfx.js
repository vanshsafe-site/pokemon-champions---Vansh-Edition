// Bespoke Realistic 3D Move VFX Engine — Load (Charge) -> Fire -> Impact
// Each move has its own unique 3D shape, charge anticipation, travel/fire style, and animation timing.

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

  function schedule(delayMs, fn) {
    setTimeout(fn, Math.max(0, delayMs));
  }

  function spawnFlash(pos, colorHex, size = 0.5, life = 0.26, scaleEnd = 3.0) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(size, 32, 24),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(pos);
    addItem({ type: "scaleFade", mesh, life: 0, maxLife: life, scaleEnd });
  }

  function spawnRing(pos, colorHex, inner = 0.25, outer = 0.45, life = 0.36, flatGround = false, scaleEnd = 3.2, delay = 0) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 64),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.position.copy(pos);
    if (flatGround) mesh.rotation.x = -Math.PI / 2;
    else mesh.lookAt(camera.position);
    addItem({ type: "scaleFade", mesh, delay, life: 0, maxLife: life, scaleEnd });
  }

  function spawnSparks(pos, colorHex, count = 14, speed = 4.2, gravity = 6.5, size = 0.08, life = 0.45) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(size, 16, 12),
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
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, segments * 4, 0.052, 14, false),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    addItem({ type: "fade", mesh: tube, life: 0, maxLife: life });
  }

  function spawnBladeSlash(center, colorHex, rotZ = 0, radius = 1.25, life = 0.34, delay = 0) {
    const geo = new THREE.TorusGeometry(radius, 0.085, 20, 64, Math.PI * 0.85);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(center);
    mesh.lookAt(camera.position);
    mesh.rotation.z += rotZ;
    addItem({ type: "slash", mesh, delay, life: 0, maxLife: life });
  }

  /**
   * LOAD / CHARGE PHASE — runs at the attacker's position before firing!
   * Gives every move clear anticipation timing (loadMs) and its own charging silhouette.
   */
  function spawnLoadCharge(center, groundPos, colorHex, style = "orb", loadMs = 360) {
    const sec = Math.max(0.18, loadMs / 1000);

    // Stage aura ring pulses under attacker
    spawnRing(new THREE.Vector3(groundPos.x, 0.19, groundPos.z), colorHex, 0.85, 1.05, sec, true, 1.35);

    if (style === "orb" || style === "beam") {
      // Growing glowing core orb pulling particles inward
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 16, 16),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      orb.position.copy(center);
      addItem({ type: "chargeGrow", mesh: orb, life: 0, maxLife: sec, scaleEnd: style === "beam" ? 2.6 : 1.9 });

      const inner = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      inner.position.copy(center);
      addItem({ type: "chargeGrow", mesh: inner, life: 0, maxLife: sec, scaleEnd: 2.1 });

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const from = center.clone().add(new THREE.Vector3(Math.cos(ang) * 1.15, (Math.random() - 0.5) * 0.9, Math.sin(ang) * 1.15));
        spawnSpritePuff(from, center, colorHex, 0.22, 0.08, sec * 0.95, i * 0.015);
      }
    } else if (style === "spiral") {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.75, 0.04, 8, 24),
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        ring.position.copy(center).add(new THREE.Vector3(0, -0.35 + i * 0.14, 0));
        ring.rotation.x = Math.PI / 2 + Math.sin(ang) * 0.25;
        addItem({ type: "chargeShrink", mesh: ring, life: 0, maxLife: sec, scaleStart: 1.5 });
      }
    } else if (style === "electric") {
      spawnFlash(center, colorHex, 0.35, sec, 2.0);
      for (let i = 0; i < 4; i++) {
        schedule(i * (loadMs / 4), () => {
          const a = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2));
          spawnLightningBolt(center, a, i % 2 === 0 ? 0xfef08a : 0xffffff, 0.14, 0.28, 5);
        });
      }
    } else if (style === "ground") {
      // Rising tectonic ring + pebbles vibrating around attacker
      spawnRing(new THREE.Vector3(groundPos.x, 0.2, groundPos.z), colorHex, 0.4, 0.75, sec, true, 2.4);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const pebble = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.11, 0),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 })
        );
        pebble.position.set(groundPos.x + Math.cos(ang) * 0.85, 0.16, groundPos.z + Math.sin(ang) * 0.85);
        addItem({ type: "physics", mesh: pebble, vel: new THREE.Vector3(0, 1.8 + Math.random(), 0), gravity: 4.5, life: 0, maxLife: sec });
      }
    } else if (style === "blades") {
      // Crossing glint bars charging up
      const g = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
      );
      g.position.copy(center);
      g.scale.set(2.8, 0.15, 0.15);
      addItem({ type: "chargeGrow", mesh: g, life: 0, maxLife: sec, scaleEnd: 1.5 });
      spawnBladeSlash(center, colorHex, 0.4, 0.9, sec);
    } else if (style === "flame") {
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const base = new THREE.Vector3(groundPos.x + Math.cos(ang) * 0.75, 0.25, groundPos.z + Math.sin(ang) * 0.75);
        spawnSpritePuff(base, center.clone().add(new THREE.Vector3(0, 0.6, 0)), i % 2 === 0 ? 0xfef08a : 0xf97316, 0.3, 0.85, sec, i * 0.015);
      }
    } else if (style === "quick") {
      // Snappy wind compression ring
      spawnRing(center, 0xffffff, 0.65, 0.8, sec, false, 0.35);
    }
  }

  function makeShurikenMesh(colorHex = 0x38bdf8) {
    const g = new THREE.Group();
    const star1 = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    star1.scale.set(1.3, 0.15, 0.42);
    const star2 = star1.clone();
    star2.rotation.y = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    g.add(star1, star2, core);
    return g;
  }

  function playMove(moveSlug, fromPos, toPos, fallbackColorHex, onHit, meta = {}) {
    const start = fromPos.clone().add(new THREE.Vector3(0, 1.05, 0));
    const end = toPos.clone().add(new THREE.Vector3(0, 1.05, 0));
    const dir = end.clone().sub(start).normalize();
    const dist = start.distanceTo(end);

    switch (moveSlug) {
      // ── PRIORITY / QUICK STRIKES (Fast Load: 160–220ms) ──
      case "water-shuriken": {
        const load = 220;
        spawnLoadCharge(start, fromPos, 0x38bdf8, "spiral", load);
        schedule(load, () => {
          for (let i = 0; i < 5; i++) {
            const g = makeShurikenMesh(0x38bdf8);
            g.position.copy(start);
            addItem({
              type: "spinTravel", mesh: g, start: start.clone(),
              end: end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.3, 0)),
              delay: i * 0.09, life: 0, maxLife: 0.28, spinY: 30,
              onEnd: () => {
                spawnRing(end, 0x38bdf8, 0.18, 0.32, 0.26, false, 2.2);
                spawnSparks(end, 0x7dd3fc, 6, 3.0, 5, 0.05, 0.3);
              },
            });
          }
          schedule(480, () => { shake(0.2, 0.25); if (onHit) onHit(); });
        });
        break;
      }

      case "quick-attack":
      case "aqua-jet":
      case "ice-shard":
      case "shadow-sneak":
      case "sucker-punch":
      case "mach-punch": {
        const colMap = {
          "quick-attack": 0xffffff,
          "aqua-jet": 0x38bdf8,
          "ice-shard": 0xa5f3fc,
          "shadow-sneak": 0x6b21a8,
          "sucker-punch": 0x475569,
          "mach-punch": 0xef4444,
        };
        const col = colMap[moveSlug] || fallbackColorHex;
        const load = 180;
        spawnLoadCharge(start, fromPos, col, "quick", load);
        schedule(load, () => {
          const shape = moveSlug === "ice-shard"
            ? new THREE.ConeGeometry(0.16, 0.85, 5)
            : new THREE.OctahedronGeometry(0.26, 0);
          const proj = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending }));
          proj.position.copy(start);
          proj.lookAt(end);
          if (moveSlug === "ice-shard") proj.rotateX(Math.PI / 2);
          addItem({ type: "spinTravel", mesh: proj, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.18, spinY: moveSlug === "ice-shard" ? 0 : 12 });
          spawnRing(start.clone().lerp(end, 0.45), 0xffffff, 0.14, 0.26, 0.22, false, 2.8);
          schedule(190, () => {
            spawnFlash(end, col, 0.5, 0.22);
            spawnSparks(end, col, 14, 4.6, 4, 0.065, 0.36);
            shake(0.22, 0.24);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "bullet-punch": {
        const load = 220;
        spawnLoadCharge(start, fromPos, 0xcbd5e1, "blades", load);
        schedule(load, () => {
          for (let i = 0; i < 6; i++) {
            const bullet = new THREE.Mesh(
              new THREE.SphereGeometry(0.18, 12, 12),
              new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15, emissive: 0x94a3b8, emissiveIntensity: 0.4 })
            );
            bullet.position.copy(start);
            addItem({
              type: "spinTravel", mesh: bullet, start: start.clone(),
              end: end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.4, 0)),
              delay: i * 0.06, life: 0, maxLife: 0.19, spinY: 10,
              onEnd: () => spawnRing(end, 0xe2e8f0, 0.1, 0.22, 0.2, false, 2.0),
            });
          }
          schedule(380, () => {
            spawnSparks(end, 0xffffff, 16, 4.6, 6, 0.06, 0.38);
            shake(0.26, 0.28);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── HEAVY BEAM & ENERGY MOVES (Long Load: 550–850ms) ──
      case "solar-beam": {
        const load = 820;
        spawnLoadCharge(start.clone().add(new THREE.Vector3(0, 1.0, 0)), fromPos, 0xfef08a, "beam", load);
        schedule(load, () => {
          const beamGeo = new THREE.CylinderGeometry(0.32, 0.32, dist, 40, 2);
          beamGeo.rotateX(Math.PI / 2);
          const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xa3e635, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
          beam.position.copy(start).lerp(end, 0.5);
          beam.lookAt(end);
          const coreGeo = new THREE.CylinderGeometry(0.14, 0.14, dist, 32, 2);
          coreGeo.rotateX(Math.PI / 2);
          const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
          core.position.copy(start).lerp(end, 0.5);
          core.lookAt(end);
          addItem({ type: "fade", mesh: beam, life: 0, maxLife: 0.58 });
          addItem({ type: "fade", mesh: core, life: 0, maxLife: 0.52 });
          spawnFlash(end, 0xfef08a, 0.8, 0.38);
          spawnRing(end, 0x84cc16, 0.3, 0.65, 0.45, false, 4.2);
          spawnSparks(end, 0xfde047, 24, 5.2, 2, 0.08, 0.55);
          shake(0.38, 0.45);
          if (onHit) onHit();
        });
        break;
      }

      case "hydro-pump": {
        const load = 480;
        spawnLoadCharge(start, fromPos, 0x0ea5e9, "spiral", load);
        schedule(load, () => {
          WATER_TEX.needsUpdate = true;
          const outerGeo = new THREE.CylinderGeometry(0.34, 0.22, dist, 40, 2, true);
          outerGeo.rotateX(Math.PI / 2);
          const outer = new THREE.Mesh(outerGeo, new THREE.MeshBasicMaterial({ map: WATER_TEX, color: 0x38bdf8, transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
          outer.position.copy(start).lerp(end, 0.5);
          outer.lookAt(end);
          const innerGeo = new THREE.CylinderGeometry(0.16, 0.1, dist, 32, 2, true);
          innerGeo.rotateX(Math.PI / 2);
          const inner = new THREE.Mesh(innerGeo, new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
          inner.position.copy(start).lerp(end, 0.5);
          inner.lookAt(end);
          addItem({ type: "waterBeam", mesh: outer, life: 0, maxLife: 0.65 });
          addItem({ type: "fade", mesh: inner, life: 0, maxLife: 0.6 });
          for (let i = 0; i < 20; i++) {
            spawnSpritePuff(start, end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 0)), i % 2 === 0 ? 0x0ea5e9 : 0xe0f2fe, 0.45, 1.35, 0.42, i * 0.02);
          }
          schedule(240, () => {
            spawnRing(end, 0x7dd3fc, 0.25, 0.55, 0.42, false, 3.8);
            spawnSparks(end, 0xbae6fd, 22, 4.8, 7.5, 0.075, 0.52);
            shake(0.34, 0.42);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "dynamax-cannon":
      case "flash-cannon":
      case "ice-beam": {
        const isIce = moveSlug === "ice-beam";
        const isCanon = moveSlug === "dynamax-cannon";
        const col = isIce ? 0x67e8f9 : isCanon ? 0xf43f5e : 0xcbd5e1;
        const load = isCanon ? 650 : 420;
        spawnLoadCharge(start, fromPos, col, "beam", load);
        schedule(load, () => {
          const beamPts = [];
          for (let i = 0; i <= 10; i++) {
            const p = new THREE.Vector3().lerpVectors(start, end, i / 10);
            if (i > 0 && i < 10 && isIce) { p.x += (Math.random() - 0.5) * 0.22; p.y += (Math.random() - 0.5) * 0.22; }
            beamPts.push(p);
          }
          const curve = new THREE.CatmullRomCurve3(beamPts);
          const radius = isCanon ? 0.26 : 0.12;
          const beam = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 56, radius, 20, false),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          const core = new THREE.Mesh(
            new THREE.TubeGeometry(curve, 56, radius * 0.42, 16, false),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          addItem({ type: "fade", mesh: beam, life: 0, maxLife: 0.58 });
          addItem({ type: "fade", mesh: core, life: 0, maxLife: 0.52 });

          schedule(190, () => {
            if (isIce) {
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
            } else {
              spawnRing(end, col, 0.28, 0.58, 0.42, false, 3.8);
            }
            spawnSparks(end, col, 18, 4.4, 4, 0.07, 0.5);
            shake(isCanon ? 0.4 : 0.2, 0.35);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SIGNATURE ORB MOVES (Psystrike, Aura Sphere, Shadow Ball, Focus Blast, Energy Ball, Moonblast, Electro Ball) ──
      case "psystrike":
      case "psycho-boost":
      case "psychic": {
        const load = 540;
        spawnLoadCharge(start, fromPos, 0xe879f9, "spiral", load);
        schedule(load, () => {
          // Concentric psychic prism rings around target + glowing magenta lance
          const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.48, 1),
            new THREE.MeshBasicMaterial({ color: 0xd946ef, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending })
          );
          core.position.copy(start);
          addItem({ type: "spinTravel", mesh: core, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.34, spinY: 18 });
          for (let i = 0; i < 4; i++) {
            spawnRing(end, i % 2 === 0 ? 0xf0abfc : 0xa855f7, 0.22 + i * 0.14, 0.3 + i * 0.14, 0.5, false, 2.8, 0.28 + i * 0.06);
          }
          schedule(360, () => {
            spawnFlash(end, 0xfdf4ff, 0.65, 0.3);
            spawnSparks(end, 0xe879f9, 20, 4.6, 1.5, 0.075, 0.48);
            shake(0.32, 0.36);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "aura-sphere":
      case "focus-blast":
      case "shadow-ball":
      case "energy-ball":
      case "moonblast":
      case "sludge-bomb": {
        const cfg = {
          "aura-sphere":  { outer: 0x38bdf8, inner: 0xffffff, load: 420, size: 0.42 },
          "focus-blast":  { outer: 0xf97316, inner: 0xfef08a, load: 600, size: 0.55 },
          "shadow-ball":  { outer: 0x581c87, inner: 0xc084fc, load: 440, size: 0.46 },
          "energy-ball":  { outer: 0x4ade80, inner: 0xecfccb, load: 420, size: 0.44 },
          "moonblast":    { outer: 0xf9a8d4, inner: 0xffffff, load: 560, size: 0.58 },
          "sludge-bomb":  { outer: 0xa855f7, inner: 0x4c1d95, load: 360, size: 0.4 },
        }[moveSlug];
        spawnLoadCharge(start, fromPos, cfg.outer, "orb", cfg.load);
        schedule(cfg.load, () => {
          const grp = new THREE.Group();
          grp.add(
            new THREE.Mesh(new THREE.SphereGeometry(cfg.size, 32, 24), new THREE.MeshBasicMaterial({ color: cfg.outer, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })),
            new THREE.Mesh(new THREE.SphereGeometry(cfg.size * 0.55, 24, 18), new THREE.MeshBasicMaterial({ color: cfg.inner, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending }))
          );
          if (moveSlug === "aura-sphere" || moveSlug === "shadow-ball") {
            const halo = new THREE.Mesh(new THREE.TorusGeometry(cfg.size * 1.25, 0.04, 18, 56), new THREE.MeshBasicMaterial({ color: cfg.inner, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }));
            grp.add(halo);
          }
          grp.position.copy(start);
          addItem({ type: "spinTravel", mesh: grp, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.36, spinY: 16 });
          schedule(360, () => {
            spawnFlash(end, cfg.inner, 0.62, 0.32);
            spawnRing(end, cfg.outer, 0.24, 0.52, 0.4, false, 3.6);
            spawnSparks(end, cfg.outer, 20, 4.5, moveSlug === "sludge-bomb" ? 8.5 : 3.0, 0.075, 0.48);
            shake(0.28, 0.34);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SKY FALL / METEOR MOVES (Draco Meteor, Thunderbolt, Hurricane) ──
      case "draco-meteor": {
        const load = 580;
        spawnLoadCharge(start, fromPos, 0x818cf8, "spiral", load);
        schedule(load, () => {
          for (let i = 0; i < 6; i++) {
            const skyStart = new THREE.Vector3(toPos.x + (Math.random() - 0.5) * 3.0, 8.5 + i * 0.6, toPos.z + (Math.random() - 0.5) * 3.0);
            const meteor = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.32, 0),
              new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xa855f7, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
            );
            meteor.position.copy(skyStart);
            addItem({
              type: "spinTravel", mesh: meteor, start: skyStart, end: end.clone().add(new THREE.Vector3((Math.random()-0.5)*0.6, -0.2, (Math.random()-0.5)*0.6)),
              delay: i * 0.1, life: 0, maxLife: 0.34, spinY: 18,
              onEnd: () => {
                spawnFlash(end, 0xfef08a, 0.5, 0.24);
                spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0x818cf8, 0.25, 0.5, 0.36, true, 3.6);
                shake(0.28, 0.2);
              },
            });
          }
          schedule(760, () => {
            spawnSparks(end, 0xfb923c, 26, 5.4, 5, 0.08, 0.55);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "thunderbolt":
      case "bolt-strike":
      case "electro-drift":
      case "electro-shot":
      case "overdrive": {
        const load = moveSlug === "electro-shot" ? 620 : 340;
        spawnLoadCharge(start, fromPos, 0xfacc15, "electric", load);
        schedule(load, () => {
          const sky = end.clone().add(new THREE.Vector3(0, 7.8, 0));
          for (let i = 0; i < 4; i++) {
            schedule(i * 65, () => spawnLightningBolt(moveSlug === "thunderbolt" ? sky : start, end, i % 2 === 0 ? 0xfef08a : 0xffffff, 0.24, 0.8, 10));
          }
          schedule(140, () => {
            spawnFlash(end, 0xfef08a, 0.68, 0.32);
            spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0xfacc15, 0.25, 0.5, 0.4, true, 3.4);
            spawnSparks(end, 0xfde047, 22, 5.2, 5, 0.07, 0.44);
            shake(0.32, 0.38);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── FLAME MOVES ──
      case "flamethrower":
      case "torch-song":
      case "overheat":
      case "mystical-fire":
      case "fiery-dance": {
        const load = moveSlug === "overheat" ? 560 : 360;
        spawnLoadCharge(start, fromPos, 0xf97316, "flame", load);
        schedule(load, () => {
          const colors = moveSlug === "torch-song" ? [0xfef08a, 0xf43f5e, 0xf97316, 0xe11d48] : [0xfef08a, 0xfb923c, 0xf97316, 0xef4444];
          for (let i = 0; i < 28; i++) {
            const jitterEnd = end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.55, (Math.random() - 0.5) * 0.55));
            spawnSpritePuff(start, jitterEnd, colors[i % colors.length], 0.32, 1.25, 0.42, i * 0.018);
          }
          for (let i = 0; i < 8; i++) {
            spawnSpritePuff(start.clone().lerp(end, 0.4), end.clone().add(new THREE.Vector3(0, 0.8 + Math.random() * 0.5, 0)), 0x1f2937, 0.4, 1.5, 0.65, 0.15 + i * 0.04, false);
          }
          schedule(360, () => {
            spawnFlash(end, 0xf97316, 0.58, 0.34);
            spawnSparks(end, 0xfacc15, 20, 4.5, 3.5, 0.065, 0.5);
            shake(moveSlug === "overheat" ? 0.36 : 0.24, 0.34);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "flare-blitz":
      case "v-create":
      case "raging-fury": {
        const load = 520;
        spawnLoadCharge(start, fromPos, 0xef4444, "flame", load);
        schedule(load, () => {
          const colors = [0xffffff, 0xfef08a, 0xf97316, 0xdc2626];
          for (let i = 0; i < 32; i++) {
            const offset = new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0);
            spawnSpritePuff(start.clone().add(offset), end.clone().add(offset.multiplyScalar(0.5)), colors[i % colors.length], 0.45, 1.55, 0.36, i * 0.012);
          }
          schedule(300, () => {
            spawnFlash(end, 0xfef08a, 0.88, 0.36);
            spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0xf97316, 0.3, 0.72, 0.48, true, 4.4);
            spawnSparks(end, 0xef4444, 28, 5.8, 4.5, 0.085, 0.56);
            shake(0.46, 0.5);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── DRAGON SPIRALS & DARTS ──
      case "dragon-pulse": {
        const load = 460;
        spawnLoadCharge(start, fromPos, 0x818cf8, "spiral", load);
        schedule(load, () => {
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
          addItem({ type: "fade", mesh: new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 72, 0.095, 16, false), new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })), life: 0, maxLife: 0.62 });
          addItem({ type: "fade", mesh: new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 72, 0.095, 16, false), new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })), life: 0, maxLife: 0.62 });
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), new THREE.MeshBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending }));
          orb.position.copy(start);
          addItem({ type: "spinTravel", mesh: orb, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.38, spinY: 14 });
          schedule(360, () => {
            spawnFlash(end, 0xe879f9, 0.62, 0.34);
            spawnRing(end, 0x6366f1, 0.25, 0.55, 0.42, false, 3.8);
            spawnSparks(end, 0xa855f7, 20, 4.5, 2, 0.075, 0.48);
            shake(0.32, 0.38);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "dragon-darts": {
        const load = 300;
        spawnLoadCharge(start, fromPos, 0x38bdf8, "blades", load);
        schedule(load, () => {
          for (let i = 0; i < 2; i++) {
            const dart = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.9, 6), new THREE.MeshBasicMaterial({ color: i === 0 ? 0x6366f1 : 0x38bdf8, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending }));
            dart.position.copy(start);
            dart.lookAt(end);
            dart.rotateX(Math.PI / 2);
            addItem({ type: "spinTravel", mesh: dart, start: start.clone().add(new THREE.Vector3(i === 0 ? -0.35 : 0.35, 0.15, 0)), end: end.clone(), delay: i * 0.16, life: 0, maxLife: 0.26, spinY: 0, onEnd: () => spawnRing(end, 0x818cf8, 0.16, 0.3, 0.26, false, 2.5) });
          }
          schedule(420, () => { spawnSparks(end, 0x6366f1, 18, 4.6, 3, 0.07, 0.42); shake(0.26, 0.3); if (onHit) onHit(); });
        });
        break;
      }

      // ── GROUND / EARTHQUAKE MOVES ──
      case "earthquake":
      case "earth-power":
      case "headlong-rush":
      case "high-horsepower": {
        const load = 420;
        spawnLoadCharge(start, fromPos, 0xd97706, "ground", load);
        schedule(load, () => {
          shake(moveSlug === "earthquake" ? 0.58 : 0.42, 0.85);
          for (let i = 0; i < 4; i++) {
            schedule(i * 110, () => {
              spawnRing(new THREE.Vector3(toPos.x, 0.18, toPos.z), i % 2 === 0 ? 0xd97706 : 0x92400e, 0.35, 0.72, 0.55, true, 4.6 + i * 0.6);
            });
          }
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
            const r = 0.6 + Math.random() * 1.45;
            const rock = new THREE.Mesh(
              new THREE.DodecahedronGeometry(0.18 + Math.random() * 0.22, 1),
              new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x78350f : 0xa16207, roughness: 0.85, metalness: 0.08 })
            );
            rock.position.set(toPos.x + Math.cos(ang) * r, 0.05, toPos.z + Math.sin(ang) * r);
            addItem({ type: "rock", mesh: rock, vel: new THREE.Vector3(Math.cos(ang) * 1.1, 3.8 + Math.random() * 2.6, Math.sin(ang) * 1.1), gravity: 11.5, life: 0, maxLife: 0.82 });
          }
          for (let i = 0; i < 12; i++) {
            const base = new THREE.Vector3(toPos.x + (Math.random() - 0.5) * 1.8, 0.2, toPos.z + (Math.random() - 0.5) * 1.8);
            spawnSpritePuff(base, base.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xb45309, 0.55, 1.65, 0.7, i * 0.03, false);
          }
          schedule(280, () => { if (onHit) onHit(); });
        });
        break;
      }

      // ── SLASH / BLADE MOVES ──
      case "x-scissor":
      case "air-slash":
      case "iron-tail":
      case "kowtow-cleave":
      case "night-slash":
      case "sacred-sword":
      case "leaf-blade": {
        const colMap = {
          "x-scissor": 0x84cc16,
          "air-slash": 0xbae6fd,
          "iron-tail": 0xe2e8f0,
          "kowtow-cleave": 0x475569,
          "night-slash": 0x7c3aed,
          "sacred-sword": 0x38bdf8,
          "leaf-blade": 0x4ade80,
        };
        const col = colMap[moveSlug] || fallbackColorHex;
        const load = 260;
        spawnLoadCharge(start, fromPos, col, "blades", load);
        schedule(load, () => {
          spawnBladeSlash(end, col, Math.PI * 0.25, 1.45, 0.38);
          if (moveSlug === "x-scissor" || moveSlug === "iron-tail") {
            spawnBladeSlash(end, 0xffffff, -Math.PI * 0.25, 1.4, 0.34, 0.08);
          }
          schedule(180, () => {
            spawnFlash(end, 0xffffff, 0.5, 0.24);
            spawnSparks(end, col, 18, 4.6, 4.5, 0.07, 0.42);
            shake(0.28, 0.3);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SPECIAL: MAKE IT RAIN (Golden coin storm!) ──
      case "make-it-rain": {
        const load = 420;
        spawnLoadCharge(start, fromPos, 0xfacc15, "orb", load);
        schedule(load, () => {
          for (let i = 0; i < 20; i++) {
            const coin = new THREE.Mesh(
              new THREE.CylinderGeometry(0.16, 0.16, 0.04, 14),
              new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2, emissive: 0xd97706, emissiveIntensity: 0.4 })
            );
            coin.rotation.x = Math.PI / 2;
            coin.position.copy(start);
            addItem({
              type: "spinTravel", mesh: coin, start: start.clone(),
              end: end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.9, 0)),
              delay: i * 0.03, life: 0, maxLife: 0.36, spinY: 22,
            });
          }
          schedule(480, () => {
            spawnFlash(end, 0xfef08a, 0.68, 0.32);
            spawnSparks(end, 0xfacc15, 24, 5.2, 7.5, 0.08, 0.5);
            shake(0.32, 0.36);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: DARK PULSE / SNARL / HEX / SLUDGE WAVE ──
      case "dark-pulse":
      case "snarl":
      case "hex":
      case "sludge-wave":
      case "foul-play": {
        const col = moveSlug === "sludge-wave" ? 0xa855f7 : moveSlug === "hex" ? 0x7c3aed : 0x6b21a8;
        const load = 380;
        spawnLoadCharge(start, fromPos, col, "spiral", load);
        schedule(load, () => {
          for (let i = 0; i < 4; i++) {
            const torus = new THREE.Mesh(
              new THREE.TorusGeometry(0.42, 0.085, 16, 48),
              new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? col : 0x1e1b4b, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            torus.position.copy(start);
            torus.lookAt(end);
            addItem({ type: "ringTravel", mesh: torus, start: start.clone(), end: end.clone(), delay: i * 0.09, life: 0, maxLife: 0.42, scaleEnd: 2.7 });
          }
          for (let i = 0; i < 12; i++) {
            spawnSpritePuff(start, end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.5, 0)), col, 0.35, 1.1, 0.44, i * 0.03, false);
          }
          schedule(440, () => {
            spawnRing(end, col, 0.22, 0.46, 0.38, false, 3.4);
            spawnSparks(end, col, 16, 4.0, 2.2, 0.07, 0.44);
            shake(0.24, 0.3);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: VOLT TACKLE / WILD CHARGE ──
      case "volt-tackle":
      case "wild-charge": {
        const load = 320;
        spawnLoadCharge(start, fromPos, 0xfacc15, "electric", load);
        schedule(load, () => {
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.55, 28, 20),
            new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
          );
          orb.position.copy(start);
          addItem({ type: "spinTravel", mesh: orb, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.3, spinY: 20 });
          for (let i = 0; i < 3; i++) {
            schedule(i * 75, () => spawnLightningBolt(start, end, 0xfef08a, 0.2, 0.55, 8));
          }
          schedule(290, () => {
            spawnFlash(end, 0xffffff, 0.8, 0.34);
            spawnSparks(end, 0xfacc15, 24, 5.6, 5, 0.08, 0.48);
            shake(0.38, 0.45);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: OUTRAGE / DRAGON CLAW / GLAIVE RUSH ──
      case "outrage":
      case "dragon-claw":
      case "glaive-rush": {
        const load = moveSlug === "outrage" ? 480 : 280;
        spawnLoadCharge(start, fromPos, moveSlug === "outrage" ? 0xef4444 : 0x6366f1, "flame", load);
        schedule(load, () => {
          const col = moveSlug === "outrage" ? 0xef4444 : 0x6366f1;
          spawnBladeSlash(end, col, 0.35, 1.4, 0.36);
          spawnBladeSlash(end, 0xc084fc, -0.45, 1.35, 0.34, 0.08);
          if (moveSlug === "outrage") {
            const pillar = new THREE.Mesh(
              new THREE.CylinderGeometry(1.05, 0.7, 5.5, 32, 1, true),
              new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            pillar.position.set(toPos.x, 2.6, toPos.z);
            addItem({ type: "fade", mesh: pillar, life: 0, maxLife: 0.65 });
          }
          schedule(210, () => {
            spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), col, 0.3, 0.65, 0.44, true, 4.0);
            spawnSparks(end, col, 22, 5.2, 3, 0.08, 0.5);
            shake(moveSlug === "outrage" ? 0.42 : 0.3, 0.42);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: CLOSE COMBAT / FLURRY FIGHTING MOVES ──
      case "close-combat":
      case "superpower":
      case "rage-fist":
      case "drain-punch":
      case "body-press":
      case "low-kick":
      case "heavy-slam": {
        const hits = moveSlug === "close-combat" ? 7 : moveSlug === "rage-fist" ? 5 : 3;
        const col = moveSlug === "rage-fist" ? 0x7c3aed : moveSlug === "heavy-slam" ? 0x94a3b8 : 0xf97316;
        const load = 260;
        spawnLoadCharge(start, fromPos, col, "quick", load);
        schedule(load, () => {
          for (let i = 0; i < hits; i++) {
            schedule(i * 75, () => {
              const p = end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.95, (Math.random() - 0.5) * 0.85, (Math.random() - 0.5) * 0.5));
              spawnFlash(p, i % 2 === 0 ? col : 0xef4444, 0.3, 0.2);
              spawnRing(p, 0xfef08a, 0.12, 0.26, 0.22, false, 2.4);
              shake(0.2, 0.14);
            });
          }
          schedule(hits * 75 + 80, () => {
            spawnSparks(end, col, 18, 4.8, 5, 0.07, 0.44);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: ELEMENTAL PUNCHES (Fire / Ice / Thunder) ──
      case "fire-punch":
      case "ice-punch":
      case "thunder-punch": {
        const col = moveSlug === "fire-punch" ? 0xf97316 : moveSlug === "ice-punch" ? 0x67e8f9 : 0xfacc15;
        const load = 260;
        spawnLoadCharge(start, fromPos, col, moveSlug === "thunder-punch" ? "electric" : moveSlug === "fire-punch" ? "flame" : "orb", load);
        schedule(load, () => {
          const fist = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.45, 1),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
          );
          fist.position.copy(end);
          addItem({ type: "scaleFade", mesh: fist, life: 0, maxLife: 0.34, scaleEnd: 2.3 });
          if (moveSlug === "thunder-punch") {
            for (let i = 0; i < 4; i++) {
              const a = end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4));
              spawnLightningBolt(end, a, 0xfef08a, 0.28, 0.35, 6);
            }
          } else if (moveSlug === "fire-punch") {
            for (let i = 0; i < 14; i++) {
              spawnSpritePuff(end, end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.8 + Math.random(), (Math.random() - 0.5) * 1.6)), i % 2 === 0 ? 0xfef08a : 0xef4444, 0.35, 1.2, 0.44, i * 0.015);
            }
          } else {
            spawnRing(end, 0xa5f3fc, 0.22, 0.5, 0.38, false, 3.4);
          }
          spawnSparks(end, col, 18, 4.8, 4, 0.07, 0.44);
          shake(0.3, 0.32);
          schedule(120, () => { if (onHit) onHit(); });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: HURRICANE / AEROBLAST (Spinning wind vortex!) ──
      case "hurricane":
      case "aeroblast": {
        const load = 420;
        spawnLoadCharge(start, fromPos, 0xbae6fd, "spiral", load);
        schedule(load, () => {
          for (let i = 0; i < 5; i++) {
            const ring = new THREE.Mesh(
              new THREE.TorusGeometry(0.55 + i * 0.22, 0.065, 14, 42),
              new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xe0f2fe : 0x7dd3fc, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(toPos.x, 0.35 + i * 0.55, toPos.z);
            addItem({ type: "chargeShrink", mesh: ring, life: 0, maxLife: 0.65, scaleStart: 1.55 });
          }
          schedule(240, () => {
            spawnSparks(end, 0xe0f2fe, 20, 4.8, 1.5, 0.07, 0.48);
            shake(0.3, 0.36);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: SURF / WAVE CRASH / LIQUIDATION / WATER PULSE ──
      case "surf":
      case "wave-crash":
      case "liquidation":
      case "water-pulse": {
        const load = 380;
        spawnLoadCharge(start, fromPos, 0x0ea5e9, "spiral", load);
        schedule(load, () => {
          WATER_TEX.needsUpdate = true;
          const waveGeo = new THREE.CylinderGeometry(0.95, 1.15, 2.8, 32, 1, true, 0, Math.PI);
          waveGeo.rotateZ(Math.PI / 2);
          const wave = new THREE.Mesh(
            waveGeo,
            new THREE.MeshBasicMaterial({ map: WATER_TEX, color: 0x38bdf8, transparent: true, opacity: 0.88, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          wave.position.copy(start);
          wave.lookAt(end);
          addItem({ type: "ringTravel", mesh: wave, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.42, scaleEnd: 1.8 });
          schedule(340, () => {
            spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0x7dd3fc, 0.3, 0.6, 0.44, true, 4.0);
            spawnSparks(end, 0xbae6fd, 22, 4.8, 7.5, 0.075, 0.5);
            shake(0.3, 0.36);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: STONE EDGE / ROCK SLIDE / STONE AXE / SALT CURE / POWER GEM ──
      case "stone-edge":
      case "rock-slide":
      case "stone-axe":
      case "salt-cure":
      case "power-gem": {
        const col = moveSlug === "power-gem" ? 0xf0abfc : moveSlug === "salt-cure" ? 0xe2e8f0 : 0xa16207;
        const load = 360;
        spawnLoadCharge(start, fromPos, col, "ground", load);
        schedule(load, () => {
          for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2;
            const spike = new THREE.Mesh(
              new THREE.ConeGeometry(0.22, 1.8, 6),
              new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: moveSlug === "power-gem" ? 0.65 : 0.15 })
            );
            spike.position.set(toPos.x + Math.cos(ang) * 0.9, 0.65, toPos.z + Math.sin(ang) * 0.9);
            spike.rotation.set((Math.random() - 0.5) * 0.3, ang, (Math.random() - 0.5) * 0.3);
            addItem({ type: "spike", mesh: spike, life: 0, maxLife: 0.68 });
          }
          schedule(200, () => {
            spawnSparks(end, col, 20, 4.8, 8, 0.075, 0.48);
            shake(0.36, 0.4);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: ICICLE CRASH / ICE SPINNER / ICE FANG / FREEZE-DRY ──
      case "icicle-crash":
      case "ice-spinner":
      case "ice-fang":
      case "freeze-dry": {
        const load = 340;
        spawnLoadCharge(start, fromPos, 0x67e8f9, "orb", load);
        schedule(load, () => {
          for (let i = 0; i < 6; i++) {
            const sky = new THREE.Vector3(toPos.x + (Math.random() - 0.5) * 1.4, 6.5 + i * 0.45, toPos.z + (Math.random() - 0.5) * 1.4);
            const icicle = new THREE.Mesh(
              new THREE.ConeGeometry(0.18, 1.2, 6),
              new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 0.55, transparent: true, opacity: 0.9 })
            );
            icicle.rotation.x = Math.PI;
            icicle.position.copy(sky);
            addItem({ type: "spinTravel", mesh: icicle, start: sky, end: end.clone(), delay: i * 0.07, life: 0, maxLife: 0.28, spinY: 6 });
          }
          schedule(440, () => {
            spawnRing(end, 0x67e8f9, 0.24, 0.52, 0.4, false, 3.6);
            spawnSparks(end, 0xe0f2fe, 20, 4.5, 5, 0.07, 0.46);
            shake(0.28, 0.34);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: DAZZLING GLEAM / BOOMBURST / ALLURING VOICE ──
      case "dazzling-gleam":
      case "boomburst":
      case "alluring-voice": {
        const col = moveSlug === "boomburst" ? 0xf8fafc : 0xf9a8d4;
        const load = 360;
        spawnLoadCharge(start, fromPos, col, "orb", load);
        schedule(load, () => {
          for (let i = 0; i < 4; i++) {
            spawnRing(end, col, 0.2 + i * 0.12, 0.45 + i * 0.12, 0.48, false, 4.4, i * 0.08);
          }
          spawnFlash(end, 0xffffff, 0.72, 0.36);
          shake(moveSlug === "boomburst" ? 0.38 : 0.24, 0.38);
          schedule(240, () => { if (onHit) onHit(); });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: GIGA DRAIN / POWER WHIP / WOOD HAMMER ──
      case "giga-drain":
      case "power-whip":
      case "wood-hammer": {
        const load = 340;
        spawnLoadCharge(start, fromPos, 0x4ade80, "spiral", load);
        schedule(load, () => {
          if (moveSlug === "giga-drain") {
            // Pull green energy orbs from defender back to attacker!
            for (let i = 0; i < 12; i++) {
              spawnSpritePuff(end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0)), start, 0x4ade80, 0.28, 0.12, 0.42, i * 0.035);
            }
          } else {
            spawnBladeSlash(end, 0x22c55e, 0.4, 1.4, 0.36);
            spawnBladeSlash(end, 0xbef264, -0.4, 1.35, 0.34, 0.08);
          }
          schedule(260, () => {
            spawnSparks(end, 0x4ade80, 18, 4.2, 4, 0.07, 0.44);
            shake(0.26, 0.32);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: EXTREME SPEED / U-TURN / VOLT SWITCH / FLIP TURN / ACROBATICS / DRILL RUN / COLLISION COURSE ──
      case "extreme-speed":
      case "u-turn":
      case "volt-switch":
      case "flip-turn":
      case "acrobatics":
      case "drill-run":
      case "collision-course": {
        const col = moveSlug === "volt-switch" ? 0xfacc15 : moveSlug === "flip-turn" ? 0x38bdf8 : moveSlug === "collision-course" ? 0xf97316 : moveSlug === "u-turn" ? 0x84cc16 : 0xffffff;
        const load = 200;
        spawnLoadCharge(start, fromPos, col, "quick", load);
        schedule(load, () => {
          spawnRing(start.clone().lerp(end, 0.35), col, 0.25, 0.45, 0.26, false, 3.5);
          for (let i = 0; i < 10; i++) {
            spawnSpritePuff(start, end, i % 2 === 0 ? 0xffffff : col, 0.24, 0.72, 0.18, i * 0.012);
          }
          schedule(160, () => {
            spawnFlash(end, col, 0.62, 0.26);
            spawnBladeSlash(end, 0xffffff, 0.15, 1.4, 0.28);
            shake(0.3, 0.3);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── SHOWDOWN CHOREOGRAPHY: CRUNCH / BITE / SHADOW CLAW / KNOCK OFF / WICKED BLOW / DARKEST LARIAT ──
      case "crunch":
      case "bite":
      case "shadow-claw":
      case "knock-off":
      case "wicked-blow":
      case "darkest-lariat":
      case "gunk-shot":
      case "poison-jab":
      case "dire-claw": {
        const isPoison = /gunk|poison|dire/.test(moveSlug);
        const col = isPoison ? 0xa855f7 : moveSlug === "shadow-claw" ? 0x7c3aed : 0x64748b;
        const load = 240;
        spawnLoadCharge(start, fromPos, col, "blades", load);
        schedule(load, () => {
          if (moveSlug === "crunch" || moveSlug === "bite") {
            spawnBladeSlash(end.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xffffff, Math.PI, 1.1, 0.28);
            spawnBladeSlash(end.clone().add(new THREE.Vector3(0, -0.35, 0)), 0xffffff, 0, 1.1, 0.28);
          } else if (isPoison) {
            for (let i = 0; i < 10; i++) {
              spawnSpritePuff(start, end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, 0)), 0xa855f7, 0.3, 0.95, 0.34, i * 0.02, false);
            }
          } else {
            spawnBladeSlash(end, col, 0.35, 1.35, 0.34);
          }
          schedule(200, () => {
            spawnSparks(end, col, 18, 4.8, 5, 0.075, 0.44);
            shake(0.28, 0.3);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── FINAL 15 SIGNATURE MOVES (100% Roster Coverage!) ──
      case "scorching-sands":
      case "mud-shot": {
        const isSand = moveSlug === "scorching-sands";
        const col = isSand ? 0xf59e0b : 0x92400e;
        const load = 320;
        spawnLoadCharge(start, fromPos, col, "ground", load);
        schedule(load, () => {
          for (let i = 0; i < 16; i++) {
            const jEnd = end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.5, 0));
            spawnSpritePuff(start, jEnd, isSand && i % 2 === 0 ? 0xf97316 : col, 0.28, 0.95, 0.36, i * 0.02, isSand);
          }
          schedule(320, () => {
            spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), col, 0.24, 0.55, 0.42, true, 3.6);
            spawnSparks(end, isSand ? 0xfacc15 : 0xb45309, 18, 4.5, 7, 0.07, 0.46);
            shake(0.28, 0.34);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "zen-headbutt":
      case "iron-head":
      case "facade":
      case "double-edge":
      case "body-slam": {
        const col = moveSlug === "zen-headbutt" ? 0xe879f9 : moveSlug === "iron-head" ? 0xcbd5e1 : moveSlug === "facade" ? 0xf97316 : 0xf8fafc;
        const load = 260;
        spawnLoadCharge(start, fromPos, col, "quick", load);
        schedule(load, () => {
          const ram = new THREE.Mesh(
            new THREE.SphereGeometry(0.46, 28, 20),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
          );
          ram.position.copy(start);
          addItem({ type: "spinTravel", mesh: ram, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.22, spinY: 14 });
          schedule(220, () => {
            spawnFlash(end, 0xffffff, 0.65, 0.28);
            spawnRing(end, col, 0.22, 0.48, 0.38, false, 3.6);
            spawnSparks(end, col, 20, 5.0, 5, 0.075, 0.45);
            shake(moveSlug === "double-edge" || moveSlug === "body-slam" ? 0.38 : 0.28, 0.36);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "spectral-thief":
      case "phantom-force":
      case "last-respects":
      case "payback": {
        const col = moveSlug === "payback" ? 0x64748b : 0x7c3aed;
        const load = moveSlug === "phantom-force" ? 500 : 320;
        spawnLoadCharge(start, fromPos, col, "spiral", load);
        schedule(load, () => {
          const count = moveSlug === "last-respects" ? 14 : 6;
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2;
            const ghostStart = end.clone().add(new THREE.Vector3(Math.cos(ang) * 1.6, 0.5 + (i % 3) * 0.45, Math.sin(ang) * 1.6));
            spawnSpritePuff(ghostStart, end, i % 2 === 0 ? 0xa855f7 : 0x1e1b4b, 0.34, 0.14, 0.36, i * 0.035);
          }
          schedule(moveSlug === "last-respects" ? 420 : 240, () => {
            spawnBladeSlash(end, 0xc084fc, 0.45, 1.45, 0.38);
            spawnFlash(end, 0xa855f7, 0.6, 0.3);
            spawnSparks(end, 0xd8b4fe, 20, 4.6, 3, 0.075, 0.48);
            shake(0.32, 0.36);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "tachyon-cutter": {
        const load = 280;
        spawnLoadCharge(start, fromPos, 0x38bdf8, "blades", load);
        schedule(load, () => {
          for (let i = 0; i < 2; i++) {
            schedule(i * 150, () => {
              spawnBladeSlash(end, i === 0 ? 0x7dd3fc : 0xffffff, i === 0 ? 0.55 : -0.55, 1.5, 0.34);
              spawnRing(start.clone().lerp(end, 0.5), 0x38bdf8, 0.18, 0.34, 0.28, false, 3.2);
              shake(0.24, 0.2);
            });
          }
          schedule(360, () => {
            spawnSparks(end, 0xbae6fd, 22, 5.0, 4, 0.07, 0.46);
            if (onHit) onHit();
          });
        });
        break;
      }

      case "ruination": {
        const load = 480;
        spawnLoadCharge(start, fromPos, 0x475569, "ground", load);
        schedule(load, () => {
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(1.15, 0.85, 6.2, 36, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          pillar.position.set(toPos.x, 2.9, toPos.z);
          addItem({ type: "fade", mesh: pillar, life: 0, maxLife: 0.65 });
          spawnRing(new THREE.Vector3(toPos.x, 0.2, toPos.z), 0x94a3b8, 0.35, 0.75, 0.55, true, 4.8);
          spawnSparks(end, 0xcbd5e1, 24, 5.2, 6, 0.08, 0.54);
          shake(0.46, 0.52);
          schedule(240, () => { if (onHit) onHit(); });
        });
        break;
      }

      case "play-rough": {
        const load = 260;
        spawnLoadCharge(start, fromPos, 0xf9a8d4, "quick", load);
        schedule(load, () => {
          for (let i = 0; i < 6; i++) {
            schedule(i * 70, () => {
              const p = end.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.8, 0));
              spawnFlash(p, i % 2 === 0 ? 0xf9a8d4 : 0xffffff, 0.28, 0.2);
              spawnRing(p, 0xf472b6, 0.1, 0.24, 0.24, false, 2.2);
              shake(0.18, 0.12);
            });
          }
          schedule(440, () => {
            spawnSparks(end, 0xf9a8d4, 18, 4.4, 3.5, 0.07, 0.44);
            if (onHit) onHit();
          });
        });
        break;
      }

      // ── TYPE & CLASS-AWARE FALLBACK (still has Load -> Fire -> Impact!) ──
      default: {
        const isPhys = meta.damageClass === "physical";
        const loadStyle = isPhys ? "blades" : "orb";
        const load = isPhys ? 260 : 420;
        spawnLoadCharge(start, fromPos, fallbackColorHex, loadStyle, load);
        schedule(load, () => {
          if (isPhys) {
            spawnBladeSlash(end, fallbackColorHex, (Math.random() - 0.5) * 1.2, 1.35, 0.34);
          } else {
            const orb = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.36, 1),
              new THREE.MeshBasicMaterial({ color: fallbackColorHex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
            );
            orb.position.copy(start);
            addItem({ type: "spinTravel", mesh: orb, start: start.clone(), end: end.clone(), delay: 0, life: 0, maxLife: 0.32, spinY: 16 });
          }
          schedule(isPhys ? 160 : 320, () => {
            spawnFlash(end, 0xffffff, 0.5, 0.26);
            spawnRing(end, fallbackColorHex, 0.24, 0.5, 0.36, false, 3.2);
            spawnSparks(end, fallbackColorHex, 16, 4.4, 5, 0.07, 0.44);
            shake(0.24, 0.28);
            if (onHit) onHit();
          });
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
      } else if (it.type === "chargeGrow") {
        const s = 0.25 + p * (it.scaleEnd - 0.25);
        it.mesh.scale.setScalar(s);
        it.mesh.material.opacity = Math.sin(p * Math.PI * 0.85);
      } else if (it.type === "chargeShrink") {
        const s = it.scaleStart * (1 - p * 0.72);
        it.mesh.scale.setScalar(s);
        it.mesh.rotation.z += dt * 4;
        it.mesh.material.opacity = 1 - p * 0.3;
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
