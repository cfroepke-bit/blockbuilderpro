'use strict';
// Buddy's everyday life: talking with characters, eating from his lunchbox, energy, and sleeping in beds.

// ---------- Food ----------

const FOODS = {
  candy:      { emoji: '🍬', name: 'Candy', energy: 10, rush: 10 },
  candy_cane: { emoji: '🍭', name: 'Candy Cane', energy: 15, rush: 12 },
  candy_corn: { emoji: '🌽', name: 'Candy Corn', energy: 12, rush: 10 },
  chocolate:  { emoji: '🍫', name: 'Chocolate', energy: 15, rush: 8 },
  snowcone:   { emoji: '🍧', name: 'Snow Cone', energy: 10, rush: 0 },
  syrup:      { emoji: '🍯', name: 'Maple Syrup', energy: 20, rush: 20, msg: 'Buddy drinks the whole bottle of maple syrup. Glug glug glug!' },
  cocoa:      { emoji: '☕', name: 'Hot Cocoa', energy: 30, rush: 15, msg: 'Warm, rich and chocolatey. Toasty all the way to your toes!' },
  cocoa_marsh: { emoji: '☕', name: 'Marshmallow Cocoa', energy: 45, rush: 25, msg: 'Hot cocoa under a fluffy mountain of marshmallows!' },
  cocoa_mint: { emoji: '☕', name: 'Peppermint Cocoa', energy: 60, rush: 40, msg: 'Hot cocoa with a peppermint swirl. Cozy AND zingy!' },
  milk:       { emoji: '🥛', name: 'Glass of Milk', energy: 20, rush: 0 },
  cookie:     { emoji: '🍪', name: 'Cookie', energy: 25, rush: 0 },
  pretzel:    { emoji: '🥨', name: 'Pretzel', energy: 30, rush: 0 },
  hotdog:     { emoji: '🌭', name: 'Hot Dog', energy: 35, rush: 0 },
  coffee:     { emoji: '☕', name: "World's Best Cup of Coffee", energy: 35, rush: 30, msg: "You did it! Congratulations! World's best cup of coffee! Great job, everybody!" },
  spaghetti:  { emoji: '🍝', name: 'Spaghetti with Syrup', energy: 60, rush: 20, msg: 'Spaghetti with maple syrup, candy, marshmallows and chocolate. The four main food groups!' },
  spaghetti_works: { emoji: '🍝', name: 'Spaghetti with Everything', energy: 100, rush: 60, msg: 'Spaghetti with ALL the toppings! Buddy is bouncing off the walls!' },
};
const FOOD_ORDER = Object.keys(FOODS);
const STARTER_FOOD = [['candy_cane', 3], ['cookie', 2], ['spaghetti', 1]];

function foodCount() { let n = 0; for (const c of G.food.values()) n += c; return n; }

function addFood(key, n = 1) {
  G.food.set(key, (G.food.get(key) || 0) + n);
  renderLunchButton();
}

function eatFood(key) {
  const f = FOODS[key], have = G.food.get(key) || 0;
  if (!f || have <= 0) return false;
  if (have === 1) G.food.delete(key); else G.food.set(key, have - 1);
  const before = G.energy;
  G.energy = Math.min(100, G.energy + f.energy);
  G.lowWarned = 0;
  if (f.rush) G.rush = Math.max(G.rush, f.rush);
  const gained = Math.round(G.energy - before);
  const extra = f.rush ? '  🍬 Sugar rush — Buddy runs faster!' : '';
  toast(`${f.emoji} ${f.msg || 'Yum! Buddy eats the ' + f.name + '.'}\n+${gained} energy${extra}`, 3200);
  renderLunchButton();
  return true;
}

