"use client";

import { useState, useRef, useEffect, useMemo } from "react";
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
import { formatPrice } from "../../lib/formatPrice";

const LANGUAGE_SPEECH = {
  fr: {
    speechLang: "fr-FR",
    dir: "ltr",
    rate: 0.96,
    pitch: 1,
    preferredRegions: ["fr-fr", "fr-ca", "fr-be", "fr-ch"],
  },
  en: {
    speechLang: "en-US",
    dir: "ltr",
    rate: 0.96,
    pitch: 1,
    preferredRegions: ["en-us", "en-gb", "en-au", "en-ca"],
  },
  ar: {
    speechLang: "ar-SA",
    dir: "rtl",
    rate: 0.88,
    pitch: 1,
    preferredRegions: ["ar-sa", "ar-eg", "ar-ae", "ar-jo", "ar-lb"],
  },
};

const CARD_TEXT = {
  fr: {
    description: "Présentation",
    summary: "Résumé",
    objectives: "Objectifs Pédagogiques",
    noDescription: "Aucune présentation disponible",
    noObjectives: "Aucun objectif pédagogique renseigné",
    listen: "Écouter le texte",
    stop: "Arrêter la lecture",
    voiceUnavailable:
      "Aucune voix française n'est disponible sur cet appareil. Installez une voix dans les paramètres de votre navigateur ou de votre système.",
  },
  en: {
    description: "Description",
    summary: "Summary",
    objectives: "Learning Objectives",
    noDescription: "No description available",
    noObjectives: "No learning objectives provided",
    listen: "Listen to the text",
    stop: "Stop reading",
    voiceUnavailable:
      "No English voice is available on this device. Install a voice in your browser or system settings.",
  },
  ar: {
    description: "الوصف",
    summary: "الملخص",
    objectives: "الأهداف التعليمية",
    noDescription: "لا يوجد وصف متاح",
    noObjectives: "لم يتم تحديد أهداف تعليمية",
    listen: "استمع إلى النص",
    stop: "إيقاف القراءة",
    voiceUnavailable:
      "لا توجد أصوات عربية مثبتة على هذا الجهاز. قم بتثبيت صوت عربي من إعدادات النظام أو المتصفح.",
  },
};

function detectLanguage(language, text = "") {
  const value = String(language || "").trim().toLowerCase();

  if (
    value === "ar" ||
    value.startsWith("ar-") ||
    value.startsWith("ar_") ||
    value.includes("arab") ||
    value.includes("arabe") ||
    value.includes("عرب")
  ) {
    return "ar";
  }
  if (
    value === "en" ||
    value.startsWith("en-") ||
    value.startsWith("en_") ||
    value.includes("english") ||
    value.includes("anglais")
  ) {
    return "en";
  }
  if (
    value === "fr" ||
    value.startsWith("fr-") ||
    value.startsWith("fr_") ||
    value.includes("french") ||
    value.includes("français") ||
    value.includes("francais")
  ) {
    return "fr";
  }

  // Fallback to the script of the text when the language field is missing/unknown
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/\b(the|and|of|to|with|for)\b/i.test(text)) return "en";
  return "fr";
}

function prepareSpeechText(text) {
  const value = String(text || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\u0640/g, "") // remove Arabic tatweel elongation
    .replace(/[ \t]+/g, " ")
    .replace(/\n+/g, ". ") // turn line breaks into natural pauses
    .replace(/\.{2,}/g, "…")
    .replace(/\s+([،؛؟,.!?;:])/g, "$1")
    .replace(/([،؛؟,.!?;:])(?=\S)/g, "$1 ")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!value) return "";
  return /[.!?؟…]$/.test(value) ? value : `${value}.`;
}

function splitIntoChunks(text, maxLength = 150) {
  const normalized = prepareSpeechText(text);
  if (!normalized) return [];

  const sentences = normalized.match(/[^.!?؟…।]+[.!?؟…।]*/g) || [normalized];
  const chunks = [];
  let current = "";

  const pushPart = (part) => {
    if (!part) return;
    if (current && (current + " " + part).length > maxLength) {
      chunks.push(current);
      current = part;
    } else {
      current = current ? `${current} ${part}` : part;
    }
  };

  sentences.forEach((raw) => {
    const sentence = raw.trim();
    if (!sentence) return;
    if (sentence.length <= maxLength) {
      pushPart(sentence);
      return;
    }
    sentence.split(/\s+/).forEach((word) => pushPart(word));
  });

  if (current) chunks.push(current);
  return chunks;
}

