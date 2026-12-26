import { Button } from "../components/ui/button";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-b from-[#f7e8f6] via-[#fbf4fb] to-white">
      {/* Background image (kept responsive and readable behind the text) */}
      <div className="absolute inset-0 -z-10 overflow-hidden bg-[#faf3f8]">
        <Image
          src="/images/heroSection/heroSectionImageBackground.png"
          alt=""
          width={1514}
          height={1039}
          sizes="100vw"
          quality={90}
          priority
          className="h-auto w-full max-w-none opacity-70 lg:h-full lg:object-cover lg:object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/60 via-white/35 to-white/10 lg:bg-gradient-to-r lg:from-white/90 lg:via-white/45 lg:to-white/5" />
      </div>

      <div className="relative mx-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 px-6 py-10 sm:px-10 sm:py-12 md:gap-10 md:px-16 md:py-14 lg:min-h-[700px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10 lg:px-24 lg:py-16 xl:px-32">
        {/* Left Content */}
        <div className="min-w-0">
          {/* Main Heading */}
          <h1 className="text-4xl font-bold leading-[1.12] sm:text-5xl lg:text-6xl xl:text-7xl">
            <span className="text-primary-300">L&apos;Africaine de Prod Artistique</span>
          </h1>

          {/* Description */}
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-secondary-700 sm:mt-5 sm:text-lg md:mt-6 md:text-xl">
            Des livres qui célèbrent l&apos;imagination et accompagnent l&apos;épanouissement de nos petits lecteurs
          </p>

          {/* CTA Button */}
          <div className="mt-6 sm:mt-8">
            <Link href="/boutique" className="inline-flex max-w-full">
              <Button
                size="lg"
                className="h-11 max-w-full bg-[var(--color-secondary-500)] px-5 text-sm text-white shadow-lg transition-all duration-300 hover:scale-105 hover:bg-[#c89410] hover:shadow-xl group sm:px-6 sm:text-base"
              >
                Découvrir notre collection
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Right Content - Circular Hero Image */}
        <div className="flex w-full items-center justify-center lg:justify-end">
          <div className="relative w-full max-w-[300px] sm:max-w-[340px] md:max-w-[380px] lg:max-w-[440px] xl:max-w-[468px]">
            {/*
              The source artwork contains the circle at:
              center = (49.78% width, 47.53% height), radius = 37.56% of its width.
              The image is scaled and offset inside this square so the outer white ring
              lines up exactly with the rounded-full container at every viewport size.
            */}
            <div className="relative aspect-square w-full overflow-hidden rounded-full bg-white shadow-2xl shadow-primary-300/30 ring-1 ring-white/70 animate-fade-up">
              <Image
                src="/images/heroSection/heroSectionImage.png"
                alt="Une enfant lisant un livre illustré"
                width={5763}
                height={4737}
                sizes="(max-width: 640px) 300px, (max-width: 768px) 340px, (max-width: 1024px) 380px, (max-width: 1280px) 440px, 468px"
                priority
                quality={95}
                className="pointer-events-none absolute max-w-none select-none"
                style={{
                  width: "133.14%",
                  height: "auto",
                  left: "-16.27%",
                  top: "-2.03%",
                }}
              />
            </div>

            {/* Small decorative accent */}
            <div className="pointer-events-none absolute -bottom-3 -left-3 w-14 -rotate-6 sm:-bottom-4 sm:-left-5 sm:w-16 md:w-20 lg:-bottom-6 lg:-left-8 lg:w-24">
              <Image
                src="/images/heroSection/image.png"
                alt=""
                width={245}
                height={238}
                sizes="(max-width: 640px) 56px, (max-width: 768px) 64px, (max-width: 1024px) 80px, 96px"
                quality={90}
                className="h-auto w-full object-contain drop-shadow-lg"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
