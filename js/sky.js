'use strict';
// Day/night cycle: sun, moon, stars, clouds, sky colour and terrain daylight level.

function pixelCanvas(size, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  return tex;
}

class Sky {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    const sunTex = pixelCanvas(16, (g) => {
      g.fillStyle = 'rgba(255,220,120,0.35)'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#ffe88a'; g.fillRect(3, 3, 10, 10);
      g.fillStyle = '#fff8d8'; g.fillRect(5, 5, 6, 6);
    });
    const moonTex = pixelCanvas(16, (g) => {
      g.fillStyle = '#d8dce8'; g.fillRect(3, 3, 10, 10);
      g.fillStyle = '#aeb3c4'; g.fillRect(5, 5, 2, 2); g.fillRect(9, 8, 3, 2); g.fillRect(6, 10, 2, 1);
    });
    const mk = (tex, size) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
      m.renderOrder = -2;
      this.group.add(m);
      return m;
    };
    this.sun = mk(sunTex, 60);
    this.moon = mk(moonTex, 40);

    // Stars
    const starPos = [];
    const rng = mulberry32(1234);
    for (let i = 0; i < 900; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      starPos.push(Math.cos(a) * r * 450, u * 450, Math.sin(a) * r * 450);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.renderOrder = -3;
    this.group.add(this.stars);

    // Blocky clouds on a big plane that follows the camera; the texture offset keeps them fixed in the world
    const cloudTex = pixelCanvas(64, (g, n) => {
      const noise = new SimplexNoise(mulberry32(99));
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        // tileable noise: sample a torus
        const ax = x / n * Math.PI * 2, ay = y / n * Math.PI * 2;
        const v = noise.noise3D(Math.cos(ax) * 2.2, Math.sin(ax) * 2.2 + Math.cos(ay) * 2.2, Math.sin(ay) * 2.2);
        if (v > 0.28) { g.fillStyle = '#ffffff'; g.fillRect(x, y, 1, 1); }
      }
    });
    cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
    this.cloudSize = 1400;
    this.cloudScale = 12 * 64; // blocks covered by one texture repeat
    cloudTex.repeat.set(this.cloudSize / this.cloudScale, this.cloudSize / this.cloudScale);
    this.cloudMat = new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.8, fog: false, depthWrite: false, side: THREE.DoubleSide });
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(this.cloudSize, this.cloudSize), this.cloudMat);
    this.clouds.rotation.x = -Math.PI / 2;
    this.clouds.renderOrder = 2;
    scene.add(this.clouds);
    this.cloudTex = cloudTex;
    this.cloudDrift = 0;

    // Aurora: soft ribbons of green and violet light in the night sky
    this.auroraMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, strength: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float time; uniform float strength; varying vec2 vUv;
        void main(){
          float wave = 0.55 + 0.45 * sin(vUv.x * 22.0 + time * 0.6) * sin(vUv.x * 7.0 - time * 0.35);
          float a = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.6) * wave * strength;
          vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(0.35, 1.0, vUv.y));
          gl_FragColor = vec4(col * a, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.aurora = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const geo = new THREE.PlaneGeometry(700, 130, 80, 1);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) / 90 + k * 2) * 60);
      const m = new THREE.Mesh(geo, this.auroraMat);
      m.position.set((k - 1) * 120, 230 + k * 25, -330 + k * 60);
      m.rotation.x = 0.35;
      m.renderOrder = -1;
      this.aurora.add(m);
    }
    this.group.add(this.aurora);

    this.skyColor = new THREE.Color();
    this.daylight = 1;
  }

  // time: 0..1 where 0.25 = sunrise, 0.5 = noon, 0.75 = sunset, 0 = midnight
  update(camPos, time, dt, opts = {}) {
    this.group.position.copy(camPos);
    const a = (time - 0.25) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.25).normalize();
    const sunH = dir.y;

    this.sun.position.copy(dir).multiplyScalar(400);
    this.sun.lookAt(camPos);
    this.moon.position.copy(dir).multiplyScalar(-400);
    this.moon.lookAt(camPos);
    this.stars.rotation.z = a;
    this.starMat.opacity = 1 - smoothstep(-0.25, 0.1, sunH);
    this.stars.visible = this.starMat.opacity > 0.01;

    const day = [0.53, 0.75, 1.0], night = [0.03, 0.04, 0.10], dusk = [0.94, 0.55, 0.32];
    const df = smoothstep(-0.2, 0.3, sunH);
    let c = [night[0] + (day[0] - night[0]) * df, night[1] + (day[1] - night[1]) * df, night[2] + (day[2] - night[2]) * df];
    const sf = Math.max(0, 1 - Math.abs(sunH) / 0.25) * 0.55;
    c = [c[0] + (dusk[0] - c[0]) * sf, c[1] + (dusk[1] - c[1]) * sf, c[2] + (dusk[2] - c[2]) * sf];
    const tnt = opts.tint || [1, 1, 1];
    this.skyColor.setRGB(c[0] * tnt[0], c[1] * tnt[1], c[2] * tnt[2]);
    this.daylight = 0.16 + 0.84 * smoothstep(-0.15, 0.25, sunH);
    const nightF = 1 - smoothstep(-0.2, 0.05, sunH);
    this.auroraMat.uniforms.time.value += dt;
    this.auroraMat.uniforms.strength.value = opts.aurora ? nightF * 0.85 : 0;
    this.aurora.visible = !!opts.aurora && nightF > 0.01;

    // Clouds
    this.cloudDrift += dt * 1.2;
    this.clouds.position.set(camPos.x, 150, camPos.z);
    this.cloudTex.offset.set((camPos.x + this.cloudDrift) / this.cloudScale, -camPos.z / this.cloudScale);
    const cb = 0.25 + 0.75 * this.daylight;
    this.cloudMat.color.setRGB(cb, cb, cb * (0.95 + 0.05 * df));
  }
}
