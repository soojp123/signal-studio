import * as T from "./vendor/three.module.min.js";

function makeProbe(scene) {
  const home = new T.Vector3(1.45,1.38,2.33);
  const probe = new T.Group();
  probe.name = "ice-probe";
  probe.position.copy(home);
  scene.add(probe);

  const core = new T.Group();
  probe.add(core);
  const crystal = new T.Mesh(new T.IcosahedronGeometry(.34,0),new T.MeshPhysicalMaterial({
    color:0x67d4ef, emissive:0x2b9ebb, emissiveIntensity:.69,
    roughness:.21, metalness:.29, clearcoat:.8, flatShading:true
  }));
  crystal.scale.y = 1.26;
  core.add(crystal);
  const shell = new T.Mesh(new T.IcosahedronGeometry(.43,0),new T.MeshPhysicalMaterial({
    color:0xb8efff, emissive:0x3ca7c3, emissiveIntensity:.25, transparent:true, opacity:.35,
    depthWrite:false, roughness:.18, metalness:.2, clearcoat:1, flatShading:true
  }));
  shell.scale.y = 1.25;
  core.add(shell);
  const edges = new T.LineSegments(new T.EdgesGeometry(shell.geometry),new T.LineBasicMaterial({
    color:0xb7f2ff, transparent:true, opacity:.7
  }));
  edges.scale.copy(shell.scale);
  core.add(edges);

  const frame = new T.Group();
  probe.add(frame);
  const ringMetal = new T.MeshStandardMaterial({
    color:0x97c6d3, emissive:0x2e98b7, emissiveIntensity:.55, roughness:.27, metalness:.55
  });
  const ring = new T.Mesh(new T.TorusGeometry(.56,.013,8,60),ringMetal);
  ring.rotation.set(1.1,.41,.12);
  frame.add(ring);
  const second = new T.Mesh(new T.TorusGeometry(.51,.009,7,56,Math.PI*1.47),ringMetal);
  second.rotation.set(.6,-.5,.83);
  frame.add(second);

  const base = new T.Mesh(new T.CylinderGeometry(.385,.48,.104,32),
    new T.MeshStandardMaterial({color:0x193746,metalness:.48,roughness:.41}));
  base.position.set(home.x,.10,home.z);
  base.castShadow = true;
  scene.add(base);
  const groundRing = new T.Mesh(new T.TorusGeometry(.33,.014,8,48),ringMetal);
  groundRing.rotation.x = -Math.PI/2;
  groundRing.position.set(home.x,.164,home.z);
  scene.add(groundRing);
  const wave = new T.Mesh(new T.RingGeometry(.95,1,64),new T.MeshBasicMaterial({
    color:0xa9efff, transparent:true, depthWrite:false, opacity:0
  }));
  wave.rotation.x = -Math.PI/2;
  wave.position.set(home.x,.175,home.z);
  wave.visible = false;
  scene.add(wave);

  return { probe, home, core, frame, ringMetal, wave };
}

