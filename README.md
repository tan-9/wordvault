# 💌 WordVault

WordVault is a postcard-themed word hunt for one player or a roomful of friends. Everyone gets the same 6×6 board and 60 seconds to find words. When time runs out, compare scores and see which words your friends spotted.

**[Play WordVault in your browser →](https://tan-9.github.io/wordvault/)**

## How to play

1. **Start a game.** Enter your name and start a solo round, or share the room link or code with friends before you start.
2. **Trace a word.** Swipe or drag through neighboring tiles in any direction, including diagonally. Use each tile once per word and lift your finger or release the mouse to submit.
3. **Collect points.** Each word of three or more letters scores once per player. Add up its English Scrabble letter values. **ZIP** earns **14 points** (Z = 10, I = 1, P = 3).

## How the board is built

Every round starts with two seeded words. The generator uses backtracking to find paths for them through neighboring tiles, then fills the gaps in a zigzag across the board. A **letter trigram model** guides each draw using patterns from a word list, so letters that often follow the previous two are more likely to appear.

---

Built with React, Vite, and Flask. Word checks use the [TWL06 dictionary](https://github.com/fogleman/TWL06).