// X key: eat something that fits how hungry Buddy is.
function eatSnack() {
  const have = FOOD_ORDER.filter(k => (G.food.get(k) || 0) > 0);
  if (!have.length) { toast('🍱 Your lunchbox is empty — ask people "Got anything to eat?" when you talk to them', 3000); return; }
  const room = 100 - G.energy;
  const fits = have.filter(k => FOODS[k].energy <= room + 5);
  const pick = fits.length ? fits.reduce((a, b) => (FOODS[b].energy > FOODS[a].energy ? b : a))
    : have.reduce((a, b) => (FOODS[b].energy < FOODS[a].energy ? b : a));
  eatFood(pick);
}

function renderLunchButton() {
  const b = $('#lunchBtn');
  if (b) b.querySelector('.cnt').textContent = foodCount();
}

function renderLunchbox() {
  const box = $('#bpFood');
  if (!box) return;
  box.innerHTML = '';
  const have = FOOD_ORDER.filter(k => (G.food.get(k) || 0) > 0);
  if (!have.length) {
    const e = document.createElement('div'); e.className = 'empty';
    e.textContent = 'Empty! Talk to people and ask "Got anything to eat?"';
    box.appendChild(e);
  }
  for (const k of have) {
    const f = FOODS[k];
    const b = document.createElement('button');
    b.className = 'food';
    b.title = `${f.name}: +${f.energy} energy${f.rush ? ', sugar rush' : ''} — click to eat`;
    b.innerHTML = `<span class="fe">${f.emoji}</span><span class="fn"></span><span class="fc">×${G.food.get(k)}</span>`;
    b.querySelector('.fn').textContent = f.name;
    b.onclick = () => { eatFood(k); renderLunchbox(); renderEnergy(); };
    box.appendChild(b);
  }
  const en = $('#bpEnergy');
  if (en) en.textContent = energyOn() ? `⚡ Energy ${Math.round(G.energy)} / 100` : '';
}

// ---------- Energy ----------

function energyOn() { return G.settings.energy !== false; }

function updateEnergy(dt) {
  if (G.rush > 0) G.rush = Math.max(0, G.rush - dt);
  const p = G.player;
  if (energyOn()) {
    const moving = Math.hypot(p.vel.x, p.vel.z) > 0.6;
    const rate = p.flying ? 0.08 : p.sprinting ? 0.22 : moving ? 0.1 : 0.025;
    G.energy = Math.max(0, G.energy - rate * dt);
    if (G.energy < 25 && G.lowWarned < 1) { G.lowWarned = 1; toast('😴 Buddy is getting tired and hungry. Eat a snack (X) or sleep in a bed.', 3500); }
    if (G.energy < 8 && G.lowWarned < 2) { G.lowWarned = 2; toast('🥱 Buddy is out of energy and can only walk slowly. Eat something (X) or sleep in a bed!', 4000); }
  }
  // Speed: sugar rush makes Buddy zippy, no energy makes him slow
  p.speedMul = G.rush > 0 ? 1.35 : (energyOn() && G.energy <= 0.5 ? 0.6 : 1);
  p.tired = energyOn() && G.energy <= 0.5;
  renderEnergy();
}

function renderEnergy() {
  const el = $('#energy');
  if (!el) return;
  el.classList.toggle('hidden', !energyOn());
  const pct = Math.round(G.energy);
  $('#energyFill').style.width = pct + '%';
  el.classList.toggle('low', pct < 25);
  $('#energyNum').textContent = pct;
  const r = $('#rush');
  r.classList.toggle('hidden', !(G.rush > 0));
  if (G.rush > 0) r.textContent = `🍬 Sugar rush ${Math.ceil(G.rush)}s`;
}

// ---------- Sleeping ----------

