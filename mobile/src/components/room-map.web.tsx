import { useMemo } from 'react';
type MapRoom = { id: number; title: string; latitude: number; longitude: number; price: string };
// Web uses the OSM embed and the accessible room list below the map for navigation.
export default function RoomMap({ rooms, center }: { rooms: MapRoom[]; center?: { latitude: number; longitude: number }; onRoom: (id: number) => void }) {
    const coordinate = center ?? rooms[0] ?? { latitude: 22.5, longitude: 78.9 };
    const url = useMemo(() => `https://www.openstreetmap.org/export/embed.html?bbox=${coordinate.longitude - 0.08},${coordinate.latitude - 0.08},${coordinate.longitude + 0.08},${coordinate.latitude + 0.08}&layer=mapnik&marker=${coordinate.latitude},${coordinate.longitude}`, [coordinate.latitude, coordinate.longitude]);
    return <iframe title="Room locations on OpenStreetMap" src={url} style={{ border: 0, width: '100%', height: '100%' }} />;
}
