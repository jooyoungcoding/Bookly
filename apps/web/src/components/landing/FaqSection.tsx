const FAQ_ITEMS = [
  {
    q: "Which book formats does Bookly open?",
    a: "Bookly opens DRM-free EPUB and PDF files. Import single files, folders, or paste a direct file URL.",
  },
  {
    q: "Do I need an account to read my books?",
    a: "No. The free Reader plan stores books, bookmarks, highlights, and margin notes locally and works offline.",
  },
  {
    q: "How does dual-mode PDF viewing work?",
    a: "Original PDF View keeps page numbers, diagrams, and columns intact. Switch to PDF Reflow on smaller screens.",
  },
  {
    q: "Which platforms stay in sync with Bookly Pro?",
    a: "Bookly Pro syncs your library, reading position, bookmarks, highlights, and margin notes across Windows, Linux, and Android.",
  },
  {
    q: "What happens to my notes if I cancel Bookly Pro?",
    a: "Local books, highlights, and margin notes stay on your devices. Export annotations to Markdown or JSON anytime.",
  },
];

export function FaqSection() {
  return (
    <section className="section" id="faq" aria-labelledby="faq-h">
      <div className="wrap">
        <div className="grid">
          <div className="span-5 stack-4">
            <h2 id="faq-h">Questions</h2>
            <p>Formats, offline storage, PDF reflow, sync, and plans.</p>
            <p>
              <a className="link" href="#download">
                Check platform installers
              </a>
            </p>
            <div className="panel" data-visual="">
              <div className="stage">
                <div
                  className="at-center"
                  style={{ display: "flex", alignItems: "center", gap: "16px" }}
                >
                  <img
                    src="/bookly-icon.svg"
                    alt="Bookly app icon"
                    width={56}
                    height={56}
                    style={{ borderRadius: "12px", display: "block" }}
                  />
                  <div>
                    <p
                      style={{
                        margin: 0,
                        fontWeight: 500,
                        color: "var(--ink)",
                      }}
                    >
                      Bookly v1.0.0
                    </p>
                    <p
                      className="t-small"
                      style={{ margin: 0, color: "var(--ink)" }}
                    >
                      EPUB · PDF · Markdown export
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="faq span-6 start-7">
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="faq__item">
                <h3>{item.q}</h3>
                <p>{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
