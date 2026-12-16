import * as THREE from "three";
import { CRIMES } from "./crimes";
import { PLACES, rateOf, type Place } from "./data";

export type SceneView = { crime: number; place: number; year: number };
export type Frame = [left: number, top: number, right: number, bottom: number];
export type MapScene = {
  show: (view: SceneView) => void;
  resize: (width: number, height: number, frame: Frame) => void;
  zoomBy: (factor: number) => void;
  setActive: (active: boolean) => void;
  destroy: () => void;
};

type Options = {
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  view: SceneView;
  still: boolean;
  onPick: (place: number) => void;
};

type Solid = { geometry: THREE.ExtrudeGeometry; baseY: Float32Array; side: { start: number; count: number } };

type Piece = {
  place: Place;
  top: THREE.MeshPhysicalMaterial;
  wall: THREE.MeshPhysicalMaterial;
  solids: Solid[];
  height: number;
  targetHeight: number;
  color: THREE.Color;
  targetColor: THREE.Color;
  centerX: number;
  centerY: number;
  label: HTMLSpanElement;
  labelWidth: number;
  named: boolean;
  urban: boolean;
  value: number;
  x: number;
  y: number;
  box: Frame;
};

const RAD = Math.PI / 180;
const HEX_RADIUS = 0.21;
const HEX_COLUMNS = 8;
const HEX_ROWS = 4;
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 5;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const overlaps = (a: Frame, b: Frame) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 0x6d2b79f5) | 0;
    return (state >>> 0) / 4294967296;
  };
}

function createTextures(renderer: THREE.WebGLRenderer) {
  const random = seededRandom(7);

  const paint = (size: number, draw: (context: CanvasRenderingContext2D) => void, grain: number, color: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const context = canvas.getContext("2d")!;
    draw(context);
    const pixels = context.getImageData(0, 0, size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const shift = (random() - 0.5) * grain;
      pixels.data[i] += shift;
      pixels.data[i + 1] += shift;
      pixels.data[i + 2] += shift;
    }
    context.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  };

  const honeycomb = (line: string, fill: string, width: number, grain: number, color: boolean) => {
    const size = 2048;
    const texture = paint(
      size,
      (context) => {
        context.fillStyle = fill;
        context.fillRect(0, 0, size, size);
        context.strokeStyle = line;
        context.lineWidth = width;
        const scaleX = size / (HEX_COLUMNS * Math.sqrt(3));
        const scaleY = size / (HEX_ROWS * 3);
        for (let row = -1; row <= HEX_ROWS * 2 + 1; row++)
          for (let column = -1; column <= HEX_COLUMNS + 1; column++) {
            const x = (column + (row & 1) / 2) * Math.sqrt(3);
            const y = row * 1.5;
            context.beginPath();
            for (let corner = 0; corner < 6; corner++) {
              const angle = (30 + 60 * corner) * RAD;
              context.lineTo((x + Math.cos(angle) * 0.97) * scaleX, (y + Math.sin(angle) * 0.97) * scaleY);
            }
            context.closePath();
            context.stroke();
          }
      },
      grain,
      color,
    );
    texture.repeat.set(1 / (HEX_COLUMNS * Math.sqrt(3) * HEX_RADIUS), 1 / (HEX_ROWS * 3 * HEX_RADIUS));
    return texture;
  };

  const layers = (color: boolean) => {
    const size = 1024;
    const look = color
      ? { base: "#fff", line: "rgba(255,255,255,.9)", width: 9, grain: 12 }
      : { base: "#bbb", line: "#333", width: 15, grain: 34 };
    const texture = paint(
      size,
      (context) => {
        context.fillStyle = look.base;
        context.fillRect(0, 0, size, size);
        for (let i = 0; i < 8; i++) {
          const y = (i * size) / 8;
          if (color) {
            context.fillStyle = `rgba(90,40,70,${0.05 + 0.09 * random()})`;
            context.fillRect(0, y, size, size / 8);
          }
          context.fillStyle = look.line;
          context.fillRect(0, y, size, look.width);
        }
      },
      look.grain,
      color,
    );
    texture.repeat.set(0.6, 0.8);
    return texture;
  };

  return {
    topBump: honeycomb("#3a3a3a", "#c8c8c8", 13, 26, false),
    topMap: honeycomb("rgba(120,70,90,.20)", "#ffffff", 7, 9, true),
    wallMap: layers(true),
    wallBump: layers(false),
  };
}

function createEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(40, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader:
          "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec3 p;void main(){vec3 a=vec3(.86,.78,.80),b=vec3(.80,.90,1.),c=vec3(1.,.97,.94);vec3 k=mix(a,c,smoothstep(-.3,.35,p.y));k=mix(k,b,smoothstep(.35,1.,p.y));gl_FragColor=vec4(k*.95,1.);}",
      }),
    ),
  );
  for (const [x, y, z, width, height, light] of [
    [-18, 20, 10, 12, 9, 5],
    [20, 16, -8, 7, 14, 3.2],
    [2, 26, -20, 18, 4, 3],
  ]) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light), side: THREE.DoubleSide }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.03);
  generator.dispose();
  return texture;
}

function centroid(ring: number[]) {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const next = (i + 2) % ring.length;
    const cross = ring[i] * ring[next + 1] - ring[next] * ring[i + 1];
    area += cross;
    x += (ring[i] + ring[next]) * cross;
    y += (ring[i + 1] + ring[next + 1]) * cross;
  }
  return [x / 3 / area, y / 3 / area];
}

const highestRate = CRIMES.map(({ start }, crime) =>
  Math.max(...PLACES.flatMap((place) => place.people.map((_, year) => year < start ? 0 : rateOf(place, crime, year)))),
);

function colorFor(value: number, crime: number) {
  const { cuts, palette } = CRIMES[crime];
  let step = 0;
  while (step < 3 && value > cuts[step + 1]) step++;
  const mix = Math.min(1, (value - cuts[step]) / (cuts[step + 1] - cuts[step]));
  return new THREE.Color(palette[step]).lerp(new THREE.Color(palette[step + 1]), mix);
}

