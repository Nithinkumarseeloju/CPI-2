import {downloadReport,interpretation} from './report'
import { example } from './example'
import { createViewer } from './viewer'
const scales={davis:'pKd · Dissociation affinity',metz:'pKi · Inhibition affinity',kiba:'KIBA · Integrated bioactivity'}
export function projectMarkup(){return `<section class="dataset-hero"><p class="eyebrow">A molecular workspace</p><h1 tabindex="-1">Project</h1><p class="dataset-note">Choose a model. Explore the interaction.</p><div class="dataset-cards">${['davis','kiba','metz'].map((name,i)=>`<button class="dataset-card" data-dataset="${name}" aria-pressed="${i===0}"><span class="card-orbit" aria-hidden="true">${['◈','⌬','◇'][i]}</span><strong>${name==='kiba'?'KIBA':name[0].toUpperCase()+name.slice(1)}</strong><span>${scales[name]}</span><span class="selected-label">${i===0?'Selected':'Select dataset'}</span></button>`).join('')}</div><a class="pill-link" href="#workspace">Enter the workspace</a></section><section class="workspace" id="workspace"><h2 class="work-title">Discovery starts<br>with <em>a pair.</em></h2><div class="grid"><form class="panel" id="prediction"><h3>Your molecular pair</h3><label>Compound SMILES<textarea id="smiles" rows="2" required spellcheck="false"></textarea></label><label>Protein sequence or FASTA<textarea id="sequence" rows="5" required spellcheck="false"></textarea></label><label>Dataset sample<select id="dataset-sample"><option value="">Loading samples?</option></select></label><button type="button" id="load-sample">Load selected dataset sample</button><p id="sample-status" class="notice" role="status"></p><button type="button" id="example">Load Erlotinib–EGFR example</button><label style="margin-top:24px">3D route<select id="method"><option value="dock">Predict a pose with AutoDock Vina</option><option value="experimental">Experimental structure · exact pair only</option></select></label><p class="notice">Docking uses a compatible receptor or attempts ESMFold and P2Rank for a new sequence. A pose cannot be guaranteed for every pair.</p><p id="connection-status" role="status">Checking prediction service…</p><details id="service-diagnostics" hidden><summary>3D service limitations</summary><p id="service-details" class="status"></p></details><button class="primary" type="submit" id="predict">Predict score and 3D</button><button type="button" id="cancel" hidden>Cancel request</button></form><section class="panel" aria-label="Prediction result"><h3>The result</h3><div id="score" class="score">—</div><div id="binding-category" class="binding-category" hidden role="status"><span>Predicted binding category</span><strong id="binding-label"></strong><p id="binding-thresholds"></p></div><div id="score-details" class="result-details">Your prediction will appear here.</div><meter id="score-scale" hidden></meter><p id="job-status" class="status" role="status"></p><p id="provenance" class="status"></p><div class="actions"><button id="retry" hidden>Retry 3D job</button></div><button id="report" disabled>Download PDF</button><p id="report-status" class="status" role="status">Run a prediction to enable your PDF report.</p><div id="downloads" class="actions" hidden><a id="ligand-file">Download ligand SDF</a><a id="protein-file">Download receptor PDB</a></div></section></div><section class="viewer-section"><h2 class="work-title">See the <em>connection.</em></h2><div class="viewer-layout"><aside class="panel"><label>PDB ID<input id="pdb" maxlength="4" placeholder="e.g. 10gs"></label><button id="load-pdb">Load</button><h3 id="complex-title" style="margin-top:30px">No structure selected</h3><p id="complex-detail" class="notice"></p><p id="counts" class="notice"></p><div class="checks">${[['context','Nearby waters, ions and cofactors'],['full','Full protein ribbon'],['surface','Pocket surface'],['contacts','Distance contacts ≤ 4 Å'],['distance-labels','Atom labels and distances']].map(([id,label])=>`<label><input type="checkbox" id="${id}" ${['contacts','full'].includes(id)?'checked':''}>${label}</label>`).join('')}</div><button id="focus">Focus on binding pocket</button></aside><div><div id="molecule" class="viewer-canvas" aria-label="Interactive protein ligand structure"></div><p id="viewer-status" class="status" role="status">Load a structure or run a prediction.</p><p class="legend">Gold · compound &nbsp; Teal · protein pocket &nbsp; Blue · distance contacts<br>Drag to rotate · Scroll to zoom · Hover to identify residues</p></div></div><section class="panel"><h3>Pocket contacts</h3><p class="notice">Nearest ligand distances within 4 Å. Distance alone does not establish an interaction type.</p><div id="contact-list" class="contact-list"></div><h3 style="margin-top:25px">Calculated interaction types</h3><div id="assigned-list" class="status">Unavailable until structure analysis is returned.</div></section></section><section class="panel assist"><h3>Ask about this result</h3><div class="actions">${['How much should I trust this number?','What do the pocket residues tell me?'].map(q=>`<button data-question="${q}">${q}</button>`).join('')}</div><label>Your question<input id="question" placeholder="Ask about the current result"></label><button id="assist">Assist</button><p id="answer" class="status" role="status">Run a prediction to provide context.</p></section></section>`}
// The server keeps a mutable dropout model per dataset. Let an in-flight
// inference finish even if the user edits the form, and discard stale results.
let lastInference=Promise.resolve()
function serializeInference(dataset,signal,run){
  if(navigator.locks)return navigator.locks.request('bindsight-affinity-'+dataset,{signal},run)
  const next=lastInference.then(()=>{
    signal.throwIfAborted()
    return run()
  })
  lastInference=next.catch(()=>{})
  return next
}
export function mountWorkbench(){
  const el=id=>document.getElementById(id)
  const lifecycle=new AbortController();
  let abort=new AbortController(),version=0,score=null,disposed=false,assistVersion=0,pdbVersion=0,poseLinked=false
  let dataset="davis",sampleVersion=0,samples=[]; const viewer=createViewer(el)
  async function api(path,body,signal=abort.signal){let response;try{response=await fetch(path,{signal:AbortSignal.any([signal,AbortSignal.timeout(180000)]),...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})})}catch(error){if(error.name==='AbortError')throw error;if(error.name==='TimeoutError')throw Error('The request timed out. Retry when the service is ready.');throw Error('The backend is unavailable. Check that the project services are running.')}const data=await response.json().catch(()=>null);if(!response.ok)throw Error(typeof data?.detail==='string'?data.detail:Array.isArray(data?.detail)?data.detail.map(e=>e.msg).join('; '):response.status>=500?'The prediction service is unavailable. Start the backend and retry.':`Request failed (HTTP ${response.status}).`);if(!data)throw Error('The server returned an invalid response.');return data}
  function query(){return {dataset,smiles:el('smiles').value.trim(),sequence:el('sequence').value.split(/\r?\n/).filter(line=>!line.trimStart().startsWith('>')).join('').replace(/[\s0-9]/g,'').toUpperCase(),method:el('method').value}}
  function invalidate(){version++;pdbVersion++;poseLinked=false;assistVersion++;abort.abort();abort=new AbortController();score=null;viewer.clear();el('score').textContent='—';el('score-details').textContent='Ready for this pair.';el('job-status').textContent='';el('provenance').textContent='';el('score-scale').hidden=true;el('binding-category').hidden=true;el('report').disabled=true;el('retry').hidden=true;el('downloads').hidden=true;el('ligand-file').hidden=false;el('ligand-file').textContent='Download ligand SDF';el('protein-file').textContent='Download receptor PDB';el('answer').textContent='Run a prediction to provide context.';el('assist').disabled=false;el('report-status').textContent='Run a prediction to enable your PDF report.';el('load-pdb').disabled=false;el('predict').disabled=false;el('predict').textContent='Predict score and 3D';el('cancel').hidden=true}
  function choose(value){dataset=value;loadSamples();document.querySelectorAll('[data-dataset]').forEach(button=>{const selected=button.dataset.dataset===value;button.setAttribute('aria-pressed',selected);button.querySelector('.selected-label').textContent=selected?'Selected':'Select dataset'});invalidate()}
  document.querySelectorAll('[data-dataset]').forEach(button=>button.onclick=()=>choose(button.dataset.dataset))
  for(const id of ['smiles','sequence','method'])el(id).addEventListener('input',invalidate)
  el('cancel').onclick=()=>{invalidate();el('job-status').textContent='Request cancelled in this browser. Server computation may finish.'}
  async function loadSamples(){
    const current=++sampleVersion,selectedDataset=dataset;
    el('load-sample').disabled=true;el('sample-status').textContent='Loading '+selectedDataset.toUpperCase()+' samples?';
    try{
      const rows=await api('/api/examples?dataset='+selectedDataset,undefined,lifecycle.signal);
      if(disposed||current!==sampleVersion)return;
      samples=rows;el('dataset-sample').replaceChildren(...rows.map((row,i)=>new Option(row.name,String(i))));
      el('load-sample').disabled=!rows.length;
      el('sample-status').textContent=rows.length?'Real pairs from the selected dataset. Select a sample, then predict.':'No samples available.';
    }catch(error){if(!disposed&&current===sampleVersion)el('sample-status').textContent=error.message}
  }
  el('load-sample').onclick=()=>{
    const sample=samples[Number(el('dataset-sample').value)];if(!sample)return;
    invalidate();el('smiles').value=sample.smiles;el('sequence').value=sample.sequence;el('method').value='dock';
    el('sample-status').textContent=sample.name+' loaded. Recorded dataset value: '+sample.label+'.';
  };
  loadSamples();
  el('example').onclick=()=>{invalidate();el('smiles').value=example.smiles;el('sequence').value=example.sequence}
  function showBinding(data){
    const category=el('binding-category'),band=String(data.band||'Not classified')
    category.hidden=false
    category.dataset.band=/^strong\b/i.test(band)?'strong':/^moderate\b/i.test(band)?'moderate':/^weak\b/i.test(band)?'weak':'unknown'
    el('binding-label').textContent=band
    const {moderate,strong}=data.bands||{}
    el('binding-thresholds').textContent=Number.isFinite(moderate)&&Number.isFinite(strong)?`${data.dataset.toUpperCase()} · Weak < ${moderate} · Moderate ${moderate}–${strong} · Strong ≥ ${strong} ${data.score_label||''}`:'The selected model did not return category thresholds.'
  }
  function reportReady(){el('report').disabled=!score;el('report-status').textContent=score?'Download your score, inputs and available structure information.':'Run a prediction to enable your PDF report.'}
  async function poll(id,v){
    let state
    const deadline=Date.now()+7*60*60*1000
    do {
      if(v!==version)return
      if(Date.now()>deadline)throw Error('The docking job is still pending. Submit this pair again to check its status.')
      state=await api('/api/jobs/'+encodeURIComponent(id))
      if(v!==version)return
      if(['queued','running'].includes(state.status)){
        const stage=state.stage||state.result?.stage
        el('job-status').textContent='3D pose · '+(stage?stage.replaceAll('_',' '):state.status)+'…'
        el('viewer-status').textContent=el('job-status').textContent
        await new Promise(resolve=>setTimeout(resolve,1200))
      }
    }while(['queued','running'].includes(state.status))
    if(state.status!=='completed'){
      const stage=state.stage||state.result?.stage||'docking'
      throw Error(state.detail||state.result?.detail||(/fold/i.test(stage)?'A folded receptor is unavailable for this sequence.':`No pose was produced during ${stage.replaceAll('_',' ')}.`))
    }
    const result=state.result
    if(result?.pose_available!==true)throw Error('The job completed without usable bound coordinates.')
    const artifact=new URL(result.artifact_base||'',location.origin)
    if(!result.artifact_base||artifact.origin!==location.origin||artifact.pathname.replace(/\/$/,'')!=='/api/jobs/'+encodeURIComponent(id)+'/files')throw Error('The backend returned an invalid artifact URL.')
    const base=artifact.pathname.replace(/\/$/,'')
    if(!await viewer.load(base,abort.signal)||v!==version)return
    poseLinked=true
    const energy=result?.docking?.selected_vina_score_kcal_mol
    el('provenance').textContent=[result?.route,result?.docking?.pocket_source,Number.isFinite(energy)?'Vina docking energy '+energy+' kcal/mol':'',result?.warnings?.some(w=>w.stage==='contacts')?'Chemical contact analysis unavailable.':''].filter(Boolean).join(' · ')
    el('job-status').textContent=viewer.rendered?'Predicted docking pose available.':'Docked coordinates available for download.'
    el('downloads').hidden=false
    el('ligand-file').hidden=false
    el('ligand-file').href=base+'/ligand.sdf'
    el('protein-file').textContent='Download receptor PDB'
    el('protein-file').href=base+'/protein.pdb'
    reportReady()
  }
  function poseError(error,v){
    if(v!==version||error.name==='AbortError')return
    viewer.clear()
    el('job-status').textContent='3D pose unavailable · '+error.message
    el('viewer-status').textContent=error.message
    el('retry').hidden=false
    reportReady()
  }
  async function structure(q,v,retry=false){
    try{
      el('retry').hidden=true
      poseLinked=false;viewer.clear()
      el('downloads').hidden=true
      el('job-status').textContent=q.method==='dock'?'Submitting docking job…':'Checking experimental structures…'
      if(q.method==='dock'){
        const data=await api('/api/jobs',{...q,no_cache:retry})
        if(v!==version)return
        if(!data.id)throw Error('The docking service returned no job identifier.')
        await poll(data.id,v)
      }else{
        const site=await api('/api/experimental/pose',q)
        if(v!==version||!await viewer.loadSolved(site.pdb_id,abort.signal,site)||v!==version)return
        poseLinked=true
        el('job-status').textContent=viewer.rendered?'Experimental complex available.':'Experimental coordinates available for download.'
        el('downloads').hidden=false
        el('ligand-file').hidden=true
        el('protein-file').href='/api/structures/'+encodeURIComponent(site.pdb_id)+'.pdb'
        el('protein-file').textContent='Download bound complex PDB'
        reportReady()
      }
    }catch(error){poseError(error,v)}
  }
  el('prediction').onsubmit=async event=>{
    event.preventDefault()
    if(el('predict').disabled)return
    invalidate()
    const q=query(),v=version,lines=el('sequence').value.trim().split(/\r?\n/)
    if(lines.slice(1).some(line=>line.trimStart().startsWith('>'))){
      el('job-status').textContent='Submit one FASTA sequence at a time, with the header on the first line.'
      return
    }
    if(!q.smiles||q.sequence.length<20||/[^ACDEFGHIKLMNPQRSTVWY]/.test(q.sequence)){
      el('job-status').textContent='Enter compound SMILES and at least 20 standard amino acids.'
      return
    }
    el('load-pdb').disabled=true
    el('predict').disabled=true
    el('predict').textContent='Predicting…'
    el('cancel').hidden=false
    el('score-details').textContent='Calculating affinity…'
    el('job-status').textContent='Starting structure workflow…'
    const scorePromise=serializeInference(q.dataset,abort.signal,()=>api('/api/predict',q,AbortSignal.timeout(180000))).then(data=>{if(v!==version)return;if(!Number.isFinite(data.score))throw Error('Prediction response is missing a numeric score.');if(data.dataset!==q.dataset)throw Error('The backend returned a different dataset. Please retry.');score=data;showBinding(data);el('score').textContent=`${data.score.toFixed(3)} ${data.score_label||''}`;const details=[q.dataset.toUpperCase()+' · Perceiver CPI',interpretation[q.dataset],Number.isFinite(data.confidence)?`Prediction spread ±${data.confidence.toFixed(3)}${data.confidence_label?' · '+data.confidence_label:''}`:null,Number.isFinite(data.similarity_to_training)?`Similarity to training ${data.similarity_to_training}`:null,data.source_measurements?.length?'Source measurements '+data.source_measurements.map(m=>m.original_score).join(', '):null,data.truncated?`The model uses ${data.sequence_limit} tokens from ${data.sequence_tokens}.`:null,...(data.warnings||[])].filter(Boolean);el('score-details').textContent=details.join('\n');if(Number.isFinite(data.bands?.moderate)&&Number.isFinite(data.bands?.strong)){const meter=el('score-scale');meter.hidden=false;meter.min=Math.min(data.score,data.bands.moderate-1);meter.max=Math.max(data.score,data.bands.strong+1);meter.low=data.bands.moderate;meter.high=data.bands.strong;meter.value=data.score;meter.setAttribute('aria-label',`Score on ${data.score_label} scale`)}reportReady()}).catch(error=>{if(v===version&&error.name!=='AbortError')el('score-details').textContent=error.message}).finally(()=>{if(v===version)reportReady()});
    await Promise.allSettled([scorePromise,structure(q,v)])
    if(v!==version)return
    el('load-pdb').disabled=false
    el('predict').disabled=false
    el('predict').textContent='Predict score and 3D'
    el('cancel').hidden=true
  }
  el('retry').onclick=async()=>{
    if(el('predict').disabled)return
    const v=version
    el('load-pdb').disabled=true
    el('predict').disabled=true
    el('cancel').hidden=false
    try {await structure(query(),v,true)} finally {if(v===version){el('cancel').hidden=true;el('load-pdb').disabled=false;el('predict').disabled=false}}
  }
  el('report').onclick=()=>{if(!score)return;try{const linked=poseLinked;downloadReport(query(),score,linked?{structure:viewer.metadata,image:viewer.snapshot()}:{});el('report-status').textContent='PDF generated.'}catch(error){el('report-status').textContent=error.message}}
  el('load-pdb').onclick=async()=>{const v=version,pv=++pdbVersion;const pdb=el('pdb').value.trim().toLowerCase();if(!/^[0-9][a-z0-9]{3}$/.test(pdb)){el('viewer-status').textContent='Enter a four-character PDB ID starting with a digit.';return}poseLinked=false;el('downloads').hidden=true;el('provenance').textContent='';el('job-status').textContent='Manual PDB selection.';assistVersion++;el('answer').textContent='Structure changed. Ask about the current view.';try{await viewer.loadSolved(pdb,abort.signal)}catch(error){if(v===version&&pv===pdbVersion&&!disposed){viewer.clear();el('viewer-status').textContent=error.message}}}
  el('assist').onclick=async()=>{if(!score){el('answer').textContent='Run a prediction first.';return}if(!el('question').value.trim()){el('answer').textContent='Enter a question about this result.';return}const v=version,a=++assistVersion;el('assist').disabled=true;el('answer').textContent='Thinking…';try{const response=await api('/api/assist',{question:el('question').value,context:{...score,structure:viewer.metadata,contacts:viewer.metadata?.contacts||[]}});if(v===version&&a===assistVersion)el('answer').textContent=response.answer||'No response returned.'}catch(error){if(v===version&&a===assistVersion)el('answer').textContent=error.message}finally{if(v===version)el('assist').disabled=false}}
  document.querySelectorAll('[data-question]').forEach(button=>button.onclick=()=>{el('question').value=button.dataset.question;el('assist').click()})
  Promise.all([api('/api/coverage',undefined,lifecycle.signal),api('/api/docking/status',undefined,lifecycle.signal)]).then(([,dock])=>{
    if(disposed)return
    el('connection-status').textContent=dock.connected?'Affinity API and 3D docking service connected.':'Affinity API connected. Docking service unavailable.'
  }).catch(error=>{if(!disposed)el('connection-status').textContent='Prediction services could not be reached.'})
  api('/api/docking/capabilities',undefined,lifecycle.signal).then(data=>{
    if(disposed)return
    const missing=data.missing||[]
    el('service-diagnostics').hidden=!missing.length
    el('service-diagnostics').open=false
    el('service-details').textContent=data.folding_environment_available===false?'Folding a new receptor is unavailable on this server. Compatible experimental receptors can still be used.':'Some docking or contact-analysis tools are unavailable.'
  }).catch(error=>{if(!disposed){el('service-diagnostics').hidden=false;el('service-details').textContent='The docking service could not report its capabilities.'}})
  api('/api/assist/status',undefined,lifecycle.signal).then(status=>{if(!disposed&&!status.available)el('answer').textContent='Assist is currently unavailable on the backend.'}).catch(()=>{})
  return ()=>{disposed=true;version++;lifecycle.abort();abort.abort();viewer.dispose()}
}

