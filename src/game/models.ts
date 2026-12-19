import * as THREE from 'three';
import { TextureLibrary } from './textures';
import { AnimalSpecies, EquipmentId, ItemId, LegendType } from './types';

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  backpack: THREE.Group;
  toolSlot: THREE.Group;
  torchLight: THREE.PointLight;
  tools: Record<Exclude<EquipmentId, 'mao'>, THREE.Group>;
  contactShadow: THREE.Mesh;
}

export function createPlayerModel(tex: TextureLibrary): PlayerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#c48f6b', roughness: 0.68, metalness: 0.0 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#45593f', roughness: 0.9, metalness: 0.0 });
  const vestMat = new THREE.MeshStandardMaterial({ color: '#2b352c', roughness: 0.85, metalness: 0.05 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#5c4e3d', roughness: 0.92, metalness: 0.0 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#2c221a', roughness: 0.62, metalness: 0.08 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1d1612', roughness: 0.95, metalness: 0.0 });
  const packMat = new THREE.MeshStandardMaterial({ color: '#7a5230', roughness: 0.85, metalness: 0.05 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#9ca8b0', roughness: 0.3, metalness: 0.85 });
  const redClothMat = new THREE.MeshStandardMaterial({ color: '#9e2e26', roughness: 0.88, metalness: 0.0 });

  // Torso group pivoted at waist (y = 0.92)
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  bodyPivot.add(torso);

  // Pelvis / belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), pantsMat);
  pelvis.position.y = 0.0;
  pelvis.castShadow = true;
  torso.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.24), bootMat);
  belt.position.y = 0.07;
  torso.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.03), metalMat);
  buckle.position.set(0, 0.07, 0.12);
  torso.add(buckle);

  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), metalMat);
  canteen.position.set(-0.21, 0.04, 0.04);
  torso.add(canteen);

  // Chest
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.24), shirtMat);
  chest.position.y = 0.31;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Tactical survivor vest + straps
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.34, 0.26), vestMat);
  vest.position.y = 0.29;
  torso.add(vest);

  // Red survivor bandana around collar
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 14), redClothMat);
  scarf.rotation.x = Math.PI / 2 + 0.12;
  scarf.position.y = 0.54;
  torso.add(scarf);

  // Backpack
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.31, -0.2);
  const packMain = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.18), packMat);
  packMain.castShadow = true;
  backpack.add(packMain);
  const packRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.32, 10), new THREE.MeshStandardMaterial({ color: '#4d6045', roughness: 0.9 }));
  packRoll.rotation.z = Math.PI / 2;
  packRoll.position.y = 0.22;
  backpack.add(packRoll);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.06), vestMat);
  packPocket.position.set(0, -0.06, -0.1);
  backpack.add(packPocket);
  torso.add(backpack);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
  neck.position.y = 0.02;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  skull.scale.set(0.92, 1.06, 0.98);
  skull.position.y = 0.18;
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.14), skinMat);
  jaw.position.set(0, 0.1, 0.05);
  head.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.17, 0.145);
  head.add(nose);

  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.scale.set(0.95, 1.02, 1.02);
  hairCap.position.set(0, 0.2, -0.01);
  head.add(hairCap);

  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.018, 6, 16), redClothMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.set(0, 0.24, 0);
  head.add(headband);

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1b1d1c', roughness: 0.2 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), eyeMat);
  leftEye.position.set(-0.048, 0.195, 0.13);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.048;
  head.add(leftEye, rightEye);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), skinMat);
  earL.position.set(-0.135, 0.175, 0);
  const earR = earL.clone();
  earR.position.x = 0.135;
  head.add(earL, earR);

  // Arms
  function buildArm(side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.46, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.3, 10), shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.28;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.28, 10), skinMat);
    lower.position.y = -0.13;
    lower.castShadow = true;
    forearm.add(lower);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skinMat);
    hand.position.y = -0.28;
    forearm.add(hand);

    shoulder.add(forearm);
    torso.add(shoulder);
    return { shoulder, forearm };
  }

  const lArm = buildArm(-1);
  const rArm = buildArm(1);

  // Tool slot attached to right hand
  const toolSlot = new THREE.Group();
  toolSlot.position.set(0, -0.27, 0.05);
  toolSlot.rotation.x = Math.PI / 2;
  rArm.forearm.add(toolSlot);

  // Build tools
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b472a', roughness: 0.85, map: tex.bark });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#7e8687', roughness: 0.65, metalness: 0.15 });

  // Spear
  const spearGroup = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 1.55, 8), woodMat);
  shaft.position.y = 0.28;
  spearGroup.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 6), stoneMat);
  tip.position.y = 1.12;
  spearGroup.add(tip);
  spearGroup.visible = false;
  toolSlot.add(spearGroup);

  // Bow
  const bowGroup = new THREE.Group();
  const bowCurve = new THREE.TorusGeometry(0.42, 0.022, 8, 18, Math.PI * 1.1);
  const bowArc = new THREE.Mesh(bowCurve, woodMat);
  bowArc.rotation.z = -Math.PI * 0.55;
  bowArc.rotation.y = Math.PI / 2;
  bowArc.position.set(0, 0.1, 0.18);
  bowGroup.add(bowArc);
  const bowString = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.004, 0.78, 4),
    new THREE.MeshStandardMaterial({ color: '#dcd7c9', roughness: 0.8 })
  );
  bowString.position.set(0, 0.1, 0.05);
  bowGroup.add(bowString);
  bowGroup.visible = false;
  toolSlot.add(bowGroup);

  // Torch
  const torchGroup = new THREE.Group();
  const torchStick = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.58, 8), woodMat);
  torchStick.position.y = 0.2;
  torchGroup.add(torchStick);
  const torchWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.1, 8), redClothMat);
  torchWrap.position.y = 0.45;
  torchGroup.add(torchWrap);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffae42' });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 7), flameMat);
  flame.position.y = 0.58;
  flame.name = 'torch_flame';
  torchGroup.add(flame);
  torchGroup.visible = false;
  toolSlot.add(torchGroup);

  const torchLight = new THREE.PointLight('#ff9d3b', 0, 14, 1.4);
  torchLight.position.set(0, 0.65, 0);
  torchGroup.add(torchLight);

  // Improvised Axe
  const axeGroup = new THREE.Group();
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.62, 8), woodMat);
  axeHandle.position.y = 0.22;
  axeGroup.add(axeHandle);
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.24), metalMat);
  axeHead.position.set(0, 0.48, 0.08);
  axeGroup.add(axeHead);
  axeGroup.visible = false;
  toolSlot.add(axeGroup);

  // Legs pivoted at hip (y = 0.86)
  function buildLeg(side: -1 | 1): { hip: THREE.Group; shin: THREE.Group } {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, 0.86, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.42, 10), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.4;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.36, 10), pantsMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    shin.add(calf);

    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.19), bootMat);
    bootUpper.position.set(0, -0.39, 0.04);
    bootUpper.castShadow = true;
    shin.add(bootUpper);

    hip.add(shin);
    bodyPivot.add(hip);
    return { hip, shin };
  }

  const lLeg = buildLeg(-1);
  const rLeg = buildLeg(1);

  // Soft contact shadow directly under player
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, depthWrite: false, opacity: 0.6 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: lArm.shoulder,
    rightArm: rArm.shoulder,
    leftForearm: lArm.forearm,
    rightForearm: rArm.forearm,
    leftLeg: lLeg.hip,
    rightLeg: rLeg.hip,
    leftShin: lLeg.shin,
    rightShin: rLeg.shin,
    backpack,
    toolSlot,
    torchLight,
    tools: {
      lanca: spearGroup,
      arco: bowGroup,
      tocha: torchGroup,
      machado: axeGroup,
    },
    contactShadow,
  };
}

