import * as THREE from 'three';
import { TextureBundle } from './materials';

export interface OwnerRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  carriedBag: THREE.Group;
}

export interface RiderScooterRig {
  group: THREE.Group;
  leanGroup: THREE.Group;
  frontAssembly: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  riderTorso: THREE.Group;
  riderHead: THREE.Group;
  tailLightMat: THREE.MeshStandardMaterial;
  deliveryBox: THREE.Mesh;
}

export interface TrafficCar {
  group: THREE.Group;
  laneX: number;
  z: number;
  speed: number;
  halfW: number;
  halfL: number;
}

export interface RoadHazard {
  kind: 'bump' | 'cone' | 'puddle';
  mesh: THREE.Object3D;
  x: number;
  z: number;
  width: number;
  length: number;
  triggered: boolean;
}

export interface KitchenObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface KitchenRefs {
  group: THREE.Group;
  burnerGlowMat: THREE.MeshStandardMaterial;
  panGroup: THREE.Group;
  posScreenMat: THREE.MeshStandardMaterial;
  steamPuffs: THREE.Mesh[];
  waitingRider: THREE.Group;
  counterBag: THREE.Group;
  obstacles: KitchenObstacle[];
  stationMarkers: {
    pos: THREE.Mesh;
    stove: THREE.Mesh;
    pack: THREE.Mesh;
    counter: THREE.Mesh;
  };
}

export function createThermalBagMesh(textures: TextureBundle): THREE.Group {
  const bag = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x2ac1bc,
    roughness: 0.42,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x134e4a,
    roughness: 0.55,
    metalness: 0.1,
  });
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.45,
    map: textures.baeminBox,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.34), bodyMat);
  body.position.y = 0.18;
  body.castShadow = true;
  bag.add(body);

  const labelPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), foilMat);
  labelPlate.position.set(0, 0.19, 0.172);
  bag.add(labelPlate);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.36), trimMat);
  lid.position.y = 0.37;
  lid.castShadow = true;
  bag.add(lid);

  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.02, 8, 18, Math.PI),
    trimMat,
  );
  handle.position.y = 0.4;
  bag.add(handle);

  return bag;
}

export function createOwnerCharacter(textures: TextureBundle): OwnerRig {
  const group = new THREE.Group();

  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x2ac1bc, roughness: 0.52 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.72 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48 });

  // Legs (grounded at y=0)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.72, 12), pantsMat);
    thigh.position.y = -0.36;
    thigh.castShadow = true;
    legPivot.add(thigh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.28), shoeMat);
    shoe.position.set(0, -0.725, -0.04);
    shoe.castShadow = true;
    legPivot.add(shoe);

    return legPivot;
  };

  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  group.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.68, 14), shirtMat);
  torso.position.y = 1.14;
  torso.castShadow = true;
  group.add(torso);

  // Apron front & wraparound waist strap (visible from behind!)
  const apronFront = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.72, 0.26), apronMat);
  apronFront.position.set(0, 1.0, -0.05);
  apronFront.castShadow = true;
  group.add(apronFront);

  const apronBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.07, 16), apronMat);
  apronBelt.position.set(0, 0.92, 0);
  group.add(apronBelt);

  // Knot on the back of the apron (great 3rd-person detail!)
  const apronKnot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), apronMat);
  apronKnot.position.set(0, 0.92, 0.235);
  group.add(apronKnot);

  const strapLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.025), apronMat);
  strapLeft.position.set(-0.07, 0.81, 0.23);
  strapLeft.rotation.z = 0.2;
  const strapRight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.025), apronMat);
  strapRight.position.set(0.07, 0.81, 0.23);
  strapRight.rotation.z = -0.2;
  group.add(strapLeft, strapRight);

  // Arms
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.42, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.24, 10), shirtMat);
    sleeve.position.y = -0.12;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.3, 10), skinMat);
    forearm.position.y = -0.35;
    forearm.castShadow = true;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), skinMat);
    hand.position.y = -0.51;
    armPivot.add(hand);

    return armPivot;
  };

  const leftArm = makeArm(-0.3);
  const rightArm = makeArm(0.3);
  group.add(leftArm, rightArm);

  // Head + Neck + Back of Hair + Chef Cap (distinctive back-of-head silhouette)
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 10), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 16), skinMat);
  cranium.position.y = 0.21;
  cranium.castShadow = true;
  head.add(cranium);

  // Back & side hair cap so back of head looks warm and human
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
    hairMat,
  );
  hairBack.position.set(0, 0.21, 0.02);
  hairBack.rotation.x = 0.35;
  head.add(hairBack);

  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
  earL.position.set(-0.185, 0.2, 0);
  const earR = earL.clone();
  earR.position.x = 0.185;
  head.add(earL, earR);

  // Chef cap with mint band & rear adjuster
  const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.195, 0.14, 16), capMat);
  capCrown.position.y = 0.37;
  capCrown.castShadow = true;
  head.add(capCrown);

  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.197, 0.197, 0.045, 16), apronMat);
  capBand.position.y = 0.31;
  head.add(capBand);

  const capVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.21, 0.02, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7),
    apronMat,
  );
  capVisor.position.set(0, 0.29, -0.05);
  head.add(capVisor);

  group.add(head);

  // Carried thermal bag (shown in front of owner when carrying to counter)
  const carriedBag = createThermalBagMesh(textures);
  carriedBag.position.set(0, 0.88, -0.42);
  carriedBag.visible = false;
  group.add(carriedBag);

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, carriedBag };
}

