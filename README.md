# Go Fish · Koi Garden

**[▶ Play Go Fish in your browser](https://mingzhu2026.github.io/game-gofish/)** · No installation or GitHub account needed.

Playable development build v0.1.2. One player faces one to three computer opponents. Difficulty is under review.
[Victory on desktop](screenshots/victory.jpg) · [Shared victory on phone](screenshots/shared.jpg)

The winning seats turn gold. The lotus and final scores remain visible after the petals fall. Reduced motion skips the animation.

## Play offline

[Download the game ZIP](https://github.com/MingZhu2026/game-gofish/archive/refs/heads/main.zip), extract the folder and open **web/index.html** in a modern browser. Keep the web folder together. No installation or login is needed.

Choose opponents and deal. Pick an opponent and any card you hold, then confirm the request. Take every matching card and go again. A miss means drawing one card if possible. Catch the requested rank to continue. Four of a kind scores a book. The most books wins, including ties.

- For a quick example use three opponents and enter **222** under Practice settings. Ask Alice for 10s. To compare difficulty, repeat a deal with the same player count and change one level.
- Easy chooses uniformly. Medium weighs recent public evidence. Hard tracks positive and negative evidence, prioritizes sets and considers hand sizes. Memory defaults to 0, 4 and 40 requests respectively. These policies are experimental.
- History provides a read-only summary of scores, statistics and public moves. During computer turns only the active player is highlighted.
- After the final book, choose Replay or Save replay below the table. Saved traces include the deal seed and can reconstruct hidden hands. Keep them private if needed. There is no saved-file import in this build.
- If all possible targets have empty hands, play passes to the next player for a refill. This edge case is under review.

## Reproduce the checks

Run from the repository root using Node.js 24. The browser game has no third-party runtime dependencies.

- `node build.mjs` rebuilds the offline script from web/engine.mjs, web/policy.mjs and web/app.mjs. Use `node build.mjs --check` to detect stale output.
- `node verify.mjs` exercises the rules, hidden information and replay checks. The paired replay files include the policy settings, content hashes, decision seeds, public events and state checksums.
- `python browser_test.py` uses Python Playwright and /usr/bin/chromium with `python -m http.server 3000 --directory web`. Add `--offline` for direct file testing on machines that permit it.
- `node simulate.mjs < trials.jsonl` takes one JSON object per line with deal, seats, starter and botSeeds. The first 250 deals each run with the two policy seat orders for each adjacent pair. See training.jsonl and score.txt for the initial matched results and paired 95% intervals. Run `node simulate.mjs multi` for three- and four-seat rotation results. The focal policy faces Medium opponents. Shared wins split equally. These are bot comparisons only.

Card faces from game-war under CC0, with the dedication in web/cards/LICENSE. Koi Garden uses a generated background and custom wave pattern.
