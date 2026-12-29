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
  GITHUB_TILE_URL,
  MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_BOUNDS,
  TILE_NATIVE_ZOOM,
  TILE_URL,
} from '@/map/constants';
import { snapToBuildGrid } from '@/map/build-grid';
import { createCastleIcon, createNodeIcon } from '@/map/icons';
import { userColor } from '@/map/user-color';
import { nodeName } from '@/map/names';
import { useBoard } from '@/hooks/use-board';
import { useDrawTools } from '@/hooks/use-draw-tools';
import { useMarkerPopup } from '@/hooks/use-marker-popup';
import { useMarkerLink } from '@/hooks/use-marker-link';
import { useMapImport } from '@/hooks/use-map-import';
import { useCloud } from '@/hooks/use-cloud';
import { useShareCursor } from '@/hooks/use-share-cursor';
import { useAuthorCursor } from '@/hooks/use-author-cursor';
import { useFollowAuthor } from '@/hooks/use-follow-author';
import { FollowButton } from '@/components/map/follow-button';
import { AuthorLayer } from '@/components/map/author-layer';
import { useLayerVisibility, type LayerVisibility } from '@/hooks/use-layer-visibility';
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
import { HotkeysDialog } from '@/components/hotkeys-dialog';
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
  /** Окно с клавишами; показывает только доступные сейчас. */
  isHelpOpen: boolean;
  onHelpOpenChange: (open: boolean) => void;
  /** Окно «Мои карты»; открывается кнопкой в шапке. */
  isMapsOpen: boolean;
  onMapsOpenChange: (open: boolean) => void;
}

