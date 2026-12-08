"use client";

import { Search, MapPin, SlidersHorizontal, X } from "lucide-react";

import { useEffect, useState } from "react";
import type { LandMapType, SavedParcel } from "../../types/landlens";

type PriceSliderProps = {
  maxPrice: number;
  onPriceChange: (price: number) => void;
};

type MapSidebarProps = PriceSliderProps & {
  open: boolean;
  onStartDrawing: () => void;
  mapType: LandMapType;
  onMapTypeChange: (mapType: LandMapType) => void;
  parcels: SavedParcel[];
};

export function SaveCity({ city }: { city: string }) {
  const [currentCity, setCurrentCity] = useState("Dharmapuri");

  useEffect(() => {
    const savedCity = window.localStorage.getItem("app-city");
    if (savedCity) setCurrentCity(savedCity);
  }, []);

  useEffect(() => {
    const cityToSave = city.trim();
    if (!cityToSave) return;

    window.localStorage.setItem("app-city", cityToSave);
    setCurrentCity(cityToSave);
  }, [city]);

  return (
    <p className="text-sm text-muted-foreground">
      Saved city: {currentCity || "None"} (will be used for future searches)
    </p>
  );
}

export function PriceSlider({ maxPrice, onPriceChange }: PriceSliderProps) {

  const [localMaxPrice, setLocalMaxPrice] = useState(false);
  { console.log("localMaxPrice:", localMaxPrice) }
  return (
    <div>
      <label className="text-sm text-muted-foreground block mb-2">
        Maximum price / sqft
      </label>

      {/* Only this header and input will re-render on drag! */}

      {localMaxPrice ? (
        <input
          type="number"
          min="100"
          max="10000"
          value={maxPrice}
          autoFocus
          className="border-0 bg-muted text-left rounded-lg px-3 py-2 p-1 w-full border-none text-lg font-bold outline-none"
          onChange={(e) => onPriceChange(Number(e.target.value))}
          onBlur={() => setLocalMaxPrice(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setLocalMaxPrice(false);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setLocalMaxPrice(true)}
          className="bg-muted text-left rounded-lg px-3 py-1 p-0 w-full text-lg font-bold"
        >
          ₹{maxPrice.toLocaleString()}
        </button>
      )}
      <input
        type="range"
        min="100"
        max="10000"
        value={maxPrice}
        className="w-full accent-emerald-400 cursor-pointer"
        onChange={(e) => onPriceChange(Number(e.target.value))}
      />

      <div className="flex justify-between text-xs text-muted-foreground">
        <span>₹100</span>
        <span>₹10,000</span>
      </div>
    </div>
  );
}

export default function MapSidebar({
  maxPrice,
  onPriceChange,
  open,
  mapType,
  onMapTypeChange,
  parcels,
}: MapSidebarProps) {
  const [searchText, setSearchText] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState<string | null>(null);
  const matchingParcels = submittedSearch
    ? parcels.filter((parcel) => {
      const query = submittedSearch.toLocaleLowerCase();
      return (
        parcel.city?.toLocaleLowerCase().includes(query) ||
        parcel.name.toLocaleLowerCase().includes(query)
      );
    })
    : [];

  const clearSearch = () => {
    setSearchText("");
    setSubmittedSearch(null);
  };

  return (
    <aside
      id="landlens-sidebar"
      aria-hidden={!open}
      inert={!open}
      className={`absolute left-0 top-0 z-40 flex h-full shrink-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain border-border bg-sidebar text-sidebar-foreground transition-[width,padding,border-color] duration-300 ease-in-out motion-reduce:transition-none ${open
        ? "w-[70%] gap-2 border-b mt-14 bg-sidebar/95 backdrop-blur-md px-2 py-3 md:w-80 md:gap-6 md:border-b-0 md:border-r md:py-3 md:px-3"
        : "w-0 gap-0 border-0 p-0"
        }`}
    >
      {/* Search */}
      <div>
        <label className="text-lg font-semibold text-sidebar-foreground mb-2 block">
          Search location
        </label>
        <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2.5 md:py-3">
          <Search size={18} className="text-muted-foreground" />
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                setSubmittedSearch(searchText.trim());
              }
            }}
            placeholder="City, area or survey number"
            className="bg-transparent outline-none text-sm w-full placeholder:text-muted-foreground"
          />
          {searchText && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="shrink-0 rounded-full p-1 text-muted-foreground cursor-pointer transition hover:bg-accent hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="font-semibold">Map view</h2>
        <div className="flex gap-2" role="group" aria-label="Map type">
          {(["roadmap", "satellite"] as const).map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={mapType === type}
              onClick={() => onMapTypeChange(type)}
              className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${mapType === type
                  ? "bg-emerald-500 text-white"
                  : "bg-muted text-muted-foreground hover:bg-accent"
                }`}
            >
              {type === "roadmap" ? "Map" : "Satellite"}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 md:space-y-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={17} />
          <h2 className="font-semibold">Property filters</h2>
        </div>

        <div>
          <label className="text-sm text-muted-foreground block mb-2">
            Zoning type
          </label>
          <select className="w-full rounded-lg bg-muted p-2.5 text-sm outline-none md:p-3">
            <option>All property types</option>
            <option>Residential</option>
            <option>Commercial</option>
            <option>Agricultural</option>
          </select>
        </div>

        <PriceSlider maxPrice={maxPrice} onPriceChange={onPriceChange} />
      </div>

      <div className="flex justify-around gap-2">
        <button
          type="button"
          onClick={() => onPriceChange(5000)}
          className="bg-secondary flex-1 hover:bg-accent text-secondary-foreground py-2 px-4 rounded-lg"
        >
          Reset Price
        </button>
        <button
          type="button"
          onClick={() => setSubmittedSearch(searchText.trim())}
          className="bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg"
        >
          Show Results
        </button>
      </div>
      {submittedSearch !== null && (
        <div aria-live="polite" className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">
              {submittedSearch ? `Results for "${submittedSearch}"` : "Search results"}
            </h2>
            {submittedSearch && matchingParcels.length > 0 && (
              <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700">
                {matchingParcels.length} found
              </span>
            )}
          </div>
          {!submittedSearch ? (
            <p className="text-sm text-muted-foreground">Enter a city to search.</p>
          ) : matchingParcels.length > 0 ? (
            <ul className="space-y-2">
              {matchingParcels.map((parcel) => (
                <li
                  key={parcel._id}
                  className="rounded-lg bg-muted p-3 text-sm"
                >
                  <p className="font-medium">{parcel.name}</p>
                  <p className="text-muted-foreground">
                    {parcel.city || "Not specified"}
                  </p>
                  {parcel.pricePerSquareFoot != null && (
                    <p className="text-muted-foreground">
                      ₹{parcel.pricePerSquareFoot}/sqft
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No parcels found for that city.
            </p>
          )}
        </div>
      )}
      <SaveCity city={submittedSearch ?? ""} />
      {/* Location */}
      <div className="mt-auto border-t border-sidebar-border pt-2 md:pt-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin size={16} />
          <span>Explore land opportunities</span>
        </div>
      </div>
    </aside>
  );
}
