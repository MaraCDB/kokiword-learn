import type { CharacterId, CharacterLabel } from '../content/characters';
import type { LanguageCode } from '../content/languages';
import type { SuitcaseRules } from '../game/rules';
import type { SceneManifest } from '../scene/manifest';
import type { SceneCast } from '../scene/view';

export type SuitcaseId = 'parco' | 'teatro' | 'bosco' | 'mare';

export type RailIcon = { kind: 'image'; file: string } | { kind: 'digit'; text: string; color: string };

export interface SuitcaseContent {
  id: SuitcaseId;
  name: string;
  closedImage: string;
  manifest: SceneManifest;
  cast: SceneCast;
  rules: SuitcaseRules;
  icon(character: CharacterId): RailIcon;
  ariaName(character: CharacterId): string;
  label(character: CharacterId, language: LanguageCode): CharacterLabel;
}
