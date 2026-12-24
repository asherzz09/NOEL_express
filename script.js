/* =====================================================================
   NOEL EXPRESS - A Christmas Pixel Adventure
   Vanilla JavaScript + Canvas + Web Audio. No libraries, no asset files.

   CONTENTS
    1. Config, palette, helpers
    2. Encoded pixel sprites
    3. Shared sprite renderer (grids, outlines, glow, text, logo)
    4. Pip
    5. World art (pines, houses, train, station, scenes)
    6. Animation manager (particles, snow, shake)
    7. Audio manager
    8. Save manager
    9. Input manager
   10. UI manager
   11. Level manager
   12. Stations 1-5
   13. Screens
   14. Game manager / state machine
   ===================================================================== */
'use strict';

/* ============================== 1. CONFIG ============================== */
const W = 480, H = 270;

/* One shared palette. Every sprite character maps to exactly one colour. */
const PAL = {
  k: '#0b1226', n: '#101B32', s: '#263044', b: '#263E61', B: '#3d5f8a',
  i: '#91B9CC', j: '#5d86a3', r: '#B94F50', R: '#7d3243', p: '#dc7f6e',
  g: '#47745D', G: '#2c4d47', l: '#74a37c', y: '#F3C76A', Y: '#c48a48',
  o: '#8a5637', w: '#E8E5D8', W: '#b4c3cb', v: '#8985B6', V: '#5c5a8a',
  f: '#f2c49c', F: '#cf9075', t: '#8a5641', T: '#563540', h: '#fff4cf',
  e: '#6b7790', E: '#414c66'
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const frameOf = (t, fps, n) => Math.floor(t * fps) % n;

/* Seeded random numbers keep scenery identical between visits. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
function ctxOf(canvas, read) {
  const c = canvas.getContext('2d', read ? { willReadFrequently: true } : undefined);
  c.imageSmoothingEnabled = false;
  return c;
}
const memo = new Map();
function cached(key, make) {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key);
}

/* ========================== 2. PIXEL SPRITES =========================== */
const GRID = {
  pipHead: [
    '..........kkkkk.........',
    '........kkrrrrrkk.......',
    '.......krrrpprrrrk......',
    '......krrrpprrrrrrk.....',
    '.....krrRrrrrrrrrrk.....',
    '....krRkkRrrrrrrrrrk....',
    '....krRk.kRrrrrrrrrk....',
    '...kkRk..kRRrrrrrrrrk...',
    '..kyyyk.kkwwwwwwwwwwkk..',
    '.kyhyyYkkwhhwwwwwwwwwwk.',
    '.kyyyyYkkWwwwwwwwwwwwWk.',
    '.kYkkYok.kkWWWWWWWWWkk..',
    '..kkkkk.kFffffffffffFk..',
    '.....kkkfffffffffffffk..',
    '....kfFffffffffffffffk..',
    '.....kFFfffffffffffffk..',
    '......kkfffffffffffffk..',
    '........kfppffffffppfk..',
    '........kFffffffffffFk..',
    '.........kFFfffffffFk...',
    '..........kkkkkkkkkk....'],
  pipHeadBack: [
    '..........kkkkk.........',
    '........kkrrrrrkk.......',
    '.......krrrpprrrrk......',
    '......krrrpprrrrrrk.....',
    '.....krrRrrrrrrrrrk.....',
    '....krRkkRrrrrrrrrrk....',
    '....krRk.kRrrrrrrrrk....',
    '...kkRk..kRRrrrrrrrrk...',
    '..kyyyk.kkwwwwwwwwwwkk..',
    '.kyhyyYkkwhhwwwwwwwwwwk.',
    '.kyyyyYkkWwwwwwwwwwwwWk.',
    '.kYkkYok.kkWWWWWWWWWkk..',
    '..kkkkk.kttttttttttttk..',
    '.....kkkttTttttTttttTkkk',
    '....kfFkttttTttttTttTkFk',
    '.....kFktTttttttttttTkk.',
    '......kkttttTttTttttTk..',
    '........kttttttttttTTk..',
    '........kTttTttttTtTTk..',
    '.........kTTTTTTTTTTk...',
    '..........kkkkkkkkkk....'],
  pipBody: [
    '..........kwwgwwgwwk....',
    '.........kgwgggggwgGk...',
    '........kggggggggggGGk..',
    '........kglggggggggGGk..',
    '........kTTTTyyyTTTTTk..',
    '........kTTTTyoyTTTTTk..',
    '........kggggggggggGGk..',
    '........kGgkGgkGgkGGkk..'],
  legsStand: ['..........kttk..kttk....', '..........kttk..kttk....', '..........ktttk.ktttk...', '..........kkkkk.kkkkk...'],
  legsWalkA: ['.........kttk...kttk....', '........kttk.....kttk...', '........ktttk....ktttk..', '........kkkkk....kkkkk..'],
  legsWalkB: ['...........kttkttk......', '...........kttkttk......', '...........kttktttk.....', '...........kkkkkkkk.....'],
  legsJump: ['.........kttkk.kttkk....', '.........ktttk.ktttk....', '..........kkk...kkk.....'],
  legsFall: ['........kttk.....kttk...', '.......kttk.......kttk..', '.......kkk.........kkk..'],
  armDown: ['kkkk', 'kggk', 'kGgk', 'kffk', '.kk.'],
  armUp: ['.kk.', 'kffk', 'kffk', 'kggk', 'kGgk', 'kkkk'],
  armOut: ['kkkkkk.', 'kgggffk', 'kGGGffk', '.kkkkk.'],
  armMouth: ['..kkk', '.kffk', 'kggk.', 'kGgk.', '.kk..'],
  lanternHand: ['..kkk..', '.k...k.', '.kkkkk.', 'kYyyyYk', '.khhyk.', '.khhyk.', '.kyyYk.', 'kYYYYok', '.kkkkk.'],

  santa: [
    '..........kkkkkk..........',
    '........kkrrrrrrkk........',
    '.......krrrpprrrrrk.......',
    '......krrrpprrrrrrrk......',
    '.....krrrrrrrrrrrrrrk.....',
    '..kkkkRrrrrrrrrrrrrRk.....',
    '.kwwwkkwwwwwwwwwwwwwwk....',
    '.kwwwkkwhhwwwwwwwwwwWk....',
    '.kWWWkkWWWWWWWWWWWWWWk....',
    '..kkk..kkffffffffffkk.....',
    '......kwwfwwffffwwfwwk....',
    '......kwffkkffffkkffwk....',
    '......kwpfkkfFFfkkfpwk....',
    '......kwwwwwwFFwwwwwwk....',
    '......kwwwwwwwwwwwwwwk....',
    '.......kwwwwwkkwwwwwk.....',
    '.....kkkWwwwwwwwwwwWkkk...',
    '...kkrrrkWwwwwwwwwWkrrrkk.',
    '..krrrrrrkWwwwwwwWkrrrrrRk',
    '..krrrrrrrkWwwwwWkrrrrrRRk',
    '..krrkrrrrrkkWWkkrrrrkrRRk',
    '..krrkrrrrrrrwWrrrrrrkrRRk',
    '..kwwkrrrrrrrwWrrrrrRkwwWk',
    '..kggkTTTTTTyyyyTTTTTkggGk',
    '..kggkTTTTTTyTTyTTTTTkggGk',
    '...kkkTTTTTTyyyyTTTTTkkkk.',
    '.....krrrrrrrwWrrrrRRk....',
    '.....krrrrrrrwWrrrrRRk....',
    '.....kwwwwwwwwwwwwwwWk....',
    '.....kWWWWWWWWWWWWWWWk....',
    '......kRRRRkkkkRRRRk......',
    '......kEsssk..kEsssk......',
    '.....kEsssssk.kEssssskk...',
    '.....kkkkkkkk.kkkkkkkkk...'],
  reindeer: [
    '..................k..k....k..k....',
    '.................kykkyk..kykkyk...',
    '..................kyyyk..kyyyk....',
    '...................kkyk..kykk.....',
    '....................kkkkkkkk......',
    '...................kttttttttk.....',
    '................kkkttttttttttk....',
    '...............kFtttttkhtttttk....',
    '................kkktttkktttttkkk..',
    '...................ktttttttFFFrrk.',
    '...................kttttttFFFFprk.',
    '...................kTtttttFFFFkk..',
    '...................kkTttttkkkk....',
    '..................krrrryrrk.......',
    '..kk............kkkRRRRYRRk.......',
    '.kwwkkkkkkkkkkkkttttttttTk........',
    '.kwwttttttttttttttttttttTk........',
    '..kkttttttttttttttttttttTk........',
    '...kttttttttttttttttttttTk........',
    '...ktttttttttttttttttttTTk........',
    '...kTtttttttFFFFFFFtttTTk.........',
    '...kTTttttFFFFFFFFFTtTTk..........',
    '...kTTtkkkkkkkkkkkkkTttk..........',
    '...ktTttk.........kTkttk..........',
    '...ktkttk.........kTkttk..........',
    '...kTkttk.........kTkttk..........',
    '...ksksssk........kskssk..........',
    '...kkkkkkk........kkkkkk..........'],
  reinBack: [
    'k..k..........k..k',
    'kykkyk......kykkyk',
    '.kyyyk......kyyyk.',
    '..kkyyk.kk.kyykk..',
    '....kkkkttkkkk....',
    '.....kttttttk.....',
    '...kkkttttttkkk...',
    '..kFtkttttttktFk..',
    '...kk.kttttk.kk...',
    '.....krryyrrk.....',
    '....ktttttttTk....',
    '...ktttttttttTk...',
    '...kttttttttTTk...',
    '...kttttttttTTk...',
    '...ktttwwwwttTk...',
    '...kTttwwWWtTTk...',
    '....kTtkwWkTTk....',
    '....ktkkkkkktk....',
    '....ktk....ktk....',
    '....kTk....kTk....',
    '....kkk....kkk....'],

  gift: [
    '....kkkk....kkkk....',
    '...krrprk..krprrk...',
    '...krkkrrkkrrkkrk...',
    '...krrkkrrrrkkrrk...',
    '....krrrrRRrrrrk....',
    '.kkkkkkkkRRkkkkkkkk.',
    'kyhhhhhyrrrRyyyyyyYk',
    'kyhyyyyyrrrRyyyyyYYk',
    'kyyyyyyyrrrRyyyyyYYk',
    'kkkkkkkkkkkkkkkkkkkk',
    '.kooooooRRRRooooook.',
    '.kyhyyyyrrrRyyyyyYk.',
    '.kyhyyyyrrrRyyyyyYk.',
    '.kyyyyyyrrrRyyyyyYk.',
    '.kyyyyyyrrrRyyyyyYk.',
    '.kyyyyyyrrrRyyyyYYk.',
    '.kyyyyyyrrrRyyyyYYk.',
    '.kYYYYYYRRRRYYYYYYk.',
    '.kkkkkkkkkkkkkkkkkk.'],
  toyTrain: [
    '....................kkkkkk..',
    '..kkkkkkkkk.........kyyyYk..',
    '.krrrrrrrRRk..kkk....kYok...',
    '.kkkkkkkkkkk.kyhYk..kkyYkk..',
    '..kRrrrrrRk..kyyYk..kwwwWk..',
    '..krkkkkkrkkkkkkkkkkkkkkkkk.',
    '..krkhyykrkllllllllllllllGk.',
    '..krkyyykrkgggggggggggggggGk',
    '..krkkkkkrkgggggyygggyygggGk',
    '..krrrrrrrkgggggyygggyygggGk',
    '..krrrrrrrkgggggggggggggGGk.',
    '..kRRRRRRRkGGGGGGGGGGGGGGGk.',
    '..kkkkkkkkkkkkkkkkkkkkkkkkkk',
    '...kwwwwk..kwwwwk...kwwwwkrk',
    '..kwWkkWwkkwWkkWwk.kwWkkWwkk',
    '..kwkyykwkkwkyykwk.kwkyykwk.',
    '..kwWkkWwkkwWkkWwk.kwWkkWwk.',
    '...kwwwwk..kwwwwk...kwwwwk..',
    '....kkkk....kkkk.....kkkk...'],
  toyBear: [
    '..kkkk..........kkkk..',
    '.kttttk.kkkkkk.kttttk.',
    '.ktFFttkttttttkttFFtk.',
    '.ktFttttttttttttttFtk.',
    '..kttttttttttttttttk..',
    '..kttttttttttttttttk..',
    '..kttkkttttttttkkttk..',
    '..kttkhttttttttkhttk..',
    '..kttttttFkkFttttttk..',
    '..kTtttFFFkkFFFtttTk..',
    '...kTttFFkFFkFFttTk...',
    '....kkTtFFFFFFtTkk....',
    '...kkkrrrkkkkrrrkkk...',
    '..kttkrprrkkrprrkttk..',
    '.ktttkkrrkttkrrkktttk.',
    '.kttttkkkFFFFkkkttttk.',
    '.kkFFkttFFFFFFttkFFkk.',
    '...kkttFFFFFFFFttkk...',
    '...kttttFFFFFFttttk...',
    '..kkkkktttttttTkkkkk..',
    '.kttttttktttTkttttttk.',
    '.ktFFFttkkkkkkttFFFtk.',
    '.kttFFttk....kttFFttk.',
    '..kkkkkk......kkkkkk..'],
  toyBall: [
    '.......kkkkkkkk.......',
    '.....kkwwwwrrrrkk.....',
    '...kkhhwwwwrrrrrrkk...',
    '...khhwwwwwrrrrrrRk...',
    '..khhwwwwwrrrrrrrRRk..',
    '.kihwwwwwwrrrrrrrRRgk.',
    '.kiiiwwwwwrrrrrRRgggk.',
    'kiiiiiiwwwrrrRRgggggGk',
    'kiiiiiiiwwrrRgggggggGk',
    'kiiiiiiiiyyyyggggggggk',
    'kiiiiiiiyyhhyyggggggGk',
    'kijiiiiiyyhyyyggggggGk',
    'kjjjjjjjjyyyyGGGGGGGGk',
    'kjjjjjjrrwwyyyGGGGGGGk',
    'kjjjjrrrwwwyyyyyGGGGGk',
    '.kjjrrrrwwwyyyyyyyGGk.',
    '.kjRrrrwwwwwyyyyyyYYk.',
    '..kRrrrwwwwwyyyyyYYk..',
    '...kRrwwwwwWyyyyYYk...',
    '...kkRwwwwWWyyyYYkk...',
    '.....kkWWWWWYYYkk.....',
    '.......kkkkkkkk.......'],

  heart: ['.kkk...kkk.', 'krrrk.krrrk', 'krhrrkrrrRk', 'krrrrrrrrRk', 'krrrrrrrrRk', '.krrrrrrRk.', '..krrrrRk..', '...krrRk...', '....kRk....', '.....k.....'],
  star: [
    '.......k.......',
    '......kyk......',
    '......kyk......',
    '.....khyYk.....',
    '.....khyYk.....',
    'kkkkkhhyyYkkkkk',
    'kyhhhhhyyyyyyYk',
    '.kyhhhyyyyyyYk.',
    '..kyyyyyyyyYk..',
    '...kyyyyyyYk...',
    '...kyyyyyyYk...',
    '..kyyyykyyyYk..',
    '..kyyYk.kYyYk..',
    '.kyYkk...kkYYk.',
    '.kkk.......kkk.'],
  shard: [
    '......k......',
    '.....khk.....',
    '.....khk.....',
    '....khhyk....',
    '....khyyk....',
    '...khhyyYk...',
    '...khyyyYk...',
    '..khhyyyyYk..',
    '..khyyyyyYk..',
    '.khyyyyyyyYk.',
    '.kyyyyyyyYYk.',
    '..kyyyyyYYk..',
    '...kYyYYok...',
    '....kYok.....',
    '.....kk......'],
  bell: ['.....kk.....', '....kyyk....', '...kyyyYk...', '..khyyyyYk..', '..khyyyyYk..', '..khyyyyYk..', '.kyhyyyyyYk.', '.kyyyyyyyYk.', 'kyyyyyyyyyYk', 'kooooooooook', '.kkkkYYkkkk.', '....kook....', '.....kk.....'],
  lantern: [
    '......kkkk......',
    '.....k....k.....',
    '.....kkkkkk.....',
    '....kYyyyYok....',
    '...kYyyyyyYok...',
    '..kkkkkkkkkkkk..',
    '...kEEEkEEEsk...',
    '...kEEEkEEEsk...',
    '...kEEEkEEEsk...',
    '...kEEEkEEEsk...',
    '...kEEEkEEEsk...',
    '...kEEEkEEEsk...',
    '...kEEEkEEEsk...',
    '..kkkkkkkkkkkk..',
    '..kYyyyyyyyYok..',
    '..kkkkkkkkkkkk..'],
  lanternLit: [
    '......kkkk......',
    '.....k....k.....',
    '.....kkkkkk.....',
    '....kYyyyYok....',
    '...kYyyyyyYok...',
    '..kkkkkkkkkkkk..',
    '...kyyykyyyYk...',
    '...kyhhkhhyYk...',
    '...khhhkhhhyk...',
    '...khhhkhhhyk...',
    '...khhhkhhhyk...',
    '...kyhhkhhyYk...',
    '...kyyykyyyYk...',
    '..kkkkkkkkkkkk..',
    '..kYyyyyyyyYok..',
    '..kkkkkkkkkkkk..'],
  wisp: [
    '.....kkkkk......',
    '...kkiwwwikk....',
    '..kiwhwwwwiik...',
    '..kwwwwwwwwik...',
    '.kiwwwwwwwwiik..',
    '.kwwkkwwkkwwik..',
    '.kwwkkwwkkwwijk.',
    '.kwwwwwwwwwwijk.',
    '.kiwwwkkwwwiijk.',
    '.kiiwwwwwwiijjk.',
    '..kiiiiiiiijjk..',
    '..kjiikjiikjjk..',
    '...kjk.kjk.kk...',
    '....k...k.......'],
  lock: ['..kkkkk..', '.kWWWWWk.', '.kWkkkWk.', '.kWk.kWk.', 'kkkkkkkkk', 'kyyyyyyYk', 'kyykkkyYk', 'kyyykyyYk', 'kyyykyyYk', 'kYYYYYYok', 'kkkkkkkkk'],
  check: ['.........kk', '........klk', '.......kllk', 'kk....kllk.', 'klk..kllk..', 'kllkkllk...', '.kllllk....', '..kllk.....', '...kk......'],
  cross: ['kk.....kk', 'krk...krk', 'krrk.krrk', '.krrkrrk.', '..krrrk..', '.krrkrrk.', 'krrk.krrk', 'krk...krk', 'kk.....kk'],
  clock: ['..kkkkk..', '.kwwwwwk.', 'kwwwkwwwk', 'kwwwkwwwk', 'kwwwkkkwk', 'kwwwwwwwk', 'kwwwwwwWk', '.kwwwwWk.', '..kkkkk..'],
  soundOn: ['....w....w.', '...ww..w..w', 'wwwww...w.w', 'wwwww...w.w', 'wwwww...w.w', '...ww..w..w', '....w....w.'],
  soundOff: ['....w......', '...ww.r...r', 'wwwww..r.r.', 'wwwww...r..', 'wwwww..r.r.', '...ww.r...r', '....w......'],
  pause: ['www..www', 'www..www', 'www..www', 'www..www', 'www..www', 'www..www', 'www..www'],
  arrow: ['.....ww.....', '....wwww....', '...wwwwww...', '..wwwwwwww..', '.wwwwwwwwww.', 'wwwwwwwwwwww', '....wwww....', '....wwww....', '....wwww....', '....wwww....', '....wwww....'],
  hand: [
    '...kk........',
    '..kwwk.......',
    '..kwwk.......',
    '..kwwkkk.....',
    '..kwwkwwkkk..',
    '..kwwkwwkwwk.',
    'kkkwwwwwwwwk.',
    'kwkwwwwwwwwk.',
    'kwwwwwwwwwWk.',
    '.kwwwwwwwwWk.',
    '.kwwwwwwwWWk.',
    '..kwwwwwWWk..',
    '..kkkkkkkkk..'],
  miniTrain: [
    '..............kkkk....',
    '.kkkkkkkk.....kyyk....',
    'kwwwwwwwwk..kk.kk.....',
    '.krrrrrrk..kyyk.kk....',
    '.krkyykrkkkkkkkkkkkkk.',
    '.krkhykrkpppppppppkssk',
    '.krkkkkrkrrrrrrrrrksyk',
    '.krrrrrrkrryrrryrrkssk',
    '.kRRRRRRkRRyRRRyRRkssk',
    '.kkkkkkkkkkkkkkkkkkkkk',
    '..kyyk.kyyk.kyyk.kkrrk',
    '..kYYk.kYYk.kYYk..kkkk',
    '...kk...kk...kk.......'],
  snowman: [
    '.....kkkkkkkk.....',
    '.....kEssssk......',
    '.....kEssssk......',
    '.....krrrrrk......',
    '...kkkkkkkkkkk....',
    '....kwwwwwwwk.....',
    '...kwwwwwwwwWk....',
    '...kwkwwwkwwWk....',
    '...kwwwYYYkwWk....',
    '...kwwkwwwkWWk....',
    '....kwwkkkWWk.....',
    '..kkkrrrrrRkkk....',
    '.kwwkkrrRkkwwWk...',
    '.kwwwwwkrRwwwWWk..',
    'kwwwwwwkRkwwwwWWk.',
    'kwwwwwwwkwwwwwWWk.',
    'kwwwwwwkkwwwwwWWk.',
    'kWwwwwwwwwwwwWWWk.',
    '.kWwwwwkkwwwWWWk..',
    '..kWWwwwwwWWWWk...',
    '...kkkkkkkkkkk....'],
  candy: ['..kkkk.', '.kwrrwk', 'kwrkkrk', 'krwk.kk', 'krrk...', 'kwrk...', 'kwwk...', 'krwk...', 'krrk...', 'kwrk...', 'kwwk...', 'krwk...', 'krrk...', 'kwrk...', 'kwwk...', 'kkkk...'],
  wreath: [
    '....kkkkkk....',
    '..kkllglggkk..',
    '.klgrglgglgGk.',
    '.kglgkkkkggrk.',
    'klggk....kglGk',
    'kgrk......kgGk',
    'kglk......krGk',
    'klgk......kgGk',
    'kggGk....kgGGk',
    '.kgrGkkkkgGGk.',
    '.kGgrryyrrGGk.',
    '..kkrrkkrrkk..',
    '...krrkkrrk...',
    '....kk..kk....']
};

/* 5x7 monospace pixel font, ASCII 32-90, one byte per column (bit 0 = top). */
const FONT_HEX =
  '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 ' +
  '2A1C7F1C2A 08083E0808 0050300000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 ' +
  '1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0036360000 0056360000 0008142241 1414141414 ' +
  '4122140800 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 ' +
  '7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E ' +
  '7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43';
const FONT = FONT_HEX.split(' ').map(h => [0, 2, 4, 6, 8].map(i => parseInt(h.substr(i, 2), 16)));

/* ======================= 3. SHARED SPRITE RENDERER ===================== */
const Art = {
  /* Turns an encoded grid into a canvas. `swap` recolours palette characters. */
  grid(rows, swap) {
    const w = Math.max(...rows.map(r => r.length));
    const cv = makeCanvas(w, rows.length), c = ctxOf(cv);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        let ch = row[x];
        if (ch === '.') continue;
        if (swap && swap[ch]) ch = swap[ch];
        c.fillStyle = PAL[ch] || ch;
        c.fillRect(x, y, 1, 1);
      }
    });
    return cv;
  },
  /* Named sprite with optional recolour, built once. */
  get(name, swapName) {
    return cached('spr:' + name + ':' + (swapName || ''), () => Art.grid(GRID[name], swapName ? SWAPS[swapName] : null));
  },
  /* Draw into a fresh canvas and wrap the result in the shared dark outline. */
  bake(w, h, fn, outline = PAL.k) {
    const cv = makeCanvas(w + 2, h + 2), c = ctxOf(cv, true);
    c.translate(1, 1);
    fn(c);
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (outline) Art.outline(cv, c, outline);
    return cv;
  },
  outline(cv, c, color) {
    const { width: w, height: h } = cv;
    const d = c.getImageData(0, 0, w, h).data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
    c.fillStyle = color;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) c.fillRect(x, y, 1, 1);
    }
  },
  /* Solid one-colour copy, used for flashes and silhouettes. */
  tint(cv, color) {
    const out = makeCanvas(cv.width, cv.height), c = ctxOf(out);
    c.drawImage(cv, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, out.width, out.height);
    return out;
  },
  draw(g, cv, x, y, flip) {
    x = Math.round(x); y = Math.round(y);
    if (!flip) { g.drawImage(cv, x, y); return; }
    g.save();
    g.translate(x + cv.width, y);
    g.scale(-1, 1);
    g.drawImage(cv, 0, 0);
    g.restore();
  },
  /* Centred horizontally on x, resting on y. */
  drawBase(g, cv, x, y, flip) { Art.draw(g, cv, x - (cv.width >> 1), y - cv.height, flip); },
  rect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); },
  /* Hard-edged pixel circle. */
  disc(g, cx, cy, r, color) {
    cx = Math.round(cx); cy = Math.round(cy);
    g.fillStyle = color;
    const rr = (r + 0.3) * (r + 0.3);
    for (let y = -Math.floor(r); y <= r; y++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, rr - y * y)));
      g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
    }
  },
  line(g, x0, y0, x1, y1, color, size = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const o = (size - 1) >> 1;
    g.fillStyle = color;
    for (let i = 0; i <= n; i++) g.fillRect(Math.round(lerp(x0, x1, i / n)) - o, Math.round(lerp(y0, y1, i / n)) - o, size, size);
  },
  /* Light halo made of flat dithered rings - no gradients. */
  glow(r, color = PAL.y) {
    return cached('glow:' + r + color, () => {
      const cv = makeCanvas(r * 2 + 1, r * 2 + 1), c = ctxOf(cv);
      c.fillStyle = color;
      const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const v = 1 - Math.sqrt(x * x + y * y) / r;
        if (v <= 0) continue;
        const lvl = Math.floor(v * 3.2 + bayer[((y + r) & 3) * 4 + ((x + r) & 3)] / 16);
        if (lvl <= 0) continue;
        c.globalAlpha = Math.min(0.36, lvl * 0.11);
        c.fillRect(x + r, y + r, 1, 1);
      }
      return cv;
    });
  },
  drawGlow(g, x, y, r, color, alpha = 1) {
    const s = Art.glow(r, color);
    g.globalAlpha = alpha;
    g.drawImage(s, Math.round(x) - r, Math.round(y) - r);
    g.globalAlpha = 1;
  },
  /* Checkerboard darkening behind menus. */
  dim(g, alpha = 0.62) {
    g.globalAlpha = alpha;
    g.fillStyle = PAL.k;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
};

/* Palette swaps keep one sprite reusable without breaking the shared style. */
const SWAPS = {
  red: { y: 'r', h: 'p', Y: 'R', o: 'R', r: 'y', p: 'h', R: 'Y' },
  green: { y: 'g', h: 'l', Y: 'G', o: 'G' },
  ice: { y: 'i', h: 'w', Y: 'j', o: 'b' },
  violet: { y: 'v', h: 'w', Y: 'V', o: 'V', r: 'y', p: 'h', R: 'Y' },
  empty: { r: 's', h: 'E', R: 's', p: 's' },
  dark: { y: 'E', h: 'e', Y: 's', o: 's' }
};

/* ---------- Text ---------- */
const Text = {
  atlas(color) {
    return cached('font:' + color, () => {
      const cv = makeCanvas(FONT.length * 6, 8), c = ctxOf(cv);
      c.fillStyle = color;
      FONT.forEach((cols, i) => cols.forEach((bits, x) => {
        for (let y = 0; y < 8; y++) if (bits >> y & 1) c.fillRect(i * 6 + x, y, 1, 1);
      }));
      return cv;
    });
  },
  width: (str, scale = 1) => str.length * 6 * scale - scale,
  /* opts: color, align ('left' | 'center' | 'right'), scale, shadow (colour or false) */
  draw(g, str, x, y, opts = {}) {
    str = String(str).toUpperCase();
    const { color = PAL.w, align = 'left', scale = 1, shadow = PAL.k } = opts;
    if (align === 'center') x -= Text.width(str, scale) / 2;
    else if (align === 'right') x -= Text.width(str, scale);
    x = Math.round(x); y = Math.round(y);
    if (shadow) Text.run(g, str, x + scale, y + scale, Text.atlas(shadow), scale);
    Text.run(g, str, x, y, Text.atlas(color), scale);
  },
  run(g, str, x, y, atlas, s) {
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i) - 32;
      if (code > 0 && code < FONT.length) g.drawImage(atlas, code * 6, 0, 5, 8, x + i * 6 * s, y, 5 * s, 8 * s);
    }
  },
  wrap(str, cols) {
    const out = [];
    let line = '';
    for (const word of str.split(' ')) {
      if (line && line.length + word.length + 1 > cols) { out.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    }
    if (line) out.push(line);
    return out;
  },
  block(g, str, x, y, cols, opts = {}) {
    const lines = Text.wrap(str, cols);
    lines.forEach((l, i) => Text.draw(g, l, x, y + i * (opts.lead || 11), opts));
    return lines.length;
  }
};

/* Big display lettering: the pixel font is enlarged with the EPX rule, thickened,
   shaded in flat bands, outlined and capped with snow. */
function makeLogo(str, opts = {}) {
  const { snow = true, top = PAL.h, mid = PAL.y, low = PAL.Y, side = PAL.R } = opts;
  return cached('logo:' + str + mid + snow, () => {
    let w = str.length * 6, h = 7;
    let m = Array.from({ length: h }, () => new Uint8Array(w));
    [...str].forEach((ch, i) => FONT[ch.charCodeAt(0) - 32].forEach((bits, x) => {
      for (let y = 0; y < 7; y++) if (bits >> y & 1) m[y][i * 6 + x] = 1;
    }));
    for (let pass = 0; pass < 2; pass++) {
      const at = (x, y) => (m[y] && m[y][x]) || 0;
      const n = Array.from({ length: h * 2 }, () => new Uint8Array(w * 2));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1);
        n[y * 2][x * 2] = c === a && c !== d && a !== b ? a : p;
        n[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : p;
        n[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : p;
        n[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : p;
      }
      m = n; w *= 2; h *= 2;
    }
    const cv = makeCanvas(w + 8, h + 14), c = ctxOf(cv, true);
    const on = (x, y) => m[y] && (m[y][x] || m[y][x - 1]);
    const put = (x, y, col) => { c.fillStyle = col; c.fillRect(x + 2, y + 6, 1, 1); };
    for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) if (on(x, y)) { put(x + 1, y + 1, side); put(x + 2, y + 2, side); put(x + 2, y + 3, side); }
    for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) if (on(x, y)) {
      const edge = !on(x - 1, y) || !on(x, y - 1);
      put(x, y, edge ? top : y > h * 0.62 ? low : mid);
    }
    if (snow) {
      const r = seeded(7);
      for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) if (on(x, y) && !on(x, y - 1) && y < h * 0.55) {
        put(x, y - 1, PAL.w); put(x, y, PAL.w);
        if (on(x - 1, y) && on(x + 1, y)) put(x, y - 2, PAL.w);
        if (r() < 0.4) put(x, y + 1, PAL.W);
      }
    }
    Art.outline(cv, c, PAL.k);
    return cv;
  });
}

/* =============================== 4. PIP ================================ */
/* Every pose is assembled from the same head, body, arms and legs, so Pip
   always looks like Pip. Canvas is 36x38, feet centred at x = 18. */
const Pip = {
  poses: {
    idle0: {}, idle1: { bob: 1 }, blink: { eyes: 'blink' },
    lookL: { eyes: 'left' }, lookR: { eyes: 'right' },
    walk0: { legs: 'legsWalkA', bob: 1, arm: -1 }, walk1: { legs: 'legsStand' },
    walk2: { legs: 'legsWalkB', arm: 1 }, walk3: { legs: 'legsStand' },
    wave0: { back: 'up', backX: 0 }, wave1: { back: 'up', backX: -2, mouth: 'smile' },
    whistle0: { back: 'mouth', mouth: 'o', eyes: 'blink' }, whistle1: { back: 'mouth', mouth: 'o', eyes: 'blink', bob: 1 },
    jump: { legs: 'legsJump', back: 'up', mouth: 'smile' },
    party0: { back: 'up', front: 'up', eyes: 'happy', mouth: 'smile' },
    party1: { back: 'up', front: 'up', eyes: 'happy', mouth: 'smile', legs: 'legsJump', bob: -2, backX: -1 },
    fall0: { legs: 'legsFall', back: 'up', front: 'up', eyes: 'wide', mouth: 'o' },
    fall1: { legs: 'legsFall', back: 'up', front: 'up', eyes: 'wide', mouth: 'o', backX: -2 },
    up0: { back2: true, legs: 'legsWalkA', bob: 1 }, up1: { back2: true }, up2: { back2: true, legs: 'legsWalkB' }, up3: { back2: true }
  },
  get(name) {
    return cached('pip:' + name, () => {
      const o = Pip.poses[name], cv = makeCanvas(36, 38), c = ctxOf(cv);
      const bob = o.bob || 0, ox = 5, oy = 6;
      const part = (grid, x, y) => c.drawImage(Art.get(grid), x, y);
      const legs = o.legs || 'legsStand';
      part(legs, ox, oy + 28 + (legs === 'legsJump' || legs === 'legsFall' ? -1 : 0));
      part('pipBody', ox, oy + 20 + bob);
      if (o.back2) {
        c.fillStyle = PAL.g; c.fillRect(ox + 11, oy + 20 + bob, 8, 2);
        part('pipHeadBack', ox, oy + bob);
        part('armDown', ox + 6, oy + 22 + bob); part('armDown', ox + 20, oy + 22 + bob);
        return cv;
      }
      part('pipHead', ox, oy + bob);
      Pip.face(c, ox, oy + bob, o.eyes || 'open', o.mouth || 'smile');
      /* back arm */
      if (o.back === 'up') part('armUp', ox + 4 + (o.backX || 0), oy + 17 + bob);
      else if (o.back === 'mouth') {
        part('armMouth', ox + 9, oy + 19 + bob);
        c.fillStyle = PAL.k; c.fillRect(ox + 14, oy + 17 + bob, 7, 4);
        c.fillStyle = PAL.y; c.fillRect(ox + 15, oy + 18 + bob, 5, 2);
      } else part('armDown', ox + 6 + (o.arm || 0), oy + 22 + bob);
      /* front arm with lantern */
      if (o.front === 'up') part('armUp', ox + 20, oy + 17 + bob);
      else {
        part('armOut', ox + 18, oy + 22 + bob);
        part('lanternHand', ox + 22 + (o.arm || 0), oy + 23 + bob);
      }
      return cv;
    });
  },
  face(c, x, y, eyes, mouth) {
    const p = (px, py, w, h, col) => { c.fillStyle = PAL[col]; c.fillRect(x + px, y + py, w, h); };
    const L = 11, R = 17;
    for (const ex of [L, R]) {
      if (eyes === 'open') { p(ex, 14, 2, 3, 'k'); p(ex, 14, 1, 1, 'h'); }
      else if (eyes === 'left') { p(ex - 1, 14, 2, 3, 'k'); p(ex - 1, 14, 1, 1, 'h'); }
      else if (eyes === 'right') { p(ex + 1, 14, 2, 3, 'k'); p(ex + 2, 14, 1, 1, 'h'); }
      else if (eyes === 'blink') p(ex - 1, 15, 3, 1, 'k');
      else if (eyes === 'happy') { p(ex - 1, 15, 1, 1, 'k'); p(ex, 14, 1, 1, 'k'); p(ex + 1, 15, 1, 1, 'k'); }
      else if (eyes === 'wide') { p(ex - 1, 13, 3, 4, 'k'); p(ex - 1, 13, 2, 3, 'h'); p(ex, 14, 1, 2, 'k'); }
    }
    if (mouth === 'smile') { p(13, 18, 4, 1, 'k'); p(12, 17, 1, 1, 'k'); p(17, 17, 1, 1, 'k'); }
    else { p(14, 17, 2, 2, 'k'); }
  },
  /* anim: idle | walk | wave | whistle | jump | party | fall | up | look */
  draw(g, x, y, anim, t, flip) {
    let f;
    switch (anim) {
      case 'walk': f = 'walk' + frameOf(t, 9, 4); break;
      case 'up': f = 'up' + frameOf(t, 9, 4); break;
      case 'upIdle': f = 'up1'; break;
      case 'wave': f = 'wave' + frameOf(t, 6, 2); break;
      case 'whistle': f = 'whistle' + frameOf(t, 7, 2); break;
      case 'party': f = 'party' + frameOf(t, 5, 2); break;
      case 'fall': f = 'fall' + frameOf(t, 9, 2); break;
      case 'jump': f = 'jump'; break;
      case 'look': f = frameOf(t, 1.4, 2) ? 'lookR' : 'lookL'; break;
      default: f = t % 3.4 > 3.25 ? 'blink' : 'idle' + frameOf(t, 2, 2);
    }
    const cv = Pip.get(f);
    x = Math.round(x); y = Math.round(y);
    Art.draw(g, cv, flip ? x - 18 : x - 18, y - 38, flip);
  }
};

