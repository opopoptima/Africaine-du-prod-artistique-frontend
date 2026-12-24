
"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "../components/ui/button";
import { IoEyeOutline, IoCartOutline } from "react-icons/io5";
import { useCart } from "../context/CartContext";

export default function CardBoutique({ article }) {
  const router = useRouter();
  const { addToCart, setIsCartOpen } = useCart();

  const handleVoirPlus = (e) => {
    if (e) e.stopPropagation();
    if (!article) return;
    router.push(`/boutique/${article.id}`);
  };

  const handleCommander = (e) => {
    if (e) e.stopPropagation();
    if (!article) return;
    addToCart(article, 1);
    setIsCartOpen(true);
  };

  const handleCardKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleVoirPlus();
    }
  };

  // Fallbacks if article is undefined
  const coverSrc = article?.cover || article?.images?.[0] || "/images/apa-logo.png";
  const title = article?.title || "Sans titre";
  const description = article?.description || article?.summary || "";
  const stock = article?.stock ?? 0;
  const isOutOfStock = stock <= 0;


  if (!article) {
    // Optional: render a placeholder card if article is undefined
    return (
      <div className="bg-white rounded-xl shadow-md w-full max-w-xl mx-auto p-4 text-center text-gray-500">
        Article non disponible
      </div>
    );
  }

  return (
    <div
      onClick={handleVoirPlus}
      onKeyDown={handleCardKeyDown}
      role="link"
      tabIndex={0}
      className="@container bg-white rounded-xl shadow-md hover:shadow-lg transition-all duration-300 w-full max-w-xl min-w-0 mx-auto cursor-pointer"
    >
      <div className="flex flex-col @sm:flex-row gap-5 p-4 md:p-5 items-center @sm:items-stretch">
        <div className="relative aspect-2/3 w-48 @sm:w-36 @md:w-40 rounded-lg overflow-hidden shrink-0 shadow-sm">
          {article?.isBestSeller && (
            <span className="absolute -left-10 top-4 z-10 w-40 -rotate-45 bg-primary-300 py-1 text-center text-xs font-semibold text-white shadow-md">
              Best Seller
            </span>
          )}
          {isOutOfStock && (
            <span className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 text-white text-sm font-bold uppercase tracking-wide">
              Rupture de stock
            </span>
          )}


          <Image
            key={`${article.id}-${coverSrc}`}
            src={coverSrc}
            alt={title}
            fill
            className="object-cover transition-transform duration-500 hover:scale-105"
            sizes="(max-width: 640px) 192px, 180px"
          />
        </div>


        <div className="flex flex-col gap-2 flex-1 min-w-0 w-full">
          <h2 className="text-lg @sm:text-xl @md:text-2xl font-bold text-primary-500 leading-snug">
            {title}
          </h2>

          <p className="text-xs @sm:text-sm text-secondary-700 leading-relaxed line-clamp-3">
            {description}
          </p>

          <div className="flex flex-row gap-2 mt-auto flex-wrap">
            <Button
              size="sm"
              variant="outline"
              className="flex-1 border-2 rounded-full border-primary-300 text-primary-300 hover:bg-primary-300 hover:text-white text-sm @md:text-base"
              onClick={handleVoirPlus}
            >
              <IoEyeOutline className="w-4 h-4 mr-1" />
              Voir Plus
            </Button>

            <Button
              size="sm"
              disabled={isOutOfStock}
              className={`flex-1 rounded-full text-sm @md:text-base px-3 py-1
                ${isOutOfStock
                  ? "bg-gray-300 text-gray-600 cursor-not-allowed"
                  : "bg-primary-300 text-white hover:bg-primary-500"
                }
              `}
              onClick={!isOutOfStock ? handleCommander : undefined}
            >
              <IoCartOutline className="w-4 h-4 mr-1" />
              {isOutOfStock ? "Indisponible" : "Commander"}
            </Button>

          </div>
        </div>
      </div>
    </div>
  );
}
