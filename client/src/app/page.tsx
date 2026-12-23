import { Suspense } from "react";

import { CtaSection } from "@/components/home/cta-section";
import { DepartmentsSection } from "@/components/home/departments-section";
import {
  FeaturedDoctors,
  FeaturedDoctorsSkeleton,
} from "@/components/home/featured-doctors";
import {
  HeroSearchForm,
  HeroSearchWithParams,
  HomeHero,
} from "@/components/home/hero";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { TestimonialSlider } from "@/components/home/testimonial-slider";
import { TrustMetrics } from "@/components/home/trust-metrics";
import { DEFAULT_HOME_FILTERS, type RawSearchParams } from "@/lib/home-doctors";

type HomePageProps = {
  searchParams: Promise<RawSearchParams>;
};

export default function Home({ searchParams }: HomePageProps) {
  return (
    <div className="bg-white">
      <HomeHero
        searchForm={
          <Suspense fallback={<HeroSearchForm filters={DEFAULT_HOME_FILTERS} />}>
            <HeroSearchWithParams searchParams={searchParams} />
          </Suspense>
        }
      />

      <Suspense fallback={<FeaturedDoctorsSkeleton />}>
        <FeaturedDoctors searchParams={searchParams} />
      </Suspense>

      <TrustMetrics />
      <DepartmentsSection />
      <HowItWorksSection />
      <TestimonialSlider />
      <CtaSection />
    </div>
  );
}
