# MOE PLATOON

A zero-build 3D cel-shaded anime tank action game built with Three.js and native ES Modules, tuned to run smoothly on integrated/low-end hardware (`POTATO | FAST | HIGH` quality tiers).

## Features
- **Live 3D Title Diorama & Physical Forward Base (`HQ-00`)**: Roll physically along painted runway chevrons to the **3D Twin-Rotor VTOL Dropship** (left) for Campaign Dispatch, the **Live-Fire Proving Range** (ahead), or into the **3D Armored Hangar Bay** (right) to swap units & invest Skill Points.
- **5 Chibi Anime Commanders**: Alice (`Rapid Volley`), Momo (`Heavy HE Shell`), Kuroha (`Overdrive`), Yuki (`AP Rail Shot`), and unlockable **Sora** (`Seeker Salvo` — unlocked by clearing Campaign I).
- **4 Heavy Armored Tanks**: Centurion Mk.I, M24 Chaffee, **Tiger I Heavy** (equipped with an **Automated Close-Defense Roof Turret `AUTO-MG 22M`**), and Panther Ausf.G — with weighty damped suspension, zero-blindspot point-blank cannon control, and gas-tap pitch-lob gunnery.
- **Interactive Hangar Skill Trees**: Earn combat XP per Tank & Commander, earn Skill Points on level-up, and allocate upgrades across branching Skill Trees (with free Respec).
- **5 Progressive Campaigns (15 Operations Across 5 Theaters)**:
  1. **I. Woodland Front** (Woodland Valley) — clears unlock Commander Sora
  2. **II. Afrika Korps Desert** (Sahara Dunes & Mesas)
  3. **III. Frostbound Tundra** (Snowy Glacial Theater with falling 3D snow)
  4. **IV. Seawall Landing** (Amphibious LCVP Beachhead Assault)
  5. **V. Ashen Citadel** (Ruined Urban Cityscape & Apex Overlord Boss)
- **Subterranean Ground-Bursting Bug Legion (8 Combat Variants)**: Ambush waves stay buried beneath disturbed-earth mounds and seismic radar blips until breached—erupting upward out of the ground! Includes Shock Bugs, Chitin Swarmers, long-range Venom Spitters, chain-detonatable Volatile Bombers, long-range Mortar Ticks, Wasp Fliers, Stalker Mantises, and Armored Goliath Heavies + Hive Spires & Broodlord Bosses.

## Play Locally (Windows)
Double-click `start.bat` (or run `powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8080`) and open `http://localhost:8080`.

## Free Beta Deployment (GitHub Pages — Zero Build Step)
1. Create a new empty public repository on GitHub (e.g., `moe-platoon`).
2. Push this folder to `main`:
   ```powershell
   cd "C:\Users\12292\.gemini\antigravity\scratch\chibi-tank-game"
   git remote add origin https://github.com/<YOUR-USERNAME>/moe-platoon.git
   git push -u origin main
   ```
3. In your GitHub repo: **Settings -> Pages -> Build and deployment -> Source: Deploy from a branch (`main` / `/root`)**.
4. Your playable beta goes live at `https://<YOUR-USERNAME>.github.io/moe-platoon/`.
