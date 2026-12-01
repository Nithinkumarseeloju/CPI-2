import * as T from 'three';
// Coordinates traced in the reference's 1672 x 941 image plane. Z is inferred.
export const chains = [
 {id:'mint-diagonal',a:[650,255],b:[1475,850],r:61,w:85,turns:4.35,phase:1.0,z:100,color:'#a9e6d5',kind:'large',start:[[680,250],[705,213],[675,199],[589,214],[521,189],[496,143],[516,99],[571,77],[582,95],[552,133],[492,166],[447,179],[388,161],[298,121],[271,141],[240,174],[207,183],[187,163],[202,149],[236,157],[272,190],[273,226],[235,265],[209,293],[223,318],[277,337],[289,366],[268,391],[217,389],[167,370],[112,382],[46,432],[-20,461]],end:[[1530,870],[1621,836],[1700,858]]},
 {id:'cyan-diagonal',a:[374,369],b:[1197,829],r:42,w:64,turns:6.2,phase:.4,z:5,color:'#65cfe3',kind:'medium',start:[[384,355],[386,322],[368,302],[335,305],[296,332],[245,361],[210,358],[169,319],[130,276],[93,256],[42,254],[-30,285]],end:[[1251,875],[1337,840],[1369,856],[1372,901],[1410,910],[1475,895]]},
 {id:'mint-horizontal',a:[62,668],b:[1152,879],r:48,w:81,turns:6.35,phase:1.2,z:150,color:'#b9ebdf',kind:'large',start:[[-13,699]],end:[[1123,920],[1034,922],[962,905],[858,900],[791,883],[709,910],[632,911],[563,882],[507,907],[446,917],[396,896],[351,860],[292,849],[231,852],[201,840],[213,813],[250,790],[245,775],[211,765],[154,766],[88,788],[-20,823]]},
 {id:'teal-right',a:[1063,449],b:[1328,753],r:34,w:53,turns:3.2,phase:1.4,z:45,color:'#169b86',kind:'medium',start:[[1047,451],[1025,448],[1008,426],[987,422],[955,443],[925,460],[905,459],[897,439],[894,407],[877,394],[852,396],[823,412],[784,435]],end:[[1371,784]]},
 {id:'deep-cyan',a:[255,477],b:[1196,701],r:34,w:60,turns:5.8,phase:1.2,z:-190,color:'#129fae',kind:'large',start:[[249,451],[198,440],[151,457],[97,501],[31,526],[-20,529]],end:[]},
 {id:'deep-left',a:[-70,547],b:[663,793],r:34,w:48,turns:5.2,phase:1.9,z:-260,color:'#6ecfc8',kind:'large',start:[],end:[]},
 {id:'deep-bottom',a:[695,873],b:[1483,737],r:31,w:46,turns:5.5,phase:.7,z:-170,color:'#239c8d',kind:'large',start:[],end:[]},
 {id:'far-right',a:[1314,565],b:[1721,781],r:22,w:35,turns:4.5,phase:.8,z:-230,color:'#48b4a5',kind:'medium',start:[[1322,545],[1328,513],[1318,480],[1294,477],[1255,498],[1233,496],[1250,474],[1282,448],[1303,424],[1301,406],[1283,395],[1259,397],[1243,411],[1247,427],[1294,447],[1356,453],[1405,438],[1455,399],[1518,342],[1580,311],[1660,295]],end:[]}
];
const W=1672,H=941;
const point=(x:number,y:number,z:number)=>new T.Vector3(x-W/2,H/2-y,z);
const vertexHeader=`uniform vec3 currentDrift; uniform float fluidTime; uniform float fluidRamp; uniform float chainPhase; uniform float flex; attribute float tipWeight;
vec3 flow(vec3 p){float t=fluidTime; float q=chainPhase;
return currentDrift*flex + fluidRamp*vec3( sin(p.y*.003+t*.32+q)*5.0 + sin(p.x*.002-t*.19)*3.0, sin(p.x*.003+t*.23+q)*3.0, sin(p.x*.002+p.y*.002+t*.21+q)*4.0)*flex;}
`;
function material(color:string,phase:number,flex:number,uniforms:any,thread=false){
 const m=new T.MeshPhysicalMaterial({color,metalness:0,roughness:.38,clearcoat:.12,clearcoatRoughness:.55,side:T.DoubleSide});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms,{chainPhase:{value:phase},flex:{value:flex}});s.vertexShader=vertexHeader+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
