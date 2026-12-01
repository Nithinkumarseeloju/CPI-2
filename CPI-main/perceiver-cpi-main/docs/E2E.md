# Historical reference checks

The current checkout measurements and commands are in [the local end-to-end report](../E2E.md).

These measurements were made in the gfihm reference before importing the code. The new local integration check is saved in .runtime/local_check.json.

| Pair | Route | Seconds | Contacts |
|---|---|---:|---:|
| Ubiquitin adenine probe | facebook/esmfold_v1, P2Rank predicted pockets, AutoDock Vina pose | 387.7 | 4 |
| FKBP12 benzoic acid probe | RCSB PDB 1fkl, Experimental ligand coordinates, AutoDock Vina pose | 16.2 | 10 |
| FKBP12 L-pipecolic acid probe | RCSB PDB 1fkl, Experimental ligand coordinates, AutoDock Vina pose | 13.2 | 9 |
| EGFR erlotinib | RCSB PDB 1m17, Experimental ligand coordinates, AutoDock Vina pose | 33.6 | 7 |
| EGFR gefitinib | RCSB PDB 4i22, Experimental ligand coordinates, AutoDock Vina pose | 62.8 | 7 |