function sleepInBed() {
  if (G.state !== 'playing') return;
  G.state = 'sleeping';
  G.mouse.left = G.mouse.right = false;
  const fx = $('#sleepFx');
  const night = G.time < 0.24 || G.time > 0.74; // between sunset and sunrise
  $('#sleepText').textContent = night ? '💤 Buddy is sleeping… Zzz' : '💤 Buddy takes a cozy nap… Zzz';
  fx.classList.add('show');
  setTimeout(() => {
    if (night && Net.role !== 'guest') { // in a friend's world, only the host can change the time
      if (G.settings.timeMode === 'night') { G.settings.timeMode = 'cycle'; Storage.saveSettings(G.settings); $('#setTime').value = 'cycle'; }
      G.time = 0.27; // sunrise
      Net.sendTime();
    }
    G.energy = 100; G.lowWarned = 0;
    Quests.add('slept');
    renderEnergy();
  }, 1200);
  setTimeout(() => fx.classList.remove('show'), 2800);
  setTimeout(() => {
    if (G.state === 'sleeping') G.state = 'playing';
    toast(night && Net.role !== 'guest' ? '☀️ Good morning, Buddy! Energy is full again.' : '😊 Buddy feels refreshed. Energy is full again.', 2800);
    saveWorld(true);
  }, 3600);
}

// ---------- Talking ----------

const TALK_CHOICES = [
  { key: 'more', label: '💬 Tell me more!', buddy: null },
  { key: 'treasure', label: '🎁 Know where any treasure is?', buddy: 'Do you know where I can find any treasure?' },
  { key: 'food', label: '🍪 Got anything to eat?', buddy: "I'm sooo hungry. Got anything to eat?" },
  { key: 'xmas', label: '🎄 What do you love about Christmas?', buddy: 'What do you love most about Christmas?' },
  { key: 'bye', label: '👋 Bye!', buddy: null },
];

// Once you've won the heist, you can also ask Pepper to come along or go home
const COCOA_MENU = [['cocoa', 5], ['cocoa_marsh', 8], ['cocoa_mint', 10]]; // [food, price in coins]

function talkChoices(npc) {
  if (npc.def.shop === 'cocoa') {
    return [
      ...COCOA_MENU.map(([food, price]) => ({ key: 'buy', food, price, label: `${FOODS[food].emoji} ${FOODS[food].name}: 🪙 ${price}` })),
      ...TALK_CHOICES.filter(c => c.key === 'more' || c.key === 'bye'),
    ];
  }
  if (npc.kind !== 'raccoon' || !Quests.stats.heists) return TALK_CHOICES;
  return [...TALK_CHOICES, { key: 'pet', label: Quests.stats.pet ? '🏠 Go home to the forest' : '🐾 Come with me!', buddy: null }];
}

// Pepper is the same friend in every realm, so always use Pepper's place in the forest list
function friendKey(npc) {
  if (npc.kind === 'raccoon') return 'journey:' + realmInstance('journey').npcs.findIndex(n => n.kind === 'raccoon');
  return G.realm + ':' + G.npcs.list.indexOf(npc);
}

const XMAS_ANSWERS = {
  elf: ['Christmas is the best! We spend the whole year getting ready for it.',
    'The best way to spread Christmas cheer is singing loud for all to hear!',
    'Seeing the sleigh take off on Christmas Eve. It gives me goosebumps every time.',
    'Wrapping presents! I can wrap 200 an hour. Well... maybe 150.'],
  santa: ['Christmas spirit is what keeps my sleigh flying, Buddy. The more people believe, the higher we go.',
    'All the smiling faces on Christmas morning. Ho ho ho!',
    'The cookies. Definitely the cookies.'],
  human: ['The lights, the big tree, the snow... New York at Christmas is something else.',
    'Ice skating at the rink under the big tree.',
    'Honestly? The cookies. And the day off work.',
    "I stopped believing a long time ago... but maybe you could change that."],
  snowman: ['Snow! Lots and lots of snow.', 'Christmas is the only time of year everyone wants to build friends like me!'],
  narwhal: ['*blub blub* ...Bye Buddy! Hope you find your dad!'],
  puffin: ['*peep peep!* (The puffin flaps happily.)'],
  raccoon: ['*the raccoon proudly shows off its candy collection, sorted by color*', '*the raccoon wraps its striped tail around a present and chirps*'],
  bear: ['*the polar bear cub rolls over in the snow and grins*'],
  reindeer: ['*the reindeer stamps a hoof and jingles its bells — it must be thinking about flying the sleigh*'],
};

