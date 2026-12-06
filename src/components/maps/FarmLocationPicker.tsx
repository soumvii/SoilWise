import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Compass, Crosshair, Loader2, MapPin, Search } from 'lucide-react';
import type { GeoClimateContext, WaterAvailability } from '../../lib/types';
import { Button, InlineAlert } from '../ui/Primitives';

interface FarmLocationPickerProps {
  initialLat?: number | null;
  initialLng?: number | null;
  initialGeoContext?: GeoClimateContext | null;
  onLocationResolved: (geo: GeoClimateContext) => void;
  compact?: boolean;
}

const DEFAULT_CENTER = { lat: 20.5937, lng: 78.9629 };

function formatInferredWater(w: WaterAvailability): string {
  switch (w) {
    case 'rainfed_low':
      return 'Dry / low natural rainfall';
    case 'rainfed_moderate':
      return 'Seasonal moderate rain';
    case 'rainfed_high':
      return 'Abundant / humid rainfall';
    case 'irrigated':
      return 'Irrigated';
    default:
      return 'Confirm locally';
  }
}

export const FarmLocationPicker: React.FC<FarmLocationPickerProps> = ({
  initialLat,
  initialLng,
  initialGeoContext,
  onLocationResolved,
  compact = false,
}) => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [queryInput, setQueryInput] = useState('');
  const [resolving, setResolving] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [geoContext, setGeoContext] = useState<GeoClimateContext | null>(
    initialGeoContext ?? null,
  );
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>(() =>
    initialLat !== null &&
    initialLat !== undefined &&
    initialLng !== null &&
    initialLng !== undefined
      ? { lat: initialLat, lng: initialLng }
      : DEFAULT_CENTER,
  );
  const [zoom, setZoom] = useState<number>(
    initialLat !== null && initialLat !== undefined ? 11 : 3,
  );

  useEffect(() => {
    if (initialGeoContext) {
      setGeoContext(initialGeoContext);
      setMapCenter({
        lat: initialGeoContext.latitude,
        lng: initialGeoContext.longitude,
      });
      setZoom(11);
    } else if (
      initialLat !== null &&
      initialLat !== undefined &&
      initialLng !== null &&
      initialLng !== undefined
    ) {
      setMapCenter({ lat: initialLat, lng: initialLng });
      setZoom(11);
    }
  }, [initialGeoContext, initialLat, initialLng]);

  const pinPosition =
    geoContext !== null
      ? { lat: geoContext.latitude, lng: geoContext.longitude }
      : initialLat !== null &&
          initialLat !== undefined &&
          initialLng !== null &&
          initialLng !== undefined
        ? { lat: initialLat, lng: initialLng }
        : null;

  const callResolveEndpoint = async (payload: {
    queryOrUrl?: string;
    lat?: number;
    lng?: number;
  }) => {
    setResolving(true);
    setError(null);
    try {
      const resp = await fetch('/api/geo/resolve-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        geoContext?: GeoClimateContext;
        error?: string;
        quotaExceeded?: boolean;
      };

      if (resp.status === 429 || json.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }

      if (!resp.ok || !json.geoContext) {
        throw new Error(
          json.error || 'Could not resolve geographic data for this location.',
        );
      }

      setGeoContext(json.geoContext);
      setMapCenter({
        lat: json.geoContext.latitude,
        lng: json.geoContext.longitude,
      });
      setZoom(12);
      onLocationResolved(json.geoContext);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to look up that location right now.',
      );
    } finally {
      setResolving(false);
    }
  };

  const handleLookupSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = queryInput.trim();
    if (!trimmed) {
      setError(
        'Paste a Google Maps link, coordinates (e.g. 26.9124, 70.9083), or a town/village name.',
      );
      return;
    }
    void callResolveEndpoint({ queryOrUrl: trimmed });
  };

  const handleMapClick = (ev: MapMouseEvent) => {
    const latLng = ev.detail?.latLng;
    if (!latLng) return;
    setMapCenter({ lat: latLng.lat, lng: latLng.lng });
    void callResolveEndpoint({ lat: latLng.lat, lng: latLng.lng });
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Location services are not available in this browser.');
      return;
    }
    setLocatingGps(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setMapCenter({ lat, lng });
        void callResolveEndpoint({ lat, lng });
      },
      (geoErr) => {
        setLocatingGps(false);
        setError(
          geoErr.code === 1
            ? 'Location permission was declined. You can paste a Google Maps link or click on the map instead.'
            : 'Unable to read GPS coordinates right now. Paste a Google Maps link or click the map.',
        );
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label
          htmlFor="gmaps-location-input"
          className="block text-sm font-medium text-[#1A1D1A]"
        >
          Paste Google Maps link, coordinates, or place name
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7A7F78] pointer-events-none"
            />
            <input
              id="gmaps-location-input"
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleLookupSubmit();
                }
              }}
              placeholder="e.g. https://maps.app.goo.gl/... or 26.9124, 70.9083 or Jaisalmer, Rajasthan"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl text-sm text-[#1C241E] placeholder:text-[#6B766E] bg-white border border-[#DED8CB] focus:border-[#1B4332] focus:ring-1 focus:ring-[#1B4332] outline-none transition-colors"
            />
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              type="button"
              onClick={() => handleLookupSubmit()}
              loading={resolving}
              className="whitespace-nowrap"
            >
              Detect climate &amp; biome
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={handleUseGps}
              loading={locatingGps}
              title="Use current device GPS coordinates"
              className="whitespace-nowrap"
            >
              <Crosshair size={15} />
              GPS
            </Button>
          </div>
        </div>
        <p className="text-xs text-[#7A7F78]">
          Supports shared Google Maps links (<span className="font-mono">maps.app.goo.gl</span>,{' '}
          <span className="font-mono">google.com/maps</span>), coordinates, or click directly on the map below.
        </p>
      </div>

      {error && (
        <InlineAlert tone="error" title="Location lookup note">
          {error}
        </InlineAlert>
      )}

      {/* Interactive Google Map Canvas */}
      <div className="bg-white border border-[#DED8CB] shadow-xs rounded-2xl overflow-hidden relative">
        {mapsApiKey ? (
          <div className={compact ? 'w-full h-[250px]' : 'w-full h-[310px]'}>
            <APIProvider apiKey={mapsApiKey} language="en">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                center={mapCenter}
                zoom={zoom}
                onCameraChanged={(ev) => {
                  setMapCenter(ev.detail.center);
                  setZoom(ev.detail.zoom);
                }}
                onClick={handleMapClick}
                gestureHandling="cooperative"
                mapTypeControl={true}
                streetViewControl={false}
                fullscreenControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {pinPosition && (
                  <AdvancedMarker
                    position={pinPosition}
                    title={geoContext?.formattedAddress || 'Selected farm plot'}
                  >
                    <Pin
                      background="#1B4332"
                      borderColor="#FAF8F3"
                      glyphColor="#FAF8F3"
                      scale={1.15}
                    />
                  </AdvancedMarker>
                )}
              </GoogleMap>
            </APIProvider>
          </div>
        ) : (
          <div className="p-6 text-center text-sm text-[#4A4E48]">
            Interactive map preview is unavailable without a browser Maps key, but pasting a Google Maps link or coordinates above still resolves elevation, biome, and climate.
          </div>
        )}

        {resolving && (
          <div className="absolute inset-0 bg-[#FAF8F3]/90 flex items-center justify-center z-10">
            <div className="bg-white border border-[#DED8CB] shadow-md flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium text-[#1B4332]">
              <Loader2 size={16} className="animate-spin" />
              Fetching elevation, rainfall &amp; biome profile...
            </div>
          </div>
        )}
      </div>

      {/* Resolved Geographic & Climate Telemetry */}
      {geoContext && (
        <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                <Compass size={14} />
                Detected Geographic Biome
              </div>
              <h4 className="font-display text-lg font-semibold text-[#1A1D1A] mt-0.5">
                {geoContext.biomeLabel}
              </h4>
              <p className="text-xs text-[#4A4E48] flex items-center gap-1.5 mt-1">
                <MapPin size={13} className="text-[#4A7C59] shrink-0" />
                <span>{geoContext.formattedAddress}</span>
              </p>
            </div>
            <div className="text-left sm:text-right font-mono-tabular text-xs text-[#7A7F78] shrink-0">
              {geoContext.latitude.toFixed(4)}, {geoContext.longitude.toFixed(4)}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#E2DDD2]">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#7A7F78]">Elevation</p>
              <p className="text-sm font-semibold font-mono-tabular text-[#1A1D1A] mt-0.5">
                {geoContext.elevationMeters !== null
                  ? `${Math.round(geoContext.elevationMeters)} m`
                  : 'Unavailable'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#7A7F78]">
                Annual Rainfall
              </p>
              <p className="text-sm font-semibold font-mono-tabular text-[#1A1D1A] mt-0.5">
                {geoContext.annualRainfallMm !== null
                  ? `~${Math.round(geoContext.annualRainfallMm)} mm/yr`
                  : 'Unavailable'}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#7A7F78]">
                Mean / Range Temp
              </p>
              <p className="text-sm font-semibold font-mono-tabular text-[#1A1D1A] mt-0.5">
                {geoContext.meanAnnualTempC !== null
                  ? `${geoContext.meanAnnualTempC.toFixed(1)}°C`
                  : 'Unavailable'}
                {geoContext.coldestMonthTempC !== null &&
                  geoContext.warmestMonthTempC !== null && (
                    <span className="text-xs font-normal text-[#7A7F78]">
                      {' '}
                      ({Math.round(geoContext.coldestMonthTempC)}–
                      {Math.round(geoContext.warmestMonthTempC)}°C)
                    </span>
                  )}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[#7A7F78]">
                Climate Moisture
              </p>
              <p className="text-sm font-semibold text-[#1A1D1A] mt-0.5">
                {formatInferredWater(geoContext.inferredWaterRegime)}
              </p>
            </div>
          </div>

          <div className="text-xs text-[#4A4E48] leading-relaxed space-y-1 pt-2 border-t border-[#E2DDD2]">
            <p>{geoContext.biomeSummary}</p>
            <p className="text-[#7A7F78]">
              {geoContext.climateZoneNotes} Source: {geoContext.climateDataSource}.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