export function createAnimalModel(species: AnimalSpecies, tex: TextureLibrary): {
  group: THREE.Group;
  legs: THREE.Object3D[];
  tail: THREE.Object3D | null;
  head: THREE.Object3D | null;
  wings: THREE.Object3D[];
  segments: THREE.Object3D[];
} {
  const group = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];
  const segments: THREE.Object3D[] = [];
  let tail: THREE.Object3D | null = null;
  let head: THREE.Object3D | null = null;

  if (species === 'onca') {
    const pelt = new THREE.MeshStandardMaterial({ map: tex.jaguarPelt, roughness: 0.82 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 1.18), pelt);
    body.position.y = 0.62;
    body.castShadow = true;
    group.add(body);

    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), pelt);
    chest.position.set(0, 0.62, 0.48);
    group.add(chest);

    head = new THREE.Group();
    head.position.set(0, 0.72, 0.76);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), pelt);
    skull.castShadow = true;
    head.add(skull);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), pelt);
    snout.position.set(0, -0.04, 0.18);
    head.add(snout);
    const earMat = new THREE.MeshStandardMaterial({ color: '#a8762c', roughness: 0.9 });
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 6), earMat);
    earL.position.set(-0.1, 0.16, -0.02);
    const earR = earL.clone();
    earR.position.x = 0.1;
    head.add(earL, earR);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#e6c24a' });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
    eyeL.position.set(-0.08, 0.05, 0.15);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.08;
    head.add(eyeL, eyeR);
    group.add(head);

    [[-0.2, 0.38], [0.2, 0.38], [-0.2, -0.4], [0.2, -0.4]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.56, 8), pelt);
      leg.position.set(x, 0.28, z);
      leg.castShadow = true;
      group.add(leg);
      legs.push(leg);
    });

    tail = new THREE.Group();
    tail.position.set(0, 0.65, -0.6);
    const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.72, 7), pelt);
    tailMesh.rotation.x = -Math.PI * 0.65;
    tailMesh.position.set(0, -0.1, -0.32);
    tail.add(tailMesh);
    group.add(tail);
  } else if (species === 'sucuri' || species === 'surucucu' || species === 'jararaca') {
    const color = species === 'sucuri' ? '#495c2d' : species === 'surucucu' ? '#7a522f' : '#58623d';
    const scaleMat = new THREE.MeshStandardMaterial({
      color,
      map: tex.snakeScale,
      roughness: 0.45,
      metalness: 0.08,
    });
    const segCount = species === 'sucuri' ? 9 : species === 'surucucu' ? 7 : 6;
    const baseR = species === 'sucuri' ? 0.16 : species === 'surucucu' ? 0.095 : 0.065;
    const spacing = species === 'sucuri' ? 0.36 : species === 'surucucu' ? 0.22 : 0.16;

    for (let i = 0; i < segCount; i++) {
      const r = baseR * (1 - (i / segCount) * 0.62);
      const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), scaleMat);
      seg.scale.set(1, 0.75, 1.45);
      seg.position.set(0, r * 0.75, -i * spacing);
      seg.castShadow = true;
      group.add(seg);
      segments.push(seg);
    }
    head = new THREE.Group();
    head.position.set(0, baseR * 1.15, spacing * 0.6);
    const skull = new THREE.Mesh(new THREE.ConeGeometry(baseR * 1.25, baseR * 2.6, 6), scaleMat);
    skull.rotation.x = Math.PI / 2;
    head.add(skull);
    const eyeMat = new THREE.MeshBasicMaterial({ color: species === 'sucuri' ? '#d9a441' : '#e65100' });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.22, 6, 6), eyeMat);
    eyeL.position.set(-baseR * 0.55, baseR * 0.35, baseR * 0.3);
    const eyeR = eyeL.clone();
    eyeR.position.x = baseR * 0.55;
    head.add(eyeL, eyeR);
    group.add(head);
  } else if (species === 'jacare') {
    const hide = new THREE.MeshStandardMaterial({ map: tex.caimanHide, roughness: 0.65, metalness: 0.08 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 1.65), hide);
    body.position.y = 0.22;
    body.castShadow = true;
    group.add(body);
    // Dorsal ridge spikes
    for (let i = -3; i <= 3; i++) {
      const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), hide);
      ridge.position.set(0, 0.39, i * 0.2);
      group.add(ridge);
    }
    head = new THREE.Group();
    head.position.set(0, 0.24, 0.95);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.85), hide);
    snout.position.z = 0.25;
    head.add(snout);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), new THREE.MeshBasicMaterial({ color: '#e6c24a' }));
    eyeL.position.set(-0.14, 0.13, -0.05);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.14;
    head.add(eyeL, eyeR);
    group.add(head);

    tail = new THREE.Group();
    tail.position.set(0, 0.2, -0.82);
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.7, 6), hide);
    tailMesh.rotation.x = -Math.PI / 2;
    tailMesh.position.z = -0.85;
    tail.add(tailMesh);
    group.add(tail);

    [[-0.36, 0.5], [0.36, 0.5], [-0.36, -0.45], [0.36, -0.45]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.22), hide);
      leg.position.set(x, 0.1, z);
      group.add(leg);
      legs.push(leg);
    });
  } else if (species === 'piranha') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#707b80', roughness: 0.3, metalness: 0.55 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: '#c43b2b', roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bodyMat);
    body.scale.set(0.42, 0.9, 1.45);
    group.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bellyMat);
    belly.scale.set(0.4, 0.55, 1.1);
    belly.position.y = -0.07;
    group.add(belly);
    tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.2, 4), bodyMat);
    tail.rotation.x = Math.PI / 2;
    tail.scale.set(0.2, 1, 1);
    tail.position.z = -0.28;
    group.add(tail);
  } else if (species === 'macaco') {
    const fur = new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.92 });
    const faceMat = new THREE.MeshStandardMaterial({ color: '#d4b494', roughness: 0.85 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#2b1e14', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), fur);
    body.scale.set(0.85, 1.0, 1.2);
    body.position.y = 0.42;
    body.castShadow = true;
    group.add(body);

    head = new THREE.Group();
    head.position.set(0, 0.62, 0.2);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), faceMat);
    head.add(skull);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.156, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
    cap.position.y = 0.03;
    head.add(cap);
    group.add(head);

    [[-0.14, 0.14], [0.14, 0.14], [-0.14, -0.14], [0.14, -0.14]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.03, 0.34, 6), fur);
      leg.position.set(x, 0.17, z);
      group.add(leg);
      legs.push(leg);
    });
    tail = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 12, Math.PI * 1.4), fur);
    tail.position.set(0, 0.54, -0.3);
    tail.rotation.y = Math.PI / 2;
    group.add(tail);
  } else if (species === 'queixada') {
    const fur = new THREE.MeshStandardMaterial({ color: '#3b332f', roughness: 0.92 });
    const jawMat = new THREE.MeshStandardMaterial({ color: '#c4bcae', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.9), fur);
    body.position.y = 0.44;
    body.castShadow = true;
    group.add(body);
    head = new THREE.Group();
    head.position.set(0, 0.46, 0.52);
    const skull = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 6), fur);
    skull.rotation.x = Math.PI / 2;
    head.add(skull);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.16), jawMat);
    cheek.position.set(0, -0.07, 0);
    head.add(cheek);
    group.add(head);
    [[-0.16, 0.28], [0.16, 0.28], [-0.16, -0.28], [0.16, -0.28]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.34, 6), fur);
      leg.position.set(x, 0.17, z);
      group.add(leg);
      legs.push(leg);
    });
  } else {
    // Arara-vermelha (flying scarlet macaw)
    const redMat = new THREE.MeshStandardMaterial({ color: '#c92e24', roughness: 0.72 });
    const blueMat = new THREE.MeshStandardMaterial({ color: '#215fa3', roughness: 0.7 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#d9b53b', roughness: 0.75 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.48, 8), redMat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const tailM = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.52, 5), blueMat);
    tailM.rotation.x = -Math.PI / 2;
    tailM.position.z = -0.45;
    group.add(tailM);

    const wL = new THREE.Group();
    const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.2), redMat);
    wingMeshL.position.x = -0.27;
    const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.02, 0.18), yellowMat);
    tipL.position.x = -0.45;
    wL.add(wingMeshL, tipL);
    const wR = wL.clone();
    wR.scale.x = -1;
    group.add(wL, wR);
    wings.push(wL, wR);
  }

  return { group, legs, tail, head, wings, segments };
}

