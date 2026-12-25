import 'leaflet/dist/leaflet.css';
import { lazy, Suspense, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { z } from 'zod';
import { nodes, panoramas, siegeNodes } from '@/data';
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_BOUNDS,
  TILE_NATIVE_ZOOM,
  TILE_URL,
} from '@/lib/map/constants';
import { snapToBuildGrid } from '@/lib/map/build-grid';
import { createCameraIcon, createCastleIcon, createNodeIcon } from '@/lib/map/icons';
import { nodeName } from '@/lib/map/names';
import { useBoard } from '@/hooks/use-board';
import { useHotkeys } from '@/hooks/use-hotkeys';
import { useLayerVisibility } from '@/hooks/use-layer-visibility';
import { useStored } from '@/hooks/use-stored';
import { NodeMarkersLayer, RegionHighlightLayer } from '@/components/map/node-layers';
import { UserMarkersLayer } from '@/components/map/user-markers-layer';
import { BuildGridLayer } from '@/components/map/build-grid-layer';
import { DrawingLayer } from '@/components/map/drawing-layer';
import { DrawInput } from '@/components/map/draw-input';
import { DrawToolbar, type Stamp } from '@/components/map/draw-toolbar';
import { DRAW_TOOLS, type DrawTool } from '@/components/map/draw-tools';
import { TextEditor, type TextDraft } from '@/components/map/text-editor';
import { DEFAULT_DRAW_COLOR, DEFAULT_SIZE, STROKE_WIDTHS } from '@/lib/map/drawings';
import { DEFAULT_COLOR, DEFAULT_ICON } from '@/lib/map/markers';
import { SettingsPanel } from '@/components/map/settings-panel';
import { ZoomButtons } from '@/components/map/zoom-buttons';
import { ImportExportDialog } from '@/components/map/import-export-dialog';
import { PanoramaDialog } from '@/components/map/panorama-dialog';

const selectedNodeSchema = z.number().nullable();

// Geoman нужен только в разработке — снимать координаты новых регионов; в сборку он не попадает.
const GeomanControl = import.meta.env.DEV
  ? lazy(() => import('@/components/map/geoman-control').then((m) => ({ default: m.GeomanControl })))
  : null;

// Границы из файлов игры (см. barriers-layer.tsx): тоже только в разработке.
const BarriersLayer = import.meta.env.DEV
  ? lazy(() => import('@/components/map/barriers-layer').then((m) => ({ default: m.BarriersLayer })))
  : null;

