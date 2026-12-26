# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Tetris in vanilla JavaScript with HTML5 Canvas. No dependencies, no `package.json`, no build step. The README and all UI text are in Spanish (the HUD labels `SCORE`, `LINES`, `LEVEL`, `NEXT`, `CONTROLS` are in English).

## Commands

```powershell
start index.html               # open directly in the browser
python -m http.server 8000     # or serve at http://localhost:8000 (also: npx serve .)
node --check game.js           # syntax check only
```

There is no linter or test suite. Verify changes by playing in the browser.

## Architecture

`index.html` holds the DOM, `style.css` the dark theme, and `game.js` all the logic as a classic script (no modules). `game.js` looks up elements by id at load time and ends by calling `init()`.

- **State** is a set of module-level `let` variables (`board`, `current`, `next`, `score`, `dropInterval`, `animId`, ...). `init()` resets all of them and is also the restart button handler, so any new state must be reset there.
- **Color index is the piece identity.** A piece type (1–7) indexes both `PIECES` and `COLORS`, and its shape matrix is filled with that same number. `merge()` copies those numbers into `board`, where `0` means empty. Adding a piece means updating both arrays and the hardcoded `7` in `randomPiece()`.
- **Piece lifecycle:** `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. A collision inside `spawn()` calls `endGame()`.
- **Two paths move the piece down:** gravity in `loop()` (rAF with a `dropAccum` accumulator) and input (`softDrop`, `hardDrop`). Both end in `lockPiece()`.
- **Rendering:** `draw()` repaints the whole board canvas every frame (grid, locked cells, ghost, current piece). The next-piece canvas is repainted only by `spawn()`.
- **HUD** is not redrawn by the loop: call `updateHUD()` after changing `score`, `lines` or `level`.
- **Pause and game over share `#overlay`**, toggled with the `hidden` class.

## Changing dimensions

`COLS × BLOCK` and `ROWS × BLOCK` must match the `width` and `height` of `<canvas id="board">` in `index.html`. The next-piece preview has its own block size (`NB` in `drawNext()`) and assumes a 4×4 grid.
