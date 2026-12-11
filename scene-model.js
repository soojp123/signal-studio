import * as T from "./vendor/three.module.min.js";

export function makeStudio(scene) {
  const studio = new T.Group();
  scene.add(studio);
  const mat = (color, metalness = .08, roughness = .58) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const lightMat = (color, strength = 1) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: .45 });
  const wood = mat(0x3e647a, .15, .72);
  const dark = mat(0x162a38, .19);
  const graphite = mat(0x162c36, .15);
  const lavender = mat(0x517b91, .17);
  const white = mat(0xb0cdd1);
  const steel = mat(0x769ca7, .52, .39);
  const brass = mat(0xc39363, .55, .28);
  const rubber = mat(0x182e3a, .04, .88);
  const lime = lightMat(0x8de4f0, .7);
  const violet = lightMat(0x529ece, .75);
  const ice = lightMat(0xa5eeff, .55);
  const coral = lightMat(0xe5ae79, .35);

  const add = (geometry, material, x, y, z, parent = studio) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, x, y, z, m, group) => add(new T.BoxGeometry(w, h, d), m, x, y, z, group);
  const ball = (r, x, y, z, m, group) => add(new T.SphereGeometry(r, 24, 16), m, x, y, z, group);
  const cylinder = (top, bottom, h, x,y,z,m,group) => add(new T.CylinderGeometry(top,bottom,h,32),m,x,y,z,group);
  const ring = (r, t, x, y, z, m, group) => add(new T.TorusGeometry(r,t,10,72),m,x,y,z,group);
  const segment = (a, b, r, m, group) => {
    const av = new T.Vector3(...a);
    const bv = new T.Vector3(...b);
    const o = cylinder(r,r,av.distanceTo(bv),...av.clone().lerp(bv,.5).toArray(),m,group);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), bv.sub(av).normalize());
    return o;
  };

  function roundedBox(w, h, d, r, x, y, z, material, parent = studio) {
    const l = -w/2, b = -h/2, right = w/2, top = h/2;
    const shape = new T.Shape();
    shape.moveTo(l+r,b);
    shape.lineTo(right-r,b); shape.quadraticCurveTo(right,b,right,b+r);
    shape.lineTo(right,top-r); shape.quadraticCurveTo(right,top,right-r,top);
    shape.lineTo(l+r,top); shape.quadraticCurveTo(l,top,l,top-r);
    shape.lineTo(l,b+r); shape.quadraticCurveTo(l,b,l+r,b);
    const bevel = Math.min(r*.32,d*.2);
    const geometry = new T.ExtrudeGeometry(shape,{depth:d-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:5,steps:1});
    geometry.translate(0,0,-(d-2*bevel)/2);
    return add(geometry,material,x,y,z,parent);
  }

  function facingCylinder(r, depth, x, y, z, material, parent = studio) {
    const mesh = cylinder(r,r,depth,x,y,z,material,parent);
    mesh.rotation.x = Math.PI/2;
    return mesh;
  }

  function cable(points, radius, material, parent = studio) {
    const curve = new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    return add(new T.TubeGeometry(curve,26,radius,6,false),material,0,0,0,parent);
  }

  function surface(material, seed, repeats, intensity) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const image = ctx.createImageData(128,128);
    for (let i=0; i<image.data.length; i+=4) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
      const grain = 218 + (seed >>> 26)*.52 + Math.sin(i*.003)*5;
      image.data[i]=image.data[i+1]=image.data[i+2]=grain;
      image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
    const map = new T.CanvasTexture(c);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(...repeats);
    map.colorSpace=T.SRGBColorSpace;
    material.map=map;
    material.bumpMap=map;
    material.bumpScale=intensity;
    return material;
  }

  function graphic(w, h, x, y, z, paint, parent = studio) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = Math.round(768 * h / w);
    paint(canvas.getContext("2d"), canvas.width, canvas.height);
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    const mesh = add(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}),x,y,z,parent);
    mesh.castShadow = false;
    return mesh;
  }

  // Floating foundation, cutaway walls, and paneled floor.
  const lacquer = surface(mat(0x2f5266,.43,.35),46,[9,3],.016);
  const floor = surface(mat(0x819da8,.14,.65),83,[12,8],.022);
  surface(wood,721,[10,5],.018);
  roundedBox(9.6,.51,6.55,.16,0,-.27,0,lacquer);
  roundedBox(9.42,.12,6.4,.052,0,-.035,0,floor);
  box(9.15,.22,6.1,0,-.62,0,graphite);
  box(8.55,.07,5.53,0,-.76,0,lavender);
  box(9.43,.035,.04,0,-.39,3.283,violet);
  box(.04,.035,6.35,4.81,-.39,0,violet);
  box(9.26,.072,.015,0,-.56,3.06,graphite);
  for (let n = 0; n < 23; n++) box(.18,.032,.017,-3.95+n*.35,-.245,3.28,n % 5 === 0 ? lime : steel);
  for (const x of [-4.19,4.19]) {
    roundedBox(.75,.21,.055,.065,x,-.295,3.303,graphite);
    for (let i=0;i<5;i++) box(.06,.087,.013,x-.24+.12*i,-.298,3.34,steel);
  }
  for (let i=0;i<12;i++) box(.017,.06,.13,4.822,-.247,-2.5+i*.45,i%4===0?lime:steel);
  for (const [x,z] of [[-4.08,2.87],[4.08,2.87],[4.08,-2.63]]) {
    const trim = cylinder(.095,.095,.016,x,.051,z,steel);
    trim.castShadow=false;
    box(.08,.008,.012,x,.064,z,graphite).rotation.y=.57;
  }
  for (let i = 0; i < 12; i++) {
    const x = -4.28+i*.78;
    box(.012,.012,6.08,x,.03,.03,steel);
    for (let j = 0; j < 5; j++) box(.75,.013,.011,x+.38,.031,-2.95+j*1.24+(i%2)*.28,steel);
  }
  box(9.45,3.96,.22,0,1.98,-3.02,wood);
  box(.22,3.96,5.4,-4.58,1.98,-.41,wood);
  box(9.55,.1,.34,0,4.02,-3.02,steel);
  box(.34,.1,5.43,-4.58,4.02,-.42,steel);
  box(9,.22,.08,0,.16,-2.88,dark);
  box(.08,.23,5.35,-4.45,.16,-.4,dark);
  box(9.14,.035,.026,0,3.79,-2.887,violet);
  box(.027,.035,5.22,-4.448,3.79,-.36,violet);
  for (let i = 0; i < 8; i++) {
    box(.018,3.65,.036,-4.13+i*1.14,1.95,-2.891,steel);
    box(.045,3.63,.019,-4.458,1.95,-2.63+i*.66,steel);
  }
  for (let x of [-3.98, 4.1]) {
    box(.062,2.72,.05,x,1.69,-2.879,dark);
    box(.028,2.4,.063,x,1.77,-2.847,ice);
  }

  // The observation window is a deep, layered porthole with its own star field.
  const portal = new T.Group();
  portal.position.set(.24,2.16,-2.82);
  studio.add(portal);
  const disk = (r,d,z,m) => {
    const obj = cylinder(r,r,d,0,0,z,m,portal);
    obj.rotation.x = Math.PI/2;
    return obj;
  };
  disk(1.51,.105,0,dark);
  disk(1.39,.092,.065,steel);
  disk(1.3,.075,.11,mat(0x11283b,.1));
  ring(1.31,.044,0,0,.169,ice,portal);
  ring(1.465,.022,0,0,.072,violet,portal);
  let seed = 763;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
  const stars = new Float32Array(95 * 3);
  for (let i = 0; i < 95; i++) {
    const a = random()*Math.PI*2;
    const r = Math.sqrt(random())*1.26;
    stars.set([Math.cos(a)*r, Math.sin(a)*r, .16], i*3);
  }
  const coords = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(stars,3));
  portal.add(new T.Points(coords, new T.PointsMaterial({color:0xc3e7f0,size:.014,sizeAttenuation:true})));
  const planet = new T.Group();
  planet.position.set(.11,.015,.31);
  planet.rotation.set(.88,.14,-.48);
  portal.add(planet);
  const planetMaterial = mat(0x92c0d9,.17,.48);
  const globeMap = document.createElement("canvas");
  globeMap.width=512; globeMap.height=256;
  const globe = globeMap.getContext("2d");
  const bands = globe.createLinearGradient(0,0,0,256);
  for (const [at, color] of [[0,"#c9e4ef"],[.24,"#688ea6"],[.4,"#b9e3ed"],[.58,"#91b5cb"],[.66,"#6f9bb5"],[.75,"#97b4c0"],[1,"#527890"]]) bands.addColorStop(at,color);
  globe.fillStyle=bands; globe.fillRect(0,0,512,256);
  for (let j=0;j<38;j++) {
    globe.fillStyle=j%2===0?"#d9f3fd24":"#1d384d30";
    globe.fillRect(0,random()*256,512,.6+random()*1.5);
  }
  planetMaterial.map = new T.CanvasTexture(globeMap);
  planetMaterial.map.colorSpace=T.SRGBColorSpace;
  ball(.48,0,0,0,planetMaterial,planet);
  for (const [r,m] of [[.68,lavender],[.75,ice],[.79,white],[.86,lavender]]) ring(r,.01,0,0,0,m,planet);
  for (let i=0;i<36;i++) {
    const a=i*Math.PI/18;
    const mark = box(i%3===0?.049:.024,.014,.019,Math.cos(a)*1.365,Math.sin(a)*1.365,.16,i%3===0?brass:steel,portal);
    mark.rotation.z=a;
    mark.castShadow=false;
  }
  const hatch = roundedBox(.56,.14,.044,.02,0,-1.36,.12,graphite,portal);
  for (let i=0;i<5;i++) box(.038,.028,.017,-.15+i*.075,-1.36,.159,i===0?lime:steel,portal);
  hatch.castShadow=false;
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    ball(.025,Math.cos(a)*1.43,Math.sin(a)*1.43,.13,white,portal);
  }

  graphic(1.75,.54,-2.67,3.35,-2.868,(ctx,w,h) => {
    ctx.fillStyle = "#171329"; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle="#b5f5ff"; ctx.lineWidth=4; ctx.beginPath();
    for (let x=45;x<w-45;x+=4) {
      const y=h*.5+Math.sin(x*.05)*Math.sin(x/w*Math.PI)**6*h*.25;
      x===45?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.stroke();
    ctx.fillStyle="#b8cbd2";
    for (let i=0;i<7;i++) ctx.fillRect(59+i*18,h*.75,i<3?10:4,4);
    ctx.strokeStyle = "#8376a0"; ctx.lineWidth=2; ctx.strokeRect(14,14,w-28,h-28);
  });

  // Main console, standing monitor and wall-mounted speaker pair.
  box(3.06,.15,1.34,-2.53,1.03,-1.77,white);
  box(2.91,.26,1.19,-2.53,.87,-1.77,lavender);
  box(2.98,.035,.023,-2.53,.96,-1.084,ice);
  for (const x of [-3.82,-1.24]) {
    box(.13,.83,1.02,x,.45,-1.77,graphite);
    box(.21,.08,1.18,x,.084,-1.77,steel);
  }
  box(1.8,.14,.65,-2.55,1.17,-1.98,dark);
  box(.33,.31,.25,-2.55,1.36,-2.06,steel);
  roundedBox(2.19,1.43,.44,.115,-2.55,2.09,-1.94,white);
  roundedBox(2.04,1.25,.045,.075,-2.55,2.09,-1.696,rubber);
  for (let i=0;i<9;i++) box(.018,.19,.026,-3.14+i*.145,2.799,-1.98,steel);
  facingCylinder(.048,.023,-1.686,1.534,-1.669,brass);
  facingCylinder(.021,.014,-1.686,1.534,-1.65,lime);
  cable([[-2.61,1.89,-2.19],[-2.79,1.47,-2.24],[-2.28,1.21,-2.41],[-1.75,1.08,-2.34]],.028,rubber);
  for (const x of [-3.24,-3.12,-3.0]) facingCylinder(.012,.013,x,1.538,-1.66,brass);
  graphic(1.91,1.09,-2.55,2.13,-1.668,(ctx,w,h) => {
    const grad=ctx.createLinearGradient(0,0,w,h);
    grad.addColorStop(0,"#1b2943"); grad.addColorStop(1,"#17162d");
    ctx.fillStyle=grad; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle="#365268";ctx.lineWidth=1;
    for(let x=22;x<w;x+=34){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
    for(let y=19;y<h;y+=34){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.fillStyle="#b0ebf5";
    for(let i=0;i<6;i++) ctx.fillRect(38+i*18,40,i<3?10:4,4);
    ctx.strokeStyle="#83dceb";ctx.lineWidth=5;ctx.beginPath();
    for(let x=28;x<w-25;x+=4){const y=h*.55+(Math.sin(x*.034)*43+Math.cos(x*.067)*21)*Math.sin(x/w*Math.PI);x===28?ctx.moveTo(x,y):ctx.lineTo(x,y);}
    ctx.stroke();
    for(let i=0;i<26;i++) ctx.fillRect(38+i*26,h-34,13,3);
  });
  for (let i = 0; i < 5; i++) box(.07,.029,.027,-3.26+i*.15,1.538,-1.661,i===0 ? lime : steel);
  for (const x of [-3.82,-1.28]) {
    roundedBox(.3,.76,.24,.035,x,1.58,-1.9,graphite);
    for (let i=0;i<4;i++) box(.16,.014,.009,x,1.245+i*.023,-1.772,steel);
    for (const y of [1.44,1.74]) {
      const cone = cylinder(.093,.103,.027,x,y,-1.761,steel);
      cone.rotation.x=Math.PI/2;
      ring(.102,.009,x,y,-1.742,lavender);
    }
  }
  box(1.26,.054,.34,-2.52,1.134,-1.29,graphite);
  for(let i=0;i<11;i++) for(let row=0;row<3;row++) {
    box(.075,.02,.067,-3.05+i*.104,1.169,-1.383+row*.092,(i===10 || (i===0 && row>0))?ice:white);
  }
  ball(.075,-1.6,1.125,-1.31,graphite).scale.set(1,.58,1.45);

  // Illuminated collection drawers and numbered acrylic sleeves.
  roundedBox(2.33,3.17,.62,.09,3.35,1.635,-2.27,graphite);
  for (const x of [2.29,4.41]) {
    for (const y of [.225,3.11]) {
      facingCylinder(.034,.018,x,y,-1.794,brass);
      box(.031,.009,.013,x,y,-1.777,rubber).rotation.z=.55;
    }
  }
  box(2.1,.13,.036,3.35,.237,-1.882,rubber);
  for(let i=0;i<18;i++) box(.033,.068,.021,2.43+i*.106,.238,-1.852,steel);
  box(2.23,3.03,.12,3.35,1.66,-1.933,steel);
  for (let side of [2.2,4.5]) box(.13,3.23,.75,side,1.63,-2.2,lavender);
  for (let row of [.48,1.32,2.13,2.98]) {
    box(2.19,.09,.74,3.35,row,-2.2,white);
    box(2.14,.024,.025,3.35,row-.017,-1.816,violet);
  }
  graphic(2.15,.33,3.35,3.17,-1.82,(ctx,w,h)=>{
    ctx.fillStyle="#201a39";ctx.fillRect(0,0,w,h);
    ctx.fillStyle="#c7e7ec";
    for(let i=0;i<22;i++) ctx.fillRect(45+i*31,h*.52,i%5?14:22,4);
  });
  const colors = [lavender,coral,ice,lime,white,dark];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 6; i++) {
      const x=2.42+i*.37;
      const h=.48+random()*.18;
      const y=.55+row*.82+h*.5;
      roundedBox(.28,h,.28,.025,x,y,-1.91,colors[(i+row*2)%colors.length]);
      box(.19,.17,.019,x,y-.08,-1.757,graphite);
      box(.045,.02,.018,x+.069,y+h*.33,-1.75,i%3===0?lime:steel);
      box(.142,.011,.015,x,y+h*.21,-1.751,white);
      box(.13,.022,.022,x,y-.072,-1.743,white);
      box(.094,.018,.022,x,y-.117,-1.743,steel);
    }
  }

  // Work table, circular rug, transmitting radio and overhead lamp.
  cylinder(1.25,1.25,.017,-.6,.054,1.19,mat(0x3f657a,.02,.95));
  const rugEdge = ring(1.19,.012,-.6,.068,1.19,steel);
  rugEdge.rotation.x = Math.PI/2;
  cylinder(.67,.7,.075,-.6,.73,1.19,white);
  cylinder(.1,.14,.62,-.6,.36,1.19,steel);
  cylinder(.43,.46,.061,-.6,.087,1.19,dark);
  const radio = new T.Group();
  radio.position.set(-.62,.785,1.21);
  radio.rotation.y=.24;
  studio.add(radio);
  roundedBox(.79,.45,.37,.055,0,.24,0,lavender,radio);
  roundedBox(.69,.36,.044,.028,0,.24,.2,graphite,radio);
  box(.69,.023,.02,0,.421,.209,brass,radio);
  for (let i=0;i<9;i++) box(.26,.013,.02,-.145,.145+i*.024,.236,steel,radio);
  for (const x of [-.27,.27]) box(.12,.031,.226,x,.031,.015,rubber,radio);
  ring(.103,.014,-.132,.222,.203,steel,radio);
  ball(.075,-.132,.222,.198,steel,radio).scale.z=.22;
  ring(.112,.012,-.145,.227,.248,graphite,radio);
  graphic(.25,.079,.159,.309,.247,(ctx,w,h)=>{
    ctx.fillStyle="#b9e2e7";ctx.fillRect(0,0,w,h);
    ctx.fillStyle="#243950";
    for(let i=0;i<16;i++) ctx.fillRect(48+i*23,60+Math.sin(i*.76)*34,12,100-Math.sin(i*.76)*38);
    ctx.fillStyle="#305668";for(let i=0;i<12;i++)ctx.fillRect(510+i*15,72,8,90-i*4);
  },radio);
  facingCylinder(.055,.043,.087,.182,.24,brass,radio);
  facingCylinder(.045,.028,.087,.182,.273,rubber,radio);
  box(.01,.033,.011,.087,.192,.294,white,radio);
  facingCylinder(.032,.038,.212,.182,.239,steel,radio);
  facingCylinder(.013,.02,.285,.194,.233,coral,radio);
  segment([.31,.42,-.09],[.31,.51,-.09],.016,steel,radio);
  segment([.31,.51,-.09],[-.31,.51,-.09],.019,graphite,radio);
  segment([-.31,.51,-.09],[-.31,.42,-.09],.016,steel,radio);
  cable([[.33,.15,-.17],[.49,.097,-.27],[.42,.051,-.43],[.18,.015,-.38],[.24,.008,-.22]],.016,rubber,radio);
  segment([-.245,.4,-.083],[-.4,.97,-.09],.013,steel,radio);
  ball(.025,-.4,.97,-.09,ice,radio);

  const stool = cylinder(.47,.49,.105,-2.56,.65,.075,lavender);
  stool.material = mat(0x769bac,.02,.77);
  cylinder(.083,.09,.53,-2.56,.35,.075,steel);
  cylinder(.36,.38,.068,-2.56,.088,.075,graphite);
  segment([1.37,.09,-1.57],[1.37,3.11,-1.57],.037,steel);
  segment([1.37,3.11,-1.57],[1.05,3.38,-1.43],.035,steel);
  segment([1.05,3.38,-1.43],[.68,3.32,-1.13],.035,steel);
  cylinder(.12,.29,.19,.68,3.22,-1.13,dark);
  cylinder(.197,.232,.027,.68,3.115,-1.13,lime);

  // A low patch bay frames the empty edge of the platform.
  const rack = new T.Group();
  rack.position.set(2.28,.08,1.31);
  rack.rotation.y=-.18;
  studio.add(rack);
  roundedBox(1.35,.68,.6,.065,0,.36,0,lacquer,rack);
  roundedBox(1.18,.53,.025,.025,0,.37,.316,rubber,rack);
  box(1.04,.022,.022,0,.43,.341,brass,rack);
  for (let i=0;i<6;i++) {
    const x=-.47+i*.184;
    facingCylinder(.06,.045,x,.27,.34,steel,rack);
    facingCylinder(.033,.023,x,.27,.37,graphite,rack);
    box(.041,.03,.02,x,.49,.346,i<3?ice:steel,rack);
  }
  for (let i=0;i<8;i++) box(.071,.014,.1,-.409+i*.118,.718,-.109,steel,rack);
  box(.35,.132,.023,.283,.57,.34,lavender,rack);
  cable([[-.285,.28,.37],[-.3,.19,.47],[-.1,.13,.54],[.09,.17,.42],[.09,.27,.38]],.024,coral,rack);
  cable([[.27,.28,.37],[.29,.09,.51],[.58,.005,.6],[.78,.0,.23]],.026,steel,rack);
  for (const x of [-.48,.48]) box(.22,.064,.44,x,.045,0,rubber,rack);

  // Left wall acoustic panels and shelves of stacked field journals.
  for (let i=0;i<12;i++) {
    box(.106,1.36,.08,-4.378,2.44,-1.93+i*.18,i%4===0?steel:dark);
  }
  for (const y of [1.24,1.77]) {
    box(.68,.074,1.47,-4.09,y,.78,lavender);
    for (let i=0;i<6;i++) {
      const h = .22 + random()*.12;
      box(.43,h,.11,-4.15,y+.043+h*.5,.27+i*.19,colors[(i+3)%colors.length]);
    }
  }
  cylinder(.35,.31,.47,3.76,.28,1.75,lavender);
  cylinder(.312,.312,.04,3.76,.526,1.75,dark);
  const plant = mat(0x609396);
  for (let i=0;i<8;i++) {
    const a=i*2.4, h=.38+random()*.32;
    const x=3.76+Math.cos(a)*.28, z=1.75+Math.sin(a)*.27;
    segment([3.76,.53,1.75],[x,.53+h,z],.016,plant);
    const leaf=ball(.16,x,.53+h,z,plant);
    leaf.scale.set(.32,1.25,.55);
    leaf.rotation.set(Math.sin(a)*.74,0,Math.cos(a)*.75);
  }

  const glow = new T.PointLight(0x65b2ff,5,5,2);
  glow.position.set(.3,1.92,-1.67);
  studio.add(glow);
  const glow2 = new T.PointLight(0xb6efff,1.9,3.9,2);
  glow2.position.set(-2.77,2.23,-1.48);
  studio.add(glow2);

  return {planet};
}
