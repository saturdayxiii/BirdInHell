// =====================================================================
//  functions.js : visual novel engine
//
//  Layout of this file:
//     1. PROJECT CONFIG    <- the only section you NEED to edit for a new game
//     2. ENGINE SETUP      <- derived from the config, rarely edited
//     3. STATE
//     4. HELPERS
//     5. EVENT MAP         <- the !event names usable in scene .txt files
//     6. EVENT CHAINING
//     7. STORY ENGINE
//     8. AUTO MODE
//     9. SAVE / LOAD
//    10. SCENE PARSER + LOADER
//    11. AUDIO
//    12. OPTIONS MODAL + COOKIES
//    13. ANIMATION        <- the to() event: move, rotate, fade, filter anything
//    14. LIGHTS
//    15. HOTSPOTS         <- clickable areas that interrupt the story and then return to it
//    16. PRELOADING
//    17. TITLE SCREEN
//    18. STARTUP
//
//  Search this file for "MUST MATCH" to find every value that is also
//  defined in the HTML or CSS. If you change one, change all of them.
// =====================================================================


// =====================================================================
//  1. PROJECT CONFIG
// =====================================================================
const PROJECT = {

  // Prefix for save slots and cookies. Must be unique per game, otherwise
  // two games hosted on the same site would share saves and volume settings.
  id: 'BirdInHell',

  // Browser tab title (set at startup; the HTML <title> is only a fallback).
  // Also used as the big heading on the title screen.
  title: '(I hope you) Bird In Hell',

  // TITLE SCREEN
  // MUST MATCH HTML: <div id="titleScreen"> (with <h1 id="titleHeading"> and two buttons
  // calling titleStart() and titleOptions()). MUST MATCH CSS: #titleScreen and
  // #titleScreen.hidden. Every file name below is optional; use '' to skip it.
  // The screen starts the story from black, so your first scene must end up
  // calling fadeIn (your beginning.txt already does).
  titleScreen: {
    enabled: true,               // false = skip the title screen and start the story at once
    bg: 'bgTitle.webp',          // title background image, in the bg folder
    bgm: 'title.mp3',            // title music, in the bgm folder (waits for the first click/key)
    clickSfx: 'click.opus',      // button click sound, in the sfx folder
    fadeMs: 800,                 // how long the title screen takes to fade out on Start
    stopMusicOnStart: true,      // true = title music stops on Start (use !bgm(...) in scene 1)
  },

  // SHORT NAMES (the ONE place to define them)
  //   events:  an event's real name -> the extra short names you may also write
  //            (a single name, or a list). Capital letters never matter: Show, show and SHOW
  //            are all the same event, and Adia, adia and ADIA are the same character.
  //   options: the spelling you write for each option inside to() and light(), for example
  //            to(gris,x=30,t=800). Only that spelling works (the long name is rejected with a hint),
  //            so a scene file reads one way only. Options that are not listed (x, y, hue,
  //            blur, loop, flip, core, on ...) are written in full.
  aliases: {
    events: {
      fadeOut:   'fo',
      fadeIn:    'fi',
      textSize:  'ts',
      textColor: 'tc',
      background: 'bg',
    },
    options: {
      time: 't',  ease: 'e',  wait: 'w',  alternate: 'alt',
      rot: 'r',   scale: 's', opacity: 'o', size: 'sz', color: 'c', blend: 'bl',
      brightness: 'br', contrast: 'con', saturate: 'sat', grayscale: 'gray', invert: 'inv',
      width: 'wd', height: 'ht',     // hotspot sizes
    },
  },

  // EFFECT PRESETS
  // Named event chains, run from a scene with !fx(name). Write them exactly as you
  // would after a "!" in a scene file (see the LIGHTS and ANIMATION sections).
  // Commas inside parentheses are fine. Light names (redLight...) are yours to pick.
  effects: {
    // red and blue police lights flashing in turn from either side, just out of frame
    police:
      'light(redLight,c=red,x=-5,y=50,sz=90,o=0.7),' +
      'to(redLight,o=0.05,t=450,loop,alt),' +
      'light(blueLight,c=blue,x=105,y=50,sz=90,o=0.05),' +
      'to(blueLight,o=0.7,t=450,loop,alt)',
    // the same two lights sweeping slowly across the whole screen in opposite directions
    policeSweep:
      'light(redLight,c=red,x=-30,y=45,sz=70,o=0.55),' +
      'to(redLight,x=130,t=2200,e=linear,loop),' +
      'light(blueLight,c=blue,x=130,y=45,sz=70,o=0.55),' +
      'to(blueLight,x=-30,t=2200,e=linear,loop)',
    policeOff: 'lightOff(redLight,t=600),lightOff(blueLight,t=600)',
    // a soft glow on Adia that follows her when she moves
    adiaSpot: 'light(adiaSpot,on=adia,x=50,y=38,sz=120,c=white,o=0.4,core=10)',
    // Adia in shade: a filter on her whole sprite, faded in and out
    adiaShade:    'to(adia,br=0.45,sat=0.7,t=600)',
    adiaShadeOff: 'to(adia,reset=filter,t=600)',
    // Adia dimmed except for a soft lit spot (an inverted spotlight); end it with !lightOff(adiaDim,t=500)
    adiaDimSpot: 'light(adiaDim,on=adia,mode=dim,x=50,y=28,sz=55,o=0.7,core=25)',
  },

  // PRELOADING
  // A "set" is a named list of files, grouped by the folder keys in `paths` below
  // (bg, char, bgm, sfx, voice). File names are relative to that folder.
  // In scene files:
  //   !preload(set)      start loading in the background (doesn't wait)
  //   !preloadWait(set)  wait until loaded (use it between fadeOut and fadeIn)
  //   !unload(set)       release the set (see the notes at the PRELOADING section)
  // A file listed in two sets stays loaded until both sets are unloaded.
  // MUST MATCH FILES: every name below must exist in its folder (a missing file
  // just logs a console warning).
  preload: {
    startSet: 'opening',     // loaded while the title screen shows; Start waits for it, up to maxWaitMs
    maxWaitMs: 8000,         // longest Start will wait before showing the story anyway
    sets: {
      opening: { bg: ['bgRoom.webp', 'bgHouse.webp'] },
      pool: {
        char: ['adiaBase.webp', 'adiaFaceScowl.webp', 'adiaFaceSmile.webp', 'adiaFaceGrin.webp',
               'adiaFaceShock.webp', 'adiaHairWet.webp', 'grisBase.webp', 'grisFaceSmile.webp',
               'grisFaceShock.webp'],
        sfx: ['hey.opus'],
      },
      finale: {
        bg: ['bgPark.webp'],
        char: ['adiaHair.webp', 'adiaHairBack.webp', 'adiaJacket.webp', 'adiaPants.webp',
               'grisTop.webp', 'grisBottom.webp', 'rossiBase.webp', 'rossiFaceSmile.webp'],
      },
    },
  },

  // Folders, relative to the HTML file. Keep the trailing slash.
  // MUST MATCH CSS: every url("resources/...") in styles.css (default sprite
  // images, the #background image) has to point at these same folders.
  // All character art lives in the one char folder, no subfolders.
  paths: {
    scenes: 'scenes/',
    bg:     'resources/bg/',
    char:   'resources/char/',
    bgm:    'resources/bgm/',
    sfx:    'resources/sfx/',
    voice:  'resources/voice/',
  },

  // Scene files, loaded in this order into one long story. A scene whose
  // last line has no choices falls through into the NEXT file in this list. That also means the first file in this list is the first to load when starting a new game.
  sceneFiles: [
	'00.txt', 'activityLoopAll.txt', 'activityLoopKraken.txt', 'activityLoopWren.txt', 'backstoryKrakenCharms1.txt', 'backstoryKrakenCharms2.txt', 'backstoryLoop.txt', 'danceKraken.txt', 'noActivity.txt', 'phJasminActivityOptions.txt', 'storyStart.txt', 'takeKraken.txt'
  ],

  // Story variables and their starting values. Saved and loaded with each
  // save slot. Change them in scenes with: !setVar(name,value) / !addVar(name,amount)
  vars: {
    callJasmin: 0,
	KrakenActivities: 0,
	readPamphlet: 0,
    adiaMeet: 0,
  },

  // CHARACTERS
  // The key (adia, gris...) is the character id. It is used for:
  //   - speaker names in scene files:  @adia Hello!
  //   - generated events:  adiaSmile, adiaDressed ...
  //     (show, hide and move her with the general events: show(adia), hide(adia),
  //      to(adia,x=10,t=800) ...)
  //
  //   name    : label shown in the speaker box.
  //   color   : text color of that speaker's dialogue.
  //
  // Sprite characters (visible on screen) also need:
  //   layers  : ids of the layer divs stacked inside the character's container.
  //             MUST MATCH HTML: a container <div id="adia" class="base"> (id = the
  //             character key) holding one <div id="..." class="base"> per layer.
  //             MUST MATCH CSS: every layer id needs its own #id rule with its
  //             default image and display value. Position, size and z-index of
  //             the container (#adia { right: ...; z-index: ... }) also live in CSS.
  //   faces   : expression names. Needs a layer called <id>Face, and image files
  //             named <id>Face<Expression>.webp in the char folder.
  //             ('Smile' on adia -> adiaFace layer, adiaFaceSmile.webp,
  //              event !adiaSmile)
  //             MUST MATCH CSS: #adiaFace's default image (e.g. adiaFaceScowl.webp)
  //             must be one of the files in this folder.
  //   outfits : named layer changes. Event name = <id><OutfitName>, e.g. !adiaDressed
  //             show   : layers to display (they start display:none in CSS)
  //             images : { layerId: 'file.webp' } layers whose image is swapped
  //             MUST MATCH CSS: layers in "show" must start hidden there, and
  //             swapped layers must exist as #id rules.
  characters: {
    me: { name: 'ME', color: 'black',
		speakAnim:
		  'to(Charley,s=1,br=1,t=200)',
		unspeakAnim:
		  'to(Charley,s=0.8,br=0.5,t=200)',
	},   // no layers: speaker box only, no sprite
	
	Charley: {
      name: 'Charley', color: 'purple',
      layers: ['charleyEyes', 'charleyHair', 'charleyHairBack', 'charleyTop', 'charleyBottom', 'charleyAccessory'],
      faces: ['Smile', 'Grin', 'Scowl', 'Shock'],
      outfits: {
        Dressed: {
          show: ['charleyHairBack', 'charleyTop', 'charleyBottom'],
          images: { adiaHair: 'charleyHair.webp' },   // dry hair (CSS default is adiaHairWet.webp)
        },
      },
		defaultState: {
		  scale: 0.8,
		  brightness: 0.5,
		},
		speakAnim:
		  'to(Charley,s=1,br=1,t=200),' +
		  'to(Charley,y=2,t=1750,loop,alt)',
		unspeakAnim:
		  'to(Charley,s=0.8,br=0.5,y=0,t=200)',
    },

    phJasmin: {
      name: 'Jasmin (Phone)', color: 'skyblue',
      layers: ['adiaFace', 'adiaHair', 'adiaHairBack', 'adiaTop', 'adiaBottom', 'adiaAccessory'],
      faces: ['Smile', 'Grin', 'Scowl', 'Shock'],
      outfits: {
        Dressed: {
          show: ['adiaHairBack', 'adiaTop', 'adiaBottom'],
          images: { adiaHair: 'adiaHair.webp' },   // dry hair (CSS default is adiaHairWet.webp)
        },
      },
		defaultState: {
		  scale: 0.7,
		  brightness: 0.5,
		},
		speakAnim:
		  'to(phJasmin,s=.9,br=1,t=500),' +
		  'to(phJasmin,y=5,t=750,loop,alt)',
		unspeakAnim:
		  'to(phJasmin,s=0.7,br=0.5,y=0,t=500)',
    },

    Jasmin: {
      name: 'Jasmin', color: 'green',
      layers: ['grisFace', 'grisTop', 'grisBottom'],
      faces: ['Smile', 'Shock'],
      outfits: {
        Dressed: { show: ['grisTop', 'grisBottom'] },
      },
    },

    Kraken: {
      name: 'Kraken', color: 'brown',
      layers: ['rossiFace'],
      faces: ['Smile'],
    },
	
	Wren: {
      name: 'Wren', color: 'brown',
      layers: ['rossiFace'],
      faces: ['Smile'],
    },
	
	owner: {
      name: 'Shop Owner', color: 'green',
      layers: ['grisFace', 'grisTop', 'grisBottom'],
      faces: ['Smile', 'Shock'],
      outfits: {
        Dressed: { show: ['grisTop', 'grisBottom'] },
      },
    },
  },

  // Any other element ids whose inline style your events change and that a
  // save should remember (e.g. a prop div or a second overlay).
  extraTracked: [],
};


// =====================================================================
//  2. ENGINE SETUP (derived from the config)
// =====================================================================

