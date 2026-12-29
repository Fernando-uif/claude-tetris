# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JS Tetris (HTML5 Canvas). No dependencies, no build, no tests, no linter. The README and UI text are in Spanish.

Run: `open index.html`, or serve statically (`python3 -m http.server 8000`) and visit `http://localhost:8000`.

## Architecture

Three files: `index.html` (canvas `#board` 300×600, side panel, `#overlay`), `style.css`, and `game.js` (all logic, loaded as a plain script, no modules).

`game.js` is a single global-state script. Key points that span the file:

- **State** lives in top-level `let` variables (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, ...), all (re)initialized in `init()`, which the restart button also calls.
- **Piece encoding**: `PIECES[type]` is a matrix whose non-zero cells equal the type index (1–12), which doubles as the index into `COLORS`. The board stores these same indices (0 = empty). Pieces are copied in `randomPiece()` so rotation never mutates the templates.
- **Loop**: `loop(ts)` via `requestAnimationFrame` accumulates `dropAccum` and applies gravity when it exceeds `dropInterval`; `draw()` runs every frame. Pause/game-over cancel the frame (`cancelAnimationFrame(animId)`) and the overlay is reused for both (`#overlay-title` text differs).
- **Piece lifecycle**: `lockPiece()` = `merge()` → `clearLines()` → `spawn()`. `spawn()` promotes `next`, generates a new one, and calls `endGame()` if the spawn position collides.
- **Rotation**: `rotateCW` + `tryRotate` tries horizontal kicks `[0, -1, 1, -2, 2]`.
- **Scoring/level**: `LINE_SCORES[cleared] * level`; level = `floor(lines/10)+1`; `dropInterval = max(100, 1000 - (level-1)*90)`. Soft drop adds 1 point/cell, hard drop 2 points/cell.
- **Input**: single `keydown` listener using `e.code`; ignores input while paused/game over except `KeyP`.