export function createRiderScooter(textures: TextureBundle): RiderScooterRig {
  const group = new THREE.Group();
  const leanGroup = new THREE.Group();
  group.add(leanGroup);

  const mintPaint = new THREE.MeshPhysicalMaterial({
    color: 0x2ac1bc,
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 0.85,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.75,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.05,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.92,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.72,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  const makeWheel = () => {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.085, 12, 24), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wheel.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 14), chromeMat);
    rim.rotation.z = Math.PI / 2;
    wheel.add(rim);
    return wheel;
  };

  // Rear wheel (z = +0.76)
  const rearWheel = makeWheel();
  rearWheel.position.set(0, 0.32, 0.76);
  leanGroup.add(rearWheel);

  // Rear chassis & engine swingarm
  const floorboard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.95), darkMetal);
  floorboard.position.set(0, 0.31, 0.02);
  floorboard.castShadow = true;
  leanGroup.add(floorboard);

  const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.78), mintPaint);
  rearBody.position.set(0, 0.56, 0.56);
  rearBody.castShadow = true;
  leanGroup.add(rearBody);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.62), seatMat);
  seat.position.set(0, 0.79, 0.32);
  seat.castShadow = true;
  leanGroup.add(seat);

  // Exhaust muffler on right side
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.56, 12), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.27, 0.34, 0.66);
  leanGroup.add(exhaust);

  // Rear fender + glowing taillight
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.05), tailLightMat);
  tailLight.position.set(0, 0.62, 0.97);
  leanGroup.add(tailLight);

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.12, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
  );
  plate.position.set(0, 0.47, 0.98);
  leanGroup.add(plate);

  // Rear rack + Iconic Baemin Thermal Delivery Box (배달통)
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), darkMetal);
  rack.position.set(0, 0.77, 0.88);
  leanGroup.add(rack);

  const boxMatSide = new THREE.MeshPhysicalMaterial({
    color: 0x2ac1bc,
    roughness: 0.32,
    metalness: 0.1,
    clearcoat: 0.5,
  });
  const boxMatBack = new THREE.MeshStandardMaterial({
    map: textures.baeminBox,
    roughness: 0.38,
    metalness: 0.05,
  });
  const deliveryBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.48, 0.5),
    [boxMatSide, boxMatSide, boxMatSide, boxMatSide, boxMatBack, boxMatSide],
  );
  deliveryBox.position.set(0, 1.03, 0.88);
  deliveryBox.castShadow = true;
  leanGroup.add(deliveryBox);

  // Front steering assembly (z = -0.68)
  const frontAssembly = new THREE.Group();
  frontAssembly.position.set(0, 0.32, -0.68);
  leanGroup.add(frontAssembly);

  const frontWheel = makeWheel();
  frontAssembly.add(frontWheel);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.78, 12), chromeMat);
  fork.position.set(0, 0.36, 0.08);
  fork.rotation.x = 0.2;
  frontAssembly.add(fork);

  const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.64, 0.24), mintPaint);
  frontShield.position.set(0, 0.46, 0.12);
  frontShield.rotation.x = 0.18;
  frontShield.castShadow = true;
  frontAssembly.add(frontShield);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 10), darkMetal);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.76, 0.16);
  frontAssembly.add(handlebar);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.34, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.45, roughness: 0.1 }),
  );
  windshield.position.set(0, 0.94, 0.06);
  windshield.rotation.x = -0.25;
  frontAssembly.add(windshield);

  const headlight = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.06, 14),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 1.3 }),
  );
  headlight.rotation.x = Math.PI / 2;
  headlight.position.set(0, 0.56, -0.02);
  frontAssembly.add(headlight);

  // Side mirrors
  [-0.31, 0.31].forEach((mx) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), darkMetal);
    stem.position.set(mx, 0.84, 0.16);
    frontAssembly.add(stem);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.03), darkMetal);
    mirror.position.set(mx * 1.12, 0.93, 0.17);
    frontAssembly.add(mirror);
  });

  // Seated Rider (3rd-person back-of-head view!)
  const riderTorso = new THREE.Group();
  riderTorso.position.set(0, 0.85, 0.25);
  leanGroup.add(riderTorso);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x229e9a, roughness: 0.55 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.22,
    roughness: 0.3,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });

  // Rider hips & legs resting on footboard
  [-0.17, 0.17].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.52, 10), darkMetal);
    leg.position.set(lx, -0.18, -0.2);
    leg.rotation.x = -0.65;
    leg.castShadow = true;
    riderTorso.add(leg);
  });

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.56, 14), jacketMat);
  chest.position.set(0, 0.26, -0.02);
  chest.rotation.x = 0.22; // Slight forward riding lean
  chest.castShadow = true;
  riderTorso.add(chest);

  // Back reflective stripe (clearly visible in 3rd person chase cam)
  const backStripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.03), stripeMat);
  backStripe.position.set(0, 0.28, 0.21);
  backStripe.rotation.x = 0.22;
  riderTorso.add(backStripe);

  // Arms reaching forward to handlebars
  [-0.24, 0.24].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.54, 10), jacketMat);
    arm.position.set(ax, 0.34, -0.34);
    arm.rotation.x = 1.28;
    arm.rotation.z = ax < 0 ? -0.16 : 0.16;
    arm.castShadow = true;
    riderTorso.add(arm);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), gloveMat);
    glove.position.set(ax * 1.18, 0.24, -0.64);
    riderTorso.add(glove);
  });

  // Rider Helmet (signature Baemin Mint + rear vent + reflective tab -> unmistakable 뒤통수!)
  const riderHead = new THREE.Group();
  riderHead.position.set(0, 0.64, -0.1);
  riderTorso.add(riderHead);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 18), mintPaint);
  helmetShell.scale.set(0.96, 1.0, 1.08);
  helmetShell.castShadow = true;
  riderHead.add(helmetShell);

  const helmetNeckGasket = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.038, 10, 18),
    seatMat,
  );
  helmetNeckGasket.rotation.x = Math.PI / 2;
  helmetNeckGasket.position.set(0, -0.13, 0.03);
  riderHead.add(helmetNeckGasket);

  const helmetRearVent = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), darkMetal);
  helmetRearVent.position.set(0, 0.09, 0.2);
  riderHead.add(helmetRearVent);

  const helmetRearReflector = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.025), stripeMat);
  helmetRearReflector.position.set(0, -0.05, 0.215);
  riderHead.add(helmetRearReflector);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.214, 16, 12, Math.PI * 0.7, Math.PI * 0.6, Math.PI * 0.28, Math.PI * 0.35),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.6 }),
  );
  riderHead.add(visor);

  return {
    group,
    leanGroup,
    frontAssembly,
    frontWheel,
    rearWheel,
    riderTorso,
    riderHead,
    tailLightMat,
    deliveryBox,
  };
}