const ANIMAL_POINT = { raccoon: 'points a sticky paw', narwhal: 'points its long tusk', puffin: 'points a tiny wing', bear: 'points its nose', reindeer: 'points its antlers', snowman: 'points a stick arm' };

function foodFor(npc) {
  const n = npc.name;
  if (/Emily/.test(n)) return { key: 'spaghetti', say: 'Stay for dinner! I made spaghetti. ...You want to put WHAT on it? Okay, here.' };
  if (/Coffee/.test(n)) return { key: 'coffee', say: "Here you go. Our sign says it's the world's best cup of coffee." };
  if (/Santa/.test(n)) return { key: 'cookie', more: 'milk', say: "Ho ho ho! Have some milk and cookies — they're my favorite too." };
  if (/Papa Elf/.test(n)) return { key: 'syrup', say: "Here, son. Your favorite: a bottle of maple syrup. Don't drink it all at once!" };
  if (/Leon/.test(n)) return { key: 'snowcone', say: 'I made you a snow cone! Fresh from... well, me.' };
  if (/Ranger/.test(n)) return { key: 'hotdog', say: 'Got a hot dog from the cart by the park. Here, take it.' };
  if (npc.kind === 'raccoon') {
    const k = ['candy', 'candy_cane', 'chocolate'][Math.floor(Math.random() * 3)];
    return { key: k, say: `*the raccoon digs through its scarf and, after thinking hard, gives you some ${FOODS[k].name.toLowerCase()}*` };
  }
  if (npc.kind === 'elf') {
    const k = ['candy', 'candy_cane', 'candy_corn', 'syrup', 'chocolate'][Math.floor(Math.random() * 5)];
    return { key: k, say: `Sure! Here's some ${FOODS[k].name.toLowerCase()}. Elves always carry snacks.` };
  }
  if (npc.kind === 'human') {
    const k = ['pretzel', 'hotdog', 'chocolate', 'cookie'][Math.floor(Math.random() * 4)];
    return { key: k, say: `Uh... sure, take this ${FOODS[k].name.toLowerCase()}. You look like you need it.` };
  }
  return null;
}