export function createLegendEntity(type: LegendType): THREE.Group {
  const g = new THREE.Group();

  if (type === 'curupira') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#1c2b21', roughness: 0.9, transparent: true, opacity: 0.88 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.0, 8), bodyMat);
    torso.position.y = 0.85;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), bodyMat);
    head.position.y = 1.52;
    g.add(head);
    // Flaming hair aura
    const fireMat = new THREE.MeshBasicMaterial({ color: '#ff6e24' });
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 6), fireMat);
      const a = (i / 6) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.12, 1.76, Math.sin(a) * 0.12);
      f.rotation.z = Math.cos(a) * 0.28;
      g.add(f);
    }
    const glow = new THREE.PointLight('#ff6a22', 2.8, 12);
    glow.position.y = 1.8;
    g.add(glow);
  } else if (type === 'mapinguari') {
    const furMat = new THREE.MeshStandardMaterial({ color: '#3b2c1e', roughness: 0.98 });
    const mossMat = new THREE.MeshStandardMaterial({ color: '#2f4d28', roughness: 0.96 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 1.15), furMat);
    torso.position.y = 2.0;
    g.add(torso);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 10), mossMat);
    shoulder.position.y = 2.9;
    g.add(shoulder);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffaa33' }));
    eye.position.set(0, 2.6, 0.62);
    g.add(eye);
    const glow = new THREE.PointLight('#ff9933', 2.0, 12);
    glow.position.set(0, 2.6, 1.2);
    g.add(glow);
  } else {
    // Cobra-Grande
    const mat = new THREE.MeshStandardMaterial({ color: '#1b2626', roughness: 0.35, metalness: 0.3 });
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.85 - i * 0.06, 12, 10), mat);
      seg.position.set(Math.sin(i * 0.8) * 1.2, 0.5 + Math.max(0, 2.6 - i * 0.5), -i * 1.4);
      g.add(seg);
    }
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffb82e' });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), eyeMat);
    eyeL.position.set(-0.35, 3.2, 0.72);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.35;
    g.add(eyeL, eyeR);
    const glow = new THREE.PointLight('#ffb82e', 3.5, 18);
    glow.position.set(0, 3.2, 1.2);
    g.add(glow);
  }

  return g;
}