/* ============================ 5. WORLD ART ============================= */
const Env = {
  /* Banded, dithered night sky with stars and an optional moon. */
  sky(c, h, opts = {}) {
    const bands = opts.bands || [PAL.k, '#0e172b', PAL.n, '#16243f', '#1c2f50', PAL.b];
    const step = h / bands.length, r = seeded(opts.seed || 3);
    bands.forEach((col, i) => Art.rect(c, 0, Math.floor(i * step), W, Math.ceil(step) + 1, col));
    for (let i = 1; i < bands.length; i++) {
      const y0 = Math.floor(i * step);
      for (let y = -4; y < 4; y++) for (let x = 0; x < W; x++) {
        const dens = y < -2 ? 4 : 2;
        if (y < 0 && (x + y * 3 + 99) % dens === 0) Art.rect(c, x, y0 + y, 1, 1, bands[i]);
        if (y >= 0 && y < 3 && (x + y * 3) % 4 === 0) Art.rect(c, x, y0 + y, 1, 1, bands[i - 1]);
      }
    }
    for (let i = 0; i < (opts.stars === undefined ? 90 : opts.stars); i++) {
      const x = r() * W | 0, y = r() * h * 0.85 | 0, k = r();
      Art.rect(c, x, y, 1, 1, k < 0.5 ? PAL.E : k < 0.85 ? PAL.i : PAL.w);
      if (k > 0.94) { Art.rect(c, x - 1, y, 3, 1, PAL.i); Art.rect(c, x, y - 1, 1, 3, PAL.i); Art.rect(c, x, y, 1, 1, PAL.w); }
    }
    if (opts.moon) {
      const [mx, my, mr] = opts.moon;
      Art.drawGlow(c, mx, my, Math.round(mr * 2.4), PAL.i, 0.6);
      Art.disc(c, mx, my, mr, PAL.W);
      Art.disc(c, mx - 1, my - 1, mr - 1, PAL.w);
      Art.disc(c, mx - 2, my - 3, mr - 4, PAL.h);
      Art.disc(c, mx + mr * 0.35, my + mr * 0.2, mr * 0.2, PAL.W);
      Art.disc(c, mx - mr * 0.35, my + mr * 0.45, mr * 0.13, PAL.W);
      Art.disc(c, mx - mr * 0.2, my - mr * 0.4, mr * 0.12, PAL.W);
    }
  },
  hills(c, y, amp, color, cap, seed, w = W, bottom = H) {
    const r = seeded(seed), a = r() * 9, b = r() * 9;
    for (let x = 0; x < w; x++) {
      const t = x / w * TAU;
      const top = Math.round(y - (Math.sin(t * 2 + a) * 0.6 + Math.sin(t * 5 + b) * 0.3 + Math.sin(t * 11 + a) * 0.1) * amp);
      Art.rect(c, x, top, 1, bottom - top, color);
      if (cap) { Art.rect(c, x, top, 1, 2, cap); if ((x + top) % 3 === 0) Art.rect(c, x, top + 2, 1, 2, cap); }
    }
  },
  /* Rolling snow ground with flat shadow dips and sparkles. */
  snow(c, y, seed, w = W, bottom = H, cols = [PAL.w, PAL.W, PAL.i]) {
    const r = seeded(seed);
    for (let x = 0; x < w; x++) {
      const top = y + Math.round(Math.sin(x / 37 + seed) * 2 + Math.sin(x / 13 + seed) * 1);
      Art.rect(c, x, top, 1, bottom - top, cols[1]);
      Art.rect(c, x, top, 1, 3, cols[0]);
      if (x % 2) Art.rect(c, x, top + 3, 1, 1, cols[0]);
    }
    for (let i = 0; i < w * (bottom - y) / 420; i++) {
      const x = r() * w, yy = y + 7 + r() * (bottom - y - 8), l = 6 + r() * 22;
      Art.rect(c, x, yy, l, 1, r() < 0.5 ? cols[2] : cols[0]);
      if (r() < 0.5) Art.rect(c, x + 3, yy + 1, l - 6, 1, cols[2]);
    }
  },
  pine(h, seed = 1, dark = false) {
    return cached('pine' + h + '-' + seed + dark, () => {
      const w = Math.round(h * 0.62) | 1, r = seeded(seed * 97 + h), mid = w >> 1;
      const cols = dark ? [PAL.G, '#21393c', PAL.g, PAL.j, PAL.e] : [PAL.g, PAL.G, PAL.l, PAL.w, PAL.W];
      return Art.bake(w, h, c => {
        const th = Math.max(4, h * 0.1 | 0), tw = Math.max(3, h * 0.07 | 0);
        Art.rect(c, mid - (tw >> 1), h - th, tw, th, PAL.t);
        Art.rect(c, mid + (tw >> 1), h - th, 1, th, PAL.T);
        const layers = Math.max(3, Math.round(h / 13)), body = h - th + 2;
        for (let i = layers - 1; i >= 0; i--) {
          const y0 = Math.round(i / layers * body * 0.94), y1 = Math.round((i + 1) / layers * body);
          const w1 = lerp(w * 0.16, w * 0.5, (i + 1) / layers);
          const top = Math.max(0, y0 - (i ? 5 : 0)), n = y1 - top;
          for (let y = 0; y < n; y++) {
            const hw = Math.max(0, Math.round(lerp(i ? w1 * 0.3 : 0, w1, y / Math.max(1, n - 1)) - (y % 3 === 1 ? 1 : 0)));
            for (let x = -hw; x <= hw; x++) {
              const u = x / (hw + 1);
              let col = cols[0];
              if (u > 0.35 || y >= n - 2) col = cols[1];
              else if (u < -0.35 && r() < 0.45) col = cols[2];
              else if (r() < 0.1) col = cols[1];
              Art.rect(c, mid + x, top + y, 1, 1, col);
            }
          }
          /* snow resting on each tier */
          const y = top + n - 1;
          for (let x = -Math.round(w1) + 1; x < w1 - 1; x++) {
            const v = Math.sin(x * 0.9 + i * 2 + seed) + r() * 0.6;
            if (v > 0.1) {
              const d = 2 + (v > 0.9 ? 2 : v > 0.6 ? 1 : 0);
              Art.rect(c, mid + x, y - d - 1, 1, d, x > w1 * 0.3 ? cols[4] : cols[3]);
            }
          }
        }
        Art.rect(c, mid - 1, 0, 3, 3, cols[3]); Art.rect(c, mid, 0, 1, 1, cols[3]);
      });
    });
  },
  /* Cottage with thick snowy roof. cv.lights lists window centres for glows. */
  house(w, h, o = {}) {
    const key = 'house' + w + ',' + h + JSON.stringify(o);
    return cached(key, () => {
      const r = seeded(o.seed || 5), rh = Math.round(h * 0.46), wall = o.wall || PAL.t, wallD = o.wallD || PAL.T;
      const roof = o.roof || PAL.r, roofD = o.roofD || PAL.R, lights = [], ch = 9, H0 = h + ch;
      const cv = Art.bake(w, H0, c => {
        const mid = w / 2, half = y => lerp(w * 0.24, w * 0.5, y / rh);
        /* chimney */
        const cx = Math.round(w * 0.68);
        Art.rect(c, cx, 1, 9, 22, PAL.R); Art.rect(c, cx, 1, 3, 22, PAL.r);
        for (let y = 5; y < 20; y += 4) Art.rect(c, cx, y, 9, 1, PAL.T);
        Art.rect(c, cx - 1, 0, 11, 3, PAL.w); Art.rect(c, cx + 6, 1, 4, 2, PAL.W);
        c.translate(0, ch);
        /* walls */
        const wx = 5, ww = w - 10;
        Art.rect(c, wx, rh - 2, ww, h - rh + 2, wall);
        for (let y = rh + 5; y < h; y += 6) Art.rect(c, wx, y, ww, 1, wallD);
        Art.rect(c, wx + ww - 6, rh - 2, 6, h - rh + 2, wallD);
        Art.rect(c, wx, rh, 2, h - rh, PAL.T);
        Art.rect(c, wx, rh, ww, 3, wallD);
        /* roof tiles */
        for (let y = 0; y < rh; y++) {
          const hw = Math.round(half(y));
          Art.rect(c, mid - hw, y, hw * 2, 1, y % 4 === 3 ? roofD : roof);
          for (let x = -hw + ((y >> 2) % 2) * 3; x < hw; x += 6) if (y % 4 !== 3) Art.rect(c, mid + x, y, 1, 1, roofD);
          Art.rect(c, mid + hw * 0.6, y, hw * 0.4, 1, roofD);
        }
        /* snow blanket */
        for (let x = 0; x < w; x++) {
          let top = 0;
          while (top < rh && Math.abs(x + 0.5 - mid) > half(top)) top++;
          const d = 5 + Math.round(Math.sin(x * 0.5 + r() * 0.8) * 2 + r() * 2);
          Art.rect(c, x, top, 1, Math.min(d, rh - top), x > w * 0.7 ? PAL.W : PAL.w);
          Art.rect(c, x, top + d - 1, 1, 1, PAL.W);
          Art.rect(c, x, rh - 2, 1, 2 + (Math.sin(x * 0.8) > 0.4 ? 2 : 0), x > w * 0.75 ? PAL.W : PAL.w);
        }
        /* door + windows */
        const dw = 10, dh = Math.min(17, h - rh - 6), dx = Math.round(w * (o.door || 0.5) - dw / 2);
        const win = (x, y, ww2, hh) => {
          Art.rect(c, x - 1, y - 1, ww2 + 2, hh + 2, PAL.T);
          Art.rect(c, x, y, ww2, hh, o.lit ? PAL.y : PAL.s);
          if (o.lit) { Art.rect(c, x + 1, y + 1, ww2 - 3, hh - 4, PAL.h); }
          else Art.rect(c, x, y, 2, 3, PAL.E);
          Art.rect(c, x + (ww2 >> 1), y, 1, hh, PAL.T); Art.rect(c, x, y + (hh >> 1), ww2, 1, PAL.T);
          Art.rect(c, x - 2, y + hh + 1, ww2 + 4, 2, PAL.w);
          lights.push([x + (ww2 >> 1) + 1, y + (hh >> 1) + ch + 1]);
        };
        Art.rect(c, dx - 1, h - dh - 1, dw + 2, dh + 1, PAL.T);
        Art.rect(c, dx, h - dh, dw, dh, PAL.G); Art.rect(c, dx, h - dh, 3, dh, PAL.g);
        Art.rect(c, dx + dw - 3, h - (dh >> 1), 1, 2, PAL.y);
        Art.rect(c, dx + 3, h - dh + 3, 4, 4, PAL.l); Art.rect(c, dx + 4, h - dh + 4, 2, 2, PAL.G); Art.rect(c, dx + 4, h - dh + 7, 2, 1, PAL.r);
        const wy = rh + 6, wh = Math.min(11, h - rh - 12);
        for (let x = wx + 5; x + 9 < wx + ww - 3; x += 17) if (x + 11 < dx - 1 || x > dx + dw + 2) win(x, wy, 9, wh);
        /* attic window */
        if (rh > 24) win(Math.round(mid) - 4, Math.round(rh * 0.5), 7, 7);
      });
      cv.lights = lights;
      return cv;
    });
  },
  lamp(lit) {
    return cached('lamp' + lit, () => Art.bake(16, 52, c => {
      Art.rect(c, 7, 16, 2, 34, PAL.E); Art.rect(c, 7, 16, 1, 34, PAL.e);
      Art.rect(c, 5, 44, 6, 2, PAL.e); Art.rect(c, 4, 48, 8, 4, PAL.E); Art.rect(c, 3, 50, 10, 2, PAL.w);
      Art.rect(c, 4, 14, 8, 2, PAL.E);
      Art.rect(c, 4, 5, 8, 9, lit ? PAL.y : PAL.s); if (lit) Art.rect(c, 5, 6, 5, 6, PAL.h); else Art.rect(c, 5, 6, 2, 3, PAL.E);
      Art.rect(c, 7, 5, 1, 9, PAL.E);
      Art.rect(c, 3, 3, 10, 2, PAL.E); Art.rect(c, 5, 1, 6, 2, PAL.w); Art.rect(c, 3, 2, 10, 2, PAL.w); Art.rect(c, 7, 0, 2, 1, PAL.w);
      Art.rect(c, 5, 22, 6, 3, PAL.r); Art.rect(c, 7, 22, 2, 5, PAL.R);
    }));
  },
  drawLamp(g, x, y, lit, t = 0) {
    if (lit) Art.drawGlow(g, x, y - 43, 24 + (frameOf(t, 3, 2)), PAL.y, 0.9);
    Art.drawBase(g, Env.lamp(lit), x, y + 1);
  },
  /* Hanging string of coloured bulbs between two points. */
  bulbs(g, x0, y0, x1, y1, sag, t, on = true) {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 11)), cols = [PAL.r, PAL.y, PAL.l, PAL.i];
    const at = u => [lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag];
    for (let i = 0; i < n * 5; i++) { const [x, y] = at(i / (n * 5)); Art.rect(g, x, y, 2, 1, PAL.k); }
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i + 0.5) / n), lit = on && (i + frameOf(t, 1.6, 2)) % 2 === 0;
      if (lit) Art.drawGlow(g, x, y + 3, 7, cols[i % 4], 0.8);
      Art.rect(g, x - 1, y + 1, 3, 1, PAL.k);
      Art.rect(g, x - 1, y + 2, 3, 3, on ? cols[i % 4] : PAL.E);
      Art.rect(g, x, y + 5, 1, 1, on ? cols[i % 4] : PAL.E);
      if (lit) Art.rect(g, x - 1, y + 2, 1, 1, PAL.h);
    }
  },
  cloud(w, h, storm, seed = 1) {
    return cached('cloud' + w + h + storm + seed, () => Art.bake(w, h, c => {
      const r = seeded(seed), cols = storm ? [PAL.V, PAL.v, PAL.s] : [PAL.W, PAL.w, PAL.i];
      const puffs = [];
      const n = Math.round(w / 9);
      for (let i = 0; i <= n; i++) {
        const u = i / n, R = h * (0.2 + 0.24 * Math.sin(u * Math.PI)) + r() * 2;
        puffs.push([clamp(u * w, R + 1, w - R - 2), h - R - 2, R]);
      }
      Art.rect(c, w * 0.16, h * 0.62, w * 0.68, h * 0.38 - 1, cols[2]); Art.rect(c, w * 0.16, h * 0.5, w * 0.68, h * 0.38, cols[0]);
      puffs.forEach(([x, y, q]) => Art.disc(c, x, y + 1, q, cols[2]));
      puffs.forEach(([x, y, q]) => Art.disc(c, x, y - 1, q - 0.5, cols[0]));
      puffs.forEach(([x, y, q]) => Art.disc(c, x - 1, y - 3, q * 0.7, cols[1]));
    }));
  },
  balloon() {
    return cached('balloon', () => Art.bake(28, 40, c => {
      Art.disc(c, 13, 13, 13, PAL.r); Art.disc(c, 11, 11, 9, PAL.p);
      for (let y = 0; y < 27; y++) { const hw = Math.sqrt(Math.max(0, 170 - (y - 13) * (y - 13))) * 0.38; Art.rect(c, 13 - hw, y, hw * 2 + 1, 1, PAL.w); }
      Art.disc(c, 13, 13, 4, PAL.y);
      Art.rect(c, 17, 20, 6, 3, PAL.R); Art.rect(c, 8, 26, 11, 2, PAL.Y);
      Art.rect(c, 8, 28, 1, 5, PAL.Y); Art.rect(c, 18, 28, 1, 5, PAL.Y);
      Art.rect(c, 7, 32, 13, 7, PAL.t); Art.rect(c, 7, 32, 13, 2, PAL.Y); Art.rect(c, 15, 34, 5, 5, PAL.T);
    }));
  },

  /* Snowy village street used by station 1, the story cards and the finale. */
  village(lit, openCentre) {
    return cached('village' + lit + openCentre, () => {
      const cv = makeCanvas(W, H), c = ctxOf(cv);
      Env.sky(c, 200, { moon: openCentre ? [444, 92, 15] : [416, 46, 17], seed: 11 });
      Env.hills(c, 158, 22, '#1d3152', PAL.j, 4);
      for (let i = 0; i < 26; i++) { const x = i * 19 + (i * 7 % 11); Art.drawBase(c, Env.pine(26 + (i * 13) % 16, i % 4, true), x, 184 + (i % 3) * 3); }
      const glowAll = [];
      const put = (x, y, h) => { Art.draw(c, h, x, y - h.height); if (lit) h.lights.forEach(l => glowAll.push([x + l[0], y - h.height + l[1]])); };
      put(-14, 212, Env.house(84, 62, { lit, seed: 2, door: 0.62 }));
      put(66, 206, Env.house(62, 50, { lit, seed: 3, wall: PAL.j, wallD: '#456a88', roof: PAL.g, roofD: PAL.G, door: 0.3 }));
      if (!openCentre) {
        put(134, 203, Env.house(52, 44, { lit, seed: 8, wall: PAL.v, wallD: PAL.V, roof: PAL.R, roofD: PAL.T, door: 0.7 }));
        put(196, 203, Env.house(66, 48, { lit, seed: 4, wall: PAL.Y, wallD: PAL.o, door: 0.5 }));
        put(272, 203, Env.house(54, 44, { lit, seed: 9, wall: PAL.j, wallD: '#456a88', roof: PAL.g, roofD: PAL.G, door: 0.3 }));
      }
      put(346, 206, Env.house(62, 52, { lit, seed: 6, wall: PAL.v, wallD: PAL.V, door: 0.6 }));
      put(410, 212, Env.house(88, 66, { lit, seed: 7, wall: PAL.t, wallD: PAL.T, roof: PAL.g, roofD: PAL.G, door: 0.4 }));
      Art.drawBase(c, Env.pine(58, 2), 60, 218); Art.drawBase(c, Env.pine(50, 3), 414, 216); Art.drawBase(c, Env.pine(44, 1), 338, 212);
      const g3 = lit ? [PAL.w, PAL.W, PAL.i] : [PAL.i, PAL.j, '#4c7391'];
      Env.snow(c, 208, 5, W, H, g3);
      /* trodden path */
      for (let y = 214; y < H; y++) { const w = 26 + (y - 214) * 1.5; Art.rect(c, W / 2 - w + Math.sin(y / 5) * 3, y, w * 2, 1, (y % 5 === 0) ? g3[2] : g3[1]); }
      glowAll.forEach(([x, y]) => Art.drawGlow(c, x, y, 15, PAL.y, 0.85));
      if (lit) for (const x of [40, 150, 330, 440]) Art.drawGlow(c, x, 222, 26, PAL.y, 0.5);
      return cv;
    });
  }
};

/* ---------- The Noel Express ---------- */
const Train = {
  loco() {
    return cached('loco', () => Art.bake(196, 88, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      /* frame */
      R(6, 62, 172, 6, 's'); R(6, 62, 172, 1, 'E'); R(20, 68, 140, 5, 'n');
      /* cab */
      R(8, 14, 48, 50, 'r'); R(8, 14, 3, 50, 'p'); R(48, 14, 8, 50, 'R'); R(8, 58, 48, 4, 'R');
      R(8, 42, 48, 1, 'y'); R(8, 55, 48, 1, 'y');
      R(16, 18, 30, 21, 'y'); R(18, 20, 26, 17, 's'); R(18, 20, 6, 4, 'E'); R(30, 20, 2, 17, 'Y');
      R(16, 39, 30, 2, 'Y');
      R(2, 9, 60, 5, 's'); R(4, 6, 56, 4, 'w'); R(8, 4, 46, 3, 'w'); R(2, 9, 60, 1, 'W'); R(40, 6, 20, 3, 'W');
      for (let x = 5; x < 60; x += 9) R(x, 13, 2, 2 + x % 3, 'w');
      /* number plate */
      R(22, 45, 20, 9, 'Y'); R(23, 46, 18, 7, 'n');
      Text.draw(c, '25', 27, 46, { color: PAL.y, shadow: false });
      /* boiler, shaded in flat bands */
      R(56, 27, 92, 35, 'r'); R(56, 26, 92, 2, 'R'); R(56, 29, 92, 4, 'p'); R(60, 30, 80, 1, 'h');
      R(56, 47, 92, 8, '#9a4149'); R(56, 55, 92, 7, 'R');
      for (const x of [70, 98, 126]) { R(x, 26, 3, 36, 'y'); R(x + 2, 26, 1, 36, 'Y'); R(x, 29, 2, 3, 'h'); R(x, 55, 3, 7, 'o'); }
      /* running board */
      R(54, 60, 122, 3, 'Y'); R(54, 60, 122, 1, 'y');
      /* smokebox */
      R(146, 25, 26, 37, 's'); R(146, 27, 26, 4, 'e'); R(148, 28, 20, 1, 'W'); R(146, 52, 26, 10, 'n'); R(146, 25, 3, 37, 'E');
      R(172, 29, 4, 29, 'E'); R(172, 33, 4, 6, 'e'); R(176, 38, 3, 9, 'Y'); R(176, 38, 3, 3, 'y');
      /* funnel */
      R(152, 8, 13, 18, 's'); R(153, 8, 3, 18, 'e'); R(161, 8, 4, 18, 'n'); R(149, 3, 19, 6, 'R'); R(149, 3, 19, 2, 'r'); R(149, 8, 19, 1, 'Y');
      R(150, 22, 17, 4, 'Y'); R(150, 22, 17, 1, 'y');
      /* domes + bell */
      R(108, 16, 14, 11, 'y'); R(110, 13, 10, 4, 'y'); R(110, 14, 3, 11, 'h'); R(118, 16, 4, 11, 'Y'); R(106, 24, 18, 3, 'Y'); R(112, 12, 6, 2, 'w');
      R(82, 18, 12, 9, 'r'); R(84, 15, 8, 4, 'r'); R(84, 17, 2, 8, 'p'); R(91, 18, 3, 9, 'R'); R(84, 14, 8, 2, 'w');
      R(134, 14, 1, 12, 'E'); R(142, 14, 1, 12, 'E'); R(134, 13, 9, 1, 'E'); R(136, 15, 5, 6, 'y'); R(135, 21, 7, 2, 'Y'); R(138, 23, 1, 2, 'o');
      /* headlight */
      R(172, 20, 11, 11, 'E'); R(173, 17, 8, 3, 's'); R(180, 21, 4, 9, 'Y'); R(174, 22, 3, 7, 'e');
      /* cow catcher */
      for (let y = 0; y < 21; y++) { const w = 6 + y * 0.75; R(174, 65 + y, w, 1, y % 5 === 0 ? 'y' : 'r'); }
      for (let i = 0; i < 4; i++) Art.line(c, 176, 66, 178 + i * 4.4, 85, PAL.R, 1);
      R(172, 62, 14, 4, 'R'); R(172, 62, 14, 1, 'p');
      /* steps */
      R(12, 64, 14, 3, 'E'); R(12, 74, 14, 3, 'E'); R(12, 64, 2, 12, 'E');
      /* cylinders */
      R(146, 64, 24, 12, 'R'); R(146, 64, 24, 3, 'r'); R(146, 75, 24, 1, 'y'); R(148, 65, 18, 1, 'p');
      /* garland */
      for (let x = 58; x < 146; x++) { const y = 40 + Math.round(Math.abs(Math.sin((x - 58) / 14 * Math.PI / 2)) * 6); R(x, y, 1, 4, x % 3 ? 'g' : 'l'); R(x, y + 3, 1, 1, 'G'); }
      /* snow */
      R(58, 25, 24, 2, 'w'); R(94, 25, 12, 2, 'w'); R(149, 2, 19, 2, 'w'); R(174, 16, 8, 2, 'w'); R(100, 59, 20, 1, 'w');
    }));
  },
  tender() {
    return cached('tender', () => Art.bake(70, 74, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      const gifts = [['', 6, 2], ['green', 24, 0], ['violet', 43, 3], ['ice', 15, 7], ['', 34, 8]];
      gifts.forEach(([s, x, y]) => c.drawImage(Art.get('gift', s), x, y));
      R(2, 22, 66, 28, 'r'); R(2, 22, 66, 3, 'p'); R(2, 40, 66, 10, 'R'); R(2, 26, 66, 1, 'y'); R(2, 45, 66, 1, 'y');
      R(0, 20, 70, 3, 'w'); R(12, 23, 8, 2, 'w'); R(40, 23, 14, 2, 'w');
      for (const x of [10, 32, 54]) { R(x, 22, 2, 28, 'R'); }
      R(0, 50, 70, 5, 's'); R(-2, 53, 6, 3, 'E'); R(66, 53, 6, 3, 'E');
      Text.draw(c, 'NOEL', 24, 31, { color: PAL.y, shadow: PAL.R });
    }));
  },
  coach(lit) {
    return cached('coach' + lit, () => Art.bake(124, 74, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      R(2, 12, 120, 40, 'g'); R(2, 12, 120, 2, 'l'); R(2, 40, 120, 12, 'G'); R(2, 38, 120, 1, 'y'); R(2, 48, 120, 1, 'y');
      R(0, 7, 124, 6, 'R'); R(3, 3, 118, 5, 'w'); R(8, 1, 108, 3, 'w'); R(3, 7, 118, 1, 'W');
      for (let x = 6; x < 118; x += 7) R(x, 12, 2, 1 + x % 4, 'w');
      for (let i = 0; i < 5; i++) {
        const x = 9 + i * 22;
        R(x - 1, 17, 18, 18, 'Y'); R(x, 18, 16, 16, lit ? 'y' : 's'); if (lit) R(x + 2, 20, 12, 10, 'h'); else R(x, 18, 4, 4, 'E');
        R(x, 18, 3, 16, 'r'); R(x + 13, 18, 3, 16, 'r'); R(x, 18, 16, 2, 'r'); R(x + 8, 20, 1, 14, 'Y');
      }
      R(0, 52, 124, 4, 's');
    }));
  },
  wheel(r, f) {
    return cached('wheel' + r + '-' + f, () => Art.bake(r * 2 + 1, r * 2 + 1, c => {
      Art.disc(c, r, r, r, PAL.e); Art.disc(c, r, r, r - 1, PAL.E); Art.disc(c, r, r, r - 2, PAL.R); Art.disc(c, r, r, r - 3, PAL.n);
      const n = r > 8 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const a = (f / 8 + i) * Math.PI / n, dx = Math.cos(a) * (r - 3), dy = Math.sin(a) * (r - 3);
        Art.line(c, r - dx, r - dy, r + dx, r + dy, PAL.r, r > 8 ? 2 : 1);
      }
      Art.disc(c, r, r, r > 8 ? 3 : 2, PAL.Y); Art.rect(c, r - 1, r - 1, 2, 2, PAL.y);
    }));
  },
  wheelAt(g, cx, base, r, dist) {
    const f = ((Math.floor(dist / (r * Math.PI / (r > 8 ? 4 : 2)) * 8) % 8) + 8) % 8;
    Art.draw(g, Train.wheel(r, f), cx - r - 1, base - r * 2 - 1);
  },
  /* x = left edge of the engine, y = rail top. opts: dist, lights, cars, t, driver */
  draw(g, x, y, o = {}) {
    const dist = o.dist || 0, lit = !!o.lights, t = o.t || 0;
    const jig = o.moving ? frameOf(t, 10, 2) : 0;
    let cx = x - 74;
    if (o.cars !== 0) {
      Art.draw(g, Train.tender(), cx, y - 67 + jig);
      for (const w of [14, 54]) Train.wheelAt(g, cx + w, y, 7, dist);
      for (let i = 0; i < (o.cars === undefined ? 1 : o.cars); i++) {
        cx -= 129;
        Art.draw(g, Train.coach(lit), cx, y - 68 + jig);
        if (lit) for (let k = 0; k < 5; k++) Art.drawGlow(g, cx + 18 + k * 22, y - 43, 14, PAL.y, 0.6);
        for (const w of [16, 34, 92, 110]) Train.wheelAt(g, cx + w, y, 7, dist);
      }
    }
    Art.draw(g, Train.loco(), x, y - 88 + jig);
    if (lit) {
      Art.rect(g, x + 19, y - 67 + jig, 26, 17, PAL.y); Art.rect(g, x + 21, y - 65 + jig, 22, 12, PAL.h); Art.rect(g, x + 31, y - 67 + jig, 2, 17, PAL.Y);
      Art.drawGlow(g, x + 32, y - 58, 22, PAL.y, 0.7);
    }
    if (o.driver) {
      g.save(); g.beginPath(); g.rect(x + 19, y - 67 + jig, 26, 17); g.clip();
      Pip.draw(g, x + 30, y - 35 + jig, 'wave', t); g.restore();
    }
    /* garland bulbs */
    const cols = [PAL.y, PAL.r, PAL.i, PAL.h];
    for (let i = 0; i < 7; i++) {
      const bx = x + 65 + i * 13, by = y - 88 + jig + 45 + (i % 2 ? -1 : 1);
      const on = lit && (i + frameOf(t, 3, 2)) % 2 === 0;
      Art.rect(g, bx, by, 2, 3, on || !lit ? cols[i % 4] : PAL.Y);
      if (on) Art.drawGlow(g, bx + 1, by + 1, 6, cols[i % 4], 0.8);
    }
    /* driving wheels and rod */
    const wx = [x + 66, x + 97, x + 128];
    wx.forEach(q => Train.wheelAt(g, q, y, 13, dist));
    Train.wheelAt(g, x + 35, y, 8, dist); Train.wheelAt(g, x + 155, y, 6, dist); Train.wheelAt(g, x + 171, y, 6, dist);
    const a = dist / 13, rx = Math.cos(a) * 6, ry = Math.sin(a) * 6;
    Art.rect(g, wx[0] + rx - 2, y - 15 + ry, 67, 4, PAL.k); Art.rect(g, wx[0] + rx - 1, y - 14 + ry, 65, 2, PAL.W);
    Art.rect(g, wx[2] + rx, y - 14 + ry * 0.6, 26 - rx, 2, PAL.W);
    /* lamp */
    if (lit) {
      Art.rect(g, x + 181, y - 66 + jig, 4, 9, PAL.h);
      g.globalAlpha = 0.16; g.fillStyle = PAL.y;
      for (let i = 0; i < 90; i++) g.fillRect(Math.round(x + 186 + i), Math.round(y - 62 - i * 0.12), 1, Math.round(4 + i * 0.5));
      g.globalAlpha = 1;
      Art.drawGlow(g, x + 184, y - 62, 18, PAL.h, 1);
    }
  },
  funnel: (x, y) => [x + 159, y - 88]
};