function compassDir(dx, dz) {
  const names = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
  const a = Math.atan2(dx, -dz); // 0 = north (map up), clockwise
  return names[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

function treasureHint(npc) {
  const p = G.player;
  const missing = (G.inst.collectibles || []).filter(c => !G.collected.has(c.id));
  const left = missing.filter(c => !c.night || G.sky.daylight < 0.5);
  if (!left.length && missing.length) return ANIMAL_POINT[npc.kind] ? '*it points up at the sky, then pretends to sleep* (Try again after dark.)'
    : "There's nothing to find right now, but some treasures only appear after dark. Come back tonight!";
  if (!left.length) return npc.kind === 'human' || npc.kind === 'elf' || npc.kind === 'santa'
    ? "You've already found every treasure around here! Try another realm."
    : '*it shakes its head — nothing left to find here*';
  let best = left[0], bd = Infinity;
  for (const c of left) { const d = Math.hypot(c.x - p.pos.x, c.z - p.pos.z); if (d < bd) { bd = d; best = c; } }
  const dir = compassDir(best.x - p.pos.x, best.z - p.pos.z), dist = Math.round(bd);
  if (ANIMAL_POINT[npc.kind]) return `*the ${npc.name.toLowerCase()} ${ANIMAL_POINT[npc.kind]} toward the ${dir}* (about ${dist} blocks)`;
  if (bd < 12) return `Something shiny is really close — right around here! Look ${best.y > p.pos.y + 3 ? 'up high' : 'around'} to the ${dir}.`;
  const up = best.y > p.pos.y + 6 ? ' Look up high!' : '';
  return `I think I saw something shiny about ${dist} blocks to the ${dir}.${up}`;
}

// Buy something with challenge coins. Returns what the seller says.
function buyFood(food, price) {
  const s = Quests.stats, name = FOODS[food].name;
  if (s.coins < price) {
    return `You need 🪙 ${price} for a ${name}, and you have ${s.coins}. You can earn coins from the challenges on the Journey. Come back soon!`;
  }
  s.coins -= price;
  addFood(food);
  Quests.renderHud();
  Sound.play('coin');
  saveWorld(true);
  return `One ${name}, coming right up! Careful, it's hot.\n\n(It's in your lunchbox 🍱. Open your backpack (B) and click it to drink. You have 🪙 ${s.coins} left.)`;
}

const Talk = {
  open(npc) {
    if (G.state !== 'playing') return;
    G.state = 'talk';
    G.mouse.left = G.mouse.right = false;
    if (document.pointerLockElement) document.exitPointerLock();
    G.talkNpc = npc;
    Quests.addUnique('talked', friendKey(npc));
    npc.talkTimer = 9999;
    $('#talkPrompt').classList.remove('show');
    this.show(null, npc.nextLine());
    $('#talkBox').classList.add('show');
  },
  show(buddyLine, reply) {
    const npc = G.talkNpc;
    $('#tbName').textContent = npc.name;
    const bl = $('#tbBuddy');
    bl.textContent = buddyLine ? 'Buddy: ' + buddyLine : '';
    bl.style.display = buddyLine ? '' : 'none';
    $('#tbText').textContent = reply;
    const box = $('#tbChoices');
    box.innerHTML = '';
    talkChoices(npc).forEach((c, i) => {
      const b = document.createElement('button');
      b.innerHTML = `<b>${i + 1}</b> `;
      b.appendChild(document.createTextNode(c.label));
      b.onclick = () => this.choose(i);
      box.appendChild(b);
    });
  },
  choose(i) {
    const npc = G.talkNpc, c = npc && talkChoices(npc)[i];
    if (!c) return;
    if (c.key === 'pet') { this.close(); npc.talkTimer = 0; Adventure.togglePet(); return; }
    if (c.key === 'bye') { this.close(); return; }
    if (c.key === 'buy') { this.show(null, buyFood(c.food, c.price)); return; }
    if (c.key === 'more') { this.show(null, npc.nextLine()); return; }
    if (c.key === 'treasure') { this.show(c.buddy, treasureHint(npc)); return; }
    if (c.key === 'xmas') {
      const pool = XMAS_ANSWERS[npc.kind] || XMAS_ANSWERS.human;
      npc.xi = ((npc.xi === undefined ? Math.floor(Math.random() * pool.length) : npc.xi) + 1) % pool.length;
      this.show(c.buddy, pool[npc.xi]);
      return;
    }
    if (c.key === 'food') {
      const now = performance.now() / 1000;
      if (npc.gaveAt && now - npc.gaveAt < 90) { this.show(c.buddy, ANIMAL_POINT[npc.kind] ? '*it looks at you, then at its empty paws*' : "I already gave you something! Come back a bit later."); return; }
      const f = foodFor(npc);
      if (!f) {
        const no = { reindeer: '*the reindeer sniffs your pockets — it was hoping YOU had food*', puffin: '*the puffin offers you a small fish... you politely say no thank you*',
          bear: '*the cub hugs your leg — it is hungry too*', narwhal: '*blub* (Narwhals mostly eat fish.)' };
        this.show(c.buddy, no[npc.kind] || 'Sorry, I don\'t have anything.');
        return;
      }
      npc.gaveAt = now;
      addFood(f.key);
      let got = `${FOODS[f.key].emoji} ${FOODS[f.key].name}`;
      if (f.more) { addFood(f.more); got += ` and ${FOODS[f.more].emoji} ${FOODS[f.more].name}`; }
      this.show(c.buddy, `${f.say}\n\n(You got: ${got} — it's in your lunchbox. Press X to eat.)`);
    }
  },
  close() {
    const npc = G.talkNpc;
    if (npc) npc.talkTimer = 3;
    G.talkNpc = null;
    $('#talkBox').classList.remove('show');
    if (G.state === 'talk') {
      G.state = 'playing';
      if (!G.freeCursor) lock(() => openPause());
    }
  },
};

// ---------- Using things: beds, the stove, mail carts and cubbies ----------

const CUBBY_COLOR = { [B.cubby_red]: 'red', [B.cubby_green]: 'green', [B.cubby_blue]: 'blue', [B.cubby_yellow]: 'yellow' };
const USE_LABEL = { [B.bed]: '🛏️ Press R (or right-click the bed) to sleep', [B.stove]: '🍝 Press R (or right-click the stove) to cook spaghetti',
  [B.mail_cart]: '✉️ Press R (or right-click the cart) to grab a letter' };

// Returns true if the block did something.
function useBlock(hit) {
  const id = hit.id;
  if (isTaxi(hit)) { Taxi.open(); return true; }
  if (id === B.bed) { sleepInBed(); return true; }
  if (id === B.stove) { Cook.open(); return true; }
  if (id === B.mail_cart) { Mail.take(); return true; }
  if (CUBBY_COLOR[id]) { Mail.deliver(CUBBY_COLOR[id]); return true; }
  return false;
}

// The nearest usable block within reach of Buddy (for the R key and the hint)
function findNearUse() {
  const p = G.player, w = G.world;
  const px = Math.floor(p.pos.x), py = Math.floor(p.pos.y), pz = Math.floor(p.pos.z);
  let best = null, bd = Infinity;
  for (let y = py - 1; y <= py + 2; y++) for (let z = pz - 2; z <= pz + 2; z++) for (let x = px - 2; x <= px + 2; x++) {
    const id = w.getBlock(x, y, z);
    if (!(USE_LABEL[id] || (CUBBY_COLOR[id] && G.mail.letter) || (TAXI_PARTS.has(id) && isTaxi({ id, x, y, z })))) continue;
    const d = Math.hypot(x + 0.5 - p.pos.x, y + 0.5 - p.pos.y - 0.9, z + 0.5 - p.pos.z);
    if (d < bd) { bd = d; best = { id, x, y, z }; }
  }
  return best;
}

// ---------- Cooking: Buddy's spaghetti with all the toppings ----------

const TOPPINGS = [
  { key: 'syrup', emoji: '🍁', name: 'Maple Syrup' },
  { key: 'mms', emoji: '🍬', name: "M&M's" },
  { key: 'marsh', emoji: '☁️', name: 'Mini Marshmallows' },
  { key: 'poptart', emoji: '🟫', name: 'Crumbled Pop-Tarts' },
  { key: 'choc', emoji: '🍫', name: 'Chocolate Syrup' },
  { key: 'sprinkles', emoji: '🌈', name: 'Sprinkles' },
  { key: 'cane', emoji: '🍭', name: 'Crushed Candy Canes' },
  { key: 'corn', emoji: '🌽', name: 'Candy Corn' },
];

const Cook = {
  picked: new Set(),
  open() {
    if (G.state !== 'playing') return;
    G.state = 'cook';
    G.mouse.left = G.mouse.right = false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.picked = new Set();
    this.render();
    $('#cookBox').classList.add('show');
  },
  toggle(i) {
    const t = TOPPINGS[i];
    if (!t) return;
    if (this.picked.has(t.key)) this.picked.delete(t.key); else this.picked.add(t.key);
    this.render();
  },
  all() {
    if (this.picked.size === TOPPINGS.length) this.picked.clear();
    else for (const t of TOPPINGS) this.picked.add(t.key);
    this.render();
  },
  render() {
    const n = this.picked.size;
    $('#cookPlate').textContent = '🍝' + TOPPINGS.filter(t => this.picked.has(t.key)).map(t => t.emoji).join('');
    $('#cookInfo').textContent = n === 0 ? 'Plain spaghetti. Buddy thinks it needs... something. Pick some toppings!'
      : n === TOPPINGS.length ? 'THE WORKS! Every single topping. Elf approved!'
      : `${n} topping${n > 1 ? 's' : ''}. ${n >= 5 ? 'Now we\'re talking!' : 'Keep going, there\'s more!'}`;
    const box = $('#cookToppings');
    box.innerHTML = '';
    TOPPINGS.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'top' + (this.picked.has(t.key) ? ' on' : '');
      b.innerHTML = `<b>${i + 1}</b> <span>${t.emoji}</span> `;
      b.appendChild(document.createTextNode(t.name));
      b.onclick = () => this.toggle(i);
      box.appendChild(b);
    });
    $('#cookAll').textContent = n === TOPPINGS.length ? 'A — Take them all off' : 'A — Add EVERYTHING';
  },
  // Eat it right now: more toppings = more energy and a longer sugar rush
  eat() {
    const n = this.picked.size;
    const names = TOPPINGS.filter(t => this.picked.has(t.key)).map(t => t.name.toLowerCase());
    if (n >= 4) Quests.add('cooked');
    G.energy = Math.min(100, G.energy + 40 + n * 7);
    G.lowWarned = 0;
    if (n) G.rush = Math.max(G.rush, 10 + n * 5);
    const said = n === 0 ? 'Buddy eats plain spaghetti. It\'s... fine.'
      : n === TOPPINGS.length ? 'Spaghetti with EVERYTHING! The four main food groups: candy, candy canes, candy corn and syrup!'
      : `Buddy piles on ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]}. Mmm!`;
    this.close();
    toast(`🍝 ${said}\n+${40 + n * 7} energy${n ? `  🍬 Sugar rush ${10 + n * 5}s!` : ''}`, 4000);
    renderEnergy();
  },
  pack() {
    const n = this.picked.size;
    if (n >= 4) Quests.add('cooked');
    const key = n >= 5 ? 'spaghetti_works' : 'spaghetti';
    addFood(key);
    this.close();
    toast(`🍱 Packed ${FOODS[key].name} in your lunchbox. Press X to eat it later.`, 3000);
  },
  close() {
    $('#cookBox').classList.remove('show');
    if (G.state === 'cook') {
      G.state = 'playing';
      if (!G.freeCursor) lock(() => openPause());
    }
  },
};