export function createPlaneWreck(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ map: tex.metalWreck, roughness: 0.45, metalness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#27292b', roughness: 0.75, metalness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#2a4a52', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.65 });

  // Main tilted fuselage
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.45, 11.5, 16), hullMat);
  fuselage.rotation.z = Math.PI / 2;
  fuselage.rotation.y = 0.25;
  fuselage.position.set(0, 1.35, 0);
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  g.add(fuselage);

  // Nose cone & cockpit
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.0, 14), hullMat);
  nose.rotation.z = Math.PI / 2;
  nose.rotation.y = 0.25;
  nose.position.set(-6.8, 1.15, 1.75);
  nose.castShadow = true;
  g.add(nose);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 2.2), glassMat);
  windshield.position.set(-5.2, 2.15, 1.35);
  windshield.rotation.y = 0.25;
  g.add(windshield);

  // Torn left wing angled into mud
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 7.6), hullMat);
  wingL.position.set(-0.5, 1.6, 4.4);
  wingL.rotation.set(0.24, 0.25, 0.12);
  wingL.castShadow = true;
  g.add(wingL);

  // Broken right wing detached nearby
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, 6.2), hullMat);
  wingR.position.set(4.5, 0.55, -5.8);
  wingR.rotation.set(-0.1, -0.5, -0.08);
  wingR.castShadow = true;
  g.add(wingR);

  // Vertical tail fin
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.4, 0.26), hullMat);
  tailFin.position.set(4.8, 3.2, -1.25);
  tailFin.rotation.y = 0.25;
  tailFin.castShadow = true;
  g.add(tailFin);

  // Engine turbine
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.6, 2.2, 12), darkMat);
  engine.rotation.z = Math.PI / 2;
  engine.position.set(-1.5, 1.1, 4.2);
  g.add(engine);

  return g;
}

