import type { MapNode } from '@/types/map';
import nodesJson from './nodes.json';
import siegeNodesJson from './siege-nodes.json';

export const nodes = nodesJson as MapNode[];
export const siegeNodes = siegeNodesJson as MapNode[];
