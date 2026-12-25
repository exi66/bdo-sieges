import 'leaflet/dist/leaflet.css';
import { lazy, Suspense, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapContainer, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import { z } from 'zod';
import { nodes, siegeNodes } from '@/data';
import {
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_BOUNDS,
  TILE_NATIVE_ZOOM,
  TILE_URL,
} from '@/map/constants';
import { snapToBuildGrid } from '@/map/build-grid';
import { createCastleIcon, createNodeIcon } from '@/map/icons';
import { nodeName } from '@/map/names';
import { useBoard } from '@/hooks/use-board';
import { useDrawTools } from '@/hooks/use-draw-tools';
import { useMarkerPopup } from '@/hooks/use-marker-popup';
import { useMapImport } from '@/hooks/use-map-import';
import { useLayerVisibility } from '@/hooks/use-layer-visibility';
import { useStored } from '@/hooks/use-stored';
import { NodeMarkersLayer, RegionHighlightLayer } from '@/components/map/node-layers';
import { UserMarkersLayer } from '@/components/map/user-markers-layer';
import { MarkerWindow } from '@/components/map/marker-window';
import { Frame } from '@/components/frame';
import { BuildGridLayer } from '@/components/map/build-grid-layer';
import { DrawingLayer } from '@/components/map/drawing-layer';
import { DrawInput } from '@/components/map/draw-input';
import { DrawToolbar } from '@/components/map/draw-toolbar';
import { TextEditor } from '@/components/map/text-editor';
import { LayersMenu } from '@/components/map/layers-menu';
import { ZoomButtons } from '@/components/map/zoom-buttons';
import { MapsDialog } from '@/components/map/maps-dialog';
import { MapDrop } from '@/components/map/map-drop';
import { MapImport } from '@/components/map/map-import';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Loader } from '@/components/loader';

const selectedNodeSchema = z.number().nullable();

// Geoman нужен только в разработке — снимать координаты новых регионов; в сборку он не попадает.
const GeomanControl = import.meta.env.DEV
  ? lazy(() => import('@/components/map/geoman-control').then((m) => ({ default: m.GeomanControl })))
  : null;

// Границы из файлов игры (см. barriers-layer.tsx): тоже только в разработке.
const BarriersLayer = import.meta.env.DEV
  ? lazy(() => import('@/components/map/barriers-layer').then((m) => ({ default: m.BarriersLayer })))
  : null;

interface SiegeMapProps {
  onHelp: () => void;
  /** Окно «Мои карты»; открывается кнопкой в шапке. */
  isMapsOpen: boolean;
  onMapsOpenChange: (open: boolean) => void;
}

