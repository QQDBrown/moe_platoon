# QQDBROWN ARCADE

Zero-build 3D WebGL multi-game arcade hosted on GitHub Pages at **https://qqdbrown.github.io/moe_platoon/**.

## Cabinets Online

All four games support **Desktop (Mouse & Keyboard)** and **Mobile Touch Phones (Portrait & Landscape)** with responsive HUDs and touch-friendly controls.

### CAB-01 — MOE PLATOON (`./games/moe-platoon/`)
A zero-build 3D cel-shaded anime tank action game built with Three.js and native ES Modules, tuned to run smoothly across `POTATO | FAST | HIGH` quality tiers.
- **5 Chibi Anime Commanders**: Alice (`Rapid Volley`), Momo (`Heavy HE Shell`), Kuroha (`Overdrive`), Yuki (`AP Rail Shot`), and unlockable Sora (`Seeker Salvo`).
- **4 Heavy Armored Tanks**: Centurion Mk.I, M24 Chaffee, Tiger I Heavy (`AUTO-MG 22M`), and Panther Ausf.G.
- **5 Progressive Campaigns (15 Operations)**, physical Forward Base HQ-00, 3D Hangar Bay, and interactive branching Skill Trees.

### CAB-02 — KUROGANE // ZERO (`./games/kurogane-zero/`)
A pixelated 3D techno-samurai horde-slayer built with Three.js and custom pixel-outline post-processing.
- **Fluid Melee + Dual Shoulder Auto-Turrets**: 4-hit laser katana combos, projectile deflection, Iai Dash flash-cuts, and Blade Storm overdrive.
- **4 Procedurally Generated Realms**: Neon Cyber-Shrine, Emperor's Inferno, Glacial Carapace, and Verdant Overgrowth (with 4-phase wave arcs and Realm Bosses).
- **Modular Synergy Loadouts**: Combine Weapons + Supply Cores to unlock ★ Red-Star Evolutions.

### CAB-03 — VESPERA (`./games/vespera/`)
A minimalist, atmospheric long-haul space colony civilization simulation (v1 minimal edition). Guide Generation Ark **CSV-04 Vespera** across **180 light-years** and **7 cosmic epochs** toward the ocean moon Aurelia.
- **3D Observatory & Live 6-Sector Habitat Ring Simulation**: Orbit the generation ark in Three.js or switch to `SIM` / `SPLIT` architectural view with autonomous citizen motes and power flux conduits.
- **Deep-Time Civilization Loop**: Balance Reactor Grid power across 6 sectors, choose flight postures, issue directives, and navigate 21 literary narrative dispatches leading to 7 multi-axis endings.
- **Procedural Cosmic Soundscape**: Epoch-reactive Web Audio harmonic synth.

### CAB-04 — CAIRN & CROWN (`./games/cairn-and-crown/`)
An isometric sunlit-vellum tabletop fantasy grid tactics game with zero random dice.
- **Multiple Modes**: Vs. Automaton AI (3 difficulty tiers), Over the Board (local 2-player pass & play), Tactical Trials (1-turn puzzles), and Chronicle Match (AI vs AI).
- **Deterministic Tactical Laws**: Spend 2 Orders per turn to Move and Act; exploit High Ground, Flanking, Shove-Crunch, and Deep Water Drown across 4 boards and 5 fantasy warbands.

## Play Locally (Windows)
Double-click `start.bat` (or run `powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8080`) and open `http://localhost:8080/`.

## Updating Games From Standalone Dev Folders
If you iterate on `chibi-tank-game` or `neon-ronin` separately, run:
```powershell
powershell -ExecutionPolicy Bypass -File .\sync-games.ps1
```
Then commit and push to `main` to publish the updated arcade to GitHub Pages.
