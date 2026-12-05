import { resolve } from 'node:path';
import { layerFileName } from './canvas-layers';
import { openSuitcaseArgument, removeLayerFiles, writePaintedSuitcaseLayers } from './painted-suitcase-layers';

const OUTPUT_FOLDER = resolve('assets-src/teatro');
const LAYER_NAMES = ['fondale', 'palco', 'valigia'];

const openSuitcaseFile = openSuitcaseArgument('Usage: npm run scene:teatro -- --suitcase <painted open suitcase png>');
const layerFile = (name: string) => resolve(OUTPUT_FOLDER, layerFileName(LAYER_NAMES.indexOf(name) + 1, name));

await removeLayerFiles(OUTPUT_FOLDER);
await writePaintedSuitcaseLayers(
  openSuitcaseFile,
  {
    lidSample: { left: 170, top: 175, width: 700, height: 345 },
    baseSample: { left: 200, top: 585, width: 640, height: 110 },
    limits: { colourBitsDropped: 3, minColourCount: 20, bridgeRadius: 6 },
    overscanFactor: 1.06,
  },
  {
    backdropFile: layerFile('fondale'),
    groundFile: layerFile('palco'),
    suitcaseFile: layerFile('valigia'),
    maskFolder: resolve('public/assets/scene/teatro'),
    windowsFile: resolve('src/scene/windows-teatro.json'),
  },
);