/* Main menu scenery, painted once as three layers for parallax. */
const Depot = {
  back() {
    return cached('depotBack', () => {
      const cv = makeCanvas(W, H), c = ctxOf(cv);
      Env.sky(c, 190, { moon: [428, 38, 19], seed: 21, stars: 130 });
      Env.hills(c, 142, 24, '#1a2c4b', '#4d7490', 9);
      Env.hills(c, 164, 14, '#22395b', PAL.j, 12);
      return cv;
    });
  },
  trees() {
    return cached('depotTrees', () => {
      const cv = makeCanvas(W * 2, H), c = ctxOf(cv), r = seeded(31);
      for (let i = 0; i < 66; i++) Art.drawBase(c, Env.pine(34 + (r() * 5 | 0) * 6, 1 + (i % 5), true), i * 15 + r() * 8, 190 + r() * 6);
      for (let i = 0; i < 24; i++) Art.drawBase(c, Env.pine(52 + (r() * 4 | 0) * 8, 1 + (i % 5)), i * 42 + r() * 16, 200);
      return cv;
    });
  },
  building() {
    return cached('depotBuilding', () => {
      const lights = [];
      const cv = Art.bake(196, 142, c => {
        const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
        const win = (x, y, w, h) => {
          R(x - 2, y - 2, w + 4, h + 4, 'T'); R(x, y, w, h, 'y'); R(x + 2, y + 2, w - 4, h - 7, 'h');
          R(x + (w >> 1), y, 1, h, 'T'); R(x, y + (h * 0.45 | 0), w, 1, 'T'); R(x, y, 1, 1, 'T'); R(x + w - 1, y, 1, 1, 'T');
          R(x - 3, y + h + 2, w + 6, 2, 'w'); lights.push([x + (w >> 1), y + (h >> 1)]);
        };
        /* long hall */
        R(6, 82, 184, 58, 't'); for (let y = 86; y < 140; y += 5) { R(6, y, 184, 1, 'T'); }
        for (let y = 86, k = 0; y < 140; y += 5, k++) for (let x = 6 + (k % 2) * 6; x < 190; x += 12) R(x, y, 1, 5, 'T');
        R(6, 128, 184, 12, 'E'); R(6, 128, 184, 1, 'e'); for (let x = 14; x < 190; x += 14) R(x, 129, 1, 11, 's');
        /* hall roof */
        for (let y = 0; y < 26; y++) { const i = 14 - y * 0.6; R(i, 58 + y, 196 - i * 2, 1, y % 5 === 4 ? 'T' : 'R'); if (y % 5 !== 4) for (let x = i + (y / 5 | 0) % 2 * 4; x < 196 - i; x += 8) R(x, 58 + y, 1, 1, 'T'); }
        for (let x = 4; x < 192; x++) { const d = 9 + Math.sin(x * 0.21) * 3 + Math.sin(x * 0.7) * 1.4; const i = Math.max(0, (14 - Math.min(x, 195 - x)) / 0.6); R(x, 56 + i, 1, Math.max(2, d - i * 0.4), 'w'); R(x, 56 + i + Math.max(2, d - i * 0.4) - 1, 1, 1, 'W'); }
        R(0, 83, 196, 3, 'w'); for (let x = 1; x < 195; x += 5) R(x, 86, 2, 1 + (x * 7) % 5, x % 2 ? 'w' : 'i');
        /* clock tower */
        R(70, 34, 56, 106, '#7f4a3a'); R(70, 34, 4, 106, 'Y'); R(118, 34, 8, 106, 'T');
        for (let y = 40, k = 0; y < 140; y += 5, k++) { R(74, y, 44, 1, 'T'); for (let x = 76 + (k % 2) * 5; x < 118; x += 10) R(x, y, 1, 5, 'T'); }
        for (let y = 0; y < 34; y++) { const hw = 2 + y * 0.92; R(98 - hw, 2 + y, hw * 2, 1, y % 5 === 4 ? 'T' : 'R'); }
        for (let y = 0; y < 34; y++) { const hw = 2 + y * 0.92, d = 5 + Math.sin(y * 0.8) * 2; R(98 - hw, 2 + y, Math.min(hw * 2, d + 3), 1, 'w'); R(98 + hw - Math.min(hw, d), 2 + y, Math.min(hw, d), 1, 'W'); }
        R(64, 35, 68, 3, 'w'); for (let x = 66; x < 130; x += 6) R(x, 38, 2, 2 + x % 3, 'w');
        Art.disc(c, 98, 54, 13, PAL.k); Art.disc(c, 98, 54, 12, PAL.Y); Art.disc(c, 98, 54, 10, PAL.h);
        for (let i = 0; i < 12; i++) R(98 + Math.sin(i / 6 * Math.PI) * 8, 54 - Math.cos(i / 6 * Math.PI) * 8, 1, 1, 'T');
        Art.line(c, 98, 54, 98, 47, PAL.k, 1); Art.line(c, 98, 54, 94, 51, PAL.k, 1); R(97, 53, 3, 3, 'r');
        lights.push([98, 54]);
        /* sign */
        R(68, 72, 60, 15, 'k'); R(69, 73, 58, 13, 'G'); R(69, 73, 58, 1, 'g'); R(70, 71, 56, 2, 'w');
        Text.draw(c, 'NOEL ST.', 75, 76, { color: PAL.y, shadow: false });
        /* arch door */
        R(84, 100, 28, 40, 'T'); R(86, 98, 24, 42, 'T'); R(87, 102, 22, 38, 'G'); R(87, 102, 10, 38, 'g'); R(98, 102, 1, 38, 'T');
        R(89, 105, 7, 10, 'y'); R(101, 105, 7, 10, 'y'); R(95, 122, 1, 3, 'y'); R(101, 122, 1, 3, 'y');
        c.drawImage(Art.get('wreath'), 91, 90); lights.push([98, 110]);
        win(16, 95, 16, 24); win(44, 95, 16, 24); win(136, 95, 16, 24); win(164, 95, 16, 24);
      });
      cv.lights = lights;
      return cv;
    });
  },
  ground() {
    return cached('depotGround', () => {
      const cv = makeCanvas(W, 80), c = ctxOf(cv), y0 = 190;
      c.translate(0, -y0);
      Env.snow(c, 193, 14, W, 214);
      /* track */
      Art.rect(c, 0, 208, W, 12, PAL.E); for (let x = 0; x < W; x += 3) Art.rect(c, x, 209 + (x * 7) % 9, 2, 1, x % 2 ? PAL.e : PAL.s);
      for (let x = 2; x < W; x += 16) { Art.rect(c, x, 211, 10, 6, PAL.T); Art.rect(c, x, 211, 10, 1, PAL.t); Art.rect(c, x + 2, 211, 5, 1, PAL.w); }
      Art.rect(c, 0, 209, W, 2, PAL.W); Art.rect(c, 0, 211, W, 1, PAL.k);
      Env.snow(c, 219, 3);
      return cv;
    });
  }
};

/* ========================= 6. ANIMATION MANAGER ======================== */
class Fx {
  constructor() { this.parts = []; this.pops = []; this.shakeT = 0; }
  add(p) { if (this.parts.length < 220) this.parts.push(Object.assign({ vx: 0, vy: 0, g: 0, age: 0, life: 1, size: 1, kind: 'px', color: PAL.w }, p)); }
  burst(x, y, n, colors, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), s = rand(0.3, 1) * (o.speed || 70);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 20), g: o.g === undefined ? 120 : o.g, life: rand(0.4, 1) * (o.life || 0.8), size: pick([1, 2, 2, 3]), color: pick(colors), kind: o.kind || 'px' });
    }
  }
  sparkle(x, y, color = PAL.h) { this.add({ x, y, life: 0.5, color, kind: 'twinkle' }); }
  smoke(x, y, o = {}) { this.add({ x, y, vx: (o.vx || -10) + rand(-4, 4), vy: o.vy === undefined ? rand(-26, -16) : o.vy, life: o.life || rand(1.4, 2.3), size: o.size || rand(3, 5), grow: o.grow || 4.5, kind: 'smoke', color: o.color || pick([PAL.W, PAL.i, PAL.e]) }); }
  text(x, y, str, color = PAL.y) { this.pops.push({ x, y, str, color, age: 0 }); }
  shake(t = 0.25) { this.shakeT = t; }
  update(dt) {
    this.shakeT = Math.max(0, this.shakeT - dt);
    for (const p of this.parts) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'smoke') { p.size += p.grow * dt; p.vx *= 1 - dt * 0.4; p.vy *= 1 - dt * 0.4; } }
    this.parts = this.parts.filter(p => p.age < p.life);
    for (const p of this.pops) p.age += dt;
    this.pops = this.pops.filter(p => p.age < 1.1);
  }
  offset() { return this.shakeT > 0 ? [Math.round(rand(-2, 2)), Math.round(rand(-2, 2))] : [0, 0]; }
  draw(g, ox = 0, oy = 0) {
    for (const p of this.parts) {
      const x = p.x - ox, y = p.y - oy, u = p.age / p.life;
      if (p.kind === 'smoke') {
        g.globalAlpha = u < 0.35 ? 0.8 : u < 0.65 ? 0.5 : 0.24;
        Art.disc(g, x, y, p.size, p.color);
        if (u < 0.65) Art.disc(g, x - p.size * 0.25, y - p.size * 0.3, p.size * 0.5, PAL.w);
        g.globalAlpha = 1;
      } else if (p.kind === 'twinkle') {
        const s = u < 0.3 ? 1 : u < 0.7 ? 3 : 2;
        Art.rect(g, x - s, y, s * 2 + 1, 1, p.color); Art.rect(g, x, y - s, 1, s * 2 + 1, p.color); Art.rect(g, x, y, 1, 1, PAL.w);
      } else if (u < 0.7 || frameOf(p.age, 16, 2)) Art.rect(g, x, y, p.size, p.size, p.color);
    }
    for (const p of this.pops) Text.draw(g, p.str, p.x - ox, p.y - oy - easeOut(Math.min(1, p.age * 1.6)) * 16, { color: p.color, align: 'center' });
  }
}

class Snow {
  constructor(n = 60, color = PAL.w) {
    this.color = color;
    this.f = Array.from({ length: n }, () => ({ x: rand(0, W), y: rand(0, H), z: rand(0.4, 1), p: rand(0, 9) }));
  }
  update(dt, wind = -8, fall = 1) {
    for (const f of this.f) {
      f.p += dt;
      f.y += (14 + f.z * 26) * dt * fall;
      f.x += (wind * f.z + Math.sin(f.p * 1.3) * 7) * dt;
      if (f.y > H) { f.y = -3; f.x = rand(0, W); } else if (f.y < -4) f.y = H;
      if (f.x < -3) f.x += W + 5; else if (f.x > W + 2) f.x -= W + 5;
    }
  }
  draw(g) {
    for (const f of this.f) {
      const s = f.z > 0.75 ? 2 : 1;
      g.fillStyle = f.z < 0.55 ? (this.color === PAL.w ? PAL.i : PAL.Y) : this.color;
      g.fillRect(f.x | 0, f.y | 0, s, s);
    }
  }
}

/* ============================ 7. AUDIO MANAGER ========================= */
const NOTE = (() => {
  const names = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return s => {
    const m = /^([A-G])(#|b)?(\d)$/.exec(s);
    return 440 * Math.pow(2, (names[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] - 4) * 12 - 9) / 12);
  };
})();
const CHORDS = { C: 'C3 E4 G4', G: 'G2 D4 G4', D: 'D3 F#4 A4', Em: 'E3 G4 B4', Am: 'A2 E4 A4', F: 'F2 F4 A4', Dm: 'D3 F4 A4', A: 'A2 E4 A4', Bm: 'B2 F#4 B4', E: 'E3 G#4 B4' };

/* Original tunes. One token per eighth note, "." = let the last note ring. */
const TUNES = {
  menu: {
    bpm: 104, beats: 6, wave: 'triangle',
    lead: 'D5 . B4 . D5 . G5 . . . F#5 . E5 . C5 . E5 . D5 . . . . . B4 . D5 . G5 . A5 . G5 . E5 . D5 . B4 . G4 . A4 . . . . . ' +
      'D5 . B4 . D5 . G5 . . . A5 . B5 . A5 . G5 . E5 . . . . . C5 . E5 . G5 . F#5 . D5 . E5 . G5 . . . . . . . . . . .',
    chords: 'G Em C G Em Am G D G Em G C Am D G G'
  },
  play: {
    bpm: 128, beats: 8, wave: 'square',
    lead: 'G4 . C5 . E5 . D5 C5 A4 . C5 . A4 . G4 . F4 . A4 . C5 . B4 A4 G4 . . . D5 . . . E5 . E5 D5 C5 . G4 . A4 . B4 . C5 . A4 . D5 . C5 . B4 . D5 . C5 . . . . . . .',
    chords: 'C Am F G C Am G C'
  },
  star: {
    bpm: 84, beats: 6, wave: 'triangle',
    lead: 'E5 . . . D5 . B4 . . . . . C5 . . . B4 . A4 . . . . . A4 . C5 . E5 . D5 . . . B4 . C5 . B4 . A4 . B4 . . . . .',
    chords: 'Em G C Am Am G Am E'
  },
  finale: {
    bpm: 138, beats: 8, wave: 'square',
    lead: 'D5 . F#5 . A5 . F#5 . G5 . B5 . A5 . . . B5 . A5 G5 F#5 . D5 . E5 . F#5 . E5 . . . F#5 . A5 . D5 . F#5 . G5 . F#5 E5 D5 . B4 . A4 . D5 . F#5 . E5 . D5 . . . . . . .',
    chords: 'D G D A D G A D'
  }
};

const Sound = {
  ctx: null, vol: 0.6, muted: false, tune: null, want: null, step: 0, next: 0, timer: 0,
  /* Browsers only allow sound after a click, tap or key press. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp); comp.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = 0.42; this.musicBus.connect(this.master);
      const n = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
      this.ambience();
      this.timer = setInterval(() => this.pump(), 50);
      if (this.want) { const w = this.want; this.want = null; this.music(w); }
    }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  },
  apply() { if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol * this.vol, this.ctx.currentTime, 0.02); },
  toggle() { this.muted = !this.muted; this.apply(); Save.settings(); },
  setVol(v) { this.vol = clamp(Math.round(v * 5) / 5, 0, 1); this.muted = this.vol === 0; this.apply(); Save.settings(); },
  tone(f, d = 0.1, o = {}) {
    if (!this.ctx) return;
    const { type = 'square', v = 0.16, at = 0, to = 0, bus = this.master, att = 0.004 } = o;
    const t = o.time || this.ctx.currentTime + at, os = this.ctx.createOscillator(), a = this.ctx.createGain();
    os.type = type; os.frequency.setValueAtTime(f, t);
    if (to) os.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(0.0001, t);
    a.gain.linearRampToValueAtTime(v, t + att);
    a.gain.exponentialRampToValueAtTime(0.0008, t + d);
    os.connect(a); a.connect(bus); os.start(t); os.stop(t + d + 0.03);
  },
  hiss(d = 0.2, o = {}) {
    if (!this.ctx) return;
    const { v = 0.2, f = 2000, to = 0, q = 0.8, at = 0, type = 'bandpass', bus = this.master } = o;
    const t = o.time || this.ctx.currentTime + at, s = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), a = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0008, t + d);
    s.connect(fl); fl.connect(a); a.connect(bus); s.start(t, Math.random()); s.stop(t + d + 0.02);
  },
  /* Soft wind that sits under every screen. */
  ambience() {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), a = this.ctx.createGain(), l = this.ctx.createOscillator(), lg = this.ctx.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 1.2; a.gain.value = 0.045;
    l.frequency.value = 0.13; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency);
    s.connect(f); f.connect(a); a.connect(this.master); s.start(); l.start();
  },
  sfx(name) {
    if (!this.ctx) return;
    const T = this.tone.bind(this), N = this.hiss.bind(this);
    const seq = (notes, gap, d, o = {}) => notes.forEach((n, i) => T(NOTE(n), d, Object.assign({ at: i * gap }, o)));
    switch (name) {
      case 'move': T(660, 0.05, { v: 0.07 }); break;
      case 'click': T(520, 0.05, { v: 0.12 }); T(780, 0.08, { v: 0.12, at: 0.045 }); break;
      case 'deny': T(180, 0.12, { v: 0.12 }); T(140, 0.14, { v: 0.12, at: 0.09 }); break;
      case 'whistle': for (const [f, v] of [[622, 0.1], [740, 0.09], [932, 0.07]]) { T(f, 0.28, { type: 'triangle', v, att: 0.04, to: f * 1.02 }); T(f, 0.95, { type: 'triangle', v, att: 0.05, at: 0.34, to: f * 0.95 }); } N(1.2, { v: 0.05, f: 2600, q: 2 }); break;
      case 'steam': N(0.9, { v: 0.22, f: 3400, to: 900, q: 0.5 }); break;
      case 'chuff': N(0.13, { v: 0.16, f: 700, to: 260, q: 0.9 }); break;
      case 'rotate': T(300, 0.04, { v: 0.1 }); T(420, 0.05, { v: 0.1, at: 0.035 }); break;
      case 'connect': seq(['C5', 'E5', 'G5'], 0.05, 0.14, { type: 'triangle', v: 0.2 }); break;
      case 'power': T(110, 0.5, { type: 'sawtooth', v: 0.09, to: 440 }); seq(['G4', 'C5', 'E5', 'G5'], 0.08, 0.25, { type: 'triangle', v: 0.2, at: 0.2 }); break;
      case 'hint': seq(['E5', 'B5'], 0.08, 0.2, { type: 'sine', v: 0.2 }); break;
      case 'good': seq(['E5', 'A5'], 0.06, 0.13, { v: 0.12 }); break;
      case 'combo': seq(['C5', 'E5', 'G5', 'C6'], 0.06, 0.16, { v: 0.12 }); break;
      case 'bad': T(220, 0.22, { type: 'sawtooth', v: 0.13, to: 110 }); N(0.12, { v: 0.1, f: 400 }); break;
      case 'stop': N(0.12, { v: 0.16, f: 1600, to: 500 }); T(150, 0.08, { v: 0.14 }); break;
      case 'jump': T(280, 0.16, { v: 0.12, to: 620 }); break;
      case 'land': N(0.07, { v: 0.1, f: 500, to: 200 }); break;
      case 'present': seq(['G5', 'C6'], 0.055, 0.12, { v: 0.12 }); T(NOTE('E6'), 0.25, { type: 'sine', v: 0.1, at: 0.11 }); break;
      case 'swoosh': N(0.14, { v: 0.12, f: 900, to: 2600, q: 1.4 }); break;
      case 'hit': T(190, 0.25, { type: 'sawtooth', v: 0.16, to: 60 }); N(0.2, { v: 0.22, f: 900, to: 200 }); break;
      case 'fall': T(500, 0.5, { v: 0.11, to: 90 }); break;
      case 'check': seq(['C5', 'G5'], 0.07, 0.16, { type: 'triangle', v: 0.18 }); break;
      case 'shard': seq(['E5', 'G#5', 'B5', 'E6'], 0.07, 0.4, { type: 'sine', v: 0.16 }); break;
      case 'tick': T(880, 0.03, { v: 0.06 }); break;
      case 'low': T(740, 0.07, { v: 0.1 }); break;
      case 'stamp': T(90, 0.25, { type: 'sine', v: 0.5, to: 45 }); N(0.12, { v: 0.3, f: 300 }); seq(['C5', 'E5', 'G5', 'C6', 'E6'], 0.08, 0.35, { type: 'triangle', v: 0.16, at: 0.22 }); break;
      case 'win': seq(['G4', 'C5', 'E5', 'G5', 'E5', 'G5'], 0.1, 0.2, { v: 0.12 }); T(NOTE('C6'), 0.6, { v: 0.12, at: 0.6 }); T(NOTE('E5'), 0.6, { type: 'triangle', v: 0.15, at: 0.6 }); break;
      case 'lose': seq(['E4', 'D4', 'C4', 'G3'], 0.16, 0.26, { type: 'triangle', v: 0.2 }); break;
    }
  },
  music(name) {
    if (this.want === name) return;
    this.want = name;
    if (!this.ctx) return;
    this.tune = name ? this.compile(TUNES[name]) : null;
    this.step = 0; this.next = this.ctx.currentTime + 0.12;
  },
  compile(t) { return Object.assign({}, t, { notes: t.lead.trim().split(/\s+/), bars: t.chords.split(' ').map(c => CHORDS[c].split(' ')) }); },
  /* Schedules notes slightly ahead of time so the tune never stutters. */
  pump() {
    const t = this.tune;
    if (!t || this.ctx.state !== 'running') return;
    const len = 30 / t.bpm;
    if (this.next < this.ctx.currentTime - 0.3) this.next = this.ctx.currentTime + 0.05;
    while (this.next < this.ctx.currentTime + 0.2) {
      const i = this.step % t.notes.length, n = t.notes[i], bar = t.bars[Math.floor(i / t.beats) % t.bars.length], b = i % t.beats, bus = this.musicBus;
      if (n !== '.') {
        let hold = 1; while (hold < 8 && t.notes[i + hold] === '.') hold++;
        this.tone(NOTE(n), Math.min(1.6, len * hold * 1.05), { type: t.wave, v: t.wave === 'square' ? 0.09 : 0.24, time: this.next, bus });
        this.tone(NOTE(n) * 2, Math.min(0.5, len * hold), { type: 'sine', v: 0.05, time: this.next, bus });
      }
      if (b === 0) this.tone(NOTE(bar[0]), len * 2.4, { type: 'triangle', v: 0.26, time: this.next, bus });
      else if (t.beats === 8 && b === 4) this.tone(NOTE(bar[0]) * 1.5, len * 1.6, { type: 'triangle', v: 0.2, time: this.next, bus });
      else if (b % 2 === 0) { this.tone(NOTE(bar[1]), len * 1.1, { type: 'triangle', v: 0.1, time: this.next, bus }); this.tone(NOTE(bar[2]), len * 1.1, { type: 'triangle', v: 0.1, time: this.next, bus }); }
      if (t.beats === 8 && b % 2) this.hiss(0.04, { v: 0.05, f: 7000, type: 'highpass', time: this.next, bus });
      this.step++; this.next += len;
    }
  }
};

/* ============================ 8. SAVE MANAGER ========================== */
const Save = {
  KEY: 'noel-express-save-v1',
  fresh: () => ({ started: false, best: {}, stamps: [false, false, false, false, false], time: 0, finished: false, finalTime: 0, seenHow: false }),
  data: null, ok: true,
  load() {
    this.data = this.fresh();
    try {
      const raw = JSON.parse(localStorage.getItem(this.KEY));
      if (raw && typeof raw === 'object') {
        const d = raw.data || {};
        this.data.started = d.started === true;
        for (const k in d.best || {}) if (/^[0-4]-[0-2]$/.test(k) && Number.isFinite(d.best[k])) this.data.best[k] = d.best[k];
        if (Array.isArray(d.stamps)) this.data.stamps = this.data.stamps.map((_, i) => d.stamps[i] === true);
        this.data.time = Number.isFinite(d.time) ? d.time : 0;
        this.data.finalTime = Number.isFinite(d.finalTime) ? d.finalTime : 0;
        this.data.finished = d.finished === true;
        if (Number.isFinite(raw.vol)) Sound.vol = clamp(raw.vol, 0, 1);
        Sound.muted = raw.muted === true;
      }
    } catch (e) { /* damaged or blocked storage: start clean */ }
  },
  write() {
    try { localStorage.setItem(this.KEY, JSON.stringify({ data: this.data, vol: Sound.vol, muted: Sound.muted })); this.ok = true; }
    catch (e) { this.ok = false; }
  },
  settings() { this.write(); },
  reset() { this.data = this.fresh(); this.data.started = true; this.write(); },
  best(s, st) { return this.data.best[s + '-' + st]; },
  done(s, st) { return this.best(s, st) !== undefined; },
  total() { return Object.values(this.data.best).reduce((a, b) => a + b, 0); },
  unlocked(s, st = 0) { return st > 0 ? this.done(s, st - 1) : s === 0 || this.done(s - 1, 2); },
  /* First stage that has not been finished yet. */
  nextUp() {
    for (let s = 0; s < 5; s++) for (let st = 0; st < 3; st++) if (!this.done(s, st)) return [s, st];
    return [4, 2];
  }
};

/* ============================ 9. INPUT MANAGER ========================= */
const Input = {
  KEYS: {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'act', Enter: 'ok', NumpadEnter: 'ok', Escape: 'pause', KeyP: 'pause', KeyM: 'mute', KeyR: 'reset', KeyH: 'hint',
    Digit1: 'n1', Digit2: 'n2', Digit3: 'n3', Numpad1: 'n1', Numpad2: 'n2', Numpad3: 'n3'
  },
  keys: new Set(), pads: new Map(), hits: new Set(), mx: -1, my: -1, clicked: false, moved: false, touch: false,
  init(canvas) {
    this.canvas = canvas;
    window.addEventListener('keydown', e => {
      const a = this.KEYS[e.code];
      if (!a || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      Sound.unlock();
      if (!e.repeat) { this.hits.add(a); this.keys.add(e.code); }
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
    canvas.addEventListener('pointermove', e => { this.at(e); this.moved = true; });
    canvas.addEventListener('pointerdown', e => {
      e.preventDefault(); canvas.focus({ preventScroll: true });
      this.at(e); this.clicked = true; this.setTouch(e.pointerType === 'touch'); Sound.unlock();
    });
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { this.mx = this.my = -1; } });
    /* iOS only unlocks audio on the end of a touch */
    window.addEventListener('pointerup', () => Sound.unlock());
    window.addEventListener('contextmenu', e => e.preventDefault());
    this.initPads();
    this.setTouch(window.matchMedia('(pointer: coarse)').matches);
  },
  at(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mx = (e.clientX - r.left) * W / r.width; this.my = (e.clientY - r.top) * H / r.height;
  },
  setTouch(on) {
    if (on === this.touch) return;
    this.touch = on; document.body.classList.toggle('touch', on);
    if (!on) this.pads.clear();
  },
  /* Pads track each finger, so sliding from one arrow to another works. */
  initPads() {
    const box = document.getElementById('pads'), rot = { up: 0, right: 1, down: 2, left: 3 };
    this.padBox = box;
    box.querySelectorAll('.pad').forEach(b => {
      const cv = makeCanvas(12, 12), c = ctxOf(cv), act = b.dataset.act;
      if (act === 'act') c.drawImage(Art.get('star'), 0, 0, 15, 15, -1, -1, 15, 15);
      else { c.translate(6, 6); c.rotate(rot[act] * Math.PI / 2); c.drawImage(Art.get('arrow'), -6, -6); }
      b.append(cv);
    });
    const find = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest ? el.closest('.pad') : null; };
    const set = (id, el) => {
      const act = el ? el.dataset.act : null, was = this.pads.get(id);
      if (was === act) return;
      if (act) { this.pads.set(id, act); if (![...this.pads].some(([k, v]) => k !== id && v === act)) this.hits.add(act); } else this.pads.delete(id);
      box.querySelectorAll('.pad').forEach(b => b.classList.toggle('on', [...this.pads.values()].includes(b.dataset.act)));
    };
    box.addEventListener('pointerdown', e => { e.preventDefault(); Sound.unlock(); if (e.target.releasePointerCapture && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); set(e.pointerId, find(e)); });
    window.addEventListener('pointermove', e => { if (this.pads.has(e.pointerId)) set(e.pointerId, find(e) || null); });
    for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, e => set(e.pointerId, null));
    this.clearPads = () => { this.pads.clear(); box.querySelectorAll('.pad').forEach(b => b.classList.remove('on')); };
  },
  layout(name) { if (this.padBox.dataset.layout !== name) { this.padBox.dataset.layout = name; this.clearPads(); } },
  down(a) { for (const k of this.keys) if (this.KEYS[k] === a) return true; for (const v of this.pads.values()) if (v === a) return true; return false; },
  hit(a) { return this.hits.has(a); },
  /* A click inside a rectangle, in game pixels. */
  tap(x, y, w, h) { return this.clicked && this.mx >= x && this.mx < x + w && this.my >= y && this.my < y + h; },
  over(x, y, w, h) { return this.mx >= x && this.mx < x + w && this.my >= y && this.my < y + h; },
  clear() { this.keys.clear(); if (this.clearPads) this.clearPads(); this.hits.clear(); this.clicked = false; },
  endFrame() { this.hits.clear(); this.clicked = false; this.moved = false; }
};

/* ============================= 10. UI MANAGER ========================== */
const Box = {
  /* Pixel frame with notched corners. */
  panel(g, x, y, w, h, o = {}) {
    const { fill = PAL.n, edge = PAL.y, inner = PAL.b } = o;
    x |= 0; y |= 0; w |= 0; h |= 0;
    const notch = (d, col) => { Art.rect(g, x + d + 2, y + d, w - d * 2 - 4, h - d * 2, col); Art.rect(g, x + d, y + d + 2, w - d * 2, h - d * 2 - 4, col); Art.rect(g, x + d + 1, y + d + 1, w - d * 2 - 2, h - d * 2 - 2, col); };
    g.globalAlpha = 0.5; Art.rect(g, x + 3, y + 4, w, h, PAL.k); g.globalAlpha = 1;
    notch(0, PAL.k); notch(1, edge); notch(3, PAL.k); notch(4, inner); notch(5, fill);
  },
  heading(g, str, x, y, color = PAL.y) { Text.draw(g, str, x, y, { color, align: 'center', scale: 2, shadow: PAL.R }); }
};

