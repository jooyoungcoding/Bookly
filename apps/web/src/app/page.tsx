import { DownloadSection } from "@/components/landing/DownloadSection";
import { FaqSection } from "@/components/landing/FaqSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { Footer } from "@/components/landing/Footer";
import { HeroSection } from "@/components/landing/HeroSection";
import { Navbar } from "@/components/landing/Navbar";
import { PricingSection } from "@/components/landing/PricingSection";
import { ReaderAppSection } from "@/components/landing/ReaderAppSection";

export default function Home() {
  return (
    <>
      <Navbar />
      <main id="top">
        <HeroSection />
        <ReaderAppSection />
        <FeaturesSection />
        <PricingSection />
        <DownloadSection />
        <FaqSection />
      </main>
      <Footer />
    </>
  );
}
