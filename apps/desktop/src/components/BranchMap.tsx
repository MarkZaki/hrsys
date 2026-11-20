import React, { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { useTranslation } from 'react-i18next';
import { Box, Chip, Stack, Typography } from '@mui/material';

export interface MappedBranch {
  id: string;
  name: string;
  code: string;
  active: boolean;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  activeEmployees?: number;
}

const defaultCenter: [number, number] = [30.0444, 31.2357];

const markerIcon = L.divIcon({
  className: 'branch-map-marker',
  html: '<span></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 34],
  popupAnchor: [0, -31],
});

const FitMarkers: React.FC<{ branches: MappedBranch[] }> = ({ branches }) => {
  const map = useMap();
  useEffect(() => {
    const located = branches.filter((branch) => branch.latitude != null && branch.longitude != null);
    if (located.length === 1) {
      map.setView([located[0].latitude!, located[0].longitude!], 12, { animate: false });
    } else if (located.length > 1) {
      const bounds = L.latLngBounds(located.map((branch) => [branch.latitude!, branch.longitude!] as [number, number]));
      map.fitBounds(bounds, { padding: [34, 34], maxZoom: 12, animate: false });
    }
  }, [branches, map]);
  return null;
};

interface Props {
  branches: MappedBranch[];
  height?: number;
  interactive?: boolean;
}

const BranchMap: React.FC<Props> = ({ branches, height = 360, interactive = true }) => {
  const { t } = useTranslation();
  const located = useMemo(
    () => branches.filter((branch) => branch.latitude != null && branch.longitude != null),
    [branches],
  );
  const unlocated = useMemo(
    () => branches.filter((branch) => branch.latitude == null || branch.longitude == null),
    [branches],
  );

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={1} justifyContent="flex-end" useFlexGap flexWrap="wrap">
        <Chip size="small" label={`${located.length} / ${branches.length} ${t('branches').toLowerCase()}`} variant="outlined" />
        {branches.length > located.length && <Chip size="small" color="warning" label={`${branches.length - located.length} ${t('locationsMissing')}`} variant="outlined" />}
      </Stack>
      <Box sx={{ overflow: 'hidden', borderRadius: 3, border: 1, borderColor: 'divider' }}>
        <MapContainer
        center={defaultCenter}
        zoom={6}
        scrollWheelZoom={interactive}
        dragging={interactive}
        zoomControl={interactive}
        style={{ height, width: '100%', background: '#e7eeec' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitMarkers branches={located} />
        {located.map((branch) => (
          <Marker key={branch.id} position={[branch.latitude!, branch.longitude!]} icon={markerIcon}>
            <Popup>
              <Stack spacing={0.5} sx={{ minWidth: 140 }}>
                <Typography fontWeight={700}>{branch.name}</Typography>
                <Typography variant="caption" color="text.secondary">{branch.code}</Typography>
                {branch.address && <Typography variant="caption">{branch.address}</Typography>}
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.5 }}>
                  <Chip size="small" label={branch.active ? t('active') : t('inactive')} color={branch.active ? 'success' : 'default'} />
                  {branch.activeEmployees != null && <Typography variant="caption">{branch.activeEmployees} {t('employees').toLowerCase()}</Typography>}
                </Stack>
              </Stack>
            </Popup>
          </Marker>
        ))}
        </MapContainer>
      </Box>
      {unlocated.length > 0 && <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" alignItems="center">
        <Typography variant="caption" color="text.secondary">{t('locationsPending')}:</Typography>
        {unlocated.map((branch) => <Chip key={branch.id} size="small" label={branch.name} variant="outlined" />)}
      </Stack>}
    </Stack>
  );
};

export default BranchMap;