class UI {
  constructor(buttons = [], focus = 0) { this.buttons = buttons; this.focus = focus; this.t = 0; this.press = null; }
  get current() { return this.buttons[this.focus]; }
  setFocus(i, quiet) { if (i !== this.focus && i >= 0) { this.focus = i; if (!quiet) Sound.sfx('move'); } }
  update(dt) {
    this.t += dt;
    if (this.press) { this.press.time -= dt; if (this.press.time <= 0) { const b = this.press.b; this.press = null; b.act(); } return; }
    if (Input.moved || Input.clicked) {
      const i = this.buttons.findIndex(b => !b.hidden && Input.over(b.x, b.y, b.w, b.h));
      if (i >= 0) { if (Input.moved || Input.clicked) this.setFocus(i, Input.clicked); if (Input.clicked) this.fire(this.buttons[i]); return; }
    }
    for (const [d, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (Input.hit(d)) this.move(dx, dy);
    if ((Input.hit('ok') || Input.hit('act')) && this.current) this.fire(this.current);
  }
  /* Arrow keys jump to the nearest button in that direction. */
  move(dx, dy) {
    const c = this.current;
    if (!c) return;
    const mid = b => [b.x + b.w / 2, b.y + b.h / 2], [cx, cy] = mid(c);
    let best = -1, score = 1e9;
    this.buttons.forEach((b, i) => {
      if (b === c || b.hidden) return;
      const [x, y] = mid(b), along = (x - cx) * dx + (y - cy) * dy, off = Math.abs((x - cx) * dy) + Math.abs((y - cy) * dx);
      if (along <= 2) return;
      const s = along + off * 2.2;
      if (s < score) { score = s; best = i; }
    });
    if (best >= 0) this.setFocus(best);
  }
  fire(b) {
    if (b.disabled) { Sound.sfx('deny'); return; }
    if (!b.quiet) Sound.sfx('click');
    this.press = { b, time: 0.09 };
  }
  draw(g) {
    this.buttons.forEach((b, i) => {
      if (b.hidden) return;
      const on = i === this.focus, down = this.press && this.press.b === b;
      if (b.draw) b.draw(g, b, on, down, this.t); else UI.button(g, b, on, down, this.t);
    });
  }
  static button(g, b, on, down, t) {
    const { x, w, h } = b, y = b.y + (down ? 2 : 0), dis = b.disabled;
    const face = dis ? PAL.s : on ? PAL.r : PAL.b, hi = dis ? PAL.E : on ? PAL.p : PAL.B, lo = dis ? PAL.n : on ? PAL.R : '#182a47';
    Art.rect(g, x + 1, b.y + 3, w, h, PAL.k);
    Art.rect(g, x - 1, y, w + 2, h, PAL.k); Art.rect(g, x, y - 1, w, h + 2, PAL.k);
    if (on) { Art.rect(g, x - 1, y - 1, w + 2, h + 2, PAL.k); Art.rect(g, x, y, w, h, PAL.y); Art.rect(g, x + 1, y + 1, w - 2, h - 2, PAL.k); Art.rect(g, x + 2, y + 2, w - 4, h - 4, face); Art.rect(g, x + 2, y + 2, w - 4, 2, hi); Art.rect(g, x + 2, y + h - 4, w - 4, 2, lo); }
    else { Art.rect(g, x, y, w, h, face); Art.rect(g, x, y, w, 2, hi); Art.rect(g, x, y + h - 3, w, 3, lo); }
    const col = dis ? PAL.e : on ? PAL.h : PAL.w;
    const icon = typeof b.icon === 'function' ? b.icon() : b.icon;
    if (icon) {
      const cv = Art.get(icon);
      if (b.label) { const tw = Text.width(b.label), ix = x + (w - tw - cv.width - 5) / 2; Art.draw(g, cv, ix, y + (h - cv.height) / 2); Text.draw(g, b.label, ix + cv.width + 5, y + (h - 7) / 2, { color: col }); }
      else Art.draw(g, cv, x + (w - cv.width) / 2, y + (h - cv.height) / 2);
    } else Text.draw(g, b.label, x + w / 2 + 0.5, y + (h - 7) / 2, { color: col, align: 'center' });
    if (on && !dis && b.label && w > 80) { const o = frameOf(t, 3, 2); Art.rect(g, x + 7 + o, y + h / 2 - 2, 2, 5, PAL.y); Art.rect(g, x + 9 + o, y + h / 2 - 1, 1, 3, PAL.y); Art.rect(g, x + w - 9 - o, y + h / 2 - 2, 2, 5, PAL.y); Art.rect(g, x + w - 10 - o, y + h / 2 - 1, 1, 3, PAL.y); }
  }
}
const soundButton = (x, y) => ({ x, y, w: 22, h: 18, icon: () => Sound.muted ? 'soundOff' : 'soundOn', act: () => Sound.toggle() });

/* ============================ 11. LEVEL MANAGER ======================== */
const STATIONS = [
  {
    name: 'LANTERN LANE', stamp: 'GOLDEN LANTERN', color: PAL.y, mech: 'TURN THE WIRES',
    story: 'THE VILLAGE LANTERNS HAVE GONE DARK! HELP PIP CARRY POWER FROM THE GENERATOR TO EVERY LANTERN.',
    how: 'CLICK A WIRE TILE TO TURN IT. JOIN THE GLOWING WIRE TO EVERY LANTERN.',
    keys: 'MOUSE OR TAP. OR ARROWS + SPACE',
    goals: ['LIGHT 1 LANTERN', 'LIGHT 2 LANTERNS', 'LIGHT 3 LANTERNS']
  },
  {
    name: 'TINY TOYWORKS', stamp: 'TOYMAKER', color: PAL.r, mech: 'STOP AND SORT',
    story: 'THE TOY FACTORY IS RUNNING LATE! SORT EVERY TOY INTO ITS GIFT BOX BEFORE THE TRAIN LEAVES.',
    how: 'PRESS STOP WHEN A TOY IS UNDER THE GOLD ARCH. THEN PICK THE BOX WITH THE SAME PICTURE.',
    keys: 'SPACE = STOP.  1 2 3 = BOXES. OR TAP',
    goals: ['SORT 8 TOYS', 'SORT 12 TOYS - 3 BOXES', 'SORT 15 TOYS - FASTER!']
  },
  {
    name: 'ROOFTOP RUSH', stamp: 'ROOFTOP STAR', color: PAL.l, mech: 'RUN AND JUMP',
    story: 'THE SLEIGH CANNOT LAND HERE! PIP MUST CARRY THE PRESENTS OVER THE SNOWY ROOFTOPS ON FOOT.',
    how: 'JUMP FROM ROOF TO ROOF. GRAB THE PRESENTS AND LAND ON THE STAR CHIMNEY.',
    keys: 'ARROWS OR A D = MOVE.  SPACE OR W = JUMP',
    goals: ['3 PRESENTS - SMALL GAPS', '5 PRESENTS - WATCH THE ICE', '7 PRESENTS - DODGE THE CLOUDS']
  },
  {
    name: 'SLEIGH TROUBLE', stamp: 'SLEIGH PILOT', color: PAL.v, mech: 'CHANGE LANES',
    story: 'A SNOWSTORM IS ROLLING IN! HELP SANTA STEER THE SLEIGH AND CATCH THE PRESENTS THAT FELL OUT.',
    how: 'MOVE LEFT OR RIGHT BETWEEN THREE LANES. CATCH PRESENTS. AVOID CLOUDS.',
    keys: 'LEFT / RIGHT ARROWS OR A D',
    goals: ['5 PRESENTS - GENTLE BREEZE', '7 PRESENTS - FASTER', '10 PRESENTS - SNOWSTORM!']
  },
  {
    name: 'THE LAST STAR', stamp: 'CHRISTMAS MIRACLE', color: PAL.i, mech: 'EXPLORE AND COLLECT',
    story: 'THE CHRISTMAS STAR FELL OVER THIS VILLAGE IN FIVE PIECES. FIND THEM ALL AND BRING THEM TO THE BIG TREE.',
    how: 'FOLLOW THE GOLD ARROW AND THE MAP. WALK INTO A STAR PIECE TO PICK IT UP.',
    keys: 'ARROWS OR W A S D = WALK.  SPACE = USE',
    goals: ['FOUNTAIN AND CABIN', 'FOREST AND CLOCK TOWER', 'STAR BRIDGE, THEN THE BIG TREE']
  }
];

const Levels = {
  /* Records a finished stage. Returns what the results screen needs to know. */
  finish(s, st, score) {
    const old = Save.best(s, st), firstStamp = st === 2 && !Save.data.stamps[s];
    Save.data.best[s + '-' + st] = Math.max(old || 0, score);
    if (st === 2) Save.data.stamps[s] = true;
    const all = Save.data.stamps.every(Boolean);
    if (all && !Save.data.finished) { Save.data.finished = true; Save.data.finalTime = Save.data.time; }
    Save.write();
    return { record: old === undefined || score > old, firstStamp };
  },
  next(s, st) { return st < 2 ? [s, st + 1] : s < 4 ? [s + 1, 0] : null; }
};

/* Shared behaviour for every playable stage. */
class Stage {
  constructor(s, st) {
    this.s = s; this.st = st; this.t = 0; this.score = 0; this.fx = new Fx();
    this.ended = null; this.endT = 0; this.rows = []; this.hearts = null; this.time = null;
    this.progress = null; this.pad = 'none'; this.toast = null; this.track = 'play';
  }
  add(points, x, y, label) { this.score += points; this.fx.text(x, y, label || '+' + points); }
  say(text, time = 3) { this.toast = { text, time, age: 0 }; }
  win(bonuses, delay = 1.7) {
    if (this.ended) return;
    this.ended = 'win'; this.endT = delay;
    this.rows = [['COLLECTED', this.score]].concat(bonuses).filter((r, i) => i || r[1] > 0);
    this.score = this.rows.reduce((a, r) => a + r[1], 0);
    Sound.sfx('win');
  }
  fail(reason, delay = 1.3) { if (this.ended) return; this.ended = 'fail'; this.reason = reason; this.endT = delay; Sound.sfx('lose'); }
  tick(dt) {
    this.t += dt;
    this.fx.update(dt);
    if (this.toast) { this.toast.age += dt; if (this.toast.age > this.toast.time) this.toast = null; }
    if (this.ended) {
      this.endT -= dt;
      if (this.endT <= 0 && !this.left) {
        this.left = true;
        if (this.ended === 'win') Game.go('complete', { s: this.s, st: this.st, rows: this.rows, score: this.score });
        else Game.go('failed', { s: this.s, st: this.st, reason: this.reason });
      }
    } else Save.data.time += dt;
    this.update(dt);
  }
  drawToast(g, y = 246) {
    const m = this.toast;
    if (!m) return;
    const w = Text.width(m.text) + 24, k = Math.min(1, m.age * 6);
    Box.panel(g, W / 2 - w / 2, y + (1 - k) * 30, w, 20, { edge: PAL.i });
    Text.draw(g, m.text, W / 2, y + 7 + (1 - k) * 30, { align: 'center' });
  }
}

/* ================= 12.1 LANTERN LANE - turn the wires ================== */
const DIR = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];           /* dx, dy, bit: N E S W */
const TILE_BASE = { straight: 5, corner: 3, tee: 7, cross: 15, empty: 0 };
const turnMask = (m, n) => { for (let i = 0; i < (n & 3); i++) m = ((m << 1) | (m >> 3)) & 15; return m; };

class LanternStage extends Stage {
  constructor(st) {
    super(0, st);
    this.n = [3, 4, 5][st]; this.T = 36; this.LIMIT = 90; this.time = this.LIMIT;
    this.gx = W / 2 - this.n * this.T / 2; this.gy = Math.round(146 - this.n * this.T / 2);
    this.resets = 0; this.hints = 3; this.turns = 0; this.cur = null; this.tut = st === 0 ? 0 : -1; this.tutT = 0;
    this.generatePuzzle();
    this.ui = new UI([
      { x: 408, y: 196, w: 62, h: 20, label: 'HINT 3', act: () => this.hint(), quiet: true },
      { x: 408, y: 222, w: 62, h: 20, label: 'RESET', act: () => this.reset() }
    ], -1);
    if (st > 0) this.say(st === 1 ? 'THIS WIRE SPLITS IN TWO. LIGHT BOTH LANTERNS!' : 'THREE LANTERNS TO LIGHT. YOU CAN DO IT!', 4);
  }
  /* A solved board is built first, then its tiles are turned, so a solution always exists. */
  generatePuzzle() {
    const n = this.n, wantMin = [5, 7, 13][this.st], wantMax = [7, 12, 20][this.st];
    for (let tries = 0; tries < 400; tries++) {
      const src = (Math.random() * n) | 0, targets = [];
      const rows = [...Array(n).keys()].sort(() => Math.random() - 0.5);
      if (this.st === 0) targets.push({ x: n - 1, y: rows[0], d: 1 });
      else if (this.st === 1) rows.slice(0, 2).forEach(y => targets.push({ x: n - 1, y, d: 1 }));
      else { targets.push({ x: n - 1, y: rows[0], d: 1 }, { x: 1 + (Math.random() * 3 | 0), y: 0, d: 0 }, { x: 1 + (Math.random() * 3 | 0), y: n - 1, d: 2 }); }
      /* random spanning tree from the generator's cell */
      const parent = new Map([[src * n, null]]), stack = [[0, src]];
      while (stack.length) {
        const [x, y] = stack[stack.length - 1];
        const opts = DIR.map((d, i) => [x + d[0], y + d[1], i]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !parent.has(b * n + a));
        if (!opts.length) { stack.pop(); continue; }
        const [a, b, i] = pick(opts);
        parent.set(b * n + a, [x, y, i]); stack.push([a, b]);
      }
      const mask = new Array(n * n).fill(0);
      mask[src * n] |= 8;
      for (const t of targets) {
        let x = t.x, y = t.y;
        mask[y * n + x] |= DIR[t.d][2];
        for (let p = parent.get(y * n + x); p; p = parent.get(y * n + x)) {
          mask[y * n + x] |= DIR[(p[2] + 2) & 3][2]; mask[p[1] * n + p[0]] |= DIR[p[2]][2];
          x = p[0]; y = p[1];
        }
      }
      const used = mask.filter(Boolean).length;
      if (used < wantMin || used > wantMax) continue;
      this.src = { x: 0, y: src }; this.targets = targets.map(t => Object.assign({ lit: false }, t));
      this.tiles = mask.map((m, i) => {
        let path = m > 0, type = 'empty';
        if (path) {
          const bits = [1, 2, 4, 8].filter(b => m & b).length;
          type = bits === 4 ? 'cross' : bits === 3 ? 'tee' : m === 5 || m === 10 ? 'straight' : 'corner';
        } else if (Math.random() < [0.5, 0.6, 0.7][this.st]) type = pick(this.st === 0 ? ['straight', 'corner'] : ['straight', 'corner', 'corner', 'tee']);
        let sol = 0;
        if (path) while (turnMask(TILE_BASE[type], sol) !== m) sol++;
        return { x: i % n, y: (i / n) | 0, type, path, sol, rot: sol, spin: 0 };
      });
      /* the last stage always shows a cross piece: it joins every side, so it can stand in for any route tile */
      if (this.st === 2 && !this.tiles.some(t => t.path && t.type === 'cross')) {
        const swap = this.tiles.filter(t => t.path && t.type === 'tee')[0] || this.tiles.find(t => t.path);
        swap.type = 'cross'; swap.sol = swap.rot = 0;
      }
      if (!this.checkVictory()) continue;
      /* scramble until enough of the route is broken */
      for (let k = 0; k < 60; k++) {
        this.tiles.forEach(t => { t.rot = (Math.random() * 4) | 0; });
        const wrong = this.tiles.filter(t => t.path && this.getConnections(t) !== turnMask(TILE_BASE[t.type], t.sol)).length;
        if (wrong >= Math.ceil(used * 0.55) && !this.checkVictory()) break;
      }
      /* never show a board that fails the check: build another one instead */
      if (!this.validatePuzzle()) continue;
      this.start = this.tiles.map(t => t.rot);
      this.checkConnections(true);
      return;
    }
    throw new Error('puzzle generation failed');
  }
  getConnections(t) { return turnMask(TILE_BASE[t.type], t.rot); }
  /* Clockwise turns needed before a tile joins every side in `need`, or -1 if it never can. */
  turnsFor(t, need) {
    for (let k = 0; k < 4; k++) if ((turnMask(TILE_BASE[t.type], t.rot + k) & need) === need) return k;
    return -1;
  }
  /* Finds a way to light every lantern using only the tiles on the board. It ignores the
     generator's own answer. Returns the sides each tile must join, or null if impossible.
     `keep` starts from sides that are already in use, so lit lanterns stay lit. */
  solve(keep) {
    const n = this.n, need = keep ? keep.slice() : new Array(n * n).fill(0), root = this.src.y * n + this.src.x;
    const fits = i => this.turnsFor(this.tiles[i], need[i]) >= 0;
    need[root] |= 8;
    if (!fits(root)) return null;
    const joined = need.map(m => m > 0), order = this.targets.filter(t => !(need[t.y * n + t.x] & DIR[t.d][2]));
    const next = k => {
      if (k === order.length) return true;
      const t = order[k], i = t.y * n + t.x, trail = [], was = need[i];
      /* walk back from the lantern until the path meets the powered network */
      const walk = c => {
        if (joined[c]) {
          trail.forEach(q => { joined[q] = true; });
          if (next(k + 1)) return true;
          trail.forEach(q => { joined[q] = false; });
          return false;
        }
        trail.push(c);
        const x = c % n, y = (c / n) | 0;
        for (let d = 0; d < 4; d++) {
          const a = x + DIR[d][0], b = y + DIR[d][1], o = b * n + a, back = DIR[(d + 2) & 3][2];
          if (a < 0 || b < 0 || a >= n || b >= n || trail.includes(o)) continue;
          const c0 = need[c], o0 = need[o];
          need[c] |= DIR[d][2]; need[o] |= back;
          if (fits(c) && fits(o) && walk(o)) return true;
          need[c] = c0; need[o] = o0;
        }
        trail.pop();
        return false;
      };
      need[i] |= DIR[t.d][2];
      if (fits(i) && walk(i)) return true;
      need[i] = was;
      return false;
    };
    return next(0) ? need : null;
  }
  /* Solves the scrambled board, plays the answer as real clockwise turns, checks that
     every lantern lights, then puts the scramble back. */
  validatePuzzle() {
    if (this.checkVictory()) return false;
    const need = this.solve();
    if (!need) return false;
    const scramble = this.tiles.map(t => t.rot);
    this.tiles.forEach((t, i) => { t.rot = (t.rot + this.turnsFor(t, need[i])) & 3; });
    const ok = this.checkVictory();
    this.tiles.forEach((t, i) => { t.rot = scramble[i]; });
    if (ok) this.plan = need;
    return ok;
  }
  /* Sides currently carrying power to the lanterns that are already lit. */
  litRoutes() {
    const n = this.n, need = new Array(n * n).fill(0), power = this.tracePower();
    for (const t of this.targets) {
      if (!this.isLit(t, power)) continue;
      let c = this.tileAt(t.x, t.y);
      need[c.y * n + c.x] |= DIR[t.d][2];
      while (power.get(c) > 0) {
        const d = DIR.findIndex(([dx, dy, bit], i) => { const o = this.getConnections(c) & bit ? this.tileAt(c.x + dx, c.y + dy) : null; return o && power.get(o) === power.get(c) - 1 && this.getConnections(o) & DIR[(i + 2) & 3][2]; });
        const o = this.tileAt(c.x + DIR[d][0], c.y + DIR[d][1]);
        need[c.y * n + c.x] |= DIR[d][2]; need[o.y * n + o.x] |= DIR[(d + 2) & 3][2];
        c = o;
      }
    }
    return need;
  }
  /* First tile along the route, counting out from the generator, that still needs turning.
     Everything before it is connected, so once turned it always lights up. */
  nextMove() {
    const lit = this.litRoutes();
    /* if the player lit a lantern another way, plan around their route */
    if (lit.some((m, i) => m && this.turnsFor(this.tiles[i], this.plan[i] | m) < 0 || m & ~this.plan[i])) this.plan = this.solve(lit) || this.plan;
    const n = this.n, seen = new Set(), queue = [this.tileAt(this.src.x, this.src.y)];
    while (queue.length) {
      const t = queue.shift(), need = this.plan[t.y * n + t.x], turns = this.turnsFor(t, need);
      seen.add(t);
      if (turns) return { tile: t, turns };
      for (const [dx, dy, bit] of DIR) { const o = need & bit ? this.tileAt(t.x + dx, t.y + dy) : null; if (o && !seen.has(o)) queue.push(o); }
    }
    return null;
  }
  tileAt(x, y) { return x >= 0 && y >= 0 && x < this.n && y < this.n ? this.tiles[y * this.n + x] : null; }
  /* Walks outward from the generator and returns every tile with power. */
  tracePower() {
    const first = this.tileAt(this.src.x, this.src.y), lit = new Map();
    if (!(this.getConnections(first) & 8)) return lit;
    lit.set(first, 0);
    const queue = [first];
    while (queue.length) {
      const t = queue.shift(), m = this.getConnections(t);
      DIR.forEach(([dx, dy, bit], i) => {
        const o = m & bit ? this.tileAt(t.x + dx, t.y + dy) : null;
        if (o && !lit.has(o) && this.getConnections(o) & DIR[(i + 2) & 3][2]) { lit.set(o, lit.get(t) + 1); queue.push(o); }
      });
    }
    return lit;
  }
  isLit(target, power) { const t = this.tileAt(target.x, target.y); return power.has(t) && !!(this.getConnections(t) & DIR[target.d][2]); }
  checkConnections(quiet) {
    const before = this.power ? this.power.size : 0;
    this.power = this.tracePower();
    let newly = 0;
    for (const t of this.targets) { const on = this.isLit(t, this.power); if (on && !t.lit) { newly++; if (!quiet) { const [x, y] = this.targetPos(t); this.fx.burst(x, y, 14, [PAL.y, PAL.h, PAL.r]); } } t.lit = on; }
    this.progress = [this.targets.filter(t => t.lit).length, this.targets.length, 'lanternLit'];
    if (!quiet) { if (newly) Sound.sfx('power'); else if (this.power.size > before) Sound.sfx('connect'); }
  }
  checkVictory() { const p = this.tracePower(); return this.targets.every(t => this.isLit(t, p)); }
  rotateTile(t) {
    if (this.ended || !t || t.type === 'empty') return;
    t.rot = (t.rot + 1) & 3; t.spin = 1; this.turns++;
    Sound.sfx('rotate');
    this.checkConnections();
    if (this.tut === 2) { this.tut = 3; this.tutT = 0; }
    if (this.checkVictory()) this.completeStage();
  }
  completeStage() {
    const [px, py] = [W / 2, 146];
    this.fx.burst(px, py, 50, [PAL.y, PAL.h, PAL.r, PAL.l, PAL.w], { speed: 130, life: 1.4 });
    this.win([['LANTERNS LIT', [100, 150, 250][this.st]], ['NO-RESET BONUS', this.resets ? 0 : 50], ['TIME BONUS', Math.ceil(50 * this.time / this.LIMIT)]], 2.1);
  }
  reset() { if (this.ended || this.tut >= 0 && this.tut < 3) return; this.resets++; this.tiles.forEach((t, i) => { t.rot = this.start[i]; }); this.checkConnections(true); }
  hint() {
    if (this.ended || this.tut >= 0 && this.tut < 2) return;
    if (!this.hints) { Sound.sfx('deny'); this.say('NO HINTS LEFT. FOLLOW THE GLOW!', 2); return; }
    const move = this.nextMove();
    if (!move) return;
    const t = move.tile;
    this.hints--; t.rot = (t.rot + move.turns) & 3; t.spin = 1; t.flash = 1.4;
    Sound.sfx('hint');
    this.fx.burst(this.gx + (t.x + 0.5) * this.T, this.gy + (t.y + 0.5) * this.T, 12, [PAL.h, PAL.y]);
    this.checkConnections();
    if (this.tut === 2) { this.tut = 3; this.tutT = 0; }
    if (this.checkVictory()) this.completeStage();
  }
  updateTimer(dt) {
    if (this.ended || (this.tut >= 0 && this.tut < 3)) return;
    const before = Math.ceil(this.time);
    this.time = Math.max(0, this.time - dt);
    if (this.time < 10 && Math.ceil(this.time) !== before) Sound.sfx('low');
    if (this.time <= 0) this.fail('OUT OF TIME!');
  }
  update(dt) {
    this.updateTimer(dt); this.tutT += dt;
    this.tiles.forEach(t => { t.spin = Math.max(0, t.spin - dt * 8); if (t.flash) t.flash = Math.max(0, t.flash - dt); });
    this.ui.buttons[0].label = 'HINT ' + this.hints; this.ui.buttons[0].disabled = !this.hints;
    if (this.ended) { if (Math.random() < dt * 12) this.fx.sparkle(rand(130, 350), rand(50, 240), pick([PAL.h, PAL.y])); return; }
    if (this.tut === 0 || this.tut === 1) {
      if (this.tutT > 0.4 && (Input.clicked || Input.hit('ok') || Input.hit('act')) || this.tutT > 4.5) { this.tut++; this.tutT = 0; Sound.sfx('move'); }
      return;
    }
    if (this.tut === 3 && this.tutT > 9) this.tut = -1;
    if (Input.hit('reset')) this.reset();
    if (Input.hit('hint')) this.hint();
    /* keyboard cursor */
    for (const [a, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (Input.hit(a)) {
      if (!this.cur) this.cur = { x: this.src.x, y: this.src.y }; else { this.cur.x = clamp(this.cur.x + dx, 0, this.n - 1); this.cur.y = clamp(this.cur.y + dy, 0, this.n - 1); }
      Sound.sfx('move');
    }
    if (this.cur && (Input.hit('act') || Input.hit('ok'))) this.rotateTile(this.tileAt(this.cur.x, this.cur.y));
    this.hover = null;
    if (Input.over(this.gx, this.gy, this.n * this.T, this.n * this.T)) {
      this.hover = this.tileAt(((Input.mx - this.gx) / this.T) | 0, ((Input.my - this.gy) / this.T) | 0);
      if (Input.clicked) { this.cur = null; this.rotateTile(this.hover); }
    } else if (Input.clicked || this.ui.press) { this.ui.focus = -1; this.ui.update(dt); this.ui.focus = -1; }
    if (this.ui.press) this.ui.update(dt);
  }
  targetPos(t) {
    const cx = this.gx + (t.x + 0.5) * this.T, cy = this.gy + (t.y + 0.5) * this.T, d = this.T / 2 + 22;
    return [cx + DIR[t.d][0] * d, cy + DIR[t.d][1] * (d - 2)];
  }
  /* One wire tile. Settled tiles come from the cache; spinning ones are drawn live. */
  static wires(c, cx, cy, type, turn, on, reach) {
    const base = TILE_BASE[type], arms = DIR.map((d, i) => i).filter(i => base & (1 << i)).map(i => (i + turn) * Math.PI / 2);
    const pass = (size, col, from = 0, to = reach) => arms.forEach(a => Art.line(c, cx + Math.sin(a) * from, cy - Math.cos(a) * from, cx + Math.sin(a) * to, cy - Math.cos(a) * to, col, size));
    if (!arms.length) return;
    pass(9, PAL.k); pass(7, on ? PAL.Y : PAL.E); pass(5, on ? PAL.y : PAL.e); pass(on ? 3 : 1, on ? PAL.h : PAL.i);
    Art.rect(c, cx - 5, cy - 5, 11, 11, PAL.k); Art.rect(c, cx - 4, cy - 4, 9, 9, on ? PAL.Y : PAL.E); Art.rect(c, cx - 3, cy - 3, 7, 7, on ? PAL.y : PAL.e); Art.rect(c, cx - 2, cy - 2, 4, 4, on ? PAL.h : PAL.i);
  }
  static tile(type, rot, on) {
    return cached('tile' + type + rot + on, () => {
      const T = 36, cv = makeCanvas(T, T), c = ctxOf(cv);
      LanternStage.plate(c, 0, 0, type === 'empty');
      LanternStage.wires(c, 17, 17, type, rot, on, 18);
      return cv;
    });
  }
  static plate(c, x, y, empty) {
    Art.rect(c, x, y, 36, 36, PAL.k);
    if (empty) { Art.rect(c, x + 1, y + 1, 34, 34, PAL.n); Art.rect(c, x + 6, y + 6, 24, 24, '#16233f'); Art.rect(c, x + 16, y + 12, 3, 12, PAL.s); Art.rect(c, x + 12, y + 16, 11, 3, PAL.s); return; }
    Art.rect(c, x + 1, y + 1, 34, 34, PAL.b); Art.rect(c, x + 1, y + 1, 34, 2, PAL.B); Art.rect(c, x + 1, y + 1, 2, 34, PAL.B);
    Art.rect(c, x + 1, y + 33, 34, 2, '#182a47'); Art.rect(c, x + 33, y + 1, 2, 34, '#182a47');
    for (const [a, b] of [[4, 4], [30, 4], [4, 30], [30, 30]]) Art.rect(c, x + a, y + b, 2, 2, PAL.j);
  }
  static generator() {
    return cached('generator', () => Art.bake(46, 50, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      R(4, 12, 36, 32, 'r'); R(4, 12, 36, 3, 'p'); R(4, 38, 36, 6, 'R'); R(34, 12, 6, 32, 'R'); R(4, 12, 3, 32, 'p');
      R(2, 10, 40, 3, 'w'); R(8, 13, 7, 2, 'w'); R(24, 13, 10, 2, 'w');
      R(8, 2, 7, 9, 'E'); R(8, 2, 2, 9, 'e'); R(6, 1, 11, 3, 'Y'); R(27, 4, 9, 7, 'y'); R(27, 4, 3, 7, 'h'); R(34, 4, 2, 7, 'Y');
      Art.disc(c, 21, 27, 10, PAL.Y); Art.disc(c, 21, 27, 8, PAL.n); c.drawImage(Art.get('star'), 14, 20);
      for (const [x, y] of [[7, 17], [33, 17], [7, 36], [33, 36]]) R(x, y, 2, 2, 'y');
      R(6, 44, 8, 5, 's'); R(30, 44, 8, 5, 's'); R(40, 21, 6, 12, 'Y'); R(40, 21, 6, 3, 'y');
    }));
  }
  drawPuzzle(g) {
    const { gx, gy, T, n } = this, size = n * T;
    Box.panel(g, gx - 8, gy - 8, size + 16, size + 16, { edge: this.ended === 'win' ? PAL.y : PAL.j, fill: PAL.k });
    /* generator and its fixed cable */
    const sy = gy + (this.src.y + 0.5) * T, shake = this.power.size ? frameOf(this.t, 12, 2) : 0;
    Art.drawGlow(g, gx - 48, sy, 34, PAL.y, 0.7 + 0.2 * Math.sin(this.t * 5));
    Art.line(g, gx - 24, sy, gx + 1, sy, PAL.k, 9); Art.line(g, gx - 24, sy, gx + 1, sy, PAL.y, 5); Art.line(g, gx - 24, sy, gx + 1, sy, PAL.h, 3);
    Art.draw(g, LanternStage.generator(), gx - 70, sy - 27 - shake);
    if (Math.random() < 0.08) this.fx.smoke(gx - 58, sy - 26, { size: 2, life: 1, grow: 3 });
    /* lanterns */
    for (const t of this.targets) {
      const ex = gx + (t.x + 0.5) * T, ey = gy + (t.y + 0.5) * T, [lx, ly] = this.targetPos(t), dx = DIR[t.d][0], dy = DIR[t.d][1];
      const ax = ex + dx * T / 2, ay = ey + dy * T / 2, col = t.lit ? [PAL.y, PAL.h] : [PAL.e, PAL.i];
      Art.line(g, ax, ay, ax + dx * 14, ay + dy * 14, PAL.k, 9); Art.line(g, ax, ay, ax + dx * 14, ay + dy * 14, col[0], 5); Art.line(g, ax, ay, ax + dx * 14, ay + dy * 14, col[1], 1);
      if (t.lit) Art.drawGlow(g, lx, ly, 34, PAL.y, 1);
      Art.draw(g, Art.get(t.lit ? 'lanternLit' : 'lantern'), lx - 8, ly - 8);
      if (!t.lit) { const o = frameOf(this.t, 2, 2); Art.rect(g, lx - 2, ly - 14 - o, 5, 2, PAL.y); Art.rect(g, lx - 1, ly - 12 - o, 3, 1, PAL.y); Art.rect(g, lx, ly - 11 - o, 1, 1, PAL.y); }
    }
    /* tiles */
    for (const t of this.tiles) {
      const x = gx + t.x * T, y = gy + t.y * T, on = this.power.has(t);
      if (t.spin > 0 && t.type !== 'empty') { LanternStage.plate(g, x, y); LanternStage.wires(g, x + 17, y + 17, t.type, t.rot - t.spin, on, 15); }
      else g.drawImage(LanternStage.tile(t.type, t.rot, on), x, y);
      if (on && !t.spin) {
        const m = this.getConnections(t), u = (this.t * 1.6 - this.power.get(t) * 0.5) % 1;
        DIR.forEach(([dx, dy, bit]) => { if (m & bit) Art.rect(g, x + 16 + dx * (u < 0 ? u + 1 : u) * 16, y + 16 + dy * (u < 0 ? u + 1 : u) * 16, 3, 3, PAL.w); });
      }
      const sel = (this.cur && this.cur.x === t.x && this.cur.y === t.y) || (!this.cur && this.hover === t && t.type !== 'empty' && !Input.touch);
      if (sel || t.flash) { const c = t.flash ? PAL.l : PAL.y; Art.rect(g, x, y, T, 2, c); Art.rect(g, x, y + T - 2, T, 2, c); Art.rect(g, x, y, 2, T, c); Art.rect(g, x + T - 2, y, 2, T, c); }
    }
  }
  draw(g) {
    const won = this.ended === 'win';
    g.drawImage(Env.village(won), 0, 0);
    for (const x of [24, 456]) Env.drawLamp(g, x, 232, won, this.t);
    this.drawPuzzle(g);
    Pip.draw(g, 52, 256, won ? 'party' : this.ended ? 'fall' : this.t % 7 > 5.6 ? 'look' : 'idle', this.t);
    this.ui.draw(g);
    if (this.tut >= 0) this.drawTutorial(g);
  }
  drawTutorial(g) {
    const verb = Input.touch ? 'TAP' : 'CLICK', b = frameOf(this.t, 3, 2) * 3, sy = this.gy + (this.src.y + 0.5) * this.T;
    const wrong = this.tiles.find(t => t.path && this.getConnections(t) !== turnMask(TILE_BASE[t.type], t.sol)) || this.tiles[0];
    const L = this.targetPos(this.targets[0]);
    const steps = [
      ['THIS IS THE GENERATOR. IT MAKES THE POWER.', this.gx - 46, sy - 36],
      ['THESE ARE WIRE TILES. THEY CARRY THE POWER.', W / 2, this.gy - 4],
      [verb + ' A TILE TO TURN IT. TRY THIS ONE!', this.gx + (wrong.x + 0.5) * this.T, this.gy + (wrong.y + 0.5) * this.T],
      ['JOIN THE GLOWING WIRES TO THE LANTERN!', L[0], L[1] - 14]
    ];
    const [msg, x, y] = steps[this.tut], w = Text.width(msg) + 44;
    if (this.tut === 2) { Art.draw(g, Art.get('hand'), x + 2, y + 2 + b); }
    else { const a = cached('downArrow', () => Art.bake(13, 12, c => { Art.rect(c, 4, 0, 5, 5, PAL.y); for (let i = 0; i < 7; i++) Art.rect(c, i, 5 + i, 13 - i * 2, 1, PAL.y); })); Art.draw(g, a, x - 7, y - 16 - b); }
    Box.panel(g, W / 2 - w / 2, 226, w, 30, { edge: PAL.y });
    Text.draw(g, (this.tut + 1) + '/4', W / 2 - w / 2 + 10, 238, { color: PAL.i });
    Text.draw(g, msg, W / 2 + 13, this.tut < 2 ? 233 : 238, { align: 'center' });
    if (this.tut < 2) Text.draw(g, verb + ' TO GO ON', W / 2 + 13, 244, { align: 'center', color: frameOf(this.t, 2, 2) ? PAL.y : PAL.Y });
  }
}

/* ================= 12.2 TINY TOYWORKS - stop and sort ================== */
const TOYS = ['toyTrain', 'toyBear', 'toyBall'], TOY_NAMES = ['TRAIN', 'BEAR', 'BALL'];
const Factory = {
  back() {
    return cached('factory', () => {
      const cv = makeCanvas(W, H), c = ctxOf(cv), R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      R(0, 0, W, H, '#3b2d40');
      for (let x = 0; x < W; x += 20) { R(x, 0, 1, 176, '#2d2235'); R(x + 1, 0, 1, 176, '#47374b'); for (let y = 24 + (x * 7) % 40; y < 170; y += 46) R(x, y, 20, 1, '#2d2235'); }
      R(0, 20, W, 7, 'T'); R(0, 20, W, 2, 't'); R(0, 27, W, 1, 'k');
      /* windows onto the snow */
      for (const x of [34, 360]) {
        R(x - 4, 36, 88, 54, 'k'); R(x - 3, 37, 86, 52, 't'); R(x - 3, 37, 86, 2, 'Y'); R(x, 40, 80, 46, 'n');
        const s = seeded(x); for (let i = 0; i < 26; i++) R(x + s() * 78, 41 + s() * 34, 1, 1, i % 3 ? 'i' : 'w');
        c.save(); c.beginPath(); c.rect(x, 40, 80, 46); c.clip();
        R(x, 74, 80, 14, 'W'); for (let i = 0; i < 5; i++) Art.drawBase(c, Env.pine(22 + (i % 3) * 6, i % 4), x + 8 + i * 17, 80);
        c.restore();
        R(x + 38, 40, 4, 46, 't'); R(x, 61, 80, 3, 't'); R(x, 82, 34, 4, 'w'); R(x + 44, 81, 36, 5, 'w'); R(x - 6, 89, 92, 4, 'T'); R(x - 6, 89, 92, 1, 'Y');
      }
      /* shelves of finished toys */
      for (const [x, list] of [[132, ['toyBall', 'toyBear', '']], [282, ['', 'toyTrain', 'toyBall']]]) {
        R(x, 74, 70, 4, 'Y'); R(x, 78, 70, 2, 'T'); R(x + 6, 80, 3, 6, 'T'); R(x + 61, 80, 3, 6, 'T');
        list.forEach((k, i) => { const s = Art.get(k || 'gift', k ? '' : i ? 'violet' : 'green'); c.drawImage(s, x + 2 + i * 23, 75 - s.height); });
      }
      /* floor */
      R(0, 170, W, 100, '#584458'); R(0, 170, W, 3, 'k'); R(0, 173, W, 2, '#6d566a');
      for (let r = 0; r < 6; r++) for (let i = -1; i < 18; i++) if ((i + r) % 2 === 0) R(i * 30 + r * 4, 175 + r * 17, 30, 17, '#4b3a4e');
      /* pipes */
      R(0, 100, 24, 7, 'E'); R(0, 100, 24, 2, 'e'); R(20, 60, 7, 47, 'E'); R(20, 60, 2, 47, 'e'); R(18, 78, 11, 4, 'Y');
      R(456, 100, 24, 7, 'E'); R(456, 100, 24, 2, 'e'); R(452, 28, 7, 79, 'E'); R(452, 28, 2, 79, 'e'); R(450, 52, 11, 4, 'Y');
      return cv;
    });
  },
  gear(r, f) {
    return cached('gear' + r + f, () => Art.bake(r * 2 + 7, r * 2 + 7, c => {
      const m = r + 3;
      for (let i = 0; i < 8; i++) { const a = (i + f / 4) * Math.PI / 4; Art.rect(c, m + Math.cos(a) * r - 2, m + Math.sin(a) * r - 2, 5, 5, PAL.Y); }
      Art.disc(c, m, m, r, PAL.Y); Art.disc(c, m - 1, m - 1, r - 2, PAL.y); Art.disc(c, m, m, r * 0.5, PAL.o); Art.disc(c, m, m, r * 0.25, PAL.k);
    }));
  },
  box(i) {
    const [a, b, hi] = [['r', 'R', 'p'], ['g', 'G', 'l'], ['v', 'V', 'i']][i];
    return cached('sortBox' + i, () => Art.bake(74, 56, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      R(4, 0, 66, 10, b); R(8, 3, 58, 7, 'k');
      R(3, 10, 68, 46, a); R(3, 10, 68, 3, hi); R(3, 10, 3, 46, hi); R(66, 10, 5, 46, b); R(3, 50, 68, 6, b);
      R(0, 8, 74, 5, a); R(0, 8, 74, 2, hi); R(0, 12, 74, 1, b);
      R(7, 16, 4, 36, 'y'); R(62, 16, 4, 36, 'Y');
      R(18, 16, 38, 34, 'Y'); R(19, 17, 36, 32, 'w'); R(19, 47, 36, 2, 'W');
      const s = Art.get(TOYS[i]); c.drawImage(s, 37 - (s.width >> 1), 33 - (s.height >> 1));
    }));
  }
};

class ToyStage extends Stage {
  constructor(st) {
    super(1, st);
    this.count = [8, 12, 15][st]; this.kinds = st === 0 ? 2 : 3;
    this.speed = [46, 66, 90][st]; this.gap = [122, 116, 112][st]; this.zone = [28, 26, 24][st]; this.waitMax = [6, 4.5, 3.5][st];
    this.hearts = 3; this.done = 0; this.streak = 0; this.mode = 'run'; this.belt = 0; this.jolt = 0; this.pull = 0;
    this.CX = 240; this.BY = 128; this.flying = []; this.bounce = [0, 0, 0];
    this.boxX = this.kinds === 2 ? [164, 316] : [118, 224, 330];
    let last = -1, run = 0;
    this.toys = Array.from({ length: this.count }, (_, i) => {
      let k = (Math.random() * this.kinds) | 0;
      if (k === last && ++run >= 2) { k = (k + 1) % this.kinds; }
      if (k !== last) run = 0;
      last = k;
      return { k, x: 96 - i * this.gap };
    });
    this.progress = [0, this.count, 'gift'];
    this.stopBtn = { x: 408, y: 184, w: 62, h: 34, label: 'STOP', act: () => {} };
    this.say(st === 0 ? 'WAIT FOR A TOY UNDER THE ARCH, THEN PRESS STOP!' : st === 1 ? 'A THIRD TOY JOINS IN. MATCH THE PICTURES!' : 'RUSH HOUR! KEEP YOUR EYES ON THE ARCH.', 5);
  }
  inZone() { return this.toys.find(t => Math.abs(t.x - this.CX) <= this.zone); }
  stopBelt() {
    if (this.mode !== 'run') return;
    this.pull = 0.3;
    const t = this.inZone();
    Sound.sfx('stop');
    if (t) { this.mode = 'stopped'; this.held = t; this.wait = this.waitMax; this.toast = null; if (this.st === 0 && this.done < 2) this.say('NOW PICK THE BOX WITH THE SAME PICTURE!', 5); }
    else { this.jolt = 0.25; this.say('NOT YET! WAIT UNTIL A TOY IS UNDER THE ARCH.', 1.8); }
  }
  choose(i) {
    if (i >= this.kinds || this.ended) return;
    const t = this.mode === 'stopped' ? this.held : this.inZone();
    if (!t) { Sound.sfx('deny'); this.say('NO TOY UNDER THE ARCH YET!', 1.5); return; }
    this.toys.splice(this.toys.indexOf(t), 1);
    this.mode = 'run'; this.held = null; this.done++; this.progress[0] = this.done; this.pull = 0.3; this.toast = null;
    const right = t.k === i;
    this.flying.push({ k: t.k, x0: t.x, y0: this.BY - 12, x1: this.boxX[i], y1: 190, age: 0, right, box: i });
    if (right) {
      this.streak++; this.score += 20; Sound.sfx('good');
      if (this.streak % 5 === 0) { this.score += 30; Sound.sfx('combo'); this.fx.text(W / 2, 100, '5 IN A ROW! +30', PAL.l); this.fx.burst(this.CX, 96, 24, [PAL.y, PAL.l, PAL.r]); }
    } else {
      this.streak = 0; this.hearts--; Sound.sfx('bad'); this.fx.shake(); this.hurt = 0.5;
      if (this.hearts <= 0) { this.fail('TOO MANY MIX-UPS!'); return; }
    }
    if (this.done >= this.count) this.win([['STAGE CLEAR', 50], ['NO-LIFE-LOST BONUS', this.hearts === 3 ? 50 : 0]]);
  }
  update(dt) {
    this.jolt = Math.max(0, this.jolt - dt); this.pull = Math.max(0, this.pull - dt); this.hurt = Math.max(0, (this.hurt || 0) - dt);
    this.bounce = this.bounce.map(b => Math.max(0, b - dt * 4));
    for (const f of this.flying) {
      f.age += dt * 2.3;
      if (f.age >= 1 && !f.landed) {
        f.landed = true; this.bounce[f.box] = 1;
        if (f.right) { this.fx.text(f.x1, 172, '+20'); this.fx.burst(f.x1, 184, 10, [PAL.y, PAL.w, PAL.l]); }
        else { this.fx.text(f.x1, 172, 'OOPS! IT WAS A ' + TOY_NAMES[f.k], PAL.p); this.fx.burst(f.x1, 184, 8, [PAL.r, PAL.R]); }
      }
    }
    this.flying = this.flying.filter(f => f.age < 1);
    if (this.ended) return;
    if (this.mode === 'run' && !this.jolt) {
      const d = this.speed * dt; this.belt += d;
      for (const t of this.toys) t.x += d;
      const lost = this.toys.find(t => t.x > W + 20);
      if (lost) { lost.x = Math.min(...this.toys.filter(t => t !== lost).map(t => t.x), 40) - this.gap; this.streak = 0; this.say('MISSED ONE! IT WILL COME AROUND AGAIN.', 2); }
      /* skip long empty stretches */
      const lead = Math.max(...this.toys.filter(t => t.x < this.CX + this.zone).map(t => t.x), -1e9);
      if (lead > -1e8 && lead < -10 && !this.toys.some(t => t.x > -10 && t.x < this.CX + this.zone)) for (const t of this.toys) if (t.x < 0) t.x += Math.min(120 * dt, -10 - lead);
    } else if (this.mode === 'stopped') {
      const h = this.held, d = clamp(this.CX - h.x, -90 * dt, 90 * dt);
      for (const t of this.toys) t.x += d; this.belt += d;
      this.wait -= dt;
      if (this.wait <= 0) { this.mode = 'run'; this.held = null; for (const t of this.toys) if (t !== h) t.x += 0; this.say('THE BELT STARTED AGAIN! PRESS STOP AGAIN.', 2); }
    }
    if (Input.hit('act') || Input.hit('ok') || Input.tap(this.stopBtn.x, this.stopBtn.y, 62, 38) || Input.tap(0, 80, W, 80)) this.stopBelt();
    ['n1', 'n2', 'n3'].forEach((k, i) => { if (Input.hit(k)) this.choose(i); });
    this.boxX.forEach((x, i) => { if (Input.tap(x - 40, 172, 80, 72)) this.choose(i); });
  }
  draw(g) {
    const t = this.t, moving = this.mode === 'run' && !this.jolt && !this.ended;
    g.drawImage(Factory.back(), 0, 0);
    const gf = Math.floor(this.belt / 4);
    Art.draw(g, Factory.gear(13, ((gf % 4) + 4) % 4), 104, 92); Art.draw(g, Factory.gear(9, 3 - ((gf % 4) + 4) % 4), 129, 84); Art.draw(g, Factory.gear(13, ((gf % 4) + 4) % 4), 340, 92);
    Env.bulbs(g, 0, 26, 160, 26, 8, t); Env.bulbs(g, 160, 26, 320, 26, 8, t); Env.bulbs(g, 320, 26, 480, 26, 8, t);
    /* arch, back half */
    const { CX, BY } = this, ready = !!this.inZone(), z = this.zone;
    if (ready) Art.drawGlow(g, CX, BY - 18, 42, this.mode === 'stopped' ? PAL.l : PAL.y, 1);
    /* belt */
    Art.rect(g, 0, BY - 1, W, 18, PAL.k); Art.rect(g, 0, BY, W, 15, PAL.s); Art.rect(g, 0, BY, W, 3, PAL.E); Art.rect(g, 0, BY + 3, W, 1, PAL.n);
    for (let x = -24 + (this.belt % 24); x < W; x += 24) { Art.rect(g, x, BY, 3, 3, PAL.e); Art.rect(g, x + 8, BY + 6, 8, 6, PAL.n); }
    Art.rect(g, CX - z, BY, z * 2, 3, frameOf(t, 4, 2) || ready ? PAL.y : PAL.Y);
    for (let x = 0; x < z * 2 - 4; x += 10) { Art.rect(g, CX - z + x + 2, BY + 5, 6, 8, PAL.y); Art.rect(g, CX - z + x + 4, BY + 5, 2, 8, PAL.r); }
    for (let x = 14; x < W; x += 56) { Art.disc(g, x, BY + 16, 5, PAL.k); Art.disc(g, x, BY + 16, 4, PAL.e); Art.rect(g, x + ((gf + x) % 2 ? 1 : -2), BY + 15, 2, 2, PAL.k); Art.rect(g, x + 24, BY + 17, 7, 30, PAL.k); Art.rect(g, x + 25, BY + 17, 5, 29, PAL.E); Art.rect(g, x + 25, BY + 17, 2, 29, PAL.e); }
    /* toys */
    for (const toy of this.toys) if (toy.x > -20 && toy.x < W + 20) {
      const wob = moving ? (frameOf(t + toy.x * 0.01, 6, 2)) : 0;
      Art.drawBase(g, Art.get(TOYS[toy.k]), toy.x, BY + 1 - wob);
    }
    /* arch, front */
    for (const s of [-1, 1]) { const x = CX + s * (z + 7) - 3; Art.rect(g, x - 1, 78, 8, BY - 77, PAL.k); Art.rect(g, x, 78, 6, BY - 78, PAL.y); for (let y = 82; y < BY - 4; y += 10) Art.rect(g, x, y, 6, 5, PAL.r); Art.rect(g, x + 5, 78, 1, BY - 78, PAL.Y); }
    Art.rect(g, CX - z - 14, 70, z * 2 + 28, 12, PAL.k); Art.rect(g, CX - z - 13, 71, z * 2 + 26, 10, PAL.r); Art.rect(g, CX - z - 13, 71, z * 2 + 26, 2, PAL.w); Art.rect(g, CX - z - 13, 79, z * 2 + 26, 2, PAL.R);
    Art.draw(g, Art.get('star'), CX - 7, 60 - (ready ? frameOf(t, 8, 2) : 0));
    for (const s of [-1, 1]) { Art.rect(g, CX + s * (z + 1) - 2, 74, 5, 4, ready ? PAL.l : PAL.R); }
    if (this.mode === 'stopped') { Art.rect(g, CX - 26, 88, 52, 6, PAL.k); Art.rect(g, CX - 25, 89, 50 * this.wait / this.waitMax, 4, this.wait < 1.2 ? PAL.r : PAL.l); }
    /* boxes */
    this.boxX.forEach((x, i) => {
      const b = Factory.box(i), up = Math.round(Math.sin(this.bounce[i] * Math.PI) * 4), hot = this.mode === 'stopped' && frameOf(t, 4, 2);
      Art.rect(g, x - 40, 240, 80, 4, '#33273a');
      Art.draw(g, b, x - 38, 184 - up);
      if (hot) { Art.rect(g, x - 40, 244, 80, 2, PAL.y); }
      Art.rect(g, x - 9, 236 - up, 19, 13, PAL.k); Art.rect(g, x - 8, 237 - up, 17, 11, PAL.y); Text.draw(g, i + 1, x + 1, 239 - up, { align: 'center', color: PAL.k, shadow: false });
      if (this.mode === 'stopped') { const o = frameOf(t, 4, 2) * 2, a = cached('miniDown', () => Art.bake(9, 7, c => { Art.rect(c, 3, 0, 3, 3, PAL.y); for (let k = 0; k < 4; k++) Art.rect(c, k + 1, 3 + k, 7 - k * 2, 1, PAL.y); })); Art.draw(g, a, x - 5, 172 + o); }
    });
    for (const f of this.flying) { const u = Math.min(1, f.age), s = Art.get(TOYS[f.k]); Art.draw(g, s, lerp(f.x0, f.x1, u) - s.width / 2, lerp(f.y0, f.y1, u * u) - Math.sin(u * Math.PI) * 26 - s.height / 2); }
    /* Pip and the lever */
    const down = this.pull > 0 || this.mode === 'stopped';
    Art.rect(g, 58, 232, 16, 9, PAL.k); Art.rect(g, 59, 233, 14, 7, PAL.E); Art.line(g, 66, 232, down ? 76 : 60, 212, PAL.k, 4); Art.line(g, 66, 232, down ? 76 : 60, 212, PAL.W, 2); Art.disc(g, down ? 76 : 60, 210, 4, PAL.k); Art.disc(g, down ? 76 : 60, 210, 3, PAL.r);
    Pip.draw(g, 34, 242, this.ended === 'win' ? 'party' : this.hurt || this.ended ? 'fall' : this.pull ? 'wave' : 'idle', t);
    const sb = Object.assign({}, this.stopBtn, { label: this.mode === 'stopped' ? 'STOPPED' : 'STOP' });
    UI.button(g, sb, ready && this.mode === 'run', this.pull > 0, t);
    if (!Input.touch) Text.draw(g, 'SPACE', 439, 224, { align: 'center', color: PAL.i });
    if (this.streak > 1) Text.draw(g, 'STREAK ' + this.streak, 439, 160, { align: 'center', color: PAL.l });
    this.drawToast(g, 30);
  }
}

/* ================ 12.3 ROOFTOP RUSH - run and jump ===================== */
/* Each roof: [gap before it, width, top y, options]. */
const ROOFS = [
  {
    roofs: [
      [0, 170, 200, {}], [30, 130, 194, { p: [[66, -14]] }], [32, 140, 202, {}], [34, 120, 190, { flag: 1 }],
      [34, 130, 184, { p: [[64, -42]] }], [36, 150, 196, { flag: 1 }], [36, 120, 186, { p: [[60, -14]] }], [38, 140, 194, { flag: 1 }]
    ], end: [38, 180]
  },
  {
    roofs: [
      [0, 150, 198, {}], [42, 140, 192, { ch: [66], p: [[75, -44]] }], [44, 140, 200, { ice: 1, p: [[76, -14]] }], [46, 120, 188, { flag: 1 }],
      [46, 214, 194, { ch: [44, 126], p: [[90, -14]] }], [48, 130, 186, { ice: 1 }], [48, 120, 194, { flag: 1, p: [[60, -44]] }], [50, 190, 198, { ice: 1, ch: [62] }],
      [48, 120, 188, { p: [[58, -14]] }], [50, 130, 194, { flag: 1 }]
    ], end: [50, 178]
  },
  {
    roofs: [
      [0, 140, 198, {}], [50, 110, 190, { p: [[54, -14]] }], [54, 150, 198, { flag: 1, cloud: [[84, -66, -12, 2.6]] }], [54, 110, 188, { p: [[54, -46]] }],
      [56, 150, 194, { ch: [50], p: [[59, -48]], cloud: [[112, -68, -12, 2.3]] }], [56, 110, 200, { ice: 1, p: [[60, -14]] }], [54, 130, 190, { flag: 1 }],
      [58, 150, 196, { cloud: [[52, -66, -12, 2.2], [112, -12, -66, 2.2]], p: [[82, -14]] }], [56, 110, 188, { ice: 1 }], [56, 130, 196, { flag: 1, p: [[66, -46]] }],
      [58, 190, 190, { ch: [54], cloud: [[142, -68, -12, 2.2]] }], [58, 100, 198, { p: [[50, -14]] }], [58, 120, 190, { flag: 1 }]
    ], end: [60, 176]
  }
];
const Roofs = {
  back() {
    return cached('roofBack', () => {
      const cv = makeCanvas(W, H), c = ctxOf(cv);
      Env.sky(c, H, { moon: [330, 74, 34], seed: 41, stars: 150, bands: [PAL.k, '#0e172b', PAL.n, '#1a2546', '#2a3260', '#3b3f73', '#53528a'] });
      return cv;
    });
  },
  far() {
    return cached('roofFar', () => {
      const cv = makeCanvas(W * 2, H), c = ctxOf(cv), r = seeded(5);
      for (let x = -10; x < W * 2; x += 34 + r() * 20) {
        const w = 34 + r() * 26, y = 168 + r() * 30, half = w / 2;
        Art.rect(c, x, y, w, H - y, '#232c52');
        for (let i = 0; i < 16; i++) { Art.rect(c, x + half - 2 - i * (half + 2) / 16, y - 16 + i, 4 + i * (half + 2) / 8, 1, i < 4 ? '#7f86ae' : '#1b2344'); }
        for (let k = 0; k < 4; k++) if (r() < 0.7) Art.rect(c, x + 6 + (k % 2) * 14, y + 8 + (k >> 1) * 16, 5, 6, r() < 0.6 ? PAL.Y : '#38406a');
      }
      return cv;
    });
  },
  near() {
    return cached('roofNear', () => {
      const cv = makeCanvas(W * 2, H), c = ctxOf(cv), r = seeded(8);
      for (let i = 0; i < 15; i++) { const x = i * 65 + r() * 14; if (i % 4 === 2) Art.drawBase(c, Env.pine(88, i % 3 + 1, true), x + 24, 264); else { const h = Env.house(60, 66 + (i % 3) * 8, { lit: true, seed: i, wall: '#2f3a63', wallD: '#262f54', roof: '#4b4a7d', roofD: '#3a3a68', door: 0.5 }); Art.drawBase(c, h, x + 28, 268 + (i % 2) * 8); } }
      return cv;
    });
  },
  roof(w, y, i, ice) {
    return cached('roof' + [w, y, i, ice], () => Art.bake(w, H - y + 24, c => {
      const R = (x, yy, ww, h, k) => Art.rect(c, x, yy, ww, h, PAL[k] || k), h = H - y + 24, r = seeded(i * 31 + w);
      const [wa, wd] = [['t', 'T'], ['v', 'V'], ['Y', 'o'], ['j', '#456a88']][i % 4], [ra, rd] = [['r', 'R'], ['g', 'G'], ['R', 'T']][i % 3];
      R(8, 24, w - 16, h - 24, wa); R(w - 18, 24, 10, h - 24, wd); R(8, 24, w - 16, 5, wd);
      for (let yy = 34; yy < h; yy += 7) R(8, yy, w - 16, 1, wd);
      for (let x = 20; x < w - 26; x += 28) {
        const lit = r() < 0.75; R(x - 2, 38, 18, 21, 'T'); R(x, 40, 14, 17, lit ? 'y' : 's'); if (lit) R(x + 2, 42, 10, 9, 'h'); else R(x, 40, 3, 5, 'E'); R(x + 6, 40, 2, 17, 'T'); R(x, 47, 14, 1, 'T'); R(x - 3, 59, 20, 3, 'w');
      }
      R(2, 6, w - 4, 18, ra); for (let k = 0; k < 4; k++) { R(2, 10 + k * 4, w - 4, 1, rd); for (let x = 3 + (k % 2) * 4; x < w - 3; x += 8) R(x, 7 + k * 4, 1, 3, rd); }
      R(0, 22, w, 3, rd);
      const top = ice ? ['#c9e4ec', 'i', 'j'] : ['w', 'w', 'W'];
      R(1, 0, w - 2, 7, top[1]); R(0, 1, w, 6, top[1]); R(2, 0, w - 4, 2, top[0]);
      for (let x = 0; x < w; x++) { const d = 3 + Math.sin(x * 0.3 + i) * 2.2 + r() * 1.5; R(x, 7, 1, d, top[1]); R(x, 6 + d, 1, 2, top[2]); }
      if (ice) { for (let x = 6; x < w - 14; x += 15) { Art.line(c, x, 5, x + 4, 1, PAL.w); Art.line(c, x + 3, 5, x + 7, 1, PAL.w); } for (let x = 4; x < w; x += 9) { R(x, 10, 2, 6 + (x % 4), 'i'); R(x, 10, 1, 5, 'w'); } }
      else for (let x = 5; x < w; x += 13) R(x, 23, 2, 2 + x % 4, 'w');
    }));
  },
  chimney(w, h) {
    return cached('chim' + w + '-' + h, () => Art.bake(w + 4, h + 4, c => {
      const R = (x, y, ww, hh, k) => Art.rect(c, x, y, ww, hh, PAL[k] || k);
      R(2, 4, w, h, 'r'); R(2, 4, 3, h, 'p'); R(w - 3, 4, 5, h, 'R');
      for (let y = 8, k = 0; y < h + 4; y += 5, k++) { R(2, y, w, 1, 'R'); for (let x = 5 + (k % 2) * 5; x < w; x += 10) R(x, y, 1, 5, 'R'); }
      R(0, 2, w + 4, 6, 'R'); R(0, 2, w + 4, 1, 'r'); R(1, 0, w + 2, 4, 'w'); R(w - 4, 1, 6, 3, 'W'); R(5, 4, 4, 2, 'w');
    }));
  }
};

class RoofStage extends Stage {
  constructor(st) {
    super(2, st);
    this.pad = 'platform';
    const L = ROOFS[st];
    let x = 0;
    this.solids = []; this.roofs = []; this.gifts = []; this.clouds = [];
    L.roofs.forEach(([gap, w, y, o], i) => {
      x += gap;
      const r = { x, y, w, h: 400, i, ice: !!o.ice, flag: i === 0 || !!o.flag, hasFlag: !!o.flag, lit: i === 0 };
      this.roofs.push(r); this.solids.push(r);
      (o.ch || []).forEach(dx => this.solids.push({ x: x + dx, y: y - 20, w: 18, h: 20, chimney: true }));
      (o.p || []).forEach(([dx, dy], k) => this.gifts.push({ x: x + dx, y: y + dy, k: (i + k) % 4 }));
      (o.cloud || []).forEach(([dx, a, b, per]) => this.clouds.push({ x: x + dx, a: y + a, b: y + b, per, y: y + a }));
      x += w;
    });
    x += L.end[0];
    this.goal = { x, y: L.end[1], w: 46, h: 400, goal: true };
    this.solids.push(this.goal);
    this.len = x + 46 + 120;
    this.p = { x: 40, y: L.roofs[0][2], vx: 0, vy: 0, ground: true, flip: false, coyote: 0, buffer: 0 };
    this.check = this.roofs[0]; this.falls = 0; this.got = 0; this.cam = 0; this.dead = 0; this.safe = 0; this.runT = 0;
    this.snow = new Snow(46);
    this.progress = [0, this.gifts.length, 'gift'];
    this.say([Input.touch ? 'USE THE ARROWS TO RUN AND THE STAR TO JUMP!' : 'ARROWS TO RUN. SPACE TO JUMP!', 'BLUE ROOFS ARE ICY. PIP WILL SLIDE!', 'WAIT FOR THE STORM CLOUDS TO FLOAT UP!'][st], 5);
  }
  update(dt) {
    this.snow.update(dt, -14 - this.p.vx * 0.3);
    for (const c of this.clouds) c.y = lerp(c.a, c.b, 0.5 - 0.5 * Math.cos(this.t / c.per * TAU));
    if (this.dead > 0) {
      this.dead -= dt; this.p.vy += 700 * dt; this.p.y += this.p.vy * dt;
      if (this.dead <= 0) this.respawn();
    } else {
      if ((Input.hit('act') || Input.hit('up')) && !this.ended) this.p.buffer = 0.12;
      /* small fixed slices keep jumps identical at any frame rate */
      this.acc = (this.acc || 0) + dt;
      while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.step(1 / 120); if (this.dead) break; }
    }
    this.safe = Math.max(0, this.safe - dt);
    const want = clamp(this.p.x - W * 0.38 + (this.p.flip ? -20 : 20), 0, this.len - W);
    this.cam += (want - this.cam) * Math.min(1, dt * 7);
  }
  step(dt) {
    const p = this.p, roof = p.on, ice = roof && roof.ice;
    const dir = this.ended ? 0 : (Input.down('right') ? 1 : 0) - (Input.down('left') ? 1 : 0);
    const MAX = 118, acc = p.ground ? (ice ? 260 : 1100) : 850, fr = p.ground ? (ice ? 70 : 1300) : 420;
    if (dir) { p.vx = clamp(p.vx + dir * acc * dt, -MAX, MAX); p.flip = dir < 0; this.runT += dt; }
    else { const s = Math.sign(p.vx); p.vx -= s * Math.min(Math.abs(p.vx), fr * dt); }
    p.coyote = p.ground ? 0.09 : p.coyote - dt; p.buffer -= dt;
    if (p.buffer > 0 && p.coyote > 0) { p.vy = -304; p.ground = false; p.coyote = 0; p.buffer = 0; Sound.sfx('jump'); for (let i = 0; i < 5; i++) this.fx.add({ x: p.x + rand(-6, 6), y: p.y, vx: rand(-30, 30), vy: rand(-20, 0), g: 80, life: 0.4, size: 2, color: PAL.w }); }
    p.vy = Math.min(p.vy + 900 * dt, 420);
    const HW = 6, HH = 26;
    const hits = s => p.x + HW > s.x && p.x - HW < s.x + s.w && p.y > s.y && p.y - HH < s.y + s.h;
    p.x = Math.max(8, p.x + p.vx * dt);
    for (const s of this.solids) if (hits(s)) { p.x = p.vx > 0 ? s.x - HW : p.vx < 0 ? s.x + s.w + HW : p.x; p.vx = 0; }
    const was = p.ground;
    p.y += p.vy * dt; p.ground = false; p.on = null;
    for (const s of this.solids) if (hits(s)) {
      if (p.vy >= 0) { p.y = s.y; p.ground = true; p.on = s; if (!was && p.vy > 160) { Sound.sfx('land'); this.fx.burst(p.x, p.y, 6, [PAL.w, PAL.W], { speed: 40, life: 0.4 }); } }
      p.vy = 0;
    }
    if (this.ended) return;
    if (p.on && p.on.flag && !p.on.lit) { p.on.lit = true; Sound.sfx('check'); this.fx.text(p.on.x + 14, p.on.y - 44, 'CHECKPOINT!', PAL.l); }
    if (p.on && p.on.flag && p.on.i > this.check.i) this.check = p.on;
    for (const f of this.gifts) if (!f.got && Math.abs(f.x - p.x) < 17 && Math.abs(f.y - 4 - (p.y - 14)) < 24) {
      f.got = true; this.got++; this.progress[0] = this.got; this.add(20, f.x, f.y - 14); Sound.sfx('present'); this.fx.burst(f.x, f.y, 14, [PAL.y, PAL.h, PAL.r]);
    }
    if (!this.safe) for (const c of this.clouds) if (Math.abs(c.x - p.x) < 18 && Math.abs(c.y - (p.y - 13)) < 20) {
      p.vx = -118; p.vy = -170; p.ground = false; this.safe = 1.1; Sound.sfx('hit'); this.fx.shake(); this.fx.burst(p.x, p.y - 14, 12, [PAL.v, PAL.w, PAL.y]);
    }
    if (p.y > H + 50) { this.falls++; this.dead = 0.55; p.vy = 0; Sound.sfx('fall'); this.fx.burst(p.x, H - 6, 18, [PAL.w, PAL.W, PAL.i], { up: 90 }); }
    if (p.on === this.goal) {
      p.vx = 0; this.fx.burst(p.x, p.y - 20, 50, [PAL.y, PAL.h, PAL.r, PAL.l], { speed: 130, life: 1.4 });
      this.win([['CHIMNEY REACHED', 50], ['ALL PRESENTS', this.got === this.gifts.length ? 50 : 0], ['NO-FALL BONUS', this.falls ? 0 : 50]], 2);
    }
  }
  respawn() {
    const r = this.check;
    Object.assign(this.p, { x: r.x + 26, y: r.y - 60, vx: 0, vy: 0, ground: false, flip: false, on: null, buffer: 0 });
    this.dead = 0; this.safe = 1.2;
    this.say('NO WORRIES! BACK TO THE LAST CHECKPOINT.', 2.2);
  }
  draw(g) {
    const cam = Math.round(this.cam), t = this.t, p = this.p;
    g.drawImage(Roofs.back(), 0, 0);
    const layer = (cv, k) => { const o = Math.round(cam * k) % cv.width; g.drawImage(cv, -o, 0); if (cv.width - o < W) g.drawImage(cv, cv.width - o, 0); };
    layer(Roofs.far(), 0.18); layer(Roofs.near(), 0.42);
    this.snow.draw(g);
    for (const s of this.solids) {
      if (s.x + s.w < cam - 30 || s.x > cam + W + 30) continue;
      if (s.chimney) { Art.draw(g, Roofs.chimney(18, 20), s.x - 3 - cam, s.y - 3); if (Math.random() < 0.03) this.fx.smoke(s.x + 9, s.y - 4, { size: 2, life: 1.4 }); }
      else if (s.goal) {
        Art.drawGlow(g, s.x + 23 - cam, s.y - 34, 40, PAL.y, 0.9);
        Art.draw(g, Roofs.chimney(46, H - s.y), s.x - 3 - cam, s.y - 3);
        if (this.ended !== 'win') { const b = Math.sin(t * 3) * 3; Art.draw(g, Art.get('star'), s.x + 15 - cam, s.y - 40 + b); Text.draw(g, 'DELIVER!', s.x + 23 - cam, s.y - 54, { align: 'center', color: PAL.y }); }
      } else {
        Art.draw(g, Roofs.roof(s.w, s.y, s.i, s.ice), s.x - 1 - cam, s.y - 1);
        if (s.hasFlag) {
          const lx = s.x + 14 - cam; Art.rect(g, lx - 1, s.y - 30, 3, 30, PAL.k); Art.rect(g, lx, s.y - 30, 1, 30, PAL.Y);
          if (s.lit) Art.drawGlow(g, lx + 1, s.y - 28, 22, PAL.y, 1);
          Art.draw(g, Art.get(s.lit ? 'lanternLit' : 'lantern'), lx - 8, s.y - 40);
        }
        if (s.ice && Math.random() < 0.05) this.fx.sparkle(s.x + rand(8, s.w - 8), s.y + 1, PAL.w);
      }
    }
    for (const f of this.gifts) if (!f.got && f.x > cam - 20 && f.x < cam + W + 20) {
      const y = f.y + Math.sin(t * 3 + f.x) * 2.5;
      Art.drawGlow(g, f.x - cam, y, 18, PAL.y, 0.8);
      Art.draw(g, Art.get('gift', ['', 'green', 'red', 'violet'][f.k]), f.x - 10 - cam, y - 10);
    }
    for (const c of this.clouds) this.drawCloud(g, c.x - cam, c.y, t);
    /* Pip */
    if (!(this.safe > 0 && frameOf(t, 14, 2))) {
      const a = this.ended === 'win' ? 'party' : this.dead || p.vy > 330 ? 'fall' : !p.ground ? 'jump' : Math.abs(p.vx) > 12 && (Input.down('left') || Input.down('right')) ? 'walk' : 'idle';
      Pip.draw(g, p.x - cam, p.y + 1, a, a === 'walk' ? this.runT : t, p.flip);
    }
    this.fx.draw(g, cam, 0);
    this.ownFx = true;
    this.drawBar(g, p.x / this.goal.x);
    this.drawToast(g, 48);
  }
  drawBar(g, u) {
    u = clamp(u, 0, 1);
    Art.rect(g, 119, 27, 242, 7, PAL.k); Art.rect(g, 120, 28, 240, 5, PAL.b); Art.rect(g, 120, 28, 240 * u, 5, PAL.l); Art.rect(g, 120, 28, 240 * u, 1, PAL.w);
    Art.draw(g, Art.get('star'), 354, 22);
    const cv = Pip.get('idle0'); g.drawImage(cv, 5, 5, 24, 21, Math.round(108 + 240 * u), 19, 24, 21);
  }
  drawCloud(g, x, y, t) {
    const cv = Env.cloud(42, 26, true, 3);
    Art.draw(g, cv, x - 22, y - 13);
    Art.rect(g, x - 8, y - 1, 3, 4, PAL.k); Art.rect(g, x + 5, y - 1, 3, 4, PAL.k); Art.rect(g, x - 9, y - 3, 4, 1, PAL.k); Art.rect(g, x + 5, y - 3, 4, 1, PAL.k); Art.rect(g, x - 3, y + 5, 6, 1, PAL.k);
    if (frameOf(t, 5, 4) === 0) { Art.rect(g, x - 1, y + 12, 3, 4, PAL.y); Art.rect(g, x - 3, y + 15, 3, 4, PAL.y); Art.rect(g, x - 2, y + 18, 1, 3, PAL.y); }
  }
}

