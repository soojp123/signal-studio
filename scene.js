import * as T from "./vendor/three.module.min.js";
import { makeStudio } from "./scene-model.js";
import { makeFrost } from "./frost.js";
import { makeSceneMotion } from "./scene-motion.js";

const canvas = document.querySelector("#world");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const status = document.querySelector("#status");
let renderer;

try {
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
} catch {
  status.textContent = "此设备无法显示 3D 场景。";
}

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  createScene();
}

function createScene() {
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xdaf0ff,0x14263c,2.3));
  const key = new T.DirectionalLight(0xe3f6ff,3.2);
  key.position.set(-5,10,8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.left=-8; key.shadow.camera.right=8;
  key.shadow.camera.top=7; key.shadow.camera.bottom=-7;
  key.shadow.normalBias=.035;
  key.shadow.bias=-.00012;
  scene.add(key);
  const rim = new T.DirectionalLight(0x65bada,2.6);
  rim.position.set(6,4,-7);
  scene.add(rim);
  const fill = new T.DirectionalLight(0x92b4d8,.62);
  fill.position.set(7,3,4);
  scene.add(fill);

  const model = makeStudio(scene);
  const shards = makeFrost(scene);
  const motion = makeSceneMotion(scene,model.planet,shards);
  const camera = new T.PerspectiveCamera(40,1,.1,220);
  const target = new T.Vector3(.14,.18,-.10);
  const initial = new T.Spherical().setFromVector3(new T.Vector3(11.4,8.35,15.55));
  const currentOrbit = initial.clone();
  const desiredOrbit = initial.clone();
  const space = new T.Vector3();
  const fingers = new Map();
  const pointer = new T.Vector2();
  let width, height;
  let fit = 1;
  let heldId = null;
  let lastFrame = 0;
  let cursorMode;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect = width/height;
    camera.updateProjectionMatrix();
    const nextFit = Math.max(1,1.13/camera.aspect);
    currentOrbit.radius *= nextFit/fit;
    desiredOrbit.radius *= nextFit/fit;
    fit = nextFit;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function resetView() {
    desiredOrbit.copy(initial);
    desiredOrbit.radius *= fit;
  }

  function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }

  function rotate(dx,dy) {
    desiredOrbit.theta = T.MathUtils.clamp(desiredOrbit.theta - dx*.007,-.98,1.46);
    desiredOrbit.phi = T.MathUtils.clamp(desiredOrbit.phi - dy*.006,.51,1.5);
  }
  function zoom(multiplier) {
    desiredOrbit.radius = T.MathUtils.clamp(desiredOrbit.radius*multiplier,9.3*fit,28*fit);
  }

  function readPointer(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX-bounds.left)/bounds.width*2-1,1-(event.clientY-bounds.top)/bounds.height*2);
    motion.sample(pointer,performance.now()*.001);
  }

  canvas.addEventListener("pointerdown", event => {
    if (event.button!==0) return;
    readPointer(event);
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (fingers.size===1 && motion.grab(camera,pointer)) heldId = event.pointerId;
    if (fingers.size>1 && heldId!==null) {
      motion.release();
      heldId = null;
    }
  });
  canvas.addEventListener("pointermove", event => {
    const previous = fingers.get(event.pointerId);
    if (event.pointerType==="touch" && !previous) return;
    readPointer(event);
    if (!previous) return;
    const current = {x:event.clientX,y:event.clientY};
    fingers.set(event.pointerId,current);
    if (heldId===event.pointerId) {
      motion.drag(camera,pointer);
    } else if (fingers.size===1) {
      rotate(current.x-previous.x,current.y-previous.y);
    } else if (fingers.size===2) {
      const other = [...fingers].find(([id])=>id!==event.pointerId)[1];
      const span = distance(current,other);
      if (span>8) zoom(distance(previous,other)/span);
    }
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    canvas.addEventListener(type,event=>{
      fingers.delete(event.pointerId);
      if (heldId===event.pointerId) {
        motion.release(type==="pointerup");
        heldId = null;
      }
      if (event.pointerType==="touch" && fingers.size===0) motion.leave();
    });
  }
  canvas.addEventListener("pointerleave",()=>motion.leave());
  window.addEventListener("blur",()=>{
    motion.leave();
    motion.release();
    fingers.clear();
    heldId = null;
  });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode===1 ? 16 : event.deltaMode===2 ? 130 : 1);
    zoom(Math.exp(T.MathUtils.clamp(delta,-120,120)*.002));
  }, {passive:false});
  canvas.addEventListener("dblclick",()=>resetView());
  canvas.addEventListener("keydown", event => {
    switch (event.key) {
      case "ArrowLeft": rotate(-32,0); break;
      case "ArrowRight": rotate(32,0); break;
      case "ArrowUp": rotate(0,-25); break;
      case "ArrowDown": rotate(0,25); break;
      case "+": case "=": zoom(.88); break;
      case "-": zoom(1.14); break;
      case " ": if (!event.repeat && !reduced.matches) motion.pulse(); break;
      case "Home": resetView(); break;
      default: return;
    }
    event.preventDefault();
  });
  canvas.addEventListener("webglcontextlost", () => {
    status.textContent = "3D 场景已暂停。";
  });

  function render(now) {
    if (!width || !height) return;
    const dt = Math.min((now-lastFrame)*.001,1/30);
    lastFrame = now;
    const damping = reduced.matches ? 1 : 1-Math.exp(-dt*10);
    currentOrbit.radius = T.MathUtils.lerp(currentOrbit.radius,desiredOrbit.radius,damping);
    currentOrbit.theta = T.MathUtils.lerp(currentOrbit.theta,desiredOrbit.theta,damping);
    currentOrbit.phi = T.MathUtils.lerp(currentOrbit.phi,desiredOrbit.phi,damping);
    camera.position.copy(space.setFromSpherical(currentOrbit).add(target));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const hover = motion.update(camera,now*.001,dt,{interactive:true,reduced:reduced.matches});
    const nextCursor = heldId!==null ? "held" : hover ? "probe" : "orbit";
    if (cursorMode!==nextCursor) {
      canvas.dataset.cursor = nextCursor;
      cursorMode = nextCursor;
    }
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(render);
}
