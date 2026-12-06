// Los sprites antes estaban embutidos en el HTML como base64.
// Ahora se pueden cambiar uno a uno sin tocar el editor.
const rutas = [
  "p/av-bottom/shorts.png",
  "p/av-bottom/slacks.png",
  "p/av-outfit/farmer-1.png",
  "p/av-outfit/gi.png",
  "p/av-outfit/snowsuit.png",
  "p/av-shoes/simple.png",
  "p/av-top/blouse.png",
  "p/av-top/vest.png",
  "p/body/average-body.png",
  "p/body/small-body.png",
  "p/eyes/cranky.png",
  "p/eyes/determined.png",
  "p/eyes/feminine.png",
  "p/eyes/hooded.png",
  "p/eyes/lashes.png",
  "p/eyes/menacing.png",
  "p/eyes/narrow.png",
  "p/eyes/soft.png",
  "p/eyes/tired.png",
  "p/eyes/vacant.png",
  "p/hair-back/afro.png",
  "p/hair-back/bangs.png",
  "p/hair-back/chic.png",
  "p/hair-back/closer.png",
  "p/hair-back/cowlick.png",
  "p/hair-back/crew-cut.png",
  "p/hair-back/dainty.png",
  "p/hair-back/disheveled.png",
  "p/hair-back/dragon-master.png",
  "p/hair-back/flared-curtains.png",
  "p/hair-back/framed.png",
  "p/hair-back/geezer.png",
  "p/hair-back/heli-pad.png",
  "p/hair-back/high-ponytail.png",
  "p/hair-back/magnate.png",
  "p/hair-back/mane.png",
  "p/hair-back/mop.png",
  "p/hair-back/nest.png",
  "p/hair-back/outta-my-face.png",
  "p/hair-back/pageant-queen.png",
  "p/hair-back/pigtails.png",
  "p/hair-back/pippi.png",
  "p/hair-back/pixie.png",
  "p/hair-back/porcupine.png",
  "p/hair-back/prodigy.png",
  "p/hair-back/professional.png",
  "p/hair-back/raven.png",
  "p/hair-back/receding.png",
  "p/hair-back/rocker.png",
  "p/hair-back/serene.png",
  "p/hair-back/silver-fox.png",
  "p/hair-back/waves.png",
  "p/hair-front/afro.png",
  "p/hair-front/bangs.png",
  "p/hair-front/chic.png",
  "p/hair-front/closer.png",
  "p/hair-front/cowlick.png",
  "p/hair-front/crew-cut.png",
  "p/hair-front/dainty.png",
  "p/hair-front/disheveled.png",
  "p/hair-front/dragon-master.png",
  "p/hair-front/flared-curtains.png",
  "p/hair-front/framed.png",
  "p/hair-front/geezer.png",
  "p/hair-front/heli-pad.png",
  "p/hair-front/high-ponytail.png",
  "p/hair-front/magnate.png",
  "p/hair-front/mane.png",
  "p/hair-front/mop.png",
  "p/hair-front/nest.png",
  "p/hair-front/outta-my-face.png",
  "p/hair-front/pageant-queen.png",
  "p/hair-front/pigtails.png",
  "p/hair-front/pippi.png",
  "p/hair-front/pixie.png",
  "p/hair-front/porcupine.png",
  "p/hair-front/prodigy.png",
  "p/hair-front/professional.png",
  "p/hair-front/raven.png",
  "p/hair-front/receding.png",
  "p/hair-front/rocker.png",
  "p/hair-front/serene.png",
  "p/hair-front/silver-fox.png",
  "p/hair-front/waves.png",
  "p/hair/afro.png",
  "p/hair/bangs.png",
  "p/hair/chic.png",
  "p/hair/closer.png",
  "p/hair/cowlick.png",
  "p/hair/crew-cut.png",
  "p/hair/dainty.png",
  "p/hair/disheveled.png",
  "p/hair/dragon-master.png",
  "p/hair/flared-curtains.png",
  "p/hair/framed.png",
  "p/hair/geezer.png",
  "p/hair/heli-pad.png",
  "p/hair/high-ponytail.png",
  "p/hair/magnate.png",
  "p/hair/mane.png",
  "p/hair/mop.png",
  "p/hair/nest.png",
  "p/hair/outta-my-face.png",
  "p/hair/pageant-queen.png",
  "p/hair/pigtails.png",
  "p/hair/pippi.png",
  "p/hair/pixie.png",
  "p/hair/porcupine.png",
  "p/hair/prodigy.png",
  "p/hair/professional.png",
  "p/hair/raven.png",
  "p/hair/receding.png",
  "p/hair/rocker.png",
  "p/hair/serene.png",
  "p/hair/silver-fox.png",
  "p/hair/waves.png",
  "p/hat-back-mask/durag.png",
  "p/hat-back-mask/fedora.png",
  "p/hat-back-mask/fitted-back.png",
  "p/hat-back-mask/fitted-front.png",
  "p/hat-back/durag.png",
  "p/hat-back/fedora.png",
  "p/hat-back/fitted-back.png",
  "p/hat-back/fitted-front.png",
  "p/hat-mask/durag.png",
  "p/hat-mask/fedora.png",
  "p/hat-mask/fitted-back.png",
  "p/hat-mask/fitted-front.png",
  "p/hat/.TODO.png",
  "p/hat/durag.png",
  "p/hat/fedora.png",
  "p/hat/fitted-back.png",
  "p/hat/fitted-front.png",
  "p/head-mask/average-body.png",
  "p/head-mask/small-body.png",
  "p/head/oval-head.png",
  "p/head/round-head.png",
  "p/head/square-jaw.png",
  "p/sm-bottom/shorts.png",
  "p/sm-bottom/slacks.png",
  "p/sm-outfit/farmer-1.png",
  "p/sm-outfit/gi.png",
  "p/sm-outfit/snowsuit.png",
  "p/sm-shoes/simple.png",
  "p/sm-top/blouse.png",
  "p/sm-top/vest.png"
];

const ASSET_ROOT = globalThis.location?.pathname.includes("/assets/trainer-editor/")
  ? "assets/sprites/"
  : "assets/trainer-editor/assets/sprites/";

export const ASSETS = Object.fromEntries(
  rutas.map(ruta => [ruta, ASSET_ROOT + ruta])
);

// Wire-safe name for the original four-view cap. Keep legacy JSON designs valid.
ASSETS['p/hat/classic-cap.png'] = ASSETS['p/hat/.TODO.png'];

const spriteImages = new Map();
let spriteAssetsReady;

export function getSpriteImage(path) {
  return spriteImages.get(path) || null;
}

export function preloadSpriteAssets() {
  if (spriteAssetsReady) return spriteAssetsReady;

  const imageByUrl = new Map();
  const imageLoads = [...new Set(Object.values(ASSETS))].map(url => new Promise((resolve, reject) => {
    const image = new Image();
    imageByUrl.set(url, image);
    image.onload = () => {
      if (typeof image.decode !== "function") {
        resolve(image);
        return;
      }
      image.decode().then(
        () => resolve(image),
        () => reject(new Error(`No se pudo decodificar el sprite ${url}.`))
      );
    };
    image.onerror = () => reject(new Error(`No se pudo cargar el sprite ${url}.`));
    image.src = url;
  }));
  Object.entries(ASSETS).forEach(([path, url]) => spriteImages.set(path, imageByUrl.get(url)));
  spriteAssetsReady = Promise.all(imageLoads).then(() => spriteImages);
  return spriteAssetsReady;
}
