'use strict';
// Quest list: goals with rewards. Progress is counted as you play and saved with the world.
//
// progress() returns how much is done so far. Rewards are given automatically:
//   food:   [[food key, count], ...]   goes in the lunchbox
//   blocks: [[block key, count], ...]  goes in the backpack

const MAIN_REALMS = ['northpole', 'journey', 'newyork'];

const QUESTS = [
  { id: 'walk', icon: '🥾', name: 'Fresh Tracks', desc: 'Walk 250 blocks.', goal: 250,
    progress: s => s.walked, food: [['cookie', 2]] },
  { id: 'talk', icon: '💬', name: 'Making Friends', desc: 'Talk to 5 different characters (R).', goal: 5,
    progress: s => s.talked.length, food: [['milk', 2], ['candy', 2]] },
  { id: 'mine', icon: '⛏️', name: 'Dig In', desc: 'Mine 25 blocks (hold left click).', goal: 25,
    progress: s => s.mined, blocks: [['lamp', 8]] },
  { id: 'build', icon: '🧱', name: 'Master Builder', desc: 'Place 40 blocks (right click).', goal: 40,
    progress: s => s.placed, blocks: [['xmas_lights', 24], ['star', 1]] },
  { id: 'sleep', icon: '🛏️', name: 'Sweet Dreams', desc: 'Sleep in a bed.', goal: 1,
    progress: s => s.slept, food: [['cookie', 1], ['milk', 1]] },
  { id: 'realms', icon: '🌀', name: 'Portal Hopper', desc: 'Visit all 3 main realms.', goal: MAIN_REALMS.length,
    progress: s => s.visited.filter(r => MAIN_REALMS.includes(r)).length, blocks: [['peppermint', 20], ['blue_ice', 20]] },
  { id: 'skate', icon: '⛸️', name: 'Ice Breaker', desc: 'Skate 150 blocks on any ice.', goal: 150,
    progress: s => s.skated, blocks: [['rink_ice', 32]] },
  { id: 'fast', icon: '💨', name: 'Blade Runner-Up', desc: 'Reach skating speed 8 (hold Shift on the ice).', goal: 8,
    progress: s => s.topSkate, food: [['chocolate', 3]] },
  { id: 'tricks', icon: '🤸', name: 'Show Off', desc: 'Land 8 tricks on the ice (G).', goal: 8,
    progress: s => s.tricks, food: [['candy_cane', 3]] },
  { id: 'combo', icon: '🌟', name: 'Center Ice Star', desc: 'Score 800 points in one trick combo.', goal: 800,
    progress: s => s.bestCombo, blocks: [['star', 3], ['gold_block', 8]] },
  { id: 'sled', icon: '🛷', name: 'Sugar Rush Hour', desc: 'Finish the sled run on the Journey.', goal: 1,
    progress: s => s.sledRuns, food: [['cookie', 2]] },
  { id: 'sledfast', icon: '⏱️', name: 'Downhill Dynamo', desc: 'Finish the sled run in 18 seconds or less.', goal: 1,
    progress: s => (s.sledBest > 0 && s.sledBest <= 18 ? 1 : 0), blocks: [['candy_cane_block', 32]] },
  { id: 'heist', icon: '🦝', name: 'Caught Sticky-Handed', desc: "Win Pepper's candy heist on Level 3.", goal: 1,
    progress: s => s.heists, food: [['candy_cane', 3]] },
  { id: 'hop', icon: '🍬', name: 'Wobble Walker', desc: 'Cross all the gumdrops without flying.', goal: 1,
    progress: s => s.hops, blocks: [['gumdrop_red', 12], ['gumdrop_green', 12], ['gumdrop_purple', 12]] },
  { id: 'dash', icon: '🪙', name: 'Fare Dodger', desc: 'Finish a tunnel dash with 8 or more coins.', goal: 8,
    progress: s => s.dashBest, blocks: [['taxi_yellow', 16], ['taxi_checker', 4]] },
  { id: 'flies', icon: '✨', name: 'Night Lights', desc: 'Catch 10 fireflies on the Journey at night.', goal: 10,
    progress: s => s.fireflies, blocks: [['lamp', 12]] },
  { id: 'race', icon: '🦌', name: 'Sky High', desc: 'Finish the reindeer race at the North Pole.', goal: 1,
    progress: s => s.raceRuns, food: [['cookie', 3]] },
  { id: 'racefast', icon: '⏱️', name: 'Hooves of Lightning', desc: 'Finish the reindeer race in 36 seconds or less.', goal: 1,
    progress: s => (s.raceBest > 0 && s.raceBest <= 36 ? 1 : 0), blocks: [['star', 4]] },
  { id: 'snowman', icon: '⛄', name: 'Frosty Fashion', desc: 'Build 2 snowmen at the North Pole.', goal: 2,
    progress: s => s.snowmenBuilt, blocks: [['packed_snow', 32], ['snow_bricks', 32]] },
  { id: 'fish', icon: '🎣', name: 'Gone Fishing', desc: 'Catch 5 different kinds of fish through the ice.', goal: 5,
    progress: s => s.fishKinds.length, food: [['cocoa_marsh', 1]] },
  { id: 'nightfish', icon: '🌙', name: 'Midnight Snack', desc: 'Catch a fish that only bites at night.', goal: 1,
    progress: s => s.fishKinds.filter(id => FISH.some(f => f.id === id && f.night)).length, blocks: [['crystal_block', 8]] },
  { id: 'cook', icon: '🍝', name: 'Extra Everything', desc: 'Cook a meal with at least 4 toppings.', goal: 1,
    progress: s => s.cooked, food: [['syrup', 2]] },
  { id: 'mail', icon: '📬', name: 'Special Delivery', desc: 'Sort 10 letters in the mailroom.', goal: 10,
    progress: () => G.mail.sorted, food: [['pretzel', 2], ['hotdog', 2]] },
  { id: 'find10', icon: '🎁', name: 'Treasure Seeker', desc: 'Find 10 hidden treasures.', goal: 10,
    progress: () => G.collected.size, blocks: [['gift_red', 8], ['gift_green', 8], ['gift_blue', 8]] },
  { id: 'find20', icon: '🏆', name: 'Treasure Expert', desc: 'Find 20 hidden treasures.', goal: 20,
    progress: () => G.collected.size, blocks: [['gold_block', 32]] },
];