// ---------- The mailroom: sort letters into the right colored cubbies ----------

const LETTERS = {
  red: { label: 'Red', square: '🟥', to: ['Walter Hobbs, Greenway Press', 'Greenway Press — Book Proposals', 'Miles Finch c/o Greenway Press'] },
  green: { label: 'Green', square: '🟩', to: ['Accounting Department', 'Payroll — Floor 3', 'Accounts Payable'] },
  blue: { label: 'Blue', square: '🟦', to: ['Deb at the Front Desk', 'Building Lobby', 'Security Desk'] },
  yellow: { label: 'Yellow', square: '🟨', to: ['Santa Claus, North Pole', 'Santa — The Workshop, North Pole', 'Dear Santa (from Michael)'] },
};
const MAIL_TREATS = ['candy', 'candy_cane', 'chocolate', 'cookie', 'candy_corn', 'syrup'];

const Mail = {
  take() {
    if (G.mail.letter) { toast(`You're already holding a letter for ${G.mail.letter.to} — it goes in the ${LETTERS[G.mail.letter.color].square} ${LETTERS[G.mail.letter.color].label} cubbies`, 3000); return; }
    const colors = Object.keys(LETTERS), color = colors[Math.floor(Math.random() * colors.length)];
    const list = LETTERS[color].to;
    G.mail.letter = { color, to: list[Math.floor(Math.random() * list.length)] };
    this.render();
    toast(`✉️ A letter for ${G.mail.letter.to}!\nPut it in the ${LETTERS[color].square} ${LETTERS[color].label} cubbies.`, 3000);
  },
  deliver(color) {
    const L = G.mail.letter;
    if (!L) { toast('✉️ Grab a letter from a mail cart first, then put it in the matching cubbies', 2500); return; }
    if (L.color !== color) {
      toast(`Oops! That's the ${LETTERS[color].square} ${LETTERS[color].label} cubbies. This one goes in ${LETTERS[L.color].square} ${LETTERS[L.color].label}.`, 2500);
      return;
    }
    G.mail.letter = null;
    G.mail.sorted++;
    const n = G.mail.sorted;
    let msg = `📬 Sorted! (${n} letter${n > 1 ? 's' : ''} sorted)`;
    if (color === 'yellow') msg += '\nA letter to Santa! Buddy hugs it before putting it away.';
    if (n % 5 === 0) {
      const k = MAIL_TREATS[Math.floor(Math.random() * MAIL_TREATS.length)];
      addFood(k);
      msg += `\n🎉 Supervisor: "Great work, new guy! Here, have some ${FOODS[k].name.toLowerCase()}." ${FOODS[k].emoji}`;
    }
    toast(msg, 3200);
    this.render();
  },
  render() {
    const el = $('#mailHud');
    if (!el) return;
    const L = G.mail.letter;
    el.classList.toggle('hidden', !L && !G.mail.sorted);
    el.textContent = L ? `✉️ Letter for: ${L.to} → ${LETTERS[L.color].square} ${LETTERS[L.color].label} cubbies` : `📬 Letters sorted: ${G.mail.sorted}`;
  },
};

