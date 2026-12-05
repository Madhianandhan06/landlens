export type Position = [number, number];

export type PolygonGeometry = {
  type: "Polygon";
  coordinates: Position[][];
};

export type LandFeature = {
  type: "Feature";
  id: string;
  properties: {
    mode: string;
  };
  geometry: PolygonGeometry;
};

export type SavedParcel = {
  _id: string;
  ownerId: string;
  name: string;
  phoneNumber?: string;
  pricePerSquareFoot?: number;
  images?: string[];
  geometry: PolygonGeometry;
  area: {
    squareMeters: number;
    squareFeet: number;
  };
  city?: string;
};

export type LandMapType = "roadmap" | "satellite";