export function createScene({ canvas, labels, view: firstView, still, onPick }: Options): MapScene {
  const compact = () => width <= 980;
  const small = window.innerWidth <= 980;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, 1, 1, 600);
  const target = new THREE.Vector3(1.2, 0.3, -0.6);
  scene.environment = createEnvironment(renderer);

  const sun = new THREE.DirectionalLight(0xfff0e0, 1.5);
  const shadowSize = small ? 2048 : 4096;
  sun.position.set(-14, 20, 7);
  sun.target.position.copy(target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.ShadowMaterial({ color: 0x4a2a55, opacity: 0.2 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  const textures = createTextures(renderer);
  const meshes: THREE.Mesh[] = [];
  labels.replaceChildren();

  const pieces: Piece[] = PLACES.map((place, index) => {
    const top = new THREE.MeshPhysicalMaterial({
      map: textures.topMap,
      bumpMap: textures.topBump,
      bumpScale: 1.6,
      roughness: 0.42,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.6,
    });
    const wall = new THREE.MeshPhysicalMaterial({
      map: textures.wallMap,
      bumpMap: textures.wallBump,
      bumpScale: 1.2,
      roughness: 0.5,
      clearcoat: 0.2,
      clearcoatRoughness: 0.4,
      envMapIntensity: 0.6,
    });
    const solids = place.rings.map((ring) => {
      const points = [];
      for (let i = 0; i < ring.length; i += 2) points.push(new THREE.Vector2(ring[i], ring[i + 1]));
      const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
        depth: 1,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.05,
        bevelOffset: -0.075,
        bevelSegments: 3,
        curveSegments: 1,
        steps: 1,
      });
      geometry.rotateX(-Math.PI / 2);
      const position = geometry.attributes.position;
      const baseY = Float32Array.from({ length: position.count }, (_, i) => position.getY(i));
      geometry.computeBoundingSphere();
      geometry.boundingSphere!.radius += 5;
      const mesh = new THREE.Mesh(geometry, [top, wall]);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.index = index;
      scene.add(mesh);
      meshes.push(mesh);
      return { geometry, baseY, side: geometry.groups.find((group) => group.materialIndex === 1)! };
    });
    const [centerX, centerY] = centroid(place.rings[0]);
    const label = document.createElement("span");
    label.textContent = place.name;
    labels.append(label);
    return {
      place,
      top,
      wall,
      solids,
      height: 0.2,
      targetHeight: 0.2,
      color: new THREE.Color("#fff"),
      targetColor: new THREE.Color("#fff"),
      centerX,
      centerY,
      label,
      labelWidth: 0,
      named: true,
      urban: place.code < 17,
      value: 0,
      x: 0,
      y: 0,
      box: [0, 0, 0, 0],
    };
  });

  const outline = pieces.flatMap(({ place }) =>
    place.rings.flatMap((ring) => {
      const points = [];
      for (let i = 0; i < ring.length; i += 2)
        for (const y of [0, 0.7]) points.push(new THREE.Vector3(ring[i], y, -ring[i + 1]));
      return points;
    }),
  );
  const urban = pieces.filter((piece) => piece.urban);
  const downtown = new THREE.Vector3();
  for (const piece of urban)
    downtown.add(new THREE.Vector3(piece.centerX / urban.length, 0.3 / urban.length, -piece.centerY / urban.length));

  let view = firstView;
  let width = 1;
  let height = 1;
  let frame: Frame = [0, 0, 1, 1];
  let hovered = -1;
  let distance = 40;
  let turn = -12;
  let tilt = small ? 60 : 54;
  let zoom = 1;
  let targetTurn = turn;
  let targetTilt = tilt;
  let targetZoom = 1;
  let touched = still;
  let dirty = true;
  let active = true;
  let lastTime = 0;
  let request = 0;
  const projected = new THREE.Vector3();

  const setHeight = (piece: Piece) => {
    for (const { geometry, baseY, side } of piece.solids) {
      const { position, uv } = geometry.attributes;
      for (let i = 0; i < baseY.length; i++)
        position.setY(i, baseY[i] > 0.5 ? piece.height + baseY[i] - 1 : baseY[i]);
      for (let i = side.start; i < side.start + side.count; i++) uv.setY(i, position.getY(i));
      position.needsUpdate = uv.needsUpdate = true;
    }
  };

  const setColor = (piece: Piece) => {
    piece.top.color.copy(piece.color);
    piece.wall.color.copy(piece.color).multiplyScalar(0.9);
  };

  const setNamed = (piece: Piece, named: boolean) => {
    if (piece.named === named) return;
    piece.named = named;
    piece.label.textContent = named ? piece.place.name : String(piece.place.code);
    piece.label.classList.toggle("number", !named);
  };

  const show = (next: SceneView) => {
    view = next;
    for (const [index, piece] of pieces.entries()) {
      const chosen = index === view.place;
      piece.value = rateOf(piece.place, view.crime, view.year);
      piece.targetHeight = 0.2 + (piece.value / highestRate[view.crime]) ** 0.65 * 2.9 + Number(chosen) * 0.22;
      piece.targetColor = colorFor(piece.value, view.crime);
      if (view.place >= 0 && !chosen) piece.targetColor.lerp(new THREE.Color("#f1e9ee"), 0.6);
      piece.label.classList.toggle("chosen", chosen);
    }
    dirty = true;
  };

  const resize = (nextWidth: number, nextHeight: number, nextFrame: Frame) => {
    width = nextWidth;
    height = nextHeight;
    frame = nextFrame;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    for (const piece of pieces) {
      setNamed(piece, true);
      piece.labelWidth = piece.label.offsetWidth;
    }
    dirty = true;
  };

  const toScreen = (point: THREE.Vector3) => {
    projected.copy(point).project(camera);
    return [((projected.x + 1) / 2) * width, ((1 - projected.y) / 2) * height];
  };

  const placeCamera = (far: number) => {
    const a = turn * RAD;
    const b = tilt * RAD;
    camera.position.set(
      target.x - Math.sin(a) * Math.cos(b) * far,
      target.y + Math.sin(b) * far,
      target.z + Math.cos(a) * Math.cos(b) * far,
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };

  const bounds = (): Frame => {
    const box: Frame = [Infinity, Infinity, -Infinity, -Infinity];
    for (const point of outline) {
      const [x, y] = toScreen(point);
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
    return box;
  };

  const placeLabels = () => {
    const numberWidth = compact() ? 19 : 27;
    const labelHeight = compact() ? 20 : 28;
    const boxOf = (piece: Piece, size: number): Frame => [
      piece.x - size / 2 - 1,
      piece.y - labelHeight / 2,
      piece.x + size / 2 + 1,
      piece.y + labelHeight / 2,
    ];
    for (const piece of pieces) {
      [piece.x, piece.y] = toScreen(new THREE.Vector3(piece.centerX, piece.height + 0.1, -piece.centerY));
      piece.box = boxOf(piece, numberWidth);
    }
    const rank = (index: number) => Number(index === view.place) * 2 + Number(index === hovered);
    const order = [...pieces.entries()].sort(
      ([i, a], [j, b]) => rank(j) - rank(i) || Number(a.urban) - Number(b.urban) || b.value - a.value,
    );
    for (const [index, piece] of order) {
      const box = boxOf(piece, piece.labelWidth);
      const front = rank(index) > 0;
      const named = front || !pieces.some((other) => other !== piece && overlaps(box, other.box));
      if (named) piece.box = box;
      setNamed(piece, named);
      piece.label.classList.toggle("hovered", index === hovered);
      const size = named ? piece.labelWidth : numberWidth;
      const left = front ? clamp(piece.x - size / 2, 6, width - size - 6) : piece.x - size / 2;
      const top = piece.y - labelHeight / 2 - Number(front) * labelHeight * 0.9;
      const inside =
        piece.y > frame[1] - 30 && piece.y < frame[3] + 14 && piece.x > frame[0] - 10 && piece.x < frame[2] + 10;
      piece.label.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
      piece.label.style.opacity = String(Number(inside));
    }
  };

  const draw = (time: number) => {
    request = requestAnimationFrame(draw);
    if (document.hidden || !active) return;
    const elapsed = Math.min(50, time - lastTime) / 1000;
    lastTime = time;
    const ease = still ? 1 : 1 - Math.exp(-elapsed * 7);
    let changed = dirty;
    dirty = false;
    if (!touched) {
      targetTurn = -12 + Math.sin(time / 5200) * 6;
      changed = true;
    }
    for (const [from, to] of [
      [turn, targetTurn],
      [tilt, targetTilt],
      [zoom, targetZoom],
    ])
      if (Math.abs(from - to) > 0.002) changed = true;
    turn += (targetTurn - turn) * ease;
    tilt += (targetTilt - tilt) * ease;
    zoom += (targetZoom - zoom) * ease;
    for (const piece of pieces) {
      if (Math.abs(piece.height - piece.targetHeight) > 0.002) {
        piece.height += (piece.targetHeight - piece.height) * ease;
        setHeight(piece);
        changed = true;
      }
      const { color, targetColor } = piece;
      const gap =
        Math.abs(color.r - targetColor.r) + Math.abs(color.g - targetColor.g) + Math.abs(color.b - targetColor.b);
      if (gap > 0.003) {
        color.lerp(targetColor, ease);
        setColor(piece);
        changed = true;
      }
    }
    if (!changed) return;

    const [left, top, right, bottom] = frame;
    camera.clearViewOffset();
    for (let i = 0; i < 3; i++) {
      placeCamera(distance);
      const box = bounds();
      distance *= Math.max((box[2] - box[0]) / (right - left), (box[3] - box[1]) / (bottom - top));
    }
    placeCamera(distance / zoom);
    const box = bounds();
    const closeness = clamp((zoom - 1) / 0.5, 0, 1);
    const chosen = pieces[view.place];
    const [focusX, focusY] = toScreen(
      chosen ? new THREE.Vector3(chosen.centerX, 0.5, -chosen.centerY) : downtown,
    );
    const x = ((box[0] + box[2]) / 2) * (1 - closeness) + focusX * closeness;
    const y = ((box[1] + box[3]) / 2) * (1 - closeness) + focusY * closeness;
    camera.setViewOffset(width, height, x - (left + right) / 2, y - (top + bottom) / 2, width, height);
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    placeLabels();
  };

  const raycaster = new THREE.Raycaster();
  const pick = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / width) * 2 - 1;
    const y = 1 - ((event.clientY - box.top) / height) * 2;
    raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
    return (raycaster.intersectObjects(meshes)[0]?.object.userData.index as number | undefined) ?? -1;
  };
  const zoomTo = (value: number) => {
    touched = true;
    targetZoom = clamp(value, MIN_ZOOM, MAX_ZOOM);
  };

  const pointers = new Map<number, [number, number]>();
  let travelled = 0;
  let pinch = 0;
  const listeners = new AbortController();
  const { signal } = listeners;

  canvas.addEventListener(
    "pointerdown",
    (event) => {
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      travelled = Number(pointers.size > 1) * 99;
      pinch = 0;
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (event) => {
      const last = pointers.get(event.pointerId);
      if (!last) {
        const index = pick(event);
        canvas.style.cursor = index >= 0 ? "pointer" : "grab";
        if (index !== hovered) {
          hovered = index;
          dirty = true;
        }
        return;
      }
      const dx = event.clientX - last[0];
      const dy = event.clientY - last[1];
      travelled += Math.abs(dx) + Math.abs(dy);
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const spread = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) zoomTo((targetZoom * spread) / pinch);
        pinch = spread;
        return;
      }
      if (travelled <= 6) return;
      touched = true;
      canvas.style.cursor = "";
      targetTurn -= dx * 0.28;
      targetTilt = clamp(targetTilt + dy * 0.2, 24, 84);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      hovered = -1;
      dirty = true;
    },
    { signal },
  );
  const release = (event: PointerEvent) => {
    const held = pointers.delete(event.pointerId);
    if (!held || event.type !== "pointerup" || travelled > 6) return;
    const index = pick(event);
    if (event.pointerType === "touch") hovered = -1;
    onPick(index === view.place ? -1 : index);
  };
  canvas.addEventListener("pointerup", release, { signal });
  canvas.addEventListener("pointercancel", release, { signal });
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      zoomTo(targetZoom * Math.exp(-event.deltaY * 0.01));
    },
    { signal, passive: false },
  );

  show(firstView);
  for (const piece of pieces) {
    piece.height = piece.targetHeight;
    piece.color.copy(piece.targetColor);
    setHeight(piece);
    setColor(piece);
  }
  request = requestAnimationFrame(draw);

  return {
    show,
    resize,
    zoomBy: (factor) => zoomTo(targetZoom * factor),
    setActive: (next) => {
      active = next;
      dirty = true;
    },
    destroy: () => {
      cancelAnimationFrame(request);
      listeners.abort();
      labels.replaceChildren();
      for (const piece of pieces) {
        piece.top.dispose();
        piece.wall.dispose();
        for (const { geometry } of piece.solids) geometry.dispose();
      }
      for (const texture of Object.values(textures)) texture.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
