import * as THREE from 'three';

export type PieceType3D = 'p' | 'r' | 'n' | 'b' | 'q' | 'k';
export type PieceColor3D = 'w' | 'b';

export interface PieceLibrary3D {
  createPieceMesh: (color: PieceColor3D, type: PieceType3D) => THREE.Group;
  dispose: () => void;
}

const SEGMENTS = 36;

function lathe(points: Array<[number, number]>, segs = SEGMENTS): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(vecs, segs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted Staunton chess pieces as multi-part THREE.Group hierarchies
 * pivoted flush at bottom-center (y = 0). Uses varied PBR materials per part
 * (matte felt pad, brushed titanium trim collar, satin sterling platinum or
 * mirror-clearcoated smoked obsidian onyx body).
 */
export function createPieceLibrary3D(): PieceLibrary3D {
  const geometries: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  // Shared PBR Materials — pure stealth obsidian & brushed platinum (zero gold)
  const whiteBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e8ec,
    metalness: 0.36,
    roughness: 0.24,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.25,
  });

  const whiteTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xbec3cc,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.4,
    envMapIntensity: 1.4,
  });

  const blackBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x16181e,
    metalness: 0.34,
    roughness: 0.15,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
    envMapIntensity: 1.55,
  });

  const blackTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x717784,
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.4,
    envMapIntensity: 1.6,
  });

  const feltMat = new THREE.MeshStandardMaterial({
    color: 0x111214,
    metalness: 0.0,
    roughness: 0.96,
  });

  // Base felt pad + collar ring helper geometries
  const feltGeo = (r: number) => track(new THREE.CylinderGeometry(r * 0.96, r * 0.98, 0.026, SEGMENTS));
  const collarGeo = (r: number, tube = 0.018) => track(new THREE.TorusGeometry(r, tube, 12, SEGMENTS));

  // === PAWN ===
  const pawnBody = track(
    lathe([
      [0.31, 0.02],
      [0.33, 0.055],
      [0.29, 0.105],
      [0.23, 0.14],
      [0.22, 0.17],
      [0.14, 0.32],
      [0.105, 0.46],
      [0.165, 0.505],
      [0.175, 0.53],
      [0.10, 0.555],
      [0.12, 0.59],
    ])
  );
  const pawnHead = track(new THREE.SphereGeometry(0.155, 28, 22));
  const pawnFelt = feltGeo(0.31);
  const pawnCollar = collarGeo(0.172, 0.014);

  // === ROOK ===
  const rookBody = track(
    lathe([
      [0.35, 0.02],
      [0.37, 0.06],
      [0.33, 0.12],
      [0.265, 0.16],
      [0.245, 0.20],
      [0.205, 0.44],
      [0.195, 0.64],
      [0.255, 0.69],
      [0.28, 0.74],
      [0.285, 0.84],
      [0.215, 0.84],
      [0.205, 0.78],
      [0.01, 0.78],
    ])
  );
  const rookToothGeo = track(new THREE.BoxGeometry(0.095, 0.11, 0.08));
  const rookFelt = feltGeo(0.35);
  const rookCollar = collarGeo(0.252, 0.016);

  // === KNIGHT (Multi-part sculpted Arabian warhorse profile) ===
  const knightPlinth = track(
    lathe([
      [0.35, 0.02],
      [0.37, 0.06],
      [0.33, 0.12],
      [0.27, 0.17],
      [0.25, 0.22],
      [0.20, 0.25],
      [0.01, 0.25],
    ])
  );

  const horseShape = new THREE.Shape();
  horseShape.moveTo(-0.18, 0.22);
  horseShape.bezierCurveTo(-0.22, 0.36, -0.21, 0.56, -0.11, 0.73); // chest/throat sweep
  horseShape.bezierCurveTo(-0.07, 0.80, -0.09, 0.88, -0.04, 0.94); // forehead to brow
  horseShape.lineTo(-0.01, 1.03); // crest/poll
  horseShape.lineTo(0.06, 0.96); // ear base front
  horseShape.bezierCurveTo(0.16, 0.92, 0.24, 0.83, 0.29, 0.74); // nasal bridge
  horseShape.bezierCurveTo(0.32, 0.69, 0.29, 0.62, 0.22, 0.60); // muzzle / nostrils
  horseShape.bezierCurveTo(0.16, 0.59, 0.11, 0.61, 0.07, 0.64); // chin / jaw underside
  horseShape.bezierCurveTo(0.03, 0.66, 0.02, 0.62, 0.04, 0.56); // throat curve
  horseShape.bezierCurveTo(0.11, 0.44, 0.18, 0.34, 0.18, 0.22); // rear base curve
  horseShape.closePath();

  const knightHeadGeo = track(
    new THREE.ExtrudeGeometry(horseShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.038,
      bevelSegments: 5,
      curveSegments: 22,
    })
  );
  knightHeadGeo.translate(0, 0, -0.08);
  knightHeadGeo.computeVertexNormals();

  // Sculpted mane crest ridge along back of neck
  const maneShape = new THREE.Shape();
  maneShape.moveTo(-0.18, 0.26);
  maneShape.bezierCurveTo(-0.26, 0.42, -0.25, 0.64, -0.15, 0.82);
  maneShape.lineTo(-0.05, 0.96);
  maneShape.lineTo(-0.02, 0.92);
  maneShape.bezierCurveTo(-0.10, 0.78, -0.17, 0.56, -0.13, 0.28);
  maneShape.closePath();
  const knightManeGeo = track(
    new THREE.ExtrudeGeometry(maneShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 3,
      curveSegments: 16,
    })
  );
  knightManeGeo.translate(0, 0, -0.025);
  knightManeGeo.computeVertexNormals();

  const knightEarGeo = track(new THREE.ConeGeometry(0.036, 0.13, 8));
  const knightFelt = feltGeo(0.35);
  const knightCollar = collarGeo(0.245, 0.017);

  // === BISHOP ===
  const bishopBody = track(
    lathe([
      [0.34, 0.02],
      [0.36, 0.06],
      [0.315, 0.12],
      [0.255, 0.165],
      [0.23, 0.205],
      [0.145, 0.42],
      [0.115, 0.58],
      [0.21, 0.635],
      [0.22, 0.66],
      [0.135, 0.69],
      [0.195, 0.81],
      [0.205, 0.90],
      [0.145, 1.02],
      [0.07, 1.11],
      [0.01, 1.13],
    ])
  );
  const bishopFinial = track(new THREE.SphereGeometry(0.068, 18, 14));
  const bishopBand = track(new THREE.BoxGeometry(0.04, 0.18, 0.26));
  const bishopFelt = feltGeo(0.34);
  const bishopCollar = collarGeo(0.212, 0.015);

  // === QUEEN ===
  const queenBody = track(
    lathe([
      [0.365, 0.02],
      [0.385, 0.065],
      [0.34, 0.13],
      [0.27, 0.18],
      [0.25, 0.225],
      [0.165, 0.48],
      [0.125, 0.71],
      [0.23, 0.775],
      [0.24, 0.805],
      [0.145, 0.84],
      [0.23, 1.03],
      [0.275, 1.14],
      [0.215, 1.17],
      [0.16, 1.24],
      [0.01, 1.27],
    ])
  );
  const queenPearlGeo = track(new THREE.SphereGeometry(0.044, 14, 12));
  const queenSpikeGeo = track(new THREE.ConeGeometry(0.036, 0.11, 8));
  const queenTopOrb = track(new THREE.SphereGeometry(0.062, 16, 14));
  const queenFelt = feltGeo(0.365);
  const queenCollar = collarGeo(0.232, 0.017);

  // === KING ===
  const kingBody = track(
    lathe([
      [0.385, 0.02],
      [0.405, 0.07],
      [0.355, 0.14],
      [0.285, 0.195],
      [0.26, 0.24],
      [0.175, 0.52],
      [0.135, 0.78],
      [0.245, 0.855],
      [0.255, 0.89],
      [0.155, 0.925],
      [0.245, 1.13],
      [0.265, 1.24],
      [0.19, 1.31],
      [0.12, 1.34],
      [0.01, 1.35],
    ])
  );
  const kingCrossV = track(new THREE.BoxGeometry(0.068, 0.25, 0.068));
  const kingCrossH = track(new THREE.BoxGeometry(0.20, 0.062, 0.068));
  const kingFelt = feltGeo(0.385);
  const kingCollar = collarGeo(0.248, 0.019);

  const enableShadows = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  };

  const createPieceMesh = (color: PieceColor3D, type: PieceType3D): THREE.Group => {
    const group = new THREE.Group();
    const bodyMat = color === 'w' ? whiteBodyMat : blackBodyMat;
    const trimMat = color === 'w' ? whiteTrimMat : blackTrimMat;

    const addFelt = (geo: THREE.BufferGeometry) => {
      const m = new THREE.Mesh(geo, feltMat);
      m.position.y = 0.013;
      group.add(m);
    };

    const addCollar = (geo: THREE.BufferGeometry, y: number) => {
      const m = new THREE.Mesh(geo, trimMat);
      m.rotation.x = Math.PI / 2;
      m.position.y = y;
      group.add(m);
    };

    if (type === 'p') {
      addFelt(pawnFelt);
      const body = new THREE.Mesh(pawnBody, bodyMat);
      const head = new THREE.Mesh(pawnHead, bodyMat);
      head.position.y = 0.675;
      addCollar(pawnCollar, 0.515);
      addCollar(pawnCollar, 0.14);
      group.add(body, head);
    } else if (type === 'r') {
      addFelt(rookFelt);
      const body = new THREE.Mesh(rookBody, bodyMat);
      group.add(body);
      addCollar(rookCollar, 0.695);
      addCollar(rookCollar, 0.16);
      // 8 sculpted turret crenellations
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const tooth = new THREE.Mesh(rookToothGeo, bodyMat);
        tooth.position.set(Math.cos(a) * 0.242, 0.89, Math.sin(a) * 0.242);
        tooth.rotation.y = -a + Math.PI / 2;
        group.add(tooth);
      }
    } else if (type === 'n') {
      addFelt(knightFelt);
      const plinth = new THREE.Mesh(knightPlinth, bodyMat);
      group.add(plinth);
      addCollar(knightCollar, 0.19);

      const headGroup = new THREE.Group();
      const head = new THREE.Mesh(knightHeadGeo, bodyMat);
      const mane = new THREE.Mesh(knightManeGeo, trimMat);
      const earL = new THREE.Mesh(knightEarGeo, bodyMat);
      earL.position.set(-0.015, 1.03, 0.055);
      earL.rotation.z = -0.22;
      const earR = new THREE.Mesh(knightEarGeo, bodyMat);
      earR.position.set(-0.015, 1.03, -0.055);
      earR.rotation.z = -0.22;
      headGroup.add(head, mane, earL, earR);

      // Face forward towards enemy side (White faces -Z, Black faces +Z)
      headGroup.rotation.y = color === 'w' ? Math.PI / 2 : -Math.PI / 2;
      group.add(headGroup);
    } else if (type === 'b') {
      addFelt(bishopFelt);
      const body = new THREE.Mesh(bishopBody, bodyMat);
      const finial = new THREE.Mesh(bishopFinial, trimMat);
      finial.position.y = 1.155;
      const band = new THREE.Mesh(bishopBand, trimMat);
      band.position.set(0, 0.94, 0.01);
      band.rotation.x = 0.55;
      addCollar(bishopCollar, 0.648);
      addCollar(bishopCollar, 0.165);
      group.add(body, finial, band);
    } else if (type === 'q') {
      addFelt(queenFelt);
      const body = new THREE.Mesh(queenBody, bodyMat);
      const orb = new THREE.Mesh(queenTopOrb, trimMat);
      orb.position.y = 1.315;
      group.add(body, orb);
      addCollar(queenCollar, 0.79);
      addCollar(queenCollar, 0.18);
      // 8 regal coronet spikes + tiny pearls
      const count = 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const rx = Math.cos(a) * 0.24;
        const rz = Math.sin(a) * 0.24;
        const spike = new THREE.Mesh(queenSpikeGeo, bodyMat);
        spike.position.set(rx, 1.19, rz);
        const pearl = new THREE.Mesh(queenPearlGeo, trimMat);
        pearl.position.set(rx * 1.04, 1.255, rz * 1.04);
        group.add(spike, pearl);
      }
    } else if (type === 'k') {
      addFelt(kingFelt);
      const body = new THREE.Mesh(kingBody, bodyMat);
      const crossV = new THREE.Mesh(kingCrossV, trimMat);
      crossV.position.y = 1.46;
      const crossH = new THREE.Mesh(kingCrossH, trimMat);
      crossH.position.y = 1.50;
      addCollar(kingCollar, 0.875);
      addCollar(kingCollar, 0.195);
      group.add(body, crossV, crossH);
    }

    enableShadows(group);
    return group;
  };

  return {
    createPieceMesh,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      whiteBodyMat.dispose();
      whiteTrimMat.dispose();
      blackBodyMat.dispose();
      blackTrimMat.dispose();
      feltMat.dispose();
    },
  };
}