function getVoicesAsync() {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    return Promise.resolve([]);
  }

  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener("voiceschanged", finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener("voiceschanged", finish);
    setTimeout(finish, 600);
  });
}

const VOICE_QUALITY_PATTERNS = [
  { pattern: /natural|neural/i, score: 60 },
  { pattern: /online/i, score: 45 },
  { pattern: /google/i, score: 40 },
  { pattern: /premium|enhanced/i, score: 35 },
];

function scoreVoice(voice, speechLang, langKey, preferredRegions) {
  const lang = String(voice.lang || "").replace("_", "-").toLowerCase();
  const target = speechLang.toLowerCase();
  const prefix = target.split("-")[0];
  let score = 0;

  if (lang === target) score += 100;
  else if (lang.startsWith(`${prefix}-`)) score += 70;
  else if (lang.startsWith(prefix)) score += 50;
  else if (langKey === "ar" && /arab|عرب/i.test(voice.name || "")) score += 40;
  else return -1;

  if (preferredRegions.includes(lang)) score += 15;

  for (const { pattern, score: bonus } of VOICE_QUALITY_PATTERNS) {
    if (pattern.test(voice.name || "")) {
      score += bonus;
      break;
    }
  }

  // Slight preference for local voices for reliability.
  if (voice.localService) score += 3;
  return score;
}

