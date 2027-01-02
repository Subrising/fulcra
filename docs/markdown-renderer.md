# Markdown rendering

All Markdown surfaces use one engine, `MarkdownRenderer`. Callers supply Markdown and, when needed, its file location. Source adaptation and renderer configuration stay in `components/markdown`.

## Invariants

- A completed message is one text view, so selection crosses blocks. Keep it in one row.
- Blocks are separated by one gap, `density.blockGap`. Change the gap. Do not give a block type its own margins.
- Both engines reparse the whole `markdown` prop on each update. A streaming reply must seal closed blocks and grow only a tail, or it gets quadratic.
- On web, a row must have content in its first commit, or list measurement breaks. Preload the WASM parser or gate on `useMarkdownParserReady()`.
- Workspace images are read over session RPC. Relay, SSH and local sockets expose no HTTP endpoint.
- Keep native link variants color-only. Other styles stop paths from wrapping.

## Native selection limits

- Selection stops at a Mermaid diagram. A diagram in a list or quote renders outside it until the library has a native block renderer.
- iOS table cells are not selectable. Android selects within one cell.
- A raster image at the start of a paragraph becomes a block on native, even with text after it. Only a native library change and a new app build can fix it.

## The fork

`packages/react-native-enriched-markdown` is our unpublished fork of [enriched-markdown](https://github.com/software-mansion/enriched-markdown). Keep the package name, because autolinking, Gradle and CocoaPods use it.

- Metro, Vitest and TypeScript load `lib/`, not `src/`. A JavaScript change edits both.
- Codegen output (`android/generated`, `ios/generated`) is checked in. Regenerate both after a spec change.
- The web WASM parser is checked in, under `src/web/wasm` and `lib/module/web/wasm`. After a parser change, rebuild it with `cpp/wasm/build.sh`, `OUT_DIR` set to `src/web/wasm`, in `emscripten/emsdk:4.0.10`, with `-s GROWABLE_ARRAYBUFFERS=0` removed. Then regenerate the `lib/module` copy.
- Do not add `packages/core` or a root `vendor/`. Upstream build scripts detect them and assume upstream's monorepo.
- CI does not build native code or run the fork's Robolectric suites. Run `npm run test:android --workspace=@getpaseo/app` for Android changes.
- Some changes are backports ([#924](https://github.com/software-mansion/enriched-markdown/pull/924), [#1012](https://github.com/software-mansion/enriched-markdown/pull/1012), [#1015](https://github.com/software-mansion/enriched-markdown/pull/1015), [#1023](https://github.com/software-mansion/enriched-markdown/pull/1023)). An upstream sync that includes one takes upstream's code.

## GPUI bridge

<<<<<<< HEAD
CI does not build native code or run the fork's Robolectric suites. Run `npm run test:android --workspace=@getpaseo/app` for Android changes. Native changes require a client rebuild; JavaScript refresh cannot enable compiled grammars.

Some fork changes are backports. A sync past the upstream version drops them in favour of upstream's code:

| Fork change                                                         | Upstream                                                                                                                                                     | Released in                              |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Android measurements survive parent clones                          | [#924](https://github.com/software-mansion/enriched-markdown/pull/924)                                                                                       | after `1.2.0-nightly-20261019-926ef06f0` |
| Android long-press drag selection keeps parent intercept disallowed | [#1012](https://github.com/software-mansion/enriched-markdown/pull/1012)                                                                                     | `1.2.0`                                  |
| Android nested list items start their text after their own marker   | [#1015](https://github.com/software-mansion/enriched-markdown/pull/1015), [#1023](https://github.com/software-mansion/enriched-markdown/pull/1023) (Android) | `1.2.0`                                  |

## Engine constraints

Built-in LaTeX math is enabled by default, and video is disabled. Task lists and admonitions are enabled, and task checkboxes stay read-only. Source adaptation spaces adjacent empty GFM table delimiters before escaping prose spoiler delimiters and decodes entity text before the engine can discard it. Code spans and fences keep their literal source. Comment HTML is normalized to Markdown before parsing, and details show their summary and body expanded. `<br>` becomes a Markdown hard break, except inside a table, where a newline would end the row. There it becomes U+2028, and `cpp/parser/MD4CParser.cpp` turns U+2028 back into a line break in table cell text, never in code.

### LaTeX math

`components/markdown/math.ts` accepts `$...$`, `$$...$$`, `\(...\)`, `\[...\]`, and closed `math` fences (` ```math ` or `~~~math`). Inline `$...$` requires non-alphanumeric outer boundaries, no inner edge spaces, and no leading currency number or shell prose. Escaped `\[1, 2\]` citations, `$PATH`, regexes, and `latex` or `tex` code fences stay literal. Non-math messages skip scanning with a fast character check and do not trigger an `mdast` parse. Adapted expressions canonicalize to `$...$` or `$$...$$` for `md4c`, escape table pipes inside table rows, and flank adjacent CJK characters with hair spaces.

On web and Electron, `react-native-enriched-markdown` loads KaTeX (`htmlAndMathml` output with `.woff2` fonts) lazily when a document contains a math node. It caches rendered HTML in a 256-entry LRU and skips root-font overrides on `.katex` elements. Selection copy restores `[data-math-source]` to `$...$` or `$$\n...\n$$` without hidden `.katex-mathml` or `annotation` nodes. Chat Find ignores `.katex-mathml`, `annotation`, and `annotation-xml` nodes as well.

On iOS and Android, native views render with RaTeX (`enableMath: true` in `packages/app/package.json`). F-Droid builds (`PASEO_FDROID_BUILD=1`) disable native RaTeX in Gradle and `postinstall.mjs`, falling back to raw LaTeX. On 32-bit `x86` Android devices without `libratex_ffi.so`, the math views catch `Throwable` and render raw LaTeX text.

While streaming, `streaming.ts` keeps open `$$`, `\[`, and `math` fences in the unsealed tail so equations never split across blocks. Incomplete inline and display math stays withheld or literal until its closing delimiter arrives.

Mermaid fences use the existing isolated diagram runtime and fullscreen viewer. Web dispatches them through the library’s code-block override. Native has no block-renderer hook, so the renderer extracts only Mermaid fences and places the existing WebView host between library-rendered segments. This is the only block exception; see [native selection limitations](native-text-selection.md) for diagram grouping and leading inline images. Streaming keeps the last valid diagram visible while the next revision renders.

Code blocks and plain quotes have a copy control in their top trailing corner. Native code blocks use the library's compiled grammars. On native, the code block and quote container views share one control (`HeaderCopyButton` on Android, `ENRMHeaderCopyButton` on iOS). A quote reserves the code block's header band above its body, so the control never covers quote text at any font size. On web, code blocks use `HighlightedCodeBlock` through the library's `renderers.codeBlock` override, and quotes use `WebBlockquote` through `renderers.blockquote`. Both use `BlockCopyButton`. On compact layouts the control is always visible, so web code blocks and quotes reserve a band above their body, as native does. On wide layouts the control usually appears on hover or focus, so they keep a right gutter instead; a band there would leave an empty strip above every block.

A quote copies its body without the `>` markers, with its nested Markdown, and reads the content at the time of the press, so a streaming quote copies what it shows. A nested quote or code block keeps its own control. Web quote copy uses the same two clipboard flavors as selection copy: `text/plain` is unescaped Markdown and `text/html` is rendered from escaped Markdown. A rendered Mermaid diagram copies as its fence because its wrapper carries the fence source. Native quote copy serializes the quote's parsed Markdown, so a workspace image copies as its cached file URL, as native selection copy does; native has no map back to the workspace path. A native Mermaid diagram in a quote renders outside it (see [native selection limitations](native-text-selection.md)), so each quote fragment copies only its own text. Admonitions get no control: web renders them with a separate library renderer. On web an admonition inside a copied quote copies as its `> [!TYPE]` source; the fork marks the box and its generated title for this. Selection copy keeps the text it shows, because the cloned range cannot tell a whole callout from part of one. On native, quotes inside list items get no control, because they render as text spans in the item. Web renders them as blocks, so they get one.

Selection copy has to tell links Paseo recognized in the text (paths, forge references, code spans) from links in the Markdown, so the web link renderer marks the recognized ones. Plain-text paste carries them as the text the reply showed, and rich paste keeps them as links only when they point to an `http` or `https` URL. Authored links and parser autolinks such as a bare `www.example.com` copy as links. The fork also keeps the library's block spacing around the web code block override, preserves web list numbering and link titles, marks pending parses with `aria-busy` so Find waits for rendered text, and carries link syntax through native and web tap events. Web inline code inside a link inherits only the link colour; its code font, size and background stay intact. Keep link variants colour-only: native pills replace text runs and prevent paths from wrapping; Android pills also use the surrounding block’s font size. [Upstream PR #997](https://github.com/software-mansion/enriched-markdown/pull/997) tracks these changes.

The fork also keeps overflowing native horizontal blocks in control of their drags: Android claims parent interception at touch-down and releases it for vertical drags so the chat list can scroll; iOS keeps its scroll recognizer active for outward drags at the leading edge. This prevents compact sidebar pans from taking block scrolling without changing sidebar swipes on prose or non-overflowing blocks. Native changes require a client rebuild.

Newly mounted native Markdown views hand off the layout-thread render directly to the first mount so text paints in the first frame without a blank flash or a second parse on the UI thread. On iOS, `ENRMPreparedRenderStore` (ported from upstream `enriched-markdown` #1139) stores the render prepared during `measureContent` (keyed by props identity, font scale, and layout direction; bounded to 256 entries) and `finalizeUpdates:` consumes it synchronously on first mount, falling back to an inline render when no prepared entry is present. On Android, `PreparedSegmentStore` (keyed by `viewTag` and the full content, style, font-scale, layout-direction, and width signature; bounded to 64 entries) stores the segments built in `MeasurementStore.measureAndCacheSplit`, and `EnrichedMarkdown.commitProps()` consumes them synchronously on first mount, falling back to an inline render on a `MeasurementSizeCache` hit or signature mismatch. Both stores drop entries on consumption and view teardown so no views or spans leak.

Android measurements use a size-only, 512-entry LRU across view unmounts, matching the library’s existing iOS cache. Scrolling back through history can reuse layout sizes without parsing those rows again. Content, layout props and width identify each entry; font-scale changes and native layout invalidation discard affected sizes. The cache retains no views or spans.

While `streaming` is true, `stabilizeStreamingMarkdown` in `components/markdown/streaming.ts` closes unfinished inline constructs (code spans, emphasis, strikethrough, links) and withholds incomplete block prefixes (headings, Setext underlines after paragraphs, list/task markers, empty quotes and admonitions, opening and partial closing code fences, unconfirmed tables, images and HTML tags/comments) before `prepareMarkdownSource` runs. Incomplete links render with link styling through `PENDING_MARKDOWN_LINK` without becoming interactive anchors or opening link actions until their destination closes. Completed text bypasses stabilization and uses the same component and engine as history. Find and scroll-to-message address source message ids; selection-copy understands semantic HTML and the web code component's copy metadata.
=======
- Do not hash re-serialized props. `serde_json` and `folly::toJson` write floats differently, so measure and render would never share a layout.
- Do not lower the cache count limit below the number of views a chat can mount. A resize measures them all in turn.
- After touching the bridge or shadow node, run `desktop/cpp/tests/run-sanitized.sh <address|thread> <rn-gpui cmake build dir>`.
>>>>>>> refs/remotes/upstream/tags/v0.23.0

## Verification

Follow [QA](qa.md) and [mobile testing](mobile-testing.md). Check chat, file preview, plan and pull request content on iOS, Android and web.