transformed += flow(position);
transformed += fluidRamp*tipWeight*vec3(18.0*sin(fluidTime*.65-position.y*.008+chainPhase),12.0*sin(fluidTime*.48+position.x*.007),8.0*sin(fluidTime*.42+chainPhase));`);};
 m.customProgramCacheKey=()=> 'bindsight-fluid-v1';return m;
}
function ribbon(c:any){
 const a=point(c.a[0],c.a[1],c.z), b=point(c.b[0],c.b[1],c.z), axis=b.clone().sub(a).normalize(), side=new T.Vector3(-axis.y,axis.x,0), depth=new T.Vector3(0,0,1),length=a.distanceTo(b);
 const n=720, across=6,p:number[]=[],idx:number[]=[],tips:number[]=[];
 function center(u:number){const angle=c.phase+u*Math.PI*2*c.turns;return a.clone().lerp(b,u).addScaledVector(side,c.r*Math.cos(angle)).addScaledVector(depth,c.r*Math.sin(angle));}
 for(let i=0;i<=n;i++){const u=i/n,theta=c.phase+u*Math.PI*2*c.turns,radial=side.clone().multiplyScalar(Math.cos(theta)).addScaledVector(depth,Math.sin(theta)),tangent=axis.clone().multiplyScalar(length).addScaledVector(side,-c.r*Math.sin(theta)*Math.PI*2*c.turns).addScaledVector(depth,c.r*Math.cos(theta)*Math.PI*2*c.turns).normalize(),band=new T.Vector3().crossVectors(tangent,radial).normalize();
 for(let j=0;j<=across;j++){let v=j/across-.5;const pos=center(u).addScaledVector(band,v*c.w).addScaledVector(radial,(1-4*v*v)*2.5);p.push(pos.x,pos.y,pos.z);tips.push(0);if(i<n&&j<across){const k=i*(across+1)+j;idx.push(k,k+1,k+across+1,k+1,k+across+2,k+across+1);}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('tipWeight',new T.Float32BufferAttribute(tips,1));g.setIndex(idx);g.computeVertexNormals();return {geometry:g,start:center(0),end:center(1)};
}
function thread(points:T.Vector3[],radius:number){const curve=new T.CatmullRomCurve3(points,false,'centripetal'),g=new T.TubeGeometry(curve,Math.max(120,points.length*18),radius,8,false),weights=[];for(let i=0;i<=g.parameters.tubularSegments;i++)for(let j=0;j<=8;j++)weights.push(Math.pow(i/g.parameters.tubularSegments,1.7));g.setAttribute('tipWeight',new T.Float32BufferAttribute(weights,1));return g;}
function backdrop(){const canvas=document.createElement('canvas');canvas.width=1672;canvas.height=941;const ctx=canvas.getContext('2d')!;ctx.fillStyle='#5bc3b5';ctx.fillRect(0,0,W,H);
 const spots:[[number,number,number,string],...any[]]=[[1350,0,850,'#f3f9f4'],[0,130,620,'#02968e'],[980,920,720,'#008a7d'],[0,810,500,'#daf5f0'],[1672,610,600,'#28b1a8'],[750,0,520,'#b3e1da']];
 for(const [x,y,r,col] of spots){let g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}return new T.CanvasTexture(canvas);}
export function createProteinScene(){
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,3000);camera.position.z=1200;scene.background=backdrop();scene.fog=new T.Fog('#60c5b8',1250,2000);
 scene.add(new T.HemisphereLight('#ffffff','#25877e',2.25));const key=new T.DirectionalLight('#ffffff',3.5);key.position.set(-500,800,900);scene.add(key);const fill=new T.DirectionalLight('#b5f5ff',1.1);fill.position.set(700,100,400);scene.add(fill);
 const uniforms={fluidTime:{value:0},fluidRamp:{value:0},currentDrift:{value:new T.Vector3()}},meshes:T.Mesh[]=[];
 chains.forEach((c,i)=>{const geo=ribbon(c),mat=material(c.color,i*.71,c.kind==='large'?.75:1.1,uniforms);const m=new T.Mesh(geo.geometry,mat);scene.add(m);meshes.push(m);
 for(const [path,base] of [[c.start,geo.start],[c.end,geo.end]] as [number[][],T.Vector3][]){if(!path.length)continue;const pts=[base.clone(),...path.map((p,j)=>point(p[0],p[1],c.z+Math.sin(j*.7)*6))];const th=new T.Mesh(thread(pts,c.z<0?1.15:1.65),mat);scene.add(th);meshes.push(th);}});

 function render(renderer:T.WebGLRenderer,width:number,height:number,time:number,travel:number){
   const aspect=width/height,viewWidth=Math.min(W,H*aspect),viewHeight=viewWidth/aspect;
   camera.left=-viewWidth/2;camera.right=viewWidth/2;camera.top=viewHeight/2;camera.bottom=-viewHeight/2;
   camera.zoom=1+travel*.08;camera.updateProjectionMatrix();
   uniforms.fluidTime.value=time;uniforms.fluidRamp.value=1-Math.exp(-time*.6);
   uniforms.currentDrift.value.set(Math.sin(time*.17)*1.5,Math.sin(time*.13)*.8,Math.sin(time*.11));
   renderer.render(scene,camera);
 }
 function dispose(){
   const materials=new Set<T.Material>();
   meshes.forEach(mesh=>{mesh.geometry.dispose();materials.add(mesh.material as T.Material)});
   materials.forEach(material=>material.dispose());(scene.background as T.Texture).dispose();
 }
 return {render,dispose};
}