// Every frame: show "R — talk to …" when Buddy is next to someone, or "R — sleep" next to a bed, etc.
function updateTalkPrompt() {
  const el = $('#talkPrompt');
  const playing = G.state === 'playing';
  const n = playing ? G.npcs.nearest(G.player, 4.5) : null;
  Adventure.updateNear();
  if (n) Adventure.near = null; // talking comes first, so R always does what the hint says
  const spot = Adventure.near;
  G.nearUse = playing && !n && !spot && !Adventure.busy() ? findNearUse() : null;
  // A pet is always close by, so only offer to talk to it when there's nothing else to use
  const pet = playing && !n && !spot && !G.nearUse && !Adventure.busy() ? Adventure.pepper : null;
  const nearPet = pet && pet.pet && Math.hypot(pet.pos.x - G.player.pos.x, pet.pos.z - G.player.pos.z) < 3.5 && Math.abs(pet.pos.y - G.player.pos.y) < 2 ? pet : null;
  G.nearNpc = Adventure.busy() ? null : n || nearPet;
  let t = '';
  if (Adventure.busy()) t = '';
  else if (spot) t = `⭐ Press R to ${spot.label()}`;
  else if (nearPet) t = '🐾 Press R to talk to Pepper';
  else if (n) t = `💬 Press R (or right-click) to talk to ${n.name}`;
  else if (G.nearUse) t = CUBBY_COLOR[G.nearUse.id] ? '📬 Press R (or right-click the cubbies) to put the letter in'
    : USE_LABEL[G.nearUse.id] || '🚕 Press R (or right-click the taxi) to get in';
  if (t && el.textContent !== t) el.textContent = t;
  el.classList.toggle('show', !!t);
}

function initLife(payload) {
  G.food = new Map(payload && payload.food ? payload.food : STARTER_FOOD);
  G.energy = payload && typeof payload.energy === 'number' ? payload.energy : 100;
  G.rush = 0; G.lowWarned = 0;
  G.mail = { letter: null, sorted: payload && payload.mailSorted ? payload.mailSorted | 0 : 0 };
  G.waypoint = payload && payload.waypoint && REALMS[payload.waypoint.realm] ? payload.waypoint : null;
  renderLunchButton();
  renderEnergy();
  Mail.render();
}