function SiegeMap({ onHelp, isMapsOpen, onMapsOpenChange }: SiegeMapProps) {
  const { t } = useTranslation();
  const [map, setMap] = useState<L.Map | null>(null);
  const board = useBoard();
  const { markers, drawings, addMarker, updateMarker, undo, redo } = board;
  const tools = useDrawTools({ undo, redo });
  const { tool, activeTool, color, size, stamp, textDraft, setTextDraft, selectTool } = tools;
  const [layers, setLayerVisible] = useLayerVisibility();
  const [selectedNodeId, setSelectedNodeId] = useStored<number | null>('selected-node', null, {
    schema: selectedNodeSchema,
  });

  const selectedArea = [...nodes, ...siegeNodes].find((node) => node.id === selectedNodeId && node.polygon.length > 2);

  const [snap, setSnap] = useStored('snap-to-grid', true, { schema: z.boolean() });
  /** Куда встанет маркер, поставленный или перетащенный в эту точку. */
  const place = (position: { lat: number; lng: number }) => (snap ? snapToBuildGrid(position) : position);

  const markerPopup = useMarkerPopup(markers);
  const { popup, marker: popupMarker } = markerPopup;
  // Подписи зависят от языка: при его смене `t` меняется, и иконки собираются заново.
  const nodeIcon = useCallback((node: { id: number }) => createNodeIcon(nodeName(t, 'node', node.id)), [t]);
  const castleIcon = useCallback((node: { id: number }) => createCastleIcon(nodeName(t, 'siege', node.id)), [t]);
  const handleNodeClick = useCallback(
    (nodeId: number) => setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId)),
    [setSelectedNodeId],
  );

  const [isClearing, setIsClearing] = useState(false);
  /** Чужая карта на подходе: открытые окна этой пора закрыть. */
  const importer = useMapImport(board, () => {
    markerPopup.close();
    setTextDraft(null);
    onMapsOpenChange(false);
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
              color={color}
              size={size}
              board={board}
              onDraw={board.addDrawing}
              onErase={board.remove}
              onText={(at, screen) => setTextDraft((draft) => draft ?? { at, screen })}
              onStamp={(at) => addMarker({ ...stamp, position: place({ lat: at[0], lng: at[1] }), draggable: true })}
            />
          )}
          {layers.nodeRegions && <RegionHighlightLayer nodes={nodes} selectedNodeId={selectedNodeId} />}
          {layers.nodes && <NodeMarkersLayer nodes={nodes} createIcon={nodeIcon} onNodeClick={handleNodeClick} />}
          {layers.siegeRegions && <RegionHighlightLayer nodes={siegeNodes} selectedNodeId={selectedNodeId} dashed />}
          {layers.siegeNodes && (
            <NodeMarkersLayer nodes={siegeNodes} createIcon={castleIcon} onNodeClick={handleNodeClick} />
          )}
          <UserMarkersLayer
            markers={markers}
            openedId={popup?.id ?? null}
            onOpenCard={(id) => markerPopup.toggle({ id, kind: 'card' })}
            onOpenEditor={(id) => markerPopup.toggle({ id, kind: 'editor' })}
            onMove={(id, position) => updateMarker(id, { position: place(position) })}
          />
          {layers.buildGrid && <BuildGridLayer area={selectedArea} />}
          {popup && popupMarker && !activeTool && (
            <MarkerWindow
              marker={popupMarker}
              kind={popup.kind}
              board={board}
              onOpenCard={() => markerPopup.open({ id: popupMarker.id, kind: 'card' })}
              onClose={markerPopup.close}
            />
          )}
          <TileLayer noWrap bounds={TILE_BOUNDS} url={TILE_URL} maxNativeZoom={TILE_NATIVE_ZOOM} />
        </MapContainer>
      </div>

      {/* Снизу по центру; настройки инструмента раскрываются над самой панелью. */}
      <div className="pointer-events-none absolute inset-x-2 bottom-7 z-10 flex flex-col-reverse items-center gap-1">
        <DrawToolbar
          tool={tool}
          onTool={selectTool}
          color={color}
          onColor={tools.setColor}
          size={size}
          onSize={tools.setSize}
          stamp={stamp}
          onStamp={tools.setStamp}
          canUndo={board.canUndo}
          canRedo={board.canRedo}
          onUndo={undo}
          onRedo={redo}
          onClear={() => setIsClearing(true)}
          onHelp={onHelp}
        >
          <LayersMenu visibility={layers} onLayerToggle={setLayerVisible} snap={snap} onSnapToggle={setSnap} />
        </DrawToolbar>
      </div>
      {textDraft && (
        <TextEditor
          draft={textDraft}
          color={color}
          size={size}
          onCancel={() => setTextDraft(null)}
          onSubmit={(text) => {
            board.addDrawing({ type: 'text', color, size, points: [textDraft.at], text });
            setTextDraft(null);
          }}
        />
      )}

      {map && <ZoomButtons map={map} />}

      {!board.mapId && <Loader label={t(board.otherTab ? 'loading.other_tab' : 'loading.maps')} />}
      <MapDrop onFile={(file) => void importer.openFile(file)} onWrongFile={importer.fail} />
      <MapImport importer={importer} />
      <ConfirmDialog
        open={isClearing}
        text={t('clear_all_confirm')}
        confirmLabel={t('clear')}
        onConfirm={() => {
          board.clear();
          setIsClearing(false);
        }}
        onCancel={() => setIsClearing(false)}
      />
      <MapsDialog
        // Пока карты не прочитаны, показывать и создавать нечего.
        open={isMapsOpen && !!board.mapId}
        onOpenChange={onMapsOpenChange}
        board={board}
        importer={importer}
      />
      {board.storageFailed && (
        <Frame className="absolute top-2 left-1/2 z-30 -translate-x-1/2 px-3 py-1 text-xs text-destructive">
          {t('storage_failed')}
        </Frame>
      )}
    </>
  );
}

export { SiegeMap };