// Elements a save slot records. Events change these through inline styles.
const ENGINE_TRACKED = ['background', 'story', 'colorFade'];
const SPRITE_IDS = Object.keys(PROJECT.characters).filter(id => PROJECT.characters[id].layers);
const TRACKED = [
  ...ENGINE_TRACKED,
  ...SPRITE_IDS.flatMap(id => [id, ...PROJECT.characters[id].layers]),
  ...PROJECT.extraTracked,
];

const SAVE_PREFIX = PROJECT.id + '.save.';
// Preloading is optional: if the whole PROJECT.preload block is deleted, it just does nothing.
PROJECT.preload = PROJECT.preload || { startSet: '', maxWaitMs: 0, sets: {} };

const vars = { ...PROJECT.vars };

const characterTraits = Object.fromEntries(
  Object.entries(PROJECT.characters).map(([id, c]) => [
    id,
    {
      color: c.color,
      displayName: c.name,
      staticAnim: c.staticAnim,
      speakAnim: c.speakAnim,
    }
  ])
);

// Option spellings from PROJECT.aliases.options.
//   OPTION_WRITE: what you write (lower case) -> the engine's own option name
//   OPTION_SHORT: engine name -> the spelling to write (used for hints)
PROJECT.aliases = PROJECT.aliases || { events: {}, options: {} };
const OPTION_WRITE = {};
const OPTION_SHORT = {};
Object.entries(PROJECT.aliases.options || {}).forEach(([name, short]) => {
  const written = String(short).toLowerCase();
  if (OPTION_WRITE[written]) console.warn(`PROJECT.aliases.options: "${written}" is used for both ${OPTION_WRITE[written]} and ${name}`);
  OPTION_WRITE[written] = name;
  OPTION_SHORT[name] = written;
});

// DOM references.
// MUST MATCH HTML: these ids must exist in the HTML file.
const background     = document.getElementById('background');       // full-screen background div
const storyElement   = document.getElementById('story');             // dialogue text
const speaker        = document.getElementById('speaker');           // speaker name tab
const choicesElement = document.getElementById('choices');           // choice list
const colorFade      = document.getElementById('colorFade');         // fade overlay (CSS: z-index above everything)
const bgmPlayer      = document.getElementById('backgroundAudio');   // <audio id="backgroundAudio" loop></audio>

const titleScreenEl  = document.getElementById('titleScreen');       // MUST MATCH HTML: title screen container (optional if titleScreen.enabled is false)

colorFade.style.opacity = 1; // the very first screen starts blacked out


// =====================================================================
//  3. STATE
// =====================================================================
const storyData = [];
const bookmarkIndexes = {};
let currentIndex = 0;

const assetCache = new Map();   // file url -> { obj, promise, count }  (see PRELOADING)
const loadedSets = new Map();   // set name -> { urls, promise }

let gameStarted = false;                 // false while the title screen is up
let scenesReady = false;                 // true once every scene file is parsed
let scenesLoaded = Promise.resolve();    // resolves when scenes are ready (set at startup)

let busy = 0;               // >0 while an event chain runs; blocks clicks, saving and loading

let autoOn = false;
let autoDelay = 2000;       // default auto-advance wait in ms
let autoDelayOnce = null;   // one-line override (!auto(ms)), cleared whenever the line changes
let autoTimer = null;

const volumes = { bgm: 0.5, sfx: 0.7, voice: 0.8 };   // default channel volumes
let audioCtx = null;
let currentVoice = null;


// =====================================================================
//  4. HELPERS
// =====================================================================

// Split on commas that are not inside parentheses: "a,b(1,2),c" -> ["a","b(1,2)","c"]
function smartSplit(str) {
  const parts = [];
  let current = '';
  let depth = 0;
  for (const char of str) {
    if (char === '(') depth++;
    if (char === ')') depth--;
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Show/hide an element by id.
function divViz(elementId, viz) {
  const el = findById(elementId);
  if (!el) { console.warn(`No element with the id "${elementId}"`); return; }
  el.style.display = viz;
}

// Shake an element by id: ms = length of each back-and-forth, px = how far it jumps.
// Runs on top of whatever position the element has (it never changes it).
function shakeDiv(elementId, ms, repetitions, px) {
  const el = findById(elementId);
  if (!el) { console.warn(`shake: no element with the id "${elementId}"`); return; }
  const frames = [];
  for (let i = 0; i < repetitions; i++) {
    const jump = (Math.random() - 0.5) * 2 * px;
    frames.push({ transform: 'translateX(0px)', offset: i / repetitions, easing: 'ease-in-out' });
    frames.push({ transform: `translateX(${jump}px)`, offset: (i + 0.5) / repetitions, easing: 'ease-in-out' });
  }
  frames.push({ transform: 'translateX(0px)', offset: 1 });
  el.animate(frames, { duration: Math.max(1, repetitions * 2 * ms), composite: 'add' });
}

// Screen fade. Resolves when the fade has finished, so chains wait for it.
const fadeMs = v => (v === undefined || v === '' ? 1000 : Number(v));
function fade(target, ms, color) {
  return new Promise(resolve => {
    if (color) colorFade.style.backgroundColor = color;
    colorFade.style.transition = `opacity ${ms}ms`;
    const already = parseFloat(getComputedStyle(colorFade).opacity) === target;
    colorFade.style.opacity = target;
    setTimeout(resolve, already ? 0 : ms);
  });
}

// Swap a layer's image to a file in the char folder.
const setFace = (layerId, file) => {
  document.getElementById(layerId).style.backgroundImage = `url("${PROJECT.paths.char}${file}")`;
};

// ---- reading event arguments (used by to(), light() and friends) ----

const EASES = new Set(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out']);

// A bare word in an event ("loop") arrives as true; "loop=true" as the string 'true'.
const isFlag = v => v === true || v === 'true';

function numArg(v, fallback, label) {
  if (v === undefined) return fallback;
  const n = parseFloat(v);
  if (Number.isNaN(n)) {
    console.warn(`Option "${label}" needs a number, got "${v}"`);
    return fallback;
  }
  return n;
}

// "loop" -> forever, "loop=3" -> 3 times, nothing -> once
function parseLoop(v) {
  if (v === undefined || v === 'false') return 1;
  if (v === true || v === 'true' || v === 'inf' || v === 'infinite' || v === 'forever') return Infinity;
  const n = Math.round(parseFloat(v));
  return Number.isNaN(n) ? 1 : Math.max(1, n);
}

// args = ['name', 'sz=40', 'loop', ...] -> { name, opts }
// The first argument is always a name (a light's name or an element id); every other
// argument is key=value, or a bare flag word meaning key=true. Options are matched without
// regard to capital letters and come back under the engine's own names (sz -> size).
function parseNamedArgs(args, allowedKeys, what) {
  let name = (args[0] || '').trim();
  if (name.includes('=')) {
    console.warn(`${what} events need a name first, e.g. ${what}(myName,${name}). Got "${name}".`);
    name = '';
  }
  const opts = {};
  args.slice(1).forEach(a => {
    if (!a) return;
    const i = a.indexOf('=');
    const written = (i === -1 ? a : a.slice(0, i)).trim();
    const lower = written.toLowerCase();
    const val = i === -1 ? true : a.slice(i + 1).trim();
    if (OPTION_SHORT[lower] && !OPTION_WRITE[lower]) {   // the long name of an option that has a short one
      console.warn(`Unknown ${what} option "${written}": write ${OPTION_SHORT[lower]} instead`);
      return;
    }
    const key = OPTION_WRITE[lower] || lower;
    if (!allowedKeys.has(key)) {
      console.warn(`Unknown ${what} option "${written}" (check the spelling)`);
      return;
    }
    opts[key] = val;
  });
  return { name, opts };
}

// Finds an element by id, ignoring capital letters (show(Adia) finds #adia).
function findById(id) {
  if (!id) return null;
  const exact = document.getElementById(id);
  if (exact) return exact;
  const lower = String(id).toLowerCase();
  for (const el of document.querySelectorAll('[id]')) if (el.id.toLowerCase() === lower) return el;
  return null;
}


// =====================================================================
//  5. EVENT MAP
//  Everything here can be used in scene files: !fadeOut,background(bgPark.webp),next,fadeIn
//  Character events (faces/outfits) are generated from
//  PROJECT.characters right below the map.
// =====================================================================
const eventMap = {

  // ---- Scene flow ----
  next:     () => { currentIndex++; displayStory(); },   // advance without a click (use inside chains)
  fadeOut:  (ms, color) => fade(1, fadeMs(ms), color || 'black'),
  fadeIn:   (ms, color) => fade(0, fadeMs(ms), color),
  background: (file) => {
    background.style.backgroundImage = `url("${PROJECT.paths.bg}${file}")`;
  },
  goto: (label) => { if (jumpTo(label)) displayStory(); },

  // ---- Auto mode ----
  autoSpeed: (ms) => { autoDelay = Number(ms); },        // change the default wait going forward
  auto: (ms) => {                                        // one-line wait override; never turns auto on
    if (ms === undefined || ms === '') return;
    autoDelayOnce = Number(ms);
    scheduleAuto();
  },
  autoOff: () => setAuto(false),

  // ---- Showing, hiding and animating (see the ANIMATION section) ----
  show: (id) => divViz(id, 'block'),
  hide: (id) => divViz(id, 'none'),
  to:   (...args) => toFromEvent(args),   // x, y, rot, scale, flip, opacity, filters... on any id or light
  // shake(id, ms, repeats, pixels): e.g. shake(background,250,4) or shake(gris,100,4,6)
  shake: (id, ms = 250, reps = 4, px = 10) => shakeDiv(id, Number(ms), Number(reps), Number(px)),
  still: () => stillCharacterDefaults(),

  // ---- Text box styling ----
  // The text color resets to the speaker's color on every line; the size does not.
  textColor: (c) => { storyElement.style.color = c; },
  textSize:  (px = 18) => { storyElement.style.fontSize = `${px}px`; },   // MUST MATCH CSS: 18 = the #story font-size

  // ---- Choosing a scene by variable (see IF in the story engine) ----
  if: (body) => ifEvent(body),

  // ---- Story variables ----
  setVar: (name, value) => { vars[name] = Number(value); },
  addVar: (name, amount) => { vars[name] = (vars[name] ?? 0) + Number(amount); },

  // ---- Lights (see the LIGHTS section for every option; animate them with to()) ----
  light:     (...args) => createLightFromEvent(args),
  lightOff:  (...args) => lightOffFromEvent(args),
  lightsOff: (...args) => lightsOffFromEvent(args),
  fx: (name) => {                                    // runs a preset chain from PROJECT.effects
    const presets = PROJECT.effects || {};
    const key = name in presets ? name : Object.keys(presets).find(k => k.toLowerCase() === String(name).toLowerCase());
    const chain = presets[key];
    if (!chain) { console.warn(`Unknown effect preset: "${name}"`); return; }
    return runEvents(chain);
  },

  // ---- Hotspots (see the HOTSPOTS section) ----
  hotspot:     (...args) => createHotspotFromEvent(args),
  hotspotOff:  (id) => removeHotspot(id),
  hotspotsOff: () => clearHotspots(),
  return:      () => returnFromHotspot(),      // ends a hotspot scene
  stay:        () => { returnPoint = null; },  // forget the return point

  // ---- Preloading (sets are defined in PROJECT.preload.sets) ----
  preload:     (name) => { preloadSet(name); },    // braces on purpose: returns at once, doesn't wait
  preloadWait: (name) => preloadSet(name),         // returns the promise, so the chain waits for it
  unload:      (name) => unloadSet(name),

  // ---- Sound ----
  bgm:     (file) => {
    bgmPlayer.src = `${PROJECT.paths.bgm}${file}`;
    bgmPlayer.loop = true;
    bgmPlayer.play().catch(err => console.warn('BGM failed:', err));
  },
  bgmStop: () => bgmPlayer.pause(),
  sfx: (file, pan, vol) => { playClip(`${PROJECT.paths.sfx}${file}`, 'sfx', pan, relVolume(vol)); },
  say: (file, pan, vol) => {
	  stopVoice();
	  currentVoice = playClip(`${PROJECT.paths.voice}${file}`, 'voice', pan, relVolume(vol));
	},
};

// Generated character events (from PROJECT.characters)
SPRITE_IDS.forEach(id => {
  const ch  = PROJECT.characters[id];
  const Cap = id[0].toUpperCase() + id.slice(1);

  // expressions: !adiaSmile -> adiaFace layer shows adiaFaceSmile.webp
  (ch.faces || []).forEach(expr => {
    eventMap[id + expr] = () => setFace(id + 'Face', `${id}Face${expr}.webp`);
  });

  // outfits: !adiaDressed
  Object.entries(ch.outfits || {}).forEach(([name, outfit]) => {
    eventMap[id + name] = () => {
      (outfit.show || []).forEach(layer => divViz(layer, 'block'));
      Object.entries(outfit.images || {}).forEach(([layer, file]) => setFace(layer, file));
    };
  });
});

eventMap.hideAllChars = () => SPRITE_IDS.forEach(id => divViz(id, 'none'));

// Short names from PROJECT.aliases.events
Object.entries(PROJECT.aliases.events || {}).forEach(([name, shorts]) => {
  if (!eventMap[name]) { console.warn(`PROJECT.aliases.events: there is no event called "${name}"`); return; }
  [].concat(shorts).forEach(short => {
    if (eventMap[short]) console.warn(`PROJECT.aliases.events: "${short}" is already an event name`);
    else eventMap[short] = eventMap[name];
  });
});

// Event names are matched without regard to capital letters: lower case name -> real name.
const eventLookup = {};
Object.keys(eventMap).forEach(name => {
  const lower = name.toLowerCase();
  if (eventLookup[lower] && eventLookup[lower] !== name) console.warn(`Events "${eventLookup[lower]}" and "${name}" differ only by capitals; the second wins`);
  eventLookup[lower] = name;
});
const getEvent = name => eventMap[name] || eventMap[eventLookup[String(name).toLowerCase()]];


// =====================================================================
//  6. EVENT CHAINING
// =====================================================================

// Runs "a,b(1,2),delay(500),c" in order. Async events (fades) are awaited.
// busy is a counter so overlapping chains don't unlock clicks early.
async function runEvents(eventNames) {
  busy++;
  try {
    const parts = smartSplit(eventNames).filter(Boolean);

    for (const part of parts) {
      // delay(1000)
      const delayMatch = part.match(/^delay\((\d+)\)$/);
      if (delayMatch) {
        await delay(parseInt(delayMatch[1]));
        continue;
      }

      // name(arg1,arg2). Blank slots are kept so fadeOut(,white) works.
      const callMatch = part.match(/^(\w+)\((.*)\)$/s);   // greedy: brackets inside the call (an if) are fine
      if (callMatch) {
        const [, fn, argsRaw] = callMatch;
        const args = argsRaw.trim() === '' ? [] : smartSplit(argsRaw);
        const handler = getEvent(fn);
        if (handler) {
          const result = handler(...args);
          if (result instanceof Promise) await result;
        } else {
          console.warn(`Unknown event: ${fn}`);
        }
        continue;
      }

      // plain name
      const handler = getEvent(part);
      if (handler) {
        const result = handler();
        if (result instanceof Promise) await result;
      } else {
        console.warn(`Unknown event: ${part}`);
      }
    }
  } finally {
    busy--;
  }
}


// =====================================================================
//  7. STORY ENGINE
// =====================================================================

// silent: true shows the line without firing its event (used when loading a save,
// because the saved snapshot already contains the event's result).
function displayStory({ silent = false } = {}) {
  const currentStory = storyData[currentIndex];
  if (!currentStory) return;
  stopVoice();
  autoDelayOnce = null;

  storyElement.innerHTML = currentStory.text;

  // Speaker box
	const speakerKey = currentStory.speaker || null;

	const characterTrait = characterTraits[speakerKey] || {};
	const { color, displayName } = characterTrait;

	speaker.style.display = displayName ? 'block' : 'none';
	speaker.style.color = color || 'black';
	speaker.innerHTML = displayName || '';
	storyElement.style.color = color || 'dimgray';  // MUST MATCH CSS, default text color

	syncCharacterDefaults(speakerKey);


  // Choices vs click-to-continue
  if (currentStory.choices.length > 1) {
    displayChoices(currentStory.choices);
    document.removeEventListener('click', handleContinue);
  } else {
    choicesElement.innerHTML = '';
    setTimeout(() => {
      document.addEventListener('click', handleContinue);
    }, 100);
  }

  if (!silent && currentStory.event) currentStory.event();
  scheduleAuto();
}

function displayChoices(choices) {
  choicesElement.innerHTML = '';
  choices.forEach((choice, index) => {
    const choiceElement = document.createElement('div');
    choiceElement.classList.add('choice');   // MUST MATCH CSS: .choice rule
    choiceElement.textContent = choice.label;
    choiceElement.addEventListener('click', () => handleChoice(index));
    choicesElement.appendChild(choiceElement);
  });
}

// Jump to a #label. Logs an error instead of silently freezing on a typo.
function jumpTo(label) {
  if (!(label in bookmarkIndexes)) {
    console.error(`Unknown scene label: "${label}"`);
    return false;
  }
  currentIndex = bookmarkIndexes[label];
  return true;
}

// ---------------------------------------------------------------------
//  IF: choosing a scene by a story variable
//
//    !if(adiaMeet>0 -> pool1 | morningMiss)     go to #pool1 if it is true, else #morningMiss
//    !if(adiaMeet>0 -> pool1 | continue)        else carry on with the current scene
//    !if(adiaMeet>0 -> pool1)                   the same: no "else" means continue
//    *Go to the pool -> !if(adiaMeet>0 -> pool1 | morningMiss)    in a choice
//
//  Use it as a line of its own, inline after a line's text, or in an event chain
//  (!fadeOut,if(...),fadeIn), or as the destination of a choice.
//
//  The condition is a story variable (from PROJECT.vars) and a comparison:
//    > < >= <= == !=   ("=" also means ==)       adiaMeet>0    grisMood<=-1    adiaMeet==1
//  The comparison can be written inside brackets, adiaMeet(>0), and the other side
//  can be another variable: adiaMood>grisMood. A variable alone is true when it is not 0.
//  Join conditions with & to need all of them: adiaMeet>0 & grisMeet>0
//  Capitals never matter. An unknown variable logs a warning and counts as false.
//
//  Either side can be another if, for chains of checks (and for "or"):
//    !if(adiaMeet>0 -> pool1 | if(grisMeet>0 -> pool1 | morningMiss))
//
//  "continue" means: on a line of its own, go on to the next line without a click; after a
//  line's text, stay on that line; in a choice, go on to the line after the choices.
//  A jump to a scene replaces the current line at once, so inline it is usually better
//  to put !if on a line of its own.
// ---------------------------------------------------------------------

// First place `token` appears outside any brackets, or -1.
function topLevelIndex(str, token) {
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '(') depth++;
    else if (str[i] === ')') depth--;
    else if (depth === 0 && str.startsWith(token, i)) return i;
  }
  return -1;
}

const IF_OPERATORS = '>=|<=|==|!=|>|<|=';
const IF_CALL_RE = /^!?if\((.*)\)$/is;

function findVar(name) {
  if (name in vars) return name;
  const lower = String(name).toLowerCase();
  return Object.keys(vars).find(k => k.toLowerCase() === lower);
}

// A number, or the value of a story variable. undefined if it is neither.
function ifValue(text) {
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(text)) return parseFloat(text);
  const key = findVar(text);
  if (key !== undefined) return vars[key];
  console.warn(`if: "${text}" is neither a number nor a story variable`);
  return undefined;
}

