'use strict';
// First-person player: walking, sprinting, jumping, swimming, flying, AABB collision.

const PW = 0.3;     // half width
const PH = 1.8;     // height
const EYE = 1.62;   // eye height

class Player {
  constructor() {
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.onGround = false;
    this.flying = false;
    this.inWater = false;
    this.sprinting = false;
    this.speedMul = 1;  // sugar rush / tiredness
    this.tired = false;
    this.skating = false; // gliding on ice
    // When set, an activity controls horizontal movement instead of walking.
    // It can return 'air' to control height too (flying a reindeer) or 'still' to turn off jumping (fishing).
    this.drive = null;
  }

  eye() { return new THREE.Vector3(this.pos.x, this.pos.y + EYE, this.pos.z); }

  lookDir() {
    const cp = Math.cos(this.pitch);
    return new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  collides(world) {
    const p = this.pos;
    const x0 = Math.floor(p.x - PW), x1 = Math.floor(p.x + PW);
    const y0 = Math.floor(p.y), y1 = Math.floor(p.y + PH);
    const z0 = Math.floor(p.z - PW), z1 = Math.floor(p.z + PW);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++)
      if (SOLID[world.getBlock(x, y, z)]) return true;
    return false;
  }

  // Does the player's box overlap the unit block at (bx, by, bz)?
  intersectsBlock(bx, by, bz) {
    const p = this.pos;
    return p.x + PW > bx && p.x - PW < bx + 1 && p.y + PH > by && p.y < by + 1 && p.z + PW > bz && p.z - PW < bz + 1;
  }

  moveAxis(world, axis, d) {
    if (d === 0) return false;
    const p = this.pos, E = 0.001;
    if (axis === 0) p.x += d; else if (axis === 1) p.y += d; else p.z += d;
    if (!this.collides(world)) return false;
    if (axis === 0) {
      p.x = d > 0 ? Math.floor(p.x + PW) - PW - E : Math.floor(p.x - PW) + 1 + PW + E;
      this.vel.x = 0;
    } else if (axis === 1) {
      if (d > 0) p.y = Math.floor(p.y + PH) - PH - E;
      else { p.y = Math.floor(p.y) + 1; this.onGround = true; }
      this.vel.y = 0;
    } else {
      p.z = d > 0 ? Math.floor(p.z + PW) - PW - E : Math.floor(p.z - PW) + 1 + PW + E;
      this.vel.z = 0;
    }
    return true;
  }

  // The solid block under the player's feet (0 if there isn't one)
  groundBlock(world) {
    const p = this.pos, y = Math.floor(p.y - 0.05);
    const mid = world.getBlock(Math.floor(p.x), y, Math.floor(p.z));
    if (SOLID[mid]) return mid;
    for (const ox of [-PW, PW]) for (const oz of [-PW, PW]) {
      const id = world.getBlock(Math.floor(p.x + ox), y, Math.floor(p.z + oz));
      if (SOLID[id]) return id;
    }
    return 0;
  }

  update(dt, input, world) {
    const p = this.pos, v = this.vel;
    const fx = Math.floor(p.x), fz = Math.floor(p.z);
    this.inWater = !!(LIQUID[world.getBlock(fx, Math.floor(p.y + 0.4), fz)] || LIQUID[world.getBlock(fx, Math.floor(p.y + 1.2), fz)]);

    // Desired horizontal direction from WASD, relative to where we're looking
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = -sin * input.fwd + cos * input.strafe;
    let wz = -cos * input.fwd - sin * input.strafe;
    const len = Math.hypot(wx, wz);
    if (len > 0) { wx /= len; wz /= len; }

    this.sprinting = input.sprint && input.fwd > 0 && !this.flying && !this.inWater && !this.tired;
    // On ice you build up speed slowly and keep gliding; a jump from the ice keeps its momentum
    if (this.flying || this.inWater) this.skating = false;
    else if (PORTAL[world.getBlock(fx, Math.floor(p.y + 0.5), fz)]) this.skating = false; // don't slide out of a portal
    else if (this.onGround) this.skating = !!SLIPPERY[this.groundBlock(world)];
    let speed = (this.flying ? 11 : this.inWater ? 2.6 : this.skating ? (this.sprinting ? 9.5 : 7) : this.sprinting ? 6.2 : 4.3) * this.speedMul;
    const accel = this.skating ? (!this.onGround ? 0.2 : len > 0 ? 1.5 : 0.45) : (this.onGround || this.flying || this.inWater) ? 14 : 3.5;
    const k = Math.min(1, accel * dt);
    const driven = this.drive ? this.drive(v, dt, input) : null;
    if (!this.drive) {
      v.x += (wx * speed - v.x) * k;
      v.z += (wz * speed - v.z) * k;
    }

    if (driven === 'air') {
      // drive() already set v.y
    } else if (this.flying) {
      const target = ((input.jump ? 1 : 0) - (input.sneak ? 1 : 0)) * 9;
      v.y += (target - v.y) * Math.min(1, 10 * dt);
    } else if (this.inWater) {
      v.y -= 9 * dt;
      if (input.jump) v.y += 24 * dt;
      v.y = Math.max(-3.5, Math.min(4, v.y));
    } else {
      v.y -= 27 * dt;
      if (v.y < -55) v.y = -55;
      if (input.jump && this.onGround && driven !== 'still') v.y = 8.6;
    }

    // Integrate in small steps so fast motion never tunnels through blocks
    const maxV = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    const steps = Math.max(1, Math.ceil(maxV * dt / 0.4));
    const sdt = dt / steps;
    this.onGround = false;
    let hitWall = false;
    for (let s = 0; s < steps; s++) {
      this.moveAxis(world, 1, v.y * sdt);
      if (this.moveAxis(world, 0, v.x * sdt)) hitWall = true;
      if (this.moveAxis(world, 2, v.z * sdt)) hitWall = true;
    }
    // Flying down onto the ground lands you, so walking follows the terrain again
    if (this.flying && this.onGround && (input.sneak || v.y < -1)) this.flying = false;
    // Let swimmers climb out onto a ledge
    if (this.inWater && input.jump && hitWall) v.y = 6.5;
  }
}
