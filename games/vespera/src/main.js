import { CosmosRenderer } from './render/cosmos3d.js';
import { ColonySimView } from './render/colonySimView.js';
import { ColonySimulation } from './sim/engine.js';
import { Soundscape } from './audio/soundscape.js';
import { HudController } from './ui/hud.js';

const cosmosMount = document.getElementById('cosmos-mount');
const simCanvas = document.getElementById('colony-sim-canvas');

const cosmos = new CosmosRenderer(cosmosMount);
const sound = new Soundscape();

let hud = null;

const sim = new ColonySimulation({
  epochChange(epoch) {
    cosmos.setEpoch(epoch, false);
    sound.setEpochChord(epoch.visuals.audioChord);
    sound.playEpochFanfare();
    if (hud) {
      hud.showEpochBanner(epoch);
      hud.syncAll();
    }
  },
  eventTriggered(ev) {
    sound.playDispatchSwell();
    if (hud) hud.showEvent(ev);
  },
  eventResolved() {
    if (hud) hud.syncAll();
  },
  generationTurn({ generation, title }) {
    sound.playChime(440, 2.8);
    if (hud) {
      hud.showWhisper(`GENERATION ${generation} TAKES THE WATCH — ${title.toUpperCase()}`);
    }
  },
  directive({ logTitle }) {
    if (hud) hud.showWhisper(logTitle.toUpperCase());
  },
  probeLaunch() {
    cosmos.launchProbe();
  },
  vigil({ duration }) {
    cosmos.triggerVigilDarkness(duration || 5.5);
  },
  epochSurge() {
    cosmos.triggerEpochSurge();
  },
  districtSelect() {
    if (hud) hud.syncSectorInspector();
  },
  powerChange() {
    if (hud) hud.syncAll();
  },
  ending(ending) {
    sound.playEpochFanfare();
    if (hud) hud.showEnding(ending);
  },
});

const consoleDeckEl = document.getElementById('console-deck');
const mobileBayTabs = document.querySelectorAll('.mob-bay-tab');

function setMobileBay(bay) {
  if (!consoleDeckEl) return;
  consoleDeckEl.dataset.mobileBay = bay;
  mobileBayTabs.forEach((b) => b.classList.toggle('active', b.dataset.bay === bay));
  requestAnimationFrame(() => {
    cosmos.resize();
    simView.resize();
  });
}

mobileBayTabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playClick(680);
    setMobileBay(btn.dataset.bay);
  });
});

const simView = new ColonySimView(simCanvas, (districtId) => {
  sound.playClick(760);
  sim.selectDistrict(districtId);
  if (window.innerWidth <= 900) setMobileBay('sector');
});

hud = new HudController(sim, cosmos, sound, {
  onLayoutChange() {
    cosmos.resize();
    simView.resize();
  },
});

window.addEventListener('resize', () => {
  cosmos.resize();
  simView.resize();
});

// Master real-time animation & simulation loop
let lastFrame = performance.now();
let hudAccum = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - lastFrame) / 1000, 0.06);
  lastFrame = now;

  sim.tick(dt);
  cosmos.update(sim);

  if (hud.viewMode !== '3d') {
    simView.render(sim, dt);
  }

  // Smooth ~6 Hz DOM telemetry sync so tabular numbers breathe fluidly with zero layout thrash
  hudAccum += dt;
  if (hudAccum >= 0.16) {
    hudAccum = 0;
    hud.syncTelemetry();
  }
}

requestAnimationFrame(frame);
