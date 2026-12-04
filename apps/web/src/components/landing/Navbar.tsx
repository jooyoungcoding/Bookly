export function Navbar() {
  return (
    <header className="nav nav--centre">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          Skip to content
        </a>
        <a className="nav__logo" href="#top">
          <img
            src="/bookly-icon.svg"
            alt=""
            width={28}
            height={28}
            className="nav__logo-img"
            aria-hidden="true"
          />
          Bookly
        </a>
        <nav className="nav__links" aria-label="Main">
          <div className="nav__item">
            <a className="nav__link" href="#reader">
              Reader{" "}
              <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d="M3 4.5l3 3 3-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-3">
                  <p className="t-label">Reading</p>
                  <a href="#reader">
                    App window
                    <span>Library list beside the open page</span>
                  </a>
                  <a href="#features">
                    PDF and EPUB
                    <span>Original layout or text reflow</span>
                  </a>
                </div>
                <div className="menu-col span-3">
                  <p className="t-label">Library</p>
                  <a href="#features">
                    Highlights and notes
                    <span>Margin notes anchored to passages</span>
                  </a>
                  <a href="#download">
                    Desktop and Android
                    <span>Windows, Linux, Android</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#download">
              Download
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#pricing">
              Pricing
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href="#faq">
              Questions
            </a>
          </div>
        </nav>
        <div className="nav__actions">
          <a className="btn btn--primary" href="#download">
            Download Bookly
            <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
              <path className="m-arrow__stem" d="M1 6h8" />
              <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
            </svg>
          </a>
        </div>
        <button
          className="nav__toggle"
          type="button"
          aria-expanded="false"
          aria-label="Menu"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M2 5h14M2 13h14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}