export function createKitchenEnvironment(textures: TextureBundle): KitchenRefs {
  const group = new THREE.Group();

  // Floor (grounded at y=0)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 10),
    new THREE.MeshStandardMaterial({ map: textures.kitchenTile, roughness: 0.45 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, -4);
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.72 });
  const tileWallMat = new THREE.MeshStandardMaterial({ color: 0xd9f2f0, roughness: 0.48 });

  // Back wall (z = -9)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(11, 4.2, 0.25), wallMat);
  backWall.position.set(0, 2.1, -9);
  backWall.receiveShadow = true;
  group.add(backWall);

  const backBacksplash = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.5, 0.06), tileWallMat);
  backBacksplash.position.set(0, 1.35, -8.85);
  group.add(backBacksplash);

  // Side walls (x = -5.5, +5.5)
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 10), wallMat);
  leftWall.position.set(-5.5, 2.1, -4);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 10), wallMat);
  rightWall.position.set(5.5, 2.1, -4);
  group.add(leftWall, rightWall);

  // Storefront header & open pickup window on z = +0.8 (facing the street!)
  const frontTopBeam = new THREE.Mesh(new THREE.BoxGeometry(11, 1.3, 0.35), wallMat);
  frontTopBeam.position.set(0, 3.55, 0.8);
  group.add(frontTopBeam);

  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.15),
    new THREE.MeshStandardMaterial({ map: textures.storeSign, roughness: 0.38 }),
  );
  signMesh.position.set(0, 3.55, 1.0);
  group.add(signMesh);

  // Stainless steel stove station (left-back: x=-2.4, z=-7.4)
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodCounter, roughness: 0.55 });

  const stoveBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.2), steelMat);
  stoveBase.position.set(-2.3, 0.45, -7.8);
  stoveBase.castShadow = true;
  stoveBase.receiveShadow = true;
  group.add(stoveBase);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.55, 1.3), steelMat);
  hood.position.set(-2.3, 2.85, -7.8);
  group.add(hood);

  const burnerGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff6b00,
    emissive: 0xff4500,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const burnerRing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 16), burnerGlowMat);
  burnerRing.position.set(-2.3, 0.93, -7.75);
  group.add(burnerRing);

  const panGroup = new THREE.Group();
  panGroup.position.set(-2.3, 0.97, -7.75);
  const panBody = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.14, 18), darkMat);
  panBody.position.y = 0.07;
  panBody.castShadow = true;
  const panHandle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.38), darkMat);
  panHandle.position.set(0, 0.1, 0.42);
  const broth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.03, 16),
    new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0xc2410c, emissiveIntensity: 0.35, roughness: 0.2 }),
  );
  broth.position.y = 0.12;
  panGroup.add(panBody, panHandle, broth);
  group.add(panGroup);

  // Steam puffs over pan
  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.09 + (i % 2) * 0.04, 10, 10), steamMat);
    puff.position.set(-2.3 + ((i % 3) - 1) * 0.1, 1.2 + i * 0.18, -7.75);
    group.add(puff);
    steamPuffs.push(puff);
  }

  // POS Order Station (left side table: x=-3.6, z=-3.6)
  const posTable = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.1), woodMat);
  posTable.position.set(-3.7, 0.45, -3.6);
  posTable.castShadow = true;
  group.add(posTable);

  const posStand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.12), darkMat);
  posStand.position.set(-3.7, 1.05, -3.6);
  group.add(posStand);

  const posScreenMat = new THREE.MeshStandardMaterial({
    color: 0x2ac1bc,
    emissive: 0x2ac1bc,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const posTablet = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.05), posScreenMat);
  posTablet.position.set(-3.7, 1.28, -3.55);
  posTablet.rotation.x = -0.32;
  group.add(posTablet);

  // Thermal Packing Station (right-back: x=+2.4, z=-6.6)
  const packTable = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.9, 1.3), woodMat);
  packTable.position.set(2.4, 0.45, -6.6);
  packTable.castShadow = true;
  packTable.receiveShadow = true;
  group.add(packTable);

  const heatLampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), steelMat);
  heatLampPole.position.set(3.2, 1.45, -6.9);
  const heatLampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.26, 14),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45 }),
  );
  heatLampShade.position.set(2.8, 1.9, -6.6);
  group.add(heatLampPole, heatLampShade);

  // Front Pickup Counter (z = +0.55, center)
  const pickupCounter = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.95, 1.0), woodMat);
  pickupCounter.position.set(0, 0.475, 0.55);
  pickupCounter.castShadow = true;
  pickupCounter.receiveShadow = true;
  group.add(pickupCounter);

  // Front glass-and-wall wings beside the pickup counter so owner is enclosed cleanly
  [-4.05, 4.05].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.9, 0.3), wallMat);
    wing.position.set(wx, 1.45, 0.8);
    wing.castShadow = true;
    wing.receiveShadow = true;
    group.add(wing);
  });

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.35, 0.08, 1.12), steelMat);
  counterTop.position.set(0, 0.97, 0.55);
  group.add(counterTop);

  const counterBag = createThermalBagMesh(textures);
  counterBag.position.set(0, 1.01, 0.55);
  counterBag.visible = false;
  group.add(counterBag);

  // Waiting Rider outside counter (at z = +2.1 facing the counter!)
  const waitingRider = new THREE.Group();
  waitingRider.position.set(0.3, 0, 2.05);
  const wJacket = new THREE.MeshStandardMaterial({ color: 0x2ac1bc, roughness: 0.52 });
  const wPants = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const wLegs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.82, 12), wPants);
  wLegs.position.y = 0.41;
  const wBody = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.2, 0.65, 12), wJacket);
  wBody.position.y = 1.12;
  const wHelmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 14, 14),
    new THREE.MeshPhysicalMaterial({ color: 0x2ac1bc, roughness: 0.25, clearcoat: 0.8 }),
  );
  wHelmet.position.y = 1.66;
  waitingRider.add(wLegs, wBody, wHelmet);
  group.add(waitingRider);

  // Glowing floor ring markers for stations
  const makeMarker = (x: number, z: number, colorHex: number) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 28),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.03, z);
    group.add(ring);
    return ring;
  };

  const stationMarkers = {
    pos: makeMarker(-2.6, -3.6, 0x2ac1bc),
    stove: makeMarker(-2.3, -6.5, 0xf97316),
    pack: makeMarker(2.4, -5.3, 0xf59e0b),
    counter: makeMarker(0, -0.55, 0x2ac1bc),
  };

  const obstacles: KitchenObstacle[] = [
    // Stove base: center (-2.3, -7.8), size (2.4 x 1.2)
    { minX: -3.5, maxX: -1.1, minZ: -8.4, maxZ: -7.2 },
    // POS table: center (-3.7, -3.6), size (1.4 x 1.1)
    { minX: -4.4, maxX: -3.0, minZ: -4.15, maxZ: -3.05 },
    // Thermal packing table: center (2.4, -6.6), size (2.5 x 1.3)
    { minX: 1.15, maxX: 3.65, minZ: -7.25, maxZ: -5.95 },
    // Pickup counter: center (0, 0.55), size (5.2 x 1.0)
    { minX: -2.6, maxX: 2.6, minZ: 0.05, maxZ: 1.05 },
  ];

  return {
    group,
    burnerGlowMat,
    panGroup,
    posScreenMat,
    steamPuffs,
    waitingRider,
    counterBag,
    obstacles,
    stationMarkers,
  };
}

