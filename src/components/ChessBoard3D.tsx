import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { Chess, Square } from 'chess.js';
import { Eye, Compass, Layers, RotateCcw } from 'lucide-react';
import { BoardArrow, BoardTheme, MoveClassification } from '../types/chess';
import { createBoardTextures, BoardTextureSet } from '../three/chessTextures3D';
import { createPieceLibrary3D, PieceLibrary3D } from '../three/chessPieces3D';
import { ChessPiece } from './ChessPieces';
import { CLASSIFICATION_META } from './MoveBadge';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

const BOARD_TOP_Y = 0;
const SQ_SIZE = 1;
const BOARD_SPAN = 8;

// Pre-allocated math helpers (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function sqToWorld(sq: string): { x: number; z: number } {
  const f = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]); // r=0 -> rank 8 (-Z), r=7 -> rank 1 (+Z)
  return {
    x: (f - 3.5) * SQ_SIZE,
    z: (r - 3.5) * SQ_SIZE,
  };
}

type CamPreset = 'classic' | 'top' | 'cinema';

function getPresetCamera(preset: CamPreset, flipped: boolean): { pos: [number, number, number]; target: [number, number, number] } {
  const dir = flipped ? -1 : 1;
  if (preset === 'top') {
    return { pos: [0, 11.4, dir * 1.15], target: [0, 0, 0] };
  }
  if (preset === 'cinema') {
    return { pos: [dir * 4.2, 4.1, dir * 8.4], target: [0, 0.35, 0] };
  }
  return { pos: [0, 7.6, dir * 7.8], target: [0, 0.12, 0] };
}

interface ChessBoard3DProps {
  fen: string;
  flipped?: boolean;
  theme?: BoardTheme;
  showCoords?: boolean;
  interactive?: boolean;
  playerColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  lastMoveBadge?: { square: string; classification: MoveClassification } | null;
  premove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  lang?: 'ar' | 'en';
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  onPremove?: (from: string, to: string) => void;
  onClearPremove?: () => void;
}

interface MovingAnim {
  obj: THREE.Group;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  elapsed: number;
  duration: number;
}

