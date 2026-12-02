# QQDBROWN ARCADE

Zero-build 3D WebGL multi-game arcade hosted on GitHub Pages at **https://qqdbrown.github.io/moe_platoon/**.

## Cabinets Online

Both games support **Desktop (Mouse & Keyboard)** and **Mobile Touch Phones (Portrait & Landscape)** with custom on-screen virtual joysticks, tactile combat buttons, and responsive HUDs.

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

## Play Locally (Windows)
Double-click `start.bat` (or run `powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8080`) and open `http://localhost:8080/`.

## Updating Games From Standalone Dev Folders
If you iterate on `chibi-tank-game` or `neon-ronin` separately, run:
```powershell
powershell -ExecutionPolicy Bypass -File .\sync-games.ps1
```
Then commit and push to `main` to publish the updated arcade to GitHub Pages.