function testOneCondition(text) {
  text = text.trim();
  let m = text.match(new RegExp(`^(\\w+)\\s*\\(\\s*(${IF_OPERATORS})\\s*(-?\\w+\\.?\\w*)\\s*\\)$`))     // adiaMeet(>1)
       || text.match(new RegExp(`^(\\w+)\\s*(${IF_OPERATORS})\\s*(-?\\w+\\.?\\w*)$`));                     // adiaMeet>1
  if (!m) {
    if (/^\w+$/.test(text)) {                                   // a variable alone
      const v = ifValue(text);
      return v !== undefined && v !== 0;
    }
    console.warn(`if: can't read the condition "${text}" (write it like adiaMeet>0)`);
    return false;
  }
  const left = ifValue(m[1]);
  const right = ifValue(m[3]);
  if (left === undefined || right === undefined) return false;
  switch (m[2]) {
    case '>':  return left > right;
    case '<':  return left < right;
    case '>=': return left >= right;
    case '<=': return left <= right;
    case '!=': return left !== right;
    default:   return left === right;                              // == and =
  }
}

const testCondition = text => text.split(/&&?/).every(testOneCondition);

// "then" or "else" side of an if: a label, "continue" (null), or another if.
function ifTarget(text) {
  text = text.trim();
  if (!text || text.toLowerCase() === 'continue') return null;
  const nested = text.match(IF_CALL_RE);
  return nested ? evalIf(nested[1]) : text;
}

// body = what is inside if( ... ). Returns the label to go to, or null for "continue".
function evalIf(body) {
  const arrow = topLevelIndex(body, '->');
  if (arrow < 0) {
    console.warn(`if: needs "condition -> scene | otherScene", got "${body}"`);
    return null;
  }
  const rest = body.slice(arrow + 2);
  const bar = topLevelIndex(rest, '|');
  const thenSide = bar < 0 ? rest : rest.slice(0, bar);
  const elseSide = bar < 0 ? '' : rest.slice(bar + 1);
  return ifTarget(testCondition(body.slice(0, arrow)) ? thenSide : elseSide);
}

// A choice's destination is a label or an if. Returns a label, or null for "continue".
function resolveDestination(destination) {
  const m = destination.trim().match(IF_CALL_RE);
  return m ? evalIf(m[1]) : destination.trim();
}

// Go to a label, or (null) on to the line after the current one, and show it.
function goToDestination(label) {
  if (label === null) { currentIndex++; displayStory(); }
  else if (jumpTo(label)) displayStory();
}

// The !if event.
function ifEvent(body) {
  const label = evalIf(body || '');
  if (label !== null) { if (jumpTo(label)) displayStory(); return; }
  const line = storyData[currentIndex];
  if (line && !line.text && line.choices.length === 0) { currentIndex++; displayStory(); }   // an empty line: just move on
}

function handleChoice(index) {
  goToDestination(resolveDestination(storyData[currentIndex].choices[index].destination));
}

// MUST MATCH HTML: <div id="optionsModal">
const isModalOpen = () =>
  document.getElementById('optionsModal').style.display === 'block';

// Move to the next line (or a single choice's destination). Never picks
// between multiple choices.
function advance() {
  const s = storyData[currentIndex];
  if (!s || s.choices.length > 1) return;
  if (s.choices.length === 1) goToDestination(resolveDestination(s.choices[0].destination));
  else { currentIndex++; displayStory(); }
}

function handleContinue() {
  if (busy || isModalOpen()) return;
  advance();
}


// =====================================================================
//  8. AUTO MODE
// =====================================================================
function scheduleAuto() {
  clearTimeout(autoTimer);
  autoTimer = null;
  if (!autoOn) return;
  const s = storyData[currentIndex];
  if (!s || s.choices.length > 1) return;                       // stops itself at choices
  const wait = s.text ? (autoDelayOnce ?? autoDelay) : 0;       // blank directive lines pass straight through
  autoTimer = setTimeout(autoTick, wait);
}

function autoTick() {
  if (busy || isModalOpen()) {      // chain running or options open: check again shortly
    autoTimer = setTimeout(autoTick, 100);
    return;
  }
  advance();
}

function setAuto(on) {
  autoOn = on;
  document.getElementById('autoButton').classList.toggle('on', on);   // MUST MATCH HTML: <button id="autoButton"> and CSS: #autoButton.on
  scheduleAuto();
}

// MUST MATCH HTML: <button id="autoButton" onclick="toggleAuto(event)">
function toggleAuto(e) {
  if (e) e.stopPropagation();       // don't let the button click also advance the story
  setAuto(!autoOn);
}


// =====================================================================
//  9. SAVE / LOAD
//  Each save is one JSON string in localStorage: PROJECT.id + '.save.' + id
//  (id = creation timestamp; the player-facing name is the "title" field inside)
// =====================================================================

// Records the inline style of every tracked element (position, filters... all live there).
function snapshot() {
  const els = {};
  TRACKED.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    els[id] = { style: el.getAttribute('style') || '' };
  });
  return els;
}

function restoreSnapshot(els) {
  for (const id in els) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.setAttribute('style', els[id].style);
    el.style.transition = 'none';
    void el.offsetWidth;            // force the change to apply instantly
    el.style.transition = '';
  }
}

// Nearest preceding #label plus an offset. Survives edits elsewhere in the
// story better than a raw array index.
function positionAt(index) {
  let i = index;
  while (i > 0 && !storyData[i].mark) i--;
  return { label: storyData[i].mark || null, offset: index - i };
}
const positionInfo = () => positionAt(currentIndex);

// The reverse of positionAt: back to an index (falls back to the raw index if the label is gone).
function indexFromPosition(pos, fallback) {
  return (pos && pos.label in bookmarkIndexes) ? bookmarkIndexes[pos.label] + pos.offset : fallback;
}

