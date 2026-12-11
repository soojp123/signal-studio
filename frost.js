import * as T from "./vendor/three.module.min.js";

const iceVertex = `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    vWorld = (modelMatrix * vec4(position, 1.)).xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

const iceFragment = `
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vLocal;
  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }
  float grain(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    float z0 = mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                   mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y);
    vec3 j = i + vec3(0,0,1);
    float z1 = mix(mix(hash(j),hash(j+vec3(1,0,0)),f.x),
                   mix(hash(j+vec3(0,1,0)),hash(j+vec3(1,1,0)),f.x),f.y);
    return mix(z0,z1,f.z);
  }
  void main() {
    vec3 n = normalize(vNormal);
    vec3 viewDir = normalize(cameraPosition - vWorld);
    vec3 key = normalize(vec3(-.48, .78, .43));
    float face = max(dot(n,key),0.);
    float rim = pow(1. - abs(dot(n,viewDir)),2.05);
    float sparkle = pow(max(dot(reflect(-key,n),viewDir),0.),30.);
    float dust = grain(vWorld * 21.);
    float cloud = grain(vWorld * 2.9 + vec3(grain(vWorld*5.6)));
    float seam = 1. - smoothstep(.015,.073,abs(sin(vLocal.y*19. + cloud*4.5 + vLocal.x*3.8)));
    float micro = 1. - smoothstep(.025,.095,abs(sin(vLocal.x*38. - vLocal.z*11. + cloud*4.)));
    float vein = seam * smoothstep(.43,.66,grain(vWorld*4.3)) + micro * .26 * cloud;
    float lower = 1. - smoothstep(.05,.57,vLocal.y);
    vec3 deep = vec3(.018,.10,.147);
    vec3 blue = vec3(.19,.45,.57);
    vec3 frost = vec3(.63,.84,.94);
    vec3 color = mix(deep,blue,.13 + face*.33 + cloud*.24);
    color += frost * (.36*rim + .38*vein + .21*lower + .16*sparkle);
    color += vec3(.16,.27,.31) * dust * .12;
    gl_FragColor = vec4(color, min(.96,.36 + rim*.34 + cloud*.16 + lower*.22 + vein*.20));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function crystalGeometry(radius, height, seed, count = 6) {
  const base = [];
  const crown = [];
  const phase = seed * 1.67;
  for (let i=0; i<count; i++) {
    const a = i/count*Math.PI*2 + phase;
    const spread = 1 + .19*Math.sin(i*6.1+seed*1.7);
    base.push([Math.cos(a)*spread*radius, .014*Math.sin(a*3), Math.sin(a)*spread*radius]);
    crown.push([Math.cos(a+.15)*radius*.7 + radius*.25, height*(.55+.14*Math.sin(i*2.4+seed)), Math.sin(a+.15)*radius*.76]);
  }
  const tip = [radius*.38, height, -radius*.12];
  const vertices = [];
  for (let i=0; i<count; i++) {
    const j=(i+1)%count;
    vertices.push(...base[i],...crown[i],...base[j], ...base[j],...crown[i],...crown[j]);
    vertices.push(...crown[i],...tip,...crown[j]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  return geometry;
}

function makeShelf(scene) {
  const ridge = new T.Group();
  scene.add(ridge);
  const n=60;
  const vertices=[];
  const colors=[];
  const shade = new T.Color();
  const limits = [
    [0.015,-.77],[.55,-.81],[.80,-.76],[.94,-.88],
    [1,-1.02],[.98,-1.22],[.89,-1.74],[.81,-1.94],[.013,-1.96]
  ];
  const rings = limits.map(([scale,y],row)=>Array.from({length:n},(_,i)=>{
    const a=i/n*Math.PI*2;
    const chisel=1+.075*Math.sin(6*a)+.06*Math.sin(11*a+.9)+.021*Math.cos(22*a);
    const wave = Math.sin(a*13 + row*.9)*.047 + Math.sin(a*5 + row*.8)*.073;
    return [Math.cos(a)*7.75*scale*chisel,y+wave*Math.min(1,scale*2),Math.sin(a)*5.45*scale*chisel];
  }));
  const pigments = [0xa1bdc7,0x97b9c8,0x86aab8,0x739aa9,0x517f95,0x42667c,0x325267,0x263e52,0x263e52];
  function emit(x,row) {
    vertices.push(...x);
    const tint=.87 + .13*Math.sin(x[0]*3.65+x[2]*.72) + .08*Math.sin(x[2]*6.1);
    shade.setHex(pigments[row]).multiplyScalar(tint);
    colors.push(shade.r,shade.g,shade.b);
  }
  for (let row=0;row<rings.length-1;row++) {
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      emit(rings[row][i],row); emit(rings[row][j],row); emit(rings[row+1][i],row+1);
      emit(rings[row][j],row); emit(rings[row+1][j],row+1); emit(rings[row+1][i],row+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const stone=new T.Mesh(geo,new T.MeshStandardMaterial({
    vertexColors:true, roughness:.86, metalness:.02, side:T.DoubleSide
  }));
  stone.receiveShadow=true;
  ridge.add(stone);
  return ridge;
}

export function makeFrost(scene) {
  const shelf=makeShelf(scene);
  const ice=new T.ShaderMaterial({ vertexShader:iceVertex, fragmentShader:iceFragment, transparent:true, depthWrite:false });
  const placements = [
    [-5.8,-.89,1.1,.65,2.12],[-6.25,-.96,.8,.46,1.37],[-5.58,-.9,1.58,.38,1.35],
    [-4.9,-.85,-3.31,.74,3.35],[-5.65,-.93,-2.9,.54,2.41],[-4.67,-.85,-3.77,.51,4.04],
    [5.55,-.91,-2.06,.73,3.54],[6.21,-.93,-1.85,.49,1.95],[5.4,-.89,-1.43,.44,2.18],
    [5.91,-.99,2.11,.34,1.12],[5.58,-.91,2.58,.28,.84],
    [-1.8,-.9,4.7,.5,1.19],[-2.48,-.89,4.71,.4,.7],[.87,-.87,4.26,.26,.54],
    [-2.75,-.89,-4.23,.39,1.28],[3.45,-.89,-4.43,.92,2.63]
  ];
  const shards = placements.map(([x,y,z,r,h],i)=>{
    const shard=new T.Mesh(crystalGeometry(r,h,i+.2,i%3 ? 6 : 5),ice);
    shard.position.set(x,y,z);
    shard.rotation.z=Math.sin(i*1.31)*.15;
    shard.rotation.x=Math.cos(i*1.75)*.09;
    shelf.add(shard);
    return shard;
  });
  const scatter=new T.IcosahedronGeometry(1,0);
  const frostStone=new T.MeshStandardMaterial({color:0x7897a8,roughness:.73,metalness:.12,flatShading:true});
  const stones=new T.InstancedMesh(scatter,frostStone,68);
  const piece=new T.Object3D();
  for(let i=0;i<stones.count;i++){
    const a=i*.51;
    const x=Math.cos(a)*(5.67+Math.sin(i*6.2)*.62);
    const z=Math.sin(a)*(4.15+Math.cos(i*4.8)*.52);
    const r=.044 + (1+Math.sin(i*1.91))*.077;
    piece.position.set(x,-.81,z);
    piece.scale.set(r*1.43,r*.58,r);
    piece.rotation.set(i*.31,i*.78,i);
    piece.updateMatrix();
    stones.setMatrixAt(i,piece.matrix);
  }
  shelf.add(stones);
  return shards;
}