export interface CityCourseRefs {
  group: THREE.Group;
  trafficCars: TrafficCar[];
  hazards: RoadHazard[];
  destinationZ: number;
  destinationGroup: THREE.Group;
}

export function createCityCourse(
  textures: TextureBundle,
  courseLength: number,
): CityCourseRefs {
  const group = new THREE.Group();
  const destinationZ = courseLength;

  // Surrounding city ground plane extending behind the store and past destination
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, roughness: 0.92 });
  const surroundingGround = new THREE.Mesh(new THREE.PlaneGeometry(260, courseLength + 180), groundMat);
  surroundingGround.rotation.x = -Math.PI / 2;
  surroundingGround.position.set(0, -0.02, courseLength / 2 - 20);
  surroundingGround.receiveShadow = true;
  group.add(surroundingGround);

  // Main 4-lane asphalt road starting in front of the storefront (+Z away from store!)
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.roadAsphalt,
    roughness: 0.82,
    metalness: 0.04,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(13, courseLength + 80), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.01, courseLength / 2 + 40);
  road.receiveShadow = true;
  group.add(road);

  // Storefront sidewalk apron connecting store front (z=1) to road edge
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const storeApron = new THREE.Mesh(new THREE.BoxGeometry(13, 0.12, 3.0), sidewalkMat);
  storeApron.position.set(0, 0.04, 1.3);
  storeApron.receiveShadow = true;
  group.add(storeApron);

  // Left & Right sidewalks along the avenue (+Z)
  [-9.5, 9.5].forEach((sx) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(6, 0.16, courseLength + 80), sidewalkMat);
    sw.position.set(sx, 0.08, courseLength / 2 + 40);
    sw.receiveShadow = true;
    group.add(sw);

    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, courseLength + 80),
      curbMat,
    );
    curb.position.set(sx < 0 ? -6.55 : 6.55, 0.09, courseLength / 2 + 40);
    group.add(curb);
  });

  // Crosswalks along the route (+Z)
  const cwMat = new THREE.MeshStandardMaterial({
    map: textures.crosswalk,
    roughness: 0.8,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (let z = 35; z < destinationZ - 25; z += 85) {
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 4.4), cwMat);
    cw.rotation.x = -Math.PI / 2;
    cw.position.set(0, 0.025, z);
    group.add(cw);
  }

  // Korean city buildings lining both sides of the street (+Z, starting clear of store)
  const buildingPalette = [0x334155, 0x475569, 0x3b4252, 0x52525b, 0x3f3f46];
  const windowLitMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.42,
    roughness: 0.3,
  });
  const mintAccentMat = new THREE.MeshStandardMaterial({
    color: 0x2ac1bc,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });

  let bIdx = 0;
  for (let z = 16; z < destinationZ + 35; z += 18) {
    [-16.5, 16.5].forEach((bx) => {
      bIdx++;
      const h = 8 + ((bIdx * 7) % 14);
      const w = 7.5;
      const d = 12;
      const bMat = new THREE.MeshStandardMaterial({
        color: buildingPalette[bIdx % buildingPalette.length],
        roughness: 0.78,
      });
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
      bldg.position.set(bx, h / 2, z);
      bldg.castShadow = true;
      bldg.receiveShadow = true;
      group.add(bldg);

      const shopFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 2.4, 7.6),
        bIdx % 3 === 0 ? mintAccentMat : windowLitMat,
      );
      shopFront.position.set(bx < 0 ? bx + w / 2 + 0.05 : bx - w / 2 - 0.05, 1.5, z);
      group.add(shopFront);

      for (let wy = 4.5; wy < h - 1.5; wy += 3.0) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 6.2), windowLitMat);
        win.position.set(bx < 0 ? bx + w / 2 + 0.04 : bx - w / 2 - 0.04, wy, z);
        group.add(win);
      }
    });
  }

  // Instanced Street Trees along sidewalks (+Z)
  const treeCount = Math.floor((courseLength + 40) / 14) * 2;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.22, 1.9, 8);
  trunkGeo.translate(0, 0.95, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const canopyGeo = new THREE.DodecahedronGeometry(1.15, 1);
  canopyGeo.translate(0, 2.65, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let tIdx = 0;
  for (let z = 12; z < destinationZ + 20 && tIdx < treeCount - 1; z += 14) {
    [-7.6, 7.6].forEach((tx) => {
      if (tIdx >= treeCount) return;
      const s = 0.88 + ((tIdx * 17) % 30) / 100;
      dummy.position.set(tx, 0.16, z);
      dummy.scale.set(s, s, s);
      dummy.rotation.y = tIdx * 0.9;
      dummy.updateMatrix();
      trunks.setMatrixAt(tIdx, dummy.matrix);
      canopies.setMatrixAt(tIdx, dummy.matrix);
      color.setHSL(0.32 + ((tIdx % 5) - 2) * 0.018, 0.46, 0.34 + (tIdx % 3) * 0.04);
      canopies.setColorAt(tIdx, color);
      tIdx++;
    });
  }
  trunks.count = tIdx;
  canopies.count = tIdx;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  group.add(trunks, canopies);

  // Hazards: Speed bumps (과속방지턱) & Traffic Cones along +Z
  const hazards: RoadHazard[] = [];
  const bumpMat = new THREE.MeshStandardMaterial({ map: textures.speedBump, roughness: 0.65 });
  for (let z = 55; z < destinationZ - 38; z += 72) {
    const bump = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 1.3), bumpMat);
    bump.position.set(0, 0.07, z);
    bump.receiveShadow = true;
    group.add(bump);
    hazards.push({
      kind: 'bump',
      mesh: bump,
      x: 0,
      z,
      width: 12.2,
      length: 1.5,
      triggered: false,
    });
  }

  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const coneStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const conePositions = [95, 175, 245, 315, 365];
  conePositions.forEach((cz, idx) => {
    if (cz > destinationZ - 30) return;
    const cx = idx % 2 === 0 ? -2.2 : 2.2;
    const coneGroup = new THREE.Group();
    coneGroup.position.set(cx, 0, cz);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 12), coneMat);
    cone.position.y = 0.36;
    cone.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.16, 12), coneStripeMat);
    band.position.y = 0.42;
    coneGroup.add(cone, band);
    group.add(coneGroup);
    hazards.push({
      kind: 'cone',
      mesh: coneGroup,
      x: cx,
      z: cz,
      width: 0.9,
      length: 0.9,
      triggered: false,
    });
  });

  // Moving Traffic Cars (+Z forward on x < 0 lanes, -Z oncoming on x > 0 lanes)
  const trafficCars: TrafficCar[] = [];
  const carColors = [0xf8fafc, 0xfbbf24, 0x60a5fa, 0x94a3b8, 0xf97316];
  const carLanes = [-4.2, -1.6, 1.6, 4.2];

  for (let i = 0; i < 10; i++) {
    const laneIdx = i % carLanes.length;
    const laneX = carLanes[laneIdx];
    const cz = 48 + i * 36;
    if (cz > destinationZ - 28) continue;

    const carGroup = new THREE.Group();
    const carColor = carColors[i % carColors.length];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: carColor,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.6,
    });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.6 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 4.1), bodyMat);
    chassis.position.y = 0.56;
    chassis.castShadow = true;
    carGroup.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.54, 2.15), glassMat);
    cabin.position.set(0, 1.15, 0.1);
    cabin.castShadow = true;
    carGroup.add(cabin);

    [
      [-0.88, -1.25],
      [0.88, -1.25],
      [-0.88, 1.25],
      [0.88, 1.25],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      carGroup.add(w);
    });

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.7,
    });
    [-0.65, 0.65].forEach((tx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), tailMat);
      tl.position.set(tx, 0.62, 2.06);
      carGroup.add(tl);
    });

    if (i % 3 === 1) {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.6 }),
      );
      taxiSign.position.set(0, 1.5, 0);
      carGroup.add(taxiSign);
    }

    // Rider travels +Z; right-hand side of +Z road is laneX < 0
    const isSameDirection = laneX < 0;
    const speed = isSameDirection ? 7 + (i % 3) * 2.2 : -(8 + (i % 3) * 2.0);
    if (isSameDirection) {
      carGroup.rotation.y = Math.PI;
    }

    carGroup.position.set(laneX, 0, cz);
    group.add(carGroup);
    trafficCars.push({
      group: carGroup,
      laneX,
      z: cz,
      speed,
      halfW: 0.96,
      halfL: 2.1,
    });
  }

  // Destination Arrival Zone (고객님 댁 앞 at +destinationZ)
  const destinationGroup = new THREE.Group();
  destinationGroup.position.set(0, 0, destinationZ);

  const arrivalPad = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 7.0),
    new THREE.MeshStandardMaterial({
      map: textures.destinationMat,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  arrivalPad.rotation.x = -Math.PI / 2;
  arrivalPad.rotation.z = Math.PI;
  arrivalPad.position.set(0, 0.03, 0);
  destinationGroup.add(arrivalPad);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2ac1bc, roughness: 0.35 });
  [-4.4, 4.4].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), pillarMat);
    pillar.position.set(px, 2.1, 0);
    pillar.castShadow = true;
    destinationGroup.add(pillar);
  });
  const archTop = new THREE.Mesh(
    new THREE.BoxGeometry(9.3, 0.95, 0.5),
    new THREE.MeshStandardMaterial({
      color: 0x2ac1bc,
      emissive: 0x14b8a6,
      emissiveIntensity: 0.3,
      roughness: 0.3,
    }),
  );
  archTop.position.set(0, 4.35, 0);
  destinationGroup.add(archTop);

  const customer = new THREE.Group();
  customer.position.set(-7.4, 0.16, 0);
  const cBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.2, 0.9, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 }),
  );
  cBody.position.y = 0.65;
  const cHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.6 }),
  );
  cHead.position.y = 1.32;
  customer.add(cBody, cHead);
  destinationGroup.add(customer);

  group.add(destinationGroup);

  return {
    group,
    trafficCars,
    hazards,
    destinationZ,
    destinationGroup,
  };
}
