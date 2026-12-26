import Image from "next/image";

export default function HeroGeneral({ title, showLogo = true }) {
  return (
    <section className="relative h-[150px] md:h-[180px] overflow-hidden flex items-center">
      
      {/* Background Image with Opacity */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/heroSection/heroSectionImageBackground.png"
          alt="Hero Background"
          fill
          sizes="100vw"
          unoptimized
          className="object-cover opacity-30"
          priority
          quality={90}
        />
      </div>

      {/* Gradient Overlay: 70% white, 30% purple - Même que HeroSection */}
      <div className="absolute inset-0 z-[1] bg-gradient-to-r from-white/70 via-white/0 to-[var(--color-primary-300)]/50" />

      {/* CONTENT */}
      <div className="relative z-10 container mx-12 md:mx-20 px-6 flex items-center justify-between w-full">

        {/* Title avec la couleur correcte */}
        <h1 className="text-3xl  md:text-5xl font-extrabold text-[var(--color-primary-500)]">
          {title}
        </h1>

        {/* Logo PLUS GRAND */}
        {showLogo && (
          <div className="relative w-24 h-24 md:w-28 md:h-28 lg:w-32 lg:h-32">
            <Image
              src="/images/apa-logo.png"
              alt="Logo"
              fill
              sizes="(max-width: 768px) 96px, (max-width: 1024px) 112px, 128px"
              className="object-contain"
              priority
            />
          </div>
        )}
      </div>
    </section>
  );
}