/* =============== 12.4 SLEIGH TROUBLE - change lanes ==================== */
/* Hand-made rows, first row first. C cloud, S storm cloud, B balloon, P present.
   Every row leaves a lane that can be reached from the row before it. */
const FLIGHTS = [
  { speed: 100, gap: 122, rows: '... .C. P.. C.. ..C .P. C.C .C. ..P C.. CC. .P. .C. C.. ..C .C. ..C .P.' },
  { speed: 142, gap: 124, rows: '.S. C.. P.C ..C CC. C.P .C. C.. CPC .C. ..S C.. .CC ..C CPS C.. SC. .CP C.. C.C PC. ..S .CC ..C C.. CC. .CP ...' },
  { speed: 182, gap: 130, rows: 'C.. .BC P.C ..S CPC CC. C.P .C. S.C CPC .CC PC. ..B C.C CC. BCP C.. C.C .C. PCS ..C C.C SC. C.. .CP CB. C.C PC. .CC ..C C.S CCP C.. C.C .CB ..C C.C CC. ...' }
];
const Flight = {
  LANES: [150, 240, 330],
  ground() {
    return cached('flightGround', () => {
      const LH = 540, cv = makeCanvas(W, LH), c = ctxOf(cv), r = seeded(77);
      Art.rect(c, 0, 0, W, LH, '#1d3152');
      const each = (y, h, fn) => { fn(y); if (y + h > LH) fn(y - LH); if (y < h) fn(y + LH); };
      for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * LH, w = 30 + r() * 80, k = i % 3 ? '#22395e' : '#28446c'; each(y, 40, q => { for (let j = 0; j < 14; j++) { const hw = w * Math.sin((j + 0.5) / 14 * Math.PI) * 0.5; Art.rect(c, x - hw, q + j, hw * 2, 1, k); } }); }
      /* frozen river that meets itself when the picture repeats */
      for (let y = 0; y < LH; y++) { const x = 78 + Math.sin(y / LH * TAU) * 40 + Math.sin(y / LH * TAU * 3) * 10; Art.rect(c, x - 13, y, 27, 1, '#3f668a'); Art.rect(c, x - 10, y, 21, 1, PAL.j); if (y % 9 < 2) Art.rect(c, x - 4 + (y % 5), y, 7, 1, PAL.i); }
      /* road */
      for (let y = 0; y < LH; y++) { const x = 396 + Math.sin(y / LH * TAU + 2) * 34; Art.rect(c, x - 6, y, 12, 1, '#35527a'); if (y % 12 < 6) Art.rect(c, x, y, 1, 1, PAL.i); }
      /* pine trees seen from above: small, leaning, with a shadow */
      const top = (x, y) => { const h = 22 + (Math.round(x * 7) % 3) * 5, p = Env.pine(h, 1 + (Math.round(x) % 4), true); Art.rect(c, x - 2, y + 6, 13, 3, '#152541'); Art.drawBase(c, p, x, y + 8); };
      for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * LH; const rx = 78 + Math.sin(y / LH * TAU) * 40 + Math.sin(y / LH * TAU * 3) * 10; if (Math.abs(x - rx) > 26) each(y, 34, q => top(x, q)); }
      const home = (x, y, k) => {
        Art.rect(c, x + 2, y + 3, 30, 24, '#152541'); Art.rect(c, x, y, 30, 24, PAL.k);
        Art.rect(c, x + 1, y + 1, 28, 11, k ? PAL.g : PAL.r); Art.rect(c, x + 1, y + 12, 28, 11, k ? PAL.G : PAL.R); Art.rect(c, x + 1, y + 1, 28, 5, PAL.w); Art.rect(c, x + 1, y + 10, 28, 3, PAL.W);
        for (let i = 2; i < 28; i += 5) Art.rect(c, x + i, y + 6, 3, 1 + (i % 3), PAL.w);
        Art.rect(c, x + 20, y + 4, 6, 6, PAL.k); Art.rect(c, x + 21, y + 5, 4, 4, PAL.R);
        Art.drawGlow(c, x + 8, y + 28, 12, PAL.y, 0.9); Art.rect(c, x + 5, y + 25, 6, 2, PAL.y);
      };
      [[425, 60], [345, 170], [440, 280], [352, 390], [430, 470], [150, 110], [18, 250], [150, 330], [130, 455], [230, 220], [250, 430], [240, 40]].forEach(([x, y], i) => each(y, 34, q => home(x, q, i % 2)));
      return cv;
    });
  },
  sleigh() {
    return cached('sleigh', () => Art.bake(48, 44, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      /* runners */
      for (const x of [2, 43]) { R(x, 10, 3, 30, 'Y'); R(x, 10, 1, 30, 'y'); R(x, 6, 3, 5, 'y'); }
      R(5, 18, 38, 3, 'Y');
      /* body */
      R(7, 12, 34, 28, 'r'); R(7, 12, 3, 28, 'p'); R(37, 12, 4, 28, 'R'); R(7, 34, 34, 6, 'R'); R(7, 32, 34, 2, 'y'); R(9, 38, 30, 1, 'Y');
      R(10, 14, 28, 18, 'T');
      /* Santa and Pip from behind */
      R(12, 14, 14, 12, 'r'); R(12, 22, 14, 4, 'R'); R(12, 9, 14, 5, 'w'); R(13, 13, 12, 1, 'W'); R(13, 2, 12, 8, 'r'); R(15, 0, 8, 3, 'r'); R(15, 1, 3, 7, 'p'); R(22, 3, 3, 6, 'R'); R(24, 0, 4, 4, 'w');
      R(28, 18, 9, 8, 'g'); R(28, 14, 9, 4, 'w'); R(29, 9, 7, 5, 'r'); R(31, 6, 4, 4, 'r'); R(30, 9, 2, 4, 'p'); R(35, 7, 3, 3, 'y');
      /* sack */
      R(11, 24, 26, 12, 'Y'); R(13, 22, 22, 3, 'Y'); R(12, 24, 10, 8, 'y'); R(11, 33, 26, 3, 'o'); R(27, 25, 1, 8, 'o'); R(18, 27, 1, 6, 'Y');
      c.drawImage(Art.get('star'), 17, 22);
    }));
  }
};
class SleighStage extends Stage {
  constructor(st) {
    super(3, st);
    this.pad = 'lanes';
    const F = FLIGHTS[st];
    this.speed = F.speed; this.hearts = 3; this.lane = 1; this.x = Flight.LANES[1]; this.y = 214; this.scroll = 0; this.safe = 0; this.got = 0;
    this.items = []; let need = 0;
    F.rows.split(' ').forEach((row, i) => [...row].forEach((ch, l) => {
      if (ch === '.') return;
      if (ch === 'P') need++;
      this.items.push({ ch, l, d: 330 + i * F.gap, seed: (i * 3 + l) % 5 });
    }));
    this.need = need; this.length = 330 + F.rows.split(' ').length * F.gap + 60; this.dist = 0;
    this.progress = [0, need, 'gift'];
    this.snow = new Snow([36, 60, 90][st]);
    this.say([Input.touch ? 'USE THE BIG ARROWS TO CHANGE LANES!' : 'PRESS LEFT OR RIGHT TO CHANGE LANES!', 'FASTER NOW! LOOK AHEAD FOR THE GAP.', 'THE STORM IS HERE! HOLD ON TIGHT!'][st], 4);
  }
  shift(d) {
    const n = clamp(this.lane + d, 0, 2);
    if (n !== this.lane) { this.lane = n; Sound.sfx('swoosh'); this.fx.burst(this.x, this.y + 16, 6, [PAL.h, PAL.y], { speed: 40 }); }
  }
  update(dt) {
    this.snow.update(dt, -10, 3 + this.st);
    this.safe = Math.max(0, this.safe - dt);
    if (!this.ended) {
      if (Input.hit('left')) this.shift(-1);
      if (Input.hit('right')) this.shift(1);
      if (Input.clicked && Input.my > 24 && !Input.touch) this.shift(Input.mx < this.x ? -1 : 1);
    }
    const tx = Flight.LANES[this.lane], v = 560 * dt;
    this.lean = Math.sign(Math.round(tx - this.x)); this.x += clamp(tx - this.x, -v, v);
    const sp = this.ended === 'fail' ? 30 : this.speed;
    this.scroll += sp * dt; this.dist += sp * dt;
    if (this.ended === 'win') this.y -= (240 - this.y) * dt * 2.2; else if (this.ended === 'fail') this.y += 40 * dt;
    if (Math.random() < dt * 24) this.fx.add({ x: this.x + rand(-18, 18), y: this.y + 20, vy: 60, vx: rand(-8, 8), life: 0.6, size: pick([1, 2]), color: pick([PAL.y, PAL.h, PAL.w]) });
    if (this.ended) return;
    for (const o of this.items) {
      if (o.gone) continue;
      const oy = this.itemY(o), dx = Math.abs(Flight.LANES[o.l] - this.x), dy = Math.abs(oy - this.y);
      if (o.ch === 'P') {
        if (dx < 36 && dy < 30) { o.gone = true; this.got++; this.progress[0] = this.got; this.add(20, this.x, this.y - 34); Sound.sfx('present'); this.fx.burst(Flight.LANES[o.l], oy, 14, [PAL.y, PAL.h, PAL.r]); }
      } else if (!this.safe && dx < 32 && dy < 24) {
        this.hearts--; this.safe = 1.3; o.gone = true; Sound.sfx('hit'); this.fx.shake(0.35); this.fx.burst(this.x, oy, 20, [PAL.w, PAL.W, PAL.i], { speed: 90 });
        if (this.hearts <= 0) { this.fail('THE SLEIGH NEEDS A REST!'); return; }
      }
    }
    if (this.dist >= this.length) this.win([['SAFE FLIGHT', 50], ['ALL PRESENTS', this.got === this.need ? 50 : 0], ['NO-DAMAGE BONUS', this.hearts === 3 ? 50 : 0]], 2);
  }
  itemY(o) { return this.y0 - (o.d - this.dist); }
  get y0() { return 214; }
  draw(g) {
    const t = this.t, gr = Flight.ground(), o = Math.round(this.scroll * 0.6) % gr.height;
    g.drawImage(gr, 0, o); if (o > 0) g.drawImage(gr, 0, o - gr.height);
    /* wispy low clouds for depth */
    for (let i = 0; i < 4; i++) { const y = ((this.scroll * 0.85 + i * 97) % 390) - 60; g.globalAlpha = 0.22; Art.draw(g, Env.cloud(90, 34, false, i + 5), [-20, 380, 30, 420][i], y); g.globalAlpha = 1; }
    /* lane markers */
    for (const x of [105, 195, 285, 375]) for (let y = (this.scroll % 30) - 30; y < H; y += 30) { Art.rect(g, x, y, 2, 8, PAL.i); Art.rect(g, x, y, 2, 2, PAL.w); }
    for (const it of this.items) {
      if (it.gone) continue;
      const x = Flight.LANES[it.l], y = this.itemY(it);
      if (y < -40 || y > H + 40) continue;
      if (it.ch === 'P') { const b = Math.sin(t * 4 + it.d) * 2; Art.drawGlow(g, x, y + b, 24, PAL.y, 1); Art.draw(g, Art.get('gift', ['', 'red', 'green', '', 'violet'][it.seed]), x - 10, y - 10 + b); }
      else if (it.ch === 'B') Art.draw(g, Env.balloon(), x - 15, y - 21 + Math.sin(t * 2 + it.d) * 2);
      else {
        const storm = it.ch === 'S';
        Art.draw(g, Env.cloud(62, 34, storm, it.seed + 1), x - 32, y - 18);
        if (storm && frameOf(t + it.seed, 6, 5) < 2) { Art.rect(g, x - 1, y + 12, 5, 6, PAL.y); Art.rect(g, x - 4, y + 17, 5, 5, PAL.y); Art.rect(g, x - 3, y + 21, 2, 5, PAL.h); }
      }
    }
    /* reindeer team and sleigh */
    if (!(this.safe > 0 && frameOf(t, 14, 2))) {
      const x = this.x + this.lean, y = this.y, hop = frameOf(t, 7, 2), S = Flight.sleigh(), rb = Art.get('reinBack');
      Art.drawGlow(g, x, y + 4, 40, PAL.y, 0.5);
      for (const s of [-1, 1]) { Art.line(g, x + s * 13, y - 26, x + s * 13, y - 8, PAL.Y); Art.draw(g, rb, x + s * 12 - 9 + this.lean * 2, y - 44 - (s > 0 ? hop : 1 - hop) * 2); }
      Art.draw(g, S, x - 25, y - 20 + Math.sin(t * 5));
    }
    this.snow.draw(g);
    RoofStage.prototype.drawBar.call(this, g, this.dist / this.length);
    this.drawToast(g);
  }
}

