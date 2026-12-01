# Run on this laptop

From PowerShell:

```powershell
Set-Location C:\my\Bindsight\perceiver-cpi-main
powershell -NoProfile -ExecutionPolicy Bypass -File .\start_local.ps1
```

Open the URL printed by the launcher. Choose **Load an example pair**, then **Predict score and 3D**, or enter a SMILES and a single protein sequence and click **Predict**. A FASTA header, digits, whitespace and lowercase sequence are accepted. The displayed score comes from the selected trained model. The docking viewer shows the generated pose and its PLIP contacts. A weak affinity score can still have a docked pose.

Both servers bind to loopback. The launcher tries 8000 and 8010, selects free ports if needed, checks both endpoints and records the actual URLs in `.runtime/local_servers.json`. It reuses its running services on subsequent launches. Verify the connection:

```powershell
$local = Get-Content .runtime/local_servers.json -Raw | ConvertFrom-Json
Invoke-RestMethod "$($local.app_url)/api/docking/status"
```

## Local files and tools

- The five trained affinity checkpoints are in `models`. The scoring code lives in `model_2d`. The optional laboratory CSVs are absent in this checkout. The site can still score a new pair and reports when laboratory comparisons are unavailable.
- The project has a Python 3.12 virtual environment at `.venv`. The launcher adds the bundled `.runtime/api-deps` to the import path. To recreate the environment on this specific laptop from the matching installed dependency set:

```powershell
py -3.12 -m venv .venv
robocopy ..\gfihm\.venv\Lib\site-packages .venv\Lib\site-packages /E /XD __pycache__ /MT:12 /R:1 /W:1
```

- The docking entry point is `predict_and_dock` in `docking/scripts/cpi_sequence_docking.py`. It validates input, looks up structures, selects a compatible receptor and pocket or runs ESMFold and P2Rank, prepares the receptor, prepares the ligand, runs Vina, exports and validates poses, and saves the selected pose. The job service then runs PLIP and prepares the viewer data.
- Vina runs on the CPU from the bundled `docking/tools/vina.exe` path. Its Python module is unnecessary. P2Rank defaults to `%LOCALAPPDATA%cpi-fold-gpup2rank_2.5.1` and supports `CPI_P2RANK_HOME`. Java is found on PATH. ESMFold uses `%LOCALAPPDATA%cpi-fold-gpuScriptspython.exe` and its existing CUDA checkpoint. `CPI_STRUCTURE_HOME` and `CPI_STRUCTURE_PYTHON` override the defaults. Open Babel and PLIP are Python imports from the project environment.
- Experimental PDB coordinates download from RCSB when first needed, then remain under `docking/processed/experimental`. Coordinates and prepared receptor/pocket caches work locally after download. A lookup hit still needs a ligand in contact with a sequence-matched chain. The app never inserts a kinase-domain pose into an extracellular fragment.
- Jobs and full failure tracebacks live in `docking/processed/cpi.sqlite`. The job status endpoint returns the stage, reason, timings and artifact base. Pose files are under `docking/processed/predicted/<id>/`, with fresh attempts in separate subdirectories. Service logs are in `.runtime`.
- The affinity model reads up to 499 residues. On the folding route, sequences above 1,022 residues use a documented sequence window. A compatible experimental structure can represent a domain of a longer query. For standard ESMFold chains, receptor preparation preserves peptide and disulfide links. It records spurious inter-residue links inferred from clashes and excludes affected search boxes. Supported small molecules must be preparable as a single ligand. A computed pose is a hypothesis.

## Run the checks

```powershell
.\.venv\Scripts\python.exe test_inputs.py
.\.venv\Scripts\python.exe try_one.py --full-egfr --no-cache
.\.venv\Scripts\python.exe try_one.py
```

`test_inputs.py` uses the running web app and downloads the artifacts to validate each pose. Add `--no-cache` to re-run completed jobs and rebuild their receptors. The full-EGFR diagnostic exercises the kinase site. The default diagnostic uses the **exact 645-residue fragment** in the prompt and writes its console output and any uncaught traceback to `try_one.log`. See the project-root `E2E.md` for measurements.
