export function HeroSection() {
  return (
    <section className="hero hero--triptych" data-enter="" aria-labelledby="hero-h">
      <div className="wrap">
        <div className="hero-text grid hero__grid">
          <div className="span-3">
            <h1 id="hero-h">EPUB &amp; PDF reader for 3 platforms</h1>
            <p className="hero__lead">
              Read local files on warm paper with highlights, margin notes, and
              PDF reflow. Free on Windows, Linux, and Android.
            </p>
          </div>

          <div
            className="ly-collage span-6 start-4"
            role="img"
            aria-label="Bookly reader pages on warm paper, margin notes, theme swatches, Android view, and Left on Read shelf"
          >
            {/* Set 1: Warm-paper chapter page + Margin note + Theme swatches */}
            <div className="ly-collage__set is-on">
              <div
                className="ly-piece bk-page"
                style={{ left: "4%", top: "6%", width: "54%", height: "72%" }}
              >
                <div className="bk-page__head">
                  <span>Chapter 7 · p. 142</span>
                  <span className="bk-page__ribbon" aria-hidden="true" />
                </div>
                <h4>Grid Systems in Print</h4>
                <p>
                  Margins separate the text block from the edge of the sheet so
                  the eye returns to the next line without losing its place.
                </p>
                <p>
                  <mark>Warm parchment tone cuts evening screen glare</mark>{" "}
                  while keeping crisp contrast on long technical chapters.
                </p>
              </div>
              <div
                className="ly-piece bk-note"
                style={{ left: "50%", top: "10%", width: "46%" }}
              >
                <div className="bk-note__meta">
                  <span>Margin note</span>
                  <span>p. 142</span>
                </div>
                <p>
                  Compare this column ratio with our PDF reflow width on Android
                  screens.
                </p>
              </div>
              <div
                className="ly-piece bk-swatch bk-clear-br"
                style={{ left: "46%", top: "58%", width: "50%", height: "38%" }}
              >
                <span>Paper theme</span>
                <div className="bk-swatch__dots">
                  <i className="on" style={{ background: "#f5e5cc" }} />
                  <i
                    style={{
                      background: "#ffffff",
                      boxShadow: "inset 0 0 0 1px #d6d0c6",
                    }}
                  />
                  <i style={{ background: "#1a1612" }} />
                </div>
                <div className="bk-swatch__row">
                  <span>17 px</span>
                  <span>1.65 line</span>
                </div>
              </div>
            </div>

            {/* Set 2: Left on Read shelf + Android phone reader */}
            <div className="ly-collage__set" aria-hidden="true">
              <div
                className="ly-piece bk-shelf"
                style={{ left: "4%", top: "6%", width: "54%", height: "76%" }}
              >
                <span className="bk-shelf__title">Left on Read</span>
                <div className="bk-shelf__row">
                  <b>Grid Systems in Print</b>
                  <span className="bk-shelf__pct">65%</span>
                  <small>EPUB · 14 highlights</small>
                </div>
                <div className="bk-shelf__row">
                  <b>Unix Architecture Notes</b>
                  <span className="bk-shelf__pct">42%</span>
                  <small>PDF Original · p. 84</small>
                </div>
                <div className="bk-shelf__row">
                  <b>Practical Bookbinding</b>
                  <span className="bk-shelf__pct">88%</span>
                  <small>EPUB · 6 notes</small>
                </div>
                <div className="bk-shelf__row">
                  <b>Distributed Storage</b>
                  <span className="bk-shelf__pct">19%</span>
                  <small>PDF Reflow · p. 31</small>
                </div>
              </div>
              <div
                className="ly-piece bk-phone"
                style={{ left: "62%", top: "32%", width: "34%", height: "64%" }}
              >
                <div className="bk-phone__bar">
                  <span>Android</span>
                  <span>65%</span>
                </div>
                <strong>Chapter 7</strong>
                <p>
                  Bookmarks and highlights stay in sync with your desktop
                  library.
                </p>
              </div>
              <div
                className="ly-piece bk-note"
                style={{ left: "44%", top: "12%", width: "44%" }}
              >
                <div className="bk-note__meta">
                  <span>Position synced</span>
                  <span>Desktop → Android</span>
                </div>
                <p>Resumed at Chapter 7, page 142.</p>
              </div>
            </div>

            {/* Set 3: Dual-mode PDF + Export note */}
            <div className="ly-collage__set" aria-hidden="true">
              <div
                className="ly-piece bk-page"
                style={{ left: "4%", top: "8%", width: "56%", height: "70%" }}
              >
                <div className="bk-page__head">
                  <span>PDF · Original layout</span>
                  <span>p. 84 / 198</span>
                </div>
                <h4>Memory Page Tables</h4>
                <p>
                  Keep diagrams, footnotes, and two-column academic pages intact
                  at full vector sharpness.
                </p>
                <p>
                  <mark>Switch to PDF Reflow</mark> whenever you move from a
                  27-inch monitor to a phone.
                </p>
              </div>
              <div
                className="ly-piece bk-shelf bk-clear-br"
                style={{ left: "46%", top: "54%", width: "50%", height: "42%" }}
              >
                <span className="bk-shelf__title">Exports</span>
                <div className="bk-shelf__row">
                  <b>chapter-7-notes.md</b>
                  <span className="bk-shelf__pct">Markdown</span>
                </div>
                <div className="bk-shelf__row">
                  <b>library-highlights.json</b>
                  <span className="bk-shelf__pct">JSON</span>
                </div>
              </div>
              <div
                className="ly-piece bk-note"
                style={{ left: "52%", top: "14%", width: "44%" }}
              >
                <div className="bk-note__meta">
                  <span>Inline translation</span>
                  <span>EN → VI</span>
                </div>
                <p>
                  Select any unfamiliar phrase to read a translation without
                  leaving the page.
                </p>
              </div>
            </div>
          </div>

          <div className="span-3 start-10 hero__cta">
            <a className="btn btn--primary" href="#download">
              Download Bookly
              <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
                <path className="m-arrow__stem" d="M1 6h8" />
                <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