function findVoice(voices, speechLang, langKey) {
  const settings = LANGUAGE_SPEECH[langKey] || LANGUAGE_SPEECH.fr;
  const preferredRegions = settings.preferredRegions || [];
  let best = null;
  let bestScore = -1;

  for (const voice of voices) {
    const score = scoreVoice(voice, speechLang, langKey, preferredRegions);
    if (score > bestScore) {
      bestScore = score;
      best = voice;
    }
  }

  return bestScore >= 0 ? best : null;
}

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
  const textLanguage = detectLanguage(
    language,
    [description, summary, objectives].filter(Boolean).join(" ")
  );
  const textConfig = LANGUAGE_SPEECH[textLanguage] || LANGUAGE_SPEECH.fr;
  const textDir = textConfig.dir;
  const textAlign = textLanguage === "ar" ? "text-right" : "text-left";
  const text = CARD_TEXT[textLanguage] || CARD_TEXT.fr;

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
  // Estimate duration from word count (average speaking rate: 150 words/minute).
  const duration = useMemo(() => {
    if (!speechContent) return 0;
    const wordCount = prepareSpeechText(speechContent)
      .split(/\s+/)
      .filter(Boolean).length;
    const rate = textConfig.rate || 1;
    return (wordCount / 150) * 60 / rate;
  }, [speechContent, textConfig.rate]);
  const utteranceRef = useRef(null);
  const timerRef = useRef(null);
  const speechRunRef = useRef(0);
  const cancelledRef = useRef(false);

  // Stop speech if the user leaves the page while it is reading.
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const stopSpeech = () => {
    speechRunRef.current += 1;
    cancelledRef.current = true;
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setCurrentTime(0);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const speakText = async () => {
    if (
      !speechContent ||
      typeof window === "undefined" ||
      !window.speechSynthesis ||
      typeof window.SpeechSynthesisUtterance === "undefined"
    ) {
      return;
    }

    // Cancel any previous utterance first. Chrome can ignore speak() when it
    // is called synchronously right after cancel(), so we wait a short tick.
    const runId = speechRunRef.current + 1;
    speechRunRef.current = runId;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsSpeaking(false);
    setCurrentTime(0);

    const speechLang = textConfig.speechLang;
    const voices = await getVoicesAsync();
    if (runId !== speechRunRef.current) return;

    const match = findVoice(voices, speechLang, textLanguage);

    // Only warn when the browser exposed voices but none matches the language.
    // If the list is empty, let the browser try its default voice.
    if (voices.length > 0 && !match) {
      toast.error(text.voiceUnavailable);
      return;
    }

    const chunks = splitIntoChunks(speechContent);
    if (chunks.length === 0) return;

    let chunkIndex = 0;

    const finish = () => {
      if (runId !== speechRunRef.current) return;
      setIsSpeaking(false);
      setCurrentTime(0);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };

    const speakChunk = () => {
      if (
        cancelledRef.current ||
        runId !== speechRunRef.current ||
        chunkIndex >= chunks.length
      ) {
        finish();
        return;
      }

      const utterance = new window.SpeechSynthesisUtterance(chunks[chunkIndex]);
      utterance.lang = speechLang;
      utterance.rate = textConfig.rate || 1;
      utterance.pitch = textConfig.pitch || 1;
      utterance.volume = 1;
      if (match) utterance.voice = match;

      utterance.onstart = () => {
        if (runId !== speechRunRef.current) return;
        setIsSpeaking(true);
        if (!timerRef.current) {
          if (chunkIndex === 0) setCurrentTime(0);
          timerRef.current = setInterval(() => {
            setCurrentTime((prev) => (prev >= duration ? duration : prev + 0.1));
          }, 100);
        }
      };

      utterance.onend = () => {
        if (runId !== speechRunRef.current) return;
        chunkIndex += 1;
        if (chunkIndex < chunks.length) {
          // Small pause between sentences makes the reading sound more natural.
          setTimeout(() => {
            if (!cancelledRef.current && runId === speechRunRef.current) {
              speakChunk();
            }
          }, 80);
        } else {
          finish();
        }
      };

      utterance.onerror = (event) => {
        if (runId !== speechRunRef.current) return;
        if (event.error === "canceled" || event.error === "interrupted") return;
        console.error("Speech error:", event.error);
        finish();
        if (
          event.error === "language-unavailable" ||
          event.error === "voice-unavailable"
        ) {
          toast.error(text.voiceUnavailable);
        }
      };

      // Keep a reference so Chrome does not garbage-collect the utterance.
      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };

    cancelledRef.current = false;
    setTimeout(() => {
      if (cancelledRef.current || runId !== speechRunRef.current) return;
      // Chrome sometimes stays paused after cancel().
      window.speechSynthesis.resume();
      speakChunk();
    }, 60);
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
              <p
                dir={textDir}
                className={`text-xs font-bold uppercase tracking-[0.2em] text-secondary-500 ${textAlign}`}
              >
                {author}
              </p>
              <h2
                dir={textDir}
                className={`text-xl md:text-2xl lg:text-3xl font-extrabold text-primary-500 ${textAlign}`}
              >
                {title}
              </h2>
              <div className="flex items-baseline gap-2 lg:gap-3">
                {originalPrice && (
                  <span className="text-secondary-700 line-through text-sm lg:text-base">
                    {formatPrice(originalPrice)} dt
                  </span>
                )}
                <span className="text-xl md:text-2xl lg:text-3xl font-black text-primary-100">
                  {formatPrice(price)} dt
                </span>
              </div>
            </div>

            <div className="space-y-1.5 lg:space-y-2">
              <h3
                dir={textDir}
                className={`text-base lg:text-lg font-semibold text-primary-300 ${textAlign}`}
              >
                {text.description}
              </h3>
              <p
                dir={textDir}
                className={`text-xs md:text-sm text-secondary-700 leading-relaxed whitespace-pre-wrap ${textAlign}`}
              >
                {description || text.noDescription}
              </p>

              {summary && (
                <>
                  <h3
                    dir={textDir}
                    className={`text-base lg:text-lg font-semibold text-primary-300 pt-1 ${textAlign}`}
                  >
                    {text.summary}
                  </h3>
                  <p
                    dir={textDir}
                    className={`text-xs md:text-sm text-secondary-700 leading-relaxed whitespace-pre-wrap ${textAlign}`}
                  >
                    {summary}
                  </p>
                </>
              )}

              {/* Compact Audio Player */}
              <div className="inline-flex items-center gap-2 bg-gray-100 rounded-full px-3 py-1.5 shadow-sm" dir="ltr">
                {/* Play/Pause Button */}
                <button
                  type="button"
                  onClick={isSpeaking ? stopSpeech : speakText}
                  className="w-8 h-8 rounded-full bg-purple-600 hover:bg-purple-700 text-white shadow-md transition-all duration-200 flex items-center justify-center shrink-0"
                  aria-label={isSpeaking ? text.stop : text.listen}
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
                          ? `${40 + ((i * 37) % 60)}%`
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

              <h3
                dir={textDir}
                className={`text-base lg:text-lg font-semibold text-primary-300 ${textAlign}`}
              >
                {text.objectives}
              </h3>
              <p
                dir={textDir}
                className={`text-xs md:text-sm text-secondary-700 leading-relaxed whitespace-pre-wrap ${textAlign}`}
              >
                {objectives || text.noObjectives}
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
