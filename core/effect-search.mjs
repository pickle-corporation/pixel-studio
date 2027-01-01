import { catalog } from './effects.mjs'

const aliases = {
  'arrow-shot': 'tir à l’arc|tir de flèche',
  'dash-strike': 'frappe éclair|attaque en ruée',
  'earth-stomp': 'piétinement terrestre',
  'fireball-throw': 'lancer de boule de feu',
  'ground-pound': 'attaque plongeante',
  'holy-smite': 'châtiment sacré',
  'ice-lance-throw': 'lancer de lance de glace',
  'lightning-call': 'appel de la foudre',
  'meteor-call': 'invocation de météore',
  'pistol-shots': 'tirs de pistolet',
  'rocket-launcher': 'lance roquettes',
  'sword-combo': 'combo à l’épée',
  brazier: 'brasero|brasier',
  campfire: 'feu de camp|camp fire',
  candle: 'bougie|chandelle',
  'fire-breath': 'souffle de feu|crache du feu',
  'fire-ring': 'anneau de feu|cercle de feu',
  'fire-tornado': 'tornade de feu',
  fireball: 'boule de feu|boules de feu|fire ball',
  'flame-pillar': 'pilier de flammes|colonne de feu',
  flamethrower: 'lance flammes',
  meteor: 'météore|météorite|pluie de météores|pluie de météorites|meteor shower',
  'spirit-flame': 'flamme spirituelle',
  torch: 'torche',
  'barrel-explosion': 'explosion de tonneau|tonneau explosif',
  'big-explosion': 'grosse explosion|explosion géante|huge explosion',
  'cartoon-pow': 'impact cartoon|onomatopée pow',
  'dirt-explosion': 'explosion de terre',
  'firework-burst': 'feu d’artifice|feux d’artifice|fireworks',
  'firework-rocket': 'fusée de feu d’artifice',
  nuke: 'explosion nucléaire|nuclear blast',
  'plasma-explosion': 'explosion de plasma',
  'small-explosion': 'petite explosion',
  'smoke-bomb': 'fumigène|bombe fumigène|bombe de fumée',
  bubbles: 'bulle|bulles d’air',
  drip: 'goutte à goutte|gouttes d’eau',
  fountain: 'fontaine',
  'rain-splash': 'éclaboussures de pluie',
  ripples: 'rides sur l’eau|ronds dans l’eau|ondes sur l’eau',
  splash: 'éclaboussure|gerbe d’eau',
  'water-jet': 'jet d’eau',
  'water-orb': 'orbe d’eau|sphère d’eau|bulle d’eau|bulles d’eau',
  waterfall: 'cascade|chute d’eau',
  'wave-crash': 'vague déferlante|vagues déferlantes|breaking waves',
  whirlpool: 'tourbillon d’eau',
  'blizzard-vortex': 'vortex de glace|vortex de neige',
  freeze: 'gel instantané',
  'frost-breath': 'souffle de givre|souffle glacé',
  'frost-nova': 'nova de givre|nova de glace|ice nova',
  'ice-crystal': 'cristal de glace|cristaux de glace',
  'ice-lance': 'lance de glace|lances de glace',
  'ice-shatter': 'éclats de glace|bris de glace',
  'ice-spikes': 'pics de glace|pointes de glace',
  'icicle-fall': 'chute de stalactites',
  'snowflake-burst': 'gerbe de flocons|explosion de flocons',
  'ball-lightning': 'foudre en boule|boule électrique',
  'chain-lightning': 'éclairs en chaîne|chaîne d’éclairs|foudre en chaîne',
  'charge-up': 'charge électrique',
  electrified: 'électrifié|électrisation',
  'lightning-strike': 'éclair|foudre|lightning|coup de foudre',
  'plasma-ball': 'boule de plasma',
  'spark-arc': 'arc électrique|arcs électriques',
  'storm-cloud': 'nuage d’orage|nuages d’orage',
  'tesla-coil': 'bobine tesla|bobine de tesla',
  thunderclap: 'coup de tonnerre',
  'zap-hit': 'impact électrique',
  'emp-blast': 'impulsion électromagnétique',
  'energy-core': 'cœur énergétique|noyau d’énergie',
  'force-field': 'champ de force',
  hologram: 'hologramme',
  'laser-grid': 'grille laser|barrière laser',
  'teleporter-pad': 'plateforme de téléportation|téléporteur',
  'tractor-beam': 'rayon tracteur',
  'warp-in': 'arrivée en téléportation',
  'warp-out': 'départ en téléportation',
  'claw-swipe': 'coup de griffe|coups de griffes|griffure',
  'dagger-flurry': 'rafale de dagues',
  'double-slash': 'double entaille|double coup d’épée',
  'hammer-smash': 'coup de marteau',
  'heavy-cleave': 'coup de hache',
  'scythe-reap': 'coup de faux',
  'spear-sweep': 'balayage de lance',
  'spin-slash': 'attaque tournoyante|frappe circulaire',
  'sword-slash': 'coup d’épée|coups d’épée|entaille',
  thrust: 'coup d’estoc|estoc',
  'whip-crack': 'coup de fouet',
  'blunt-hit': 'coup contondant',
  'bullet-impact': 'impact de balle',
  'crit-hit': 'coup critique|impact critique',
  'ground-slam': 'frappe au sol|choc au sol',
  'heavy-landing': 'atterrissage lourd|atterrissage brutal|hard landing',
  'hit-flash': 'flash d’impact',
  'hit-spark': 'étincelles à l’impact|étincelles d’impact|étincelles|sparks',
  'impact-frame': 'image d’impact',
  parry: 'parade',
  'shield-block': 'blocage au bouclier',
  arrow: 'flèche',
  'bullet-tracer': 'balle traçante|balles traçantes',
  cannonball: 'boulet de canon|tir de canon',
  'energy-disc': 'disque d’énergie',
  flare: 'fusée éclairante',
  'homing-missile': 'missile à tête chercheuse|missile guidé',
  'laser-bolt': 'tir laser|rayon laser',
  'magic-missile': 'projectile magique|missile magique',
  'muzzle-pistol': 'tir de pistolet',
  'muzzle-shotgun': 'tir de fusil à pompe',
  'muzzle-smg': 'rafale de mitraillette',
  'plasma-shot': 'tir de plasma|tir plasma',
  rocket: 'roquette',
  'coin-drop': 'pluie de pièces|chute de pièces',
  disintegrate: 'désintégration|désintègre',
  'dissolve-burn': 'combustion en cendres',
  'egg-hatch': 'éclosion',
  poof: 'pouf|nuage de fumée',
  'respawn-beam': 'rayon de réapparition',
  'shatter-death': 'mort en éclats',
  'soul-rise': 'âme qui s’élève',
  'spawn-portal': 'portail d’apparition',
  'summon-rise': 'invocation démoniaque',
  'arcane-beam': 'rayon arcanique|rayon magique',
  'arcane-missiles': 'missiles arcaniques|projectiles arcaniques',
  'arcane-orb': 'orbe arcanique|orbe magique',
  'blink-in': 'apparition instantanée',
  'blink-out': 'disparition instantanée',
  'magic-circle-cast': 'cercle magique|magic circle',
  'mana-burst': 'explosion de mana|nova de mana',
  portal: 'portail|portail magique',
  'rune-circle': 'cercle de runes|cercle runique|runic circle',
  'spell-charge': 'charge de sort|charge magique',
  'star-fall': 'pluie d’étoiles',
  'time-stop': 'arrêt du temps|temps arrêté',
  blessing: 'bénédiction',
  'divine-shield': 'bouclier divin|bouclier sacré',
  'feather-burst': 'gerbe de plumes|envolée de plumes|explosion de plumes|pluie de plumes',
  halo: 'auréole',
  heal: 'soin|guérison',
  'heal-aoe': 'anneau de soin|soin de zone',
  'holy-pillar': 'pilier de lumière|colonne de lumière',
  resurrection: 'résurrection',
  smite: 'châtiment',
  sunburst: 'éclat solaire',
  'black-hole': 'trou noir',
  curse: 'malédiction',
  'dark-explosion': 'explosion obscure',
  eclipse: 'éclipse',
  'grasping-hands': 'mains spectrales',
  'hex-sigil': 'sceau maudit',
  'life-steal': 'vol de vie',
  'necro-skulls': 'crânes spectraux',
  'shadow-flames': 'flammes sombres|flammes noires',
  'shadow-tendrils': 'tentacules d’ombre',
  'soul-drain': 'drain d’âme',
  'void-orb': 'orbe du vide',
  bleeding: 'saignement',
  burning: 'brûlure|en feu',
  charmed: 'charmé|ensorcelé',
  confused: 'confusion|confus',
  cursed: 'maudit',
  frozen: 'gelé|congelé',
  haste: 'hâte|traînée de vitesse|speed trail',
  petrified: 'pétrifié|pétrification',
  poisoned: 'empoisonné|empoisonnement',
  rage: 'furie',
  sleep: 'sommeil|endormi',
  slowed: 'ralenti|ralentissement',
  stunned: 'étourdi|étourdissement',
  'acid-splash': 'éclaboussure acide',
  boulder: 'rocher projeté',
  'earth-spike': 'pic de terre|pics de terre',
  'healing-bloom': 'floraison curative',
  'leaf-storm': 'tempête de feuilles|tourbillon de feuilles',
  'poison-cloud': 'nuage toxique|nuage de poison|gaz toxique|toxic cloud',
  quake: 'séisme|tremblement de terre|earthquake',
  'root-snare': 'racines enchevêtrées|entrave de racines',
  'spore-burst': 'nuage de spores|spores|gerbe de spores',
  thorns: 'épines|ronces',
  tornado: 'tornade',
  'toxic-puddle': 'flaque toxique',
  'vine-whip': 'fouet de lianes',
  aurora: 'aurore boréale|aurores boréales|aurora borealis',
  blizzard: 'tempête de neige|snowstorm',
  'cherry-blossoms':
    'pétales de cerisier|pluie de pétales de cerisier|pluie de fleurs de cerisier|fleurs de cerisier|cerisiers en fleurs|pétales de sakura|cherry petals',
  clouds: 'nuage|ciel nuageux|cloudy sky',
  'falling-leaves': 'feuilles mortes|feuilles qui tombent|chute de feuilles|feuilles d’automne',
  fireflies: 'luciole|vers luisants|firefly|lucioles lumineuses',
  fog: 'brouillard|brume|brumeux|brumeuse|foggy|misty',
  'god-rays': 'rayons de soleil|rayons de lumière|rayons divins|puits de lumière|light shafts|sun rays',
  rain: 'pluie|averse|il pleut|pluvieux|pluvieuse|rainy|rainfall|drizzle',
  'shooting-stars': 'étoile filante|étoiles filantes',
  snow: 'neige|flocons|enneigé|enneigée|snowfall|snowy',
  storm: 'orage|tempête|thunderstorm',
  achievement: 'succès débloqué',
  'coin-collect': 'compteur de pièces',
  'combo-counter': 'compteur de combo',
  countdown: 'compte à rebours',
  'crit-number': 'dégâts critiques',
  'damage-number': 'chiffres de dégâts|nombres de dégâts|dégâts flottants',
  exclamation: 'point d’exclamation',
  'health-bar-hit': 'barre de vie touchée',
  'heart-lost': 'cœur perdu',
  'level-up': 'montée de niveau|gain de niveau',
  'quest-complete': 'quête terminée|fin de quête',
  'chest-open': 'ouverture de coffre',
  'coin-spin': 'pièce qui tourne|pièces tournoyantes|spinning coin',
  'collect-burst': 'éclat de collecte',
  'crystal-shard': 'éclat de cristal',
  'gem-spin': 'gemme tournoyante|spinning gem',
  'heart-pickup': 'cœur à ramasser',
  'key-glint': 'clé scintillante',
  'loot-beam': 'rayon de butin',
  'power-star': 'étoile de puissance',
  'xp-orb': 'orbe d’expérience|orbe d’xp',
  blinds: 'stores vénitiens',
  'burn-away': 'transition en flammes',
  'crt-off': 'extinction cathodique',
  'diamond-wipe': 'transition en losange',
  'glitch-wipe': 'transition glitch',
  iris: 'fermeture en iris',
  'pixel-dissolve': 'dissolution en pixels|fondu pixelisé',
  'shatter-wipe': 'transition en éclats',
  'slash-wipe': 'transition tranchante',
  'star-iris': 'iris étoilé',
  bat: 'chauve souris|chauves souris',
  bird: 'oiseau|oiseaux',
  butterfly: 'papillon|butterflies',
  eyeball: 'œil flottant',
  'fish-school': 'banc de poissons|school of fish',
  'flying-skull': 'crâne volant',
  frog: 'grenouille',
  ghost: 'fantôme',
  jellyfish: 'méduse',
  slime: 'gelée vivante',
  snake: 'serpent',
  wisp: 'feu follet|feux follets|will o the wisp',
}

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('œ', 'oe')
const words = (s) => fold(s).match(/[a-z0-9]+(?:\/[a-z0-9-]+)*/g) ?? []
const descriptiveTags = new Set([
  'sakura',
  'mist',
  'sunbeam',
  'haze',
  'northern lights',
  'cherry blossom',
  'shooting star',
  'maelstrom',
  'spores',
  'miasma',
  'berserk',
  'shrapnel',
  'smoke-bomb',
  'black-hole',
  'snowflake',
  'confetti',
  'teleporter',
  'disintegrate',
])
let index
function lexicon() {
  const terms = new Map(),
    paths = new Map()
  let max = 1
  function add(text, entry) {
    const tokens = words(text)
    terms.set(tokens.join(' '), entry)
    max = Math.max(max, tokens.length)
  }
  for (const entry of catalog().entries) {
    paths.set(entry.key, entry)
    const slug = entry.key.split('/')[1]
    add(slug, entry)
    for (const alias of aliases[slug]?.split('|') ?? []) add(alias, entry)
    for (const tag of entry.keywords) if (descriptiveTags.has(tag)) add(tag, entry)
  }
  for (const entry of paths.values()) add(entry.title, entry)
  return { terms, paths, max }
}

