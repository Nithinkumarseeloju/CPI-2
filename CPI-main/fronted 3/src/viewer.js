export function createViewer(el) {
  let viewer, protein, pocket, ligand, metadata, revision=0, initializationError=''
  const molecule=el('molecule'), status=el('viewer-status')
  try {
    if(!window.$3Dmol?.createViewer)throw Error('The 3Dmol library failed to load from /vendor/3Dmol-min.js.')
    viewer=window.$3Dmol.createViewer(molecule,{backgroundColor:'#dce8e4',antialias:true})
    if(!viewer||viewer.getRenderer().isLost()){
      viewer?.destroy()
      viewer=null
      molecule.replaceChildren()
      throw Error('WebGL context unavailable')
    }
  } catch {
    viewer=null
    molecule.replaceChildren()
    initializationError=window.$3Dmol?.createViewer?'WebGL is unavailable on this device.':'The 3D viewer library could not load.'
    status.textContent=initializationError+' Structure downloads remain available.'
  }
  function clear() {
    revision++
    metadata=protein=pocket=ligand=null
    viewer?.removeAllModels()
    viewer?.removeAllSurfaces()
    viewer?.removeAllShapes()
    viewer?.removeAllLabels()
    viewer?.render()
    el('contact-list').replaceChildren()
    el('assigned-list').replaceChildren()
    el('counts').textContent=el('complex-detail').textContent=''
    el('complex-title').textContent='No structure selected'
    status.textContent=viewer?'Load a structure or run a prediction.':initializationError+' Structure downloads remain available.'
  }
  function draw(){
    if(!viewer||!ligand||!pocket)return
    viewer.removeAllShapes();viewer.removeAllSurfaces();viewer.removeAllLabels()
    pocket.setStyle({},{stick:{radius:.12,colorscheme:'cyanCarbon'}})
    ligand.setStyle({},{stick:{radius:.22,colorscheme:'yellowCarbon'}})
    protein?.setStyle({},{})
    if(el('full').checked)protein?.setStyle({hetflag:false},{cartoon:{color:'#6e9b87',opacity:.75}})
    const target=ligand.selectedAtoms({}),atoms=pocket.selectedAtoms({})
    if(protein&&el('context').checked){
      const ids=protein.selectedAtoms({hetflag:true}).filter(a=>target.some(b=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<=5)).map(a=>a.serial)
      protein.setStyle({serial:ids},{sphere:{scale:.23}},true)
    }
    if(el('surface').checked)viewer.addSurface(window.$3Dmol.SurfaceType.VDW,{opacity:.22,color:'#45b5ad'},{model:pocket})
    if(el('contacts').checked)for(const c of metadata.contacts||[]){
      const a=target[c.ligand_atom],b=atoms[c.pocket_atom]
      if(!a||!b||c.distance>4)continue
      viewer.addLine({start:a,end:b,color:'#3859a1',dashed:true})
      if(el('distance-labels').checked)viewer.addLabel(`${c.residue}/${b.atom} · ${a.atom||a.elem} · ${c.distance.toFixed(2)} Å`,{position:{x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2},fontSize:10,backgroundColor:'#263d42'})
    }
    viewer.render()
  }
  function finish(description){
    if(!viewer){status.textContent='Coordinates available. '+initializationError;return}
    for(const [name,model] of [['receptor',protein],['pocket',pocket],['ligand',ligand]]){
      const atoms=model?.selectedAtoms({})||[]
      if(!atoms.length||atoms.some(a=>![a.x,a.y,a.z].every(Number.isFinite)))throw Error('The '+name+' file contains no usable finite 3D coordinates.')
    }
    const atoms=pocket.selectedAtoms({}),targets=ligand.selectedAtoms({})
    const position=a=>[a.x,a.y,a.z].map(n=>n.toFixed(2)).join(',')
    const receptorPositions=new Set(protein.selectedAtoms({}).map(position))
    if(!atoms.every(a=>receptorPositions.has(position(a))) ||
       !atoms.some(a=>targets.some(b=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<=6))){
      throw Error('The pocket and ligand could not be verified in the receptor coordinate frame.')
    }
    const seen=new Set()
    for(const c of [...(metadata.contacts||[])].sort((a,b)=>a.distance-b.distance)){
      if(c.distance>4||seen.has(c.residue))continue
      seen.add(c.residue)
      const button=document.createElement('button')
      button.textContent=`${c.residue} · ${c.distance.toFixed(2)} Å`
      button.onclick=()=>{const atom=atoms[c.pocket_atom];if(!atom)return;draw();const selection={model:pocket,chain:atom.chain,resi:atom.resi};viewer.addStyle(selection,{sphere:{radius:.32,color:'#af4889'}});viewer.zoomTo(selection);viewer.render()}
      el('contact-list').append(button)
    }
    const assigned=metadata.interaction_analysis?.contacts
    for(const c of assigned||[]){
      const item=document.createElement('div');item.className='interaction';item.dataset.type=c.type
      item.textContent=[c.type,c.residue,Number.isFinite(c.distance)?c.distance.toFixed(2)+' Å':''].filter(Boolean).join(' · ')
      el('assigned-list').append(item)
    }
    if(!assigned?.length)el('assigned-list').textContent=assigned?'PLIP assigned no interactions.':'No chemical interaction analysis is available for this pose.'
    pocket.setHoverable({},true,(a,v)=>{a.label=v.addLabel(`${a.chain}:${a.resn}${a.resi} · ${a.atom}`,{position:a,fontSize:12})},(a,v)=>{if(a.label){v.removeLabel(a.label);delete a.label}})
    draw();viewer.resize();viewer.zoomTo({model:[pocket,ligand]});viewer.render()
    status.textContent=description
  }
  async function read(url,signal,json=false){
    const response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(60000)])})
    if(!response.ok)throw Error(`Coordinate file ${url.split('/').pop()} unavailable (HTTP ${response.status}).`)
    const text=await response.text()
    if(json){try{return JSON.parse(text)}catch{throw Error('The pose metadata is not valid JSON. Check the artifact URL and backend proxy.')}}
    if(url.endsWith('.pdb')&&!/^(ATOM  |HETATM)/m.test(text))throw Error('The server did not return PDB coordinates for '+url.split('/').pop()+'.')
    if(url.endsWith('.sdf')&&!/M  END/.test(text))throw Error('The server did not return a valid ligand SDF file.')
    return text
  }
  async function load(base,signal){
    clear();const active=revision
    status.textContent='Loading docked coordinates…'
    const [meta,pdb,sdf,full]=await Promise.all([read(base+'/metadata.json',signal,true),read(base+'/pocket.pdb',signal),read(base+'/ligand.sdf',signal),read(base+'/protein.pdb',signal)])
    if(active!==revision)return false
    metadata=meta
    el('complex-title').textContent=meta.display_name||'Docked structure'
    el('complex-detail').textContent=meta.pose_source||'Computed pose'
    el('counts').textContent=`${meta.ligand_atoms} ligand atoms · ${meta.pocket_residues} pocket residues`
    if(viewer){pocket=viewer.addModel(pdb,'pdb');ligand=viewer.addModel(sdf,'sdf');protein=viewer.addModel(full,'pdb')}
    finish('Docked pose loaded. Distances describe the displayed coordinates.')
    return true
  }
  async function loadSolved(id,signal,site){
    clear();const active=revision
    status.textContent='Loading experimental coordinates…'
    const text=await read('/api/structures/'+encodeURIComponent(id)+'.pdb',signal)
    if(active!==revision)return false
    el('complex-title').textContent=id.toUpperCase()
    metadata={pdb_id:id,pose_source:site?'Experimental complex, matched ligand '+site.ligand_code:'Manually selected experimental structure',contacts:[]}
    if(!viewer){status.textContent='Coordinates available. WebGL is unavailable on this device.';return true}
    const lines=text.split(/\r?\nENDMDL/)[0].split(/\r?\n/).filter(l=>!/^ATOM  |^HETATM/.test(l)||[' ','A'].includes(l[16]))
    const groups=new Map()
    for(const l of lines){
      if(!l.startsWith('HETATM')||['H','D'].includes(l.slice(76,78).trim()))continue
      const key=l.slice(17,27).trim()
      if(site&&key!==site.ligand_instance)continue
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(l)
    }
    const instance=[...groups.values()].filter(g=>g.length>=6&&g.some(a=>a.slice(76,78).trim()==='C')).sort((a,b)=>b.length-a.length)[0]
    if(!instance)throw Error('No eligible bound ligand was found in these coordinates.')
    const selected=new Set(instance),code=instance[0].slice(17,20).trim()
    const model=viewer.addModel(lines.join('\n'),'pdb')
    const serials=instance.map(l=>Number(l.slice(6,11))),ligandAtoms=model.selectedAtoms({serial:serials})
    const bindingResidues=new Set(),residue=a=>[a.chain,a.resi,a.icode||''].join('|')
    const receptor=model.selectedAtoms({hetflag:false,...(site?{chain:site.chain}:{})})
    for(const a of receptor)if(ligandAtoms.some(b=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<=5))bindingResidues.add(residue(a))
    const nearby=receptor.filter(a=>bindingResidues.has(residue(a)))
    if(!nearby.length){clear();throw Error('No contacting protein residues in the selected structure.')}
    ligand=viewer.addModel();ligand.addAtoms(ligandAtoms)
    pocket=viewer.addModel();pocket.addAtoms(nearby)
    viewer.removeModel(model)
    protein=viewer.addModel(lines.filter(l=>!selected.has(l)).join('\n'),'pdb')
    metadata={pdb_id:id,pose_source:site?'Experimental complex, matched ligand '+code:'Manually selected experimental structure',contacts:[]}
    const targets=ligand.selectedAtoms({})
    for(const [i,a] of pocket.selectedAtoms({}).entries()){
      let distance=Infinity,index=0
      targets.forEach((b,j)=>{const d=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);if(d<distance){distance=d;index=j}})
      if(distance<=4)metadata.contacts.push({pocket_atom:i,ligand_atom:index,distance,residue:a.chain+':'+a.resn+a.resi})
    }
    el('complex-detail').textContent=`RCSB · ${site?'matched':'manually selected'} ligand ${code} · ${site?'target chain '+site.chain:'identity unverified'}`
    el('counts').textContent=`${targets.length} ligand atoms · ${bindingResidues.size} pocket residues`
    finish('Experimental complex loaded. '+(site?'Protein chain and ligand code matched.':'Manual PDB selection.'))
    return true
  }
  for(const id of ['context','full','surface','contacts','distance-labels'])el(id).onchange=draw
  el('focus').onclick=()=>{if(pocket){viewer.zoomTo({model:[pocket,ligand]});viewer.render()}}
  return {clear,load,loadSolved,get rendered(){return !!viewer && !viewer.getRenderer().isLost() && !!ligand},get metadata(){return metadata},snapshot(){if(!viewer||!metadata)return null;viewer.render();return viewer.pngURI()},dispose(){clear();viewer?.destroy();molecule.replaceChildren()}}
}
