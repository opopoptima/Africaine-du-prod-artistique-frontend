"use client";

import { useState, useRef, useEffect } from "react";
import { IoChevronBack, IoChevronForward, IoClose } from "react-icons/io5";
import { FaPlay, FaPause, FaVolumeUp } from "react-icons/fa";
import { FaEye } from "react-icons/fa";

import dynamic from "next/dynamic";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";

// Dynamically import PdfFlipBook to avoid SSR issues
const PdfFlipBook = dynamic(() => import("./PdfFlipBook"), {
  ssr: false,
  loading: () => <div className="text-white">Chargement du PDF...</div>,
});
import { useToast } from "../../context/ToastContext";

export default function CardDetail({ article }) {
  const toast = useToast();
  // Safe destructure with defaults
  const {
    author = "Unknown Author",
    title = "Untitled",
    description = "",
    summary = "",
    cover = "/images/apa-logo.png",
    images: rawImages = [],
    isbn = "N/A",
    dimensions = "N/A",
    schoolLevel = "N/A",
    pages = "N/A",
    language = "N/A",
    type = "N/A",
    price = "0.00",
    originalPrice = null,
    stock = 0,
    objectives = "",
    pdfExtrait = null, // PDF URL
  } = article || {};

  // Ensure images array always has valid URLs and at least the cover
  const cleanedImages = Array.isArray(rawImages) ? rawImages.filter(Boolean) : [];
  // Keep the dedicated cover as the first image in the preview gallery.
  const images = [cover, ...cleanedImages.filter((image) => image !== cover)];
  const speechContent = [description, summary].filter(Boolean).join(". ");

  const specs = [
    { label: "ISBN", value: isbn },
    { label: "Niveau scolaire", value: schoolLevel },
    { label: "Dimensions", value: dimensions },
    { label: "Nombre de pages", value: pages },
  ];

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [zoomPosition, setZoomPosition] = useState({ x: 50, y: 50 });
  const [isZoomed, setIsZoomed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  // Replace the voicesLoaded state + useEffect with this:
  const [voices, setVoices] = useState([]);

  useEffect(() => {
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) setVoices(available);
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    // Retry after 1s for slow browsers (common on mobile / certain VPS setups)
    const retry = setTimeout(loadVoices, 1000);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      clearTimeout(retry);
    };
  }, []);
  const utteranceRef = useRef(null);
  const timerRef = useRef(null);

  // Load voices on mount


  // Estimate duration based on word count (average speaking rate: 150 words/minute)
  useEffect(() => {
    if (speechContent) {
      const wordCount = speechContent.split(/\s+/).length;
      const estimatedDuration = (wordCount / 150) * 60; // in seconds
      setDuration(estimatedDuration);
    }
  }, [speechContent]);

  const speakText = () => {
    if (!speechContent) return;
    window.speechSynthesis.cancel();

    const languageMap = {
      "English": "en-US", "Français": "fr-FR", "French": "fr-FR",
      "Arabe": "ar-SA", "arabe": "ar-SA", "Arabic": "ar-SA",
      "Deutsch": "de-DE", "German": "de-DE",
      "Español": "es-ES", "Spanish": "es-ES",
      "Italiano": "it-IT", "Italian": "it-IT",
      "ar": "ar-SA", "fr": "fr-FR", "en": "en-US",
      "de": "de-DE", "es": "es-ES", "it": "it-IT",
    };

    const speechLang = languageMap[language] || "fr-FR"; // default to French since your app is French

    const utterance = new window.SpeechSynthesisUtterance(speechContent);
    utterance.lang = speechLang;
    utterance.rate = 1;
    utterance.pitch = 1;

    // Find best matching voice from already-loaded list
    const langPrefix = speechLang.split("-")[0];
    const match =
      voices.find(v => v.lang === speechLang) ||
      voices.find(v => v.lang.startsWith(langPrefix)) ||
      null; // let browser pick if nothing matches

    if (match) utterance.voice = match;

    if (speechLang.startsWith("ar")) {
      utterance.rate = 0.9; // Arabic sounds better slightly slower
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setCurrentTime(0);
      timerRef.current = setInterval(() => {
        setCurrentTime(prev => {
          if (prev >= duration) { clearInterval(timerRef.current); return duration; }
          return prev + 0.1;
        });
      }, 100);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setCurrentTime(0);
      if (timerRef.current) clearInterval(timerRef.current);
    };

    utterance.onerror = (e) => {
      setIsSpeaking(false);
      setCurrentTime(0);
      if (timerRef.current) clearInterval(timerRef.current);
      console.error("Speech error:", e.error);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeech = () => {
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setCurrentTime(0);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const nextImage = () =>
    setCurrentImageIndex((prev) => (prev + 1) % images.length);
  const prevImage = () =>
    setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomPosition({ x, y });
    setIsZoomed(true);
  };

  const handleMouseLeave = () => setIsZoomed(false);

  const openModal = () => {
    // Always preview the cover first when the cover is clicked.
    setCurrentImageIndex(0);
    setPdfFailed(false);
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setIsZoomed(false);
    document.body.style.overflow = "unset";
  };


  if (!article) {
    return (
      <div className="bg-white rounded-xl shadow-md w-full max-w-xl mx-auto p-6 text-center text-gray-500">
        Article non disponible
      </div>
    );
  }

  return (
    <>
      <section className="w-full bg-white overflow-hidden my-8">
        <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 lg:gap-12 xl:gap-16 p-4 md:p-5 lg:p-8 items-center">
          {/* Cover photo */}
          <div className="flex flex-col items-center justify-center w-full h-full">
            <div
              className="group relative w-56 md:w-64 lg:w-72 aspect-2/3 max-h-[80vh] overflow-hidden rounded-xl shadow-md border border-primary-300/40 cursor-pointer"
              onClick={openModal}
            >
              {/* Cover image */}
              <img
                src={cover}
                alt={`${title} cover`}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />

              {/* Hover overlay */}
              <div className="absolute inset-0 bg-primary-500/70 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                <div className="flex flex-col items-center gap-2 text-white">
                  <FaEye className="text-2xl" />
                  <span className="text-sm font-semibold tracking-wide uppercase">
                    Aperçus
                  </span>
                </div>
              </div>
            </div>
          </div>


          {/* Details */}
          <div className="space-y-3 lg:space-y-4">
            <div className="space-y-1.5 lg:space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-secondary-500">
                {author}
              </p>
              <h2 className="text-xl md:text-2xl lg:text-3xl font-extrabold text-primary-500">
                {title}
              </h2>
              <div className="flex items-baseline gap-2 lg:gap-3">
                {originalPrice && (
                  <span className="text-secondary-700 line-through text-sm lg:text-base">
                    {originalPrice} dt
                  </span>
                )}
                <span className="text-xl md:text-2xl lg:text-3xl font-black text-primary-100">
                  {price} dt
                </span>
              </div>
            </div>

            <div className="space-y-1.5 lg:space-y-2">
              <h3 className="text-base lg:text-lg font-semibold text-primary-300">
                Présentation
              </h3>
              <p className="text-xs md:text-sm text-secondary-700 leading-relaxed whitespace-pre-wrap">
                {description || "Aucune présentation disponible"}
              </p>

              {summary && (
                <>
                  <h3 className="text-base lg:text-lg font-semibold text-primary-300 pt-1">
                    Résumé
                  </h3>
                  <p className="text-xs md:text-sm text-secondary-700 leading-relaxed whitespace-pre-wrap">
                    {summary}
                  </p>
                </>
              )}

              {/* Compact Audio Player */}
              <div className="inline-flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5 shadow-sm">
                {/* Play/Pause Button */}
                <button
                  type="button"
                  onClick={isSpeaking ? stopSpeech : speakText}
                  className="w-8 h-8 rounded-full bg-purple-600 hover:bg-purple-700 text-white shadow-md transition-all duration-200 flex items-center justify-center shrink-0"
                  aria-label={isSpeaking ? "Arrêter la lecture" : "Écouter le texte"}
                >
                  {isSpeaking ? (
                    <FaPause className="w-3 h-3" />
                  ) : (
                    <FaPlay className="w-3 h-3 ml-0.5" />
                  )}
                </button>

                {/* Waveform */}
                <div className="flex items-center gap-0.5 h-5">
                  {[...Array(15)].map((_, i) => (
                    <div
                      key={i}
                      className={`w-0.5 bg-gray-800 rounded-full transition-all duration-150 ${isSpeaking ? "animate-pulse" : ""
                        }`}
                      style={{
                        height: isSpeaking
                          ? `${Math.random() * 60 + 40}%`
                          : "30%",
                        animationDelay: `${i * 0.05}s`,
                        opacity: isSpeaking ? 0.8 : 0.4,
                      }}
                    />
                  ))}
                </div>

                {/* Time */}
                <span className="text-xs font-medium text-gray-600 min-w-10 text-right">
                  {formatTime(isSpeaking ? currentTime : duration)}
                </span>

                {/* Volume Icon */}
                <FaVolumeUp className="w-4 h-4 text-gray-600 shrink-0" />
              </div>

              <h3 className="text-base lg:text-lg font-semibold text-primary-300">
                Objectifs Pédagogiques
              </h3>
              <p className="text-xs md:text-sm text-secondary-700 leading-relaxed whitespace-pre-wrap">
                {objectives || "Aucun objectif pédagogique renseigné"}
              </p>
            </div>

            {/* --- MOBILE VERSION: vertical specs --- */}
            <div className="bg-white border border-primary-300/40 rounded-lg p-4 flex flex-col gap-3 sm:hidden">
              {specs.map((spec, idx) => (
                <div
                  key={idx}
                  className="flex justify-between items-center border-b last:border-b-0 border-primary-200/40 pb-2"
                >
                  <span className="text-primary-500 font-semibold text-sm">
                    {spec.label}
                  </span>
                  <span className="text-secondary-900 font-medium text-sm">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>

            {/* --- DESKTOP VERSION: table specs --- */}
            <div className="hidden sm:block rounded-lg lg:rounded-xl border border-primary-300/50 overflow-x-auto">
              <table className="w-full min-w-125">
                <thead>
                  <tr className="bg-white">
                    {specs.map((s, idx) => (
                      <th
                        key={idx}
                        className={`px-2 md:px-3 lg:px-4 py-2 lg:py-3 text-center font-bold text-primary-500 text-xs lg:text-sm ${idx < specs.length - 1
                          ? "border-r border-primary-300/30"
                          : ""
                          }`}
                      >
                        {s.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ backgroundColor: "#9B59B633" }}>
                    {specs.map((s, idx) => (
                      <td
                        key={idx}
                        className={`px-2 md:px-3 lg:px-4 py-2 lg:py-3 text-center text-secondary-900 font-medium text-xs lg:text-sm ${idx < specs.length - 1
                          ? "border-r border-primary-300/30"
                          : ""
                          }`}
                      >
                        {s.value}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Modal - PDF Flipbook or Image Zoom */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/95 z-9999 flex items-center justify-center "
          onClick={closeModal}
        >
          {/* Close button - also high z-index */}
          <button
            onClick={closeModal}
            className="absolute  top-24 sm:top-18 right-2 bg-gray-200 hover:bg-white/20 text-black rounded-full p-2 transition-all duration-200 z-999"
          >
            <IoClose className="size-8" />
          </button>

          {pdfExtrait && !pdfFailed ? (
            <PdfFlipBook
              pdfExtrait={pdfExtrait}
              cover={cover}
              title={title}
              author={author}
              onClose={closeModal}
              onError={() => setPdfFailed(true)}
            />
          ) : (
            <>
              {images.length > 1 && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      prevImage();
                    }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-4 transition-all z-9999"
                  >
                    <IoChevronBack className="size-8" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      nextImage();
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/10 hover:bg-white/20 text-white rounded-full p-4 transition-all z-9999"
                  >
                    <IoChevronForward className="size-8" />
                  </button>
                </>
              )}

              <div
                className="relative w-[92vw] h-[92vh] max-w-7xl cursor-zoom-in"
                onClick={(e) => e.stopPropagation()}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
              >
                <div className="relative w-full h-full overflow-hidden rounded-xl shadow-2xl">
                  <img
                    src={images[currentImageIndex]}
                    alt={`${title} - Image ${currentImageIndex + 1}`}
                    className="absolute inset-0 w-full h-full object-contain transition-transform duration-500 ease-out"
                    style={{
                      transform: isZoomed ? "scale(2.5)" : "scale(1)",
                      transformOrigin: `${zoomPosition.x}% ${zoomPosition.y}%`,
                    }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
