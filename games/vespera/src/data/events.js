export const EVENTS = [
  // ================= EPOCH I: THE SOLAR WAKE =================
  {
    id: 'last-carrier-wave',
    epochs: ['solar-wake'],
    priority: 10,
    tag: 'ASTROMETRY // EARTH SIGNAL',
    title: 'The Last Carrier Wave',
    body: [
      'Fourteen years after departure, the aft dish captures a whisper thin as spider silk—the final high-gain transmission from Earth before Sol drops beneath the noise floor.',
      'There are no strategic orders left to send. Only four minutes of autumn rain falling against tiled roofs in Lisbon, followed by a child reading Vespera’s coordinates aloud so someone might remember where we went.',
    ],
    choices: [
      {
        label: 'Broadcast the rain through every ring corridor',
        shortLabel: 'Broadcast Across the Rings',
        tone: 'MEMORY · COHESION',
        effects: { cohesion: 10, archive: 6, energy: -4 },
        ethos: { memory: 16, wonder: 6 },
        fx: 'vigil',
        outcome: 'Work halts across all six sectors. In the curving silence of the Commons, strangers stand shoulder to shoulder listening to water fall from a sky they will never touch again.',
      },
      {
        label: 'Seal the master recording inside the quartz Archive',
        shortLabel: 'Preserve in Quartz',
        tone: 'ARCHIVE · DISCIPLINE',
        effects: { archive: 13, cohesion: -2 },
        ethos: { memory: 10, wonder: -6 },
        outcome: 'Curators etch the carrier wave onto diamond-backed crystal so its fidelity will outlast four centuries of cosmic rays. Some weep quietly for not hearing it live.',
      },
      {
        label: 'Harvest the carrier beam to calibrate long-range navigation',
        shortLabel: 'Calibrate Astrometry',
        tone: 'REINVENTION · PROGRESS',
        effects: { distanceLy: 2.2, archive: 4, cohesion: -5 },
        ethos: { memory: -14, wonder: -8 },
        outcome: 'Using Sol’s dying beacon as a baseline, the astrometry dome shaves years off the trajectory. The rain fades into raw phase data, and the ship looks forward.',
      },
    ],
  },
  {
    id: 'first-child-of-spin',
    epochs: ['solar-wake'],
    priority: 7,
    tag: 'COMMONS // GENERATIONAL THRESHOLD',
    title: 'The Firstborn Under Spin',
    body: [
      'In Sector II, a daughter is born on the exact morning Sol ceases to cast a discernible shadow across the Conservatory terraces. She is the first citizen of Vespera who has never shared a light-cone with a living sunset.',
      'Her parents invite the Council to choose the blessing spoken over her cradle—a precedent every ring-born child after her will inherit.',
    ],
    choices: [
      {
        label: 'Bless her with a handful of thawed Earth loam from the Seed Vault',
        shortLabel: 'Blessing of Earth Loam',
        tone: 'MEMORY · BIOSPHERE',
        effects: { cohesion: 7, biosphere: 5, archive: 4 },
        ethos: { memory: 14 },
        outcome: 'Dark soil from a vanished valley touches her forehead. Word spreads through the decks: we are still children of the green world, merely crossing a wider sea.',
      },
      {
        label: 'Hold her up to the observation dome beneath the naked stars',
        shortLabel: 'Blessing of the Open Stars',
        tone: 'REINVENTION · WONDER',
        effects: { cohesion: 9, archive: 3 },
        ethos: { memory: -12, wonder: 14 },
        outcome: 'She blinks calmly into the silver band of the galaxy. Poets in the Commons coin a new word for citizens like her: the Horizon-Born.',
      },
    ],
  },

  // ================= EPOCH II: THE CINDER GIANT =================
  {
    id: 'cathedral-of-embers',
    epochs: ['cinder-giant'],
    priority: 10,
    tag: 'OBSERVATORY // ANTARES RIM',
    title: 'A Cathedral of Embers',
    body: [
      'The dying supergiant fills an entire quadrant of Vespera’s starboard sky—a churning hemisphere of copper fire so immense that its surface arcs like an inverted horizon beneath the keel.',
      'Every viewport in the Commons is crowded three-deep with silent onlookers. Meanwhile, the aft radiator fins are glowing incandescent amber under the star’s infrared breath.',
    ],
    choices: [
      {
        label: 'Open the armored glass shutters for a Ring-Wide Viewing Hour',
        shortLabel: 'Open the Viewing Shutters',
        tone: 'WONDER · THERMAL RISK',
        effects: { cohesion: 13, archive: 7, hull: -6, biosphere: -3 },
        ethos: { wonder: 18, openness: 8 },
        outcome: 'Crimson starlight pours across the curving boulevards and cedar groves. Painters sketch frantically; even engineers pause to witness a sun older than human language.',
      },
      {
        label: 'Drop polarized storm shields and redirect heat to deuterium cells',
        shortLabel: 'Polarize & Harvest Heat',
        tone: 'ORDER · ENERGY',
        effects: { energy: 14, hull: 4, cohesion: -5 },
        ethos: { wonder: -12, openness: -8 },
        outcome: 'Heavy titanium louvers close with a cathedral boom. The plasma banks brim with captured energy, though whispers of resentment linger behind the darkened glass.',
      },
      {
        label: 'Launch a heat-shielded spectrographic probe into the corona',
        shortLabel: 'Send Corona Probe',
        tone: 'ARCHIVE · EXPLORATION',
        effects: { archive: 14, energy: -6, hull: -3 },
        ethos: { wonder: 12, openness: 12 },
        fx: 'probe',
        outcome: 'A gilded needle drops from the bow spire into the boiling crimson sea. For nine glorious minutes before melting, it transmits the heartbeat of a dying giant.',
      },
    ],
  },
  {
    id: 'red-lit-orchards',
    epochs: ['cinder-giant'],
    priority: 6,
    tag: 'CONSERVATORY // BOTANICAL ANOMALY',
    title: 'Crimson Photosynthesis',
    body: [
      'Filtered through the supergiant’s deep ruby wavelengths, the terraced orchards of Sector I begin to shift. Silver birches and cedar canopies flush with dark copper pigments, drinking the strange spectrum with startling vigor.',
      'Senior ecologists ask whether to purge the mutated strains to keep the biome faithful to Earth’s baselines, or let the Ark’s forests adapt.',
    ],
    choices: [
      {
        label: 'Let the crimson groves flourish across the ring',
        shortLabel: 'Embrace the Crimson Groves',
        tone: 'REINVENTION · BIOSPHERE',
        effects: { biosphere: 11, cohesion: 5, archive: 3 },
        ethos: { memory: -14, wonder: 10 },
        outcome: 'Vespera’s forests turn the color of autumn wine. Oxygen purity climbs to its highest reading in forty years, and children weave scarlet needles into festival crowns.',
      },
      {
        label: 'Restore strict full-spectrum UV lamps and prune the mutations',
        shortLabel: 'Preserve Earth Baselines',
        tone: 'MEMORY · STABILITY',
        effects: { biosphere: 4, archive: 8, energy: -7 },
        ethos: { memory: 15, wonder: -6 },
        outcome: 'Artificial summer floods the terraces once more. The trees return to honest terrestrial green—familiar, reassuring, and hungry for reactor power.',
      },
    ],
  },

  // ================= EPOCH III: THE GLASS GRAVEYARD =================
  {
    id: 'silent-sister-helios',
    epochs: ['glass-graveyard'],
    priority: 12,
    tag: 'DEEP SCAN // DERELICT CONTACT',
    title: 'The Silent Sister',
    body: [
      'Suspended inside a still pocket of the shattered ice rings turns an unmistakable silhouette: CSV-02 Helios, Vespera’s sister ark, launched eleven years before us and lost to silence.',
      'Her outer rings are untouched by impact. Her reactor is cold. No beacon answers our hail—only frost glittering softly across dead observation decks like snow on an abandoned cathedral.',
    ],
    choices: [
      {
        label: 'Dispatch a boarding tender to recover her Archive and logbooks',
        shortLabel: 'Recover Her Archive',
        tone: 'SACRIFICE · ARCHIVE',
        effects: { archive: 18, hull: -6, cohesion: -4, energy: -5 },
        ethos: { memory: 14, openness: 14 },
        fx: 'probe',
        outcome: 'Our crew drifts through frozen boulevards still set for a winter solstice dinner ninety years past. They return bearing Helios’s quartz memory core—so her people are not forgotten.',
      },
      {
        label: 'Siphon her untouched deuterium tanks and water-ice reserves',
        shortLabel: 'Salvage Deuterium & Ice',
        tone: 'SURVIVAL · PRAGMATISM',
        effects: { energy: 16, biosphere: 10, cohesion: -7 },
        ethos: { memory: -10, wonder: -12 },
        outcome: 'Umbilical hoses link sister to sister in the dark. The fuel buys us half a century of margin, yet no one on the salvage crews speaks above a whisper for weeks.',
      },
      {
        label: 'Extinguish Vespera’s ring lights for five minutes of silent passage',
        shortLabel: 'Hold a Vigil of Darkness',
        tone: 'REVERENCE · COHESION',
        effects: { cohesion: 15, archive: 6 },
        ethos: { memory: 10, wonder: 12 },
        fx: 'vigil',
        outcome: 'Every window on Vespera dims to obsidian as we glide past Helios’s bow. In the shared dark, two thousand souls remember how fragile—and sacred—our single flame remains.',
      },
    ],
  },
  {
    id: 'water-for-the-century',
    epochs: ['glass-graveyard'],
    priority: 7,
    tag: 'FOUNDRY // COMETARY HARVEST',
    title: 'The Singing Glacier',
    body: [
      'A kilometer-wide shard of pure water-ice drifts parallel to our course, ringing faintly in the bow’s magnetic wake like a struck crystal glass.',
      'Foundry riggers can anchor mining drones to its flank for a generational reserve of clean water, though stray ring-gravel will pit the outer armor during the rendezvous.',
    ],
    choices: [
      {
        label: 'Match velocity and harvest the glacier’s core',
        shortLabel: 'Harvest the Ice Core',
        tone: 'BIOSPHERE · HULL RISK',
        effects: { biosphere: 14, energy: 6, hull: -8 },
        ethos: { wonder: -4, openness: 8 },
        outcome: 'Steam plumes silver against the starfield as meltwater floods Vespera’s cisterns. Rain falls indoors across the Conservatory for three straight days in celebration.',
      },
      {
        label: 'Maintain clear course and map the crystal lattice from afar',
        shortLabel: 'Chart from Safe Distance',
        tone: 'CONTAINMENT · HULL',
        effects: { hull: 5, archive: 7 },
        ethos: { openness: -10, wonder: 6 },
        outcome: 'The monolith recedes astern unbroken, glittering like a carved diamond in the icy blue twilight.',
      },
    ],
  },

  // ================= EPOCH IV: THE VEIL OF CASSIOPEIA =================
  {
    id: 'echo-of-a-golden-record',
    epochs: ['cassiopeia-veil'],
    priority: 10,
    tag: 'ARCHIVE // NEBULA RESONANCE',
    title: 'The Echo in the Veil',
    body: [
      'Deep within the turquoise cloud columns of Cassiopeia, the astrometry dome detects a haunting three-note harmonic repeating at irregular intervals—a spectral reflection bouncing across light-months of ionized dust.',
      'Analysis suggests it may be our own forgotten precursor beacon from the 22nd century—or simply crystalline filaments singing in the newborn star-wind.',
    ],
    choices: [
      {
        label: 'Transmit a reply chord from Vespera’s main array and launch a relay probe',
        shortLabel: 'Answer the Veil',
        tone: 'WONDER · OPENNESS',
        effects: { archive: 12, cohesion: 11, energy: -7 },
        ethos: { wonder: 18, openness: 16 },
        fx: 'probe',
        outcome: 'Vespera’s golden beacon enters the glowing mist, broadcasting a human choir into the nursery of unborn suns. For the first time in a century, nobody feels small—only witnessed.',
      },
      {
        label: 'Open the magnetic scoops wide and drink the dense nebula hydrogen',
        shortLabel: 'Harvest Nebula Hydrogen',
        tone: 'ENERGY · PRAGMATISM',
        effects: { energy: 18, biosphere: 5, archive: 3 },
        ethos: { wonder: -8, openness: -4 },
        outcome: 'Turquoise plasma arcs around the bow cone like aurora borealis. The fusion hearth hums with effortless abundance.',
      },
      {
        label: 'Record the harmonic undisturbed and tune the Conservatory chimes to it',
        shortLabel: 'Tune the Ring Chimes',
        tone: 'COHESION · ART',
        effects: { cohesion: 13, archive: 8 },
        ethos: { wonder: 14, memory: -6 },
        outcome: 'Glass bells hung along the Commons plazas now echo the voice of Cassiopeia whenever the ventilation breeze rises.',
      },
    ],
  },
  {
    id: 'luminous-rain',
    epochs: ['cassiopeia-veil'],
    priority: 7,
    tag: 'EXTERIOR // MOLECULAR DRIFT',
    title: 'Luminous Dust on the Hull',
    body: [
      'Microscopic polycyclic dust from the nebula settles across Vespera’s outer observation glass, glowing softly pale teal wherever starlight strikes it.',
      'Foundry crews prepare thermal scrubbers to scour the armor clean, while artists across Sector II plead to leave the gilded frost untouched until we exit the Veil.',
    ],
    choices: [
      {
        label: 'Leave the glowing dust until we clear the nebula',
        shortLabel: 'Wear the Nebula’s Light',
        tone: 'WONDER · COHESION',
        effects: { cohesion: 10, hull: -4, archive: 5 },
        ethos: { wonder: 14, memory: -8 },
        outcome: 'For a decade, Vespera sails like a lantern painted in turquoise filigree. Children press their noses to the glowing panes before sleep.',
      },
      {
        label: 'Scour the armor and synthesize the residue into soil nutrients',
        shortLabel: 'Synthesize into Soil',
        tone: 'ORDER · BIOSPHERE',
        effects: { biosphere: 9, hull: 5, cohesion: -3 },
        ethos: { wonder: -10 },
        outcome: 'Complex organic dust enriches the Conservatory terraces. Practical, clean, and quiet.',
      },
    ],
  },

  // ================= EPOCH V: THE PULSAR MERIDIAN =================
  {
    id: 'gravity-sling-gambit',
    epochs: ['pulsar-meridian'],
    priority: 11,
    tag: 'NAVIGATION // RELATIVISTIC TRANSIT',
    title: 'The Meridian Slingshot',
    body: [
      'Every four seconds the neutron lighthouse sweeps across Vespera in a silent blade of cobalt fire. Our astrogators present an audacious calculation: angling closer to its gravity well will fling the Ark forward, erasing nearly a decade of dark-space transit.',
      'The cost is unforgiving: radiation spikes will scour the outer shields and test every weld on the century-old rings.',
    ],
    choices: [
      {
        label: 'Commit to the slingshot—ride the lighthouse beam',
        shortLabel: 'Ride the Gravity Well',
        tone: 'COURAGE · +7.5 LY',
        effects: { distanceLy: 7.5, hull: -12, biosphere: -5, cohesion: 8, archive: 6 },
        ethos: { openness: 16, wonder: 12 },
        fx: 'surge',
        outcome: 'The entire ship groans in a low bass chord as gravity bends our arc. Sapphire fire washes over the titanium spine—and Aurelia leaps years closer on the star-rail.',
      },
      {
        label: 'Hold a wide, sheltered meridian and shield the Cryo-Crypt',
        shortLabel: 'Hold Sheltered Course',
        tone: 'CONTAINMENT · SAFETY',
        effects: { hull: 4, cohesion: 4, energy: -6 },
        ethos: { openness: -14, wonder: -6 },
        outcome: 'We cede time to protect fragile flesh and older steel. The pulsar sweeps harmlessly across the distant port horizon.',
      },
    ],
  },
  {
    id: 'cryo-dreamers',
    epochs: ['pulsar-meridian'],
    priority: 8,
    tag: 'CRYO-CRYPT // NEURAL HARMONIC',
    title: 'The Shared Dream of Sector V',
    body: [
      'Pulsar magnetics ripple gently through the frosted vaults of the Cryo-Crypt. Medical monitors reveal something unprecedented: four thousand suspended sleepers have drifted into synchronized delta-wave patterns—as if dreaming one vast, calm ocean together.',
      'The Chief Physician warns that dampeners should be raised immediately, while Archive neurologists call it the most extraordinary phenomenon in human history.',
    ],
    choices: [
      {
        label: 'Record the neural symphony before gently damping the field',
        shortLabel: 'Record & Gently Dampen',
        tone: 'ARCHIVE · WONDER',
        effects: { archive: 13, cohesion: 7, energy: -5 },
        ethos: { wonder: 14, memory: 8 },
        outcome: 'Translated into sound, the sleepers’ shared hum resembles distant whales beneath dark ice. The Crypt settles safely back to stillness.',
      },
      {
        label: 'Engage full Faraday shielding at once—zero risk to the sleepers',
        shortLabel: 'Full Faraday Isolation',
        tone: 'ORDER · SAFETY',
        effects: { hull: 4, energy: -8, cohesion: 3 },
        ethos: { openness: -12, wonder: -8 },
        outcome: 'Copper coils roar to life around Sector V. The dreams fracture into solitary silence, and every vital sign holds immaculate.',
      },
      {
        label: 'Wake thirty elders from the wave to hear what they saw',
        shortLabel: 'Awaken Thirty Witnesses',
        tone: 'MEMORY · REVELATION',
        effects: { awakePop: 30, cryoPop: -30, cohesion: 11, archive: 9, biosphere: -4 },
        ethos: { memory: 14, openness: 12 },
        outcome: 'Strangers who never met on Earth wake weeping and sketching the exact same amber shoreline—a coast none of them have ever visited.',
      },
    ],
  },

  // ================= EPOCH VI: THE GREAT STILLNESS =================
  {
    id: 'the-forgetting-petition',
    epochs: ['great-stillness'],
    priority: 11,
    tag: 'COMMONS // CULTURAL SCHISM',
    title: 'Paint the Ceiling Black',
    body: [
      'In the starless gulf between spiral arms, a quiet delegation of fourth- and fifth-generation citizens enters the Archive dome. None of them have ever stood beneath a blue sky.',
      '“For two centuries you have painted clouds over our heads,” their speaker says softly. “Stop making us homesick for a world we never walked. Let us paint the vault true black, and chart the sky we actually live inside.”',
    ],
    choices: [
      {
        label: 'Grant their wish—paint the dome true void black and gild the stars',
        shortLabel: 'Paint the Dome True Black',
        tone: 'REINVENTION · COHESION',
        effects: { cohesion: 14, archive: 4 },
        ethos: { memory: -22, wonder: 14 },
        outcome: 'Brushes erase two hundred years of painted cumulus. In their place rises a sovereign cathedral of obsidian and gold leaf—the art of a people born to the stars.',
      },
      {
        label: 'Keep the blue sky dome—Aurelia will demand we remember the day',
        shortLabel: 'Preserve the Blue Sky',
        tone: 'MEMORY · CONTINUITY',
        effects: { archive: 11, cohesion: -4 },
        ethos: { memory: 20, wonder: -4 },
        outcome: 'The painted clouds remain, slightly faded, fierce in their refusal to let Earth vanish into myth. The young leave without anger, only distance.',
      },
      {
        label: 'Split the vault down the meridian: half sunlit Earth, half open night',
        shortLabel: 'Twin-Horizon Vault',
        tone: 'SYNTHESIS · HARMONY',
        effects: { cohesion: 9, archive: 9, energy: -4 },
        ethos: { wonder: 10 },
        outcome: 'Where blue sky meets starlit obsidian, artisans inlay a hairline of brass—marking the long bridge humanity has become.',
      },
    ],
  },
  {
    id: 'void-born-schism',
    epochs: ['great-stillness'],
    priority: 9,
    tag: 'COUNCIL // EXISTENTIAL QUESTION',
    title: 'The Ark Is Already a World',
    body: [
      'With fifteen light-years of near-absolute emptiness still ahead, a calm philosophical circle gathers nightly in the Conservatory. They are neither rebels nor saboteurs—only clear-eyed citizens asking a question no founder anticipated:',
      '“We have lived, loved, buried our dead, and written symphonies inside these turning rings for centuries. When we reach Aurelia, why must everyone descend into gravity at all?”',
    ],
    choices: [
      {
        label: 'Enshrine the Dual Compact: Aurelia for the settlers, Vespera forever in orbit',
        shortLabel: 'Enshrine the Dual Compact',
        tone: 'REINVENTION · UNITY',
        effects: { cohesion: 15, archive: 6 },
        ethos: { memory: -16, openness: 12 },
        flag: 'dual-compact',
        outcome: 'Relief sweeps through the rings. Vespera will not be scrapped on arrival—she will remain a luminous crown in Aurelia’s sky, home to those who choose weightlessness.',
      },
      {
        label: 'Reaffirm the Founding Vow: every soul belongs beneath an open sky',
        shortLabel: 'Reaffirm Planetary Landing',
        tone: 'MEMORY · RESOLVE',
        effects: { archive: 8, biosphere: 6, cohesion: -5 },
        ethos: { memory: 18, wonder: -6 },
        outcome: 'The Charter is read aloud from the axial balcony. Some bow their heads in renewed purpose; others gaze upward at the dark steel ceiling and say nothing.',
      },
    ],
  },
  {
    id: 'lantern-in-the-abyss',
    epochs: ['great-stillness'],
    priority: 7,
    tag: 'COMMONS // WINTER VIGIL',
    title: 'Lanterns Against the Dark',
    body: [
      'Three consecutive years without a single navigational landmark weigh silently on the mind. Sleep grows thin; conversations shorten. Even the humming spine seems quieter.',
      'An elderly lampmaker from Sector II petitions for one extravagance: illuminate every exterior observation deck to full gold for an entire shift—a defiant flare of warmth against the inter-arm abyss.',
    ],
    choices: [
      {
        label: 'Light every lantern on the hull—let the void see us burn',
        shortLabel: 'Illuminate Every Deck',
        tone: 'COHESION · DEFIANCE',
        effects: { cohesion: 16, energy: -9 },
        ethos: { wonder: 16, openness: 10 },
        outcome: 'Vespera blazes like a floating crown of amber glass in an ocean of pure black. Across the ring, laughter returns to the plazas.',
      },
      {
        label: 'Conserve every kilowatt—discipline is what carries us across',
        shortLabel: 'Hold Dark Conservation',
        tone: 'ORDER · ENERGY',
        effects: { energy: 10, hull: 4, cohesion: -6 },
        ethos: { wonder: -14, openness: -8 },
        fx: 'vigil',
        outcome: 'The lamps stay muted. Deuterium reserves hold steady, though the silence in the corridors deepens for another winter.',
      },
    ],
  },

  // ================= EPOCH VII: AURELIA RISE =================
  {
    id: 'first-green-spectrum',
    epochs: ['aurelia-rise'],
    priority: 12,
    tag: 'ASTROMETRY // SPECTROGRAPHIC DAWN',
    title: 'Emerald in the Prism',
    body: [
      'Twelve light-years out, the forward spire locks onto Aurelia’s crescent for the first time with naked optical clarity. The spectrograph blooms with three unmistakable absorption lines: liquid water, free oxygen, and a deep turquoise-emerald canopy circling golden seas.',
      'The news leaps from the Archive down every spoke elevator faster than any official broadcast. Bells begin ringing across the Commons.',
    ],
    choices: [
      {
        label: 'Declare a three-day Jubilee of the Morning across all sectors',
        shortLabel: 'Declare the Jubilee',
        tone: 'JOY · COHESION',
        effects: { cohesion: 18, archive: 8, energy: -6 },
        ethos: { wonder: 16, memory: 8 },
        outcome: 'Generations who knew only steel and starlight dance beneath the Conservatory boughs. For the first time in three centuries, the future has a color.',
      },
      {
        label: 'Launch three atmospheric survey probes immediately to chart landing basins',
        shortLabel: 'Launch Survey Probes',
        tone: 'PREPARATION · ARCHIVE',
        effects: { archive: 16, biosphere: 8, energy: -8 },
        ethos: { openness: 12, wonder: 6 },
        fx: 'probe',
        outcome: 'Three golden motes sprint ahead of Vespera’s prow, racing toward a world that has waited four billion years for footsteps.',
      },
    ],
  },
  {
    id: 'waking-the-ancestors',
    epochs: ['aurelia-rise'],
    priority: 9,
    tag: 'CRYO-CRYPT // FINAL APPROACH',
    title: 'The Great Thaw',
    body: [
      'Aurelia’s amber cloud-bands are now visible without magnification from the observation rim. Below in Sector V, thousands of Earth-born pioneers still sleep in silver frost—people who closed their eyes hearing ocean surf and promised to open them upon a new shore.',
      'Waking an early vanguard now will strain the aging Biosphere during deceleration, yet deny them this dawn and they will miss the moment Vespera enters orbit.',
    ],
    choices: [
      {
        label: 'Wake six hundred pioneers so Earth’s eyes witness Aurelia rise',
        shortLabel: 'Wake the Dawn Vanguard',
        tone: 'MEMORY · +600 AWAKE',
        effects: { awakePop: 600, cryoPop: -600, cohesion: 14, archive: 10, biosphere: -9, energy: -6 },
        ethos: { memory: 18, openness: 10 },
        outcome: 'White-haired elders lean against young ring-born shoulders at the main viewport, weeping softly as a living blue-green crescent fills the glass.',
      },
      {
        label: 'Keep the Crypt sealed until stable orbit is locked',
        shortLabel: 'Hold Until Stable Orbit',
        tone: 'DISCIPLINE · SAFETY',
        effects: { biosphere: 6, hull: 6, cohesion: -3 },
        ethos: { wonder: -8, openness: -8 },
        outcome: 'Prudence governs the final burn. Not a single berth falters as Vespera angles toward orbital capture.',
      },
    ],
  },

  // ================= UNIVERSAL / SYSTEM-REACTIVE DISPATCHES =================
  {
    id: 'canticle-of-the-hull',
    epochs: ['solar-wake', 'cinder-giant', 'glass-graveyard', 'cassiopeia-veil', 'pulsar-meridian', 'great-stillness'],
    priority: 4,
    tag: 'COMMONS // FOLK RITUAL',
    title: 'Canticle of the Hull',
    body: [
      'A quiet custom has taken root along the outer promenade decks. At the turning of each ship-year, citizens lay bare palms against the cold titanium hull plating to feel microscopic interstellar grains pinging softly against the exterior like distant rain.',
      'Foundry wardens worry about crowd wear on bulkhead seals, while archivists recognize the birth of Vespera’s first indigenous liturgy.',
    ],
    choices: [
      {
        label: 'Carve brass listening alcoves along the promenade hull',
        shortLabel: 'Build Listening Alcoves',
        tone: 'WONDER · COHESION',
        effects: { cohesion: 11, archive: 6, hull: -3 },
        ethos: { wonder: 14, memory: -8 },
        outcome: 'Acoustic brass plates amplify the whisper of the cosmos into a gentle patter. Citizens sit quietly inside the alcoves to hear the galaxy pass.',
      },
      {
        label: 'Seal the outer corridors and route the audio softly through the Archive',
        shortLabel: 'Protect Bulkheads',
        tone: 'ORDER · HULL',
        effects: { hull: 7, archive: 4, cohesion: -3 },
        ethos: { wonder: -10 },
        outcome: 'The pressure walls remain pristine, and the soft percussion of star-dust plays gently through speakers in the reading room.',
      },
    ],
  },
  {
    id: 'orchard-of-zero-g',
    epochs: ['cinder-giant', 'glass-graveyard', 'cassiopeia-veil', 'pulsar-meridian', 'great-stillness'],
    priority: 4,
    tag: 'CONSERVATORY // HUB ECOLOGY',
    title: 'The Zero-G Cedar',
    body: [
      'High near the weightless central spoke hub, young botanists have secretly coaxed a cedar sapling into growing radially—a luminous sphere of pale green needles and silver roots suspended in misted air.',
      'Its roots are beginning to embrace an auxiliary coolant manifold. Removing it is trivial; rerouting the pipe around it requires engineering grace.',
    ],
    choices: [
      {
        label: 'Reroute the coolant manifold and declare the Hub Cedar a sanctuary',
        shortLabel: 'Sanctify the Hub Cedar',
        tone: 'BIOSPHERE · WONDER',
        effects: { biosphere: 9, cohesion: 9, energy: -6 },
        ethos: { wonder: 14, memory: -10 },
        outcome: 'The spherical tree becomes Vespera’s living emblem—proof that life does not merely survive the drift; it invents new geometries to greet it.',
      },
      {
        label: 'Transplant it carefully down to 0.72g soil in the Conservatory',
        shortLabel: 'Transplant to the Ring',
        tone: 'ORDER · HULL',
        effects: { hull: 6, biosphere: 4 },
        ethos: { wonder: -8, memory: 8 },
        outcome: 'The sapling bends gently under spin gravity, straightening toward the skylight like its ancestors on Earth.',
      },
    ],
  },
  {
    id: 'fading-quartz-tapes',
    epochs: ['glass-graveyard', 'cassiopeia-veil', 'pulsar-meridian', 'great-stillness'],
    priority: 5,
    tag: 'ARCHIVE // DATA DECAY',
    title: 'The Fading Lattice',
    body: [
      'A century of high-energy cosmic rays has scarred Sector III’s secondary quartz vaults. Error-correction relays can rescue only one wing before thermal annealing wipes the damaged blocks:',
      'In the East Wing sleep twelve thousand folk melodies, novels, and vernacular tongues of Old Earth. In the West Wing lie geological hydrology and planetary agricultural schematics.',
    ],
    choices: [
      {
        label: 'Rescue the songs, poetry, and vanished tongues of Earth',
        shortLabel: 'Save the Songs & Tongues',
        tone: 'MEMORY · COHESION',
        effects: { cohesion: 11, archive: 9, biosphere: -4 },
        ethos: { memory: 16, wonder: 10 },
        outcome: 'What is a new world without the voices that dreamed of it? Choirs sing all night as the rescued recordings pour safely onto fresh crystal.',
      },
      {
        label: 'Rescue the hydrology and planetary agronomy manuals',
        shortLabel: 'Save the Agronomy Manuals',
        tone: 'PRAGMATISM · BIOSPHERE',
        effects: { biosphere: 10, archive: 7, cohesion: -5 },
        ethos: { memory: -8, wonder: -12 },
        outcome: 'Aurelia’s first harvests are secured. Yet a hundred minor languages vanish forever into white static, mourned silently by the librarians.',
      },
      {
        label: 'Divert surge power from the Fusion Hearth to clone both wings simultaneously',
        shortLabel: 'Surge Power to Save Both',
        tone: 'SACRIFICE · ENERGY',
        effects: { archive: 13, cohesion: 5, energy: -13 },
        ethos: { memory: 10, openness: 8 },
        outcome: 'Corridor lights flicker brown as the reactor strains, but neither song nor science is surrendered to the dark.',
      },
    ],
  },
  {
    id: 'amber-dimming',
    epochs: ['solar-wake', 'cinder-giant', 'glass-graveyard', 'cassiopeia-veil', 'pulsar-meridian', 'great-stillness', 'aurelia-rise'],
    condition: (sim) => sim.resources.energy < 40,
    priority: 14,
    tag: 'REACTOR CORE // RESERVE ALERT',
    title: 'The Amber Dimming',
    body: [
      'Deuterium slush gauges sink into the pale amber band. The Fusion Hearth hums a half-tone lower, and engineers gather in the axial gallery with quiet urgency.',
      'To steady the grid before the rings chill, Vespera must choose how to weather the lean years.',
    ],
    choices: [
      {
        label: 'Enter strict Amber Dusk across the Commons to replenish the core',
        shortLabel: 'Enact Amber Dusk',
        tone: 'ENERGY · AUSTERITY',
        effects: { energy: 18, cohesion: -7 },
        ethos: { wonder: -10 },
        fx: 'vigil',
        outcome: 'Plazas dim to soft twilight gold for three ship-years. Shawls come out of cedar chests, and the reactor gauges climb slowly back to safety.',
      },
      {
        label: 'Vent auxiliary ballast into the magnetic scoop for an emergency plasma boost',
        shortLabel: 'Emergency Scoop Boost',
        tone: 'ENERGY · HULL COST',
        effects: { energy: 16, hull: -8 },
        ethos: { openness: 8 },
        outcome: 'A pale sapphire flare erupts from the aft bell as emergency plasma stabilizes the grid, leaving fine stress lines along the aft struts.',
      },
    ],
  },
  {
    id: 'hull-fracture-chorus',
    epochs: ['cinder-giant', 'glass-graveyard', 'pulsar-meridian', 'great-stillness'],
    condition: (sim) => sim.resources.hull < 46,
    priority: 14,
    tag: 'FOUNDRY // STRUCTURAL STRESS',
    title: 'The Groaning Spoke',
    body: [
      'Deep harmonic tremors travel down Spoke IV whenever the primary ring crosses noon. Ultrasonic scans expose micro-fatigue across thirty meters of titanium rib—an inevitable scar of centuries in deep vacuum.',
    ],
    choices: [
      {
        label: 'Dismantle the ornate observation galleries to reinforce the rib',
        shortLabel: 'Reclaim Gallery Steel',
        tone: 'HULL · SACRIFICE',
        effects: { hull: 18, cohesion: -7 },
        ethos: { wonder: -12 },
        outcome: 'Beloved brass balustrades are melted into stern structural splines. The tremor ceases overnight; the hull holds firm.',
      },
      {
        label: 'Run the Foundry smelters continuously at triple plasma load',
        shortLabel: 'Overclock Smelters',
        tone: 'HULL · ENERGY COST',
        effects: { hull: 15, energy: -11 },
        ethos: { openness: 4 },
        outcome: 'Sparks cascade across Sector IV for a full month as spiders weave fresh carbon-titanium mesh over the strained rib.',
      },
    ],
  },
  {
    id: 'generational-dialect',
    epochs: ['glass-graveyard', 'cassiopeia-veil', 'pulsar-meridian', 'great-stillness'],
    condition: (sim) => sim.generation >= 3,
    priority: 5,
    tag: 'ARCHIVE // LINGUISTIC DRIFT',
    title: 'The Spinward Tongue',
    body: [
      'By Generation ' + 'III and beyond, spoken language aboard Vespera has begun to curve like the rings themselves. “Up” means toward the silent Hub; “weather” means the scent of Conservatory mist; “winter” means an epoch crossing.',
      'Traditionalists in Sector III ask whether schools should enforce archival Standard Earth diction, or codify Vespera’s living tongue beside it.',
    ],
    choices: [
      {
        label: 'Compile the First Lexicon of the Drift as a co-equal Archive language',
        shortLabel: 'Codify the Drift Tongue',
        tone: 'REINVENTION · ARCHIVE',
        effects: { cohesion: 10, archive: 9 },
        ethos: { memory: -14, wonder: 10 },
        outcome: 'Poets rejoice. The Ark’s idioms—born of spin, starlight, and silence—take their rightful place beside Homer and Bashō.',
      },
      {
        label: 'Keep Earth Standard for education so the Cryo-Sleepers wake to familiar voices',
        shortLabel: 'Keep Earth Standard',
        tone: 'MEMORY · UNITY',
        effects: { archive: 10, cohesion: 4 },
        ethos: { memory: 16 },
        outcome: 'When the sleepers finally open their eyes at Aurelia, they will hear no strangers—only their own grandchildren speaking home.',
      },
    ],
  },
];

