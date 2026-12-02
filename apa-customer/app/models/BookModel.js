// /models/Book.js

export function BookModel(data) {
  return {
    id: data._id || null,
    author: data.author || "Unknown Author",
    title: data.title || "Untitled",
    description: data.description || "",
    summary: data.summary || "",
    cover: data.cover || data.images?.[0] || "/images/apa-logo.png",
    images: Array.isArray(data.images) && data.images.filter(Boolean).length
      ? data.images.filter(Boolean)
      : (data.cover ? [data.cover] : []),
    isbn: data.isbn || "N/A",
    dimensions: data.dimensions || "N/A",
    schoolLevel: data.schoolLevel || "N/A",
    pages: data.pages || "N/A",
    language: data.language || "N/A",
    type: data.type || "N/A",
    price: (data.promo && Number(data.promo) > 0) ? data.promo : (data.price || "0.00"),
    originalPrice: (data.promo && Number(data.promo) > 0) ? data.price : null,
    stock: data.stock || 0,
    isNew: data.isNew || false,
    isBestSeller: data.isBestSeller || false,
    publisher: data.publisher || "Unknown Publisher",
    category: data.category || "Uncategorized",
    pdfExtrait: data.pdfExtrait || null,
    printedFile: data.printedFile || null,
    technicalFile: data.technicalFile || null,
    collection: data.collection || null,
    objectives: data.objectives || null,
  };
}
