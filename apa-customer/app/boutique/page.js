"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import CardBoutique from "./CardBoutique";
import SearchBar from "./SearchBar";
import SidebarFilters from "./SidebarFilters";
import Pagination from "./Pagination";
import BottomBanner from "./BottomBanner";
import HeroGeneral from "../components/HeroGeneral";
import { ArticleService } from "../services/articleService";
import { useSearchParams } from "next/navigation";

const MIN_PAGE_SIZE = 6;
const MAX_PAGE_SIZE = 24;
const FALLBACK_PAGE_SIZE = 8;

// Load enough articles to fill the main grid on the current screen.
// On xl screens the grid has 2 columns, so the size is kept even to avoid
// leaving a lone card on the last row.
function computePageSize() {
  if (typeof window === "undefined") return FALLBACK_PAGE_SIZE;

  const width = window.innerWidth;
  const columns = width >= 1280 ? 2 : 1;
  const cardHeight = width >= 1280 ? 290 : 300;
  // Approximate height taken by the header, hero and search bar.
  const availableHeight = Math.max(window.innerHeight - 380, 360);
  // Add one extra row so the page is full and the user can scroll naturally.
  const rows = Math.max(3, Math.ceil(availableHeight / cardHeight) + 1);
  const raw = columns * rows;
  const even = columns === 2 && raw % 2 !== 0 ? raw + 1 : raw;

  return Math.min(MAX_PAGE_SIZE, Math.max(MIN_PAGE_SIZE, even));
}

function BoutiqueContent() {
  const searchParams = useSearchParams();
  const [articles, setArticles] = useState([]);
  const [filters, setFilters] = useState({});
  const [search, setSearch] = useState("");
  const [showNewOnly, setShowNewOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => computePageSize());
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Initialize filters from URL
  useEffect(() => {
    const params = {};
    let nextSearch = "";
    let nextShowNewOnly = false;

    searchParams.forEach((value, key) => {
      if (key === "q") {
        nextSearch = value;
      } else if (key === "isNew") {
        nextShowNewOnly = value === "true";
      } else if (key.endsWith("[]")) {
        const field = key.slice(0, -2);
        if (!Array.isArray(params[field])) params[field] = [];
        params[field].push(value);
      } else if (Object.prototype.hasOwnProperty.call(params, key)) {
        params[key] = Array.isArray(params[key])
          ? [...params[key], value]
          : [params[key], value];
      } else {
        params[key] = value;
      }
    });

    setFilters((prev) =>
      Object.keys(params).length === 0 && Object.keys(prev).length === 0
        ? prev
        : params
    );
    setSearch((prev) => (prev === nextSearch ? prev : nextSearch));
    setShowNewOnly((prev) => (prev === nextShowNewOnly ? prev : nextShowNewOnly));
    setPage(1);
  }, [searchParams]);

  // Keep the page size adapted to the viewport so the main area stays filled.
  useEffect(() => {
    let resizeTimer;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        setPageSize((prev) => {
          const next = computePageSize();
          return prev === next ? prev : next;
        });
      }, 200);
    };

    window.addEventListener("resize", handleResize);
    return () => {
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // A page size change invalidates the current page number.
  useEffect(() => {
    setPage(1);
  }, [pageSize]);

  useEffect(() => {
    let cancelled = false;

    const fetchArticles = async () => {
      setLoading(true);

      const activeFilters = {};
      Object.entries(filters).forEach(([key, value]) => {
        // Only add non-empty filters and exclude "all" defaults
        const isEmptyRange =
          value &&
          typeof value === "object" &&
          !Array.isArray(value) &&
          Object.values(value).every(
            (v) => v === "" || v === null || v === undefined
          );
        const isValidValue = Array.isArray(value)
          ? value.length > 0
          : value && value !== "all" && !isEmptyRange;
        if (isValidValue) {
          activeFilters[key] = value;
        }
      });

      if (showNewOnly) activeFilters.isNew = true;

      try {
        const res = await ArticleService.getAll({
          page,
          limit: pageSize,
          q: search,
          filters: activeFilters,
        });

        if (cancelled) return;

        const metaPages = Math.max(1, Number(res.meta?.pages) || 1);
        const metaPage = Math.min(
          Math.max(1, Number(res.meta?.page) || page),
          metaPages
        );

        setArticles(res.data || []);
        setTotalPages(metaPages);

        // The API clamps out-of-range pages (e.g. after filters shrink the
        // result set). Mirror that clamped page in the UI state.
        if (metaPage !== page) {
          setPage(metaPage);
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Error fetching articles:", err);
        setArticles([]);
        setTotalPages(1);
        if (page !== 1) setPage(1);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchArticles();

    return () => {
      cancelled = true;
    };
  }, [filters, search, page, pageSize, showNewOnly]);

  const visibleArticles = useMemo(() => {
    const list = articles;

    // Safety net for old covers that were overwritten in storage:
    // if a cover is shared by several products, use that product's own gallery image instead.
    const coverCounts = list.reduce((counts, article) => {
      if (article.cover) counts[article.cover] = (counts[article.cover] || 0) + 1;
      return counts;
    }, {});

    return list.map((article) => {
      if (article.cover && coverCounts[article.cover] > 1) {
        const fallbackImage = (article.images || []).find(
          (image) => image && image !== article.cover
        );
        if (fallbackImage) return { ...article, cover: fallbackImage };
      }
      return article;
    });
  }, [articles]);

  return (
    <>
      <HeroGeneral title="Boutique" />

      <div className="flex flex-col md:flex-row min-h-screen container mx-auto px-4 py-8 gap-8">
        <SidebarFilters
          filters={filters}
          onApply={(newFilters) => {
            setFilters(newFilters);
            setPage(1);
            window.scrollTo({ top: 0, left: 0, behavior: "auto" });
          }}
          onReset={() => {
            setFilters({});
            setPage(1);
            window.scrollTo({ top: 0, left: 0, behavior: "auto" });
          }}
        />

        <main className="flex-1 min-w-0 overflow-x-hidden">
          <SearchBar
            placeholder="Rechercher un article..."
            isNewActive={showNewOnly}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            onToggleNew={() => {
              setShowNewOnly((prev) => !prev);
              setPage(1);
            }}
          />

          <div className="mt-8">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
              </div>
            ) : visibleArticles.length === 0 ? (
              <p className="text-center text-gray-500 py-10">Aucun article trouvé</p>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 lg:gap-8">
                {visibleArticles.map((article) => (
                  <CardBoutique key={article.id} article={article} />
                ))}
              </div>
            )}

            <div className="mt-12">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
                }}
              />
            </div>
          </div>
        </main>
      </div>

      <BottomBanner />
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-xl text-primary-500 animate-pulse">Chargement de la boutique...</p>
      </div>
    }>
      <BoutiqueContent />
    </Suspense>
  );
}