// Saves the current state under a player-chosen title. Returns the new save's
// id, or null if it couldn't save (a chain is running, or storage is blocked/full).
function saveGame(title) {
  if (!gameStarted) return null;    // nothing to save on the title screen
  if (busy) return null;            // a mid-fade snapshot would be half-finished
  const id = String(Date.now());
  const line = storyData[currentIndex];
  try {
    localStorage.setItem(SAVE_PREFIX + id, JSON.stringify({
      v: 2,                         // save format version
      title: title || 'Untitled',
      time: Date.now(),
      index: currentIndex,
      pos: positionInfo(),
      preview: (line.text || '').replace(/<[^>]*>/g, ' ').slice(0, 60),
      vars: { ...vars },
    lights: lightsState(),          // active lights, so a load can bring them back
    anims: animsState(),            // running to() animations (loops...), started again by a load
    hotspots: hotspotsState(),      // clickable areas
    ret: returnState(),             // the line a hotspot scene will return to, if one is playing
    sets: [...loadedSets.keys()],   // preload sets that were loaded, so a load can restore them
      els: snapshot(),
      bgm: bgmPlayer.getAttribute('src') || '',
      bgmPlaying: !bgmPlayer.paused,
    }));
  } catch (err) {
    console.error('Save failed:', err);
    return null;
  }
  return id;
}

function loadGame(id) {
  if (busy || !scenesReady) return false;
  const raw = localStorage.getItem(SAVE_PREFIX + id);
  if (!raw) return false;
  let d;
  try { d = JSON.parse(raw); } catch (err) { console.error('Unreadable save:', id); return false; }

  currentIndex = (d.pos && d.pos.label in bookmarkIndexes)
    ? bookmarkIndexes[d.pos.label] + d.pos.offset
    : d.index;
  Object.assign(vars, d.vars);
  restoreHotspots(d.hotspots, d.ret);   // older saves have none: that clears them
  if (d.sets) restorePreloadSets(d.sets);   // older saves have no "sets": leave preloading alone

  stopVoice();
  fxCancelAll();                    // animations still running belong to the old state
  activeSpeakerKey = undefined;  //for speaker animations
  displayStory({ silent: true });   // shows the line and choices without firing its event
  if (d.lights) restoreLights(d.lights);   // older saves have no "lights": leave them alone
  restoreSnapshot(d.els);           // after displayStory so saved text size/color win
  if (d.anims) restoreAnims(d.anims);   // after elements and lights are back; older saves have none

  if (d.bgm) {
    bgmPlayer.src = d.bgm;
    if (d.bgmPlaying) bgmPlayer.play().catch(() => {});
  } else {
    bgmPlayer.pause();
  }
  if (!gameStarted) { gameStarted = true; hideTitleScreen(true); }   // loaded straight from the title screen
  closeModal();
  return true;
}

function deleteSave(id) {
  localStorage.removeItem(SAVE_PREFIX + id);
}

// All saves for this project, newest first.
function listSaves() {
  const saves = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(SAVE_PREFIX)) continue;
    try {
      const d = JSON.parse(localStorage.getItem(key));
      saves.push({
        id: key.slice(SAVE_PREFIX.length),
        title: d.title || 'Untitled',
        time: d.time || 0,
        preview: d.preview || '',
      });
    } catch (err) {
      console.warn('Skipping unreadable save:', key);
    }
  }
  return saves.sort((a, b) => b.time - a.time);
}

// Default title: "Save N" where N = number of existing saves + 1.
// If that exact title is already taken (e.g. after deleting an earlier save),
// N goes up until it's free, so two saves never get the same default name.
function nextSaveTitle() {
  const saves = listSaves();
  const taken = new Set(saves.map(s => s.title));
  let n = saves.length + 1;
  while (taken.has(`Save ${n}`)) n++;
  return `Save ${n}`;
}

// ---------------------------------------------------------------------
//  Save menu (a second pane inside the options modal)
//  MUST MATCH HTML: two panes inside #optionsModal: #optionsMain and #savePane.
//    Inside #savePane: #saveTitle (text input), #saveMessage, #saveList,
//    #loadBtn, #deleteBtn. The buttons call showPane('main' | 'saves'),
//    doSave(), doLoad(), doDelete().
//  MUST MATCH CSS: .saveItem, .saveItem.selected, .saveItemTitle,
//    .saveItemMeta, .saveEmpty, #saveList (fixed height + overflow-y: auto
//    is what makes the list scroll).
// ---------------------------------------------------------------------
let selectedSave = null;

function showPane(name) {
  document.getElementById('optionsMain').style.display = name === 'main'  ? 'block' : 'none';
  document.getElementById('savePane').style.display    = name === 'saves' ? 'block' : 'none';
  if (name === 'saves') {
    selectedSave = null;
    document.getElementById('saveTitle').value = nextSaveTitle();
    setSaveMessage('');
    renderSaveList();
  }
}

function setSaveMessage(text) {
  document.getElementById('saveMessage').textContent = text;
}

function updateSaveButtons() {
  document.getElementById('loadBtn').disabled   = !selectedSave;
  document.getElementById('deleteBtn').disabled = !selectedSave;
}

function selectSave(id) {
  selectedSave = id;
  document.querySelectorAll('#saveList .saveItem').forEach(el => {
    el.classList.toggle('selected', el.dataset.id === id);   // toggles in place so the list keeps its scroll position
  });
  updateSaveButtons();
}

function renderSaveList() {
  const list = document.getElementById('saveList');
  list.innerHTML = '';
  const saves = listSaves();

  if (!saves.length) {
    const empty = document.createElement('div');
    empty.className = 'saveEmpty';
    empty.textContent = 'No saves yet.';
    list.appendChild(empty);
  }

  saves.forEach(s => {
    const row = document.createElement('div');
    row.className = 'saveItem' + (s.id === selectedSave ? ' selected' : '');
    row.dataset.id = s.id;

    const title = document.createElement('div');
    title.className = 'saveItemTitle';
    title.textContent = s.title;                 // textContent, so titles can't inject HTML

    const meta = document.createElement('div');
    meta.className = 'saveItemMeta';
    meta.textContent = new Date(s.time).toLocaleString() + (s.preview ? '  |  ' + s.preview : '');

    row.append(title, meta);
    row.addEventListener('click', () => selectSave(s.id));
    list.appendChild(row);
  });

  updateSaveButtons();
}

function doSave() {
  if (!gameStarted) { setSaveMessage('Start the game before saving.'); return; }
  if (busy) { setSaveMessage('Please wait for the current action to finish.'); return; }
  const input = document.getElementById('saveTitle');
  const title = input.value.trim() || nextSaveTitle();
  const id = saveGame(title);
  if (!id) { setSaveMessage('Could not save (browser storage may be full or blocked).'); return; }
  selectedSave = id;
  setSaveMessage(`Saved "${title}".`);
  input.value = nextSaveTitle();
  renderSaveList();
}

function doLoad() {
  if (!selectedSave) return;
  if (busy) { setSaveMessage('Please wait for the current action to finish.'); return; }
  if (!loadGame(selectedSave)) setSaveMessage('Could not load that save.');   // on success loadGame closes the modal
}

function doDelete() {
  if (!selectedSave) return;
  const save = listSaves().find(s => s.id === selectedSave);
  if (!confirm(`Delete "${save ? save.title : 'this save'}"?`)) return;
  deleteSave(selectedSave);
  selectedSave = null;
  setSaveMessage('Save deleted.');
  renderSaveList();
}


// =====================================================================
//  10. SCENE PARSER + LOADER
//  Scene file syntax:
//    #label                       bookmark for the next line
//    @speaker Text !event,chain   a dialogue line (speaker "none" = narration)
//    *Choice text -> label        a choice attached to the line above
//    *Choice text -> !if(...)     a choice that goes to a label or another depending on a variable (see IF)
//    !event,chain                 a line with no text that just runs events
// =====================================================================
async function loadSceneFile(name) {
  const res = await fetch(PROJECT.paths.scenes + name);
  if (!res.ok) {
    console.error(`Scene file not found: ${PROJECT.paths.scenes}${name}`);
    return [];
  }
  return parseSceneText(await res.text());
}

function parseSceneText(script) {
  const lines = script.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const scene = [];
  let currentMark = null;
  let currentObj = null;

  for (const line of lines) {
    if (line.startsWith('#')) {
      currentMark = line.slice(1).trim();
      continue;
    }

    if (line.startsWith('!')) {
      const [key, ...rest] = line.slice(1).split(/\s+/);
      const value = rest.join(' ');
      scene.push({
        mark: currentMark,
        speaker: null,
        text: '',
        choices: [],
        event: () => handleDirective(key, value),
      });
      currentMark = null;
      continue;
    }

    if (line.startsWith('@')) {
      const [speakerToken, ...textParts] = line.slice(1).split(' ');
      const speakerId = speakerToken.toLowerCase() === 'none' ? null : speakerToken;
      const textRaw = textParts.join(' ').trim();

      // Inline events: "Dialogue text !fadeIn,to(adia,x=10,t=1000)"
      // (the "!" must be preceded by a space, so avoid " !" inside dialogue)
      let event = () => {};
      let text = textRaw;
      const inlineMatch = textRaw.match(/(.*?)\s+!(.+)$/);
      if (inlineMatch) {
        text = inlineMatch[1].trim();
        const evChain = inlineMatch[2].trim();
        event = () => runEvents(evChain);
      }

      currentObj = { mark: currentMark, speaker: speakerId, text, choices: [], event };
      scene.push(currentObj);
      currentMark = null;
      continue;
    }

    if (line.startsWith('*')) {
      const body = line.slice(1);
      const arrow = body.indexOf('->');                      // the first one: an if may contain more
      const labelPart = arrow < 0 ? '' : body.slice(0, arrow);
      const destPart = arrow < 0 ? '' : body.slice(arrow + 2);
      if (currentObj && destPart.trim()) {
        currentObj.choices.push({ label: labelPart.trim(), destination: destPart.trim() });
      } else {
        console.warn(`Malformed choice line (needs "*Label -> destination"): ${line}`);
      }
      continue;
    }
  }

  return scene;
}

// A standalone "!" line: everything goes through the event system.
function handleDirective(key, value) {
  const full = value ? `${key} ${value}`.trim() : key;
  runEvents(full);
}

async function loadAllScenes() {
  const allScenes = await Promise.all(PROJECT.sceneFiles.map(loadSceneFile));
  allScenes.forEach(scene => storyData.push(...scene));

  storyData.forEach((entry, i) => {
    if (entry.mark) {
      if (entry.mark in bookmarkIndexes) {
        console.warn(`Duplicate scene label "${entry.mark}": the later one wins, so choices pointing to it may go to the wrong place.`);
      }
      bookmarkIndexes[entry.mark] = i;
    }
  });

  scenesReady = true;
  // The story itself starts from startGame() (the title screen's Start button).
  if (!PROJECT.titleScreen.enabled || !titleScreenEl) startGame();
}


// =====================================================================
//  11. AUDIO (3 channels: bgm, sfx, voice)
//  MUST MATCH HTML: the options modal sliders are
//    <input type="range" id="bgmVolume"   oninput="setVolume('bgm', this.value)">
//    <input type="range" id="sfxVolume"   oninput="setVolume('sfx', this.value)">
//    <input type="range" id="voiceVolume" oninput="setVolume('voice', this.value)">
//  Slider id = channel name + "Volume". Adding a channel means adding it to
//  `volumes` above and a matching slider in the HTML.
// =====================================================================
function setVolume(channel, value) {
  volumes[channel] = Number(value);
  if (channel === 'bgm') bgmPlayer.volume = volumes.bgm;
  if (channel === 'voice' && currentVoice) currentVoice.volume = volumes.voice;
  saveVolumeLevels();
}

// "40%" or 0.4 -> 0.4 of the player's volume. Blank or missing = 1 (full).
function relVolume(v) {
  if (v === undefined || v === '') return 1;
  const n = parseFloat(v);
  if (Number.isNaN(n)) { console.warn(`Volume "${v}" isn't a number`); return 1; }
  return Math.max(0, String(v).trim().endsWith('%') ? n / 100 : n);
}

// Plays a one-off clip on a channel. Overlapping sounds are fine.
// pan: -1 (left) to 1 (right).
function playClip(src, channel, pan = 0, rel = 1) {
  const el = new Audio(src);
  el.volume = Math.min(1, volumes[channel] * rel);
  pan = Number(pan) || 0;
  if (pan !== 0) {   // only route through Web Audio when panning
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const panner = audioCtx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    audioCtx.createMediaElementSource(el).connect(panner).connect(audioCtx.destination);
  }
  el.play().catch(err => console.warn('Audio failed:', src, err));
  return el;
}

function stopVoice() {
  if (currentVoice) { currentVoice.pause(); currentVoice = null; }
}

function saveVolumeLevels() {
  for (const ch in volumes) setCookie(`${PROJECT.id}_${ch}Volume`, volumes[ch], 365);
}

