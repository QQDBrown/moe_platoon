// Four distinct cyber-feudal Realms with unique palettes, weather, architecture & enemy factions!

export const WAVES_PER_REALM = 4;

export const REALMS = [
  {
    id: 'shrine',
    roman: 'I',
    name: 'NEON CYBER-SHRINE',
    subtitle: 'SECTOR 09 // CYBER-ONI HORDE',
    faction: 'cyber_oni',
    skyColor: 0x090b16,
    fogColor: 0x0b0e1e,
    fogDensity: 0.0115,
    hemiSky: 0x90b0ff,
    hemiGround: 0x2c1840,
    hemiIntensity: 1.45,
    dirColor: 0xc2e6ff,
    dirIntensity: 1.45,
    rimColor: 0xff2e63,
    rimIntensity: 0.6,
    moonColor: 0xff3b6f,
    haloColor: 0x00f5ff,
    accentHex: '#00f5ff',
    weatherPrimary: 'petals', // drifting pink holo-petals
    weatherSecondary: 'rain', // cyan neon rain
    petalColor: 0xff6fa8,
    rainColor: 0x38d9ff,
    bossName: 'SHOGUN-00 MECH',
  },
  {
    id: 'dragon',
    roman: 'II',
    name: "EMPEROR'S INFERNO",
    subtitle: 'RED & GOLD CITADEL // DRAGON-DEMON LEGION',
    faction: 'dragon_demon',
    skyColor: 0x180507,
    fogColor: 0x200709,
    fogDensity: 0.012,
    hemiSky: 0xffb85c,
    hemiGround: 0x450b0e,
    hemiIntensity: 1.5,
    dirColor: 0xffdf99,
    dirIntensity: 1.55,
    rimColor: 0xff3300,
    rimIntensity: 0.78,
    moonColor: 0xffc83d,
    haloColor: 0xff2a00,
    accentHex: '#ffd166',
    weatherPrimary: 'embers', // rising golden fire embers!
    weatherSecondary: 'ash', // drifting crimson-gold ash
    petalColor: 0xffc83d,
    rainColor: 0xff4d1a,
    bossName: 'KURO-RYU // IMPERIAL DRAGON',
  },
  {
    id: 'frost',
    roman: 'III',
    name: 'GLACIAL CARAPACE',
    subtitle: 'FROZEN HIVE // ARCTIC INSECTOID SWARM',
    faction: 'frost_bug',
    skyColor: 0x0c192b,
    fogColor: 0x132640,
    fogDensity: 0.011,
    hemiSky: 0xd9f2ff,
    hemiGround: 0x264166,
    hemiIntensity: 1.65,
    dirColor: 0xffffff,
    dirIntensity: 1.5,
    rimColor: 0x38e8ff,
    rimIntensity: 0.65,
    moonColor: 0xc2f6ff,
    haloColor: 0x7dd3fc,
    accentHex: '#7dd3fc',
    weatherPrimary: 'snow', // falling crisp snowflakes
    weatherSecondary: 'blizzard', // slanting ice flecks
    petalColor: 0xf0fbff,
    rainColor: 0x99ecff,
    bossName: 'HIVEMIND SCARAB QUEEN',
  },
  {
    id: 'verdant',
    roman: 'IV',
    name: 'VERDANT OVERGROWTH',
    subtitle: 'BIO-MECHA SANCTUM // TOXIC EMERALD HORDE',
    faction: 'bio_jungle',
    skyColor: 0x061611,
    fogColor: 0x082018,
    fogDensity: 0.0115,
    hemiSky: 0x80ffbe,
    hemiGround: 0x163322,
    hemiIntensity: 1.5,
    dirColor: 0xd4ffab,
    dirIntensity: 1.45,
    rimColor: 0x10ffb0,
    rimIntensity: 0.72,
    moonColor: 0x34ff9a,
    haloColor: 0xd9f99d,
    accentHex: '#10ffb0',
    weatherPrimary: 'fireflies', // floating lime-gold spore fireflies
    weatherSecondary: 'spores', // emerald drifting pollen
    petalColor: 0xd9ff66,
    rainColor: 0x10ffb0,
    bossName: 'KODAMA PRIME // APEX',
  },
];

export function getRealmForWave(wave, startRealmOffset = 0) {
  // Transitions to a new Realm every 4 waves (after conquering each Realm's Boss on Waves 4, 8, 12, 16...)
  const realmIdx = (Math.floor((wave - 1) / WAVES_PER_REALM) + startRealmOffset) % REALMS.length;
  return REALMS[realmIdx];
}

export function getRealmPhase(wave) {
  return ((wave - 1) % WAVES_PER_REALM) + 1;
}
