'use strict';
// Ice skating tricks. G does a trick; the direction you hold (and whether you're in the air) picks which one.
// Doing different tricks in a row builds a combo. Landing in the middle of an air trick loses it.

const TRICKS = {
  // On the ice
  spin:     { name: 'Top Spin', time: 1.0, points: 50, yaw: 3, arms: 3.0 },
  star:     { name: 'Star Glide', time: 1.1, points: 60, lean: 0.45, arms: 1.5, backLeg: 1.2 },
  backward: { name: 'Backward Glide', time: 1.2, points: 60, reverse: true, arms: 1.1 },
  twirlL:   { name: 'Left Twirl', time: 0.7, points: 40, yaw: 1, arms: 1.5 },
  twirlR:   { name: 'Right Twirl', time: 0.7, points: 40, yaw: -1, arms: 1.5 },
  // In the air
  twist:    { name: 'Double Twist', time: 0.45, points: 100, air: true, yaw: 2, arms: 0.3 },
  front:    { name: 'Front Flip', time: 0.45, points: 150, air: true, flip: 1, arms: 0.6 },
  back:     { name: 'Backflip', time: 0.45, points: 150, air: true, flip: -1, arms: 0.6 },
  rollL:    { name: 'Left Barrel Roll', time: 0.45, points: 130, air: true, roll: 1, arms: 0.4 },
  rollR:    { name: 'Right Barrel Roll', time: 0.45, points: 130, air: true, roll: -1, arms: 0.4 },
};
const COMBO_TIME = 2.5;  // seconds you have to start the next trick
const COMBO_MAX = 5;

// An original skater: teal beanie with a pom-pom, orange scarf and silver-bladed skates.
// The model hangs from a pivot at its middle, so flips and rolls turn around the body.
function buildSkater(scene) {
  const model = buildNPCModel({ kind: 'human', look: { shirt: 'blue', hair: 'black', height: 1.75 } });
  const { root, parts } = model;
  const teal = npcMat(0x1fa7a0), orange = npcMat(0xf28c38), boot = npcMat(0xf4f4f4), blade = npcMat(0xaab4c0);
  npcBox(0.56, 0.16, 0.56, orange, 0, 1.96, 0, root);
  npcBox(0.54, 0.2, 0.54, teal, 0, 2.12, 0, root);
  npcBox(0.18, 0.18, 0.18, boot, 0, 2.3, 0, root);
  npcBox(0.6, 0.12, 0.4, orange, 0, 1.44, 0, root);
  npcBox(0.14, 0.42, 0.06, orange, 0.16, 1.22, 0.2, root);
  for (const leg of [parts.legL, parts.legR]) {
    npcBox(0.29, 0.2, 0.36, boot, 0, -0.66, 0.03, leg);
    npcBox(0.06, 0.06, 0.48, blade, 0, -0.78, 0.04, leg);
  }
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YXZ';
  root.position.y = -SKATER_MID;
  pivot.add(root);
  pivot.visible = false;
  scene.add(pivot);
  return { pivot, parts };
}
const SKATER_MID = 0.9;