/* ============== 12.5 THE LAST STAR - explore and collect =============== */
/* The village is laid out on a 960 x 800 plan, then spread out by SPREAD.
   Things close to a landmark keep their distance to it, so landmarks stay intact. */
const SPREAD = 1.5;
const LANDMARKS = [[190, 190, 115], [170, 520, 115], [800, 490, 178], [780, 180, 115], [480, 690, 95], [480, 360, 100]];
function plan(x, y) {
  const m = LANDMARKS.find(([a, b, r]) => Math.hypot(a - x, b - y) < r);
  return m ? [m[0] * SPREAD + x - m[0], m[1] * SPREAD + y - m[1]] : [x * SPREAD, y * SPREAD];
}
const PLACES = [
  { name: 'FROZEN FOUNTAIN', at: [190, 190], find: [190, 246] },
  { name: 'OLD CABIN', at: [170, 520], find: [246, 532] },
  { name: 'PINE FOREST', at: [800, 490], find: [806, 488] },
  { name: 'CLOCK TOWER', at: [780, 180], find: [780, 236] },
  { name: 'STAR BRIDGE', at: [480, 690], find: [480, 760] }
].map(p => { const [x, y] = plan(...p.at); return { name: p.name, x, y, shard: plan(...p.find) }; });
const STAGE_SHARDS = [[0, 1], [2, 3], [4]];
const TREE = { x: 480 * SPREAD, y: 360 * SPREAD };

/* Big decorated tree. `lit` counts how many of its six light rings are on. */
function drawBigTree(g, x, y, h, lit, star, t) {
  const cv = Env.pine(h, 6);
  if (lit > 0) Art.drawGlow(g, x, y - h * 0.45, Math.round(h * 0.7), PAL.y, 0.25 + lit * 0.09);
  Art.drawBase(g, cv, x, y + 1);
  const cols = [PAL.y, PAL.r, PAL.i, PAL.p, PAL.v];
  for (let r = 0; r < 6; r++) {
    const v = (r + 1.35) / 7.1, hw = h * 0.27 * v + 1, n = 2 + r * 2, on = r >= 6 - lit;
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1), px = x + (u - 0.5) * 2 * hw, py = y - h + v * h * 0.9 + Math.sin(u * Math.PI) * h * 0.035;
      const c = cols[(i + r) % 5], blink = (i + r + frameOf(t, 2, 2)) % 2;
      if (on && blink) Art.drawGlow(g, px, py, 7, c, 0.9);
      Art.rect(g, px - 2, py - 1, 4, 4, PAL.k); Art.rect(g, px - 1, py - 1, 3, 3, on ? c : PAL.E); if (on) Art.rect(g, px - 1, py - 1, 1, 1, PAL.h);
    }
  }
  if (star) { const p = frameOf(t, 4, 2); Art.drawGlow(g, x, y - h - 4, 34 + p * 3, PAL.y, 1); Art.draw(g, bigStar(), x - 16, y - h - 21); }
  else { Art.rect(g, x - 1, y - h - 6, 3, 8, PAL.k); Art.rect(g, x, y - h - 5, 1, 6, PAL.Y); }
}
function bigStar() {
  return cached('bigStar', () => Art.bake(31, 30, c => {
    const pts = [...Array(10).keys()].map(i => { const a = i * Math.PI / 5, r = i % 2 ? 6.5 : 15.5; return [15 + Math.sin(a) * r, 16 - Math.cos(a) * r]; });
    for (let y = 0; y < 30; y++) for (let x = 0; x < 31; x++) {
      let inside = false;
      for (let i = 0, j = 9; i < 10; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
      if (!inside) continue;
      const a = Math.atan2(x - 15, 16 - y), k = ((Math.floor(a / (Math.PI / 5)) % 2) + 2) % 2;
      Art.rect(c, x, y, 1, 1, k ? PAL.h : y > 18 ? PAL.Y : PAL.y);
    }
    Art.rect(c, 14, 13, 3, 4, PAL.w);
  }));
}

const Village = {
  W: 960 * SPREAD, H: 800 * SPREAD,
  build() {
    return cached('villageMap', () => {
      const objs = [], block = [];
      const { W: VW, H: VH } = Village, r = seeded(2024);
      const cv = makeCanvas(VW, VH), c = ctxOf(cv);
      const C0 = '#7d9fb8', C1 = '#8eb0c4', C2 = '#6c8fab', C3 = '#a9c4d0';
      Art.rect(c, 0, 0, VW, VH, C0);
      for (let i = 0; i < 560; i++) { const x = r() * VW, y = r() * VH, w = 20 + r() * 60, h = 6 + r() * 10, k = pick2(r, [C1, C1, C2]); for (let j = 0; j < h; j++) { const hw = w * Math.sin((j + 0.5) / h * Math.PI) * 0.5; Art.rect(c, x - hw, y + j, hw * 2, 1, k); } }
      for (let i = 0; i < 1500; i++) { const x = r() * VW, y = r() * VH; Art.rect(c, x, y, 2, 1, i % 3 ? C3 : PAL.w); }
      /* trodden paths from the tree to every place */
      const path = (raw, rad) => { const pts = raw.map(q => plan(...q)); for (const [rr, col] of [[rad + 2, C2], [rad, C3], [rad - 5, '#bcd2da']]) for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 4; for (let k = 0; k <= n; k++) { const x = lerp(a[0], b[0], k / n), y = lerp(a[1], b[1], k / n); Art.disc(c, x + Math.sin(y / 17) * 3, y + Math.sin(x / 19) * 3, rr, col); } } };
      path([[480, 360], [340, 300], [190, 246]], 13); path([[480, 380], [360, 470], [246, 540], [170, 546]], 13);
      path([[480, 360], [620, 280], [780, 236]], 13); path([[480, 380], [600, 450], [700, 492], [800, 490]], 13); path([[480, 380], [476, 520], [480, 640], [480, 770]], 14);
      for (let i = 0; i < 160; i++) { const p = pick2(r, [[340, 300], [250, 270], [360, 470], [620, 280], [700, 255], [600, 450], [478, 560]]); const q = plan(...p); Art.rect(c, q[0] + (r() - 0.5) * 60, q[1] + (r() - 0.5) * 30, 2, 2, C2); }
      /* plaza */
      for (const [rad, col] of [[74, C2], [72, PAL.e], [68, '#8c97ab'], [52, PAL.e], [50, '#9aa5b6']]) for (let y = -rad; y <= rad; y++) { const hw = Math.sqrt(rad * rad - y * y); Art.rect(c, TREE.x - hw, TREE.y + 12 + y * 0.62, hw * 2, 1, col); }
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; Art.line(c, TREE.x + Math.cos(a) * 53, TREE.y + 12 + Math.sin(a) * 33, TREE.x + Math.cos(a) * 67, TREE.y + 12 + Math.sin(a) * 41, PAL.e); }
      /* frozen river and Star Bridge */
      const [BX, BY] = plan(480, 690), ry = x => BY - 22 + Math.sin(x / 90) * 8;
      for (let x = 0; x < VW; x++) { const y = Math.round(ry(x)); Art.rect(c, x, y - 4, 1, 60, PAL.w); Art.rect(c, x, y, 1, 50, '#4b7595'); Art.rect(c, x, y + 3, 1, 46, PAL.j); if ((x * 13) % 40 < 18) Art.rect(c, x, y + 12 + (x % 80 > 40 ? 14 : 0), 1, 1, PAL.i); if ((x * 7) % 90 < 24) Art.rect(c, x, y + 36, 1, 1, PAL.w); }
      block.push([0, BY - 28, BX - 30, 54], [BX + 30, BY - 28, VW, 54]);
      Art.rect(c, BX - 32, BY - 38, 64, 76, PAL.k);
      for (let y = BY - 37; y < BY + 37; y += 6) { Art.rect(c, BX - 30, y, 60, 5, (y / 6 | 0) % 2 ? '#a06a4a' : PAL.t); Art.rect(c, BX - 30, y, 60, 1, PAL.Y); Art.rect(c, BX - 30 + (y * 3) % 40, y + 1, 12, 1, PAL.w); }
      /* solid objects: sprite, x, base y, footprint [dx, dy, w, h] */
      const place = (s, x, y, f, extra) => { objs.push(Object.assign({ s, x, y }, extra)); if (f) block.push([x + f[0], y + f[1], f[2], f[3]]); };
      const add = (s, x, y, f, extra) => place(s, ...plan(x, y), f, extra);
      const pineAt = (x, y, h) => place(Env.pine(h, 1 + ((x * 7 + y) % 5 | 0)), x, y, [-6, -7, 12, 8]);
      const pine = (x, y, h) => pineAt(...plan(x, y), h);
      for (let x = 6; x < VW; x += 25) { pineAt(x, 40 + r() * 12, 52); pineAt(x + 4, VH - 4 + r() * 8, 46); }
      for (let y = 66; y < BY - 40; y += 27) { pineAt(12 + r() * 8, y, 50); pineAt(VW - 16 + r() * 8, y, 50); }
      block.push([0, 0, VW, 46], [0, 0, 22, VH], [VW - 22, 0, 22, VH], [0, VH - 14, VW, 14]);
      /* 1 fountain */
      add(Village.fountain(), 190, 218, [-38, -26, 76, 26]);
      for (const [x, y] of [[112, 170], [268, 168]]) add(Env.lamp(true), x, y, [-3, -4, 6, 4], { lamp: 1 });
      add(Art.get('snowman'), 104, 256, [-8, -6, 16, 6]);
      /* 2 cabin */
      add(Env.house(104, 82, { lit: true, seed: 12, door: 0.5 }), 152, 522, [-46, -36, 92, 36], { lights: 1 });
      pine(76, 470, 60); pine(84, 560, 52); pine(232, 470, 56);
      add(Village.logs(), 76, 520, [-14, -10, 28, 10]); add(Env.lamp(true), 214, 512, [-3, -4, 6, 4], { lamp: 1 });
      /* 3 forest ring with a clear way in from the west */
      for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, rad = 74 + (i % 3) * 20, x = 800 + Math.cos(a) * rad * 1.15, y = 492 + Math.sin(a) * rad * 0.86; if (x < 780 && Math.abs(y - 490) < 36) continue; pine(x, y, 46 + (i % 4) * 8); }
      add(Village.stump(), 846, 470, [-8, -7, 16, 7]);
      /* 4 clock tower */
      add(Village.clock(), 780, 206, [-30, -26, 60, 26], { clock: 1 });
      for (const [x, y] of [[716, 214], [846, 214]]) add(Env.lamp(true), x, y, [-3, -4, 6, 4], { lamp: 1 });
      add(Village.bench(), 850, 262, [-16, -7, 32, 7]);
      /* 5 bridge rails */
      for (const x of [450, 512]) for (const y of [664, 696, 730]) add(Village.post(), x, y, null, { star: 1 });
      block.push([BX - 38, BY - 40, 8, 80], [BX + 30, BY - 40, 8, 80]);
      for (const x of [424, 536]) add(Env.lamp(true), x, 652, [-3, -4, 6, 4], { lamp: 1 });
      /* village homes and scenery */
      const home = (x, y, w, h, o) => add(Env.house(w, h, Object.assign({ lit: true }, o)), x, y, [-w / 2 + 5, -h * 0.4, w - 10, h * 0.4], { lights: 1 });
      home(360, 214, 72, 58, { seed: 21, wall: PAL.v, wallD: PAL.V, roof: PAL.g, roofD: PAL.G });
      home(600, 200, 72, 58, { seed: 22, wall: PAL.Y, wallD: PAL.o });
      home(640, 384, 64, 54, { seed: 23, wall: PAL.j, wallD: '#456a88', roof: PAL.R, roofD: PAL.T });
      home(316, 396, 64, 54, { seed: 24, wall: PAL.t, wallD: PAL.T, roof: PAL.g, roofD: PAL.G });
      home(612, 580, 72, 60, { seed: 25, wall: PAL.v, wallD: PAL.V }); home(352, 598, 72, 60, { seed: 26, wall: PAL.Y, wallD: PAL.o, roof: PAL.R, roofD: PAL.T });
      for (const [x, y] of [[400, 344], [560, 344], [404, 416], [556, 416]]) add(Env.lamp(true), x, y, [-3, -4, 6, 4], { lamp: 1 });
      add(Art.get('snowman'), 560, 480, [-8, -6, 16, 6]); add(Village.bench(), 420, 510, [-16, -7, 32, 7]);
      for (const [x, y, h] of [[300, 130, 58], [420, 130, 52], [500, 110, 60], [560, 128, 48], [690, 130, 56], [880, 130, 54], [60, 330, 56], [130, 360, 48], [240, 400, 54], [100, 420, 60], [900, 330, 58], [830, 320, 50], [730, 330, 56], [270, 620, 52], [140, 630, 58], [60, 620, 50], [420, 590, 46], [540, 610, 46], [700, 620, 56], [880, 626, 60], [230, 330, 46], [700, 420, 44]]) pine(x, y, h);
      for (const [x, y] of [[200, 760], [330, 750], [640, 754], [760, 764], [880, 750], [90, 750]]) pine(x, y, 50);
      block.push([TREE.x - 22, TREE.y - 10, 44, 18]);
      /* fill the wide-open snow with extra trees, well clear of paths and buildings */
      const roads = [[[480, 360], [340, 300], [190, 246]], [[480, 380], [360, 470], [246, 540]], [[480, 360], [620, 280], [780, 236]], [[480, 380], [600, 450], [700, 492], [800, 490]], [[480, 380], [476, 520], [480, 770]]].map(l => l.map(q => plan(...q)));
      const roadGap = (x, y) => Math.min(...roads.map(l => { let m = 1e9; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); m = Math.min(m, Math.hypot(a[0] + dx * u - x, a[1] + dy * u - y)); } return m; }));
      for (let i = 0, n = 0; i < 1500 && n < 85; i++) {
        const x = 40 + r() * (VW - 80), y = 100 + r() * (VH - 130);
        if (Math.abs(y - BY) < 62 || roadGap(x, y) < 48 || PLACES.some(q => Math.hypot(q.x - x, q.y - y) < 135) || objs.some(o => Math.hypot(o.x - x, (o.y - y) * 1.2) < (o.lights ? 84 : 44))) continue;
        n++;
        if (n % 14 === 0) place(Art.get('snowman'), x, y, [-8, -6, 16, 6]); else if (n % 17 === 0) place(Village.logs(), x, y, [-14, -10, 28, 10]); else pineAt(x, y, 44 + (n % 5) * 6);
      }
      objs.sort((a, b) => a.y - b.y);
      /* mini-map picture: one pixel per 18 world pixels */
      const mini = makeCanvas(80, 67), m = ctxOf(mini);
      Art.rect(m, 0, 0, 80, 67, PAL.j); Art.rect(m, 0, (BY - 22) / 18, 80, 3, PAL.b); Art.rect(m, BX / 18 - 2, BY / 18 - 2, 4, 5, PAL.Y);
      objs.forEach(o => { const X = o.x / 18, Y = o.y / 18; if (o.lights || o.clock) { Art.rect(m, X - 2, Y - 4, 5, 4, PAL.R); Art.rect(m, X - 2, Y - 4, 5, 1, PAL.w); } else if (!o.lamp && !o.star) Art.rect(m, X, Y - 1, 1, 2, PAL.G); });
      Art.rect(m, 14, 15, 4, 3, PAL.i); Art.rect(m, 39, 27, 3, 4, PAL.g); Art.rect(m, 40, 26, 1, 1, PAL.y);
      return { ground: cv, objs, block, mini };
    });
  },
  fountain() {
    return cached('fountain', () => Art.bake(80, 66, c => {
      const oval = (cx, cy, rx, ry, k) => { for (let y = -ry; y <= ry; y++) { const hw = rx * Math.sqrt(Math.max(0, 1 - y * y / (ry * ry + 1))); Art.rect(c, cx - hw, cy + y, hw * 2, 1, PAL[k] || k); } };
      oval(40, 52, 39, 13, 'E'); oval(40, 48, 39, 13, 'e'); oval(40, 46, 38, 12, 'W'); oval(40, 47, 33, 9, 'j'); oval(38, 46, 26, 6, 'i'); Art.rect(c, 20, 45, 14, 1, PAL.w); Art.rect(c, 44, 49, 16, 1, PAL.w);
      Art.rect(c, 35, 22, 10, 26, PAL.e); Art.rect(c, 35, 22, 4, 26, PAL.W); oval(40, 26, 19, 6, 'E'); oval(40, 23, 19, 6, 'W'); oval(40, 23, 15, 4, 'i');
      Art.rect(c, 37, 8, 6, 14, PAL.W); oval(40, 9, 8, 3, 'w'); Art.rect(c, 39, 1, 3, 7, PAL.i); Art.rect(c, 39, 1, 1, 7, PAL.w);
      for (const [x, y, h] of [[24, 27, 12], [29, 28, 17], [50, 28, 15], [55, 26, 11], [34, 11, 9], [45, 11, 8]]) { Art.rect(c, x, y, 3, h, PAL.i); Art.rect(c, x, y, 1, h, PAL.w); Art.rect(c, x + 1, y + h, 1, 3, PAL.i); }
      for (let x = 4; x < 76; x += 7) Art.rect(c, x, 37 + Math.abs(x - 40) * 0.12, 4, 2, PAL.w);
    }));
  },
  clock() {
    return cached('clockTower', () => Art.bake(68, 128, c => {
      const R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      R(12, 38, 44, 88, 'e'); R(12, 38, 5, 88, 'W'); R(46, 38, 10, 88, 'E');
      for (let y = 44, k = 0; y < 126; y += 7, k++) { R(12, y, 44, 1, 'E'); for (let x = 16 + (k % 2) * 6; x < 54; x += 12) R(x, y, 1, 7, 'E'); }
      R(6, 118, 56, 9, 'E'); R(6, 118, 56, 3, 'w'); R(8, 36, 52, 5, 'E'); R(8, 34, 52, 3, 'w');
      for (let y = 0; y < 34; y++) { const hw = 2 + y * 0.72; R(34 - hw, y, hw * 2, 1, y % 5 === 4 ? 'V' : 'v'); R(34 + hw * 0.4, y, hw * 0.6, 1, 'V'); R(34 - hw, y, Math.min(hw * 2, 4 + (y % 4)), 1, 'w'); }
      R(33, -1, 2, 3, 'y');
      Art.disc(c, 34, 58, 15, PAL.k); Art.disc(c, 34, 58, 14, PAL.Y); Art.disc(c, 34, 58, 12, PAL.h);
      for (let i = 0; i < 12; i++) R(33.5 + Math.sin(i / 6 * Math.PI) * 10, 57.5 - Math.cos(i / 6 * Math.PI) * 10, i % 3 ? 1 : 2, i % 3 ? 1 : 2, 'T');
      R(26, 100, 16, 26, 'T'); R(28, 98, 12, 28, 'T'); R(28, 102, 12, 24, 'R'); R(28, 102, 5, 24, 'r'); R(37, 113, 1, 2, 'y');
      R(29, 80, 10, 13, 'T'); R(30, 81, 8, 11, 'y'); R(31, 82, 5, 6, 'h'); R(33, 81, 1, 11, 'T'); R(28, 93, 12, 2, 'w');
    }));
  },
  logs() { return cached('logs', () => Art.bake(30, 20, c => { for (const [x, y] of [[4, 14], [14, 14], [24, 14], [9, 7], [19, 7]]) { Art.disc(c, x, y, 5, PAL.T); Art.disc(c, x, y, 4, PAL.Y); Art.disc(c, x, y, 2, PAL.t); } Art.rect(c, 5, 1, 18, 3, PAL.w); })); },
  stump() { return cached('stump', () => Art.bake(18, 14, c => { Art.rect(c, 1, 4, 16, 9, PAL.T); Art.rect(c, 1, 4, 6, 9, PAL.t); Art.rect(c, 0, 1, 18, 5, PAL.w); Art.rect(c, 4, 2, 10, 3, PAL.Y); Art.rect(c, 7, 3, 4, 1, PAL.t); })); },
  bench() { return cached('bench', () => Art.bake(34, 18, c => { Art.rect(c, 0, 2, 34, 4, PAL.t); Art.rect(c, 0, 0, 34, 2, PAL.w); Art.rect(c, 0, 9, 34, 4, PAL.Y); Art.rect(c, 2, 8, 24, 2, PAL.w); Art.rect(c, 3, 2, 2, 16, PAL.s); Art.rect(c, 29, 2, 2, 16, PAL.s); })); },
  post() { return cached('post', () => Art.bake(15, 30, c => { Art.rect(c, 5, 12, 5, 18, PAL.t); Art.rect(c, 8, 12, 2, 18, PAL.T); Art.rect(c, 4, 26, 7, 4, PAL.w); c.drawImage(Art.get('star'), 0, 0); })); }
};
const pick2 = (r, a) => a[(r() * a.length) | 0];

/* Frost sprites: [x1, y1, x2, y2, seconds per lap] */
const SPRITES = [
  [[300, 250, 300, 330, 6], [300, 480, 340, 540, 6]],
  [[560, 280, 600, 330, 5], [690, 210, 690, 290, 4.4], [570, 400, 570, 470, 5], [650, 440, 650, 510, 4.2], [360, 280, 360, 350, 5]],
  [[430, 500, 530, 500, 4.6], [530, 560, 430, 560, 4], [434, 602, 526, 602, 3.4], [440, 746, 520, 746, 3], [420, 450, 540, 450, 5]]
].map(set => set.map(([a, b, c, d, per]) => [...plan(a, b), ...plan(c, d), per]));

