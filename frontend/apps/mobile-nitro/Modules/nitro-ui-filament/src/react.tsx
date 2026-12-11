/**
 * React surface of the local `nitro-ui-filament` stand-in.
 *
 * `FilamentView` mirrors the real module's props. Without the native
 * Filament hybrid it renders an empty View (the real module renders the
 * poker scene on a GPU surface); swapping the native module back in does
 * not change any call site.
 */

import { View } from 'nitro-ui-renderer';
import type { ComponentProps } from 'react';
import type { SceneQuality } from './index';

type FilamentLayout = ComponentProps<typeof View>['layout'];

export interface FilamentViewProps {
  /** Scene JSON produced by `PokerSceneAnimator.toJSON`. */
  sceneJson: string;
  /** Optional animation program JSON (deal/bet/reveal/collect). */
  programJson?: string;
  quality?: SceneQuality;
  layout?: FilamentLayout;
}

export function FilamentView({ layout }: FilamentViewProps) {
  return <View layout={layout} />;
}