function SiegeMap({ isHelpOpen, onHelpOpenChange, isMapsOpen, onMapsOpenChange }: SiegeMapProps) {
  const { t } = useTranslation();
  const [map, setMap] = useState<L.Map | null>(null);
  const board = useBoard();
  const { markers, drawings, addMarker, updateMarker, undo, redo } = board;
  const tools = useDrawTools({ undo, redo });
  const { color, size, stamp, textDraft, setTextDraft, selectTool } = tools;
  // На чужой карте только двигаемся: выбранный раньше инструмент не действует.
  const { readOnly } = board;
  const tool = readOnly ? 'pan' : tools.tool;
  const activeTool = readOnly ? null : tools.activeTool;
  const cloud = useCloud(board);
  const [layers, setLayerVisible] = useLayerVisibility();
  const [selectedNodeId, setSelectedNodeId] = useStored<number | null>('selected-node', null, {
    schema: selectedNodeSchema,
  });

  const [snap, setSnap] = useStored('snap-to-grid', true, { schema: z.boolean() });
  const [githubTiles, setGithubTiles] = useStored('github-tiles', false, { schema: z.boolean() });
  /** Куда встанет маркер, поставленный или перетащенный в эту точку. */
  const place = (position: { lat: number; lng: number }) => (snap ? snapToBuildGrid(position) : position);

  const markerPopup = useMarkerPopup(markers);
  const popupMarker = markerPopup.marker;

  // Курсоры есть у карт, доступных по ссылке: автор свой отправляет, остальные смотрят.
  const sharedId = board.cloud && board.cloud.visibility !== 'private' ? (board.mapId ?? undefined) : undefined;
  /** Скриншот, открытый во весь экран. */
  const [zoomed, setZoomed] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  useShareCursor(map, readOnly ? undefined : sharedId, {
    tool,
    object: popupMarker?.id,
    node: selectedNodeId ?? undefined,
    layers,
    image: zoomed ?? undefined,
    text: textDraft && !readOnly ? { at: textDraft.at, value: typed } : undefined,
  });
  const author = useAuthorCursor(readOnly ? sharedId : undefined, board.cloud?.owner);
  const follow = useFollowAuthor(map, author);
  // Пока смотрим за автором, на экране его выбор, а свой ждёт: после слежки всё остаётся как было.
  const { stream } = follow;
  const shownLayers: LayerVisibility = stream?.layers ? { ...layers, ...stream.layers } : layers;
  const shownNodeId = stream ? (stream.node ?? null) : selectedNodeId;
  const shownPopup = stream ? (stream.object ? { id: stream.object, kind: 'card' as const } : null) : markerPopup.popup;
  const shownMarker = markers.find((m) => m.id === shownPopup?.id);
  const selectedArea = [...nodes, ...siegeNodes].find((node) => node.id === shownNodeId && node.polygon.length > 2);
  useMarkerLink(map, markers, shownMarker?.id, markerPopup.open);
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
      <div className="absolute inset-0 isolate" inert={!!stream}>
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
              onText={(at, screen) => {
                if (!textDraft) setTyped('');
                setTextDraft((draft) => draft ?? { at, screen });
              }}
              onStamp={(at) => addMarker({ ...stamp, position: place({ lat: at[0], lng: at[1] }), draggable: true })}
            />
          )}
          {shownLayers.nodeRegions && <RegionHighlightLayer nodes={nodes} selectedNodeId={shownNodeId} />}
          {shownLayers.nodes && <NodeMarkersLayer nodes={nodes} createIcon={nodeIcon} onNodeClick={handleNodeClick} />}
          {shownLayers.siegeRegions && <RegionHighlightLayer nodes={siegeNodes} selectedNodeId={shownNodeId} dashed />}
          {shownLayers.siegeNodes && (
            <NodeMarkersLayer nodes={siegeNodes} createIcon={castleIcon} onNodeClick={handleNodeClick} />
          )}
          {author && <AuthorLayer author={author} color={color} size={size} />}
          <UserMarkersLayer
            markers={markers}
            readOnly={readOnly}
            edited={
              author?.object
                ? { id: author.object, editor: { name: author.user.name, color: userColor(author.user.id) } }
                : undefined
            }
            openedId={shownPopup?.id ?? null}
            onOpenCard={(id) => markerPopup.toggle({ id, kind: 'card' })}
            onOpenEditor={(id) => markerPopup.toggle({ id, kind: 'editor' })}
            onMove={(id, position) => updateMarker(id, { position: place(position) })}
          />
          {shownLayers.buildGrid && <BuildGridLayer area={selectedArea} />}
          {shownPopup && shownMarker && !activeTool && (
            <MarkerWindow
              marker={shownMarker}
              kind={shownPopup.kind}
              board={board}
              onOpenCard={() => markerPopup.open({ id: shownMarker.id, kind: 'card' })}
              onClose={markerPopup.close}
              stream={stream ? { image: stream.image ?? null, stop: follow.stop } : undefined}
              onZoom={setZoomed}
            />
          )}
          <TileLayer
            noWrap
            bounds={TILE_BOUNDS}
            url={githubTiles ? GITHUB_TILE_URL : TILE_URL}
            maxNativeZoom={TILE_NATIVE_ZOOM}
          />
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
          readOnly={readOnly}
          canUndo={board.canUndo}
          canRedo={board.canRedo}
          onUndo={undo}
          onRedo={redo}
          onClear={() => setIsClearing(true)}
          onHelp={() => onHelpOpenChange(true)}
        >
          {readOnly && sharedId && <FollowButton following={follow.following} onToggle={follow.toggle} />}
          {!stream && (
            <LayersMenu
              visibility={layers}
              onLayerToggle={setLayerVisible}
              snap={snap}
              onSnapToggle={setSnap}
              githubTiles={githubTiles}
              onGithubTilesToggle={setGithubTiles}
            />
          )}
        </DrawToolbar>
      </div>
      {textDraft && !readOnly && (
        <TextEditor
          draft={textDraft}
          color={color}
          size={size}
          onType={setTyped}
          onCancel={() => setTextDraft(null)}
          onSubmit={(text) => {
            board.addDrawing({ type: 'text', color, size, points: [textDraft.at], text });
            setTextDraft(null);
          }}
        />
      )}

      {map && <ZoomButtons map={map} disabled={!!stream} />}

      {(!board.mapId || board.opening) && <Loader label={t(board.otherTab ? 'loading.other_tab' : 'loading.maps')} />}
      <HotkeysDialog
        open={isHelpOpen}
        onOpenChange={onHelpOpenChange}
        mode={stream ? 'stream' : readOnly ? 'view' : 'edit'}
      />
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
        cloud={cloud}
      />
      {(board.storageFailed || board.syncFailed || board.openFailed) && (
        <Frame
          role="alert"
          className="absolute top-2 left-1/2 z-30 -translate-x-1/2 px-3 py-1 text-xs whitespace-nowrap text-destructive max-sm:whitespace-normal"
        >
          {t(board.storageFailed ? 'storage_failed' : board.syncFailed ? 'cloud.sync_failed' : 'cloud.open_failed')}
        </Frame>
      )}
    </>
  );
}

export { SiegeMap };