export function createCampfire(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: tex.rock, roughness: 0.9 });
  const logMat = new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.92 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), stoneMat);
    s.position.set(Math.cos(a) * 0.68, 0.12, Math.sin(a) * 0.68);
    g.add(s);
  }
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.0, 7), logMat);
    log.position.y = 0.18;
    log.rotation.z = Math.PI / 2 - 0.2;
    log.rotation.y = (i / 4) * Math.PI;
    g.add(log);
  }
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.85, 8),
    new THREE.MeshBasicMaterial({ color: '#ff6e1a' })
  );
  flameOuter.position.y = 0.56;
  flameOuter.name = 'campfire_flame';
  g.add(flameOuter);
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.56, 7),
    new THREE.MeshBasicMaterial({ color: '#ffd966' })
  );
  flameInner.position.y = 0.45;
  g.add(flameInner);
  const light = new THREE.PointLight('#ff8f3a', 4.5, 18, 1.3);
  light.position.y = 1.2;
  g.add(light);
  return g;
}

export function createShelter(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.thatch, roughness: 0.95, side: THREE.DoubleSide });

  const posts = [[-1.3, -1.1], [1.3, -1.1], [-1.3, 1.1], [1.3, 1.1]];
  posts.forEach(([x, z], idx) => {
    const h = idx < 2 ? 1.85 : 1.0;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, h, 7), woodMat);
    p.position.set(x, h / 2, z);
    p.castShadow = true;
    g.add(p);
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 2.9), roofMat);
  roof.position.set(0, 1.48, 0);
  roof.rotation.x = 0.34;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);
  return g;
}