function loadVolumeLevels() {
  for (const ch in volumes) {
    const saved = getCookie(`${PROJECT.id}_${ch}Volume`);
    if (saved !== null) volumes[ch] = parseFloat(saved);
    const slider = document.getElementById(ch + 'Volume');   // MUST MATCH HTML: slider ids above
    if (slider) slider.value = volumes[ch];
  }
  bgmPlayer.volume = volumes.bgm;
}


// =====================================================================
//  12. OPTIONS MODAL + COOKIES
// =====================================================================

// MUST MATCH HTML: <div id="optionsModal" class="options" onclick="event.stopPropagation()">
// (the stopPropagation keeps clicks inside the modal from advancing the story;
//  CSS: .options is display:none until this sets it to block)
function openModal() {
  showPane('main');                 // always open on the volume/options pane
  document.getElementById('optionsModal').style.display = 'block';
}

function closeModal() {
  document.getElementById('optionsModal').style.display = 'none';
}

function setCookie(name, value, days) {
  const expires = new Date();
  expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
  document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
}

function getCookie(name) {
  const keyValue = document.cookie.match(`(^|;) ?${name}=([^;]*)(;|$)`);
  return keyValue ? keyValue[2] : null;
}


// =====================================================================
//  13. ANIMATION: to()
//  One event changes, or smoothly animates, anything that has an id: a character,
//  one of its layers, #background, #story, or a light made with light() (see the
//  LIGHTS section). It replaces separate move / flip / filter / lightTo events.
//
//    !to(target, x=, y=, r=, s=, flip=, o=, br=, ..., t=0, e=ease-in-out, loop, alt, w, reset)
//
//  Examples:
//    !to(gris, x=30, t=800)                  slide Gris right by 30% of her own width
//    !to(gris, r=4, t=300, loop, alt)        sway back and forth forever
//    !to(adia, br=0.5, sat=0.4, t=600)       shade her (without t it is instant)
//    !to(adia, reset=filter, t=600)          fade the shade away again
//    !to(adiaFace, flip)                     mirror her face; do it again to mirror back
//    !to(redLight, o=0.05, t=450, loop, alt) pulse a light
//
//  Anything you don't mention keeps its current value, so changes build up across events.
//
//  Option spellings come from PROJECT.aliases.options (edit them there). The defaults:
//    t time   e ease   w wait   alt alternate   r rot   s scale   o opacity   sz size
//    c color   bl blend   br brightness   con contrast   sat saturate   gray grayscale   inv invert
//  Only the short spelling is accepted; writing "time=" logs a hint. Capitals never matter,
//  in option names, event names, element ids or light names.
//
//  Values for any element:
//    x, y        move, in % of the element's own width / height, from where the CSS puts it
//    r           rotation in degrees
//    s           scale: 1 = normal, 1.5 or 150% = bigger
//    flip        flip or flip=h mirrors left-to-right, flip=v turns it upside down, flip=hv both.
//                Each use swaps that direction (mirror, then mirror back). flip=0 clears both.
//    o           opacity, 0 to 1 (or a percentage)
//    br, con, sat      brightness, contrast, saturate: 1 = normal, 0.5 = half; 50% works too
//    gray, sepia, inv  grayscale, sepia, invert: 0 = none, 1 = full
//    hue         rotates the colors, in degrees
//    blur        in pixels
//  Values for a light (a different set: x and y are absolute here, see LIGHTS):
//    x, y, sz, o
//
//  Timing (all optional):
//    t           in milliseconds. Without it the change is instant. (loop with no t = 1000)
//    e           linear, ease, ease-in, ease-out, ease-in-out (default)
//    loop        repeat forever; loop=3 repeats 3 times
//    alt         every other repeat runs backwards (a flash becomes a pulse)
//    w           make the event chain wait until it finishes (ignored on endless loops)
//    reset       put values back to normal instead of leaving them. Bare "reset" = everything
//                on the element; reset=filter, reset=pos (x,y), reset=rot, reset=scale (scale
//                and flips) or reset=opacity = only that part. Anything else you mention in
//                the same event is applied after the reset.
//
//  Things that animate together are in a "part": position (x,y), rot, scale (scale and flips),
//  opacity, and the filters. Each part runs its own animation, so a loop on r keeps
//  going while you slide x. A new to() touching a part replaces that part's running animation,
//  continuing from wherever it had got to.
//
//  Everything is stored in the element's inline style (using the CSS properties translate,
//  rotate, scale, opacity and filter), so saves remember it for every element saves already
//  track (every character and layer, #background, #story, #colorFade and anything in
//  PROJECT.extraTracked). Other elements still animate but aren't saved. A running animation
//  is saved too, and starts again from its beginning when the save is loaded.
//
//  A filter set with to() replaces any filter written in your CSS for that element, and a
//  filter on a character also filters any lights placed inside it with on=.
// =====================================================================

const FILTER_FUNCS = [   // fixed order, so two filter lists always interpolate smoothly
  { key: 'brightness', css: 'brightness', unit: '',    identity: 1, ratio: true },
  { key: 'contrast',   css: 'contrast',   unit: '',    identity: 1, ratio: true },
  { key: 'saturate',   css: 'saturate',   unit: '',    identity: 1, ratio: true },
  { key: 'grayscale',  css: 'grayscale',  unit: '',    identity: 0, ratio: true },
  { key: 'sepia',      css: 'sepia',      unit: '',    identity: 0, ratio: true },
  { key: 'hue',        css: 'hue-rotate', unit: 'deg', identity: 0 },
  { key: 'invert',     css: 'invert',     unit: '',    identity: 0, ratio: true },
  { key: 'blur',       css: 'blur',       unit: 'px',  identity: 0 },
];

// The parts of an element that can be animated independently. css = the CSS property
// each one is stored in; defaults = the "normal" value of every key in the part.
const ELEMENT_GROUPS = {
  pos:     { css: 'translate', defaults: { x: 0, y: 0 } },
  rot:     { css: 'rotate',    defaults: { rot: 0 } },
  scale:   { css: 'scale',     defaults: { scale: 1, flip: 1, flipv: 1 } },   // flip = horizontal mirror, flipv = vertical
  opacity: { css: 'opacity',   defaults: { opacity: 1 } },
  filter:  { css: 'filter',    defaults: Object.fromEntries(FILTER_FUNCS.map(f => [f.key, f.identity])) },
};
const ELEMENT_KEY_GROUP = {};   // 'brightness' -> 'filter', 'x' -> 'pos', ...
Object.entries(ELEMENT_GROUPS).forEach(([g, def]) => Object.keys(def.defaults).forEach(k => { ELEMENT_KEY_GROUP[k] = g; }));

const LIGHT_KEYS = ['x', 'y', 'size', 'opacity'];
const RATIO_KEYS = new Set([...FILTER_FUNCS.filter(f => f.ratio).map(f => f.key), 'scale', 'opacity']);   // accept "50%"
const TIMING_KEYS = new Set(['time', 'ease', 'loop', 'alternate', 'wait', 'reset']);
const TO_OPTION_KEYS = new Set([...Object.keys(ELEMENT_KEY_GROUP), 'size', ...TIMING_KEYS]);
TO_OPTION_KEYS.delete('flipv');   // vertical flip is written flip=v, not as its own option

const NUMBER_RE = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const round4 = n => Math.round(n * 10000) / 10000;

// ---- reading and writing one part of an element's inline style ----

function filterString(values, all) {   // all = true lists every function (for animating)
  const parts = FILTER_FUNCS
    .map(f => ({ f, v: values[f.key] ?? f.identity }))
    .filter(({ f, v }) => all || v !== f.identity)
    .map(({ f, v }) => `${f.css}(${round4(v)}${f.unit})`);
  return parts.length ? parts.join(' ') : 'none';
}

