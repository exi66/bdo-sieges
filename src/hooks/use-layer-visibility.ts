import { z } from 'zod';
import { useStored } from '@/hooks/use-stored';

export const MAP_LAYERS = [
  { id: 'panoramas', storageKey: 'show-panorams', labelKey: 'panorams' },
  { id: 'nodes', storageKey: 'show-nodes', labelKey: 'nodes' },
  { id: 'nodeRegions', storageKey: 'show-nodes-regions', labelKey: 'nodes_regions' },
  { id: 'siegeNodes', storageKey: 'show-siege', labelKey: 'territories' },
  { id: 'siegeRegions', storageKey: 'show-siege-regions', labelKey: 'territories_regions' },
] as const;

export type MapLayerId = (typeof MAP_LAYERS)[number]['id'];
export type LayerVisibility = Record<MapLayerId, boolean>;

const useLayer = (key: (typeof MAP_LAYERS)[number]['storageKey']) => useStored(key, true, { schema: z.boolean() });

/** Видимость слоёв карты; каждый слой хранится под своим ключом localStorage. */
export function useLayerVisibility() {
  const [panoramas, setPanoramas] = useLayer('show-panorams');
  const [nodes, setNodes] = useLayer('show-nodes');
  const [nodeRegions, setNodeRegions] = useLayer('show-nodes-regions');
  const [siegeNodes, setSiegeNodes] = useLayer('show-siege');
  const [siegeRegions, setSiegeRegions] = useLayer('show-siege-regions');

  const visibility: LayerVisibility = { panoramas, nodes, nodeRegions, siegeNodes, siegeRegions };
  const setters = {
    panoramas: setPanoramas,
    nodes: setNodes,
    nodeRegions: setNodeRegions,
    siegeNodes: setSiegeNodes,
    siegeRegions: setSiegeRegions,
  };

  return [visibility, (id: MapLayerId, visible: boolean) => setters[id](visible)] as const;
}