export function createRaft(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.88 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#8f7748', roughness: 0.95 });
  for (let i = -3; i <= 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 8), logMat);
    log.rotation.x = Math.PI / 2;
    log.position.set(i * 0.36, 0.18, 0);
    log.castShadow = true;
    g.add(log);
  }
  [-1.1, 1.1].forEach((z) => {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.18), ropeMat);
    cross.position.set(0, 0.35, z);
    g.add(cross);
  });
  return g;
}

export function createResearchStation(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#bfc6bf', roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#394f47', roughness: 0.65, metalness: 0.3 });
  const solarMat = new THREE.MeshStandardMaterial({ color: '#1b3859', roughness: 0.25, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.88 });

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(8.5, 3.4, 6.2), wallMat);
  cabin.position.y = 1.9;
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  g.add(cabin);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.32, 8.2), woodMat);
  deck.position.set(0, 0.16, 0.9);
  deck.receiveShadow = true;
  g.add(deck);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.28, 7.2), roofMat);
  roof.position.y = 3.72;
  roof.castShadow = true;
  g.add(roof);

  const solar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 2.2), solarMat);
  solar.position.set(16, 1.6, -4);
  solar.rotation.x = 0.45;
  g.add(solar);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.6, 6), new THREE.MeshStandardMaterial({ color: '#6b7578', metalness: 0.7 }));
  pole.position.set(16, 0.8, -4);
  g.add(pole);

  return g;
}

export function createRadioTower(): THREE.Group {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#7b878f', roughness: 0.4, metalness: 0.75 });
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 9.5, 6), metal);
    leg.position.set(x * 0.65, 4.75, z * 0.65);
    leg.castShadow = true;
    g.add(leg);
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.8), new THREE.MeshStandardMaterial({ color: '#3b4a42', roughness: 0.6 }));
  box.position.set(0, 0.9, 0);
  g.add(box);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
  beacon.position.y = 9.7;
  g.add(beacon);
  return g;
}

export function createIndigenousVillage(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.9 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: tex.thatch, roughness: 0.95 });

  const positions = [
    { x: 0, z: -2, s: 1.2 },
    { x: -12, z: -8, s: 0.88 },
    { x: 12, z: -8, s: 0.88 },
    { x: -10, z: 12, s: 0.8 },
  ];
  positions.forEach((p) => {
    const hut = new THREE.Group();
    hut.position.set(p.x, 0, p.z);
    hut.scale.setScalar(p.s);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 2.2, 12), woodMat);
    base.position.y = 1.1;
    base.castShadow = true;
    hut.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3.8, 12), thatchMat);
    roof.position.y = 3.9;
    roof.castShadow = true;
    hut.add(roof);
    g.add(hut);
  });

  // Central campfire
  const fire = createCampfire(tex);
  fire.position.set(0, 0, 8);
  g.add(fire);
  return g;
}