export const ChessBoard3D: React.FC<ChessBoard3DProps> = ({
  fen,
  flipped = false,
  theme = 'marble',
  showCoords = true,
  interactive = true,
  playerColor = 'both',
  lastMove = null,
  lastMoveBadge = null,
  premove = null,
  arrows = [],
  lang = 'ar',
  onMove,
  onPremove,
  onClearPremove,
}) => {
  const isAr = lang === 'ar';
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [promotionPending, setPromotionPending] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const [camPreset, setCamPreset] = useState<CamPreset>('classic');
  const [webglError, setWebglError] = useState(false);

  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalMovesForSelected = useMemo(() => {
    if (!selectedSq) return [];
    try {
      return game.moves({ square: selectedSq as Square, verbose: true });
    } catch {
      return [];
    }
  }, [game, selectedSq]);

  const legalTargetSet = useMemo(() => new Set(legalMovesForSelected.map((m) => m.to)), [legalMovesForSelected]);

  const checkedKingSq = useMemo(() => {
    if (!game.inCheck() && !game.isCheckmate()) return null;
    const turn = game.turn();
    const b = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [game]);

  // Keep fresh props/callbacks in ref so WebGL scene never tears down on moves
  const stateRef = useRef({
    fen,
    flipped,
    theme,
    showCoords,
    interactive,
    playerColor,
    lastMove,
    lastMoveBadge,
    premove,
    arrows,
    selectedSq,
    legalTargetSet,
    checkedKingSq,
    game,
    onMove,
    onPremove,
    onClearPremove,
  });
  stateRef.current = {
    fen,
    flipped,
    theme,
    showCoords,
    interactive,
    playerColor,
    lastMove,
    lastMoveBadge,
    premove,
    arrows,
    selectedSq,
    legalTargetSet,
    checkedKingSq,
    game,
    onMove,
    onPremove,
    onClearPremove,
  };

  // Refs to trigger scene syncs from React state changes
  const apiRef = useRef<{
    syncPieces: () => void;
    syncOverlays: () => void;
    syncTheme: (t: BoardTheme) => void;
    syncCoords: (show: boolean) => void;
    flyToPreset: (preset: CamPreset, flip: boolean) => void;
  } | null>(null);

  const handleSquareClickRef = useRef<(sq: string) => void>(() => {});
  handleSquareClickRef.current = (sq: string) => {
    const s = stateRef.current;
    if (!s.interactive) return;
    const isPlayerTurn = s.playerColor === 'both' || s.game.turn() === s.playerColor;
    const piece = s.game.get(sq as Square);

    if (s.selectedSq) {
      if (s.selectedSq === sq) {
        setSelectedSq(null);
        return;
      }
      if (s.legalTargetSet.has(sq as Square) || !isPlayerTurn) {
        if (!isPlayerTurn && s.onPremove) {
          const fromPiece = s.game.get(s.selectedSq as Square);
          if (fromPiece && fromPiece.color === s.playerColor && s.selectedSq !== sq) {
            s.onPremove(s.selectedSq, sq);
            setSelectedSq(null);
          }
          return;
        }
        const candidates = s.game
          .moves({ square: s.selectedSq as Square, verbose: true })
          .filter((m) => m.to === sq);
        if (!candidates.length) {
          setSelectedSq(null);
          return;
        }
        if (candidates.some((m) => Boolean(m.promotion))) {
          setPromotionPending({ from: s.selectedSq, to: sq, color: s.game.turn() });
          setSelectedSq(null);
          return;
        }
        s.onMove?.(s.selectedSq, sq);
        setSelectedSq(null);
        return;
      }
      if (piece && (s.playerColor === 'both' || piece.color === s.playerColor)) {
        setSelectedSq(sq);
        return;
      }
      setSelectedSq(null);
      s.onClearPremove?.();
      return;
    }

    if (piece && (s.playerColor === 'both' || piece.color === s.playerColor)) {
      setSelectedSq(sq);
    } else if (s.premove) {
      s.onClearPremove?.();
    }
  };

  // Initialize Three.js WebGL scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let isSoftwareGl = false;
    let renderer: THREE.WebGLRenderer;
    try {
      isSoftwareGl = detectSoftwareGl();
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x060608, 1);

    const initW = Math.max(240, container.clientWidth);
    const initH = Math.max(240, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060608);
    scene.fog = new THREE.FogExp2(0x060608, 0.028);

    // Mandatory studio environment reflection map (PMREM + RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 80);
    const initCam = getPresetCamera('classic', stateRef.current.flipped);
    camera.position.set(...initCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 5.4;
    controls.maxDistance = 17.5;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.update();

    // Studio 3-point + softbox lighting rig (zero gold — pure cool-studio & crisp alabaster light)
    const hemi = new THREE.HemisphereLight(0xdce3ef, 0x16171d, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfafcff, 2.35);
    keyLight.position.set(6.5, 11.5, 6.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    const d = 6.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    // Crisp platinum rim light from rear-left so dark onyx pieces gleam with dramatic silhouette edges
    const rimLight = new THREE.DirectionalLight(0xcdd8f0, 1.55);
    rimLight.position.set(-7.5, 6.5, -7.2);
    scene.add(rimLight);

    // Subtle side fill
    const fillLight = new THREE.DirectionalLight(0xbec7d6, 0.72);
    fillLight.position.set(-6.0, 4.5, 5.5);
    scene.add(fillLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffffff, 2.8, 9, 5);
      softbox.position.set(0, 7.2, -3.5);
      softbox.lookAt(0, 0.4, 0);
      scene.add(softbox);
    }

    // Textures & Piece Library
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let texSet: BoardTextureSet = createBoardTextures(stateRef.current.theme, maxAniso);
    const pieceLib: PieceLibrary3D = createPieceLibrary3D();

    // Seamless Obsidian Studio Floor
    const floorGeo = new THREE.CircleGeometry(36, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x09090d,
      metalness: 0.25,
      roughness: 0.78,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.58;
    floor.receiveShadow = true;
    scene.add(floor);

    // Contact Shadow grounded right beneath the plinth
    const shadowGeo = new THREE.PlaneGeometry(12.2, 12.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: texSet.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = -0.56;
    scene.add(contactShadow);

    // Multi-part Architectural Obsidian & Brushed Titanium Board Plinth
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    const frameMat = new THREE.MeshPhysicalMaterial({
      color: 0x15161b,
      map: texSet.frameMap,
      bumpMap: texSet.frameBump,
      bumpScale: 0.008,
      metalness: 0.85,
      roughness: 0.28,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
    });

    const trimRailMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4d7de,
      metalness: 0.94,
      roughness: 0.2,
      clearcoat: 0.45,
    });

    // Outer stepped pedestal
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(9.65, 0.34, 9.65), frameMat);
    plinthLower.position.y = -0.39;
    plinthLower.castShadow = true;
    plinthLower.receiveShadow = true;
    boardGroup.add(plinthLower);

    // Upper frame deck
    const frameUpper = new THREE.Mesh(new THREE.BoxGeometry(9.18, 0.22, 9.18), frameMat);
    frameUpper.position.y = -0.115;
    frameUpper.castShadow = true;
    frameUpper.receiveShadow = true;
    boardGroup.add(frameUpper);

    // Precision platinum perimeter inlay strip
    const stripGeoH = new THREE.BoxGeometry(8.14, 0.03, 0.045);
    const stripGeoV = new THREE.BoxGeometry(0.045, 0.03, 8.14);
    const stripN = new THREE.Mesh(stripGeoH, trimRailMat);
    stripN.position.set(0, -0.005, -4.05);
    const stripS = stripN.clone();
    stripS.position.z = 4.05;
    const stripW = new THREE.Mesh(stripGeoV, trimRailMat);
    stripW.position.set(-4.05, -0.005, 0);
    const stripE = stripW.clone();
    stripE.position.x = 4.05;
    boardGroup.add(stripN, stripS, stripW, stripE);

    // Outer subtle bevel rail
    const railOuterH = new THREE.BoxGeometry(9.26, 0.04, 0.06);
    const railOuterV = new THREE.BoxGeometry(0.06, 0.04, 9.26);
    const rN = new THREE.Mesh(railOuterH, trimRailMat);
    rN.position.set(0, -0.22, -4.6);
    const rS = rN.clone();
    rS.position.z = 4.6;
    const rW = new THREE.Mesh(railOuterV, trimRailMat);
    rW.position.set(-4.6, -0.22, 0);
    const rE = rW.clone();
    rE.position.x = 4.6;
    boardGroup.add(rN, rS, rW, rE);

    // 64 Individual Marble Tiles (for crisp raycasting + beveled seam definition)
    const lightTileMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: texSet.lightMap,
      roughnessMap: texSet.marbleRoughness,
      bumpMap: texSet.marbleBump,
      bumpScale: 0.004,
      metalness: 0.04,
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
    });

    const darkTileMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: texSet.darkMap,
      roughnessMap: texSet.marbleRoughness,
      bumpMap: texSet.marbleBump,
      bumpScale: 0.005,
      metalness: 0.12,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });

    const tileGeo = new THREE.BoxGeometry(0.992, 0.08, 0.992);
    const tileMeshes: THREE.Mesh[] = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const isLight = (f + r) % 2 === 0;
        const sq = `${FILES[f]}${RANKS[r]}`;
        const tile = new THREE.Mesh(tileGeo, isLight ? lightTileMat : darkTileMat);
        const pos = sqToWorld(sq);
        tile.position.set(pos.x, -0.04, pos.z);
        tile.receiveShadow = true;
        tile.userData.square = sq;
        tile.layers.enable(1); // dedicated raycast layer
        boardGroup.add(tile);
        tileMeshes.push(tile);
      }
    }

    // Etched Coordinates around Frame Bezel
    const coordsGroup = new THREE.Group();
    boardGroup.add(coordsGroup);
    const labelPlaneGeo = new THREE.PlaneGeometry(0.42, 0.42);
    const labelMeshes: THREE.Mesh[] = [];
    FILES.forEach((file, i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: texSet.labelAtlas(file.toUpperCase()),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const south = new THREE.Mesh(labelPlaneGeo, mat);
      south.rotation.x = -Math.PI / 2;
      south.position.set((i - 3.5) * SQ_SIZE, 0.006, 4.33);
      const north = south.clone();
      north.position.z = -4.33;
      north.rotation.z = Math.PI;
      coordsGroup.add(south, north);
      labelMeshes.push(south, north);
    });
    RANKS.forEach((rank, i) => {
      const mat = new THREE.MeshBasicMaterial({
        map: texSet.labelAtlas(rank),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const west = new THREE.Mesh(labelPlaneGeo, mat);
      west.rotation.x = -Math.PI / 2;
      west.position.set(-4.33, 0.006, (i - 3.5) * SQ_SIZE);
      const east = west.clone();
      east.position.x = 4.33;
      coordsGroup.add(west, east);
      labelMeshes.push(west, east);
    });
    coordsGroup.visible = stateRef.current.showCoords;

    // Groups for dynamic pieces, square highlights & tactical arrows
    const piecesGroup = new THREE.Group();
    const overlayGroup = new THREE.Group();
    const arrowsGroup = new THREE.Group();
    scene.add(piecesGroup, overlayGroup, arrowsGroup);

    // Track piece meshes by square for smooth parabolic hop animations
    const pieceBySq = new Map<string, { code: string; group: THREE.Group }>();
    const activeAnims: MovingAnim[] = [];

    // Shared overlay geometries & materials (polygonOffset prevents Z-fighting)
    const sqPlaneGeo = new THREE.PlaneGeometry(0.96, 0.96);
    const dotGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.022, 24);
    const ringGeo = new THREE.TorusGeometry(0.39, 0.042, 12, 32);
    const selRingGeo = new THREE.RingGeometry(0.41, 0.48, 32);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xe4e4e7, transparent: true, opacity: 0.85 });

    const clearGroup = (g: THREE.Group) => {
      while (g.children.length > 0) {
        g.remove(g.children[0]);
      }
    };

    const syncOverlays = () => {
      clearGroup(overlayGroup);
      clearGroup(arrowsGroup);
      const s = stateRef.current;

      const addTileTint = (sq: string, hex: number, opacity: number) => {
        const p = sqToWorld(sq);
        const mat = new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        const m = new THREE.Mesh(sqPlaneGeo, mat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(p.x, BOARD_TOP_Y + 0.008, p.z);
        overlayGroup.add(m);
      };

      // Last move inlaid platinum highlights
      if (s.lastMove) {
        addTileTint(s.lastMove.from, 0xd4d4d8, 0.24);
        addTileTint(s.lastMove.to, 0xffffff, 0.34);
      }

      // Badge accent tint (e.g., brilliant cyan / blunder red)
      if (s.lastMoveBadge) {
        const meta = CLASSIFICATION_META[s.lastMoveBadge.classification];
        if (meta && s.lastMoveBadge.classification !== 'good') {
          const c =
            s.lastMoveBadge.classification === 'brilliant'
              ? 0x23e5d7
              : s.lastMoveBadge.classification === 'blunder'
              ? 0xef4444
              : s.lastMoveBadge.classification === 'mistake'
              ? 0xf59e0b
              : s.lastMoveBadge.classification === 'best'
              ? 0x7ad12d
              : s.lastMoveBadge.classification === 'great'
              ? 0x4fa3f7
              : 0xf4f4f5;
          addTileTint(s.lastMoveBadge.square, c, 0.38);
        }
      }

      // Premove highlight
      if (s.premove) {
        addTileTint(s.premove.from, 0xef4444, 0.34);
        addTileTint(s.premove.to, 0xef4444, 0.42);
      }

      // Check crimson halo
      if (s.checkedKingSq) {
        const p = sqToWorld(s.checkedKingSq);
        addTileTint(s.checkedKingSq, 0xef4444, 0.48);
        const halo = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.92 })
        );
        halo.rotation.x = Math.PI / 2;
        halo.position.set(p.x, BOARD_TOP_Y + 0.032, p.z);
        overlayGroup.add(halo);
      }

      // Selected square crisp glowing ring + slight piece lift
      if (s.selectedSq) {
        const p = sqToWorld(s.selectedSq);
        addTileTint(s.selectedSq, 0xffffff, 0.28);
        const sel = new THREE.Mesh(
          selRingGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
        );
        sel.rotation.x = -Math.PI / 2;
        sel.position.set(p.x, BOARD_TOP_Y + 0.018, p.z);
        overlayGroup.add(sel);
      }

      // Legal move dots & capture rings
      s.legalTargetSet.forEach((sq) => {
        const p = sqToWorld(sq);
        const occ = s.game.get(sq as Square);
        if (!occ) {
          const dot = new THREE.Mesh(
            dotGeo,
            new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xffffff,
              emissiveIntensity: 0.32,
              roughness: 0.2,
              metalness: 0.3,
              transparent: true,
              opacity: 0.78,
            })
          );
          dot.position.set(p.x, BOARD_TOP_Y + 0.014, p.z);
          overlayGroup.add(dot);
        } else {
          const ring = new THREE.Mesh(
            ringGeo,
            new THREE.MeshStandardMaterial({
              color: 0xffffff,
              emissive: 0xd4d4d8,
              emissiveIntensity: 0.45,
              roughness: 0.2,
              transparent: true,
              opacity: 0.88,
            })
          );
          ring.rotation.x = Math.PI / 2;
          ring.position.set(p.x, BOARD_TOP_Y + 0.025, p.z);
          overlayGroup.add(ring);
        }
      });

      // Elevated piece lift when selected
      pieceBySq.forEach(({ group }, sq) => {
        const isAnimating = activeAnims.some((a) => a.obj === group);
        if (!isAnimating) {
          group.position.y = sq === s.selectedSq ? BOARD_TOP_Y + 0.24 : BOARD_TOP_Y;
        }
      });

      // Tactical arrows
      s.arrows.forEach((arrow) => {
        const p1 = sqToWorld(arrow.from);
        const p2 = sqToWorld(arrow.to);
        const dx = p2.x - p1.x;
        const dz = p2.z - p1.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.2) return;
        const shaftLen = Math.max(0.1, len - 0.38);
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, shaftLen), arrowMat);
        const head = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 4), arrowMat);
        head.rotation.x = Math.PI / 2;
        const angle = Math.atan2(dx, dz);
        const grp = new THREE.Group();
        shaft.position.set(0, 0.04, shaftLen / 2);
        head.position.set(0, 0.04, shaftLen + 0.14);
        grp.add(shaft, head);
        grp.position.set(p1.x, BOARD_TOP_Y + 0.02, p1.z);
        grp.rotation.y = angle;
        arrowsGroup.add(grp);
      });

      requestRender();
    };

    const syncPieces = () => {
      const s = stateRef.current;
      const b = s.game.board();
      const desired = new Map<string, { code: string; color: 'w' | 'b'; type: 'p' | 'r' | 'n' | 'b' | 'q' | 'k' }>();
      for (let r = 0; r < 8; r++) {
        for (let f = 0; f < 8; f++) {
          const p = b[r][f];
          if (p) {
            const sq = `${FILES[f]}${RANKS[r]}`;
            desired.set(sq, { code: `${p.color}${p.type}`, color: p.color, type: p.type });
          }
        }
      }

      // Cancel finished/stale anims before rebuilding
      activeAnims.length = 0;

      // Check if lastMove corresponds to an animated hop
      let animFromSq: string | null = null;
      let animToSq: string | null = null;
      if (s.lastMove && desired.has(s.lastMove.to)) {
        const oldAtTo = pieceBySq.get(s.lastMove.to);
        const oldAtFrom = pieceBySq.get(s.lastMove.from);
        if (oldAtFrom && (!oldAtTo || oldAtTo.code !== desired.get(s.lastMove.to)?.code || oldAtFrom.code === desired.get(s.lastMove.to)?.code)) {
          animFromSq = s.lastMove.from;
          animToSq = s.lastMove.to;
        }
      }

      // Remove old meshes & spawn current position
      clearGroup(piecesGroup);
      const nextMap = new Map<string, { code: string; group: THREE.Group }>();

      desired.forEach((info, sq) => {
        const g = pieceLib.createPieceMesh(info.color, info.type);
        const dest = sqToWorld(sq);
        if (animFromSq && animToSq === sq) {
          const src = sqToWorld(animFromSq);
          g.position.set(src.x, BOARD_TOP_Y, src.z);
          activeAnims.push({
            obj: g,
            startX: src.x,
            startZ: src.z,
            endX: dest.x,
            endZ: dest.z,
            elapsed: 0,
            duration: 0.28,
          });
        } else {
          g.position.set(dest.x, sq === s.selectedSq ? BOARD_TOP_Y + 0.24 : BOARD_TOP_Y, dest.z);
        }
        g.userData.square = sq;
        piecesGroup.add(g);
        nextMap.set(sq, { code: info.code, group: g });
      });

      pieceBySq.clear();
      nextMap.forEach((v, k) => pieceBySq.set(k, v));
      syncOverlays();
      requestRender();
    };

    const syncTheme = (t: BoardTheme) => {
      const next = createBoardTextures(t, maxAniso);
      lightTileMat.map = next.lightMap;
      darkTileMat.map = next.darkMap;
      lightTileMat.roughnessMap = next.marbleRoughness;
      darkTileMat.roughnessMap = next.marbleRoughness;
      lightTileMat.bumpMap = next.marbleBump;
      darkTileMat.bumpMap = next.marbleBump;
      lightTileMat.needsUpdate = true;
      darkTileMat.needsUpdate = true;
      texSet.dispose();
      texSet = next;
      frameMat.map = texSet.frameMap;
      frameMat.bumpMap = texSet.frameBump;
      frameMat.needsUpdate = true;
      shadowMat.map = texSet.contactShadow;
      shadowMat.needsUpdate = true;
      requestRender();
    };

    const syncCoords = (show: boolean) => {
      coordsGroup.visible = show;
      requestRender();
    };

    // Camera transition state
    let camTransitionActive = false;
    const flyToPreset = (preset: CamPreset, flip: boolean) => {
      const goal = getPresetCamera(preset, flip);
      _camGoalPos.set(...goal.pos);
      _camGoalTarget.set(...goal.target);
      camTransitionActive = true;
      requestRender();
    };

    // Coalesced render-on-demand loop with software WebGL pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(clock.getDelta(), 0.05);
        let needsMore = false;

        // Smooth camera damping transition
        if (camTransitionActive) {
          const lambda = 7.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, lambda, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, lambda, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, lambda, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, lambda, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, lambda, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, lambda, dt);
          if (
            camera.position.distanceTo(_camGoalPos) < 0.025 &&
            controls.target.distanceTo(_camGoalTarget) < 0.025
          ) {
            camera.position.copy(_camGoalPos);
            controls.target.copy(_camGoalTarget);
            camTransitionActive = false;
          } else {
            needsMore = true;
          }
        }

        // Smooth parabolic piece move animations
        for (let i = activeAnims.length - 1; i >= 0; i--) {
          const a = activeAnims[i];
          a.elapsed += dt;
          const t = Math.min(1, a.elapsed / a.duration);
          // cubic ease-out
          const eased = 1 - Math.pow(1 - t, 3);
          a.obj.position.x = THREE.MathUtils.lerp(a.startX, a.endX, eased);
          a.obj.position.z = THREE.MathUtils.lerp(a.startZ, a.endZ, eased);
          a.obj.position.y = BOARD_TOP_Y + Math.sin(t * Math.PI) * 0.85;
          if (t >= 1) {
            a.obj.position.set(a.endX, BOARD_TOP_Y, a.endZ);
            activeAnims.splice(i, 1);
          } else {
            needsMore = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (needsMore || renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    // Cancel camera tween when user manually orbits
    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // Pointer click raycasting (distinguish click from orbit drag)
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // dragged to orbit
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);

      // Raycast strictly against layer 1 (64 board tiles) — fast & accurate!
      _raycaster.layers.set(1);
      const hits = _raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        const sq = hits[0].object.userData.square as string | undefined;
        if (sq) {
          handleSquareClickRef.current(sq);
          return;
        }
      }

      // Also support clicking directly on elevated piece body by projecting onto Y = 0 plane
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      if (_raycaster.ray.intersectPlane(plane, _vecA)) {
        const f = Math.floor(_vecA.x + 4);
        const r = Math.floor(_vecA.z + 4);
        if (f >= 0 && f < 8 && r >= 0 && r < 8) {
          handleSquareClickRef.current(`${FILES[f]}${RANKS[r]}`);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive fitting
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    ro.observe(container);

    // Save imperative bridge
    apiRef.current = {
      syncPieces,
      syncOverlays,
      syncTheme,
      syncCoords,
      flyToPreset,
    };

    // Initial board sync & pre-warm shaders
    syncPieces();
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    // Prevent unused math helper warning
    void _vecB;

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      texSet.dispose();
      pieceLib.dispose();
      envTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      tileGeo.dispose();
      lightTileMat.dispose();
      darkTileMat.dispose();
      frameMat.dispose();
      trimRailMat.dispose();
      stripGeoH.dispose();
      stripGeoV.dispose();
      railOuterH.dispose();
      railOuterV.dispose();
      labelPlaneGeo.dispose();
      labelMeshes.forEach((m) => (m.material as THREE.Material).dispose());
      sqPlaneGeo.dispose();
      dotGeo.dispose();
      ringGeo.dispose();
      selRingGeo.dispose();
      arrowMat.dispose();
      renderer.dispose();
      apiRef.current = null;
    };
  }, []);

  // Sync dynamic FEN pieces
  useEffect(() => {
    apiRef.current?.syncPieces();
  }, [fen, lastMove?.from, lastMove?.to]);

  // Sync selection / legal hints / check / badges / arrows
  useEffect(() => {
    apiRef.current?.syncOverlays();
  }, [selectedSq, legalTargetSet, checkedKingSq, lastMoveBadge, premove, arrows]);

  // Sync theme
  useEffect(() => {
    apiRef.current?.syncTheme(theme);
  }, [theme]);

  // Sync coords
  useEffect(() => {
    apiRef.current?.syncCoords(showCoords);
  }, [showCoords]);

  // Smoothly fly camera when board flips or preset changes
  useEffect(() => {
    apiRef.current?.flyToPreset(camPreset, flipped);
  }, [flipped, camPreset]);

  if (webglError) {
    return (
      <div className="w-full aspect-square rounded-xl bg-[#0b0b0f] border border-white/15 flex items-center justify-center p-6 text-center text-sm text-zinc-300">
        {isAr
          ? 'المتصفح لا يدعم WebGL 3D حالياً. يمكنك التبديل إلى الوضع 2D.'
          : 'WebGL 3D is unavailable in this browser. Switch back to 2D.'}
      </div>
    );
  }

  const badgeMeta = lastMoveBadge ? CLASSIFICATION_META[lastMoveBadge.classification] : null;

  return (
    <div className="w-full space-y-2" dir="ltr">
      {/* Unobstructed Studio 3D WebGL Viewport */}
      <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-[#060608] border border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Subtle Minimal Corner Move Classification Readout (no backdrop-blur over WebGL) */}
        {badgeMeta && lastMoveBadge && (
          <div className="pointer-events-none absolute top-2.5 end-2.5 rounded-lg border border-white/20 bg-[#0b0b0f]/92 px-2.5 py-1 text-[11px] font-black text-white shadow-lg">
            {isAr ? badgeMeta.labelAr : badgeMeta.labelEn}
          </div>
        )}

        {/* Solid dark pawn promotion picker (no backdrop-blur over WebGL) */}
        {promotionPending && (
          <div className="absolute inset-0 bg-black/75 z-40 flex items-center justify-center">
            <div className="bg-[#111116] border border-white/25 rounded-2xl p-3.5 flex items-center gap-2.5 shadow-2xl">
              {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    onMove?.(promotionPending.from, promotionPending.to, promo);
                    setPromotionPending(null);
                  }}
                  className="w-14 h-14 bg-[#1c1c23] hover:bg-white/20 border border-white/15 rounded-xl p-1.5 transition-colors cursor-pointer"
                >
                  <ChessPiece color={promotionPending.color} type={promo} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Compact Sleek Bottom Camera Dock (Zero Viewport Occlusion) */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0c0c10] px-2.5 py-1.5"
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'classic', ar: 'منظور 3D', en: 'Classic', icon: Eye },
              { id: 'top', ar: 'علوي', en: 'Top', icon: Layers },
              { id: 'cinema', ar: 'سينمائي', en: 'Cinema', icon: Compass },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = camPreset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCamPreset(item.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? 'bg-white text-[#09090b]'
                    : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{isAr ? item.ar : item.en}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => apiRef.current?.flyToPreset(camPreset, flipped)}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          title={isAr ? 'إعادة ضبط الكاميرا' : 'Reset Camera'}
        >
          <RotateCcw className="w-3 h-3" />
          <span>{isAr ? 'إعادة' : 'Reset'}</span>
        </button>
      </div>
    </div>
  );
};
