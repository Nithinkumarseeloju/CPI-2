import * as T from 'three'

// An articulated, original sculpture. Each finger follows a smooth knuckle curve.
export function addWorldHand(root) {
  const hand = new T.Group()
  const silver = new T.MeshStandardMaterial({color:'#adc3cb',roughness:.32,metalness:.58})
  const palm = new T.Mesh(new T.SphereGeometry(1,32,24),silver)
  palm.scale.set(.87,1.05,.29)
  hand.add(palm)
  const wrist = new T.Mesh(new T.CylinderGeometry(.53,.43,1.55,32),silver)
  wrist.scale.z=.6
  wrist.position.set(.04,-1.2,-.04)
  hand.add(wrist)
  const fingers = [[-.63,.49,1.2,-.23],[-.24,.78,1.48,-.09],[.17,.80,1.57,.05],[.56,.63,1.32,.17],[.73,-.10,1.06,.62]]
  for(const [x,y,length,spread] of fingers){
    const joint=new T.Group()
    joint.position.set(x,y,.01)
    const points=[[0,0,0],[spread*.35,length*.42,.06],[spread*.82,length*.78,.2],[spread,length,.36]].map(p=>new T.Vector3(...p))
    const radius=x>.7?.18:.144
    const finger=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),24,radius,14,false),silver)
    const tip=new T.Mesh(new T.SphereGeometry(radius,14,12),silver)
    tip.position.copy(points.at(-1))
    joint.add(finger,tip);hand.add(joint)
  }
  hand.position.set(2.9,.55,-1);hand.scale.setScalar(1.25);root.add(hand)
  return (time,pointer,angle)=>{
    hand.position.y=.55+Math.sin(time*.49)*.16
    hand.rotation.set(.32+pointer.y*.22,.5+Math.sin(time*.28+angle)*.35,-.68+pointer.x*.12)
    hand.children.slice(2).forEach((joint,i)=>joint.rotation.x=.06*Math.sin(time*.7+i*.45))
  }
}
