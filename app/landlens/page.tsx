"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import MapSidebar from "../landlens/MapSidebar";
import MapWrapper from "../landlens/MapWrapper";
import type { LandFeature, LandMapType, SavedParcel } from "../../types/landlens";
import { toast } from "sonner";
import { area } from "@turf/area";
import { booleanIntersects } from "@turf/boolean-intersects";
import { formatLandArea } from "@/lib/utils";

export default function LandLensPage() {
  const router = useRouter();
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [phoneNumberVerified, setPhoneNumberVerified] = useState<boolean | null>(
    null
  );

  // Controls whether the owner can draw a boundary
  const [drawingActive, setDrawingActive] = useState(false);

  // Stores the drawn GeoJSON features
  const [boundary, setBoundary] = useState<LandFeature[]>([]);
  const boundaryRef = useRef<LandFeature[]>([]);
  const landPriceInputRef = useRef<HTMLInputElement>(null);
  const cityInputRef = useRef<HTMLInputElement>(null);


  const [parcelSaved, setParcelSaved] = useState(false);


  const [parcels, setParcels] = useState<SavedParcel[]>([]);
  const [userId, setUserId] = useState<string | null>();
  const [userRole, setUserRole] = useState<string | null>(null);


  const [mapType, setMapType] = useState<LandMapType>("satellite");

  const [clearDrawingRequest, setClearDrawingRequest] = useState(0);


  const [landtype, setLandtype] = useState("residential");
  const [images, setImages] = useState<File[]>([]);
  const hasEnoughImages = images.length >= 3;

  console.log("Current parcels:", parcels);

  const [loading, setLoading] = useState(false);

  const loadParcels = useCallback(async () => {
    const response = await fetch("/api/parcels");
    if (!response.ok) throw new Error("Could not load parcels");

    const data = (await response.json()) as {
      parcels: SavedParcel[];
      userId: string | null;
      role?: string | null;
    };
    setParcels(data.parcels);
    setUserId(data.userId);
    setUserRole(data.role ?? null);
  }, []);

  const handlePhoneVerified = useCallback(
    async (idToken: string) => {
      const response = await fetch("/api/profile/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = (await response.json()) as {
        phoneNumber?: string;
        phoneNumberVerified?: boolean;
        message?: string;
      };

      if (!response.ok) {
        throw new Error(data.message ?? "Could not save your phone number");
      }

      setPhoneNumber(data.phoneNumber ?? "");
      setPhoneNumberVerified(data.phoneNumberVerified === true);
    },
    []
  );

  useEffect(() => {
    loadParcels().catch((error) =>
      console.error("Could not load parcels:", error)
    );
  }, [loadParcels]);

  useEffect(() => {
    fetch("/api/profile/phone", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setPhoneNumber("");
          setPhoneNumberVerified(false);
          return null;
        }

        const data = (await response.json()) as {
          phoneNumber?: string | null;
          phoneNumberVerified?: boolean;
          message?: string;
        };
        if (!response.ok) {
          throw new Error(data.message ?? "Could not load phone verification status");
        }

        return data;
      })
      .then((data) => {
        if (!data) return;
        setPhoneNumber(data.phoneNumber ?? "");
        setPhoneNumberVerified(data.phoneNumberVerified === true);
      })
      .catch((error) => {
        console.error("Could not load phone verification status:", error);
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not load phone verification status"
        );
        setPhoneNumberVerified(false);
      });
  }, [router]);

  console.log("Current boundary:", boundary[0]?.geometry.coordinates[0]);
  const handleBoundaryChange = useCallback(
    (features: unknown[]) => {
      const landFeatures = features as LandFeature[];
      boundaryRef.current = landFeatures;
      setBoundary(landFeatures);
      console.log("Land boundary:", landFeatures);
    },
    []
  );

  const handleStartDrawing = () => {
    setParcelSaved(false);
    setImages([]);
    if (landPriceInputRef.current) {
      landPriceInputRef.current.value = "";
    }
    if (cityInputRef.current) {
      cityInputRef.current.value = "";
    }
    setDrawingActive(true);
  };

  const handleFinishDrawing = () => {
    setDrawingActive(false);
    console.log("Final boundary:", boundary);
  };

  const handleCancelDrawing = () => {
    setDrawingActive(false);
    setImages([]);
    boundaryRef.current = [];
    setBoundary([]);
    setClearDrawingRequest((request) => request + 1);
  };


  const hasFourSidedBoundary = boundary.some((feature) => {
    if (feature.geometry.type !== "Polygon") return false;

    const ring = feature.geometry.coordinates[0] ?? [];
    const vertices = ring.slice(0, -1); // exclude the closing coordinate
    const distinctVertices = new Set(
      vertices.map(([lng, lat]) => `${lng},${lat}`)
    );

    return distinctVertices.size >= 3
  });

  const selectedFeature = boundary[0];

  const areaInSquareMeters = selectedFeature
    ? area(selectedFeature)
    : 0;

  const areaInSquareFeet = areaInSquareMeters * 10.7639104167;

  const canSaveBoundary = (feature: LandFeature) =>
    parcels.every(
      (parcel) =>
        !booleanIntersects(feature.geometry, parcel.geometry)
    );

  async function handleSaveParcel() {

    const feature = boundaryRef.current[0];

    if (!feature) {
      toast.error("Draw a boundary first");
      return;
    }

    const price = landPriceInputRef.current?.value.trim() ?? "";
    const city = cityInputRef.current?.value.trim() ?? "";
    if (!Number.isFinite(Number(price)) || Number(price) < 0.01) {
      toast.error("Enter a valid price");
      return;
    }
    if (!city || city.length < 3) {
      toast.error("Enter a valid city name (at least 3 characters)");
      return;
    }
    if (!hasEnoughImages) {
      toast.error("Please upload at least 3 images");
      return;
    }

    if (!canSaveBoundary(feature)) {
      toast.error("This boundary overlaps an existing Plot. Please draw a different boundary.");
      return;
    }

    setLoading(true);
    const toastId = toast.loading("Saving your plot, please wait...");

    try {
      const currentAreaInSquareMeters = area(feature);
      const currentAreaInSquareFeet = currentAreaInSquareMeters * 10.7639104167;
      const formData = new FormData();
      formData.append("name", "My Land");
      formData.append("pricePerSquareFoot", price);
      formData.append("landtype", landtype);
      formData.append("city", city);
      console.log("City to be sent:", city);
      images.forEach((file) => formData.append("images", file));
      if (phoneNumber) {
        formData.append("phoneNumber", phoneNumber);
      }

      // Stringify nested objects before appending to FormData
      formData.append("geometry", JSON.stringify(feature.geometry));
      formData.append(
        "area",
        JSON.stringify({
          squareMeters: Number(currentAreaInSquareMeters.toFixed(2)),
          squareFeet: Number(currentAreaInSquareFeet.toFixed(2)),
        })
      );

      const response = await fetch("/api/parcels", {
        method: "POST",
        // Note: Do NOT set 'Content-Type': 'application/json' here
        body: formData,
      });

      if (response.status === 401) {
        toast.dismiss(toastId);
        router.replace("/login");
        return;
      }

      const result = await response.json();
      if (!response.ok) {
        toast.error(result.message ?? "Could not save plot", { id: toastId });
        return;
      }

      toast.success(result.message ?? "Plot saved", { id: toastId });
      setDrawingActive(false);
      boundaryRef.current = [];
      setBoundary([]);
      setClearDrawingRequest((request) => request + 1);
      await loadParcels();
      setParcelSaved(true);
      setImages([]);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save plot",
        { id: toastId }
      );
      console.error("Could not save plot:", error);
    } finally {
      setLoading(false);
    }
  }

  console.log(hasFourSidedBoundary)

  return (
    <main className="relative flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground md:flex-row">

      <MapSidebar
        maxPrice={maxPrice}
        onPriceChange={setMaxPrice}
        open={sidebarOpen}
        parcels={parcels}
        onStartDrawing={handleStartDrawing}
        mapType={mapType}
        onMapTypeChange={setMapType}
      />

      <section className="relative min-h-0 min-w-0 flex-1">
        <MapWrapper
          className="absolute inset-0"
          maxPrice={maxPrice}
          mapType={mapType}
          drawingActive={drawingActive}
          onBoundaryChange={handleBoundaryChange}
          parcels={parcels}
          userId={userId}
          userRole={userRole}
          clearDrawingRequest={clearDrawingRequest}
          sidebarOpen={sidebarOpen}
          phoneNumber={phoneNumber}
          phoneNumberVerified={phoneNumberVerified}
          onPhoneVerified={handlePhoneVerified}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onStartDrawing={handleStartDrawing}
          onFinishDrawing={handleFinishDrawing}
          onCancelDrawing={handleCancelDrawing}
          onParcelDeleted={(parcelId) =>
            setParcels((currentParcels) =>
              currentParcels.filter((parcel) => parcel._id !== parcelId)
            )
          }
          onParcelUpdated={(updatedParcel) =>
            setParcels((currentParcels) =>
              currentParcels.map((parcel) =>
                parcel._id === updatedParcel._id ? updatedParcel : parcel
              )
            )
          }

          setLandtype={setLandtype}
          areaInSquareFeet={areaInSquareFeet}
          landtype={landtype}
          loading={loading}
          onSaveParcel={handleSaveParcel}
        />

        {hasFourSidedBoundary && !parcelSaved && (
          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col space-y-2 rounded-lg bg-orange-600 p-2 text-white shadow-lg">
            <input
              ref={landPriceInputRef}
              type="number"
              min="0.01"
              step="any"
              required
              className="w-full rounded-lg border-none text-black bg-white p-2 focus:outline-none"
              placeholder="Price per square feet"
            />
            <div className="rounded-lg bg-white p-2 text-black text-sm">
              <p>
                Area: {formatLandArea(areaInSquareFeet)}
              </p>
            </div>
            <div>
              <div className="flex flex-col gap-2">
                <select
                  value={landtype}
                  onChange={(e) => setLandtype(e.target.value)}
                  className="rounded-lg border-none text-black bg-white p-2 focus:outline-none"
                >
                  <option value="residential" defaultChecked>
                    Residential
                  </option>
                  <option value="commercial">Commercial</option>
                  <option value="agricultural">Agricultural</option>
                </select>
                <input
                  ref={cityInputRef}
                  type="text"
                  minLength={3}
                  required
                  className="w-full rounded-lg border-none text-black bg-white p-2 focus:outline-none"
                  placeholder="Enter city name"
                />
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  disabled={loading}
                  onChange={(event) => {
                    setImages(Array.from(event.currentTarget.files ?? []));
                  }}
                  className="w-full rounded-lg border-none text-black bg-white p-2 text-sm focus:outline-none"
                />
                {!hasEnoughImages && (
                  <p className="text-xs font-bold text-center">
                    Upload at least 3 images
                  </p>
                )}
              </div>
            </div>
            <button
              className="rounded-lg px-2.5 py-0.5 text-white disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!hasEnoughImages || loading}
              onClick={handleSaveParcel}
            >
              {loading ? "Saving..." : 'Save'}
            </button>
          </div>
        )}
      </section>

    </main>
  );
}