class StarStage extends Stage {
  constructor(st) {
    super(4, st);
    this.pad = 'dpad'; this.track = 'star';
    this.map = Village.build();
    this.p = { x: TREE.x, y: TREE.y + 52, dir: 'down', flip: false, vx: 0, vy: 0 };
    this.shards = STAGE_SHARDS[st].map(i => ({ i, x: PLACES[i].shard[0], y: PLACES[i].shard[1] }));
    this.before = [0, 2, 4][st]; this.got = 0; this.hits = 0; this.safe = 0; this.runT = 0; this.restore = 0; this.place = null; this.placeT = 0;
    this.wisps = SPRITES[st].map(([x1, y1, x2, y2, per]) => ({ x1, y1, x2, y2, per, x: x1, y: y1 }));
    this.snow = new Snow(54);
    this.progress = [this.before, 5, 'star'];
    this.camx = 0; this.camy = 0; this.follow(1);
    this.say(['FOLLOW THE GOLD ARROW TO THE STAR PIECES!', 'TWO MORE PIECES. WATCH OUT FOR FROST SPRITES!', 'THE LAST PIECE IS OVER THE STAR BRIDGE!'][st], 4.5);
  }
  follow(k) {
    const tx = clamp(this.p.x - W / 2, 0, Village.W - W), ty = clamp(this.p.y - H / 2 - 16, -20, Village.H - H);
    this.camx += (tx - this.camx) * k; this.camy += (ty - this.camy) * k;
  }
  blocked(x, y) { return this.map.block.some(([a, b, w, h]) => x + 6 > a && x - 6 < a + w && y > b && y - 6 < b + h); }
  target() {
    const left = this.shards.filter(s => !s.got).sort((a, b) => Math.hypot(a.x - this.p.x, a.y - this.p.y) - Math.hypot(b.x - this.p.x, b.y - this.p.y));
    return left[0] || (this.st === 2 && !this.restore ? { x: TREE.x, y: TREE.y + 20, tree: true } : null);
  }
  /* Glide around the corner of an obstacle instead of sticking to it. */
  slide(axis, mx, my, dt) {
    const p = this.p;
    for (let o = 1; o <= 12; o++) for (const d of [o, -o]) {
      const ox = axis === 'x' ? d : 0, oy = axis === 'y' ? d : 0;
      if (this.blocked(p.x + ox + mx, p.y + oy + my)) continue;
      const step = Math.sign(d) * Math.min(o, 70 * dt);
      if (axis === 'x' && !this.blocked(p.x + step, p.y)) p.x += step; else if (axis === 'y' && !this.blocked(p.x, p.y + step)) p.y += step;
      return;
    }
  }
  nearTree() { return Math.hypot(this.p.x - TREE.x, this.p.y - TREE.y) < 84; }
  update(dt) {
    this.snow.update(dt, -12);
    this.safe = Math.max(0, this.safe - dt); this.placeT = Math.max(0, this.placeT - dt);
    for (const w of this.wisps) { const u = 0.5 - 0.5 * Math.cos(this.t / w.per * TAU); w.x = lerp(w.x1, w.x2, u); w.y = lerp(w.y1, w.y2, u); }
    const p = this.p;
    if (this.restore) {
      this.restore += dt;
      if (this.restore > 2 && !this.shown) { this.shown = true; Sound.sfx('power'); this.fx.burst(TREE.x, TREE.y - 100, 70, [PAL.y, PAL.h, PAL.w, PAL.r], { speed: 150, life: 1.6, g: 60 }); this.win([['STAR RESTORED', 150], ['ALL FIVE PIECES', 100], ['NO-DAMAGE BONUS', this.hits ? 0 : 50]], 2.8); }
      this.follow(Math.min(1, dt * 4)); return;
    }
    if (!this.ended) {
      let dx = (Input.down('right') ? 1 : 0) - (Input.down('left') ? 1 : 0), dy = (Input.down('down') ? 1 : 0) - (Input.down('up') ? 1 : 0);
      this.walking = !!(dx || dy);
      if (dx && dy) { dx *= 0.71; dy *= 0.71; }
      if (this.walking) { this.runT += dt; p.dir = dy < 0 && !dx ? 'up' : 'down'; if (dx) p.flip = dx < 0; }
      p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
      const mx = (dx * 100 + p.vx) * dt, my = (dy * 100 + p.vy) * dt;
      if (!this.blocked(p.x + mx, p.y)) p.x += mx; else if (!dy) this.slide('y', mx, 0, dt);
      if (!this.blocked(p.x, p.y + my)) p.y += my; else if (!dx) this.slide('x', 0, my, dt);
      for (const s of this.shards) if (!s.got && Math.hypot(s.x - p.x, s.y - (p.y - 8)) < 20) {
        s.got = true; this.got++; this.progress[0] = this.before + this.got; this.add(50, s.x, s.y - 20); Sound.sfx('shard');
        this.fx.burst(s.x, s.y - 6, 34, [PAL.y, PAL.h, PAL.w], { speed: 100, life: 1.2 });
        if (this.got < this.shards.length) this.say('STAR PIECE FOUND! ONE MORE NEARBY THE ARROW.', 3);
        else if (this.st < 2) this.win([['PLACES EXPLORED', 50], ['NO-DAMAGE BONUS', this.hits ? 0 : 50]], 2);
        else this.say('ALL FIVE! CARRY THEM TO THE BIG TREE!', 5);
      }
      if (!this.safe) for (const w of this.wisps) if (Math.hypot(w.x - p.x, w.y - 6 - (p.y - 8)) < 17) {
        this.hits++; this.safe = 1.4; Sound.sfx('hit'); this.fx.shake();
        const a = Math.atan2(p.y - w.y, p.x - w.x); p.vx = Math.cos(a) * 230; p.vy = Math.sin(a) * 230;
        this.fx.burst(p.x, p.y - 12, 14, [PAL.i, PAL.w]); this.say('BRRR! FROST SPRITES ARE CHILLY.', 1.8);
      }
      const pl = PLACES.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 105);
      if (pl && pl !== this.place) { this.place = pl; this.placeT = 2.4; } else if (!pl) this.place = null;
      const tg = this.target();
      if (tg && tg.tree && this.nearTree() && (Input.hit('act') || Input.hit('ok') || Input.tap(TREE.x - this.camx - 44, TREE.y - this.camy - 110, 88, 130))) {
        this.restore = 0.001; this.toast = null; Sound.sfx('shard');
      }
    }
    this.follow(Math.min(1, dt * 6));
  }
  draw(g) {
    const t = this.t, m = this.map, cx = Math.round(this.camx), cy = Math.round(this.camy), p = this.p;
    if (cy < 0) Art.rect(g, 0, 0, W, 24, PAL.n);
    g.drawImage(m.ground, -cx, -cy);
    const list = [];
    const vis = (x, y) => x > cx - 70 && x < cx + W + 70 && y > cy - 10 && y < cy + H + 130;
    for (const o of m.objs) if (vis(o.x, o.y)) list.push([o.y, () => this.drawObj(g, o, cx, cy, t)]);
    for (const s of this.shards) if (!s.got && vis(s.x, s.y)) list.push([s.y, () => {
      const y = s.y - cy - 8 + Math.sin(t * 3) * 3; Art.drawGlow(g, s.x - cx, s.y - cy, 30 + frameOf(t, 4, 2) * 2, PAL.y, 1);
      Art.draw(g, Art.get('shard'), s.x - 6 - cx, y - 8); if (Math.random() < 0.1) this.fx.sparkle(s.x + rand(-14, 14), s.y + rand(-22, 6));
    }]);
    for (const w of this.wisps) if (vis(w.x, w.y)) list.push([w.y, () => { Art.drawGlow(g, w.x - cx, w.y - cy - 8, 18, PAL.w, 0.6); Art.draw(g, Art.get('wisp'), w.x - 8 - cx, w.y - 17 - cy + frameOf(t, 4, 2)); }]);
    const lit = this.shown ? 6 : 0;
    list.push([TREE.y + 6, () => drawBigTree(g, TREE.x - cx, TREE.y + 6 - cy, 104, lit, this.shown, t)]);
    list.push([p.y, () => {
      if (this.safe > 0 && frameOf(t, 14, 2)) return;
      g.globalAlpha = 0.3; Art.rect(g, p.x - 8 - cx, p.y - 2 - cy, 17, 3, PAL.k); g.globalAlpha = 1;
      Art.drawGlow(g, p.x - cx, p.y - 12 - cy, 30, PAL.y, 0.45);
      const a = this.ended === 'win' || this.restore ? 'party' : this.safe > 1 ? 'fall' : p.dir === 'up' ? (this.walking ? 'up' : 'upIdle') : this.walking ? 'walk' : 'idle';
      Pip.draw(g, p.x - cx, p.y + 1 - cy, a, this.walking ? this.runT : t, p.flip);
    }]);
    list.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
    /* star pieces circle and rise to the top of the tree */
    if (this.restore && !this.shown) for (let i = 0; i < 5; i++) {
      const u = clamp(this.restore / 2, 0, 1), a = i / 5 * TAU + this.restore * 5, rad = lerp(46, 3, u * u);
      const x = lerp(p.x, TREE.x, Math.min(1, u * 2)) - cx + Math.cos(a) * rad, y = lerp(p.y - 20, TREE.y - 100, u) - cy + Math.sin(a) * rad * 0.5;
      Art.drawGlow(g, x, y, 14, PAL.y, 1); Art.draw(g, Art.get('shard'), x - 6, y - 7);
    }
    this.fx.draw(g, cx, cy); this.ownFx = true;
    this.snow.draw(g);
    this.drawGuide(g, cx, cy, t);
    this.drawMini(g, t);
    const tg = this.target();
    if (tg && tg.tree && this.nearTree() && !this.restore) {
      const s = Input.touch ? 'TAP THE STAR BUTTON!' : 'PRESS SPACE!', w = Text.width(s) + 20, y = TREE.y - cy + 30;
      Box.panel(g, W / 2 - w / 2, 232, w, 22, {}); Text.draw(g, s, W / 2, 240, { align: 'center', color: frameOf(t, 3, 2) ? PAL.h : PAL.y });
    }
    if (this.placeT > 0 && this.place) { const w = Text.width(this.place.name, 2) + 28; Box.panel(g, W / 2 - w / 2, 28, w, 28, {}); Box.heading(g, this.place.name, W / 2, 35); }
    this.drawToast(g);
  }
  drawObj(g, o, cx, cy, t) {
    const x = o.x - cx, y = o.y - cy;
    if (o.lamp) Art.drawGlow(g, x, y - 43, 30, PAL.y, 0.9);
    Art.drawBase(g, o.s, x, y + 1);
    if (o.lights) o.s.lights.forEach(([lx, ly]) => Art.drawGlow(g, x - (o.s.width >> 1) + lx, y + 1 - o.s.height + ly, 13, PAL.y, 0.8));
    if (o.star && frameOf(t + o.y, 2, 2)) Art.drawGlow(g, x, y - 24, 14, PAL.y, 0.9);
    if (o.clock) { const c = [x, y - 69]; Art.drawGlow(g, c[0], c[1], 26, PAL.y, 0.8); Art.line(g, c[0], c[1], c[0], c[1] - 9, PAL.k); Art.line(g, c[0], c[1], c[0] + Math.sin(t / 3) * 7, c[1] - Math.cos(t / 3) * 7, PAL.R); }
  }
  /* Gold arrow at the edge of the screen pointing to the next goal. */
  drawGuide(g, cx, cy, t) {
    const q = this.target();
    if (!q || this.ended) return;
    const x = q.x - cx, y = q.y - cy - 8;
    if (x > 14 && x < W - 14 && y > 34 && y < H - 14) { const b = frameOf(t, 3, 2) * 2, h = q.tree ? 128 : 26; for (let i = 0; i < 6; i++) { Art.rect(g, x - 6 + i, y - h + i - b, 13 - i * 2, 1, PAL.k); if (i < 5) Art.rect(g, x - 4 + i, y - h + i - b, 9 - i * 2, 1, PAL.y); } return; }
    const a = Math.atan2(y - H / 2, x - W / 2), k = Math.min((W / 2 - 24) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 34) / Math.abs(Math.sin(a) || 1e-6)) - frameOf(t, 3, 2) * 3;
    const ax = W / 2 + Math.cos(a) * k, ay = H / 2 + 8 + Math.sin(a) * k;
    const co = Math.cos(a), si = Math.sin(a);
    for (let py = -14; py <= 14; py++) for (let px = -14; px <= 14; px++) {
      const f = px * co + py * si, d = Math.abs(py * co - px * si), inside = (m) => f > -9 - m && d < (11 - f) * 0.55 + m * 0.9 && f < 11 + m && !(f < -3 - m && d < (-3 - m - f) * 0.9);
      if (inside(2)) Art.rect(g, ax + px, ay + py, 1, 1, inside(0) ? PAL.y : PAL.k);
    }
  }
  drawMini(g, t) {
    const x = W - 90, y = 26;
    Box.panel(g, x - 5, y - 4, 90, 77, { edge: PAL.Y, fill: PAL.j });
    g.drawImage(this.map.mini, x, y);
    PLACES.forEach((q, i) => {
      const sx = x + q.shard[0] / 18, sy = y + q.shard[1] / 18, cur = this.shards.find(s => s.i === i);
      if (cur ? cur.got : i < this.before) return;
      if (cur) { if (frameOf(t, 3, 2)) Art.rect(g, sx - 2, sy - 2, 6, 6, PAL.h); Art.rect(g, sx - 1, sy - 1, 4, 4, PAL.k); Art.rect(g, sx, sy, 2, 2, PAL.y); } else Art.rect(g, sx, sy, 2, 2, PAL.Y);
    });
    const px = x + this.p.x / 18, py = y + this.p.y / 18;
    Art.rect(g, px - 2, py - 2, 5, 5, PAL.k); Art.rect(g, px - 1, py - 1, 3, 3, frameOf(t, 4, 2) ? PAL.r : PAL.w);
  }
}
const STAGE_CLASS = [LanternStage, ToyStage, RoofStage, SleighStage, StarStage];

/* ============================== 13. SCREENS ============================ */
const MAX_SCORE = [[200, 250, 350], [290, 400, 490], [210, 250, 290], [250, 290, 350], [200, 200, 350]];
const starsFor = (s, st, score) => score === undefined ? 0 : score >= MAX_SCORE[s][st] * 0.88 ? 3 : score >= MAX_SCORE[s][st] * 0.62 ? 2 : 1;
const clockText = (sec) => { const s = Math.floor(sec), p = n => String(n).padStart(2, '0'); return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); };

/* Collectible stamps share one perforated frame around a small scene. */
const Stamps = {
  get(i, owned) {
    return cached('stamp' + i + owned, () => {
      const cv = makeCanvas(52, 62), c = ctxOf(cv, true), R = (x, y, w, h, k) => Art.rect(c, x, y, w, h, PAL[k] || k);
      R(2, 2, 48, 58, owned ? 'w' : '#22314f');
      for (let x = 4; x < 48; x += 6) { c.clearRect(x, 2, 3, 2); c.clearRect(x, 58, 3, 2); }
      for (let y = 5; y < 58; y += 6) { c.clearRect(2, y, 2, 3); c.clearRect(48, y, 2, 3); }
      if (!owned) {
        R(7, 7, 38, 38, 'n'); Art.drawBase(c, Art.get('lock'), 26, 32); Text.draw(c, '?', 26, 49, { align: 'center', color: PAL.E, shadow: false });
        Art.outline(cv, c, PAL.k); return cv;
      }
      R(47, 6, 1, 50, 'W'); R(5, 57, 42, 1, 'W');
      R(6, 6, 40, 40, 'Y'); c.save(); c.beginPath(); c.rect(7, 7, 38, 38); c.clip();
      const bg = ['n', 'R', '#53528a', 'b', 'G'][i]; R(7, 7, 38, 38, bg);
      const r = seeded(i + 40); for (let k = 0; k < 14; k++) R(8 + r() * 36, 8 + r() * 26, 1, 1, k % 3 ? 'i' : 'w');
      if (i === 0) { Art.drawGlow(c, 26, 25, 18, PAL.y, 1); Art.drawGlow(c, 26, 25, 12, PAL.h, 1); R(7, 38, 38, 8, 'w'); R(7, 38, 38, 1, 'W'); R(25, 7, 2, 10, 'Y'); c.drawImage(Art.get('lanternLit'), 18, 16); R(12, 34, 4, 5, 'g'); R(36, 34, 4, 5, 'g'); }
      if (i === 1) { for (let k = 0; k < 8; k++) { R(7 + k * 5, 7, 2, 38, '#8d3c49'); } R(7, 38, 38, 8, 'Y'); R(7, 38, 38, 1, 'y'); c.drawImage(Art.get('toyBear'), 15, 15); }
      if (i === 2) { Art.disc(c, 35, 16, 5, PAL.h); for (let y = 0; y < 14; y++) { R(26 - y * 1.4 - 3, 28 + y, y * 2.8 + 6, 1, y % 4 === 3 ? 'R' : 'r'); } for (let y = 0; y < 14; y++) R(26 - y * 1.4 - 3, 27 + y, 5, 2, 'w'); R(20, 26, 13, 3, 'w'); R(12, 41, 28, 5, 't'); R(23, 41, 6, 4, 'y'); c.drawImage(Art.get('star'), 18, 11); }
      if (i === 3) {
        c.drawImage(Env.cloud(24, 13, false, 2), 5, 33); c.drawImage(Env.cloud(22, 12, false, 4), 27, 35);
        c.drawImage(Art.bake(28, 20, q => { const S = (x, y, w, h, k) => Art.rect(q, x, y, w, h, PAL[k]); S(2, 6, 20, 8, 'r'); S(0, 2, 5, 9, 'r'); S(0, 1, 5, 2, 'y'); S(20, 8, 5, 5, 'r'); S(2, 12, 21, 2, 'R'); S(3, 9, 18, 1, 'y'); S(1, 18, 24, 2, 'y'); S(25, 15, 2, 4, 'y'); S(5, 14, 2, 4, 'Y'); S(18, 14, 2, 4, 'Y'); S(6, 0, 9, 7, 'Y'); S(7, 0, 4, 4, 'y'); S(15, 2, 5, 5, 'g'); S(17, 2, 1, 5, 'r'); }), 11, 14);
      }
      if (i === 4) { Art.drawGlow(c, 26, 14, 14, PAL.y, 1); R(7, 40, 38, 6, 'w'); Art.drawBase(c, Env.pine(27, 2), 26, 44); c.drawImage(Art.get('star'), 19, 8); for (const [x, y, k] of [[23, 30, 'r'], [29, 33, 'y'], [22, 37, 'i'], [30, 38, 'r']]) R(x, y, 2, 2, k); }
      c.restore();
      Text.draw(c, 'NOEL', 7, 49, { color: PAL.R, shadow: false }); Text.draw(c, i + 1, 40, 49, { color: PAL.b, shadow: false });
      for (let k = 0; k < 3; k++) for (let x = 0; x < 22; x++) if ((x + k) % 3) { c.globalAlpha = 0.4; R(28 + x, 40 + k * 4 + Math.sin(x / 2) * 1.5, 1, 1, 'k'); c.globalAlpha = 1; }
      Art.outline(cv, c, PAL.k);
      return cv;
    });
  }
};

function drawStars(g, x, y, n, t = 9) {
  for (let i = 0; i < 3; i++) { const on = i < n; Art.draw(g, Art.get('star', on ? '' : 'dark'), x + i * 18, y - (on && t < 9 ? Math.max(0, Math.sin((t - i * 0.25) * 6) * 3) : 0)); }
}

/* Backdrop for story cards, one per station. */
function drawScene(g, s, t) {
  if (s === 0) { g.drawImage(Env.village(false), 0, 0); Env.drawLamp(g, 40, 238, false); Env.drawLamp(g, 440, 238, false); }
  else if (s === 1) { g.drawImage(Factory.back(), 0, 0); Art.draw(g, Factory.gear(13, frameOf(t, 6, 4)), 104, 98); Art.draw(g, Factory.gear(13, frameOf(t, 6, 4)), 340, 98); }
  else if (s === 2) { g.drawImage(Roofs.back(), 0, 0); g.drawImage(Roofs.far(), -((t * 5) % 480), 0); g.drawImage(Roofs.near(), -((t * 11) % 480), 0); }
  else if (s === 3) { const v = Flight.ground(), o = Math.round(t * 40) % v.height; g.drawImage(v, 0, o - v.height); g.drawImage(v, 0, o); }
  else { g.drawImage(Env.village(false, true), 0, 0); drawBigTree(g, 240, 230, 130, 0, false, t); }
}

/* ---------- Main menu ---------- */
const MenuScreen = {
  enter() {
    this.t = 0; this.fx = new Fx(); this.snow = new Snow(80); this.cine = -1; this.cam = 0; this.vel = 0; this.dist = 0; this.confirm = null; this.puff = 0; this.fired = {};
    const go = Save.data.started;
    this.ui = new UI([
      { x: 42, y: 246, w: 124, h: 18, label: 'NEW GAME', act: () => this.newGame() },
      { x: 178, y: 246, w: 124, h: 18, label: 'CONTINUE', disabled: !go, act: () => Game.go('map') },
      { x: 314, y: 246, w: 124, h: 18, label: 'HOW TO PLAY', act: () => Game.go('howto') },
      soundButton(452, 6)
    ], go ? 1 : 0);
    Sound.music('menu');
  },
  newGame() {
    if (!Save.data.started || !Save.total() && !Save.data.stamps.some(Boolean)) { this.begin(); return; }
    this.confirm = new UI([
      { x: 128, y: 150, w: 104, h: 20, label: 'KEEP IT', act: () => { this.confirm = null; } },
      { x: 248, y: 150, w: 104, h: 20, label: 'START OVER', act: () => { this.confirm = null; this.begin(); } }
    ], 0);
  },
  begin() { Save.reset(); this.cine = 0; this.fired = {}; Sound.music(null); },
  once(k, at, fn) { if (this.cine >= at && !this.fired[k]) { this.fired[k] = true; fn(); } },
  update(dt) {
    this.t += dt; this.fx.update(dt); this.snow.update(dt, -8 - this.vel * 0.7);
    const trainX = this.trainX(), [fx, fy] = Train.funnel(trainX, 211);
    this.puff -= dt;
    if (this.puff <= 0) { const run = this.vel > 5; this.puff = run ? clamp(16 / this.vel, 0.07, 0.4) : 0.2; this.fx.smoke(fx + rand(-1, 1), fy - 2, { vx: run ? -this.vel * 0.6 : -9, vy: rand(-20, -15), size: run ? 5 : 3 }); if (this.vel > 5 && !(this.chuffs = ((this.chuffs || 0) + 1) % 2)) Sound.sfx('chuff'); }
    if (this.cine < 0) {
      if (this.confirm) { if (Input.hit('pause')) this.confirm = null; else this.confirm.update(dt); } else this.ui.update(dt);
      return;
    }
    /* start cinematic */
    this.cine += dt;
    const c = this.cine;
    this.once('w', 0.1, () => Sound.sfx('whistle'));
    this.once('l', 1.5, () => { Sound.sfx('power'); this.fx.burst(trainX + 184, 148, 14, [PAL.h, PAL.y]); });
    this.once('s', 2.1, () => { Sound.sfx('steam'); for (let i = 0; i < 34; i++) this.fx.smoke(trainX + pick([20, 150, 170]) + rand(-6, 6), 206, { vx: rand(-60, 60), vy: rand(-22, -2), size: rand(3, 6), grow: 7, life: rand(0.9, 1.8) }); });
    this.once('j', 3.5, () => Sound.sfx('jump'));
    this.once('g', 4.1, () => Sound.sfx('whistle'));
    if (c > 4.2) { this.vel = Math.min(230, this.vel + 80 * dt); this.dist += this.vel * dt; this.cam += this.vel * dt; }
    const skip = c > 0.5 && (Input.clicked || Input.hit('ok') || Input.hit('act') || Input.hit('pause'));
    if ((c > 7.4 || skip) && !this.fired.end) { this.fired.end = true; Game.go('intro', { s: 0, st: 0 }); }
  },
  trainX() { return 60 + (this.cine > 4.2 ? Math.min(70, (this.cine - 4.2) * 26) : 0); },
  draw(g) {
    const t = this.t, c = this.cine, cam = Math.round(this.cam), lights = c > 1.5;
    g.drawImage(Depot.back(), 0, 0);
    const tr = Depot.trees(), to = Math.round(cam * 0.35) % (W * 2);
    g.drawImage(tr, -to, 0); if (to > W) g.drawImage(tr, W * 2 - to, 0);
    /* depot building with warm windows */
    const b = Depot.building(), bx = 276 - Math.round(cam * 0.9), by = 201 - b.height;
    if (bx > -240) {
      b.lights.forEach(([x, y], i) => Art.drawGlow(g, bx + x + 1, by + y + 1, i === 0 ? 24 : 19, PAL.y, 0.5));
      g.drawImage(b, bx, by);
      b.lights.forEach(([x, y]) => Art.drawGlow(g, bx + x + 1, by + y + 1, 13, PAL.y, 0.35));
      Env.bulbs(g, bx + 8, by + 87, bx + 70, by + 87, 5, t); Env.bulbs(g, bx + 128, by + 87, bx + 190, by + 87, 5, t + 0.3);
      if (Math.random() < 0.012 && this.cam < 10) this.fx.smoke(bx + 30, by + 58, { size: 2, vx: -4, life: 1.8 });
    }
    const gr = Depot.ground(), go = cam % W;
    g.drawImage(gr, -go, 190); if (go) g.drawImage(gr, W - go, 190);
    const tx = this.trainX();
    Train.draw(g, tx, 211, { dist: this.dist, lights, t, moving: this.vel > 5, driver: c > 3.95, cars: 1 });
    /* platform lamps, snow people, luggage */
    for (const x of [268, 462]) { const lx = x - cam * 1.05; if (lx > -30) Env.drawLamp(g, lx, 229, true, t); }
    const prop = (cv, x, y) => { const px = x - cam * 1.05; if (px > -40) Art.drawBase(g, cv, px, y); };
    prop(Art.get('snowman'), 434, 238); prop(Art.get('gift'), 388, 236); prop(Art.get('gift', 'green'), 404, 240); prop(Art.get('gift', 'violet'), 396, 221);
    prop(Art.get('candy'), 250, 236); prop(Env.pine(46, 3), 14, 246);
    this.drawPip(g, t, c);
    this.fx.draw(g);
    this.snow.draw(g);
    if (c < 0) this.drawTitle(g, t, 0); else if (c < 1) this.drawTitle(g, t, c);
    if (c >= 0) { const k = Math.min(1, c * 2) * 18; Art.rect(g, 0, 0, W, k, PAL.k); Art.rect(g, 0, H - k, W, k, PAL.k); if (c > 0.6) Text.draw(g, Input.touch ? 'TAP TO SKIP' : 'PRESS ANY BUTTON TO SKIP', W - 8, H - 12, { align: 'right', color: PAL.E }); }
    if (this.confirm) {
      Art.dim(g, 0.6); Box.panel(g, 100, 88, 280, 96, {}); Box.heading(g, 'START OVER?', W / 2, 100);
      Text.draw(g, 'THIS WILL ERASE YOUR SAVED STAMPS', W / 2, 124, { align: 'center' }); Text.draw(g, 'AND SCORES.', W / 2, 135, { align: 'center' });
      this.confirm.draw(g);
    }
  },
  drawTitle(g, t, out) {
    const up = Math.round(out * out * 90), logo = makeLogo('NOEL EXPRESS');
    Art.draw(g, logo, W / 2 - logo.width / 2, 6 - up + Math.round(Math.sin(t * 1.4)));
    if (!up && t % 3 < 0.5) { const x = 100 + ((t * 0.37) % 1) * 280, s = t % 3 * 8 | 0; Art.rect(g, x - s, 22, s * 2 + 1, 1, PAL.w); Art.rect(g, x, 22 - s, 1, s * 2 + 1, PAL.w); }
    Text.draw(g, 'A CHRISTMAS PIXEL ADVENTURE', W / 2, 54 - up, { align: 'center' });
    Text.draw(g, '- EST. 198X -', W / 2, 67 - up, { align: 'center', color: PAL.y });
    if (out) return;
    this.ui.draw(g);
  },
  drawPip(g, t, c) {
    let x = 312, y = 239, a = 'idle', flip = false;
    if (c < 0) {
      const k = t % 19;
      if (k > 3 && k < 5) a = 'wave'; else if (k > 7 && k < 8.6) a = 'look';
      else if (k > 10 && k < 11.5) { a = 'walk'; x += (k - 10) * 24; } else if (k >= 11.5 && k < 13) { x += 36; a = 'whistle'; if (Math.random() < 0.05) this.fx.sparkle(x + 14, y - 26, PAL.y); }
      else if (k >= 13 && k < 14.5) { a = 'walk'; flip = true; x += (14.5 - k) * 24; } else if (k > 16 && k < 17) { a = 'jump'; y -= Math.sin((k - 16) * Math.PI) * 12; }
    } else if (c < 1.4) { a = 'whistle'; if (Math.random() < 0.2) this.fx.sparkle(x + rand(8, 24), y - rand(18, 34), PAL.y); }
    else if (c < 2.2) a = 'party';
    else if (c < 3.5) { a = 'walk'; flip = true; x = lerp(312, 112, (c - 2.2) / 1.3); }
    else if (c < 3.95) { const u = (c - 3.5) / 0.45; a = 'jump'; flip = true; x = lerp(112, 92, u); y = lerp(239, 184, u) - Math.sin(u * Math.PI) * 26; }
    else return;
    Art.drawGlow(g, x + (flip ? -12 : 12), y - 10, 16, PAL.y, 0.7);
    Pip.draw(g, x, y, a, t, flip);
  }
};

/* ---------- How to play ---------- */
const HowScreen = {
  enter() { this.t = 0; this.ui = new UI([{ x: 190, y: 246, w: 100, h: 18, label: 'BACK', act: () => Game.go('menu') }]); this.snow = new Snow(40); },
  update(dt) { this.t += dt; this.snow.update(dt); this.ui.update(dt); if (Input.hit('pause')) Game.go('menu'); },
  draw(g) {
    const t = this.t;
    g.drawImage(Env.village(true), 0, 0); Art.dim(g, 0.55); this.snow.draw(g);
    Box.heading(g, 'HOW TO PLAY', W / 2, 8);
    STATIONS.forEach((s, i) => {
      const y = 28 + i * 40;
      Box.panel(g, 24, y, 432, 37, { edge: PAL.j });
      Art.rect(g, 30, y + 6, 34, 25, PAL.k); this.demo(g, i, 47, y + 18, t);
      Text.draw(g, (i + 1) + '. ' + s.name, 74, y + 5, { color: PAL.y });
      Text.draw(g, s.mech, 446, y + 5, { align: 'right', color: PAL.i });
      Text.block(g, s.how, 74, y + 15, 62, { lead: 9 });
    });
    Text.draw(g, 'P PAUSE   M SOUND', 446, 251, { align: 'right', color: PAL.i }); Text.draw(g, 'YOU CAN ALWAYS RETRY!', 26, 251, { color: PAL.l });
    this.ui.draw(g);
  },
  demo(g, i, x, y, t) {
    if (i === 0) { g.save(); g.beginPath(); g.rect(x - 17, y - 12, 34, 25); g.clip(); const k = Math.floor(t * 1.2) % 4; LanternStage.wires(g, x, y, 'corner', k, k === 1, 18); g.restore(); }
    else if (i === 1) Art.draw(g, Art.get(TOYS[frameOf(t, 0.8, 2) * 2]), x - 12, y - 11);
    else if (i === 2) { const u = t % 1.2 / 1.2; g.drawImage(Pip.get(u < 0.7 ? 'jump' : 'idle0'), 5, 5, 26, 21, Math.round(x - 13), Math.round(y - 9 - Math.sin(Math.min(1, u / 0.7) * Math.PI) * 4), 26, 21); }
    else if (i === 3) { const l = Math.round(Math.sin(t * 2)) * 8; Art.draw(g, Art.get('reinBack'), x - 9 + l, y - 11); }
    else { Art.drawGlow(g, x, y, 14, PAL.y, 1); Art.draw(g, Art.get('shard'), x - 6, y - 8 + Math.sin(t * 4) * 1.5); }
  }
};

/* ---------- Station map ---------- */
const NODES = [[52, 134], [146, 92], [240, 138], [334, 90], [428, 132]];
const MapScreen = {
  back() {
    return cached('mapBack', () => {
      const cv = makeCanvas(W, H), c = ctxOf(cv), r = seeded(15);
      Env.sky(c, 74, { stars: 46, seed: 9 });
      Env.hills(c, 58, 14, '#22395b', PAL.j, 3); Env.hills(c, 72, 7, '#4b7595', PAL.i, 6);
      Env.snow(c, 74, 2, W, H, [PAL.w, '#a3bcc9', '#8cabbd']);
      for (let i = 0; i < 60; i++) { const x = r() * W, y = 84 + r() * 92; if (NODES.some(([a, b]) => Math.abs(a - x) < 32 && Math.abs(b - y) < 40)) continue; if (this.near(x, y) < 10) continue; Art.drawBase(c, Env.pine(16 + (r() * 4 | 0) * 4, 1 + i % 5), x, y); }
      /* railway */
      const L = this.route();
      L.forEach(([x, y, a], i) => { if (i % 7 === 0) Art.line(c, x - Math.sin(a) * 5, y + Math.cos(a) * 5, x + Math.sin(a) * 5, y - Math.cos(a) * 5, PAL.T, 2); });
      for (const s of [-3, 3]) L.forEach(([x, y, a]) => { Art.rect(c, x - Math.sin(a) * s, y + Math.cos(a) * s, 1, 2, PAL.s); });
      return cv;
    });
  },
  /* Smooth curve through all the stations, sampled about once per pixel. */
  route() {
    return cached('mapRoute', () => {
      const P = [[-20, 120], ...NODES.map(([x, y]) => [x, y + 6]), [500, 100]], out = [];
      this.marks = [];
      for (let i = 0; i < P.length - 1; i++) {
        const [a, b] = [P[i], P[i + 1]];
        if (i > 0) this.marks.push(out.length);
        for (let k = 0; k < 110; k++) { const u = k / 110, e = u * u * (3 - 2 * u); out.push([lerp(a[0], b[0], u), lerp(a[1], b[1], e), 0]); }
      }
      out.forEach((p, i) => { const q = out[Math.min(out.length - 1, i + 1)], o = out[Math.max(0, i - 1)]; p[2] = Math.atan2(q[1] - o[1], q[0] - o[0]); });
      return out;
    });
  },
  near(x, y) { return Math.min(...this.route().map(([a, b]) => Math.hypot(a - x, b - y))); },
  enter(p = {}) {
    this.t = 0; this.fx = new Fx(); this.snow = new Snow(50); this.route();
    const [s, st] = p.s === undefined ? Save.nextUp() : [p.s, p.st || 0];
    this.sel = s; this.pos = this.marks[p.from === undefined ? s : p.from];
    const nodes = NODES.map(([x, y], i) => ({ x: x - 24, y: y - 40, w: 48, h: 50, quiet: true, act: () => this.choose(i), draw: (g, b, on) => this.node(g, i, on) }));
    const stages = [0, 1, 2].map(i => ({ x: 296 + i * 58, y: 200, w: 52, h: 50, act: () => Game.go('intro', { s: this.sel, st: i }), draw: (g, b, on, down) => this.stageBtn(g, b, i, on, down) }));
    this.ui = new UI([...nodes, ...stages, { x: 6, y: 4, w: 48, h: 16, label: 'MENU', act: () => Game.go('menu') }, { x: 390, y: 4, w: 56, h: 16, label: 'STAMPS', act: () => Game.go('stamps') }, soundButton(452, 3)], 5 + st);
    this.sync();
    if (Save.data.finished) this.ui.buttons.push({ x: 326, y: 4, w: 58, h: 16, label: 'ENDING', act: () => Game.go('finale') });
    Sound.music('menu');
  },
  choose(i) {
    this.sel = i; this.sync();
    if (!Save.unlocked(i)) { Sound.sfx('deny'); return; }
    Sound.sfx('click');
    const st = [0, 1, 2].find(k => !Save.done(i, k));
    this.ui.focus = 5 + (st === undefined ? 0 : st);
  },
  sync() { for (let i = 0; i < 3; i++) this.ui.buttons[5 + i].disabled = !Save.unlocked(this.sel, 0) || !Save.unlocked(this.sel, i); },
  update(dt) {
    this.t += dt; this.fx.update(dt); this.snow.update(dt); this.ui.update(dt);
    if (this.ui.focus < 5 && this.ui.focus !== this.sel) { this.sel = this.ui.focus; this.sync(); }
    let best = 0; for (let i = 0; i < 5; i++) if (Save.unlocked(i)) best = i;
    const want = this.marks[Math.min(this.sel, best)], d = want - this.pos;
    this.pos += clamp(d, -170 * dt, 170 * dt);
    this.rolling = Math.abs(d) > 1;
    if (this.rolling) { if (Math.random() < dt * 14) { const p = this.route()[Math.round(this.pos)]; this.fx.smoke(p[0] + 4, p[1] - 14, { size: 2, grow: 3, life: 1 }); } }
    if (Input.hit('pause')) Game.go('menu');
  },
  node(g, i, on) {
    const [x, y] = NODES[i], open = Save.unlocked(i), t = this.t, sel = this.sel === i;
    if (sel) { const b = frameOf(t, 3, 2); for (const [a, c, sx, sy] of [[x - 25 - b, y - 41 - b, 1, 1], [x + 24 + b, y - 41 - b, -1, 1], [x - 25 - b, y + 9 + b, 1, -1], [x + 24 + b, y + 9 + b, -1, -1]]) { Art.rect(g, sx > 0 ? a : a - 6, c, 7, 2, PAL.y); Art.rect(g, a, sy > 0 ? c : c - 6, 2, 7, PAL.y); } }
    const cv = this.icon(i, open);
    if (open) Art.drawGlow(g, x, y - 16, 30, PAL.y, on || sel ? 0.8 : 0.45);
    Art.drawBase(g, cv, x, y + 3);
    if (!open) Art.drawBase(g, Art.get('lock'), x, y - 8);
    const done = [0, 1, 2].filter(k => Save.done(i, k)).length;
    Art.rect(g, x - 17, y + 13, 34, 11, PAL.k); Art.rect(g, x - 16, y + 14, 32, 9, open ? PAL.R : PAL.s);
    Text.draw(g, i + 1, x - 12, y + 15, { color: open ? PAL.h : PAL.e, shadow: false });
    for (let k = 0; k < 3; k++) Art.rect(g, x - 2 + k * 6, y + 16, 4, 4, k < done ? PAL.y : PAL.k);
  },
  icon(i, open) {
    return cached('mapIcon' + i + open, () => {
      const cv = makeCanvas(48, 46), c = ctxOf(cv, true), base = 45;
      if (i === 0) { Art.drawBase(c, Env.house(34, 34, { lit: open, seed: 3, door: 0.3 }), 27, base); c.drawImage(Env.lamp(open), 9, 10, 9, 44, 2, 1, 9, 44); }
      if (i === 1) { Art.drawBase(c, Env.house(44, 34, { lit: open, seed: 4, wall: PAL.v, wallD: PAL.V, roof: PAL.g, roofD: PAL.G }), 23, base); c.drawImage(Factory.gear(6, 1), 13, 23); }
      if (i === 2) { Art.drawBase(c, Env.house(26, 40, { lit: open, seed: 5, wall: PAL.Y, wallD: PAL.o, door: 0.3 }), 13, base); Art.drawBase(c, Env.house(26, 30, { lit: open, seed: 6, wall: PAL.j, wallD: '#456a88', roof: PAL.g, roofD: PAL.G, door: 0.4 }), 35, base); }
      if (i === 3) { c.drawImage(Env.cloud(40, 20, false, 2), 3, 24); c.drawImage(Flight.sleigh(), 0, 0, 50, 40, -1, 0, 50, 40); }
      if (i === 4) { Art.drawBase(c, Env.pine(40, 6), 24, base); if (open) { c.drawImage(Art.get('star'), 16, 0); for (const [x, y, k] of [[20, 22, 'r'], [27, 26, 'y'], [18, 32, 'i'], [29, 35, 'r'], [22, 38, 'y']]) Art.rect(c, x, y, 2, 2, PAL[k]); } }
      if (!open) { const d = Art.tint(cv, '#33486a'); c.globalAlpha = 0.78; c.drawImage(d, 0, 0); c.globalAlpha = 1; }
      return cv;
    });
  },
  stageBtn(g, b, i, on, down) {
    UI.button(g, Object.assign({}, b, { label: '', icon: null }), on, down, this.t);
    const y = b.y + (down ? 2 : 0), cx = b.x + 26, best = Save.best(this.sel, i);
    Text.draw(g, 'STAGE', cx, y + 6, { align: 'center', color: b.disabled ? PAL.e : PAL.i });
    if (b.disabled) { Art.draw(g, Art.get('lock'), cx - 4, y + 22); return; }
    Text.draw(g, i + 1, cx + 1, y + 16, { align: 'center', scale: 2, color: PAL.h });
    if (best === undefined) Text.draw(g, 'NEW!', cx, y + 36, { align: 'center', color: frameOf(this.t, 2, 2) ? PAL.y : PAL.l });
    else for (let k = 0; k < 3; k++) { const f = k < starsFor(this.sel, i, best); Art.rect(g, cx - 13 + k * 10, y + 36, 6, 6, PAL.k); Art.rect(g, cx - 12 + k * 10, y + 37, 4, 4, f ? PAL.y : PAL.E); }
  },
  draw(g) {
    const t = this.t, s = STATIONS[this.sel], open = Save.unlocked(this.sel);
    g.drawImage(this.back(), 0, 0);
    this.ui.buttons.slice(0, 5).forEach((b, i) => b.draw(g, b, this.ui.focus === i));
    const p = this.route()[clamp(Math.round(this.pos), 0, this.route().length - 1)];
    Art.draw(g, Art.get('miniTrain'), p[0] - 11, p[1] - 9 + (this.rolling ? frameOf(t, 10, 2) : 0));
    this.fx.draw(g); this.snow.draw(g);
    Art.rect(g, 0, 0, W, 24, PAL.k); Art.rect(g, 0, 23, W, 1, PAL.Y);
    Text.draw(g, 'STATION MAP', 64, 8, { color: PAL.y }); Text.draw(g, 'TOTAL SCORE ' + Save.total(), 150, 8);
    Box.panel(g, 4, 172, 472, 95, {});
    g.drawImage(Stamps.get(this.sel, Save.data.stamps[this.sel]), 14, 188);
    Text.draw(g, 'STATION ' + (this.sel + 1), 76, 182, { color: PAL.i });
    Text.draw(g, s.name, 76, 193, { color: PAL.y, scale: 2, shadow: PAL.R });
    if (open) {
      const f = clamp(this.ui.focus - 5, 0, 2), st = this.ui.focus >= 5 && this.ui.focus < 8 ? f : Math.max(0, [0, 1, 2].findIndex(k => !Save.done(this.sel, k))), best = Save.best(this.sel, st);
      Text.draw(g, 'STAGE ' + (st + 1), 76, 215, { color: PAL.l });
      Text.block(g, s.goals[st], 76, 226, 34);
      Text.draw(g, best === undefined ? 'PICK A STAGE TO PLAY!' : 'BEST SCORE ' + best, 76, 251, { color: PAL.i });
    } else Text.block(g, 'LOCKED. FINISH ' + STATIONS[this.sel - 1].name + ' TO OPEN THIS STATION.', 76, 218, 34, { color: PAL.i });
    this.ui.buttons.slice(5).forEach((b, i) => { const on = this.ui.focus === i + 5, d = this.ui.press && this.ui.press.b === b; if (b.draw) b.draw(g, b, on, d); else UI.button(g, b, on, d, t); });
  }
};

