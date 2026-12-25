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
import { MarkerPopup } from '@/components/map/marker-popup';
import { MarkerEditor } from '@/components/map/marker-editor';
import { BuildGridLayer } from '@/components/map/build-grid-layer';
import { DrawingLayer } from '@/components/map/drawing-layer';
import { DrawInput } from '@/components/map/draw-input';
import { DrawToolbar, type Stamp } from '@/components/map/draw-toolbar';
import { DRAW_TOOLS, type DrawTool } from '@/components/map/draw-tools';
import { TextEditor, type TextDraft } from '@/components/map/text-editor';
import { DEFAULT_DRAW_COLOR, DEFAULT_SIZE, STROKE_WIDTHS } from '@/lib/map/drawings';
import { DEFAULT_COLOR, DEFAULT_ICON } from '@/lib/map/markers';
import { LayersMenu } from '@/components/map/layers-menu';
import { ZoomButtons } from '@/components/map/zoom-buttons';
import { MapsDialog } from '@/components/map/maps-dialog';
import { MapDrop } from '@/components/map/map-drop';
import { Loader } from '@/components/loader';
import { PanoramaDialog } from '@/components/map/panorama-dialog';

// Карточка тянет за собой разбор markdown: грузится, когда её впервые открывают.
const MarkerCard = lazy(() => import('@/components/map/marker-card').then((m) => ({ default: m.MarkerCard })));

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
  const [isMapsOpen, setIsMapsOpen] = useState(false);
  /** Открытое окно маркера: карточка (щелчок) или вид (правый щелчок). */
  const [popup, setPopup] = useState<{ id: number; kind: 'card' | 'editor' } | null>(null);
  const popupMarker = markers.find((m) => m.id === popup?.id);
  const closePopup = () => setPopup(null);
  /** Повторный щелчок тем же способом закрывает окно. */
  const togglePopup = (id: number, kind: 'card' | 'editor') =>
    setPopup((open) => (open?.id === id && open.kind === kind ? null : { id, kind }));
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
            openedId={popup?.id ?? null}
            onOpenCard={(id) => togglePopup(id, 'card')}
            onOpenEditor={(id) => togglePopup(id, 'editor')}
            onMove={(id, position) => updateMarker(id, { position: place(position) })}
          />
          {layers.buildGrid && <BuildGridLayer area={selectedArea} />}
          {popup && popupMarker && !activeTool && (
            <MarkerPopup
              // Свой на каждое окно: Leaflet заново ставит его и подвигает карту.
              key={`${board.mapId}-${popup.id}-${popup.kind}`}
              marker={popupMarker}
              label={popupMarker.title || popupMarker.tooltip || t('card.open')}
              onClose={closePopup}
            >
              {popup.kind === 'editor' ? (
                <MarkerEditor
                  marker={popupMarker}
                  onUpdate={(updates) => updateMarker(popupMarker.id, updates)}
                  onDelete={() => {
                    board.remove({ markers: [popupMarker.id] });
                    closePopup();
                  }}
                  onOpenCard={() => setPopup({ id: popupMarker.id, kind: 'card' })}
                />
              ) : (
                <Suspense>
                  <MarkerCard
                    marker={popupMarker}
                    onUpdate={(updates) => updateMarker(popupMarker.id, updates)}
                    onAddImages={(ids) => board.addImages(popupMarker.id, ids)}
                    onClose={closePopup}
                  />
                </Suspense>
              )}
            </MarkerPopup>
          )}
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
          onOpenMaps={() => setIsMapsOpen(true)}
        >
          <LayersMenu visibility={layers} onLayerToggle={setLayerVisible} snap={snap} onSnapToggle={setSnap} />
        </DrawToolbar>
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

      {!board.mapId && <Loader label={t('loading.maps')} />}
      <MapDrop
        board={board}
        onFile={() => {
          closePopup();
          setTextDraft(null);
          setIsMapsOpen(false);
        }}
      />
      <PanoramaDialog panorama={panoramas.find((p) => p.id === panoramaId)} onClose={() => setPanoramaId(null)} />
      <MapsDialog open={isMapsOpen} onOpenChange={setIsMapsOpen} board={board} />
      {board.storageFailed && (
        <p className="absolute top-2 left-1/2 z-30 -translate-x-1/2 border bg-popover px-3 py-1 text-xs text-destructive shadow">
          {t('storage_failed')}
        </p>
      )}
    </>
  );
}

export { SiegeMap };
