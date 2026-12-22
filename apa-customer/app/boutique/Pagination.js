const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safeCurrentPage = Math.min(
    Math.max(1, Number(currentPage) || 1),
    safeTotalPages
  );

  const buildPages = () => {
    // Show every page when there are only a few pages.
    if (safeTotalPages <= 7) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }

    const pages = [1];
    const left = Math.max(2, safeCurrentPage - 1);
    const right = Math.min(safeTotalPages - 1, safeCurrentPage + 1);

    if (left > 2) {
      pages.push("ellipsis-left");
    }

    for (let page = left; page <= right; page += 1) {
      if (page > 1 && page < safeTotalPages) pages.push(page);
    }

    if (right < safeTotalPages - 1) {
      pages.push("ellipsis-right");
    }

    pages.push(safeTotalPages);
    return pages;
  };

  const pages = buildPages();

  const goToPage = (page) => {
    const nextPage = Math.min(Math.max(1, page), safeTotalPages);
    if (nextPage !== safeCurrentPage) onPageChange?.(nextPage);
  };

  const baseButtonClass =
    "flex h-7 w-7 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full text-xs sm:text-sm transition-colors duration-200";
  const activeButtonClass =
    "bg-primary-300 text-white hover:bg-primary-500";
  const inactiveButtonClass = "text-gray-600 hover:bg-gray-100";
  const arrowClass =
    "h-7 w-7 sm:h-8 sm:w-8 shrink-0 text-gray-500 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <nav
      aria-label="Pagination"
      className="mx-auto flex w-fit max-w-full items-center justify-center gap-0.5 sm:gap-2 rounded-xl bg-white p-1.5 sm:p-2 shadow-md"
    >
      <button
        type="button"
        aria-label="Page précédente"
        onClick={() => goToPage(safeCurrentPage - 1)}
        disabled={safeCurrentPage === 1}
        className={`${arrowClass} mr-0.5 sm:mr-2`}
      >
        &lt;
      </button>

      <ul className="flex items-center gap-0.5 sm:gap-2">
        {pages.map((page) => {
          if (typeof page === "string") {
            const side = page === "ellipsis-left" ? "left" : "right";
            return (
              <li
                key={page}
                aria-hidden="true"
                className="flex h-7 w-5 sm:h-10 sm:w-8 shrink-0 items-center justify-center text-xs sm:text-sm text-gray-400"
              >
                &hellip;
              </li>
            );
          }

          const isActive = page === safeCurrentPage;
          return (
            <li key={page} className="shrink-0">
              <button
                type="button"
                onClick={() => goToPage(page)}
                aria-current={isActive ? "page" : undefined}
                aria-label={`Page ${page}`}
                className={`${baseButtonClass} ${
                  isActive ? activeButtonClass : inactiveButtonClass
                }`}
              >
                {page}
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        aria-label="Page suivante"
        onClick={() => goToPage(safeCurrentPage + 1)}
        disabled={safeCurrentPage === safeTotalPages}
        className={`${arrowClass} ml-0.5 sm:ml-2`}
      >
        &gt;
      </button>
    </nav>
  );
};

export default Pagination;
