interface Plan {
  name: string;
  tagline: string;
  price: string;
  unit: string;
  ctaLabel: string;
  featured?: boolean;
  features: string[];
}

const PLANS: Plan[] = [
  {
    name: "Reader",
    tagline: "For a local, offline EPUB and PDF library on every device.",
    price: "$0",
    unit: "Free forever",
    ctaLabel: "Get Reader",
    features: [
      "Unlimited local EPUB and PDF books",
      "Original PDF view and PDF reflow",
      "Highlights, margin notes, and bookmarks",
      "Focus mode and warm paper themes",
      "Windows, Linux, and Android",
    ],
  },
  {
    name: "Bookly Pro",
    tagline: "For readers syncing books, highlights, and translations.",
    price: "$4.99",
    unit: "/ month",
    ctaLabel: "Start Bookly Pro",
    featured: true,
    features: [
      "Everything in Reader",
      "Cloud sync across desktop and Android",
      "Inline word and passage translation",
      "Export highlights and notes to Markdown and JSON",
      "Priority updates and early feature access",
    ],
  },
  {
    name: "Lifetime",
    tagline: "Pay once and keep Bookly Pro with no recurring charges.",
    price: "$79",
    unit: "one-time",
    ctaLabel: "Buy Lifetime",
    features: [
      "All Bookly Pro features included",
      "Lifetime updates on desktop and Android",
      "Cloud sync and inline translation",
      "Export highlights and notes to Markdown and JSON",
      "Direct support from the makers",
    ],
  },
];

export function PricingSection() {
  return (
    <section className="section" id="pricing" aria-labelledby="pricing-h">
      <div className="wrap">
        <div className="section-head">
          <h2 id="pricing-h">Pricing</h2>
          <p>
            Start reading locally for free. Upgrade when you want cloud sync and
            inline translation.
          </p>
        </div>

        <div className="grid">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={`card card--plan span-4${
                plan.featured ? " is-featured" : ""
              }`}
            >
              <div className="plan-head">
                <h3>{plan.name}</h3>
                {plan.featured && <span className="badge">Most popular</span>}
              </div>
              <p>{plan.tagline}</p>
              <p className="price">
                <span>{plan.price}</span>{" "}
                <small className="t-small muted">{plan.unit}</small>
              </p>
              <a className="btn btn--secondary" href="#download">
                {plan.ctaLabel}
              </a>
              <ul className="checks">
                {plan.features.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
