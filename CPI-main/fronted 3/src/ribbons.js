import * as T from 'three'
// Decorative ribbon forms only. Scientific coordinates are confined to viewer.js.
export function addWorldRibbons(root){
 const ribbons=[]
 for(let j=0;j<4;j++){
  const vertices=[],indices=[],segments=180
  for(let i=0;i<=segments;i++){
   const t=i/segments*Math.PI*8,r=.75+.18*Math.sin(t*.55+j),x=Math.cos(t)*r,y=(i/segments-.5)*8,z=Math.sin(t)*r
   for(const side of [-1,1])vertices.push(x+Math.cos(t)*side*.2,y+side*.08,z+Math.sin(t)*side*.2)
   if(i<segments){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2)}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({color:['#64aaa5','#a99bbd','#8bbaae','#6486a9'][j],metalness:.45,roughness:.3,side:T.DoubleSide})
  const ribbon=new T.Mesh(geometry,material);ribbon.position.set(j%2?7:-7,j<2?3:-4,-2-j);ribbon.rotation.set(.3,j*.7,j%2?.55:-.5);ribbon.userData.base=geometry.attributes.position.array.slice();root.add(ribbon);ribbons.push(ribbon)
 }
 return t=>ribbons.forEach((r,j)=>{r.rotation.y=j*.7+Math.sin(t*.15+j)*.3;const p=r.geometry.attributes.position,base=r.userData.base;for(let i=0;i<p.count;i++){const k=i*3;p.setXYZ(i,base[k]+Math.sin(base[k+1]*.75+t*.6+j)*.22,base[k+1],base[k+2]+Math.sin(base[k+1]*.6+t*.4+j)*.18)}p.needsUpdate=true})
}