function rewardText(q) {
  return [
    ...(q.food || []).map(([k, n]) => `${FOODS[k].emoji} ${FOODS[k].name} ×${n}`),
    ...(q.blocks || []).map(([k, n]) => `🧱 ${BLOCKS[B[k]].name} ×${n}`),
  ].join(', ');
}

const Quests = {
  stats: null, done: new Set(), tracked: null, timer: 0, bannerT: 0, last: null,

  init(payload) {
    const q = (payload && payload.quests) || {};
    const s = q.stats || {};
    const num = v => (Number.isFinite(v) && v > 0 ? v : 0);
    const list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
    this.stats = {
      walked: num(s.walked), skated: num(s.skated), topSkate: num(s.topSkate), mined: num(s.mined), placed: num(s.placed),
      slept: num(s.slept), cooked: num(s.cooked), tricks: num(s.tricks), bestCombo: num(s.bestCombo),
      sledRuns: num(s.sledRuns), sledBest: num(s.sledBest), heists: num(s.heists), pet: num(s.pet) ? 1 : 0,
      hops: num(s.hops), dashRuns: num(s.dashRuns), dashBest: num(s.dashBest), fireflies: num(s.fireflies), coins: Math.floor(num(s.coins)),
      raceRuns: num(s.raceRuns), raceBest: num(s.raceBest), fishCaught: num(s.fishCaught), snowmenBuilt: Math.floor(num(s.snowmenBuilt)),
      fishKinds: list(s.fishKinds).filter(id => FISH.some(f => f.id === id)), snowmen: list(s.snowmen).slice(0, SNOW_SLOTS), owned: list(s.owned),
      talked: list(s.talked), visited: list(s.visited),
    };
    this.done = new Set(list(q.done).filter(id => QUESTS.some(x => x.id === id)));
    this.tracked = QUESTS.some(x => x.id === q.tracked) ? q.tracked : null;
    this.timer = 2; this.bannerT = 0; this.last = null;
    $('#questDone').classList.remove('show');
    this.renderHud();
  },

  save() { return { stats: this.stats, done: [...this.done], tracked: this.tracked }; },

  add(stat, n = 1) { this.stats[stat] += n; },
  addUnique(stat, value) { if (!this.stats[stat].includes(value)) this.stats[stat].push(value); },

  current() {
    return QUESTS.find(q => q.id === this.tracked && !this.done.has(q.id)) || QUESTS.find(q => !this.done.has(q.id)) || null;
  },

  // Called every frame while playing
  update(dt) {
    const p = G.player, pos = p.pos, L = this.last;
    if (L && p.onGround && !p.flying && !p.inWater && !p.drive) {
      const d = Math.hypot(pos.x - L.x, pos.z - L.z);
      if (d < 3) { // a bigger jump than this is a portal or door, not movement
        this.stats[p.skating ? 'skated' : 'walked'] += d;
        // Use real distance covered, so pushing against a wall doesn't count as speed
        if (p.skating && dt > 0.004) this.stats.topSkate = Math.max(this.stats.topSkate, Math.min(d / dt, Math.hypot(p.vel.x, p.vel.z)));
      }
    }
    this.last = { x: pos.x, z: pos.z };

    const hud = $('#skateHud');
    hud.classList.toggle('hidden', !p.skating || Adventure.busy());
    if (p.skating) hud.textContent = `⛸️ Speed ${Math.hypot(p.vel.x, p.vel.z).toFixed(1)}  ·  ${Math.floor(this.stats.skated)} blocks skated  ·  G: trick`;

    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) $('#questDone').classList.remove('show');
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.4;
    // Finish one at a time, so every reward gets its own banner
    if (this.bannerT <= 0) {
      const q = QUESTS.find(x => !this.done.has(x.id) && x.progress(this.stats) >= x.goal);
      if (q) this.complete(q);
    }
    this.renderHud();
  },

  complete(q) {
    if (this.done.has(q.id)) return;
    this.done.add(q.id);
    if (this.tracked === q.id) this.tracked = null;
    for (const [k, n] of q.food || []) addFood(k, n);
    for (const [k, n] of q.blocks || []) addToBackpack(B[k], n);
    const el = $('#questDone');
    el.textContent = `${q.icon} Quest complete: ${q.name}!\nReward: ${rewardText(q)}`;
    el.classList.add('show');
    this.bannerT = 4.5;
    Sound.play('quest');
    saveWorld(true);
  },

  renderHud() {
    const coins = `🪙 ${this.stats.coins}`, wallet = $('#coinHud');
    if (wallet.textContent !== coins) wallet.textContent = coins;
    const q = this.current();
    const text = q
      ? `${q.icon} ${q.name} (${Math.min(q.goal, Math.floor(q.progress(this.stats)))}/${q.goal})\n${q.desc}`
      : '🏅 All quests complete!';
    const el = $('#questText');
    if (el.textContent !== text) el.textContent = text;
  },

  render() {
    $('#questTitle').textContent = `📜 Quests: ${this.done.size} of ${QUESTS.length} complete`;
    const box = $('#questList'), cur = this.current();
    box.innerHTML = '';
    for (const q of QUESTS) {
      const done = this.done.has(q.id);
      const n = done ? q.goal : Math.min(q.goal, Math.floor(q.progress(this.stats)));
      const row = document.createElement('div');
      row.className = 'quest' + (done ? ' done' : '');
      const info = document.createElement('div');
      info.className = 'qinfo';
      const line = (cls, text) => { const d = document.createElement('div'); d.className = cls; d.textContent = text; info.appendChild(d); };
      line('qname', `${done ? '✅' : q.icon} ${q.name}`);
      line('qdesc', q.desc);
      line('qreward', `Reward: ${rewardText(q)}`);
      const bar = document.createElement('div'), fill = document.createElement('div');
      bar.className = 'qbar';
      fill.style.width = (n / q.goal) * 100 + '%';
      bar.appendChild(fill);
      info.appendChild(bar);
      const side = document.createElement('div');
      side.className = 'qside';
      const count = document.createElement('div');
      count.textContent = `${n} / ${q.goal}`;
      side.appendChild(count);
      if (!done) {
        const b = document.createElement('button');
        b.textContent = q === cur ? '★ Tracking' : 'Track';
        if (q === cur) b.className = 'primary';
        b.onclick = () => { this.tracked = q.id; this.render(); this.renderHud(); saveWorld(true); };
        side.appendChild(b);
      }
      row.append(info, side);
      box.appendChild(row);
    }
  },
};