function resolve(tokens, start) {
  const entry = index.paths.get(tokens[start])
  if (entry) return { entry, length: 1, explicit: true }
  for (let n = Math.min(index.max, tokens.length - start); n > 0; n--) {
    const term = tokens.slice(start, start + n).join(' ')
    const hit = index.terms.get(term) ?? index.terms.get(term.endsWith('s') ? term.slice(0, -1) : term + 's')
    if (hit) return { entry: hit, length: n, explicit: false }
  }
}

function incidental(entry, clause) {
  if (entry.category === 'critters')
    return /\b(?:hero|heroine|player|joueur|ennemi\w*|enemies|enemy|defeat|fights?|elimine\w*|affronte\w*|boss|patrouill\w*|patrol\w*|tire\w*|shoot\w*|attacks?|attaque\w*|jump\w*|saut\w*|bondit|explore\w*|traverse\w*|papillon de nuit)\b/.test(
      clause,
    )
  if (entry.category === 'status')
    return (
      /\b(?:temple|castle|village|foret|forest|river|lake|lac|world|cave|ruins?|toundra|palace)\b/.test(
        clause,
      ) && !/\b(?:status|etat|effect|effet|aura)\b/.test(clause)
    )
  return false
}

function candidates(clause) {
  const tokens = words(clause)
  const context = fold(clause)
  const hits = []
  for (let i = 0; i < tokens.length;) {
    const match = resolve(tokens, i)
    if (!match) {
      i++
      continue
    }
    const { entry, explicit, length } = match
    i += length
    if (!explicit && length < tokens.length && incidental(entry, context)) continue
    hits.push({ preset: entry.key, clause, explicit })
  }
  return hits
}