export function makeSceneMotion(scene, planet, shards) {
  const { probe, home, core, frame, ringMetal, wave } = makeProbe(scene);
  const field = { cursor:new T.Vector2(), velocity:new T.Vector2(), strength:0 };
  const raw = new T.Vector2();
  const screenVelocity = new T.Vector2();
  const projected = new T.Vector3();
  const normal = new T.Vector3();
  const hit = new T.Vector3();
  const grabOffset = new T.Vector3();
  const grabOrigin = new T.Vector3();
  const goal = new T.Vector3();
  const velocity = new T.Vector3();
  const raycaster = new T.Raycaster();
  const dragPlane = new T.Plane();
  const shardStates = shards.map(mesh=>{
    mesh.geometry.computeBoundingBox();
    mesh.updateMatrixWorld(true);
    const center = mesh.geometry.boundingBox.getCenter(new T.Vector3()).applyMatrix4(mesh.matrixWorld);
    return {mesh,center,pose:mesh.rotation.clone(),point:mesh.position.clone()};
  });
  let present = false;
  let lastSample = 0;
  let held = false;
  let moved = false;
  let pulseAge = Infinity;
  let turn = 0;

  function sample(point,time) {
    if (present && time-lastSample < .15) {
      screenVelocity.subVectors(point,raw).multiplyScalar(1/Math.max(time-lastSample,.012)).clampLength(0,2.8);
    } else {
      field.cursor.copy(point);
      screenVelocity.set(0,0);
    }
    raw.copy(point);
    lastSample = time;
    present = true;
  }

  function leave() {
    present = false;
    screenVelocity.set(0,0);
  }

  function hitProbe(camera,point) {
    raycaster.setFromCamera(point,camera);
    return raycaster.ray.distanceSqToPoint(probe.position) < .63*.63;
  }

  function grab(camera,point) {
    if (!hitProbe(camera,point)) return false;
    camera.getWorldDirection(normal);
    dragPlane.setFromNormalAndCoplanarPoint(normal,probe.position);
    if (!raycaster.ray.intersectPlane(dragPlane,hit)) return false;
    grabOffset.subVectors(probe.position,hit);
    goal.copy(probe.position);
    grabOrigin.copy(probe.position);
    velocity.set(0,0,0);
    held = true;
    moved = false;
    return true;
  }

  function drag(camera,point) {
    if (!held) return;
    raycaster.setFromCamera(point,camera);
    if (!raycaster.ray.intersectPlane(dragPlane,hit)) return;
    goal.copy(hit).add(grabOffset);
    goal.set(T.MathUtils.clamp(goal.x,-.4,3.45),T.MathUtils.clamp(goal.y,.84,3.7),T.MathUtils.clamp(goal.z,1.52,3.03));
    moved ||= grabOrigin.distanceToSquared(goal) > .024;
  }

  function pulse() {
    pulseAge = 0;
    velocity.y += 2.2;
  }

  function release(ping = false) {
    if (held && ping && !moved) pulse();
    held = false;
  }

  function update(camera,time,dt,{ interactive,reduced }) {
    const easing = 1-Math.exp(-dt*15);
    const enabled = interactive && present;
    const hover = enabled && hitProbe(camera,raw);
    field.cursor.lerp(raw,easing);
    field.strength = reduced ? 0 : T.MathUtils.lerp(field.strength,enabled ? 1 : 0,easing);
    screenVelocity.multiplyScalar(Math.exp(-dt*7));
    field.velocity.lerp(screenVelocity,easing);

    if (!held) {
      goal.copy(home);
      if (!reduced) {
        goal.y += Math.sin(time*1.95)*.10 + (hover ? .21 : 0);
        goal.x += field.cursor.x * field.strength * .11;
      }
    }

    if (reduced) {
      probe.position.copy(goal);
      velocity.set(0,0,0);
    } else {
      velocity.addScaledVector(hit.subVectors(goal,probe.position),dt*(held ? 115 : 38));
      velocity.multiplyScalar(Math.exp(-dt*(held ? 15 : 6.2)));
      probe.position.addScaledVector(velocity,dt);
      turn += dt*(.31 + (hover || held ? .9 : 0) + field.velocity.length()*.33);
    }
    core.rotation.set(.2+velocity.z*.17,turn,.2-velocity.x*.17);
    frame.rotation.y = -turn*.51;
    frame.rotation.z = (reduced ? 0 : field.cursor.x*field.strength*.21)-velocity.x*.12;
    ringMetal.emissiveIntensity = T.MathUtils.lerp(ringMetal.emissiveIntensity,reduced ? .55 : hover || held ? 1.45 : .55,easing);

    pulseAge += dt;
    wave.visible = !reduced && pulseAge<.78;
    if (wave.visible) {
      wave.scale.setScalar(.44+pulseAge*2.7);
      wave.material.opacity = .64*Math.pow(1-pulseAge/.78,2);
    }

    const sway = field.strength*(.36 + Math.min(field.velocity.length(),1.4)*.49);
    const aspect = camera.aspect;
    const impact = wave.visible ? Math.pow(1-pulseAge/.78,2) : 0;
    for (const {mesh,pose,point,center} of shardStates) {
      projected.copy(center).project(camera);
      const dx = (projected.x-field.cursor.x)*aspect;
      const dy = projected.y-field.cursor.y;
      const radius = Math.hypot(dx,dy);
      const close = projected.z < 1 ? Math.pow(Math.max(0,1-radius/.33),1.5) : 0;
      const direction = dx / Math.max(radius,.045);
      const distanceToProbe = point.distanceTo(home);
      const kick = impact*Math.max(0,1-distanceToProbe/5);
      const bend = close*sway + kick;
      mesh.rotation.x = T.MathUtils.lerp(mesh.rotation.x,pose.x+bend*(.34+.5*dy),easing);
      mesh.rotation.z = T.MathUtils.lerp(mesh.rotation.z,pose.z-bend*(direction*.53+field.velocity.x*.14),easing);
      mesh.position.y = T.MathUtils.lerp(mesh.position.y,point.y+bend*.23,easing);
    }
    planet.rotation.y = T.MathUtils.lerp(planet.rotation.y,.14+field.cursor.x*field.strength*.32,easing);
    planet.rotation.x = T.MathUtils.lerp(planet.rotation.x,.88-field.cursor.y*field.strength*.18,easing);
    planet.rotation.z = -.48+(reduced ? 0 : Math.sin(time*.52)*.16);
    return hover;
  }

  return { sample, leave, grab, drag, release, pulse, update };
}
