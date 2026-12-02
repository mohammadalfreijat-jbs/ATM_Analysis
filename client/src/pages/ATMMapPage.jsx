import React, { useMemo } from 'react';
import { Grid, Column, Tile } from '@carbon/react';
import { useATMData } from '../hooks/useATMData';
import KPITile from '../components/KPITile';
import FleetMap from '../components/FleetMap';

export default function ATMMapPage({ theme }) {
  const { filteredEndpoints, telemetry } = useATMData();

  // Build latestTelemetry: { [Terminal_ID/Endpoint_ID]: most recent telemetry row }
  const latestTelemetry = useMemo(() => {
    const map = {};
    telemetry.forEach((e) => {
      const id = e.Terminal_ID;
      if (!map[id] || new Date(e.Timestamp_UTC) > new Date(map[id].Timestamp_UTC)) {
        map[id] = e;
      }
    });
    return map;
  }, [telemetry]);

  // KPIs
  const totalATMs = filteredEndpoints.length;
  const inService = filteredEndpoints.filter((e) => {
    const state = latestTelemetry[e.Endpoint_ID]?.Operational_State || '';
    return state.startsWith('In Service');
  }).length;
  const outOfService = filteredEndpoints.filter((e) => {
    const state = latestTelemetry[e.Endpoint_ID]?.Operational_State || '';
    return state === 'Out of Service' || state === 'Offline / Comm Loss';
  }).length;
  const withCoords = filteredEndpoints.filter((e) => e.Latitude && e.Longitude).length;

  return (
    <div className="jbs-page-content">
      <Grid>
        <Column sm={4} md={4} lg={4}>
          <KPITile title="Total ATMs" value={totalATMs} subtitle="Endpoints with location data" />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="In Service"
            value={inService}
            variant="success"
            subtitle="Active & degraded"
          />
        </Column>
        <Column sm={4} md={4} lg={4}>
          <KPITile
            title="Out of Service"
            value={outOfService}
            variant={outOfService > 0 ? 'critical' : 'success'}
            subtitle="Offline or comm loss"
            lowerIsBetter
          />
        </Column>
      </Grid>

      <div style={{ marginTop: '1.5rem' }} />

      <Tile style={{ padding: 0, overflow: 'hidden', borderTop: '3px solid #49B3B2' }}>
        {/* jbs-map-fullpage overrides the fixed 400px height on .jbs-fleet-map */}
        <div className="jbs-map-fullpage" style={{ height: '70vh' }}>
          <FleetMap
            endpoints={filteredEndpoints}
            latestTelemetry={latestTelemetry}
            theme={theme}
          />
        </div>
      </Tile>
    </div>
  );
}
