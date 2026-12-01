const chapters=[
 ['Using BindSight',`Select Davis, KIBA or Metz on Project.`,`Enter the compound as SMILES and paste a protein sequence or FASTA record.`,`Choose experimental lookup to inspect a solved complex, or docking to search for a plausible pose. Run the prediction and read the score on the selected dataset’s scale.`,
  `When coordinates are available, rotate the complex, focus on the pocket and select a residue to inspect its distance from the ligand.`,`Download the coordinates or the PDF to keep the inputs, score and available structural evidence together.`],
 ['A compound and its target',`A protein is a folded chain of amino acids. A binding pocket is the region where a ligand, such as a small drug molecule, makes contact with it.`,`SMILES records the molecule’s atoms and bonds as text. The sequence records the order of the protein’s residues.`,
  `Affinity describes how strongly two partners associate under a given set of conditions. A pose describes their positions in three dimensions.`,`A score can help prioritize pairs for laboratory testing even when nobody has measured a structure for the pair.`],
 ['How the model reads a pair',`PerceiverCPI encodes the compound as a molecular graph and fingerprint. Directed message passing aggregates information along chemical bonds. A separate encoder represents the protein sequence. Nested cross-attention lets the model weight relationships between these representations before regression produces a score on the training dataset’s scale.`],
 ['Reading the three scales',`Davis reports pKd. Kd is the equilibrium dissociation constant. A smaller Kd indicates tighter binding under the assay conditions, so a higher pKd indicates stronger binding. The Group G1590 presentation lists 30,056 Davis pairs spanning 5.0–10.8 pKd.`,
  `Metz reports pKi. Ki is an inhibition constant, and a lower Ki generally indicates stronger inhibition in the assay. The presentation lists 35,259 pairs spanning 4.0–11.1 pKi. IC50 is the concentration that reduces the measured response by half. Its value depends on assay conditions.`,
  `KIBA integrates measurements that include Ki, Kd and IC50 on its own numerical scale. The presentation lists 117,657 pairs spanning 0.0–17.2. Compare predictions within one dataset. PDBbind serves a different purpose by pairing affinities with experimentally solved complexes. The slides report 6,689 complexes after the base paper’s filtering.`],
 ['From sequence to coordinates',`Experimental lookup checks the compound, the recorded target and a contacting protein chain. For docking, a compatible experimental receptor can supply the pocket. With the folding tools installed, ESMFold can generate a receptor from sequence and P2Rank can nominate pockets. Meeko prepares the structures, then AutoDock Vina searches and ranks ligand arrangements. Its energy estimate belongs to the docking calculation.`,
  `The viewer measures distances directly in the displayed pose. When PLIP succeeds it separately assigns interaction types using chemical and geometric rules. Fold quality, protonation, pocket choice and missing cofactors can all change the result.`],
 ['Evaluating a prediction',`Mean squared error measures the average squared score error. Its square root, RMSE, returns to the dataset’s units. The concordance index measures ranking.`,`Novel-pair, novel-compound, novel-protein and novel-hard splits ask how well the model generalizes when different parts of a pair are unfamiliar.`,
  `The slides propose precision, recall and area under the precision–recall curve for decisions at a cutoff. For poses they propose redocking RMSD, the fraction below 2 Å and pocket agreement.`,`The slide example of 6.9 ± 0.3 illustrates a proposed borderline decision. The live score uses the selected model’s configured bands and reports Monte Carlo dropout spread. Laboratory measurements are needed to establish activity.`]
]
const cardChapters=new Set([2,3,4])
function paragraphs(points){return points.map(text=>`<p>${text}</p>`).join('')}
function section([title,...points],index){
  if(cardChapters.has(index))return `<article class="world-card chapter" tabindex="0"><h2>${title}</h2>${paragraphs(points)}</article>`
  const list=index===0?'ol':'ul'
  return `<section class="editorial chapter" ${index===0?'id="how-to"':''}><h2>${title}</h2><${list} class="reading-points">${points.map(point=>`<li>${point}</li>`).join('')}</${list}></section>`
}
export const about=()=>`<section class="world-hero"><h1 tabindex="-1"><span>BINDSIGHT</span> <em>WORLD</em></h1><a href="#how-to" class="pill-link">Explore the science</a></section>
  <div class="world-reading">${chapters.slice(0,2).map(section).join('')}
  <div class="world-grid">${chapters.slice(2,5).map((chapter,i)=>section(chapter,i+2)).join('')}</div>
  ${section(chapters[5],5)}
  <section class="editorial chapter" id="sources" tabindex="-1"><h2>Sources</h2><div><p>Group G1590, <em>Perceiver CPI</em>, final project presentation. Dataset sizes and ranges above are those reported in the presentation.</p><a class="source-row" href="https://github.com/dmis-lab/PerceiverCPI">Perceiver CPI implementation</a><a class="source-row" href="https://www.rcsb.org/structure/1M17">RCSB PDB · Erlotinib bound to EGFR</a><a class="source-row" href="/project" data-route>Open Project</a></div></section></div>`
export function mountAbout(){
  const motion=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)')
  const events=new AbortController()
  for(const card of document.querySelectorAll('.world-card')){
    card.addEventListener('pointermove',event=>{
      if(!motion.matches||event.pointerType==='touch')return
      const box=card.getBoundingClientRect()
      const x=(event.clientX-box.left)/box.width-.5,y=(event.clientY-box.top)/box.height-.5
      card.style.setProperty('--tilt-x',(-y*4)+'deg')
      card.style.setProperty('--tilt-y',(x*4)+'deg')
    },{signal:events.signal})
    card.addEventListener('pointerleave',()=>{card.style.removeProperty('--tilt-x');card.style.removeProperty('--tilt-y')},{signal:events.signal})
  }
  return ()=>events.abort()
}
