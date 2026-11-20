import React, { useEffect } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Box, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

const fallbackCenter: [number, number] = [30.0444, 31.2357];
const pickerIcon = L.divIcon({ className: 'branch-map-marker', html: '<span></span>', iconSize: [28, 36], iconAnchor: [14, 34] });

interface Props {
  latitude: number | null;
  longitude: number | null;
  onChange: (latitude: number, longitude: number) => void;
}

const ClickToChoose: React.FC<{ onChange: Props['onChange'] }> = ({ onChange }) => {
  useMapEvents({ click: (event) => onChange(event.latlng.lat, event.latlng.lng) });
  return null;
};

const MoveToSelection: React.FC<{ latitude: number | null; longitude: number | null }> = ({ latitude, longitude }) => {
  const map = useMap();
  useEffect(() => {
    if (latitude != null && longitude != null) map.setView([latitude, longitude], Math.max(map.getZoom(), 12));
  }, [latitude, longitude, map]);
  return null;
};

const BranchLocationPicker: React.FC<Props> = ({ latitude, longitude, onChange }) => {
  const { t } = useTranslation();
  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{t('mapPickLocation')}</Typography>
      <Box sx={{ overflow: 'hidden', border: 1, borderColor: 'divider', borderRadius: 2.5 }}>
        <MapContainer
          center={latitude != null && longitude != null ? [latitude, longitude] : fallbackCenter}
          zoom={latitude != null && longitude != null ? 12 : 6}
          scrollWheelZoom
          style={{ height: 240, width: '100%', background: '#e7eeec' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToChoose onChange={onChange} />
          <MoveToSelection latitude={latitude} longitude={longitude} />
          {latitude != null && longitude != null && <Marker position={[latitude, longitude]} icon={pickerIcon} />}
        </MapContainer>
      </Box>
    </Box>
  );
};

export default BranchLocationPicker;
