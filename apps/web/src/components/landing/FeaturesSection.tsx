const SYNC_DIAGRAM_SPEC = JSON.stringify({
  layout: "sync",
  ground: "dots",
  alt: "Bookly keeps highlights, bookmarks, and page positions synced both ways between Desktop and Android.",
  left: {
    label: "Desktop",
    meta: "Win · Linux",
    rows: [
      { label: "Highlights", meta: "48" },
      { label: "Bookmarks", meta: "12" },
      { label: "Page position", meta: "p. 142" },
    ],
  },
  link: {
    label: "Bookly Sync",
  },
  right: {
    label: "Android",
    meta: "API 29+",
    rows: [
      { label: "Highlights", meta: "48" },
      { label: "Bookmarks", meta: "12" },
      { label: "Page position", meta: "p. 142" },
    ],
  },
});

export function FeaturesSection() {
  return (
    <section className="section g2" id="features" aria-labelledby="features-h">
      <div className="wrap">
        <div className="group">
          <div className="section-head">
            <h2 id="features-h">
              Built for EPUB and PDF reading.{" "}
              <span className="muted">
                Local files, annotations, and cross-device sync.
              </span>
            </h2>
          </div>

          <div className="grid">
            {/* Card 1: Dual-Mode PDF & Focus controls */}
            <article className="card card--row card--open m-nolift span-6">
              <h3>Switch between original PDF and reflow</h3>
              <p>
                Keep fixed PDF layouts intact on desktop, or reflow text with
                warm paper themes and Focus Mode on smaller screens.
              </p>
              <div
                className="panel"
                data-fx="grain-gradient"
                data-fx-seed="21"
                data-fx-palette='{"bg":"#d9ccb7","surface":"#e9e0d2","ink":"#2a2622","accent":"#a8794a"}'
                data-fx-params='{"speed":0,"grainMotion":0,"calmY":0.95}'
              >
                <div className="stage stage--fade-b">
                  <div
                    className="at-rise fit to-edge"
                    style={
                      {
                        "--fit-max": "360px",
                        "--ax": "max(24px, 50% - 180px)",
                        "--ay": "36px",
                        "--ay-sm": "16px",
                      } as React.CSSProperties
                    }
                    data-ui-loop=""
                  >
                    <div className="ui ui-panel ui-toggles" data-ui="toggles">
                      <div className="ui-head">
                        <svg
                          className="ui-icon ui-toggles__ico"
                          viewBox="0 0 16 16"
                          aria-hidden="true"
                        >
                          <path d="M2.5 3.5h4.5a2 2 0 0 1 2 2v7.5a1.5 1.5 0 0 0-1.5-1.5h-5z" />
                          <path d="M13.5 3.5H9a2 2 0 0 0-2 2v7.5a1.5 1.5 0 0 1 1.5-1.5h5z" />
                        </svg>
                        <div className="ui-title">Reader controls</div>
                        <span className="ui-spacer" />
                        <div className="ui-meta" data-tg-count="">
                          4 of 5 on
                        </div>
                      </div>
                      <ul className="ui-toggles__list">
                        <li className="ui-tg">
                          <span className="ui-tg__text">
                            <span className="ui-tg__label">
                              Original PDF view
                            </span>
                            <span className="ui-tg__sub">
                              Preserve page numbers and diagrams
                            </span>
                          </span>
                          <button
                            className="ui-switch is-on"
                            type="button"
                            role="switch"
                            aria-checked="true"
                            aria-label="Original PDF view"
                          >
                            <i />
                          </button>
                        </li>
                        <li className="ui-tg">
                          <span className="ui-tg__text">
                            <span className="ui-tg__label">
                              Warm paper theme
                            </span>
                            <span className="ui-tg__sub">
                              Parchment ground #f5e5cc
                            </span>
                          </span>
                          <button
                            className="ui-switch is-on"
                            type="button"
                            role="switch"
                            aria-checked="true"
                            aria-label="Warm paper theme"
                          >
                            <i />
                          </button>
                        </li>
                        <li className="ui-tg">
                          <span className="ui-tg__text">
                            <span className="ui-tg__label">PDF reflow</span>
                            <span className="ui-tg__sub">
                              Wrap text to match screen width
                            </span>
                          </span>
                          <button
                            className="ui-switch"
                            type="button"
                            role="switch"
                            aria-checked="false"
                            aria-label="PDF reflow"
                          >
                            <i />
                          </button>
                        </li>
                        <li className="ui-tg">
                          <span className="ui-tg__text">
                            <span className="ui-tg__label">Focus mode</span>
                            <span className="ui-tg__sub">
                              Hide toolbars while reading
                            </span>
                          </span>
                          <button
                            className="ui-switch is-on"
                            type="button"
                            role="switch"
                            aria-checked="true"
                            aria-label="Focus mode"
                          >
                            <i />
                          </button>
                        </li>
                        <li className="ui-tg">
                          <span className="ui-tg__text">
                            <span className="ui-tg__label">
                              Inline translation
                            </span>
                            <span className="ui-tg__sub">
                              Translate selected words in place
                            </span>
                          </span>
                          <button
                            className="ui-switch is-on"
                            type="button"
                            role="switch"
                            aria-checked="true"
                            aria-label="Inline translation"
                          >
                            <i />
                          </button>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            {/* Card 2: Search highlights and notes */}
            <article className="card card--row card--open m-nolift span-6">
              <h3>Search books, highlights, and margin notes</h3>
              <p>
                Find any saved passage, book title, or note across your entire
                local library from one dedicated Notes view.
              </p>
              <div
                className="panel"
                data-fx="grain-gradient"
                data-fx-seed="34"
                data-fx-palette='{"bg":"#c6d3df","surface":"#d6e0e9","ink":"#25303a","accent":"#3f6a92"}'
                data-fx-params='{"speed":0,"grainMotion":0,"calmY":0.95}'
              >
                <div className="stage stage--fade-b">
                  <div
                    className="at-rise fit to-edge"
                    style={
                      {
                        "--fit-max": "380px",
                        "--ax": "max(24px, 50% - 190px)",
                        "--ay": "42px",
                        "--ay-sm": "16px",
                      } as React.CSSProperties
                    }
                  >
                    <div className="ui ui-panel ui-search" data-ui="search">
                      <div className="ui-search__field">
                        <svg
                          className="ui-icon"
                          viewBox="0 0 16 16"
                          aria-hidden="true"
                        >
                          <circle cx="7" cy="7" r="4.5" />
                          <path d="m10.5 10.5 3 3" />
                        </svg>
                        <span className="ui-search__q">
                          <span data-search-q="">warm paper</span>
                          <i className="ui-search__caret" />
                        </span>
                        <kbd className="ui-search__kbd">Ctrl K</kbd>
                      </div>
                      <div className="ui-search__group">
                        Highlights &amp; Notes
                      </div>
                      <ul className="ui-search__list" data-search-list="">
                        <li className="ui-search__row is-sel">
                          <span className="ui-search__ico">
                            <svg className="ui-icon" viewBox="0 0 16 16">
                              <path d="M4 2.5h5l3 3v8H4z" />
                              <path d="M9 2.5v3h3" />
                            </svg>
                          </span>
                          <span className="ui-search__t">
                            Grid Systems · <b>warm paper</b> note
                          </span>
                          <span className="ui-search__m">p. 142</span>
                        </li>
                        <li className="ui-search__row">
                          <span className="ui-search__ico">
                            <svg className="ui-icon" viewBox="0 0 16 16">
                              <path d="M4 2.5h5l3 3v8H4z" />
                              <path d="M9 2.5v3h3" />
                            </svg>
                          </span>
                          <span className="ui-search__t">
                            Bookbinding · <b>paper</b> grain guide
                          </span>
                          <span className="ui-search__m">EPUB</span>
                        </li>
                        <li className="ui-search__row">
                          <span className="ui-search__ico">
                            <svg className="ui-icon" viewBox="0 0 16 16">
                              <path d="M4 2.5h5l3 3v8H4z" />
                              <path d="M9 2.5v3h3" />
                            </svg>
                          </span>
                          <span className="ui-search__t">
                            Exported notes · <b>chapter-7.md</b>
                          </span>
                          <span className="ui-search__m">MD</span>
                        </li>
                      </ul>
                      <div className="ui-search__foot">
                        <span>
                          <kbd>&uarr;</kbd>
                          <kbd>&darr;</kbd> to move
                        </span>
                        <span>
                          <kbd>Enter</kbd> to jump
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>

        {/* Row 2 of features-2x2 */}
        <div className="grid">
          {/* Card 3: Import files, folders, URLs */}
          <article className="card card--row card--open m-nolift span-6">
            <h3>Import EPUB and PDF files, folders, or URLs</h3>
            <p>
              Drop EPUB and PDF files straight into Bookly. Covers, author
              metadata, and chapter tables load offline without DRM lock-in.
            </p>
            <div
              className="panel"
              data-fx="grain-gradient"
              data-fx-seed="52"
              data-fx-palette='{"bg":"#cdd6c6","surface":"#dce3d6","ink":"#262d24","accent":"#6c8e63"}'
              data-fx-params='{"speed":0,"grainMotion":0,"calmY":0.95}'
            >
              <div className="stage stage--fade-r">
                <div
                  className="at-corner wide"
                  style={
                    {
                      "--ax": "24px",
                      "--ay": "20px",
                      "--w": "540px",
                    } as React.CSSProperties
                  }
                >
                  <div
                    className="ui ui-files"
                    data-ui="files"
                    data-reading="Importing {n} of {total}"
                  >
                    <div className="ui-files__status">
                      <span className="ui-dot" />
                      <span data-files-status="">6 books imported</span>
                    </div>
                    <ul className="ui-files__grid">
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg
                            className="ui-file__glyph"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5" />
                          </svg>
                        </span>
                        <span className="ui-file__name">Grid Systems.epub</span>
                        <span className="ui-file__kind">EPUB</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="m4.5 8.2 2.3 2.3 4.7-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg
                            className="ui-file__glyph"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h4" />
                          </svg>
                        </span>
                        <span className="ui-file__name">
                          Unix Architecture.pdf
                        </span>
                        <span className="ui-file__kind">PDF</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="m4.5 8.2 2.3 2.3 4.7-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg
                            className="ui-file__glyph"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5" />
                          </svg>
                        </span>
                        <span className="ui-file__name">Bookbinding.epub</span>
                        <span className="ui-file__kind">EPUB</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="m4.5 8.2 2.3 2.3 4.7-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg
                            className="ui-file__glyph"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h4" />
                          </svg>
                        </span>
                        <span className="ui-file__name">
                          Distributed Storage.pdf
                        </span>
                        <span className="ui-file__kind">PDF</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="m4.5 8.2 2.3 2.3 4.7-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <img src="/assets/ui/icons/md.svg" alt="" />
                        </span>
                        <span className="ui-file__name">
                          chapter-7-notes.md
                        </span>
                        <span className="ui-file__kind">Markdown</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="m4.5 8.2 2.3 2.3 4.7-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </li>
                      <li className="ui-file is-done">
                        <span className="ui-file__icon">
                          <svg
                            className="ui-file__glyph"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M6.25 2.75h8L18.75 7.25v14H6.25z" />
                            <path d="M14 2.75v4.75h4.75M9 12.5h6.5M9 15.5h6.5" />
                          </svg>
                        </span>
                        <span className="ui-file__name">
                          Editorial Grids.pdf
                        </span>
                        <span className="ui-file__kind">PDF</span>
                        <span className="ui-file__bar">
                          <i />
                        </span>
                        <span className="ui-file__check">
                          <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path
                              d="m4.5 8.2 2.3 2.3 4.7-5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* Card 4: Cross-device sync diagram */}
          <article className="card card--row card--open m-nolift span-6">
            <h3>Sync progress between desktop and Android</h3>
            <p>
              Start a chapter on Windows or Linux and continue on Android with
              bookmarks, highlights, and notes updated.
            </p>
            <div className="panel">
              <div
                className="dg"
                data-diagram={SYNC_DIAGRAM_SPEC}
                style={{ "--dg-w": "2px" } as React.CSSProperties}
                suppressHydrationWarning
              />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
