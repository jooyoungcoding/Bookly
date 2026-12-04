export function ReaderAppSection() {
  return (
    <section className="section" id="reader" aria-labelledby="reader-h">
      <div className="wrap">
        <div className="grid">
          <div className="span-5">
            <h2 id="reader-h">Your library and open book in one window</h2>
          </div>
          <div className="span-6 start-7 stack-4">
            <p>
              Open a book from Left on Read, keep your exact page and scroll
              position, and anchor margin notes directly beside each highlighted
              passage.
            </p>
            <p>
              <a className="link" href="#features">
                See reader features
              </a>
            </p>
          </div>
        </div>

        <div
          className="ui app fill"
          role="img"
          aria-label="Bookly desktop window showing the personal library list beside an open warm-paper chapter with highlights and a margin note"
          data-ui-pause-host=""
        >
          {/* Left pane: Bookly Library Window */}
          <div className="app__pane app__pane--list">
            <div
              className="ui ui-panel ui-win"
              data-ui="window"
              data-open="Reading"
              data-work="Syncing"
              data-done="Finished"
            >
              <div className="ui-win__bar">
                <span className="ui-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="ui-win__crumb">
                  Bookly <i>/</i> <b>Left on Read</b>
                </span>
                <span className="ui-spacer" />
                <span className="ui-win__search" aria-hidden="true">
                  <svg className="ui-icon" viewBox="0 0 16 16">
                    <circle cx="7" cy="7" r="4.5" />
                    <path d="m10.5 10.5 3 3" />
                  </svg>
                  <span className="ui-win__ph">Search</span>
                  <span className="ui-kbd">/</span>
                </span>
              </div>
              <div className="ui-win__body">
                <nav className="ui-win__side" aria-hidden="true">
                  <span className="ui-win__nav is-on">
                    <svg className="ui-icon" viewBox="0 0 16 16">
                      <path d="M2.5 3.5h4.5a2 2 0 0 1 2 2v7.5a1.5 1.5 0 0 0-1.5-1.5h-5z" />
                      <path d="M13.5 3.5H9a2 2 0 0 0-2 2v7.5a1.5 1.5 0 0 1 1.5-1.5h5z" />
                    </svg>
                    Reading<em>4</em>
                  </span>
                  <span className="ui-win__nav">
                    <svg className="ui-icon" viewBox="0 0 16 16">
                      <path d="M4 2.5h8v11l-4-2.6-4 2.6z" />
                    </svg>
                    Bookmarks<em>12</em>
                  </span>
                  <span className="ui-win__nav">
                    <svg className="ui-icon" viewBox="0 0 16 16">
                      <path d="M3 3.5h10v9H3z" />
                      <path d="M5.5 6.5h5M5.5 9h3.5" />
                    </svg>
                    Notes<em>48</em>
                  </span>
                  <span className="ui-win__nav">
                    <svg className="ui-icon" viewBox="0 0 16 16">
                      <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />
                    </svg>
                    Finished
                  </span>
                  <span className="ui-win__label">Shelves</span>
                  <span className="ui-win__nav">
                    <span className="ui-win__hash">#</span>Design
                  </span>
                  <span className="ui-win__nav">
                    <span className="ui-win__hash">#</span>Systems
                  </span>
                </nav>
                <div className="ui-win__main">
                  <div className="ui-win__cols" aria-hidden="true">
                    <span>Author</span>
                    <span>Book</span>
                    <span>Status</span>
                    <span>Pos</span>
                  </div>
                  <ul className="ui-win__rows">
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="1">
                        JM
                      </span>
                      <span className="ui-win__who">Josef Muller</span>
                      <span className="ui-win__sub">
                        Grid Systems in Print · EPUB
                      </span>
                      <span className="ui-win__st" data-st="">
                        Reading
                      </span>
                      <span className="ui-win__age">65%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="3">
                        BK
                      </span>
                      <span className="ui-win__who">Brian Kernighan</span>
                      <span className="ui-win__sub">
                        Unix Architecture Notes · PDF
                      </span>
                      <span className="ui-win__st" data-st="">
                        Reading
                      </span>
                      <span className="ui-win__age">42%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="4">
                        SH
                      </span>
                      <span className="ui-win__who">Sora Hayashi</span>
                      <span className="ui-win__sub">
                        Practical Bookbinding · EPUB
                      </span>
                      <span className="ui-win__st is-you" data-st="">
                        Bookmarked
                      </span>
                      <span className="ui-win__age">88%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="2">
                        MK
                      </span>
                      <span className="ui-win__who">Martin Kleppmann</span>
                      <span className="ui-win__sub">
                        Distributed Storage · PDF Reflow
                      </span>
                      <span className="ui-win__st" data-st="">
                        Reading
                      </span>
                      <span className="ui-win__age">19%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="5">
                        RB
                      </span>
                      <span className="ui-win__who">Robert Bringhurst</span>
                      <span className="ui-win__sub">
                        Typographic Style · EPUB
                      </span>
                      <span className="ui-win__st is-done" data-st="">
                        Finished
                      </span>
                      <span className="ui-win__age">100%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="3">
                        DN
                      </span>
                      <span className="ui-win__who">Don Norman</span>
                      <span className="ui-win__sub">
                        Everyday Things · EPUB
                      </span>
                      <span className="ui-win__st is-done" data-st="">
                        Finished
                      </span>
                      <span className="ui-win__age">100%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="1">
                        ET
                      </span>
                      <span className="ui-win__who">Edward Tufte</span>
                      <span className="ui-win__sub">
                        Visual Display of Data · PDF
                      </span>
                      <span className="ui-win__st" data-st="">
                        Reading
                      </span>
                      <span className="ui-win__age">54%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="4">
                        CL
                      </span>
                      <span className="ui-win__who">Clara Lindholm</span>
                      <span className="ui-win__sub">
                        Nordic Editorial Grids · PDF
                      </span>
                      <span className="ui-win__st is-done" data-st="">
                        Finished
                      </span>
                      <span className="ui-win__age">100%</span>
                    </li>
                    <li className="ui-win__row" data-row="">
                      <span className="ui-avatar" data-tone="2">
                        TH
                      </span>
                      <span className="ui-win__who">Tomasz Kowalski</span>
                      <span className="ui-win__sub">
                        Compiler Design Notes · PDF
                      </span>
                      <span className="ui-win__st" data-st="">
                        Reading
                      </span>
                      <span className="ui-win__age">31%</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Right pane: Open Warm-Paper Chapter + Margin Note */}
          <div className="app__pane app__pane--open" data-ui-loop="">
            <div className="ui ui-doc" data-ui="doc">
              <article className="ui-doc__page">
                <div className="ui-doc__label">
                  Grid Systems in Print · Chapter 7 · Page 142 of 218
                </div>
                <div className="ui-doc__title">7. Margins and measure</div>
                <div className="ui-doc__text">
                  A comfortable reading line holds between{" "}
                  <mark className="ui-doc__mark is-on">
                    55 and 70 characters
                  </mark>{" "}
                  across the page. Wider lines force the eye to hunt back to the
                  left edge and slow down long chapters.
                </div>
                <div className="ui-doc__text">
                  On digital displays, pure white backgrounds reflect too much
                  light in evening rooms.{" "}
                  <mark
                    className="ui-doc__mark"
                    data-kind="Bookmark"
                    data-msg="Warm paper #f5e5cc keeps contrast high without harsh glare."
                    data-where="Synced to Android · Chapter 7"
                  >
                    Warm parchment tones reduce glare
                  </mark>{" "}
                  while keeping black ink legible for hours.
                </div>
                <div className="ui-doc__text">
                  When a passage connects to another book in your library,
                  highlight the line and write a short margin note right beside
                  the paragraph.
                </div>
                <div className="ui-doc__text">
                  Switching to Focus Mode hides every toolbar with one tap so
                  only the text block, margins, and your bookmarks remain on
                  screen.
                </div>
                <div className="ui-doc__text">
                  PDF manuals with diagrams stay locked to their original page
                  layout, or switch to reflowed text when you pick up the same
                  chapter on your phone.
                </div>
              </article>
              <aside className="ui-doc__note ui-panel is-on" aria-live="polite">
                <div className="ui-doc__kind">
                  <span className="ui-doc__dot" />
                  <span data-doc-kind="">Margin note</span>
                </div>
                <div className="ui-doc__msg" data-doc-msg="">
                  Keep default line measure around 62ch in Focus Mode.
                </div>
                <div className="ui-doc__where" data-doc-where="">
                  Grid Systems in Print · p. 142
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
