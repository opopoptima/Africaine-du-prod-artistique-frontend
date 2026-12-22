"use client";

import { useState, useEffect } from "react";
import { FaFilter, FaTimes } from "react-icons/fa";
import { FilterService } from "../services/filterService";
import { useSearchParams } from "next/navigation";

function normalizeOption(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "");
}

export default function SidebarFilters({ onApply, onReset, filters = {} }) {
  const searchParams = useSearchParams();
  const [filtersConfig, setFiltersConfig] = useState([]);
  const [selected, setSelected] = useState({});
  const [isOpen, setIsOpen] = useState(false);

  // Load filters from backend
  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const res = await FilterService.getActiveFrontend();
        if (res.success) {
          setFiltersConfig(res.data);

          // Initialize selected values from URL or defaults
          const initialSelected = {};
          res.data.forEach((f) => {
            const urlValues = [
              ...searchParams.getAll(f.field),
              ...searchParams.getAll(`${f.field}[]`),
            ];

            if (f.uiType === "checkbox") {
              const options = f.options || [];
              const optionByKey = new Map(
                options.map((option) => [normalizeOption(option), option])
              );
              const matched = urlValues
                .map((value) => optionByKey.get(normalizeOption(value)))
                .filter(Boolean);
              initialSelected[f.field] = matched.length ? matched : urlValues;
            } else if (f.uiType === "range") {
              initialSelected[f.field] = {
                min: searchParams.get(`${f.field}[min]`) || searchParams.get(`${f.field}.min`) || "",
                max: searchParams.get(`${f.field}[max]`) || searchParams.get(`${f.field}.max`) || "",
              };
            } else {
              const rawValue = urlValues[0];
              if (rawValue && rawValue !== "all") {
                const matchedOption = (f.options || []).find(
                  (option) => normalizeOption(option) === normalizeOption(rawValue)
                );
                initialSelected[f.field] = matchedOption || rawValue;
              } else {
                initialSelected[f.field] = "all";
              }
            }
          });
          setSelected(initialSelected);
        }
      } catch (err) {
        console.error("Erreur lors du chargement des filtres :", err);
      }
    };
    fetchFilters();
  }, [searchParams]);

  const handleChange = (field, value, isCheckbox = false) => {
    if (isCheckbox) {
      // Toggle checkbox selection using the latest state so rapid clicks don't
      // drop previously selected values.
      setSelected((prev) => {
        if (Array.isArray(value)) {
          // "Tous" passes an empty array to clear the group.
          return { ...prev, [field]: value };
        }
        const current = Array.isArray(prev[field]) ? prev[field] : [];
        const newSelected = current.includes(value)
          ? current.filter((v) => v !== value)
          : [...current, value];
        return { ...prev, [field]: newSelected };
      });
    } else {
      setSelected((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handleApply = () => {
    // Keep filters that don't have a config entry (e.g. ?category=... coming
    // from the home page) so applying sidebar filters does not drop them.
    const knownFields = new Set(filtersConfig.map((f) => f.field));
    const preserved = {};
    Object.entries(filters || {}).forEach(([key, value]) => {
      const baseField = key.split("[")[0].replace(/\[\]$/, "");
      if (
        !knownFields.has(baseField) &&
        baseField !== "q" &&
        baseField !== "isNew"
      ) {
        preserved[key] = value;
      }
    });

    onApply({ ...preserved, ...selected });
    setIsOpen(false);
  };

  const handleReset = () => {
    const resetSelected = {};
    filtersConfig.forEach((f) => {
      if (f.uiType === "checkbox") resetSelected[f.field] = [];
      else if (f.uiType === "range") resetSelected[f.field] = { min: "", max: "" };
      else resetSelected[f.field] = "all";
    });
    setSelected(resetSelected);
    onReset();
    setIsOpen(false);
  };

  const renderFilters = () => (
    <div className="relative z-[5000] w-72 max-h-[calc(100vh-6rem)] md:max-h-[calc(100vh-2rem)] space-y-6 overflow-y-auto overscroll-contain rounded-xl bg-white p-5 shadow-xl">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-lg flex items-center gap-2">
          <FaFilter className="text-primary-500" /> Filtre
        </h2>
        <button className="md:hidden" onClick={() => setIsOpen(false)}>
          <FaTimes className="text-gray-600 text-xl" />
        </button>
      </div>

      {filtersConfig.map((filter) => (
        <FilterGroup
          key={filter.field}
          title={filter.label}
          options={filter.options || []}
          selected={selected[filter.field]}
          setSelected={(value) =>
            handleChange(filter.field, value, filter.uiType === "checkbox")
          }
          allLabel="Tous"
          name={filter.field}
          uiType={filter.uiType}
        />
      ))}

      <div className="flex flex-col gap-3 mt-8">
        <button
          className="w-full bg-primary-500 text-white py-2 rounded-full hover:bg-primary-600 transition"
          onClick={handleApply}
        >
          Affiner la recherche
        </button>
        <button
          className="w-full border border-primary-500 text-primary-500 py-2 rounded-full hover:bg-primary-50 transition"
          onClick={handleReset}
        >
          Annuler les filtres
        </button>
      </div>
    </div>
  );

  return (
    <>
      <button
        className="md:hidden fixed bottom-5 right-5 z-[5001] bg-primary-500 text-white p-4 rounded-full shadow-lg hover:bg-primary-600 transition"
        onClick={() => setIsOpen(true)}
      >
        <FaFilter />
      </button>

      <div
        className={`md:hidden fixed inset-0 z-[5000] transition-all ${isOpen ? "pointer-events-auto" : "pointer-events-none"
          }`}
      >
        <div
          className={`absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity ${isOpen ? "opacity-100" : "opacity-0"
            }`}
          onClick={() => setIsOpen(false)}
        />
        <div
          className={`absolute right-0 top-0 h-[calc(100%-4rem)] transition-transform duration-300 ${isOpen ? "translate-x-0" : "translate-x-full"
            }`}
        >
          {renderFilters()}
        </div>
      </div>

      <div className="hidden md:block sticky top-4 self-start">{renderFilters()}</div>
    </>
  );
}

// Handles single (radio), multiple (checkbox) and range filters
function FilterGroup({ title, options, selected, setSelected, allLabel, name, uiType }) {
  const isCheckbox = uiType === "checkbox";
  const isRange = uiType === "range";

  if (isRange) {
    const value = selected && typeof selected === "object" ? selected : { min: "", max: "" };

    return (
      <div className="space-y-2">
        <h3 className="font-semibold text-gray-700">{title}</h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={value.min ?? ""}
            onChange={(e) => setSelected({ ...value, min: e.target.value })}
            placeholder="Min"
            aria-label={`${title} minimum`}
            className="w-full min-w-0 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-primary-500 focus:outline-none"
          />
          <span className="text-gray-400">-</span>
          <input
            type="number"
            value={value.max ?? ""}
            onChange={(e) => setSelected({ ...value, max: e.target.value })}
            placeholder="Max"
            aria-label={`${title} maximum`}
            className="w-full min-w-0 rounded-md border border-gray-300 px-2 py-1.5 text-sm focus:border-primary-500 focus:outline-none"
          />
        </div>
      </div>
    );
  }

  if (isCheckbox) {
    const selectedValues = Array.isArray(selected) ? selected : [];

    return (
      <div className="space-y-2">
        <h3 className="font-semibold text-gray-700">{title}</h3>
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedValues.length === 0}
              onChange={() => setSelected([])}
              className="accent-primary-500"
            />
            {allLabel}
          </label>
          {options.map((o) => (
            <label key={o} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedValues.includes(o)}
                onChange={() => setSelected(o)}
                className="accent-primary-500"
              />
              {o}
            </label>
          ))}
        </div>
      </div>
    );
  }

  // Radio (single selection)
  return (
    <div className="space-y-2">
      <h3 className="font-semibold text-gray-700">{title}</h3>
      <div className="flex flex-col gap-1">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="radio"
            name={name}
            checked={selected === "all" || selected === undefined}
            onChange={() => setSelected("all")}
            className="accent-primary-500"
          />
          {allLabel}
        </label>
        {options.map((o) => (
          <label key={o} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={name}
              checked={selected === o}
              onChange={() => setSelected(o)}
              className="accent-primary-500"
            />
            {o}
          </label>
        ))}
      </div>
    </div>
  );
}
