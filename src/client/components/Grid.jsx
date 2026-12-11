import { useState, useRef, useCallback, useEffect } from "react";
import { useGame } from "../context/GameContext.jsx";

const tileImages = import.meta.glob("../../assets/letter-tiles/*.webp", {
  eager: true,
  import: "default",
});

const Grid = () => {
  const { grid, selectedLetters, setSelectedLetters, addWord } = useGame();
  const [isDragging, setIsDragging] = useState(false);

  //refs so handlers always see current values without stale closures
  const dragPath = useRef([]);
  const activePointer = useRef(null);
  const lastTileIdRef = useRef(null);

  const svgRef = useRef(null);
  const gridRef = useRef(null);
  const tileRef = useRef({});

  const getBtnPos = useCallback((rowIdx, colIdx) => {
    if (!gridRef.current) {
      return { x: 0, y: 0, width: 0, height: 0 };
    }

    const button = tileRef.current[`${rowIdx}-${colIdx}`];

    if (!button) return { x: 0, y: 0, width: 0, height: 0 };

    const rect = button.getBoundingClientRect();
    const gridRect = gridRef.current.getBoundingClientRect();

    const relativeX = rect.left - gridRect.left;
    const relativeY = rect.top - gridRect.top;

    return {
      x: relativeX,
      y: relativeY,
      width: rect.width,
      height: rect.height,
    };
  }, []);

  const getPolylinePoints = (letters) => {
    if (!gridRef.current) return "";

    return letters
      .map((letter) => {
        const { x, y, width, height } = getBtnPos(letter.rowIdx, letter.colIdx);
        return `${x + width / 2},${y + height / 2}`;
      })
      .join(" ");
  };

  const isAdjacent = (prev, curr) => {
    const dx = Math.abs(prev.rowIdx - curr.rowIdx);
    const dy = Math.abs(prev.colIdx - curr.colIdx);

    return dx <= 1 && dy <= 1 && dx + dy > 0;
  };

  const tileClick = () => {
    const audio = new Audio("/wordvault/assets/tiles_click.wav");
    audio.volume = 0.4;
    audio.play();
  };

  const handleDragStart = useCallback(
    (rowIdx, colIdx) => {
      lastTileIdRef.current = `button-${rowIdx}-${colIdx}`;
      dragPath.current = [{ rowIdx, colIdx, letter: grid[rowIdx][colIdx] }];
      setIsDragging(true);
      setSelectedLetters(dragPath.current);
    },
    [grid, setSelectedLetters],
  );

  const handleDrag = useCallback(
    (rowIdx, colIdx) => {
      const path = dragPath.current;
      const next = { rowIdx, colIdx, letter: grid[rowIdx][colIdx] };
      if (!path.length || !isAdjacent(path[path.length - 1], next)) return;
      if (path.some((tile) => tile.rowIdx === rowIdx && tile.colIdx === colIdx))
        return;
      dragPath.current = [...path, next];
      setSelectedLetters(dragPath.current);
      tileClick();
    },
    [grid, setSelectedLetters],
  );

  const handleDragEnd = useCallback(
    (event) => {
      if (event.pointerId !== activePointer.current) return;
      const path = dragPath.current;
      activePointer.current = null;
      dragPath.current = [];
      lastTileIdRef.current = null;

      setIsDragging(false);

      setSelectedLetters([]);
      if (event.type === "pointerup")
        addWord(path.map((tile) => tile.letter).join(""));
    },
    [addWord, setSelectedLetters],
  );

  const selectTileAtPoint = useCallback(
    ({ clientX, clientY, pointerType }) => {
      const elt = document.elementFromPoint(clientX, clientY);
      const button = elt?.closest('[id^="button-"]');
      if (!button) return;

      if (lastTileIdRef.current === button.id) return;

      if (pointerType === "touch") {
        const rect = button.getBoundingClientRect();
        const inset = Math.min(5, rect.width * 0.1, rect.height * 0.1);
        if (
          clientX < rect.left + inset ||
          clientX > rect.right - inset ||
          clientY < rect.top + inset ||
          clientY > rect.bottom - inset
        )
          return;
      }

      const btnIdx = button.id.split("-");
      const rowIdx = Number(btnIdx[1]);
      const colIdx = Number(btnIdx[2]);

      if (Number.isNaN(rowIdx) || Number.isNaN(colIdx)) return;

      lastTileIdRef.current = button.id;
      handleDrag(rowIdx, colIdx);
    },
    [handleDrag],
  );

  const handlePointerDown = useCallback(
    (e, rowIdx, colIdx) => {
      if (activePointer.current !== null) return;
      activePointer.current = e.pointerId;
      gridRef.current?.setPointerCapture?.(e.pointerId);
      tileClick();
      handleDragStart(rowIdx, colIdx);
    },
    [handleDragStart],
  );

  const handlePointerMove = useCallback(
    (e) => {
      if (e.pointerId !== activePointer.current) return;
      selectTileAtPoint(e);
    },
    [selectTileAtPoint],
  );

  useEffect(() => {
    if (isDragging) {
      const scrollbarWidth =
        window.innerWidth - document.documentElement.clientWidth;
      document.body.style.overflow = "hidden";
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      } else {
        document.body.style.overflow = "";
        document.body.style.paddingRight = "";
      }
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, [isDragging]);

  return (
    <div className="game-grid-frame">
      <div
        className="relative"
        style={{
          position: "relative",
          touchAction: "none",
          userSelect: "none",
        }}
      >
        <svg
          ref={svgRef}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            pointerEvents: "none",
            width: "100%",
            height: "100%",
          }}
        >
          {selectedLetters.length > 1 && (
            <polyline
              points={getPolylinePoints(selectedLetters)}
              stroke="#ff6fa8"
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.85"
            />
          )}
          {selectedLetters.map((letter) => {
            const { x, y, width, height } = getBtnPos(
              letter.rowIdx,
              letter.colIdx,
            );
            return (
              <circle
                key={`${letter.rowIdx}-${letter.colIdx}`}
                cx={x + width / 2}
                cy={y + height / 2}
                r="5"
                fill="#ff4f92"
                opacity="0.9"
              />
            );
          })}
        </svg>

        <div
          className="gap-[clamp(7px,2vw,9px)] md:gap-[clamp(4px,1vw,8px)]"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${grid[0]?.length || 0}, minmax(0, 1fr))`,
            width: "100%",
            maxWidth: "100%",
            boxSizing: "border-box",
            touchAction: "none",
          }}
          ref={gridRef}
          onPointerMove={handlePointerMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onLostPointerCapture={handleDragEnd}
        >
          {grid.map((row, rowIndex) =>
            row.map((letter, colIndex) => {
              const image =
                tileImages[
                  `../../assets/letter-tiles/${letter.toLowerCase()}.webp`
                ];
              const isSelected = selectedLetters.some(
                (l) => l.rowIdx === rowIndex && l.colIdx === colIndex,
              );

              return (
                <button
                  ref={(elt) => {
                    tileRef.current[`${rowIndex}-${colIndex}`] = elt;
                  }}
                  id={`button-${rowIndex}-${colIndex}`}
                  key={`${rowIndex}-${colIndex}`}
                  style={{
                    backgroundColor: image ? "transparent" : "#fff0f5",
                    backgroundImage: image && `url("${image}")`,
                    backgroundSize: "contain",
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "center",
                    color: isSelected ? "#fff" : "#93436a",
                    aspectRatio: "1",
                    minWidth: 0,
                    minHeight: 0,
                    display: "flex",
                    padding: "clamp(4px, 1.7vw, 8px)",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: "bold",
                    border: "none",
                    borderRadius: "10%",
                    zIndex: 1,
                    fontSize: "clamp(26px, 7vw, 40px)",
                    transform: isSelected ? "scale(1.06)" : "scale(1)",
                    transition:
                      "background 0.2s ease, color 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease",
                    boxShadow: isSelected
                      ? "0 6px 14px rgba(255, 79, 146, 0.45), inset 0 0 0 3px #ff4f92"
                      : "0 4px 8px rgba(255, 111, 168, 0.25), inset 0 1px 2px rgba(255, 255, 255, 0.9)",
                    touchAction: "none",
                    WebkitTapHighlightColor: "transparent",
                    boxSizing: "border-box",
                  }}
                  onPointerDown={(e) => {
                    handlePointerDown(e, rowIndex, colIndex);
                  }}
                  aria-label={`${letter} at row ${rowIndex + 1}, column ${colIndex + 1}`}
                >
                  {!image && letter}
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
};

export default Grid;