/* ---------- Story card before each stage ---------- */
const IntroScreen = {
  enter({ s, st }) {
    Object.assign(this, { s, st, t: 0, chars: 0 }); this.snow = new Snow(50);
    this.ui = new UI([{ x: 252, y: 212, w: 128, h: 22, label: 'START', act: () => Game.go('play', { s, st }) }, { x: 142, y: 212, w: 96, h: 22, label: 'MAP', act: () => Game.go('map', { s, st }) }]);
    Sound.music('menu');
  },
  update(dt) {
    this.t += dt; this.snow.update(dt);
    const full = STATIONS[this.s].story.length;
    if (this.st === 0 && this.chars < full) { const c = this.chars; this.chars = Math.min(full, this.chars + dt * 60); if (Math.floor(c / 4) !== Math.floor(this.chars / 4)) Sound.sfx('tick'); }
    this.ui.update(dt);
    if (Input.hit('pause')) Game.go('map', { s: this.s, st: this.st });
  },
  draw(g) {
    const { s, st, t } = this, S = STATIONS[s], k = easeOut(Math.min(1, t * 2.5)), oy = Math.round((1 - k) * 40);
    drawScene(g, s, t); Art.dim(g, 0.35); if (s !== 1) this.snow.draw(g);
    Box.panel(g, 40, 24 + oy, 400, 222, {});
    Art.rect(g, 46, 30 + oy, 388, 34, PAL.R); Art.rect(g, 46, 30 + oy, 388, 2, PAL.r); Art.rect(g, 46, 62 + oy, 388, 2, PAL.k);
    Text.draw(g, 'STATION ' + (s + 1) + ' - STAGE ' + (st + 1) + ' OF 3', W / 2, 35 + oy, { align: 'center', color: PAL.h });
    Text.draw(g, S.name, W / 2, 46 + oy, { align: 'center', scale: 2, color: PAL.y });
    /* Pip's corner */
    Art.rect(g, 54, 72 + oy, 58, 66, PAL.k); Art.rect(g, 55, 73 + oy, 56, 64, PAL.b); Art.rect(g, 55, 124 + oy, 56, 13, PAL.W); Art.rect(g, 55, 124 + oy, 56, 2, PAL.w);
    Art.drawGlow(g, 84, 108 + oy, 26, PAL.y, 0.7); Pip.draw(g, 82, 130 + oy, this.chars < S.story.length && st === 0 ? 'wave' : 'idle', t);
    if (st === 0) Text.block(g, S.story.slice(0, Math.floor(this.chars)), 122, 76 + oy, 50, { lead: 12 });
    else { Text.draw(g, 'NEXT CHALLENGE!', 122, 78 + oy, { color: PAL.l }); Text.block(g, ['', 'THE FIRST STAGE WENT WONDERFULLY. THIS ONE IS A LITTLE TRICKIER.', 'THE FINAL STAGE! FINISH IT TO EARN THE ' + S.stamp + ' STAMP.'][st], 122, 92 + oy, 50, { lead: 12 }); }
    Art.rect(g, 122, 126 + oy, 304, 1, PAL.B);
    Text.draw(g, 'GOAL', 122, 131 + oy, { color: PAL.y }); Text.draw(g, S.goals[st], 158, 131 + oy);
    Text.draw(g, 'HOW TO PLAY', 56, 150 + oy, { color: PAL.y }); Text.block(g, S.how, 56, 162 + oy, 62);
    Text.draw(g, 'CONTROLS', 56, 192 + oy, { color: PAL.y });
    Text.draw(g, Input.touch ? ['TAP THE TILES', 'TAP STOP, THEN TAP A BOX', 'ARROW BUTTONS + STAR BUTTON TO JUMP', 'BIG LEFT AND RIGHT BUTTONS', 'ARROW BUTTONS + STAR BUTTON TO USE'][s] : S.keys, 116, 192 + oy);
    if (k >= 1) this.ui.draw(g);
  }
};

/* ---------- Gameplay wrapper: HUD, pause, ready ---------- */
const PlayScreen = {
  enter({ s, st }) {
    this.s = s; this.st = st; this.paused = false; this.shown = 0;
    this.stage = new STAGE_CLASS[s](st);
    this.ready = s === 0 || s === 4 ? 0 : 1.1; this.readyT = this.ready;
    Input.layout(this.stage.pad);
    Sound.music(this.stage.track);
  },
  exit() { Input.layout('none'); Save.write(); },
  pause() {
    if (this.paused || this.stage.ended || Game.state !== this) return;
    this.paused = true; Input.clear(); Input.layout('none'); Sound.sfx('click'); Save.write();
    const go = (n, p) => () => Game.go(n, p), { s, st } = this;
    this.ui = new UI([
      { x: 170, y: 86, w: 140, h: 20, label: 'RESUME', act: () => this.resume() },
      { x: 170, y: 111, w: 140, h: 20, label: 'RESTART STAGE', act: go('play', { s, st }) },
      { x: 170, y: 136, w: 140, h: 20, label: 'STATION MAP', act: go('map', { s, st }) },
      { x: 170, y: 161, w: 140, h: 20, label: 'MAIN MENU', act: go('menu') },
      { x: 170, y: 192, w: 24, h: 18, label: '-', act: () => Sound.setVol(Sound.vol - 0.2) },
      { x: 262, y: 192, w: 24, h: 18, label: '+', act: () => Sound.setVol(Sound.vol + 0.2) },
      soundButton(290, 192)
    ]);
  },
  resume() { this.paused = false; Input.clear(); Input.layout(this.stage.pad); },
  update(dt) {
    const stage = this.stage;
    if (this.paused) { this.ui.update(dt); if (Input.hit('pause')) this.resume(); return; }
    if (Input.hit('pause') || Input.tap(450, 0, 30, 24)) { this.pause(); return; }
    if (Input.clicked && Input.my < 21) Input.clicked = false;
    if (this.ready > 0) { const b = this.ready; this.ready -= dt; if (b === this.readyT) Sound.sfx('tick'); if (this.ready <= 0) Sound.sfx('good'); stage.toast && (stage.toast.age = 0); Input.hits.clear(); Input.clicked = false; return; }
    stage.tick(dt);
    this.shown = this.shown < stage.score ? Math.min(stage.score, this.shown + Math.max(1, 220 * dt)) : stage.score;
  },
  draw(g) {
    const st = this.stage, [sx, sy] = st.fx.offset();
    if (sx || sy) { Art.rect(g, 0, 0, W, H, PAL.k); g.save(); g.translate(sx, sy); }
    st.draw(g); if (!st.ownFx) st.fx.draw(g);
    if (sx || sy) g.restore();
    this.hud(g);
    if (this.ready > 0) { const go = this.ready < 0.35; const l = makeLogo(go ? 'GO!' : 'READY?', { snow: false }); Art.draw(g, l, W / 2 - l.width / 2, 96); }
    if (this.paused) {
      Art.dim(g, 0.66); Box.panel(g, 146, 52, 188, 168, {}); Box.heading(g, 'PAUSED', W / 2, 64);
      this.ui.draw(g);
      Art.rect(g, 198, 193, 60, 16, PAL.k); for (let i = 0; i < 5; i++) Art.rect(g, 201 + i * 11, 205 - i * 2, 9, 3 + i * 2, !Sound.muted && i < Math.round(Sound.vol * 5) ? PAL.y : PAL.s);
    }
  },
  hud(g) {
    const s = this.stage, t = s.t;
    Art.rect(g, 0, 0, W, 21, PAL.k); Art.rect(g, 0, 20, W, 1, PAL.Y);
    Art.rect(g, 4, 3, 25, 14, PAL.R); Art.rect(g, 4, 3, 25, 1, PAL.r); Text.draw(g, (this.s + 1) + '-' + (this.st + 1), 17, 7, { align: 'center', color: PAL.h });
    Text.draw(g, STATIONS[this.s].name, 35, 7);
    if (s.progress) {
      const [a, b, icon] = s.progress, cv = Art.get(icon);
      Art.draw(g, cv, 152, 10 - cv.height / 2); Text.draw(g, a + '/' + b, 176, 7, { color: a >= b ? PAL.l : PAL.w });
    }
    if (s.hearts !== null) for (let i = 0; i < 3; i++) Art.draw(g, Art.get('heart', i < s.hearts ? '' : 'empty'), 232 + i * 14, 5);
    if (s.time !== null) {
      const low = s.time < 15, u = s.time / s.LIMIT;
      Art.draw(g, Art.get('clock'), 226, 6); Text.draw(g, Math.ceil(s.time), 239, 7, { color: low && frameOf(t, 4, 2) ? PAL.p : PAL.w });
      Art.rect(g, 258, 7, 62, 7, PAL.E); Art.rect(g, 259, 8, 60, 5, PAL.n); Art.rect(g, 259, 8, 60 * u, 5, low ? PAL.r : PAL.l);
    }
    Text.draw(g, 'SCORE ' + String(Math.floor(this.shown)).padStart(4, '0'), 444, 7, { align: 'right', color: PAL.y });
    const hov = Input.over(450, 0, 30, 21) && !Input.touch;
    Art.rect(g, 454, 2, 22, 16, hov ? PAL.r : PAL.b); Art.rect(g, 454, 2, 22, 2, hov ? PAL.p : PAL.B); Art.draw(g, Art.get('pause'), 461, 7);
  }
};

/* ---------- Results ---------- */
const CompleteScreen = {
  enter({ s, st, rows, score }) {
    Object.assign(this, { s, st, rows, score, t: 0, rung: 0 });
    this.fx = new Fx(); this.snow = new Snow(50, PAL.y);
    const r = Levels.finish(s, st, score), next = Levels.next(s, st);
    this.record = r.record; this.stars = starsFor(s, st, score);
    const act = r.firstStamp ? () => Game.go('stamps', { award: s }) : next ? () => Game.go('intro', { s: next[0], st: next[1] }) : () => Game.go('finale');
    const label = r.firstStamp ? 'GET YOUR STAMP' : next ? (st < 2 ? 'NEXT STAGE' : 'NEXT STATION') : 'SEE THE ENDING';
    this.ui = new UI([{ x: 250, y: 214, w: 138, h: 22, label, act }, { x: 170, y: 214, w: 72, h: 22, label: 'REPLAY', act: () => Game.go('play', { s, st }) }, { x: 92, y: 214, w: 70, h: 22, label: 'MAP', act: () => Game.go('map', { s, st }) }]);
  },
  update(dt) {
    this.t += dt; this.fx.update(dt); this.snow.update(dt);
    const n = Math.min(this.rows.length, Math.floor((this.t - 0.4) / 0.35) + 1);
    if (n > this.rung && this.t > 0.4) { this.rung = n; Sound.sfx('tick'); }
    if (Math.random() < dt * 1.6) this.fx.burst(rand(40, 440), rand(20, 90), 16, [PAL.y, PAL.r, PAL.l, PAL.h], { speed: 70, life: 1.1 });
    this.ui.update(dt);
  },
  draw(g) {
    const { t, rows, s, st } = this;
    drawScene(g, s, t); Art.dim(g, 0.45); this.fx.draw(g); this.snow.draw(g);
    Box.panel(g, 78, 32, 324, 214, {});
    const l = makeLogo('CLEAR!', {}); Art.draw(g, l, W / 2 - l.width / 2, 8);
    Text.draw(g, STATIONS[s].name + ' - STAGE ' + (st + 1), W / 2, 58, { align: 'center', color: PAL.i });
    Pip.draw(g, 112, 148, 'party', t); drawStars(g, 87, 158, this.stars, t);
    rows.forEach(([name, v], i) => {
      if (t < 0.4 + i * 0.35) return;
      const y = 78 + i * 18; Text.draw(g, name, 156, y, { color: v ? PAL.w : PAL.e }); for (let x = 156 + Text.width(name) + 6; x < 352; x += 6) Art.rect(g, x, y + 6, 1, 1, PAL.E);
      Text.draw(g, v ? '+' + v : '-', 384, y, { align: 'right', color: v ? PAL.l : PAL.e });
    });
    const k = clamp((t - 0.4 - rows.length * 0.35) * 2, 0, 1), y = 82 + Math.max(4, rows.length) * 18;
    Art.rect(g, 156, y, 230, 2, PAL.Y);
    Text.draw(g, 'SCORE', 156, y + 10, { color: PAL.y, scale: 2, shadow: PAL.R }); Text.draw(g, Math.round(this.score * k), 386, y + 10, { color: PAL.h, scale: 2, align: 'right', shadow: PAL.R });
    if (k >= 1 && this.record) Text.draw(g, 'NEW BEST!', 386, y + 30, { align: 'right', color: frameOf(t, 3, 2) ? PAL.y : PAL.r });
    else if (k >= 1) Text.draw(g, 'BEST ' + Save.best(s, st), 386, y + 30, { align: 'right', color: PAL.i });
    this.ui.draw(g);
  }
};

const FailScreen = {
  enter({ s, st, reason }) {
    Object.assign(this, { s, st, reason, t: 0 }); this.snow = new Snow(40); this.tip = pick(['EVERY CONDUCTOR MISSES A STOP SOMETIMES.', 'TAKE A COCOA BREAK AND TRY AGAIN!', 'YOU WERE SO CLOSE! ONE MORE GO?']);
    this.ui = new UI([{ x: 246, y: 184, w: 116, h: 22, label: 'TRY AGAIN', act: () => Game.go('play', { s, st }) }, { x: 118, y: 184, w: 116, h: 22, label: 'STATION MAP', act: () => Game.go('map', { s, st }) }]);
  },
  update(dt) { this.t += dt; this.snow.update(dt); this.ui.update(dt); },
  draw(g) {
    drawScene(g, this.s, this.t); Art.dim(g, 0.55); this.snow.draw(g); Box.panel(g, 100, 58, 280, 162, { edge: PAL.i });
    Box.heading(g, this.reason, W / 2, 74); Pip.draw(g, W / 2, 142, this.t < 1 ? 'fall' : 'look', this.t);
    Text.draw(g, this.tip, W / 2, 154, { align: 'center' }); Text.draw(g, 'NOTHING IS LOST.', W / 2, 167, { align: 'center', color: PAL.l }); this.ui.draw(g);
  }
};

/* ---------- Stamp album, also used to award a new stamp ---------- */
const StampScreen = {
  enter({ award } = {}) {
    this.t = 0; this.award = award; this.fx = new Fx(); this.snow = new Snow(50); this.hit = award === undefined;
    const last = award === 4;
    this.ui = new UI(award === undefined ? [{ x: 180, y: 232, w: 120, h: 22, label: 'BACK TO MAP', act: () => Game.go('map') }]
      : [{ x: 170, y: 232, w: 140, h: 22, label: last ? 'SAVE CHRISTMAS!' : 'NEXT STATION', act: () => last ? Game.go('finale') : Game.go('map', { s: award + 1, st: 0, from: award }) }]);
    Sound.music('menu');
  },
  update(dt) {
    this.t += dt; this.fx.update(dt); this.snow.update(dt);
    if (!this.hit && this.t > 1.3) { this.hit = true; Sound.sfx('stamp'); this.fx.shake(0.3); this.fx.burst(this.slot(this.award) + 26, 130, 60, [PAL.y, PAL.h, PAL.r, PAL.w], { speed: 150, life: 1.3 }); }
    if (this.hit) { this.ui.update(dt); if (Input.hit('pause')) Game.go('map'); }
  },
  slot: (i) => 48 + i * 83,
  draw(g) {
    const t = this.t, [ox, oy] = this.fx.offset();
    g.drawImage(Env.village(true), 0, 0); Art.dim(g, 0.6); this.snow.draw(g);
    g.save(); g.translate(ox, oy);
    Box.panel(g, 20, 34, 440, 190, { fill: PAL.T, inner: PAL.t }); Art.rect(g, 30, 60, 420, 154, PAL.t); Art.rect(g, 30, 60, 420, 1, PAL.Y); Art.rect(g, 30, 213, 420, 1, PAL.T);
    Box.heading(g, this.award !== undefined ? 'NEW STAMP!' : 'STAMP ALBUM', W / 2, 42);
    for (let i = 0; i < 5; i++) {
      const x = this.slot(i), y = 86, own = Save.data.stamps[i] && !(i === this.award && !this.hit);
      Art.rect(g, x - 5, y - 6, 62, 74, PAL.T); Art.rect(g, x - 4, y - 5, 60, 72, '#6e4538');
      if (i === this.award && this.hit) Art.drawGlow(g, x + 26, y + 31, 52, PAL.y, 0.8);
      g.drawImage(Stamps.get(i, own), x, y);
      const words = own ? STATIONS[i].stamp.split(' ') : ['NOT YET', 'FOUND'];
      words.forEach((w, k) => Text.draw(g, w, x + 26, 160 + k * 10, { align: 'center', color: own ? PAL.y : PAL.F }));
      if (Save.done(i, 0)) Text.draw(g, [0, 1, 2].reduce((a, k) => a + (Save.best(i, k) || 0), 0) + ' PTS', x + 26, 188, { align: 'center' });
    }
    const n = Save.data.stamps.filter(Boolean).length;
    Text.draw(g, n + ' OF 5 STAMPS     TOTAL SCORE ' + Save.total(), W / 2, 203, { align: 'center', color: PAL.h });
    if (!this.hit) { const u = clamp((t - 0.6) / 0.7, 0, 1), x = this.slot(this.award); g.globalAlpha = 0.35; Art.rect(g, x + 4 - (1 - u) * 8, 92, 50 + (1 - u) * 16, 58, PAL.k); g.globalAlpha = 1; g.drawImage(Stamps.get(this.award, true), x, Math.round(lerp(-80, 86, u * u * u))); }
    g.restore(); this.fx.draw(g);
    if (this.hit) this.ui.draw(g);
  }
};

/* ---------- Final celebration ---------- */
const FinaleScreen = {
  enter() {
    this.t = 0; this.fx = new Fx(); this.snow = new Snow(50); this.gold = new Snow(80, PAL.y); this.fired = {}; this.puff = 0; this.dist = 0;
    this.ui = new UI([{ x: 296, y: 240, w: 68, h: 18, label: 'MENU', act: () => Game.go('menu') }, { x: 226, y: 240, w: 64, h: 18, label: 'REPLAY', act: () => Game.go('map', { s: 0, st: 0 }) }, { x: 370, y: 240, w: 76, h: 18, label: 'CREDITS', act: () => Game.go('credits') }], 0);
    Sound.music(null);
  },
  once(k, at, fn) { if (this.t >= at && !this.fired[k]) { this.fired[k] = true; fn(); } },
  trainX() { const u = clamp((this.t - 7) / 3, 0, 1); return lerp(-420, -34, 1 - Math.pow(1 - u, 2)); },
  update(dt) {
    const skip = Input.clicked || Input.hit('ok') || Input.hit('act');
    if (skip && this.t > 1 && this.t < 14) { if (this.t < 10.6) this.t = 10.6; else this.t = 14; Input.hits.clear(); Input.clicked = false; }
    this.t += dt; this.fx.update(dt);
    const t = this.t;
    this.snow.update(dt); if (t > 5.4) this.gold.update(dt, -5, 0.8);
    if (t < 10.6) {
      this.once('fly', 1.7, () => Sound.sfx('shard'));
      this.once('whistle', 7.2, () => Sound.sfx('whistle'));
    }
    this.once('star', 3.4, () => { Sound.sfx('power'); this.fx.burst(240, 72, 70, [PAL.y, PAL.h, PAL.w], { speed: 160, life: 1.5, g: 50 }); });
    for (let i = 0; i < 6; i++) this.once('ring' + i, 3.7 + i * 0.28, () => { if (t < 9) Sound.sfx('check'); });
    this.once('village', 5.5, () => { Sound.music('finale'); if (t < 9) Sound.sfx('combo'); });
    this.once('stop', 10, () => Sound.sfx('steam'));
    if (t > 7 && t < 12) { const x = this.trainX(); this.puff -= dt; if (this.puff < 0) { this.puff = 0.16; const [a, b] = Train.funnel(x, 266); this.fx.smoke(a, b, { size: 4 }); } }
    if (t > 8.5 && Math.random() < dt * 2.2) this.fx.burst(rand(40, 440), rand(24, 100), 22, pick([[PAL.y, PAL.h], [PAL.r, PAL.p, PAL.h], [PAL.l, PAL.w], [PAL.i, PAL.w]]), { speed: 95, life: 1.2, g: 60 });
    if (t > 14.6) this.ui.update(dt);
  },
  draw(g) {
    const t = this.t, TX = 240, TY = 226, HH = 138;
    g.drawImage(Env.village(false, true), 0, 0);
    /* light spreads outward from the tree */
    const u = clamp((t - 5.4) / 1.3, 0, 1);
    if (u > 0) { const w = Math.round(u * W / 2); g.drawImage(Env.village(true, true), W / 2 - w, 0, w * 2 || 1, H, W / 2 - w, 0, w * 2 || 1, H); }
    for (const x of [150, 330]) Env.drawLamp(g, x, 226, u > 0.4, t);
    for (const x of [28, 452]) Env.drawLamp(g, x, 232, u > 0.9, t);
    if (u > 0.5) { Env.bulbs(g, 150, 184, TX - 40, 178, 9, t); Env.bulbs(g, TX + 40, 178, 330, 184, 9, t); }
    const rings = clamp(Math.floor((t - 3.7) / 0.28) + 1, 0, 6), on = t > 3.4;
    drawBigTree(g, TX, TY, HH, rings, on, t);
    this.snow.draw(g);
    if (t > 7.4) {
      const k = easeOut(clamp((t - 7.4) / 1.2, 0, 1)), sx = lerp(570, 346, k), hop = i => -Math.abs(Math.sin(t * 5 + i)) * 7, R = Art.get('reindeer');
      Art.draw(g, R, sx + 72, 224 - 28 + hop(1), true); Art.draw(g, R, sx + 32, 244 - 28 + hop(2.2), true);
      Art.drawBase(g, Art.get('santa'), sx + 6, 246 + hop(0));
    }
    let px = 214, py = 240, a = 'party';
    if (t < 1.5) { px = lerp(120, 214, t / 1.5); a = 'walk'; } else if (t < 3.4) a = 'wave';
    if (t > 8.2) py -= Math.abs(Math.sin(t * 5)) * 6;
    if (t < 3.4) {
      const f = clamp((t - 1.7) / 1.7, 0, 1), e = f * f * (3 - 2 * f), sx = lerp(px + 6, TX, e) + Math.sin(f * 9) * 22 * (1 - f), sy = lerp(py - 52, TY - HH - 6, e);
      Art.drawGlow(g, sx, sy, 34, PAL.y, 1); Art.draw(g, bigStar(), sx - 16, sy - 15); if (Math.random() < 0.6) this.fx.sparkle(sx + rand(-16, 16), sy + rand(-12, 16));
    }
    Pip.draw(g, px, py, a, t);
    if (t > 7) {
      const x = this.trainX();
      Art.rect(g, 0, 266, W, 4, PAL.E); Art.rect(g, 0, 266, W, 1, PAL.w);
      Train.draw(g, x, 266, { dist: x, lights: true, t, moving: t < 10, cars: 1, driver: false });
    }
    this.fx.draw(g);
    if (t > 5.4) this.gold.draw(g);
    if (t > 3.4 && t < 3.6) { g.globalAlpha = 0.6; Art.rect(g, 0, 0, W, H, PAL.h); g.globalAlpha = 1; }
    if (t > 8.6) {
      const k = clamp((t - 8.6) * 2, 0, 1), l = makeLogo('CHRISTMAS SAVED!');
      Art.draw(g, l, W / 2 - l.width / 2, lerp(-50, 8, easeOut(k)));
      if (k >= 1) { const s = 'FIVE STATIONS. FIVE CHALLENGES. ONE CHRISTMAS MIRACLE.', w = Text.width(s); Art.rect(g, W / 2 - w / 2 - 6, 50, w + 12, 13, PAL.k); Text.draw(g, s, W / 2, 53, { align: 'center', color: PAL.h }); }
    }
    if (t > 14) this.panel(g, t);
  },
  panel(g, t) {
    const o = Math.round((1 - easeOut(clamp((t - 14) * 2.2, 0, 1))) * 130);
    g.save(); g.translate(0, o);
    Box.panel(g, 14, 148, 452, 118, {});
    for (let i = 0; i < 5; i++) Art.draw(g, Stamps.get(i, Save.data.stamps[i]), 24 + i * 55, 158 - Math.max(0, Math.sin(t * 3 - i * 0.6)) * 3);
    const row = (label, val, y) => { Text.draw(g, label, 308, y + 4, { color: PAL.i }); Text.draw(g, val, 454, y, { align: 'right', scale: 2, color: PAL.y, shadow: PAL.R }); };
    row('SCORE', Save.total(), 160); row('TIME', clockText(Save.data.finalTime || Save.data.time), 182); row('STAMPS', Save.data.stamps.filter(Boolean).length + '/5', 204);
    Text.draw(g, 'THANK YOU, CONDUCTOR!', 26, 240, { color: PAL.l });
    this.ui.draw(g); g.restore();
  }
};

const CREDITS = ['@NOEL EXPRESS', 'A CHRISTMAS PIXEL ADVENTURE', '', '#THE CREW', 'PIP ........ ELF CONDUCTOR', 'SANTA ........ CHIEF PILOT', 'THE REINDEER ....... ENGINES', 'FROST SPRITES .... MISCHIEF', '', '#MADE WITH', 'HAND-PLACED PIXELS', 'ORIGINAL CHIPTUNE SOUND', 'PLAIN HTML, CSS AND JAVASCRIPT', '', '#THANK YOU FOR PLAYING', 'FIVE STATIONS. FIVE CHALLENGES.', 'ONE CHRISTMAS MIRACLE.', '', '@MERRY CHRISTMAS!'];
const CreditsScreen = {
  enter() { this.t = 0; this.snow = new Snow(70); this.fx = new Fx(); this.puff = 0; this.ui = new UI([{ x: 396, y: 6, w: 76, h: 18, label: 'MENU', act: () => Game.go('menu') }]); Sound.music('finale'); },
  update(dt) {
    this.t += dt; this.snow.update(dt, -40); this.fx.update(dt); this.ui.update(dt); if (Input.hit('pause')) Game.go('menu');
    this.puff -= dt; if (this.puff < 0) { this.puff = 0.13; const [x, y] = Train.funnel(200, 211); this.fx.smoke(x, y, { vx: -70, size: 4 }); }
  },
  draw(g) {
    const t = this.t, cam = Math.round(t * 110);
    g.drawImage(Depot.back(), 0, 0); const tr = Depot.trees(), o = Math.round(cam * 0.35) % (W * 2); g.drawImage(tr, -o, 0); if (o > W) g.drawImage(tr, W * 2 - o, 0);
    const gr = Depot.ground(), go = cam % W; g.drawImage(gr, -go, 190); if (go) g.drawImage(gr, W - go, 190);
    Train.draw(g, 200, 211, { dist: cam, lights: true, t, moving: true, driver: true, cars: 2 });
    this.fx.draw(g); this.snow.draw(g);
    g.save(); g.beginPath(); g.rect(0, 0, W, 118); g.clip();
    const total = CREDITS.length * 15 + 130, y0 = 118 - (t * 16) % total;
    CREDITS.forEach((l, i) => { const y = y0 + i * 15; if (y < -20 || y > 130) return; if (l[0] === '@') Box.heading(g, l.slice(1), W / 2, y - 4); else Text.draw(g, l[0] === '#' ? l.slice(1) : l, W / 2, y, { align: 'center', color: l[0] === '#' ? PAL.i : PAL.w }); });
    g.restore();
    this.ui.draw(g);
  }
};

/* ==================== 14. GAME MANAGER / STATE MACHINE ================= */
const Game = {
  screens: { menu: MenuScreen, howto: HowScreen, map: MapScreen, intro: IntroScreen, play: PlayScreen, complete: CompleteScreen, failed: FailScreen, stamps: StampScreen, finale: FinaleScreen, credits: CreditsScreen },
  state: null, name: '', pending: null, wipe: 0, wipeDir: 0, last: 0,
  boot() {
    this.canvas = document.getElementById('game');
    this.g = ctxOf(this.canvas);
    Save.load(); Input.init(this.canvas);
    this.fit();
    window.addEventListener('resize', () => this.fit());
    window.addEventListener('orientationchange', () => setTimeout(() => this.fit(), 120));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (this.state === PlayScreen) PlayScreen.pause(); Input.clear(); Save.write(); if (Sound.ctx) Sound.ctx.suspend().catch(() => {}); }
      else if (Sound.ctx) Sound.ctx.resume().catch(() => {});
    });
    window.addEventListener('pagehide', () => { if (Save.data.started) Save.write(); });
    this.favicon();
    this.swap('menu'); this.wipe = 1; this.wipeDir = -1;
    this.last = performance.now();
    requestAnimationFrame(n => this.frame(n));
  },
  favicon() {
    const cv = makeCanvas(40, 40), c = ctxOf(cv); c.drawImage(Art.get('gift'), 0, 0, 20, 19, 0, 1, 40, 38);
    const l = document.createElement('link'); l.rel = 'icon'; l.href = cv.toDataURL(); document.head.append(l);
  },
  /* Picks a size where each game pixel covers a whole number of screen pixels. */
  fit() {
    const dpr = window.devicePixelRatio || 1, vw = window.innerWidth, vh = window.innerHeight, raw = Math.min(vw / W, vh / H);
    let s = Math.floor(raw * dpr) / dpr;
    if (s <= 0 || (Input.touch && s < raw * 0.85)) s = raw;
    const w = W * s, h = H * s, tall = Input.touch && vh > vw, snap = v => Math.round(v * dpr) / dpr;
    Object.assign(this.canvas.style, { width: w + 'px', height: h + 'px', left: snap((vw - w) / 2) + 'px', top: snap(tall ? vh * 0.14 : (vh - h) / 2) + 'px' });
  },
  /* Change screen behind a wipe of growing pixel blocks. */
  go(name, params) {
    if (this.pending) return;
    this.pending = { name, params }; this.wipeDir = 1;
  },
  swap(name, params) {
    if (this.state && this.state.exit) this.state.exit();
    this.name = name; this.state = this.screens[name];
    Input.clear(); this.state.enter(params);
  },
  update(dt) {
    if (this.wipeDir) {
      this.wipe = clamp(this.wipe + this.wipeDir * dt * 2.6, 0, 1);
      if (this.wipeDir > 0 && this.wipe >= 1) { const p = this.pending; this.pending = null; this.wipeDir = -1; this.swap(p.name, p.params); return; }
      if (this.wipeDir < 0 && this.wipe <= 0) this.wipeDir = 0;
    }
    if (this.pending || this.wipe > 0.4) { Input.hits.clear(); Input.clicked = false; }
    if (Input.hit('mute')) Sound.toggle();
    this.state.update(dt);
  },
  draw() {
    const g = this.g;
    g.globalAlpha = 1; g.imageSmoothingEnabled = false;
    this.state.draw(g);
    if (this.wipe > 0) {
      const S = 24;
      g.fillStyle = PAL.k;
      for (let y = 0; y < H; y += S) for (let x = 0; x < W; x += S) {
        const k = clamp(this.wipe * 1.8 - (x + y) / (W + H) * 0.8, 0, 1), z = Math.ceil(k * S / 2) * 2;
        if (z) g.fillRect(x + (S - z) / 2, y + (S - z) / 2, z, z);
      }
    }
  },
  frame(now) {
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    if (!document.hidden) { this.update(dt); this.draw(); Input.endFrame(); }
    requestAnimationFrame(n => this.frame(n));
  }
};

Game.boot();
