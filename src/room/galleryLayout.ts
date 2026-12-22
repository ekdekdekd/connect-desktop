const TILE_ASPECT_RATIO = 16 / 9;
const MIN_TILE_WIDTH = 170;
const MIN_TILE_HEIGHT = 95;
const MAX_GALLERY_TILES = 25;
const MAX_SIDE = 5;
const GALLERY_GAP = 12;

export type GalleryLayout = {
  columns: number;
  rows: number;
  pageSize: number;
  tileWidth: number;
  tileHeight: number;
};

function getTileSize(
  columns: number,
  rows: number,
  width: number,
  height: number,
): { width: number; height: number } {
  const cellWidth = (width - GALLERY_GAP * (columns - 1)) / columns;
  const cellHeight = (height - GALLERY_GAP * (rows - 1)) / rows;
  const tileWidth = Math.floor(Math.min(cellWidth, cellHeight * TILE_ASPECT_RATIO));
  return { width: tileWidth, height: Math.floor(tileWidth / TILE_ASPECT_RATIO) };
}

export function calculateGalleryLayout(
  participantCount: number,
  width: number,
  height: number,
): GalleryLayout {
  const count = Math.max(0, Math.floor(participantCount));
  const safeWidth = Math.max(0, width);
  const safeHeight = Math.max(0, height);
  let pageSize = 1;

  for (let rows = 1; rows <= MAX_SIDE; rows++) {
    for (let columns = 1; columns <= MAX_SIDE; columns++) {
      const size = getTileSize(columns, rows, safeWidth, safeHeight);
      if (size.width >= MIN_TILE_WIDTH && size.height >= MIN_TILE_HEIGHT) {
        pageSize = Math.max(pageSize, Math.min(columns * rows, MAX_GALLERY_TILES));
      }
    }
  }

  const visibleCount = Math.max(1, Math.min(count, pageSize));
  let bestLayout: GalleryLayout | undefined;

  for (let columns = 1; columns <= Math.min(visibleCount, MAX_SIDE); columns++) {
    const rows = Math.ceil(visibleCount / columns);
    if (rows > MAX_SIDE) continue;

    const size = getTileSize(columns, rows, safeWidth, safeHeight);
    if (size.width < MIN_TILE_WIDTH || size.height < MIN_TILE_HEIGHT) continue;
    const area = size.width * size.height;
    const bestArea = bestLayout ? bestLayout.tileWidth * bestLayout.tileHeight : -1;

    if (
      area > bestArea ||
      (area === bestArea && columns > (bestLayout?.columns ?? 0))
    ) {
      bestLayout = {
        columns,
        rows,
        pageSize,
        tileWidth: size.width,
        tileHeight: size.height,
      };
    }
  }

  if (bestLayout) return bestLayout;

  const size = getTileSize(1, 1, safeWidth, safeHeight);
  return {
    columns: 1,
    rows: 1,
    pageSize,
    tileWidth: Math.max(0, size.width),
    tileHeight: Math.max(0, size.height),
  };
}
