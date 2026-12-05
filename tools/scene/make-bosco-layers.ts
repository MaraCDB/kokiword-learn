import { resolve } from 'node:path';
import { FOREST_ANIMAL_IDS, FOREST_ANIMAL_SOURCE_NAMES } from '../../src/content/forest-animals';
import { animalRowAt, layerFileName, writeForestAnimalLayer } from './canvas-layers';
import { openSuitcaseArgument, removeLayerFiles, writePaintedSuitcaseLayers } from './painted-suitcase-layers';

const OUTPUT_FOLDER = resolve('assets-src/bosco');

const frontAnimals = FOREST_ANIMAL_IDS.filter((_, index) => animalRowAt(index) === 'front');
const backAnimals = FOREST_ANIMAL_IDS.filter((_, index) => animalRowAt(index) === 'back');
const layerNames = [
  'fondale',
  'terreno',
  'valigia',
  ...backAnimals.map((animalId) => FOREST_ANIMAL_SOURCE_NAMES[animalId]),
  ...frontAnimals.map((animalId) => FOREST_ANIMAL_SOURCE_NAMES[animalId]),
];

const openSuitcaseFile = openSuitcaseArgument('Usage: npm run scene:bosco -- --suitcase <painted open suitcase png>');
const layerFile = (name: string) => resolve(OUTPUT_FOLDER, layerFileName(layerNames.indexOf(name) + 1, name));

await removeLayerFiles(OUTPUT_FOLDER);
const windows = await writePaintedSuitcaseLayers(
  openSuitcaseFile,
  {
    lidSample: { left: 170, top: 175, width: 705, height: 360 },
    baseSample: { left: 175, top: 568, width: 680, height: 145 },
    limits: { colourBitsDropped: 3, minColourCount: 20, bridgeRadius: 3 },
    overscanFactor: 1.06,
  },
  {
    backdropFile: layerFile('fondale'),
    groundFile: layerFile('terreno'),
    suitcaseFile: layerFile('valigia'),
    maskFolder: resolve('public/assets/scene/bosco'),
    windowsFile: resolve('src/scene/windows-bosco.json'),
  },
);

for (const animalId of [...backAnimals, ...frontAnimals]) {
  const row = animalRowAt(FOREST_ANIMAL_IDS.indexOf(animalId));
  await writeForestAnimalLayer(animalId, row, layerFile(FOREST_ANIMAL_SOURCE_NAMES[animalId]), windows.base);
}