function parseGroup(group, text) {
  const d = { ...ELEMENT_GROUPS[group].defaults };
  const nums = (text || '').match(NUMBER_RE)?.map(Number) ?? [];
  if (group === 'filter') {
    for (const m of (text || '').matchAll(/([a-z-]+)\(\s*(-?[\d.]+)/g)) {
      const f = FILTER_FUNCS.find(fn => fn.css === m[1]);
      if (f) d[f.key] = parseFloat(m[2]);
    }
  } else if (nums.length) {
    if (group === 'pos') { d.x = nums[0]; d.y = nums[1] ?? 0; }
    if (group === 'rot') d.rot = nums[0];
    if (group === 'opacity') d.opacity = nums[0];
    if (group === 'scale') {                       // "sx sy": a mirrored element has a negative sx
      const sx = nums[0], sy = nums[1] ?? nums[0];
      d.scale = sy !== 0 ? Math.abs(sy) : (Math.abs(sx) || 1);
      d.flip = sx / d.scale;                       // -1 = mirrored left-right
      d.flipv = sy / d.scale;                      // -1 = upside down
    }
  }
  Object.keys(d).forEach(k => { d[k] = round4(d[k]); });
  return d;
}

function formatGroup(group, v, all) {
  if (group === 'pos')     return `${round4(v.x)}% ${round4(v.y)}%`;
  if (group === 'rot')     return `${round4(v.rot)}deg`;
  if (group === 'scale')   return `${round4(v.scale * v.flip)} ${round4(v.scale * v.flipv)}`;
  if (group === 'opacity') return String(round4(v.opacity));
  return filterString(v, all);
}

function readGroup(el, group) {
  let text = el.style.getPropertyValue(ELEMENT_GROUPS[group].css);
  if (!text && group === 'opacity') text = getComputedStyle(el).opacity;   // a CSS-set opacity is the starting point
  return parseGroup(group, text);
}

// Normal values remove the inline property again (so the CSS rules apply), except opacity:
// an explicit opacity stays, because the CSS may have set it to something other than 1.
function writeGroup(el, group, v) {
  const { css, defaults } = ELEMENT_GROUPS[group];
  const normal = group !== 'opacity' && Object.keys(defaults).every(k => round4(v[k]) === defaults[k]);
  if (normal) el.style.removeProperty(css);
  else el.style.setProperty(css, formatGroup(group, v, false));
}

// ---- targets: what an animation is applied to ----
// Both kinds offer the same few operations, so the animator doesn't care which it has.

function elementTarget(el, id) {
  return {
    kind: 'el', key: id, node: el,
    read: g => readGroup(el, g),
    write: (g, v) => writeGroup(el, g, v),
    keyframe: (g, v) => ({ [ELEMENT_GROUPS[g].css]: formatGroup(g, v, true) }),
  };
}

function lightTarget(light) {
  return {
    kind: 'light', key: 'light:' + light.name, node: light.el,
    read: () => ({ x: light.props.x, y: light.props.y, size: light.props.size, opacity: light.props.opacity }),
    write: (g, v) => { Object.assign(light.props, v); paintLight(light); },
    keyframe: (g, v) => ({ left: v.x + '%', top: v.y + '%', width: v.size + '%', opacity: v.opacity }),
  };
}

function resolveTarget(id) {
  if (!id) return null;
  const light = findLight(id);
  if (light) return lightTarget(light);
  const el = findById(id);
  return el ? elementTarget(el, el.id) : null;
}

// Same as resolveTarget, for a key stored in a save ("adia" or "light:redLight").
function resolveSavedTarget(key) {
  if (key.startsWith('light:')) {
    const light = lights.get(key.slice(6));
    return light ? lightTarget(light) : null;
  }
  return resolveTarget(key);
}

// ---- the animator ----

// Every running animation: 'targetKey|part' -> { key, target, group, from, spec, animation }
const fxRunning = new Map();

// Stops an animation where it is and makes that spot the real, stored state.
function fxSettle(entry) {
  fxRunning.delete(entry.key);
  const { target, group, from, spec, animation } = entry;
  if (target.kind === 'light') {
    const p = animation.effect.getComputedTiming().progress ?? 0;   // easing and direction already applied
    const now = {};
    for (const k in from) now[k] = from[k] + (spec.to[k] - from[k]) * p;
    target.write(group, now);
  } else {
    try { animation.commitStyles(); } catch (e) { /* element not on screen: keep the start state */ }
    target.write(group, target.read(group));   // tidy what the browser wrote
  }
  animation.cancel();
}

function fxSettleTarget(targetKey) {
  [...fxRunning.values()].filter(e => e.target.key === targetKey).forEach(fxSettle);
}

// Throws a target's animations away (used when a light is removed).
function fxStopTarget(targetKey) {
  [...fxRunning.values()].filter(e => e.target.key === targetKey).forEach(e => {
    e.animation.cancel();
    fxRunning.delete(e.key);
  });
}

function fxCancelAll() {
  fxRunning.forEach(e => e.animation.cancel());
  fxRunning.clear();
}

function fxAnimate(target, group, from, to, timing) {
  const key = target.key + '|' + group;
  const spec = { to, time: timing.time, ease: timing.ease, loop: timing.loop, alternate: timing.alternate };
  const animation = target.node.animate([target.keyframe(group, from), target.keyframe(group, to)], {
    duration: Math.max(1, spec.time),
    easing: spec.ease,
    iterations: spec.loop,
    direction: spec.alternate ? 'alternate' : 'normal',
    fill: 'forwards',
  });
  const entry = { key, target, group, from, spec, animation };
  fxRunning.set(key, entry);
  animation.finished.then(() => {
    if (fxRunning.get(key) !== entry) return;
    // Finished (only possible for finite loops): the end state becomes the real state.
    fxRunning.delete(key);
    target.write(group, spec.alternate && spec.loop % 2 === 0 ? from : to);
    animation.cancel();
  }, () => {});                                // cancelled: nothing to do
  return animation;
}

// Sets one part to new values, instantly or over time. Returns the animation, or null if instant.
function fxStart(target, group, partial, timing) {
  const running = fxRunning.get(target.key + '|' + group);
  if (running) fxSettle(running);              // continue from wherever it had got to
  const from = target.read(group);
  const to = { ...from, ...partial };
  ['flip', 'flipv'].forEach(k => { if (to[k] === 'toggle') to[k] = from[k] < 0 ? 1 : -1; });
  if (timing.time <= 0) { target.write(group, to); return null; }
  return fxAnimate(target, group, from, to, timing);
}

// ---- the event ----

function fxValue(key, raw) {
  const n = parseFloat(raw);
  if (Number.isNaN(n)) {
    console.warn(`Option "${key}" needs a number, got "${raw}"`);
    return undefined;
  }
  return RATIO_KEYS.has(key) && String(raw).trim().endsWith('%') ? n / 100 : n;
}

function toFromEvent(args) {
  const { name: id, opts } = parseNamedArgs(args, TO_OPTION_KEYS, 'to');
  const target = resolveTarget(id);
  if (!target) { console.warn(`to: nothing called "${id}" (no light with that name, no element with that id)`); return; }
  if (target.kind === 'el' && !TRACKED.includes(target.key)) {
    console.warn(`to on "${id}" works, but saves won't remember it (add it to PROJECT.extraTracked)`);
  }

  const loop = parseLoop(opts.loop);
  const alternate = isFlag(opts.alternate);
  let time = Math.max(0, numArg(opts.time, 0, 'time'));
  if (time <= 0 && (loop !== 1 || alternate)) time = 1000;   // a loop needs a length
  if (opts.ease !== undefined && !EASES.has(opts.ease)) {
    console.warn(`Unknown ease "${opts.ease}"; use linear, ease, ease-in, ease-out or ease-in-out`);
  }
  const timing = { time, loop, alternate, ease: EASES.has(opts.ease) ? opts.ease : 'ease-in-out' };

  // Work out which parts change and to what.
  const partials = {};   // part -> { key: value }
  const addTo = (group, key, value) => { (partials[group] = partials[group] || {})[key] = value; };

  if (opts.reset !== undefined) {
    if (target.kind === 'light') {
      console.warn('to: "reset" does nothing on a light');
    } else {
      const which = opts.reset === true || opts.reset === 'true' || opts.reset === 'all' ? Object.keys(ELEMENT_GROUPS) : [opts.reset];
      which.forEach(g => {
        if (ELEMENT_GROUPS[g]) partials[g] = { ...ELEMENT_GROUPS[g].defaults };
        else console.warn(`to: reset=${g} isn't a part; use filter, pos, rot, scale or opacity`);
      });
    }
  }

  Object.keys(opts).forEach(key => {
    if (TIMING_KEYS.has(key)) return;
    if (target.kind === 'light') {
      if (!LIGHT_KEYS.includes(key)) { console.warn(`to: a light can't animate "${OPTION_SHORT[key] || key}" (only x, y, sz and o)`); return; }
      const v = fxValue(key, opts[key]);
      if (v !== undefined) addTo('light', key, v);
    } else {
      if (key === 'flip') {                      // flip, flip=h, flip=v, flip=hv (each toggles) or flip=none
        const f = opts.flip === true ? 'h' : String(opts.flip);
        if (f === '0') { addTo('scale', 'flip', 1); addTo('scale', 'flipv', 1); }
        else if (/^[hv]+$/.test(f)) {
          if (f.includes('h')) addTo('scale', 'flip', 'toggle');
          if (f.includes('v')) addTo('scale', 'flipv', 'toggle');
        } else console.warn(`to: flip should be h, v, hv or 0, got "${f}"`);
        return;
      }
      if (!ELEMENT_KEY_GROUP[key]) { console.warn(`to: "${OPTION_SHORT[key] || key}" only works on lights`); return; }
      const v = fxValue(key, opts[key]);
      if (v !== undefined) addTo(ELEMENT_KEY_GROUP[key], key, v);
    }
  });

  const animations = Object.entries(partials)
    .map(([group, partial]) => fxStart(target, group, partial, timing))
    .filter(Boolean);

  if (isFlag(opts.wait)) {
    if (loop === Infinity) { console.warn('to: "wait" is ignored on an endless loop'); return; }
    if (animations.length) return Promise.all(animations.map(a => a.finished.then(() => {}, () => {})));
  }
}
 // Automatic character animation management
const characterSpeakStates = new Map();
const characterExitStates = new Map();

let activeSpeakerKey = null;
let characterDefaultsInitialized = false;


// Apply a character's declared default appearance immediately.
function applyCharacterDefaultState(id) {
  const defaults = PROJECT.characters[id]?.defaultState;
  if (!defaults) return;

  const target = resolveTarget(id);

  if (!target) {
    console.warn(`Character defaultState: no element called "${id}"`);
    return;
  }

  const groups = {};

  Object.entries(defaults).forEach(([key, raw]) => {
    const group = ELEMENT_KEY_GROUP[key];

    if (!group) {
      console.warn(
        `Character defaultState for "${id}": unknown property "${key}"`
      );
      return;
    }

    const value = fxValue(key, raw);

    if (value === undefined) return;

    if (!groups[group]) {
      groups[group] = target.read(group);
    }

    groups[group][key] = value;
  });

  Object.entries(groups).forEach(([group, values]) => {
    target.write(group, values);
  });
}


// Identify which animation groups a script controls.
function getCharacterAnimGroups(opts) {
  const groups = new Set();

  Object.keys(opts).forEach(key => {
    if (ELEMENT_KEY_GROUP[key]) {
      groups.add(ELEMENT_KEY_GROUP[key]);
    }
  });

  if (opts.reset !== undefined) {
    const reset = String(opts.reset);

    if (reset === 'all' || isFlag(opts.reset)) {
      Object.keys(ELEMENT_GROUPS).forEach(g => groups.add(g));
    } else if (ELEMENT_GROUPS[reset]) {
      groups.add(reset);
    }
  }

  return groups;
}


// Run a character animation script.
// Each script may contain one or more to() commands.

async function runCharacterAnimation(id, script, stateMap, state) {
  if (!script) return;

  for (const part of smartSplit(script)) {
    if (stateMap.get(id) !== state) return;

    const match = part.match(/^to\((.*)\)$/is);

    if (!match) {
      console.warn(
        `Character animation: only to() events are supported: ${part}`
      );
      continue;
    }

    const args = smartSplit(match[1]);
    const { name, opts } = parseNamedArgs(args, TO_OPTION_KEYS, 'to');

    // Resolve the actual animation target, not the speaker.
    const target = resolveTarget(name);

    if (!target) {
      console.warn(
        `Character animation for "${id}": no element called "${name}"`
      );
      continue;
    }

    // Remember every target and group controlled by this script.
    if (!state.targets.has(target.key)) {
      state.targets.set(target.key, {
        target,
        groups: new Set(),
      });
    }

    const targetState = state.targets.get(target.key);

    getCharacterAnimGroups(opts).forEach(group => {
      targetState.groups.add(group);
    });

    const result = toFromEvent(args);

    if (result instanceof Promise) await result;

    if (stateMap.get(id) !== state) return;
  }
}

// Cancel the animations belonging to a character animation script.
function cancelCharacterAnimation(id, state) {
  if (!state) return;

  state.targets.forEach(({ target, groups }) => {
    groups.forEach(group => {
      const key = target.key + '|' + group;
      const running = fxRunning.get(key);

      if (running) {
        running.animation.cancel();
        fxRunning.delete(key);
      }
    });
  });
}


// Apply all characters' default appearances once.
function initializeCharacterDefaults() {
  if (characterDefaultsInitialized) return;

  characterDefaultsInitialized = true;

  SPRITE_IDS.forEach(applyCharacterDefaultState);
}


// Start the speaking animation for a character.
function startCharacterSpeak(id) {
  const script = PROJECT.characters[id]?.speakAnim;
  if (!script) return;

  // Invalidate and cancel any unfinished exit animation.
  const exitState = characterExitStates.get(id);

  if (exitState) {
    characterExitStates.delete(id);
    cancelCharacterAnimation(id, exitState);
  }

const state = { targets: new Map() };

  characterSpeakStates.set(id, state);

  runCharacterAnimation(
    id,
    script,
    characterSpeakStates,
    state
  );
}


// Stop speaking and animate back to the default appearance.
function stopCharacterSpeak(id) {
  const speakState = characterSpeakStates.get(id);

  if (speakState) {
    characterSpeakStates.delete(id);
    cancelCharacterAnimation(id, speakState);
  }

  const script = PROJECT.characters[id]?.unspeakAnim;
  if (!script) return;

const state = { targets: new Map() };

  characterExitStates.set(id, state);

  runCharacterAnimation(
    id,
    script,
    characterExitStates,
    state
  );
}


// Keep the correct character speaking as the story advances.
function syncCharacterDefaults(speakerKey) {
  initializeCharacterDefaults();

  if (speakerKey === activeSpeakerKey) return;

  if (activeSpeakerKey) {
    stopCharacterSpeak(activeSpeakerKey);
  }

  activeSpeakerKey = speakerKey;

  if (speakerKey) {
    startCharacterSpeak(speakerKey);
  }
}


// Stop all automatic character animations and settle them
// at their current positions.
function stillCharacterDefaults() {
  [characterSpeakStates, characterExitStates].forEach(stateMap => {
    stateMap.forEach((state, id) => {
      cancelCharacterAnimation(id, state);
    });

    stateMap.clear();
  });
}


// ---- save / load ----
// JSON can't hold Infinity, so an endless loop is saved as 'inf'.
function animsState() {
  return [...fxRunning.values()].map(e => ({
    target: e.target.key,
    group: e.group,
    spec: { ...e.spec, to: { ...e.spec.to }, loop: e.spec.loop === Infinity ? 'inf' : e.spec.loop },
  }));
}

// Call after the elements and lights are back in their saved state.
function restoreAnims(list) {
  list.forEach(a => {
    const target = resolveSavedTarget(a.target);
    if (!target) return;
    const spec = { ...a.spec, loop: a.spec.loop === 'inf' ? Infinity : a.spec.loop };
    fxAnimate(target, a.group, target.read(a.group), spec.to, spec);
  });
}


// =====================================================================
//  14. LIGHTS
//  Soft radial-gradient lights drawn over the scene: police lights just out of
//  frame, a glow, a spotlight on a character. Each light has a name. Create it
//  here, then move, fade or pulse it with the ordinary to() event (above).
//
//    !light(name, mode=glow, sz=30, c=white, x=50, y=50, o=0.6, bl=screen, core=0, layer=front, on=)
//        Creates a light. Calling it again with the same name changes that light.
//    !to(name, x=, y=, sz=, o=, t=1000, e=, loop, alt, w)
//        Animates a light (see ANIMATION above).
//    !lightOff(name, t=0, w)           fades one light out and removes it
//    !lightsOff(t=0, w)                the same for every light (use at scene changes)
//    !fx(name)                         runs a preset chain from PROJECT.effects
//
//  Options are key=value pairs in any order, written with the short spellings from
//  PROJECT.aliases.options (sz size, c color, o opacity, bl blend, t time, w wait).
//    mode     glow (default) adds light. dim is an inverted spotlight: a clear spot that
//             fades into shade, with everything else in the area dimmed. Put it on a
//             character (on=adia) and only the character is dimmed, following her shape,
//             and the spot stays lit. Without on= it dims the whole screen (a vignette).
//             A dim light's defaults are c=black, bl=normal, sz=50, o=0.6,
//             where o is how dark the shade gets.
//    sz       diameter, in % of the width of the area the light sits in (for dim: the clear spot)
//    x, y     center of the light, in % of that area; below 0 or above 100 is off-screen.
//             (Unlike on other elements, these are absolute positions, not offsets.)
//    c        a color name or hex (#f00, #ff0000, #ff000080 for alpha). Not rgb() or
//             hsl(): their commas and brackets collide with the event syntax.
//    o        0 to 1
//    bl       any CSS blend mode: screen (default), overlay, soft-light, color-dodge,
//             lighten, multiply, plus-lighter ...
//    core     0 to 100: how much of the radius stays solid before it fades.
//             0 = soft glow, 70 = a defined spot. (dim: how much of the spot is fully clear.)
//    layer    front = over the characters (default), back = over the background but
//             behind the characters
//    on       id of an element (adia, gris, rossi). The light is placed inside it, so
//             x, y and size become % of that element and it follows the element when
//             it moves. Leave off for a light over the whole screen.
//
//  Only x, y, sz and o can be animated; c, bl, core and the rest are set
//  with light() (calling it again on an existing name changes them). Lights are saved with
//  the game, and a light that is mid-animation restarts that animation when the save is loaded.
//
//  MUST MATCH CSS: the screen-wide lights live in two layers made by this code,
//  with z-index 1 (back) and 10 (front). Back must sit above #background and
//  below the lowest sprite z-index in your CSS (2 today); front must sit above the
//  highest sprite z-index (4 today) and below #story-container (100). If you
//  change those CSS z-indexes, change LIGHT_Z below too.
// =====================================================================

const LIGHT_Z = { back: 1, front: 10 };
const LIGHT_DEFAULTS = { mode: 'glow', size: 30, color: 'white', x: 50, y: 50, opacity: 0.6, blend: 'screen', core: 0, layer: 'front', on: '' };
// A dim light starts from different defaults: black, ordinary blending, a bigger clear spot.
const DIM_DEFAULTS = { ...LIGHT_DEFAULTS, mode: 'dim', color: 'black', blend: 'normal', size: 50, opacity: 0.6 };
const LIGHT_OPTION_KEYS = new Set(Object.keys(LIGHT_DEFAULTS));
const LIGHT_OFF_KEYS = new Set(['time', 'wait']);
const BLEND_MODES = new Set(['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge',
  'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color',
  'luminosity', 'plus-lighter']);

const lights = new Map();   // name -> { name, props, el, root, observer, maskImages }

// A light by name, ignoring capital letters.
function findLight(name) {
  if (lights.has(name)) return lights.get(name);
  const lower = String(name).toLowerCase();
  for (const [key, light] of lights) if (key.toLowerCase() === lower) return light;
  return undefined;
}

const parseLightArgs = args => parseNamedArgs(args, LIGHT_OPTION_KEYS, 'light');

// Applies any given options over a base set of properties, with validation.
function lightProps(opts, base) {
  const p = { ...base };
  ['size', 'x', 'y', 'opacity', 'core'].forEach(k => {
    if (opts[k] !== undefined) p[k] = numArg(opts[k], base[k], k);
  });
  if (opts.color !== undefined) {
    if (typeof opts.color === 'string' && CSS.supports('color', opts.color)) p.color = opts.color;
    else console.warn(`Light color "${opts.color}" isn't valid; use a color name or hex like #ff0000`);
  }
  if (opts.blend !== undefined) {
    if (BLEND_MODES.has(opts.blend)) p.blend = opts.blend;
    else console.warn(`Unknown blend mode "${opts.blend}"`);
  }
  if (opts.mode !== undefined) {
    if (opts.mode === 'glow' || opts.mode === 'dim') p.mode = opts.mode;
    else console.warn(`Unknown light mode "${opts.mode}"; use glow or dim`);
  }
  if (opts.layer !== undefined) p.layer = opts.layer === 'back' ? 'back' : 'front';
  if (opts.on !== undefined) p.on = typeof opts.on === 'string' ? opts.on : '';
  return p;
}

function ensureLightLayer(layer) {
  const id = 'lights-' + layer;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    Object.assign(el.style, {
      position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
      overflow: 'hidden', pointerEvents: 'none', zIndex: String(LIGHT_Z[layer]),
    });
    document.body.appendChild(el);
  }
  return el;
}

