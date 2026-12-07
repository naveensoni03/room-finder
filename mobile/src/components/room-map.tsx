import { WebView } from 'react-native-webview';
export type MapRoom = { id: number; title: string; latitude: number; longitude: number; price: string };
export function mapHtml(rooms: MapRoom[], center?: { latitude: number; longitude: number }) {
    const points = JSON.stringify(rooms).replace(/</g, '\\u003c');
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0}.leaflet-tile{filter:contrast(1.12) saturate(1.08)}.leaflet-control-zoom a{width:42px!important;height:42px!important;line-height:42px!important;font-size:24px!important}.leaflet-popup-content{font-size:16px;line-height:1.45}button{padding:12px;background:#A35131;color:white;border:0;border-radius:8px;font-size:15px}</style></head><body><div id="map"></div><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>
    const points=${points};const map=L.map('map').setView([${center?.latitude ?? 22.5},${center?.longitude ?? 78.9}],${center ? 12 : 4});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,detectRetina:true,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
    const bounds=[];points.forEach(p=>{const marker=L.marker([p.latitude,p.longitude]).addTo(map);bounds.push([p.latitude,p.longitude]);const popup=document.createElement('div');const title=document.createElement('p');title.textContent=p.title+' · ₹'+p.price+'/mo';popup.appendChild(title);const button=document.createElement('button');button.textContent='View room';button.onclick=()=>{if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(String(p.id));else window.parent.postMessage({roomfinderRoom:p.id},'*');};popup.appendChild(button);marker.bindPopup(popup);});
    ${center ? `L.circleMarker([${center.latitude},${center.longitude}],{color:'#1675C2',radius:8}).addTo(map).bindPopup('Your approximate location');` : "if(bounds.length)map.fitBounds(bounds,{padding:[30,30],maxZoom:14});"}
    </script></body></html>`;
}
export default function RoomMap({ rooms, center, onRoom }: { rooms: MapRoom[]; center?: { latitude: number; longitude: number }; onRoom: (id: number) => void }) {
    return <WebView style={{ flex: 1 }} source={{ html: mapHtml(rooms, center), baseUrl: 'https://www.openstreetmap.org' }} originWhitelist={['https://*', 'about:blank']} javaScriptEnabled mixedContentMode="never" onMessage={event => { const id = Number(event.nativeEvent.data); if (rooms.some(room => room.id === id)) onRoom(id); }} onShouldStartLoadWithRequest={request => request.url === 'about:blank' || request.url.startsWith('https://www.openstreetmap.org')} />;
}