const Tricks = {
  active: null, t: 0, hold: 0,
  combo: { points: 0, kinds: [], time: 0 },
  hudT: 0,

  reset() {
    this.active = null; this.t = 0; this.hold = 0; this.hudT = 0;
    this.combo = { points: 0, kinds: [], time: 0 };
    $('#trickHud').classList.add('hidden');
  },

  // First person switches to third person during a trick, so you can see it
  showing() { return !!this.active || this.hold > 0; },

  choose() {
    const k = G.keys, air = !G.player.onGround;
    if (k.KeyW || k.ArrowUp) return air ? 'front' : 'star';
    if (k.KeyS || k.ArrowDown) return air ? 'back' : 'backward';
    if (k.KeyA) return air ? 'rollL' : 'twirlL';
    if (k.KeyD) return air ? 'rollR' : 'twirlR';
    return air ? 'twist' : 'spin';
  },

  start() {
    if (Adventure.busy()) return;
    if (!G.player.skating) { toast('⛸️ Get on some ice, then press G to do a trick', 1800); return; }
    if (this.active) return;
    this.active = this.choose();
    this.t = 0;
    Sound.play('trick');
  },

  land() {
    const id = this.active, d = TRICKS[id], c = this.combo;
    this.active = null;
    this.hold = 0.7;
    const repeat = c.kinds.includes(id);
    if (!repeat) c.kinds.push(id);
    const mult = Math.min(COMBO_MAX, c.kinds.length);
    const pts = Math.round((repeat ? d.points / 2 : d.points) * mult);
    c.points += pts;
    c.time = COMBO_TIME;
    Quests.add('tricks');
    Quests.stats.bestCombo = Math.max(Quests.stats.bestCombo, c.points);
    this.showHud(`${d.name}! +${pts}${repeat ? ' (repeat)' : ''}\nCombo ${c.points} points · ×${mult}`, COMBO_TIME);
    Sound.play('land');
  },

  wobble() {
    const lost = this.combo.points;
    this.active = null;
    this.hold = 0.7;
    this.combo = { points: 0, kinds: [], time: 0 };
    G.player.vel.x *= 0.4; G.player.vel.z *= 0.4;
    this.showHud(`Wobble! Start air tricks earlier in the jump${lost ? `\nCombo lost (${lost} points)` : ''}`, 2);
    Sound.play('wobble');
  },

  endCombo() {
    const c = this.combo;
    if (c.kinds.length > 1) this.showHud(`⭐ Combo finished: ${c.points} points!\nYour best: ${Quests.stats.bestCombo}`, 2.5);
    this.combo = { points: 0, kinds: [], time: 0 };
  },

  showHud(text, seconds) {
    const el = $('#trickHud');
    el.textContent = text;
    el.classList.remove('hidden');
    this.hudT = seconds;
  },

  // Called every frame while playing, after the player has moved
  update(dt) {
    const p = G.player;
    if (this.active) {
      const d = TRICKS[this.active];
      this.t += dt;
      if (!p.skating) this.active = null; // left the ice, took off flying or fell in water
      else if (this.t >= d.time) this.land();
      else if (d.air && p.onGround) {
        if (this.t >= d.time * 0.8) this.land(); // close enough!
        else this.wobble();
      }
    } else {
      if (this.hold > 0) this.hold -= dt;
      if (this.combo.time > 0) {
        this.combo.time -= dt;
        if (this.combo.time <= 0 || !p.skating) this.endCombo();
      }
    }
    if (this.hudT > 0) {
      this.hudT -= dt;
      if (this.hudT <= 0) $('#trickHud').classList.add('hidden');
    }
  },

  // Pose the skater model. `stride` is the normal skating leg swing.
  pose(skater, stride) {
    const p = G.player, { pivot, parts } = skater;
    pivot.position.set(p.pos.x, p.pos.y + SKATER_MID, p.pos.z);
    let yaw = p.yaw + Math.PI, flip = 0, roll = 0, arms = 0.35, env = 1;
    let legL = stride, legR = -stride;
    const d = this.active && TRICKS[this.active];
    if (d) {
      const t = Math.min(1, this.t / d.time), turn = t * t * (3 - 2 * t) * Math.PI * 2;
      env = Math.min(1, t * 5, (1 - t) * 5); // ease in and out of the pose
      yaw += turn * (d.yaw || 0) + (d.reverse ? Math.PI * env : 0);
      flip = turn * (d.flip || 0) + (d.lean || 0) * env;
      roll = turn * (d.roll || 0);
      arms += (d.arms - arms) * env;
      legL = d.lean ? -d.lean * env : stride * (1 - env);
      legR = d.backLeg ? d.backLeg * env : -stride * (1 - env);
    }
    pivot.rotation.set(flip, yaw, roll);
    parts.legL.rotation.set(legL, 0, 0); parts.legR.rotation.set(legR, 0, 0); // also clears the sideways tilt from riding
    parts.armL.rotation.set(-stride * 0.6 * (d ? 1 - env : 1), 0, -arms);
    parts.armR.rotation.set(stride * 0.6 * (d ? 1 - env : 1), 0, arms);
  },
};