function lightParent(p) {
  if (p.on) {
    const target = findById(p.on);
    if (target) return target;
    console.warn(`Light target "${p.on}" not found; putting the light on the screen instead.`);
  }
  return ensureLightLayer(p.layer);
}

// Writes a light's properties to its element.
function paintLight(light) {
  const p = light.props;
  const s = light.el.style;
  s.position = 'absolute';
  s.left = p.x + '%';
  s.top = p.y + '%';
  s.width = p.size + '%';
  s.aspectRatio = '1';
  s.translate = '-50% -50%';      // centers it on x, y (the separate translate property keeps transform free)
  s.opacity = p.opacity;
  s.mixBlendMode = p.blend;
  s.pointerEvents = 'none';
  if (p.mode === 'dim') {
    // A clear circle that fades to the color at its rim, plus a huge shadow of the same color
    // covering everything outside it. The wrapper clips that shadow to the target.
    s.borderRadius = '50%';
    s.background = `radial-gradient(closest-side, transparent ${p.core}%, ${p.color} 100%)`;
    s.boxShadow = `0 0 0 9999px ${p.color}`;
    // A thin ring tucked just inside the rim hides the hairline where the gradient and the
    // shadow meet (without it a faint light circle shows around the clear spot).
    s.outline = `3px solid ${p.color}`;
    s.outlineOffset = '-2px';
  } else {
    s.zIndex = p.on ? '50' : '0';   // inside a character: above its layers
    s.background = `radial-gradient(closest-side, ${p.color} ${p.core}%, transparent 100%)`;
  }
}

// ---- dim lights on a character: shaping the dimming like the sprite ----
// A dim light's wrapper is masked with every visible layer image of the character added
// together, so the dimming covers the sprite itself and not the empty space around it.
// MUST MATCH CSS: the sprite images are drawn with background-size: contain and
// background-position: center (the .base rule), and every layer fills the character's box.
// Masks need the page to be served over http (a local server is fine), not opened as a file.
function silhouetteImages(target) {
  const urls = [];
  const add = node => {
    const cs = getComputedStyle(node);
    if (cs.display !== 'none' && cs.backgroundImage !== 'none') urls.push(cs.backgroundImage);
  };
  add(target);
  [...target.children].forEach(child => {
    if (!child.classList.contains('light') && !child.classList.contains('lightWrap') && !child.classList.contains('hotspot')) add(child);
  });
  return urls.join(', ');
}

function watchSilhouette(light, target) {
  const s = light.root.style;
  s.maskSize = s.webkitMaskSize = 'contain';
  s.maskPosition = s.webkitMaskPosition = 'center';
  s.maskRepeat = s.webkitMaskRepeat = 'no-repeat';
  const sync = () => {
    const images = silhouetteImages(target);
    if (light.maskImages === images) return;
    light.maskImages = images;
    s.maskImage = s.webkitMaskImage = images || 'none';   // no images at all: dim the plain box
  };
  sync();
  // Face swaps and outfit changes edit the layers' styles, so keep the mask in step with them.
  light.observer = new MutationObserver(records => {
    if (records.some(r => !r.target.closest('.light, .lightWrap, .hotspot'))) sync();
  });
  light.observer.observe(target, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] });
}

// Takes a light's elements out of the page. (root = the element in the page; for a dim
// light that is the wrapper around the animated spot, otherwise the light element itself.)
function dropLightElements(light) {
  if (light.observer) light.observer.disconnect();
  light.root.remove();
}

function removeLightNow(name) {
  const old = lights.get(name);
  if (!old) return;
  fxStopTarget('light:' + name);
  dropLightElements(old);
  lights.delete(name);
}

function createLight(name, props) {
  removeLightNow(name);
  const el = document.createElement('div');
  el.className = 'light';
  el.dataset.light = name;
  const light = { name, props, el, root: el, observer: null, maskImages: null };
  const parent = lightParent(props);
  if (props.mode === 'dim') {
    // The clear spot lives in a wrapper that clips its huge shadow to the target's box.
    const wrap = document.createElement('div');
    wrap.className = 'lightWrap';
    Object.assign(wrap.style, {
      position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
      overflow: 'hidden', pointerEvents: 'none', zIndex: props.on ? '50' : '0',
    });
    wrap.appendChild(el);
    light.root = wrap;
    parent.appendChild(wrap);
    if (props.on) watchSilhouette(light, parent);   // on a character: shape the dimming like the sprite
  } else {
    parent.appendChild(el);
  }
  paintLight(light);
  lights.set(name, light);
  return light;
}

function fadeOutLight(light, time) {
  fxSettleTarget('light:' + light.name);
  lights.delete(light.name);
  const done = () => dropLightElements(light);
  if (time <= 0) { done(); return Promise.resolve(); }
  const fadeAnim = light.el.animate([{ opacity: light.props.opacity }, { opacity: 0 }], { duration: time, fill: 'forwards' });
  return fadeAnim.finished.then(done, done);
}

function clearLights() {
  lights.forEach(l => { fxStopTarget('light:' + l.name); dropLightElements(l); });
  lights.clear();
}

// ---- event handlers (wired up in the event map) ----

function createLightFromEvent(args) {
  const { name, opts } = parseLightArgs(args);
  if (!name) { console.warn('light() needs a name: light(myLight,sz=30,c=red,x=50,y=50)'); return; }
  const existing = findLight(name);
  if (existing) fxSettleTarget('light:' + existing.name);     // keep wherever a running animation had got to
  const fresh = opts.mode === 'dim' ? DIM_DEFAULTS : LIGHT_DEFAULTS;
  createLight(existing ? existing.name : name, lightProps(opts, existing ? existing.props : { ...fresh }));
}

function lightOffFromEvent(args) {
  const { name, opts } = parseNamedArgs(args, LIGHT_OFF_KEYS, 'lightOff');
  const light = findLight(name);
  if (!light) { console.warn(`lightOff: no light named "${name}"`); return; }
  const done = fadeOutLight(light, Math.max(0, numArg(opts.time, 0, 'time')));
  if (isFlag(opts.wait)) return done;
}

function lightsOffFromEvent(args) {
  const { opts } = parseNamedArgs(['', ...args], LIGHT_OFF_KEYS, 'lightsOff');   // no name here: every argument is an option
  const time = Math.max(0, numArg(opts.time, 0, 'time'));
  const done = Promise.all([...lights.values()].map(l => fadeOutLight(l, time)));
  if (isFlag(opts.wait)) return done;
}

// ---- save / load (running animations are saved separately, see animsState) ----

function lightsState() {
  return [...lights.values()].map(l => ({ name: l.name, props: { ...l.props } }));
}

function restoreLights(list) {
  clearLights();
  list.forEach(s => createLight(s.name, { ...LIGHT_DEFAULTS, ...s.props }));
}


// =====================================================================
//  15. HOTSPOTS
//  Invisible clickable areas. Clicking one interrupts the story, plays a scene you
//  wrote for it, and then puts back the line that was on screen, so the story carries
//  on exactly where it was. Any number of hotspots can exist at once.
//
//    !hotspot(name, label, x=50, y=50, wd=20, ht=20, on=, debug)   a rectangle
//    !hotspot(name, label, x=50, y=50, sz=12, on=, debug)          a circle (sz = diameter)
//    !hotspotOff(name)         removes one hotspot
//    !hotspotsOff              removes them all (use at scene changes)
//    !return                   ends a hotspot scene: puts back the interrupted line
//    !stay                     drops the return point, so the story goes on from here instead
//                              (put it after a line's text, not on a line of its own)
//
//  label is the #label of the scene to play when it is clicked. x and y are the center
//  of the hotspot and wd, ht and sz are sizes, all in % of the screen, so hotspots scale
//  with the window (a shape given sz is a circle, otherwise a rectangle).
//  on=adia puts it inside that element, so the % are of that element and it follows her around.
//  debug draws a dashed outline so you can see where it is while you place it.
//  Calling !hotspot again with the same name replaces that hotspot.
//
//  Writing a hotspot scene:
//    #vase
//    @none A cracked vase, older than the house itself.
//    @adia Careful with that!
//    !return
//  The "!return" goes on its own line. The player clicks past the last line and the
//  interrupted line comes back, with its choices if it had any. Without a !return (or a
//  choice) the scene would run on into whatever comes next in the file.
//
//  A choice in a hotspot scene can lead to a branch that also ends in !return. To have a
//  branch carry on with the story instead, put !stay on its first line, after the text
//  (@gris Fine, then. !stay), so the return point is dropped as that line appears.
//
//  While one hotspot scene is playing, other hotspots still work, but the return point stays
//  the line that was showing when the FIRST one was clicked.
//  Clicks on hotspots are ignored while an event chain is running (a fade, say), the same
//  way story clicks are, and while the options window is open.
//  The text color and size are put back too; anything else a hotspot scene changed
//  (a shown character, a background) stays changed.
//
//  Hotspots and the return point are saved with the game, so saving in the middle of a
//  hotspot scene works.
//
//  MUST MATCH CSS: screen-wide hotspots live in a layer made by this code with z-index 20
//  (HOTSPOT_Z): above the characters (4 today and the lights layers) and below
//  #story-container (100), so the text box is never covered by a hotspot.
// =====================================================================