export function withoutEffectIds(prompt) {
  return prompt.replace(/\b[a-z]+\/[a-z0-9-]+\b/gi, (token) => {
    index ??= lexicon()
    return index.paths.has(fold(token)) ? '' : token
  })
}

export function findEffects(prompt) {
  index ??= lexicon()
  const parts = prompt.split(/[.!?;\n]+|\b(?:but|mais|however)\b/i)
  const found = []
  for (const sentence of parts) {
    const affirmed = sentence.replace(
      /(?:^|\s)(?:no|sans|pas de|aucune?|without|avoid|exclude|neither|not|ni|évite|exclure)\b.*?(?=,|\b(?:avec|with)\b|$)/gi,
      ' ',
    )
    let intro = ''
    for (const segment of affirmed.split(/,|\b(?:and|et|puis|then)\b/i)) {
      const text = segment.trim()
      if (!text) continue
      const hits = candidates(text)
      if (!hits.length) {
        intro =
          /\b(?:jump|saut|land|atterriss|dash|ruee|collect|kill|elimination|hit|impact|spawn|mort|attac|frappe|phase|start|finish)/.test(
            fold(text),
          )
            ? text
            : ''
        continue
      }
      for (const match of hits) {
        if (intro) match.clause = intro + ' ' + text
        found.push(match)
      }
      intro = ''
    }
  }
  return found
}
