const STOCKWELL = { lat: 51.4725, lon: -0.1222 };
const MATHEW = { lat: 53.4061, lon: -2.9876 };

const $ = id => document.getElementById(id);
const statusEl = $("status");
const nodeName = $("nodeName");
const nodeType = $("nodeType");
const signalText = $("signalText");
const meterFill = $("meterFill");
const distanceEl = $("distance");
const bearingEl = $("bearing");
const zoneEl = $("zone");
const lineDistanceEl = $("lineDistance");
const reportEl = $("report");
const nodeList = $("nodeList");

renderNodeList();

$("locateBtn").addEventListener("click", () => {
  if (!navigator.geolocation) {
    statusEl.textContent = "GPS NOT AVAILABLE";
    return;
  }
  statusEl.textContent = "SCANNING";
  navigator.geolocation.getCurrentPosition(
    pos => scan(pos.coords.latitude, pos.coords.longitude),
    err => {
      statusEl.textContent = "SIGNAL REFUSED";
      reportEl.textContent = "iPhone note: GPS needs HTTPS. Publish through GitHub Pages and open the live link, not the local file.";
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
  );
});

$("manualBtn").addEventListener("click", () => {
  const lat = parseFloat($("latInput").value);
  const lon = parseFloat($("lonInput").value);
  if (Number.isFinite(lat) && Number.isFinite(lon)) scan(lat, lon);
  else statusEl.textContent = "ENTER VALID COORDINATES";
});

function scan(lat, lon) {
  const here = { lat, lon };
  const nearestNode = window.K_NODES
    .map(n => ({...n, distanceKm: haversine(here, n), bearing: bearingTo(here, n)}))
    .sort((a, b) => a.distanceKm - b.distanceKm)[0];

  const linePoint = nearestPointOnSegment(here, STOCKWELL, MATHEW);
  const lineMiles = haversine(here, linePoint) * 0.621371;
  const miles = nearestNode.distanceKm * 0.621371;
  const signal = signalStrength(miles, lineMiles, nearestNode.type);
  const zone = zoneName(miles, lineMiles);

  statusEl.textContent = "K-NODE DETECTED";
  nodeName.textContent = nearestNode.name;
  nodeType.textContent = nearestNode.type;
  signalText.textContent = `${signal}%`;
  meterFill.style.width = `${signal}%`;

  distanceEl.textContent = formatDistanceMiles(miles);
  bearingEl.textContent = miles < 0.03 ? "HERE" : `${Math.round(nearestNode.bearing)}°`;
  zoneEl.textContent = zone;
  lineDistanceEl.textContent = formatDistanceMiles(lineMiles);

  reportEl.textContent = makeReport(nearestNode, miles, lineMiles, signal, zone);
  highlightNode(nearestNode.id);
}

function signalStrength(miles, lineMiles, type) {
  let score = 100 - Math.min(80, miles * 8);
  score += Math.max(0, 23 - lineMiles) * 1.2;
  if (/Primary|Origin|Terminal|Ritual/.test(type)) score += 10;
  return Math.max(1, Math.min(99, Math.round(score)));
}

function zoneName(nodeMiles, lineMiles) {
  if (nodeMiles <= 0.023) return "INSIDE THE NODE";
  if (nodeMiles <= 0.23) return "HOT NODE";
  if (nodeMiles <= 2.3) return "ACTIVE FIELD";
  if (lineMiles <= 2.3) return "K-LINE KORRIDOR";
  if (nodeMiles <= 23) return "OUTER HUM";
  return "DISTANT STATIC";
}

function makeReport(n, miles, lineMiles, signal, zone) {
  if (miles <= 0.023) return `You are effectively standing inside ${n.name}. ${n.description} Signal is extreme. Do not unfold a map unless prepared for consequences.`;
  if (miles <= 2.3) return `${n.name} is close enough for field activity. ${n.description} You are in the ${zone}. Keep watch for orange furniture, low coincidences and sudden ceremonial usefulness.`;
  if (lineMiles <= 2.3) return `Nearest node: ${n.name}. ${n.description} You are within 2.3 miles of THE K-LINE itself, so node pressure may arrive sideways.`;
  if (signal > 70) return `${n.name} is exerting unusual pull despite distance. ${n.description} The detector recommends quiet attention and a 23-second pause.`;
  return `Nearest known node: ${n.name}. ${n.description} Signal is present but not dominant. Move towards bearing ${Math.round(n.bearing)}° to increase reception.`;
}

function renderNodeList() {
  nodeList.innerHTML = "";
  window.K_NODES.forEach(n => {
    const card = document.createElement("div");
    card.className = "node-card";
    card.dataset.id = n.id;
    card.innerHTML = `<strong>${escapeHtml(n.name)}</strong><span>${escapeHtml(n.type)} · ${n.lat.toFixed(4)}, ${n.lon.toFixed(4)}</span><p>${escapeHtml(n.description)}</p>`;
    nodeList.appendChild(card);
  });
}

function highlightNode(id) {
  document.querySelectorAll(".node-card").forEach(c => c.style.outline = "");
  const el = document.querySelector(`.node-card[data-id="${CSS.escape(id)}"]`);
  if (el) {
    el.style.outline = "2px solid #ff8a2b";
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function formatDistanceMiles(miles) {
  if (miles < 0.1) return `${Math.round(miles * 5280)} ft`;
  if (miles < 10) return `${miles.toFixed(2)} mi`;
  return `${Math.round(miles)} mi`;
}

function nearestPointOnSegment(p, a, b) {
  const lat0 = (a.lat + b.lat + p.lat) / 3 * Math.PI/180;
  const ax = a.lon * Math.cos(lat0), ay = a.lat;
  const bx = b.lon * Math.cos(lat0), by = b.lat;
  const px = p.lon * Math.cos(lat0), py = p.lat;
  const abx = bx - ax, aby = by - ay;
  const apx = px - ax, apy = py - ay;
  let t = (apx*abx + apy*aby) / (abx*abx + aby*aby);
  t = Math.max(0, Math.min(1, t));
  const x = ax + t*abx;
  const y = ay + t*aby;
  return { lat: y, lon: x / Math.cos(lat0), t };
}

function haversine(a, b) {
  const R = 6371;
  const dLat = deg(b.lat - a.lat);
  const dLon = deg(b.lon - a.lon);
  const lat1 = deg(a.lat), lat2 = deg(b.lat);
  const h = Math.sin(dLat/2)**2 + Math.cos(lat1)*Math.cos(lat2)*Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function bearingTo(a, b) {
  const lat1 = deg(a.lat), lat2 = deg(b.lat), dLon = deg(b.lon - a.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1)*Math.sin(lat2) - Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLon);
  return (Math.atan2(y, x) * 180/Math.PI + 360) % 360;
}

function deg(n){ return n * Math.PI / 180; }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