const HOTSPOT_Z = 20;
const HOTSPOT_DEFAULTS = { x: 50, y: 50, width: 20, height: 20, size: null, on: '', debug: false };
const HOTSPOT_KEYS = new Set(['x', 'y', 'width', 'height', 'size', 'on', 'debug']);

const hotspots = new Map();   // name -> { id, label, props, el }
let returnPoint = null;       // { index, pos, storyStyle } of the line a hotspot interrupted, or null

function findHotspot(id) {
  if (hotspots.has(id)) return hotspots.get(id);
  const lower = String(id).toLowerCase();
  for (const [key, h] of hotspots) if (key.toLowerCase() === lower) return h;
  return undefined;
}

function ensureHotspotLayer() {
  let el = document.getElementById('hotspots-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'hotspots-layer';
    Object.assign(el.style, {
      position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh',
      overflow: 'hidden', pointerEvents: 'none', zIndex: String(HOTSPOT_Z),
    });
    document.body.appendChild(el);
  }
  return el;
}

function paintHotspot(h) {
  const p = h.props, s = h.el.style;
  s.position = 'absolute';
  s.left = p.x + '%';
  s.top = p.y + '%';
  s.translate = '-50% -50%';
  s.pointerEvents = 'auto';
  s.cursor = 'pointer';
  s.zIndex = p.on ? '60' : '0';              // inside a character: above its layers and lights
  if (p.size !== null) {                      // circle
    s.width = p.size + '%';
    s.height = '';
    s.aspectRatio = '1';
    s.borderRadius = '50%';
  } else {                                    // rectangle
    s.width = p.width + '%';
    s.height = p.height + '%';
    s.aspectRatio = '';
    s.borderRadius = '';
  }
  s.outline = p.debug ? '2px dashed #f0f' : '';
  s.background = p.debug ? 'rgba(255, 0, 255, 0.15)' : '';
}

function removeHotspot(id) {
  const h = findHotspot(id);
  if (!h) { console.warn(`hotspotOff: no hotspot named "${id}"`); return; }
  h.el.remove();
  hotspots.delete(h.id);
}

function clearHotspots() {
  hotspots.forEach(h => h.el.remove());
  hotspots.clear();
}

function createHotspot(id, label, props) {
  const old = hotspots.get(id);
  if (old) old.el.remove();
  const el = document.createElement('div');
  el.className = 'hotspot';
  el.dataset.hotspot = id;
  const h = { id, label, props, el };
  el.addEventListener('click', ev => hotspotClicked(h, ev));
  let parent = ensureHotspotLayer();
  if (props.on) {
    const target = findById(props.on);
    if (target) parent = target;
    else console.warn(`Hotspot target "${props.on}" not found; putting the hotspot on the screen instead.`);
  }
  parent.appendChild(el);
  paintHotspot(h);
  hotspots.set(id, h);
  return h;
}

function createHotspotFromEvent(args) {
  const id = (args[0] || '').trim();
  const label = (args[1] || '').trim();
  if (!id || id.includes('=') || !label || label.includes('=')) {
    console.warn('hotspot() needs a name and a scene label: hotspot(vase,vaseScene,x=30,y=60,sz=12)');
    return;
  }
  if (!(label in bookmarkIndexes)) console.warn(`hotspot "${id}": there is no scene labelled "${label}" (yet)`);
  const { opts } = parseNamedArgs([id, ...args.slice(2)], HOTSPOT_KEYS, 'hotspot');
  const existing = findHotspot(id);
  const props = { ...(existing ? existing.props : HOTSPOT_DEFAULTS) };
  ['x', 'y', 'width', 'height', 'size'].forEach(k => {
    if (opts[k] !== undefined) props[k] = numArg(opts[k], props[k], k);
  });
  // sz makes it a circle; wd or ht (without sz) makes it a rectangle again
  if (opts.size === undefined && (opts.width !== undefined || opts.height !== undefined)) props.size = null;
  if (opts.on !== undefined) props.on = typeof opts.on === 'string' ? opts.on : '';
  if (opts.debug !== undefined) props.debug = isFlag(opts.debug);
  createHotspot(existing ? existing.id : id, label, props);
}

function hotspotClicked(h, ev) {
  ev.stopPropagation();                       // the click must not also advance the story
  if (busy || !gameStarted || isModalOpen()) return;
  if (!(h.label in bookmarkIndexes)) { console.error(`Hotspot "${h.id}": unknown scene label "${h.label}"`); return; }
  if (!returnPoint) {                         // a second hotspot never moves the return point
    returnPoint = {
      index: currentIndex,
      pos: positionAt(currentIndex),
      storyStyle: storyElement.getAttribute('style') || '',
    };
  }
  jumpTo(h.label);
  displayStory();
}

// !return : put back the interrupted line (shown without firing its events again).
function returnFromHotspot() {
  if (!returnPoint) { console.warn('!return does nothing here: no hotspot scene is playing'); return; }
  const r = returnPoint;
  returnPoint = null;
  currentIndex = r.index;
  displayStory({ silent: true });
  storyElement.setAttribute('style', r.storyStyle);   // the text color and size from before
}

// ---- save / load ----
function hotspotsState() {
  return [...hotspots.values()].map(h => ({ id: h.id, label: h.label, props: { ...h.props } }));
}

function returnState() {
  return returnPoint ? { ...returnPoint } : null;
}

function restoreHotspots(list, ret) {
  clearHotspots();
  (list || []).forEach(h => createHotspot(h.id, h.label, { ...HOTSPOT_DEFAULTS, ...h.props }));
  returnPoint = ret
    ? { ...ret, index: indexFromPosition(ret.pos, ret.index) }
    : null;
}


// =====================================================================
//  16. PRELOADING
//  Warms the browser's cache for big files before a scene needs them, so
//  backgrounds and sprites don't pop in late. Images are fetched and decoded;
//  audio is buffered. Sets come from PROJECT.preload.sets.
//
//  About unloading: this releases the references the engine holds, which lets
//  the browser free the decoded image and audio memory when it chooses. It can't
//  force the browser to forget the downloaded file (the HTTP cache is the
//  browser's), and it never touches what is currently on screen, because the
//  page's own elements keep their own copy. Treat !unload as housekeeping and
//  !preload as the part that matters.
//
//  Preloaded files are never rewritten into other URLs, so save files keep
//  plain paths and work in any later session.
// =====================================================================

const IMAGE_EXT = new Set(['webp', 'png', 'jpg', 'jpeg', 'gif', 'avif', 'svg']);
const AUDIO_EXT = new Set(['mp3', 'ogg', 'opus', 'wav', 'm4a', 'aac', 'flac']);

// Starts loading one file and returns { obj, promise }. The promise always
// resolves (failures are logged), so one bad file can't block a whole set.
function createAsset(url) {
  const ext = url.split('?')[0].split('.').pop().toLowerCase();

  if (IMAGE_EXT.has(ext)) {
    const img = new Image();
    img.src = url;
    const promise = img.decode().catch(() => { console.warn('Preload failed:', url); });
    return { obj: img, promise };
  }

  if (AUDIO_EXT.has(ext)) {
    const audio = new Audio();
    audio.preload = 'auto';
    const promise = new Promise(resolve => {
      audio.addEventListener('canplaythrough', () => resolve(), { once: true });
      audio.addEventListener('error', () => { console.warn('Preload failed:', url); resolve(); }, { once: true });
    });
    audio.src = url;
    audio.load();
    return { obj: audio, promise };
  }

  console.warn('Preload skipped (unknown file type):', url);
  return { obj: null, promise: Promise.resolve() };
}

// Counts how many loaded sets use each file, so shared files survive one unload.
function acquireAsset(url) {
  let asset = assetCache.get(url);
  if (!asset) {
    asset = { ...createAsset(url), count: 0 };
    assetCache.set(url, asset);
  }
  asset.count++;
  return asset.promise;
}

function releaseAsset(url) {
  const asset = assetCache.get(url);
  if (!asset) return;
  if (--asset.count > 0) return;                // another loaded set still uses it
  if (asset.obj instanceof HTMLAudioElement) {
    asset.obj.pause();
    asset.obj.removeAttribute('src');
    asset.obj.load();                           // tells the browser to drop the buffered audio
  } else if (asset.obj) {
    asset.obj.src = '';
  }
  assetCache.delete(url);
}

// Loads every file in a set. Safe to call twice: the second call returns the
// same promise instead of loading again.
function preloadSet(name) {
  if (loadedSets.has(name)) return loadedSets.get(name).promise;

  const def = PROJECT.preload.sets[name];
  if (!def) {
    console.warn(`Unknown preload set: "${name}"`);
    return Promise.resolve();
  }

  const urls = [];
  for (const folder in def) {
    const base = PROJECT.paths[folder];
    if (base === undefined) {
      console.warn(`Preload set "${name}" uses an unknown folder key: "${folder}"`);
      continue;
    }
    def[folder].forEach(file => urls.push(base + file));
  }

  const promise = Promise.all(urls.map(acquireAsset)).then(() => {});
  loadedSets.set(name, { urls, promise });
  return promise;
}

function unloadSet(name) {
  const entry = loadedSets.get(name);
  if (!entry) return;
  entry.urls.forEach(releaseAsset);
  loadedSets.delete(name);
}

// After loading a save: make the loaded sets match what the save had.
function restorePreloadSets(names) {
  [...loadedSets.keys()].filter(n => !names.includes(n)).forEach(unloadSet);
  names.forEach(n => preloadSet(n));
}


// =====================================================================
//  17. TITLE SCREEN
//  Buttons in the HTML call titleStart() and titleOptions().
// =====================================================================

function setupTitleScreen() {
  const t = PROJECT.titleScreen;
  if (!t.enabled || !titleScreenEl) { hideTitleScreen(true); return; }

  if (t.bg) titleScreenEl.style.backgroundImage = `url("${PROJECT.paths.bg}${t.bg}")`;
  const heading = document.getElementById('titleHeading');   // MUST MATCH HTML: <h1 id="titleHeading">
  if (heading) heading.textContent = PROJECT.title;
  startTitleMusic();
}

// Browsers block audio until the player interacts with the page, so if the first
// attempt is refused, try again on the first click or key press.
function startTitleMusic() {
  const file = PROJECT.titleScreen.bgm;
  if (!file) return;
  bgmPlayer.src = `${PROJECT.paths.bgm}${file}`;
  bgmPlayer.loop = true;
  bgmPlayer.play().catch(() => {
    const retry = () => bgmPlayer.play().catch(() => {});
    document.addEventListener('pointerdown', retry, { once: true });
    document.addEventListener('keydown', retry, { once: true });
  });
}

function titleClickSfx() {
  const file = PROJECT.titleScreen.clickSfx;
  if (file) playClip(`${PROJECT.paths.sfx}${file}`, 'sfx');
}

function titleStart()   { titleClickSfx(); startGame(); }
function titleOptions() { titleClickSfx(); openModal(); }

function hideTitleScreen(instant) {
  if (!titleScreenEl) return;
  // The fade length comes from the config; CSS only needs the .hidden rule.
  titleScreenEl.style.transition = instant ? 'none' : `opacity ${PROJECT.titleScreen.fadeMs}ms`;
  titleScreenEl.classList.add('hidden');       // MUST MATCH CSS: #titleScreen.hidden { opacity: 0; pointer-events: none; }
  if (instant) titleScreenEl.style.display = 'none';
}

// Fades the title screen out (to black), then runs the first line of the story.
async function startGame() {
  if (gameStarted) return;
  gameStarted = true;                          // set first so a double-click can't start it twice
  await scenesLoaded;
  // The start set was kicked off at page load; this just waits for what's left of it
  // (never longer than maxWaitMs), while the title screen fades out.
  const ready = PROJECT.preload.startSet
    ? Promise.race([preloadSet(PROJECT.preload.startSet), delay(PROJECT.preload.maxWaitMs)])
    : Promise.resolve();
  if (PROJECT.titleScreen.stopMusicOnStart) {
    bgmPlayer.pause();
    bgmPlayer.removeAttribute('src');          // so saves don't remember the title track
    bgmPlayer.load();
  }
  const instant = !titleScreenEl || !PROJECT.titleScreen.enabled;
  hideTitleScreen(instant);
  if (!instant) {
    await delay(PROJECT.titleScreen.fadeMs);
    titleScreenEl.style.display = 'none';
  }
  await ready;
  currentIndex = 0;
  displayStory();
}


// =====================================================================
//  18. STARTUP
// =====================================================================
window.onload = function () {
  document.title = PROJECT.title;
  loadVolumeLevels();
  if (PROJECT.preload.startSet) preloadSet(PROJECT.preload.startSet);   // loads while the title screen shows
  setupTitleScreen();
  scenesLoaded = loadAllScenes();
};
