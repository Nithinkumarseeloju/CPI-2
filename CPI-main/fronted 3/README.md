# BindSight

The active frontend is in `fronted 3`. It uses the trained affinity models, the FastAPI app and the docking service in `../perceiver-cpi-main`.

## Run on this machine

From this folder in Windows PowerShell, run

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-bindsight.ps1
```

Open [Project](http://127.0.0.1:5175/project). Choose a dataset, select **Load Erlotinib–EGFR example**, choose the 3D route, then select **Predict score and 3D**. Experimental lookup displays the deposited bound coordinates. Docking runs AutoDock Vina or reopens a completed job for the same pair. Rotate the structure by dragging, zoom with the wheel, and select a residue to inspect its nearest ligand distance.

The launcher starts or reuses both scientific services and checks the Vite proxy. The API normally uses port 8000 and the docking service uses 8010. The bundled Python runtime and Vina executable are already installed here.

## Installation, development and production

Install the JavaScript dependencies with `npm.cmd ci`. For frontend development with the services already running, use `npm.cmd run dev`. To build and inspect the production bundle, run

```powershell
npm.cmd run build
npm.cmd run preview
```

Preview serves [the built app](http://127.0.0.1:4175/project). For deployment, serve `dist` with SPA history fallback and forward `/api/*` and `/openapi.json` to FastAPI before applying that fallback. Set `BACKEND_URL` for a different local API origin. Both development and preview use that setting.

For a fresh Windows Python 3.12 environment, install the inference lock and docking dependencies below. Pass that environment’s interpreter to the launcher using `-Python`.

```powershell
python -m pip install torch==2.15.0+cpu --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements-runtime-lock.txt
python -m pip install meeko==0.8.0 gemmi==0.7.5 openbabel-wheel==3.1.1.23 lxml==6.1.3
python -m pip install --no-deps plip==3.0.1
```

PLIP imports Open Babel from the Windows wheel installed in the preceding command. Receptor folding requires the external ESMFold environment and weights, P2Rank and Java. Their locations are configured by the [scientific project setup](../perceiver-cpi-main/docs/LOCAL_SETUP.md). On the tested machine the ESMFold runtime and P2Rank directory are absent. Docking against a compatible experimental receptor works locally. The first retrieval of a new experimental PDB needs network access to RCSB.

## Pose repair and verification

The earlier frontend sent both route choices to the docking worker, whose job handler always docks. Its launcher could start an affinity API with no docking service, and completed jobs returned artifact URLs on a port whose CORS settings excluded the Vite origin. The local runtime also lacked Meeko, Gemmi, Open Babel and PLIP. Previously, the example could require a browser download even when receptor coordinates were available locally.

Experimental lookup now checks the indexed compound and target sequence, restricts the ligand to the matching chemical code and verifies contact with a matching receptor chain. The viewer selects that specific ligand instance from cached PDB coordinates. Docking jobs use a separate request and retrieve all four artifacts through the app origin. A failed structure request shows the specific reason and leaves a successful affinity score and report available.

| Erlotinib with EGFR | Experimental | AutoDock Vina |
| --- | --- | --- |
| Structure | RCSB 1M17, AQ4, chain A | Computed pose using 1M17 as receptor |
| Ligand atoms / pocket residues | 29 / 20 | 29 / 22 |
| Residues within 4 Å of ligand | 15 | 12 |
| Chemical assignments | Geometric distances shown | 7 PLIP assignments |
| Davis score | 6.739 pKd | 6.739 pKd |
| Vina energy | — | −7.128 kcal/mol |

The fresh docking computation took 32.4 seconds after receptor preparation. The score, docking energy, distance contacts and chemical assignments have separate labels. The viewer always displays the bound coordinates. The viewer image is included in the prediction PDF when it belongs to the submitted pair.

Run `node verify-rebuild.mjs` for the live browser checks. Set `BINDSIGHT_TEST_URL=http://127.0.0.1:4175` to test the production preview. The run exercises both structure routes, an unmatched experimental pair, PDF image export, menu focus and Escape, all six main route directions, history and draft restoration, the old Source bookmark, mobile routes, reduced motion and WebGL failure. [Measured results](verification/rebuild-results.json) include a short Home frame sample from headless Chrome on this laptop’s RTX 2050. The 35 measured intervals averaged about 144 frames per second. This sample covers the Home scene at 1440 × 1000. The recorded browser timings for reopening the completed docked job include cached artifacts.

[Desktop Home](verification/rebuild-home.png) · [Mobile Home](verification/rebuild-mobile.png) · [Project](verification/rebuild-project.png) · [About](verification/rebuild-about.png) · [Experimental pose](verification/rebuild-experimental.png) · [Docked pose](verification/rebuild-dock.png) · [Example PDF](verification/rebuild-pose.pdf) · [Motion preview](verification/rebuild-motion.webm)

## Reference and implementation

The [public asset inventory](verification/reference-inventory.json) lists 175 first-party files. Chrome fetched 168 while inspecting Home, Projects and World. Following public links in the captured pages and stylesheets added seven more. The capture includes HTML, production scripts and styles, fonts, models, textures and images. Downloaded responses are in `.runtime/unseen-public` for inspection. The file count describes what these routes and links exposed.

| Element | Observed on Unseen | Implemented in BindSight |
| --- | --- | --- |
| Home | Pale architectural scene, reflecting pool, mixed upright and italic central type | The supplied eight-chain protein ribbon scene replaces the architecture. A two-line headline responds to pointer proximity. Home fits one viewport. |
| Menu | Right panel measured 590 px at 1440 px wide and 390 px at a 390 px viewport. Desktop toggle measured 53 px. | Panel at 41vw on desktop and viewport width on mobile, a 53 px three-dot toggle, staggered links, keyboard focus handling and Escape. |
| Projects | Image grid with perspective and displaced edges during scrolling | Dataset artwork tilts with scroll velocity. Inputs, results and molecular coordinates remain steady. |
| World | Wireframe globe carrying floating portfolio imagery, dark surround and a hand cursor in the captured World view | Rotatable wireframe globe with original contour artwork, headed reading points and translucent science cards. |
| Cursor and route changes | Pointer and page states vary by target. The entry screen can interrupt direct-route inspection. | A Home hand with a separate hover bubble on each navigation link, a globe cursor over the draggable About scene, and coordinated route masks. Touch and reduced motion use native pointers. The hand artwork, bubble deformation and easing are approximations. |

The Home geometry, placement and shader motion come from the supplied `bindsight-fluid-code.zip`, adapted to the existing shared Three.js renderer. About uses the supplied Group G1590 presentation and identifies its benchmark counts as presentation figures. Login, private Notepad history, Assist and report downloads remain accessible from the workspace or expanded menu.

The recoverable pre-edit Git checkpoint is in `../frontend-backups/fronted-3-before-pose-rebuild`, commit `b99f549cf261a3a02c41d7af73f3d4dd5abc50a6`.
