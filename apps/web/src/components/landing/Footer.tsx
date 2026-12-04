export function Footer() {
  return (
    <footer
      className="footer closing footer--statement"
      id="contact"
      aria-labelledby="close-h"
    >
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <h2 id="close-h">Download Bookly for desktop and Android</h2>
            <p className="t-small muted">
              Free local EPUB and PDF library. No account needed.
            </p>
          </div>
          <a
            className="btn btn--primary btn--xl btn--wide"
            href="#download"
          >
            Download Bookly
            <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
              <path className="m-arrow__stem" d="M1 6h8" />
              <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
            </svg>
          </a>
        </div>

        <div className="closing__links">
          <div className="grid">
            <div className="span-6 stack-4">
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
              <p className="footer__lede">
                EPUB and PDF reader for desktop and Android.
              </p>
            </div>
            <div className="span-3 start-7 footer__col">
              <h3>Reader</h3>
              <ul>
                <li>
                  <a href="#reader">App window</a>
                </li>
                <li>
                  <a href="#features">Features</a>
                </li>
                <li>
                  <a href="#pricing">Pricing</a>
                </li>
              </ul>
            </div>
            <div className="span-3 footer__col">
              <h3>Get Bookly</h3>
              <ul>
                <li>
                  <a href="#download">Download</a>
                </li>
                <li>
                  <a href="#faq">Questions</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer__legal">
            <span>&copy; 2026 Bookly</span>
            <div className="socials" />
          </div>
        </div>
      </div>
    </footer>
  );
}