export function pickNextEvent(sim) {
  const candidates = EVENTS.filter((ev) => {
    if (sim.seenEvents.has(ev.id)) return false;
    if (ev.epochs && !ev.epochs.includes(sim.currentEpoch.id)) return false;
    if (ev.condition && !ev.condition(sim)) return false;
    return true;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => (b.priority || 5) - (a.priority || 5));
  // Slight organic variety among top candidates while honoring urgent priority events
  const topPriority = candidates[0].priority || 5;
  const topBand = candidates.filter((c) => (c.priority || 5) >= topPriority - 2);
  return topBand[Math.floor(Math.random() * topBand.length)];
}

export function evaluateEnding(sim, kind) {
  const totalSouls = Math.round(sim.awakePop + sim.cryoPop);
  const years = Math.floor(sim.year);

  if (kind === 'loss') {
    const cause =
      sim.resources.hull <= 0
        ? 'Structural collapse along the primary habitat ring'
        : sim.resources.biosphere <= 0
          ? 'Irreversible failure of the Conservatory biosphere'
          : 'The last awake watch fell silent';

    return {
      outcome: 'LOSS',
      epithet: 'MONUMENT IN THE DARK',
      title: 'The Lantern Goes Out',
      subtitle: `${cause} · Year ${years} · ${sim.distanceLy.toFixed(1)} Light-Years from Sol`,
      paragraphs: [
        `At ${sim.distanceLy.toFixed(1)} light-years from Sol, in the quiet expanse of ${sim.currentEpoch.name}, CSV-04 Vespera slows to a silent spin. One by one, the golden windows along the primary ring surrender their warmth to the stars.`,
        `Yet her hull endures. For ten thousand centuries she will drift along the Aurelia meridian—a silent cathedral of titanium, cedar dust, and quartz recordings, carrying proof that a small, fragile people once dared to cross the abyss.`,
      ],
      stats: {
        years,
        generations: sim.generation,
        distance: `${sim.distanceLy.toFixed(1)} / 180.0 LY`,
        survivors: `${totalSouls.toLocaleString()}`,
        archive: `${Math.round(sim.resources.archive)}%`,
      },
    };
  }

  // Grand Arrival at Aurelia (180.0 LY) — Tailored Civilizational Lineage!
  let epithet = 'HEIRS OF THE LONG DRIFT';
  let title = 'Dawn Over Aurelia';
  let proseA = '';
  let proseB = '';

  if (sim.flags.has('dual-compact') || sim.ethos.memory <= -22) {
    epithet = 'THE VOID-BORN ARCHITECTS';
    title = 'Crown Above a Living Sea';
    proseA =
      'Vespera settles into high equatorial orbit above Aurelia’s emerald oceans—not as a spent relic to be dismantled, but as a permanent golden moon. Half of humanity descends in gleaming shuttles to walk beneath open amber clouds; half remains aloft inside the turning rings that birthed them.';
    proseB =
      'Across the centuries of the drift, you did not merely preserve Earth—you gave rise to a twin civilization spanning sky and sea, forever fluent in the language of the stars.';
  } else if (sim.resources.archive >= 78 && sim.ethos.wonder >= 20) {
    epithet = 'THE LUMINOUS ARCHIVISTS';
    title = 'The Song Arrives Unbroken';
    proseA =
      'When the first landing craft touches Aurelia’s warm tidal shore, its speakers play four minutes of Lisbon rain beside the new chimes of Cassiopeia. Not a single century was lost to bitterness; wonder carried the people farther than fusion alone ever could.';
    proseB =
      'The first city raised beside the turquoise bay is built around a circular plaza shaped like Vespera’s ring, its libraries open to the dawn.';
  } else if (sim.ethos.memory >= 28 && sim.resources.biosphere >= 65) {
    epithet = 'THE QUIET SHEPHERDS';
    title = 'Earth Remembered in Green';
    proseA =
      'As the Cryo-Crypt opens beneath Aurelia’s golden morning, elders who last smelled pine resin on a dying Earth step onto soft moss beside their ring-born great-grandchildren. Cedar saplings from Sector I take root within an hour of landing.';
    proseB =
      'Against four centuries of vacuum and forgetting, you kept the ember whole. Home was never a coordinate—it was the devotion you carried intact across the night.';
  } else if (sim.ethos.wonder <= -18 || sim.resources.hull < 45) {
    epithet = 'THE IRON REMNANT';
    title = 'Endurance Against the Abyss';
    proseA =
      'Vespera arrives scarred by supergiant fire, ice-ring gravel, and pulsar light—her radiators pitted, her corridors worn smooth by ten generations of stern discipline. Yet she arrives whole where greater vessels fell dark.';
    proseB =
      'Those who step onto Aurelia’s coast are forged by austerity and unbreakable will. Nothing in this bright new heaven will ever intimidate a people who outlasted the Great Stillness.';
  } else {
    epithet = 'THE SOVEREIGN PILGRIMS';
    title = 'First Morning of the New World';
    proseA =
      'At last the main fusion bell falls silent. Below the curving glass of the Commons, Aurelia turns in quiet majesty—emerald continents, sunlit storms, and an atmosphere waiting to hold human voices.';
    proseB =
      'Four hundred winters dissolve into a single sunrise. Every generation that kept the lamps lit, patched the ribs, and spoke kindly in the dark stands beside you at the viewport as the shuttles undock.';
  }

  return {
    outcome: 'ARRIVAL',
    epithet,
    title,
    subtitle: `Aurelia Orbit Achieved · Year ${years} · Generation ${sim.generation} (${sim.getGenerationTitle()})`,
    paragraphs: [proseA, proseB],
    stats: {
      years,
      generations: sim.generation,
      distance: '180.0 / 180.0 LY',
      survivors: `${Math.round(sim.awakePop).toLocaleString()} awake · ${Math.round(sim.cryoPop).toLocaleString()} cryo`,
      archive: `${Math.round(sim.resources.archive)}%`,
    },
  };
}