export function createRiversideTown(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: tex.woodPlank, roughness: 0.88 });
  const thatchMat = new THREE.MeshStandardMaterial({ map: tex.thatch, roughness: 0.94 });
  const paintedMats = ['#c48a4f', '#5d8a91', '#b5634b', '#6d8a64'].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 })
  );

  // Stilt houses
  const houses = [
    { x: 4, z: -6, m: 0 },
    { x: 14, z: -12, m: 1 },
    { x: 16, z: 4, m: 2 },
    { x: 2, z: 12, m: 3 },
  ];
  houses.forEach((h) => {
    const hg = new THREE.Group();
    hg.position.set(h.x, 0, h.z);
    // Stilts
    for (const [sx, sz] of [[-2.4, -2], [2.4, -2], [-2.4, 2], [2.4, 2]]) {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 2.2, 7), woodMat);
      stilt.position.set(sx, 1.1, sz);
      hg.add(stilt);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.0, 4.6), paintedMats[h.m]);
    body.position.y = 3.2;
    body.castShadow = true;
    hg.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.4, 4), thatchMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.8;
    roof.castShadow = true;
    hg.add(roof);
    const lamp = new THREE.PointLight('#ffbf69', 1.8, 14);
    lamp.position.set(0, 2.8, 2.8);
    hg.add(lamp);
    g.add(hg);
  });

  // Wooden pier extending toward the river
  const pier = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 5.2), woodMat);
  pier.position.set(-16, 0.75, -12);
  pier.receiveShadow = true;
  g.add(pier);

  // Small wooden boat moored at the pier
  const boat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 5.4), woodMat);
  boat.position.set(-28, 0.1, -12);
  g.add(boat);

  return g;
}

export function createWaterfallCave(tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ map: tex.rock, roughness: 0.92 });
  const waterMat = new THREE.MeshStandardMaterial({ color: '#8fd2db', roughness: 0.25, transparent: true, opacity: 0.78 });
  const crystalMat = new THREE.MeshPhysicalMaterial({ color: '#63e3e6', roughness: 0.12, emissive: '#1e6e75', emissiveIntensity: 0.65 });

  // Rock cliff wall flanking waterfall
  const leftCliff = new THREE.Mesh(new THREE.DodecahedronGeometry(9, 1), rockMat);
  leftCliff.scale.set(1.2, 1.4, 0.9);
  leftCliff.position.set(-11, 7, -14);
  leftCliff.castShadow = true;
  g.add(leftCliff);

  const rightCliff = new THREE.Mesh(new THREE.DodecahedronGeometry(9, 1), rockMat);
  rightCliff.scale.set(1.2, 1.4, 0.9);
  rightCliff.position.set(11, 7, -14);
  rightCliff.castShadow = true;
  g.add(rightCliff);

  const arch = new THREE.Mesh(new THREE.BoxGeometry(14, 5.5, 8), rockMat);
  arch.position.set(0, 12, -14);
  g.add(arch);

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 13.5), waterMat);
  sheet.position.set(0, 6.2, -9.8);
  sheet.name = 'waterfall_sheet';
  g.add(sheet);

  // Glowing crystal clusters marking the trail
  [[-6, 1.2, -8], [6, 1.5, -8], [-4, 1.0, -14]].forEach(([x, y, z]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 6), crystalMat);
    c.position.set(x, y, z);
    c.rotation.z = (Math.random() - 0.5) * 0.4;
    g.add(c);
  });

  const caveLight = new THREE.PointLight('#52d8e0', 3.5, 24);
  caveLight.position.set(0, 4, -10);
  g.add(caveLight);

  return g;
}

export function createRescueHelicopter(): { group: THREE.Group; rotor: THREE.Object3D; tailRotor: THREE.Object3D } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#c4452b', roughness: 0.35, metalness: 0.4 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#e6e8e3', roughness: 0.4, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1b3540', roughness: 0.12, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#222629', roughness: 0.5, metalness: 0.65 });

  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 12), bodyMat);
  hull.scale.set(1.0, 0.9, 1.9);
  hull.castShadow = true;
  g.add(hull);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 3.6), whiteMat);
  stripe.position.y = -0.15;
  g.add(stripe);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), glassMat);
  cockpit.scale.set(0.95, 0.8, 1.0);
  cockpit.position.set(0, 0.15, 2.0);
  g.add(cockpit);

  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 5.2, 10), bodyMat);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 0.35, -4.4);
  g.add(boom);

  // Skids
  [-1.1, 1.1].forEach((x) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 8), darkMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(x, -1.65, 0.2);
    g.add(skid);
  });

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.75, 0);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 0.32), darkMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 10.5), darkMat);
  rotor.add(b1, b2);
  g.add(rotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.35, 0.45, -6.9);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.18), darkMat);
  tailRotor.add(tb);
  g.add(tailRotor);

  const searchlight = new THREE.SpotLight('#fff0cf', 6, 48, 0.45, 0.5);
  searchlight.position.set(0, -1.2, 2.4);
  g.add(searchlight);

  return { group: g, rotor, tailRotor };
}

