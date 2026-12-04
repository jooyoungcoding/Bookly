const PRINCIPLES = [
  {
    number: "01",
    title: "Warmth over glare",
    description:
      "Most screens feel sterile. We designed Bookly around warm parchment tones and crisp ink contrast so evening chapters feel effortless.",
  },
  {
    number: "02",
    title: "Your books belong to you",
    description:
      "No locked-in storefronts or expiring DRM. Import your own EPUB and PDF files and read them offline whenever you like.",
  },
  {
    number: "03",
    title: "Built for deep focus",
    description:
      "Every button earns its place. No feeds, no streaks nagging you—just a quiet space for long-form thinking and margin notes.",
  },
];

const STATS = [
  { value: "4", label: "Platforms supported" },
  { value: "100%", label: "Offline-first library" },
  { value: "0", label: "Ads or trackers" },
];

export function AboutSection() {
  return (
    <section
      id="about"
      className="scroll-mt-20 bg-[#f5e5cc] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left Story */}
          <div className="lg:col-span-5">
            <p className="text-xs font-bold tracking-widest text-[#f56565] uppercase">
              About Us
            </p>
            <h2 className="font-editorial mt-2 text-3xl font-bold tracking-tight text-black sm:text-4xl">
              Crafted by readers who missed the quiet of paper.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-black/75">
              Bookly began as a personal tool to read technical PDFs and weekend
              novels across desktop and mobile without squinting at harsh white
              screens or losing highlights in scattered apps.
            </p>
            <p className="mt-4 text-base leading-relaxed text-black/75">
              Today, our goal remains the same: build a fast, respectful,
              warm-paper reading sanctuary that honors both the author&apos;s
              typography and your attention.
            </p>

            {/* Compact Metrics */}
            <div className="mt-8 grid grid-cols-3 gap-4 pt-4">
              {STATS.map((stat) => (
                <div key={stat.label}>
                  <p className="font-editorial text-2xl font-bold text-black sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-black/60">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Principles */}
          <div className="space-y-4 lg:col-span-7">
            {PRINCIPLES.map((item) => (
              <div
                key={item.number}
                className="flex gap-5 rounded-2xl bg-[#fbf3e6] p-6"
              >
                <span className="font-editorial text-2xl font-bold text-[#f56565]">
                  {item.number}
                </span>
                <div>
                  <h3 className="text-lg font-bold text-black">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-black/70">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
