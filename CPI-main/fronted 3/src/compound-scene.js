import * as T from 'three'

// The original procedural sculpture from gfihm/viewer/experience/scene-txdEDDbL.js.
// It is decorative; prediction coordinates are rendered only by viewer.js.
export function createCompoundScene() {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .1, 100)
  scene.background = new T.Color('#f6c8c3')
  scene.fog = new T.FogExp2('#deb7b1', .027)
  scene.add(new T.HemisphereLight('#fff2da', '#6d675c', 1.8))
  const key = new T.DirectionalLight('#fff1de', 3)
  key.position.set(-5, 8, 6); scene.add(key)
  const fill = new T.DirectionalLight('#eda5ac', 1.8)
  fill.position.set(5, 2, -5); scene.add(fill)
  const compound = new T.Group(); scene.add(compound)
  const atom = new T.MeshStandardMaterial({color:'#b7bd99', metalness:.38, roughness:.23})
  const accent = new T.MeshStandardMaterial({color:'#dba78e', metalness:.35, roughness:.28})
  const bond = new T.MeshStandardMaterial({color:'#c5ba98', metalness:.65, roughness:.27})
  const sphere = new T.SphereGeometry(1, 32, 24), cylinder = new T.CylinderGeometry(.045,.045,1,8), positions=[]
  function connect(a,b) {
    const mesh = new T.Mesh(cylinder,bond)
    mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.scale.y=a.distanceTo(b)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize())
    compound.add(mesh)
  }
  for(let i=0;i<34;i++) {
    const angle=i*.66, radius=2.1+.55*Math.sin(i*1.7)
    const position=new T.Vector3(Math.cos(angle)*radius,(i/33-.5)*5.8,Math.sin(angle)*radius)
    positions.push(position)
    const mesh=new T.Mesh(sphere,i%5===0?accent:atom)
    mesh.position.copy(position); mesh.scale.setScalar(.28+.23*(.5+.5*Math.sin(i*2.4)))
    compound.add(mesh)
    if(i>0)connect(positions[i-1],position)
    if(i>8&&i%3===0)connect(positions[i-8],position)
  }
  const arch=new T.Mesh(new T.TorusGeometry(5.1,.3,16,100,Math.PI),new T.MeshStandardMaterial({color:'#c0baa0',roughness:.65}))
  arch.position.set(0,-2.5,-3); scene.add(arch)
  const floor=new T.Mesh(new T.CircleGeometry(50,64),new T.MeshStandardMaterial({color:'#d4b1a1',roughness:.9}))
  floor.rotation.x=-Math.PI/2;floor.position.y=-4;scene.add(floor)
  const orbit=new T.Mesh(new T.TorusGeometry(3.6,.018,6,100),bond)
  orbit.rotation.x=1.2;compound.add(orbit)
  const particles=[];let seed=19
  for(let i=0;i<540;i++){seed=seed*16807%2147483647;particles.push(((seed-1)/2147483646-.5)*24)}
  const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(particles,3)),new T.PointsMaterial({color:'#fff0d0',size:.035,transparent:true,opacity:.5,depthWrite:false}))
  scene.add(dust)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), raycaster=new T.Raycaster(), pointer=new T.Vector2()
  let hover=false,drag=false,lastX=0,lastY=0,rotation=0,tilt=0,previous=0,speed=0
  const interactive=e=>!e.target.closest('a,button,input,textarea,select,header,#menu,.account-panel,.hero-copy')
  function move(e){
    pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    raycaster.setFromCamera(pointer,camera)
    hover=interactive(e)&&raycaster.intersectObjects(compound.children).length>0
    if(drag){rotation+=(e.clientX-lastX)*.008;tilt=Math.max(-.8,Math.min(.8,tilt+(e.clientY-lastY)*.005))}
    lastX=e.clientX;lastY=e.clientY
  }
  function down(e){move(e);if(hover&&e.button===0){drag=true;e.preventDefault()}}
  function up(){drag=false}
  function leave(){hover=false;drag=false}
  window.addEventListener('pointermove',move);window.addEventListener('pointerdown',down)
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',leave);window.addEventListener('blur',leave)
  function render(renderer,width,height,time,travel) {
    const dt=Math.max(0,Math.min(time-previous,.05));previous=time
    speed+=((hover||drag||reduced.matches?0:.1)-speed)*Math.min(1,dt*7)
    rotation+=speed*dt
    compound.rotation.set(tilt,rotation,-.35+(reduced.matches?0:Math.sin(time*.3)*.045))
    const mobile=width<700
    compound.position.set(mobile?0:3,mobile?-1.6:0,reduced.matches?0:Math.sin(time*.25)*.1)
    compound.scale.setScalar(mobile?.75:1)
    camera.aspect=width/height;camera.position.set(0,1,mobile?22:18)
    camera.position.z-=travel*2;camera.lookAt(0,-.1,0);camera.updateProjectionMatrix()
    dust.rotation.y=reduced.matches?0:time*.012
    renderer.render(scene,camera)
  }
  function dispose(){
    window.removeEventListener('pointermove',move);window.removeEventListener('pointerdown',down)
    window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',leave);window.removeEventListener('blur',leave)
    const geometries=new Set(),materials=new Set()
    scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material)})
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose())
  }
  return {render,dispose}
}