export function createResourceMesh(itemId: ItemId | undefined, tex: TextureLibrary): THREE.Group {
  const g = new THREE.Group();
  if (itemId === 'madeira') {
    const mat = new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.05, 8), mat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = i * 0.4;
      log.position.set(0, 0.12 + i * 0.11, (i - 1) * 0.15);
      log.castShadow = true;
      g.add(log);
    }
  } else if (itemId === 'pedra') {
    const mat = new THREE.MeshStandardMaterial({ map: tex.rock, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24 - i * 0.04, 0), mat);
      r.position.set((i - 1) * 0.22, 0.18, (i % 2) * 0.14);
      r.castShadow = true;
      g.add(r);
    }
  } else if (itemId === 'fruta') {
    const leafMat = new THREE.MeshStandardMaterial({ color: '#2e6b2d', roughness: 0.85 });
    const berryMat = new THREE.MeshStandardMaterial({ color: '#7a256a', roughness: 0.4 });
    const stem = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 7), leafMat);
    stem.position.y = 0.35;
    g.add(stem);
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), berryMat);
      const a = (i / 6) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.24, 0.46 + (i % 2) * 0.1, Math.sin(a) * 0.24);
      g.add(b);
    }
  } else if (itemId === 'planta' || itemId === 'folha') {
    const mat = new THREE.MeshStandardMaterial({ color: itemId === 'planta' ? '#36a868' : '#2d6330', roughness: 0.7, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.9), mat);
      blade.position.y = 0.35;
      blade.rotation.y = (i / 5) * Math.PI * 2;
      blade.rotation.x = 0.48;
      g.add(blade);
    }
  } else if (itemId === 'cristal') {
    const mat = new THREE.MeshPhysicalMaterial({ color: '#6ae8eb', roughness: 0.12, emissive: '#22878c', emissiveIntensity: 0.8 });
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mat);
    c.scale.set(0.75, 1.45, 0.75);
    c.position.y = 0.55;
    g.add(c);
  } else if (itemId === 'kit_medico') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.34, 0.48), new THREE.MeshStandardMaterial({ color: '#d43c32', roughness: 0.45 }));
    box.position.y = 0.18;
    g.add(box);
    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.08), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    cross1.position.y = 0.36;
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.26), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    cross2.position.y = 0.36;
    g.add(cross1, cross2);
  } else if (itemId === 'radio_peca' || itemId === 'bateria') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.36, 0.4),
      new THREE.MeshStandardMaterial({ color: itemId === 'bateria' ? '#d49a38' : '#4a6470', roughness: 0.4, metalness: 0.65 })
    );
    body.position.y = 0.2;
    g.add(body);
  } else if (itemId === 'metal') {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.14, 0.48),
      new THREE.MeshStandardMaterial({ map: tex.metalWreck, roughness: 0.35, metalness: 0.8 })
    );
    m.position.y = 0.1;
    m.rotation.z = 0.14;
    g.add(m);
  } else if (itemId === 'cipo') {
    const v = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.07, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#58783c', roughness: 0.88 })
    );
    v.rotation.x = Math.PI / 2;
    v.position.y = 0.1;
    g.add(v);
  } else {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.38, 0.42),
      new THREE.MeshStandardMaterial({ color: itemId === 'agua' ? '#3d8bc4' : '#9c7850', roughness: 0.65 })
    );
    crate.position.y = 0.2;
    g.add(crate);
  }
  return g;
}

export function createNpcElder(): THREE.Group {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#a8714a', roughness: 0.72 });
  const cloth = new THREE.MeshStandardMaterial({ color: '#8f3f2b', roughness: 0.9 });
  const feather = new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.15, 10), cloth);
  body.position.y = 0.75;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), skin);
  head.position.y = 1.54;
  head.castShadow = true;
  g.add(head);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.32, 5), feather);
    f.position.set(Math.cos(a) * 0.2, 1.78, Math.sin(a) * 0.2);
    f.rotation.z = -Math.cos(a) * 0.45;
    g.add(f);
  }
  return g;
}
