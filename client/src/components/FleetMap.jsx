import React, { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { TEAL_900, TEAL_500, TEAL_300, STATUS_OK, STATUS_WARN, STATUS_CRITICAL, STATUS_ORANGE, STATUS_PURPLE, OP_STATE_COLORS } from '../styles/chartPalette';

// Fix Leaflet's default icon broken URLs in Vite/bundled environments
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ── Operational state → marker colour mapping ─────────────────────────────────
// Vivid status colors read clearly over the teal-tinted dark map base.
const STATE_COLORS = {
  ...OP_STATE_COLORS,
  'In Service':              '#42be65',  // keep vivid green for map legibility
  'Out of Service':          '#fa4d56',  // vivid red for map legibility
  'Supervisor / Shutdown':   '#be95ff',  // purple administrative
};

// Ordered list for the legend (matches STATE_COLORS)
const LEGEND_ITEMS = [
  { state: 'In Service',              color: STATE_COLORS['In Service'] },
  { state: 'In Service (Degraded)',   color: STATE_COLORS['In Service (Degraded)'] },
  { state: 'In Service (Low Cash)',   color: STATE_COLORS['In Service (Low Cash)'] },
  { state: 'Out of Service',          color: STATE_COLORS['Out of Service'] },
  { state: 'Offline / Comm Loss',     color: STATE_COLORS['Offline / Comm Loss'] },
  { state: 'Supervisor / Shutdown',   color: STATE_COLORS['Supervisor / Shutdown'] },
];

/** Auto-fit map bounds to all visible markers on mount */
function FitBounds({ endpoints }) {
  const map = useMap();
  useEffect(() => {
    const coords = endpoints
      .filter((e) => e.Latitude && e.Longitude)
      .map((e) => [Number(e.Latitude), Number(e.Longitude)]);
    if (coords.length > 0) {
      map.fitBounds(coords, { padding: [48, 48] });
    }
  // Run once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** Apply CSS filter to the Leaflet tile pane to tint the Esri dark grey map toward #008080 teal.
 *  Esri Dark Gray Canvas is already near-black grey — we only need a gentle hue shift,
 *  no brightness reduction.  The sepia→hue-rotate trick lands cleanly on #008080.
 */
function TealTileFilter() {
  const map = useMap();
  useEffect(() => {
    // tilePane contains only base tile images — safe to filter independently of markers.
    // Recipe: sepia warms grey → brown, hue-rotate lands on the JBS #008080 teal hue,
    // saturate keeps it subtle (tinted dark grey, not vivid), brightness compensates.
    const pane = map.getPanes().tilePane;
    if (pane) {
      // sepia(0.4)         → shift grey to warm intermediate
      // hue-rotate(142deg) → rotate to land on #008080 teal (142° ≈ teal hue)
      // saturate(0.65)     → moderate saturation — readable but not garish
      // brightness(1.05)   → compensate for sepia darkening
      pane.style.filter = 'sepia(0.4) hue-rotate(142deg) saturate(0.65) brightness(1.05)';
    }
    return () => {
      if (pane) pane.style.filter = '';
    };
  }, [map]);
  return null;
}

/**
 * FleetMap — interactive Leaflet map showing ATM locations as colored CircleMarkers.
 *
 * Props:
 *   endpoints      {Array}    — endpoint location rows
 *   latestTelemetry{Object}   — map of Terminal_ID → most recent telemetry event
 *   onSelect       {Function} — called with the endpoint object when a marker is clicked
 *   theme          {string}   — 'g100' (dark) | 'white' (light)
 */
export default function FleetMap({ endpoints, latestTelemetry, onSelect, theme }) {
  const physicalEndpoints = endpoints.filter((e) => e.Latitude && e.Longitude);

  // Jordan center fallback
  const center = [31.9, 35.9];

  // Esri Dark Gray Canvas — the exact basemap from the ArcGIS webmap link provided.
  // Free public XYZ tile service, no API key needed for non-commercial/internal use.
  // TealTileFilter shifts the dark grey hue toward #008080 teal.
  const tileUrl         = 'https://services.arcgisonline.com/arcgis/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}';
  const tileAttribution = 'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, DeLorme, NAVTEQ';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>

      {/* ── Status Legend ─────────────────────────────────────────────────── */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem 1.25rem',
          padding: '0.65rem 1rem',
          background: 'rgba(73,179,178,0.07)',
          borderBottom: '1px solid rgba(73,179,178,0.18)',
          flexShrink: 0,
        }}
      >
        {LEGEND_ITEMS.map(({ state, color }) => (
          <span
            key={state}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.75rem',
              color: 'var(--cds-text-secondary, #c6c6c6)',
              letterSpacing: '0.01em',
            }}
          >
            {/* Dot with outer ring mirroring the marker style */}
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: color,
                flexShrink: 0,
                boxShadow: `0 0 0 2px rgba(0,0,0,0.5), 0 0 0 3px ${color}44`,
              }}
            />
            {state}
          </span>
        ))}
      </div>

      {/* ── Map ──────────────────────────────────────────────────────────── */}
      <div className="jbs-fleet-map" style={{ flex: 1, height: 'auto' }}>
        <MapContainer
          center={center}
          zoom={7}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom
          zoomControl
        >
          <TileLayer
            url={tileUrl}
            attribution={tileAttribution}
            maxZoom={16}
          />
          <TealTileFilter />
          <FitBounds endpoints={physicalEndpoints} />

          {physicalEndpoints.map((ep) => {
            const tel     = latestTelemetry[ep.Endpoint_ID];
            const state   = tel?.Operational_State || 'Unknown';
            const color   = STATE_COLORS[state] || '#8d8d8d';
            const uptime  = tel ? `${(Number(tel.Uptime_Pct_24h) * 100).toFixed(1)}%` : '—';
            const isLive  = state === 'In Service';

            return (
              <CircleMarker
                key={ep.Endpoint_ID}
                center={[Number(ep.Latitude), Number(ep.Longitude)]}
                radius={isLive ? 10 : 9}
                pathOptions={{
                  color:       'transparent',
                  fillColor:   color,
                  fillOpacity: 0.95,
                  weight:      0,
                }}
                eventHandlers={{
                  click:      () => onSelect?.(ep),
                  mouseover:  (e) => e.target.setStyle({ fillOpacity: 1 }),
                  mouseout:   (e) => e.target.setStyle({ fillOpacity: 0.95 }),
                }}
              >
                <Popup
                  offset={[0, -6]}
                  className="jbs-map-popup"
                >
                  <div style={{
                    fontFamily: "'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif",
                    fontSize: '0.8rem',
                    minWidth: '188px',
                    color: '#f4f4f4',
                    lineHeight: 1.5,
                  }}>
                    {/* Header strip */}
                    <div style={{
                      background: color,
                      margin: '-10px -15px 10px',
                      padding: '7px 15px',
                      borderRadius: '3px 3px 0 0',
                    }}>
                      <span style={{ fontWeight: 700, fontSize: '0.875rem', color: '#fff', letterSpacing: '0.01em' }}>
                        {ep.Endpoint_ID}
                      </span>
                    </div>

                    {/* Body */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div>
                        <span style={{ color: '#8d8d8d', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Location</span>
                        <div style={{ color: '#f4f4f4', marginTop: '1px' }}>{ep.Site_Location}</div>
                        <div style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>{ep.City}</div>
                      </div>

                      <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '2px 0' }} />

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#8d8d8d', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Status</span>
                        <span style={{
                          background: color + '33',
                          color: color,
                          border: `1px solid ${color}66`,
                          borderRadius: '12px',
                          padding: '1px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                        }}>
                          {state}
                        </span>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: '#8d8d8d', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>24h Uptime</span>
                        <span style={{ fontWeight: 700, color: isLive ? '#42be65' : TEAL_300 }}>{uptime}</span>
                      </div>

                      {ep.Endpoint_Type && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ color: '#8d8d8d', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Type</span>
                          <span style={{ color: '#c6c6c6' }}>{ep.Endpoint_Type}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