function SiegeMap({ onHelp }: { onHelp: () => void }) {
  const { t } = useTranslation();
  const [map, setMap] = useState<L.Map | null>(null);
  const board = useBoard();
  const { markers, drawings, addMarker, updateMarker, undo, redo } = board;
  const [tool, setTool] = useState<DrawTool>('pan');
  const [drawColor, setDrawColor] = useState<number>(DEFAULT_DRAW_COLOR);
  const [drawSize, setDrawSize] = useState<number>(DEFAULT_SIZE);
  const [stamp, setStamp] = useState<Stamp>({ type: 2, color: DEFAULT_COLOR, icon: DEFAULT_ICON, tooltip: '' });
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  /** Инструмент, который сейчас перехватывает клики по карте. */
  const activeTool = tool === 'pan' ? null : tool;
  const [layers, setLayerVisible] = useLayerVisibility();
  const [selectedNodeId, setSelectedNodeId] = useStored<number | null>('selected-node', null, {
    schema: selectedNodeSchema,
  });

  const selectedArea = [...nodes, ...siegeNodes].find((node) => node.id === selectedNodeId && node.polygon.length > 2);

  const [snap, setSnap] = useStored('snap-to-grid', true, { schema: z.boolean() });
  /** Куда встанет маркер, поставленный или перетащенный в эту точку. */
  const place = (position: { lat: number; lng: number }) => (snap ? snapToBuildGrid(position) : position);

  const [panoramaId, setPanoramaId] = useState<number | null>(null);
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  // Подписи зависят от языка: при его смене `t` меняется, и иконки собираются заново.
  const nodeIcon = useCallback((node: { id: number }) => createNodeIcon(nodeName(t, 'node', node.id)), [t]);
  const castleIcon = useCallback((node: { id: number }) => createCastleIcon(nodeName(t, 'siege', node.id)), [t]);
  const cameraIcon = useCallback((node: { id: number }) => createCameraIcon(nodeName(t, 'panorama', node.id)), [t]);
  const handleNodeClick = useCallback(
    (nodeId: number) => setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId)),
    [setSelectedNodeId],
  );

  const selectTool = (next: DrawTool) => {
    setTool(next);
    setTextDraft(null);
  };

  const clearMap = () => {
    if (confirm(t('clear_all_confirm'))) board.clear();
  };

  useHotkeys((e) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.code === 'KeyZ' && !e.shiftKey) undo();
      else if (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey)) redo();
      else return false;
      return true;
    }
    if (e.shiftKey) return false;

    const picked = DRAW_TOOLS.find(({ hotkey }) => e.code === `Key${hotkey}`);
    if (picked) selectTool(picked.id);
    else if (e.code === 'Escape') selectTool('pan');
    else if (e.code === 'BracketLeft') setDrawSize((size) => Math.max(0, size - 1));
    else if (e.code === 'BracketRight') setDrawSize((size) => Math.min(STROKE_WIDTHS.length - 1, size + 1));
    else return false;
    return true;
  });

  return (
    <>
      {/* isolate: z-index слоёв Leaflet не должен перекрывать панели и диалоги. */}
      <div className="absolute inset-0 isolate">
        <MapContainer
          ref={setMap}
          zoomControl={false}
          attributionControl={false}
          crs={L.CRS.Simple}
          center={DEFAULT_CENTER}
          zoom={DEFAULT_ZOOM}
          minZoom={MIN_ZOOM}
          maxZoom={MAX_ZOOM}
          maxBounds={MAX_BOUNDS}
          maxBoundsViscosity={1.0}
          doubleClickZoom={false}
          className="h-full w-full"
        >
          {GeomanControl && (
            <Suspense>
              <GeomanControl />
            </Suspense>
          )}
          {BarriersLayer && (
            <Suspense>
              <BarriersLayer />
            </Suspense>
          )}
          <DrawingLayer drawings={drawings} />
          {activeTool && (
            <DrawInput
              key={activeTool}
              tool={activeTool}
              color={drawColor}
              size={drawSize}
              board={board}
              onDraw={board.addDrawing}
              onErase={board.remove}
              onText={(at, screen) => setTextDraft((draft) => draft ?? { at, screen })}
              onStamp={(at) => addMarker({ ...stamp, position: place({ lat: at[0], lng: at[1] }), draggable: true })}
            />
          )}
          {layers.panoramas && (
            <NodeMarkersLayer nodes={panoramas} createIcon={cameraIcon} onNodeClick={setPanoramaId} />
          )}
          {layers.nodeRegions && <RegionHighlightLayer nodes={nodes} selectedNodeId={selectedNodeId} />}
          {layers.nodes && <NodeMarkersLayer nodes={nodes} createIcon={nodeIcon} onNodeClick={handleNodeClick} />}
          {layers.siegeRegions && <RegionHighlightLayer nodes={siegeNodes} selectedNodeId={selectedNodeId} dashed />}
          {layers.siegeNodes && (
            <NodeMarkersLayer nodes={siegeNodes} createIcon={castleIcon} onNodeClick={handleNodeClick} />
          )}
          <UserMarkersLayer
            markers={markers}
            onUpdateMarker={(id, updates) =>
              updateMarker(id, updates.position ? { ...updates, position: place(updates.position) } : updates)
            }
            onDeleteMarker={(id) => board.remove({ markers: [id] })}
          />
          {layers.buildGrid && <BuildGridLayer area={selectedArea} />}
          <TileLayer noWrap bounds={TILE_BOUNDS} url={TILE_URL} maxNativeZoom={TILE_NATIVE_ZOOM} />
        </MapContainer>
      </div>

      {/* Снизу по центру; настройки инструмента раскрываются над самой панелью. */}
      <div className="pointer-events-none absolute inset-x-2 bottom-7 z-10 flex flex-col-reverse items-center gap-1">
        <DrawToolbar
          tool={tool}
          onTool={selectTool}
          color={drawColor}
          onColor={setDrawColor}
          size={drawSize}
          onSize={setDrawSize}
          stamp={stamp}
          onStamp={setStamp}
          canUndo={board.canUndo}
          canRedo={board.canRedo}
          onUndo={undo}
          onRedo={redo}
          onClear={clearMap}
          onHelp={onHelp}
        />
      </div>
      {textDraft && (
        <TextEditor
          draft={textDraft}
          color={drawColor}
          size={drawSize}
          onCancel={() => setTextDraft(null)}
          onSubmit={(text) => {
            board.addDrawing({ type: 'text', color: drawColor, size: drawSize, points: [textDraft.at], text });
            setTextDraft(null);
          }}
        />
      )}

      {map && <ZoomButtons map={map} />}

      <SettingsPanel
        visibility={layers}
        onLayerToggle={setLayerVisible}
        snap={snap}
        onSnapToggle={setSnap}
        onClear={clearMap}
        onOpenImportExport={() => setIsImportExportOpen(true)}
      />
      <PanoramaDialog panorama={panoramas.find((p) => p.id === panoramaId)} onClose={() => setPanoramaId(null)} />
      <ImportExportDialog
        open={isImportExportOpen}
        onOpenChange={setIsImportExportOpen}
        board={board}
        onReplace={board.replace}
        onAppend={board.append}
      />
    </>
  );
}

export { SiegeMap };
