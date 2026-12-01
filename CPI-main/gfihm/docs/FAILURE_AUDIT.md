# Docking failure audit

Read all 135 records in the gfihm SQLite jobs table.

| Status | Count |
|---|---:|
| completed | 64 |
| failed | 10 |
| superseded | 47 |
| unsupported | 14 |

| Failure stage | Count | Recorded example |
|---|---:|---|
| receptor_preparation | 5 | RuntimeError: receptor_preparation failed. |
| folding | 4 | TypeError: Got unsupported ScalarType BFloat16 |
| pose_validation | 1 | Vina found no chemically valid pose in the top P2Rank pockets. |

The folding records include two historical sequence length rejections, one BF16 export error, and one unsuccessful process with no final diagnosis. The legacy cpi3d-demo job store is in memory and historical failure counts cannot be recovered from its output folders alone.
