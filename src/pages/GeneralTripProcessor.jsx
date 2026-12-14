// import React, { useState, useEffect, useMemo } from 'react';
// import * as XLSX from 'xlsx';
// import {
//   Upload, Play, Download, FileSpreadsheet,
//   MapPin, CheckCircle2, AlertCircle, Navigation, RotateCcw, Loader2, Filter
// } from 'lucide-react';

// const EARTH_RADIUS_M = 6371000.0;

// // Default calibration point on LOADING side (client provided)
// const DEFAULT_LOADING_POINT = {
//   latitude: 22.32115,
//   longitude: 82.65352,
// };

// // Default boundary coordinates from Boundary line1.kml [lon, lat]
// const DEFAULT_BOUNDARY_COORDS = [
//   [82.64966264564997, 22.33467800191211],
//   [82.65059824486633, 22.32890906338424],
//   [82.65176767503674, 22.32642024405503],
//   [82.65382148420177, 22.32506115602197],
//   [82.65898019117137, 22.32320836577648],
//   [82.6623309419314, 22.32302331537531],
//   [82.66456515359265, 22.32296996816192],
//   [82.66699843699921, 22.32312008478754],
//   [82.66895500296896, 22.32278188479397],
//   [82.6723354107381, 22.32273379500245],
//   [82.67386992698972, 22.32265539251172],
// ];

// const STORAGE_KEY = 'boundary_trip_processor_config_v1';

// const haversineMeters = (lat1, lon1, lat2, lon2) => {
//   const p = Math.PI / 180.0;
//   const a =
//     Math.sin(((lat2 - lat1) * p) / 2.0) ** 2 +
//     Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(((lon2 - lon1) * p) / 2.0) ** 2;
//   const clamped = Math.min(1.0, Math.max(0.0, a));
//   const c = 2.0 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1.0 - clamped));
//   return EARTH_RADIUS_M * c;
// };

// // Matches VBA SignedDistance: locally projected point-to-segment distance with signed side
// const signedDistanceMeters = (lat, lon, boundaryLonLat) => {
//   const deg2rad = Math.PI / 180.0;
//   const cosLat = Math.cos(lat * deg2rad);
//   const px = lon * cosLat * deg2rad * EARTH_RADIUS_M;
//   const py = lat * deg2rad * EARTH_RADIUS_M;

//   let best = 1e30;
//   let signedRes = 0.0;

//   for (let i = 0; i < boundaryLonLat.length - 1; i++) {
//     const lon1 = Number(boundaryLonLat[i][0]);
//     const lat1 = Number(boundaryLonLat[i][1]);
//     const lon2 = Number(boundaryLonLat[i + 1][0]);
//     const lat2 = Number(boundaryLonLat[i + 1][1]);

//     const ax = lon1 * cosLat * deg2rad * EARTH_RADIUS_M;
//     const ay = lat1 * deg2rad * EARTH_RADIUS_M;
//     const bx = lon2 * cosLat * deg2rad * EARTH_RADIUS_M;
//     const by = lat2 * deg2rad * EARTH_RADIUS_M;

//     const abx = bx - ax;
//     const aby = by - ay;
//     const denom = abx * abx + aby * aby + 0.0000001;
//     let t = ((px - ax) * abx + (py - ay) * aby) / denom;
//     if (t < 0) t = 0;
//     else if (t > 1) t = 1;

//     const projX = ax + t * abx;
//     const projY = ay + t * aby;
//     const d = Math.hypot(px - projX, py - projY);
//     const cross = abx * (py - ay) - aby * (px - ax);
//     const sd = cross < 0 ? -d : d;

//     if (d < best) {
//       best = d;
//       signedRes = sd;
//     }
//   }

//   return signedRes;
// };

// // Parse all <coordinates> blocks inside uploaded KML
// const parseKmlCoordinatesText = (xmlText) => {
//   const matches = [...String(xmlText).matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)];
//   if (!matches.length) return [];

//   const pts = [];
//   for (const m of matches) {
//     const tokens = (m[1] || '').trim().split(/\s+/);
//     for (const tok of tokens) {
//       if (!tok) continue;
//       const parts = tok.split(',');
//       if (parts.length >= 2) {
//         const lon = Number(parts[0]);
//         const lat = Number(parts[1]);
//         if (!Number.isNaN(lon) && !Number.isNaN(lat)) {
//           pts.push([lon, lat]);
//         }
//       }
//     }
//   }
//   return pts;
// };

// // Robust timestamp parser (handles Excel serial numbers, ISO strings, and DD/MM/YYYY HH:mm:ss)
// const parseTimestampMs = (val) => {
//   if (val === null || val === undefined || val === '') return NaN;

//   if (typeof val === 'number' && val > 20000 && val < 100000) {
//     const utcDays = Math.floor(val - 25569);
//     const utcValue = utcDays * 86400;
//     const fractionalDay = val - Math.floor(val) + 0.0000001;
//     let totalSeconds = Math.floor(86400 * fractionalDay);
//     const seconds = totalSeconds % 60;
//     totalSeconds -= seconds;
//     const hours = Math.floor(totalSeconds / 3600);
//     const minutes = Math.floor(totalSeconds / 60) % 60;
//     return (utcValue + hours * 3600 + minutes * 60 + seconds) * 1000;
//   }

//   const str = String(val).trim();
//   const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
//   if (dmyMatch) {
//     const day = Number(dmyMatch[1]);
//     const month = Number(dmyMatch[2]) - 1;
//     const year = Number(dmyMatch[3]);
//     const hour = Number(dmyMatch[4] || 0);
//     const min = Number(dmyMatch[5] || 0);
//     const sec = Number(dmyMatch[6] || 0);
//     return new Date(year, month, day, hour, min, sec).getTime();
//   }

//   const d = new Date(str).getTime();
//   return Number.isNaN(d) ? NaN : d;
// };

// const formatDateTime = (ms) => {
//   if (Number.isNaN(ms)) return '';
//   const d = new Date(ms);
//   const pad = (n) => String(n).padStart(2, '0');
//   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
// };

// // Matches VBA IsExcludedVehicle: excludes names starting with E, H, or P, or containing "camp"
// const isExcludedVehicle = (vehicleName) => {
//   const s = String(vehicleName || '').trim().toLowerCase();
//   if (!s) return true;
//   return (
//     s.startsWith('e') ||
//     s.startsWith('h') ||
//     s.startsWith('p') ||
//     s.includes('camp')
//   );
// };

// const safeFileName = (s) => String(s).replace(/[\\/:*?"<>|]/g, '_');

// const xmlEscape = (s) =>
//   String(s)
//     .replace(/&/g, '&amp;')
//     .replace(/</g, '&lt;')
//     .replace(/>/g, '&gt;')
//     .replace(/"/g, '&quot;');

// const buildAutoFitSheet = (rows, minW = 12, maxW = 38) => {
//   const ws = XLSX.utils.json_to_sheet(rows);
//   if (!rows || !rows.length) return ws;
//   const headers = Object.keys(rows[0]);
//   ws['!cols'] = headers.map((header) => {
//     const maxLen = Math.max(
//       header.length,
//       ...rows.slice(0, 300).map((r) => String(r[header] ?? '').length)
//     );
//     return { wch: Math.min(Math.max(maxLen + 4, minW), maxW) };
//   });
//   return ws;
// };

// const GeneralTripProcessor = () => {
//   const [config, setConfig] = useState(() => {
//     try {
//       const saved = localStorage.getItem(STORAGE_KEY);
//       if (saved) {
//         const parsed = JSON.parse(saved);
//         return {
//           loadingLat: parsed.loadingLat ?? DEFAULT_LOADING_POINT.latitude,
//           loadingLon: parsed.loadingLon ?? DEFAULT_LOADING_POINT.longitude,
//           boundaryName: parsed.boundaryName || 'Boundary line1.kml',
//           boundaryCoords:
//             Array.isArray(parsed.boundaryCoords) && parsed.boundaryCoords.length >= 2
//               ? parsed.boundaryCoords
//               : DEFAULT_BOUNDARY_COORDS,
//         };
//       }
//     } catch {
//       // ignore storage errors
//     }
//     return {
//       loadingLat: DEFAULT_LOADING_POINT.latitude,
//       loadingLon: DEFAULT_LOADING_POINT.longitude,
//       boundaryName: 'Boundary line1.kml',
//       boundaryCoords: DEFAULT_BOUNDARY_COORDS,
//     };
//   });

//   const [rawRows, setRawRows] = useState([]);
//   const [fileName, setFileName] = useState('');
//   const [trips, setTrips] = useState([]);
//   const [selectedVehicleFilter, setSelectedVehicleFilter] = useState('ALL');
//   const [error, setError] = useState('');
//   const [statusMsg, setStatusMsg] = useState('');
//   const [activeTab, setActiveTab] = useState('config');
//   const [processing, setProcessing] = useState(false);

//   useEffect(() => {
//     try {
//       localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
//     } catch (e) {
//       console.error(e);
//     }
//   }, [config]);

//   const handleKmlBoundaryUpload = (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     setError('');

//     const reader = new FileReader();
//     reader.onload = (evt) => {
//       const pts = parseKmlCoordinatesText(evt.target.result);
//       if (pts.length < 2) {
//         setError('Could not read at least two boundary coordinates from KML.');
//         return;
//       }
//       setConfig((prev) => ({
//         ...prev,
//         boundaryName: file.name,
//         boundaryCoords: pts,
//       }));
//       setStatusMsg(`Loaded ${pts.length} boundary points from "${file.name}" and saved to Loading_config.`);
//     };
//     reader.readAsText(file);
//   };

//   const resetConfig = () => {
//     setConfig({
//       loadingLat: DEFAULT_LOADING_POINT.latitude,
//       loadingLon: DEFAULT_LOADING_POINT.longitude,
//       boundaryName: 'Boundary line1.kml',
//       boundaryCoords: DEFAULT_BOUNDARY_COORDS,
//     });
//     setStatusMsg('Reset Loading_config to default client calibration point (22.32115, 82.65352) and Boundary line1.kml.');
//   };

//   const handleRawFileUpload = (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;

//     setError('');
//     setStatusMsg('');
//     setFileName(file.name);

//     const reader = new FileReader();
//     reader.onload = (evt) => {
//       try {
//         const data = new Uint8Array(evt.target.result);
//         const workbook = XLSX.read(data, { type: 'array' });

//         const targetSheetName =
//           workbook.SheetNames.find((n) => n.toLowerCase().replace(/\s+/g, '') === 'rawdata') ||
//           workbook.SheetNames[0];

//         const sheet = workbook.Sheets[targetSheetName];
//         const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

//         if (!jsonRows.length) {
//           setError('Uploaded file has no GPS records.');
//           setRawRows([]);
//           return;
//         }

//         const sampleKeys = Object.keys(jsonRows[0]).map((k) => k.trim().toLowerCase());
//         const hasLat = sampleKeys.includes('latitude');
//         const hasLon = sampleKeys.includes('longitude');
//         const hasTime =
//           sampleKeys.includes('fixtime') ||
//           sampleKeys.includes('devicetime') ||
//           sampleKeys.includes('servertime') ||
//           sampleKeys.includes('timestamp');
//         const hasVeh =
//           sampleKeys.includes('device_name') ||
//           sampleKeys.includes('vehicle') ||
//           sampleKeys.includes('vehiclename') ||
//           sampleKeys.includes('name') ||
//           sampleKeys.includes('truck name');

//         if (!hasLat || !hasLon || !hasTime || !hasVeh) {
//           setError('Required headers: latitude, longitude, time (fixtime/devicetime), and vehicle/device_name.');
//           setRawRows([]);
//           return;
//         }

//         const normalized = jsonRows.map((row, idx) => {
//           const lowerMap = {};
//           Object.keys(row).forEach((k) => {
//             lowerMap[k.trim().toLowerCase()] = row[k];
//           });

//           const rawTime =
//             lowerMap.fixtime ??
//             lowerMap.devicetime ??
//             lowerMap.servertime ??
//             lowerMap.timestamp;

//           const vehName = String(
//             lowerMap.device_name ||
//             lowerMap.vehicle ||
//             lowerMap.vehiclename ||
//             lowerMap['truck name'] ||
//             lowerMap.name ||
//             ''
//           ).trim();

//           return {
//             _excelRow: idx + 2,
//             vehicle: vehName,
//             timeRaw: rawTime,
//             timeMs: parseTimestampMs(rawTime),
//             latitude: Number(lowerMap.latitude),
//             longitude: Number(lowerMap.longitude),
//             io6: lowerMap.io6 !== undefined && lowerMap.io6 !== '' ? lowerMap.io6 : '',
//             io9: lowerMap.io9 !== undefined && lowerMap.io9 !== '' ? lowerMap.io9 : '',
//           };
//         });

//         setRawRows(normalized);
//         setStatusMsg(`Loaded ${normalized.length} GPS records from "${targetSheetName}". Click "Run Boundary Trips" to process.`);
//       } catch (err) {
//         console.error(err);
//         setError('Failed to parse file. Please upload a valid CSV, XLSX, or XLS file.');
//       }
//     };
//     reader.readAsArrayBuffer(file);
//   };

//   const runBoundaryCrossingTrips = () => {
//     setError('');
//     setStatusMsg('');
//     setProcessing(true);

//     setTimeout(() => {
//       try {
//         const refLat = Number(config.loadingLat);
//         const refLon = Number(config.loadingLon);

//         if (Number.isNaN(refLat) || Number.isNaN(refLon) || refLat === 0 || refLon === 0) {
//           setError('Please enter valid Latitude and Longitude for the LOADING-side calibration point.');
//           return;
//         }

//         if (!Array.isArray(config.boundaryCoords) || config.boundaryCoords.length < 2) {
//           setError('Boundary KML must contain at least two coordinates.');
//           return;
//         }

//         if (!rawRows.length) {
//           setError('Please upload an all-vehicles GPS Excel/CSV file first.');
//           return;
//         }

//         const refSign = signedDistanceMeters(refLat, refLon, config.boundaryCoords);
//         if (Math.abs(refSign) < 0.01) {
//           setError('Calibration point appears to be on the boundary. Choose a point clearly on the loading side.');
//           return;
//         }

//         const vehicleMap = new Map();
//         for (const row of rawRows) {
//           if (!row.vehicle || isExcludedVehicle(row.vehicle)) continue;
//           if (Number.isNaN(row.latitude) || Number.isNaN(row.longitude) || Number.isNaN(row.timeMs)) continue;
//           if (!vehicleMap.has(row.vehicle)) {
//             vehicleMap.set(row.vehicle, []);
//           }
//           vehicleMap.get(row.vehicle).push(row);
//         }

//         if (vehicleMap.size === 0) {
//           setError('No eligible vehicles found after filtering (E/H/P prefixes and Camp excluded).');
//           return;
//         }

//         const generatedTrips = [];
//         let tripNo = 0;

//         for (const [veh, rawPts] of vehicleMap.entries()) {
//           const pts = [...rawPts].sort((a, b) => a.timeMs - b.timeMs || a._excelRow - b._excelRow);
//           const n = pts.length;
//           if (n < 2) continue;

//           const side = new Array(n);
//           const dist = new Array(n);

//           for (let i = 0; i < n; i++) {
//             const sd = signedDistanceMeters(pts[i].latitude, pts[i].longitude, config.boundaryCoords);
//             dist[i] = sd;
//             side[i] = sd * refSign > 0 ? -1 : 1;
//           }

//           const runs = [];
//           let runStart = 0;
//           let curSide = side[0];
//           for (let i = 1; i < n; i++) {
//             if (side[i] !== curSide) {
//               runs.push({ side: curSide, start: runStart, end: i - 1 });
//               runStart = i;
//               curSide = side[i];
//             }
//           }
//           runs.push({ side: curSide, start: runStart, end: n - 1 });

//           let j = 0;
//           while (j < runs.length) {
//             if (runs[j].side === -1) {
//               let unloadingRunIdx = -1;
//               for (let k = j + 1; k < runs.length; k++) {
//                 if (runs[k].side === 1) {
//                   unloadingRunIdx = k;
//                   break;
//                 }
//               }

//               if (unloadingRunIdx !== -1) {
//                 let startIdx = runs[j].start;
//                 let maxLoadDist = -1;
//                 for (let i = runs[j].start; i <= runs[j].end; i++) {
//                   const ad = Math.abs(dist[i]);
//                   if (ad > maxLoadDist) {
//                     maxLoadDist = ad;
//                     startIdx = i;
//                   }
//                 }

//                 let endIdx = runs[unloadingRunIdx].start;
//                 let maxUnloadDist = -1;
//                 for (let i = runs[unloadingRunIdx].start; i <= runs[unloadingRunIdx].end; i++) {
//                   const ad = Math.abs(dist[i]);
//                   if (ad > maxUnloadDist) {
//                     maxUnloadDist = ad;
//                     endIdx = i;
//                   }
//                 }

//                 if (endIdx > startIdx) {
//                   let pathDist = 0;
//                   for (let i = startIdx + 1; i <= endIdx; i++) {
//                     pathDist += haversineMeters(
//                       pts[i - 1].latitude,
//                       pts[i - 1].longitude,
//                       pts[i].latitude,
//                       pts[i].longitude
//                     );
//                   }

//                   let durationMin = (pts[endIdx].timeMs - pts[startIdx].timeMs) / 60000.0;
//                   if (durationMin < 0) durationMin += 1440.0;

//                   tripNo += 1;
//                   const kmlFile = `${safeFileName(veh)}_BCTrip_${String(tripNo).padStart(3, '0')}.kml`;

//                   const coordList = [];
//                   for (let i = startIdx; i <= endIdx; i++) {
//                     coordList.push(`${pts[i].longitude},${pts[i].latitude},0`);
//                   }

//                   const placemarkXml = [
//                     `<Placemark><name>${xmlEscape(`${veh} Boundary Trip ${tripNo}`)}</name><styleUrl>#track</styleUrl><LineString><tessellate>1</tessellate><coordinates>${coordList.join(' ')}</coordinates></LineString></Placemark>`,
//                     `<Placemark><name>${xmlEscape(`${veh} Start (Row ${pts[startIdx]._excelRow})`)}</name><Point><coordinates>${pts[startIdx].longitude},${pts[startIdx].latitude},0</coordinates></Point></Placemark>`,
//                     `<Placemark><name>${xmlEscape(`${veh} End (Row ${pts[endIdx]._excelRow})`)}</name><Point><coordinates>${pts[endIdx].longitude},${pts[endIdx].latitude},0</coordinates></Point></Placemark>`,
//                   ].join('\n');

//                   generatedTrips.push({
//                     tripNo,
//                     vehicle: veh,
//                     startRow: pts[startIdx]._excelRow,
//                     startTime: formatDateTime(pts[startIdx].timeMs),
//                     startLat: pts[startIdx].latitude,
//                     startLon: pts[startIdx].longitude,
//                     startBoundaryDistM: Number(Math.abs(dist[startIdx]).toFixed(1)),
//                     startIo6: pts[startIdx].io6,
//                     startIo9: pts[startIdx].io9,
//                     endRow: pts[endIdx]._excelRow,
//                     endTime: formatDateTime(pts[endIdx].timeMs),
//                     endLat: pts[endIdx].latitude,
//                     endLon: pts[endIdx].longitude,
//                     endBoundaryDistM: Number(Math.abs(dist[endIdx]).toFixed(1)),
//                     endIo6: pts[endIdx].io6,
//                     endIo9: pts[endIdx].io9,
//                     pathDistM: Number(pathDist.toFixed(1)),
//                     leadKm: Number((pathDist / 1000.0).toFixed(2)),
//                     durationMin: Number(durationMin.toFixed(1)),
//                     kmlFile,
//                     placemarkXml,
//                   });
//                 }

//                 j = unloadingRunIdx + 1;
//               } else {
//                 j += 1;
//               }
//             } else {
//               j += 1;
//             }
//           }
//         }

//         setTrips(generatedTrips);
//         setSelectedVehicleFilter('ALL');
//         setActiveTab('summary');
//         setStatusMsg(
//           `Boundary crossing processing complete. ${generatedTrips.length} loaded trip(s) recorded across ${new Set(generatedTrips.map((t) => t.vehicle)).size} vehicle(s).`
//         );
//       } catch (err) {
//         console.error(err);
//         setError('Error while processing boundary trips.');
//       } finally {
//         setProcessing(false);
//       }
//     }, 30);
//   };

//   const vehicleSummary = useMemo(() => {
//     const map = new Map();
//     for (const t of trips) {
//       if (!map.has(t.vehicle)) {
//         map.set(t.vehicle, { vehicle: t.vehicle, totalTrips: 0, totalDistM: 0 });
//       }
//       const entry = map.get(t.vehicle);
//       entry.totalTrips += 1;
//       entry.totalDistM += Number(t.pathDistM) || 0;
//     }
//     return Array.from(map.values()).map((v) => ({
//       vehicle: v.vehicle,
//       totalTrips: v.totalTrips,
//       avgLeadKm: v.totalTrips > 0 ? Number((v.totalDistM / v.totalTrips / 1000.0).toFixed(2)) : 0,
//     }));
//   }, [trips]);

//   const filteredTrips = useMemo(() => {
//     if (selectedVehicleFilter === 'ALL') return trips;
//     return trips.filter((t) => t.vehicle === selectedVehicleFilter);
//   }, [trips, selectedVehicleFilter]);

//   const downloadCombinedKml = () => {
//     if (!trips.length) return;
//     const boundaryLineCoords = config.boundaryCoords
//       .map(([lon, lat]) => `${lon},${lat},0`)
//       .join(' ');

//     const boundaryPlacemark = `<Placemark><name>${xmlEscape(config.boundaryName)}</name><styleUrl>#boundary</styleUrl><LineString><tessellate>1</tessellate><coordinates>${boundaryLineCoords}</coordinates></LineString></Placemark>`;
//     const body = trips.map((t) => t.placemarkXml).join('\n');

//     const kml = [
//       `<?xml version="1.0" encoding="UTF-8"?>`,
//       `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>`,
//       `<name>All_Boundary_Trips</name>`,
//       `<Style id="track"><LineStyle><color>ff00ffff</color><width>4</width></LineStyle></Style>`,
//       `<Style id="boundary"><LineStyle><color>ffff0000</color><width>4</width></LineStyle></Style>`,
//       boundaryPlacemark,
//       body,
//       `</Document></kml>`,
//     ].join('\n');

//     const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
//     const url = URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = `All_Boundary_Trips_${new Date().toISOString().slice(0, 10)}.kml`;
//     document.body.appendChild(a);
//     a.click();
//     document.body.removeChild(a);
//     setTimeout(() => URL.revokeObjectURL(url), 1000);
//   };

//   const exportCompiledExcel = () => {
//     if (!trips.length) return;

//     const detailRows = trips.map((t) => ({
//       'Vehicle': t.vehicle,
//       'Trip No.': t.tripNo,
//       'Start Excel Row': t.startRow,
//       'Start Time': t.startTime,
//       'Start Latitude': t.startLat,
//       'Start Longitude': t.startLon,
//       'Start Boundary Distance (m)': t.startBoundaryDistM,
//       'Start IO6': t.startIo6,
//       'Start IO9': t.startIo9,
//       'End Excel Row': t.endRow,
//       'End Time': t.endTime,
//       'End Latitude': t.endLat,
//       'End Longitude': t.endLon,
//       'End Boundary Distance (m)': t.endBoundaryDistM,
//       'End IO6': t.endIo6,
//       'End IO9': t.endIo9,
//       'Path Distance (m)': t.pathDistM,
//       'Duration (min)': t.durationMin,
//       'KML File': t.kmlFile,
//     }));

//     const summaryRows = vehicleSummary.map((v) => ({
//       'Vehicle': v.vehicle,
//       'Total Trips': v.totalTrips,
//       'Average Lead (km)': v.avgLeadKm,
//     }));

//     const configRows = [
//       {
//         Parameter: 'Loading Calibration Latitude',
//         Value: Number(config.loadingLat),
//       },
//       {
//         Parameter: 'Loading Calibration Longitude',
//         Value: Number(config.loadingLon),
//       },
//       {
//         Parameter: 'Boundary KML File',
//         Value: config.boundaryName,
//       },
//       {
//         Parameter: 'Boundary Coordinate Count',
//         Value: config.boundaryCoords.length,
//       },
//     ];

//     const wb = XLSX.utils.book_new();
//     const wsTrips = buildAutoFitSheet(detailRows, 12, 34);
//     const wsSummary = buildAutoFitSheet(summaryRows, 16, 30);
//     const wsConfig = buildAutoFitSheet(configRows, 20, 42);

//     XLSX.utils.book_append_sheet(wb, wsTrips, 'BoundaryTrips');
//     XLSX.utils.book_append_sheet(wb, wsSummary, 'VehicleSummary');
//     XLSX.utils.book_append_sheet(wb, wsConfig, 'Loading_config');
//     XLSX.writeFile(wb, `All_Truck_Boundary_Summary_${new Date().toISOString().slice(0, 10)}.xlsx`);
//   };

//   const overallAvgLeadKm = useMemo(() => {
//     if (!trips.length) return '0.00';
//     const sum = trips.reduce((acc, t) => acc + t.pathDistM, 0);
//     return (sum / trips.length / 1000.0).toFixed(2);
//   }, [trips]);

//   return (
//     <div className="p-4 sm:p-6 lg:p-8 bg-slate-100/80 min-h-screen text-slate-800 w-full max-w-full overflow-x-hidden">
//       {/* Header */}
//       <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6 pb-4 border-b border-slate-200">
//         <div>
//           <div className="flex items-center gap-2 text-blue-600 text-xs font-bold tracking-wider uppercase mb-1">
//             <Navigation className="w-3.5 h-3.5" />
//             <span>Boundary Crossing Trip Identification Engine</span>
//           </div>
//           <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
//             Trip Processor (All Truck Summary)
//           </h1>
//           <p className="text-xs text-slate-500 mt-0.5">
//             Loading side → Unloading side boundary crossing with saved Loading_config, combined KML & compiled Excel export.
//           </p>
//         </div>

//         <div className="flex flex-wrap items-center gap-3">
//           <label className="cursor-pointer bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm transition-all">
//             <Upload size={15} className="text-blue-600" />
//             <span>{fileName ? `File: ${fileName}` : 'Upload All Vehicles Excel/CSV'}</span>
//             <input
//               type="file"
//               accept=".csv,.xlsx,.xls"
//               onChange={handleRawFileUpload}
//               className="hidden"
//             />
//           </label>

//           <button
//             type="button"
//             disabled={processing}
//             onClick={runBoundaryCrossingTrips}
//             className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-md transition-all cursor-pointer"
//           >
//             {processing ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
//             <span>{processing ? 'Processing...' : 'Run Boundary Trips'}</span>
//           </button>
//         </div>
//       </div>

//       {error && (
//         <div className="mb-5 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2.5">
//           <AlertCircle size={16} className="shrink-0 text-rose-600" />
//           <span>{error}</span>
//         </div>
//       )}

//       {statusMsg && (
//         <div className="mb-5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2.5">
//           <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
//           <span>{statusMsg}</span>
//         </div>
//       )}

//       {/* KPI Summary */}
//       <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
//         <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
//           <p className="text-[10px] font-bold text-slate-400 uppercase">GPS Records</p>
//           <p className="text-xl font-black text-slate-900 mt-1">{rawRows.length}</p>
//         </div>
//         <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
//           <p className="text-[10px] font-bold text-slate-400 uppercase">Total Loaded Trips</p>
//           <p className="text-xl font-black text-blue-600 mt-1">{trips.length}</p>
//         </div>
//         <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
//           <p className="text-[10px] font-bold text-slate-400 uppercase">Active Vehicles</p>
//           <p className="text-xl font-black text-emerald-600 mt-1">{vehicleSummary.length}</p>
//         </div>
//         <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
//           <p className="text-[10px] font-bold text-slate-400 uppercase">Avg Lead (km)</p>
//           <p className="text-xl font-black text-slate-900 mt-1">{overallAvgLeadKm} km</p>
//         </div>
//       </div>

//       {/* Tabs & Combined Downloads */}
//       <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
//         <div className="flex items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
//           <button
//             type="button"
//             onClick={() => setActiveTab('config')}
//             className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
//               activeTab === 'config'
//                 ? 'bg-blue-600 text-white shadow-sm'
//                 : 'text-slate-600 hover:bg-slate-100'
//             }`}
//           >
//             1. Loading_config ({config.boundaryCoords.length} pts)
//           </button>
//           <button
//             type="button"
//             onClick={() => setActiveTab('summary')}
//             className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
//               activeTab === 'summary'
//                 ? 'bg-blue-600 text-white shadow-sm'
//                 : 'text-slate-600 hover:bg-slate-100'
//             }`}
//           >
//             2. Vehicle & Trip Summary ({trips.length})
//           </button>
//         </div>

//         {trips.length > 0 && (
//           <div className="flex flex-wrap items-center gap-2">
//             <button
//               type="button"
//               onClick={downloadCombinedKml}
//               className="bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm cursor-pointer"
//             >
//               <Download size={14} />
//               <span>Download Combined KML ({trips.length})</span>
//             </button>
//             <button
//               type="button"
//               onClick={exportCompiledExcel}
//               className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer"
//             >
//               <FileSpreadsheet size={15} />
//               <span>Download Compiled Excel (.xlsx)</span>
//             </button>
//           </div>
//         )}
//       </div>

//       {/* TAB 1: Saved Loading_config */}
//       {activeTab === 'config' && (
//         <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
//           <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-slate-100">
//             <div>
//               <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
//                 <MapPin size={16} className="text-blue-600" /> Saved Loading_config
//               </h3>
//               <p className="text-[11px] text-slate-500 mt-0.5">
//                 Stored automatically; edit Loading Point coordinates or upload a new Boundary KML anytime.
//               </p>
//             </div>
//             <div className="flex flex-wrap items-center gap-2">
//               <label className="cursor-pointer px-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5">
//                 <Upload size={13} /> Change Boundary KML
//                 <input type="file" accept=".kml" onChange={handleKmlBoundaryUpload} className="hidden" />
//               </label>
//               <button
//                 type="button"
//                 onClick={resetConfig}
//                 className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
//               >
//                 <RotateCcw size={13} /> Reset to Client Default
//               </button>
//             </div>
//           </div>

//           <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//             <div>
//               <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
//                 Loading Point Latitude
//               </label>
//               <input
//                 type="number"
//                 step="any"
//                 value={config.loadingLat}
//                 onChange={(e) => setConfig((prev) => ({ ...prev, loadingLat: e.target.value }))}
//                 className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900"
//               />
//             </div>
//             <div>
//               <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
//                 Loading Point Longitude
//               </label>
//               <input
//                 type="number"
//                 step="any"
//                 value={config.loadingLon}
//                 onChange={(e) => setConfig((prev) => ({ ...prev, loadingLon: e.target.value }))}
//                 className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900"
//               />
//             </div>
//             <div>
//               <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
//                 Active Boundary KML
//               </label>
//               <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 truncate">
//                 {config.boundaryName} ({config.boundaryCoords.length} coords)
//               </div>
//             </div>
//           </div>
//         </div>
//       )}

//       {/* TAB 2: VehicleSummary + BoundaryTrips */}
//       {activeTab === 'summary' && (
//         <div className="space-y-6">
//           {/* Vehicle Summary */}
//           <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
//             <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">
//               VehicleSummary
//             </h3>
//             {vehicleSummary.length === 0 ? (
//               <p className="text-xs text-slate-400 py-4">No trips generated yet.</p>
//             ) : (
//               <div className="overflow-x-auto">
//                 <table className="w-full text-left text-xs text-slate-700">
//                   <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200">
//                     <tr>
//                       <th className="p-2.5">Vehicle</th>
//                       <th className="p-2.5">Total Trips</th>
//                       <th className="p-2.5">Average Lead (km)</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-slate-100 font-mono">
//                     {vehicleSummary.map((v) => (
//                       <tr
//                         key={v.vehicle}
//                         onClick={() =>
//                           setSelectedVehicleFilter((prev) => (prev === v.vehicle ? 'ALL' : v.vehicle))
//                         }
//                         className={`cursor-pointer transition-colors ${
//                           selectedVehicleFilter === v.vehicle ? 'bg-blue-50/80' : 'hover:bg-slate-50'
//                         }`}
//                       >
//                         <td className="p-2.5 font-sans font-bold text-slate-900">{v.vehicle}</td>
//                         <td className="p-2.5 font-bold text-blue-600">{v.totalTrips}</td>
//                         <td className="p-2.5">{v.avgLeadKm.toFixed(2)}</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>

//           {/* BoundaryTrips Detail Table */}
//           <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
//             <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
//               <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
//                 BoundaryTrips ({filteredTrips.length})
//               </h3>
//               {vehicleSummary.length > 0 && (
//                 <div className="flex items-center gap-2">
//                   <Filter size={13} className="text-slate-400" />
//                   <select
//                     value={selectedVehicleFilter}
//                     onChange={(e) => setSelectedVehicleFilter(e.target.value)}
//                     className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none"
//                   >
//                     <option value="ALL">All Vehicles ({trips.length} trips)</option>
//                     {vehicleSummary.map((v) => (
//                       <option key={v.vehicle} value={v.vehicle}>
//                         {v.vehicle} ({v.totalTrips} trips)
//                       </option>
//                     ))}
//                   </select>
//                 </div>
//               )}
//             </div>

//             {filteredTrips.length === 0 ? (
//               <p className="text-xs text-slate-400 py-4">Upload RawData and click "Run Boundary Trips".</p>
//             ) : (
//               <div className="overflow-x-auto">
//                 <table className="w-full text-left text-xs text-slate-700">
//                   <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200">
//                     <tr>
//                       <th className="p-2.5">Vehicle</th>
//                       <th className="p-2.5">Trip No.</th>
//                       <th className="p-2.5">Start Time</th>
//                       <th className="p-2.5">Start Dist (m)</th>
//                       <th className="p-2.5">End Time</th>
//                       <th className="p-2.5">End Dist (m)</th>
//                       <th className="p-2.5">Path Dist (m)</th>
//                       <th className="p-2.5">Duration (min)</th>
//                       <th className="p-2.5">KML File</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-slate-100 font-mono">
//                     {filteredTrips.map((t) => (
//                       <tr key={t.tripNo} className="hover:bg-slate-50">
//                         <td className="p-2.5 font-sans font-bold text-slate-900">{t.vehicle}</td>
//                         <td className="p-2.5">{t.tripNo}</td>
//                         <td className="p-2.5 text-[11px]">{t.startTime}</td>
//                         <td className="p-2.5">{t.startBoundaryDistM}</td>
//                         <td className="p-2.5 text-[11px]">{t.endTime}</td>
//                         <td className="p-2.5">{t.endBoundaryDistM}</td>
//                         <td className="p-2.5 font-bold text-blue-700">{t.pathDistM}</td>
//                         <td className="p-2.5">{t.durationMin}</td>
//                         <td className="p-2.5 font-sans text-[11px] text-slate-600">{t.kmlFile}</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// };

// export default GeneralTripProcessor;



// import React, { useState, useEffect, useRef, useMemo } from 'react';
// import axios from 'axios';
// import * as XLSX from 'xlsx';
// import {
//   Navigation,
//   Upload,
//   Play,
//   Loader2,
//   AlertCircle,
//   CheckCircle2,
//   Download,
//   FileSpreadsheet,
//   MapPin,
//   RotateCcw,
//   Filter,
//   Cpu,
//   Layers,
//   Search,
//   CheckSquare,
//   Square,
//   Calendar,
//   Clock,
//   X,
//   Truck,
//   Route,
//   Database,
//   Gauge,
// } from 'lucide-react';

// const MAX_NON_ADMIN_VEHICLES = 3;
// const MAX_NON_ADMIN_HOURS = 8;
// const MAX_NON_ADMIN_MS = MAX_NON_ADMIN_HOURS * 60 * 60 * 1000;

// const EARTH_RADIUS_M = 6371000.0;

// const DEFAULT_LOADING_POINT = {
//   latitude: 22.32115,
//   longitude: 82.65352,
// };

// const DEFAULT_BOUNDARY_COORDS = [
//   [82.64966264564997, 22.33467800191211],
//   [82.65059824486633, 22.32890906338424],
//   [82.65176767503674, 22.32642024405503],
//   [82.65382148420177, 22.32506115602197],
//   [82.65898019117137, 22.32320836577648],
//   [82.6623309419314, 22.32302331537531],
//   [82.66456515359265, 22.32296996816192],
//   [82.66699843699921, 22.32312008478754],
//   [82.66895500296896, 22.32278188479397],
//   [82.6723354107381, 22.32273379500245],
//   [82.67386992698972, 22.32265539251172],
// ];

// const STORAGE_KEY = 'boundary_trip_processor_config_v1';

// const getIsAdminUser = () => {
//   try {
//     const storedUser = JSON.parse(
//       localStorage.getItem('user') || localStorage.getItem('adminUser') || '{}'
//     );
//     const userRole = (storedUser.role || '').toLowerCase();
//     return (
//       userRole === 'admin' ||
//       storedUser.email === 'admin@trucktrak.com' ||
//       (storedUser.email || '').includes('admin') ||
//       Boolean(localStorage.getItem('adminToken'))
//     );
//   } catch {
//     return false;
//   }
// };

// const formatIstClock = (dateObj = new Date()) => {
//   return `${dateObj.toLocaleTimeString('en-IN', {
//     timeZone: 'Asia/Kolkata',
//     hour: '2-digit',
//     minute: '2-digit',
//     second: '2-digit',
//     hour12: true,
//   }).toUpperCase()} IST`;
// };

// const getCountdownStartSeconds = (truckCount, startVal, endVal) => {
//   let hoursSpan = 8;
//   if (startVal && endVal) {
//     const diffMs = new Date(endVal).getTime() - new Date(startVal).getTime();
//     if (!Number.isNaN(diffMs) && diffMs > 0) {
//       hoursSpan = Math.max(1, diffMs / (1000 * 60 * 60));
//     }
//   }
//   const complexityFactor = Math.min(hoursSpan / 8, 4);
//   const rawSec = 4 + truckCount * 0.08 * complexityFactor;
//   return Math.min(Math.max(Math.round(rawSec), 5), 60);
// };

// const haversineMeters = (lat1, lon1, lat2, lon2) => {
//   const p = Math.PI / 180.0;
//   const a =
//     Math.sin(((lat2 - lat1) * p) / 2.0) ** 2 +
//     Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(((lon2 - lon1) * p) / 2.0) ** 2;
//   const clamped = Math.min(1.0, Math.max(0.0, a));
//   const c = 2.0 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1.0 - clamped));
//   return EARTH_RADIUS_M * c;
// };

// const signedDistanceMeters = (lat, lon, boundaryLonLat) => {
//   const deg2rad = Math.PI / 180.0;
//   const cosLat = Math.cos(lat * deg2rad);
//   const px = lon * cosLat * deg2rad * EARTH_RADIUS_M;
//   const py = lat * deg2rad * EARTH_RADIUS_M;

//   let best = 1e30;
//   let signedRes = 0.0;

//   for (let i = 0; i < boundaryLonLat.length - 1; i++) {
//     const lon1 = Number(boundaryLonLat[i][0]);
//     const lat1 = Number(boundaryLonLat[i][1]);
//     const lon2 = Number(boundaryLonLat[i + 1][0]);
//     const lat2 = Number(boundaryLonLat[i + 1][1]);

//     const ax = lon1 * cosLat * deg2rad * EARTH_RADIUS_M;
//     const ay = lat1 * deg2rad * EARTH_RADIUS_M;
//     const bx = lon2 * cosLat * deg2rad * EARTH_RADIUS_M;
//     const by = lat2 * deg2rad * EARTH_RADIUS_M;

//     const abx = bx - ax;
//     const aby = by - ay;
//     const denom = abx * abx + aby * aby + 0.0000001;
//     let t = ((px - ax) * abx + (py - ay) * aby) / denom;
//     if (t < 0) t = 0;
//     else if (t > 1) t = 1;

//     const projX = ax + t * abx;
//     const projY = ay + t * aby;
//     const d = Math.hypot(px - projX, py - projY);
//     const cross = abx * (py - ay) - aby * (px - ax);
//     const sd = cross < 0 ? -d : d;

//     if (d < best) {
//       best = d;
//       signedRes = sd;
//     }
//   }

//   return signedRes;
// };

// const parseKmlCoordinatesText = (xmlText) => {
//   const matches = [...String(xmlText).matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)];
//   if (!matches.length) return [];

//   const pts = [];
//   for (const m of matches) {
//     const tokens = (m[1] || '').trim().split(/\s+/);
//     for (const tok of tokens) {
//       if (!tok) continue;
//       const parts = tok.split(',');
//       if (parts.length >= 2) {
//         const lon = Number(parts[0]);
//         const lat = Number(parts[1]);
//         if (!Number.isNaN(lon) && !Number.isNaN(lat)) {
//           pts.push([lon, lat]);
//         }
//       }
//     }
//   }
//   return pts;
// };

// const parseTimestampMs = (val) => {
//   if (val === null || val === undefined || val === '') return NaN;

//   if (typeof val === 'number' && val > 20000 && val < 100000) {
//     const utcDays = Math.floor(val - 25569);
//     const utcValue = utcDays * 86400;
//     const fractionalDay = val - Math.floor(val) + 0.0000001;
//     let totalSeconds = Math.floor(86400 * fractionalDay);
//     const seconds = totalSeconds % 60;
//     totalSeconds -= seconds;
//     const hours = Math.floor(totalSeconds / 3600);
//     const minutes = Math.floor(totalSeconds / 60) % 60;
//     return (utcValue + hours * 3600 + minutes * 60 + seconds) * 1000;
//   }

//   const str = String(val).trim();
//   const dmyMatch = str.match(
//     /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/
//   );
//   if (dmyMatch) {
//     const day = Number(dmyMatch[1]);
//     const month = Number(dmyMatch[2]) - 1;
//     const year = Number(dmyMatch[3]);
//     const hour = Number(dmyMatch[4] || 0);
//     const min = Number(dmyMatch[5] || 0);
//     const sec = Number(dmyMatch[6] || 0);
//     return new Date(year, month, day, hour, min, sec).getTime();
//   }

//   const d = new Date(str).getTime();
//   return Number.isNaN(d) ? NaN : d;
// };

// const formatDateTime = (ms) => {
//   if (Number.isNaN(ms)) return '';
//   const d = new Date(ms);
//   const pad = (n) => String(n).padStart(2, '0');
//   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
// };

// const isExcludedVehicle = (vehicleName) => {
//   const s = String(vehicleName || '').trim().toLowerCase();
//   if (!s) return true;
//   return (
//     s.startsWith('e') ||
//     s.startsWith('h') ||
//     s.startsWith('p') ||
//     s.includes('camp')
//   );
// };

// const safeFileName = (s) => String(s).replace(/[\\/:*?"<>|]/g, '_');

// const xmlEscape = (s) =>
//   String(s)
//     .replace(/&/g, '&amp;')
//     .replace(/</g, '&lt;')
//     .replace(/>/g, '&gt;')
//     .replace(/"/g, '&quot;');

// const buildAutoFitSheet = (rows, minW = 12, maxW = 38) => {
//   const ws = XLSX.utils.json_to_sheet(rows);
//   if (!rows || !rows.length) return ws;
//   const headers = Object.keys(rows[0]);
//   ws['!cols'] = headers.map((header) => {
//     const maxLen = Math.max(
//       header.length,
//       ...rows.slice(0, 300).map((r) => String(r[header] ?? '').length)
//     );
//     return { wch: Math.min(Math.max(maxLen + 4, minW), maxW) };
//   });
//   return ws;
// };

// const normalizeRawRecords = (jsonRows) => {
//   if (!Array.isArray(jsonRows) || !jsonRows.length) return [];
//   return jsonRows.map((row, idx) => {
//     const lowerMap = {};
//     Object.keys(row).forEach((k) => {
//       lowerMap[k.trim().toLowerCase()] = row[k];
//     });

//     const rawTime =
//       lowerMap.fixtime ??
//       lowerMap.devicetime ??
//       lowerMap.servertime ??
//       lowerMap.timestamp;

//     const vehName = String(
//       lowerMap.device_name ||
//         lowerMap.vehicle ||
//         lowerMap.vehiclename ||
//         lowerMap['truck name'] ||
//         lowerMap.name ||
//         ''
//     ).trim();

//     return {
//       _excelRow: idx + 2,
//       vehicle: vehName,
//       timeRaw: rawTime,
//       timeMs: parseTimestampMs(rawTime),
//       latitude: Number(lowerMap.latitude),
//       longitude: Number(lowerMap.longitude),
//       io6: lowerMap.io6 !== undefined && lowerMap.io6 !== '' ? lowerMap.io6 : '',
//       io9: lowerMap.io9 !== undefined && lowerMap.io9 !== '' ? lowerMap.io9 : '',
//     };
//   });
// };

// const GeneralTripProcessor = () => {
//   const isAdmin = getIsAdminUser();

//   const [config, setConfig] = useState(() => {
//     try {
//       const saved = localStorage.getItem(STORAGE_KEY);
//       if (saved) {
//         const parsed = JSON.parse(saved);
//         return {
//           loadingLat: parsed.loadingLat ?? DEFAULT_LOADING_POINT.latitude,
//           loadingLon: parsed.loadingLon ?? DEFAULT_LOADING_POINT.longitude,
//           boundaryName: parsed.boundaryName || 'Boundary line1.kml',
//           boundaryCoords:
//             Array.isArray(parsed.boundaryCoords) && parsed.boundaryCoords.length >= 2
//               ? parsed.boundaryCoords
//               : DEFAULT_BOUNDARY_COORDS,
//         };
//       }
//     } catch {
//       // ignore storage errors
//     }
//     return {
//       loadingLat: DEFAULT_LOADING_POINT.latitude,
//       loadingLon: DEFAULT_LOADING_POINT.longitude,
//       boundaryName: 'Boundary line1.kml',
//       boundaryCoords: DEFAULT_BOUNDARY_COORDS,
//     };
//   });

//   const [devices, setDevices] = useState([]);
//   const [selectedIds, setSelectedIds] = useState([]);
//   const [searchTerm, setSearchTerm] = useState('');
//   const [dropdownOpen, setDropdownOpen] = useState(false);
//   const [startDate, setStartDate] = useState('');
//   const [endDate, setEndDate] = useState('');

//   const [loading, setLoading] = useState(false);
//   const [progressText, setProgressText] = useState('');
//   const [countdownSec, setCountdownSec] = useState(0);
//   const [initialCountdownSec, setInitialCountdownSec] = useState(0);
//   const [istClock, setIstClock] = useState(() => formatIstClock());

//   const [rawRows, setRawRows] = useState([]);
//   const [fileName, setFileName] = useState('');
//   const [trips, setTrips] = useState([]);
//   const [selectedVehicleFilter, setSelectedVehicleFilter] = useState('ALL');
//   const [error, setError] = useState('');
//   const [statusMsg, setStatusMsg] = useState('');

//   const dropdownRef = useRef(null);
//   const timerIntervalRef = useRef(null);

//   useEffect(() => {
//     const fetchDevices = async () => {
//       try {
//         const res = await axios.get(`${import.meta.env.VITE_API_URL}/api/vehicles/live`);
//         setDevices(res.data || []);
//       } catch (err) {
//         console.error('Error fetching devices:', err);
//       }
//     };
//     fetchDevices();
//   }, []);

//   useEffect(() => {
//     const handleClickOutside = (e) => {
//       if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
//         setDropdownOpen(false);
//       }
//     };
//     document.addEventListener('mousedown', handleClickOutside);
//     return () => document.removeEventListener('mousedown', handleClickOutside);
//   }, []);

//   useEffect(() => {
//     return () => {
//       if (timerIntervalRef.current) {
//         clearInterval(timerIntervalRef.current);
//       }
//     };
//   }, []);

//   useEffect(() => {
//     try {
//       localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
//     } catch (e) {
//       console.error(e);
//     }
//   }, [config]);

//   const startCountdown = (truckCount, startVal, endVal) => {
//     if (timerIntervalRef.current) {
//       clearInterval(timerIntervalRef.current);
//     }
//     const startFrom = getCountdownStartSeconds(truckCount, startVal, endVal);
//     setInitialCountdownSec(startFrom);
//     setCountdownSec(startFrom);
//     setIstClock(formatIstClock(new Date()));

//     timerIntervalRef.current = setInterval(() => {
//       setIstClock(formatIstClock(new Date()));
//       setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
//     }, 1000);
//   };

//   const stopCountdown = () => {
//     if (timerIntervalRef.current) {
//       clearInterval(timerIntervalRef.current);
//       timerIntervalRef.current = null;
//     }
//   };

//   const isAllSelected = isAdmin && devices.length > 0 && selectedIds.length === devices.length;

//   const toggleDevice = (id) => {
//     const strId = String(id);
//     setSelectedIds((prev) => {
//       if (prev.includes(strId)) {
//         return prev.filter((item) => item !== strId);
//       }
//       if (!isAdmin && prev.length >= MAX_NON_ADMIN_VEHICLES) {
//         setError(
//           `Non-admin users can select a maximum of ${MAX_NON_ADMIN_VEHICLES} vehicles at a time.`
//         );
//         return prev;
//       }
//       setError('');
//       return [...prev, strId];
//     });
//   };

//   const handleToggleAll = () => {
//     if (!isAdmin) {
//       setError(
//         `Select All is available for Admin only. Non-admin users can select up to ${MAX_NON_ADMIN_VEHICLES} vehicles.`
//       );
//       return;
//     }
//     setError('');
//     if (isAllSelected) {
//       setSelectedIds([]);
//     } else {
//       setSelectedIds(devices.map((d) => String(d.traccar_id)));
//     }
//   };

//   const validateDateWindow = () => {
//     if (!startDate || !endDate) {
//       return 'Please select both Start Date & Time and End Date & Time.';
//     }
//     const startMs = new Date(startDate).getTime();
//     const endMs = new Date(endDate).getTime();
//     if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
//       return 'Please enter valid Start and End Date & Time values.';
//     }
//     if (endMs <= startMs) {
//       return 'End Date & Time must be after Start Date & Time.';
//     }
//     if (!isAdmin && endMs - startMs > MAX_NON_ADMIN_MS) {
//       return `Non-admin users can process a maximum window of ${MAX_NON_ADMIN_HOURS} hours at a time.`;
//     }
//     return '';
//   };

//   const filteredDevices = devices.filter((d) => {
//     const q = searchTerm.toLowerCase();
//     return (
//       String(d.name || '').toLowerCase().includes(q) ||
//       String(d.imei || '').toLowerCase().includes(q)
//     );
//   });

//   const selectedDevicesList = devices.filter((d) =>
//     selectedIds.includes(String(d.traccar_id))
//   );

//   const handleKmlBoundaryUpload = (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     setError('');

//     const reader = new FileReader();
//     reader.onload = (evt) => {
//       const pts = parseKmlCoordinatesText(evt.target.result);
//       if (pts.length < 2) {
//         setError('Could not read at least two boundary coordinates from KML.');
//         return;
//       }
//       setConfig((prev) => ({
//         ...prev,
//         boundaryName: file.name,
//         boundaryCoords: pts,
//       }));
//       setStatusMsg(`Loaded ${pts.length} boundary points from "${file.name}" and saved to Loading_config.`);
//     };
//     reader.readAsText(file);
//   };

//   const resetConfig = () => {
//     setConfig({
//       loadingLat: DEFAULT_LOADING_POINT.latitude,
//       loadingLon: DEFAULT_LOADING_POINT.longitude,
//       boundaryName: 'Boundary line1.kml',
//       boundaryCoords: DEFAULT_BOUNDARY_COORDS,
//     });
//     setStatusMsg(
//       'Reset Loading_config to default client calibration point (22.32115, 82.65352) and Boundary line1.kml.'
//     );
//   };

//   const computeBoundaryTrips = (recordsToProcess, sourceLabel = '') => {
//     const refLat = Number(config.loadingLat);
//     const refLon = Number(config.loadingLon);

//     if (Number.isNaN(refLat) || Number.isNaN(refLon) || refLat === 0 || refLon === 0) {
//       return { error: 'Please enter valid Latitude and Longitude for the LOADING-side calibration point.' };
//     }

//     if (!Array.isArray(config.boundaryCoords) || config.boundaryCoords.length < 2) {
//       return { error: 'Boundary KML must contain at least two coordinates.' };
//     }

//     if (!recordsToProcess.length) {
//       return { error: 'No GPS records available to process trips.' };
//     }

//     const refSign = signedDistanceMeters(refLat, refLon, config.boundaryCoords);
//     if (Math.abs(refSign) < 0.01) {
//       return {
//         error:
//           'Calibration point appears to be on the boundary. Choose a point clearly on the loading side.',
//       };
//     }

//     const vehicleMap = new Map();
//     for (const row of recordsToProcess) {
//       if (!row.vehicle || isExcludedVehicle(row.vehicle)) continue;
//       if (Number.isNaN(row.latitude) || Number.isNaN(row.longitude) || Number.isNaN(row.timeMs)) {
//         continue;
//       }
//       if (!vehicleMap.has(row.vehicle)) {
//         vehicleMap.set(row.vehicle, []);
//       }
//       vehicleMap.get(row.vehicle).push(row);
//     }

//     if (vehicleMap.size === 0) {
//       return {
//         error: 'No eligible vehicles found after filtering (E/H/P prefixes and Camp excluded).',
//       };
//     }

//     const generatedTrips = [];
//     let tripNo = 0;

//     for (const [veh, rawPts] of vehicleMap.entries()) {
//       const pts = [...rawPts].sort((a, b) => a.timeMs - b.timeMs || a._excelRow - b._excelRow);
//       const n = pts.length;
//       if (n < 2) continue;

//       const side = new Array(n);
//       const dist = new Array(n);

//       for (let i = 0; i < n; i++) {
//         const sd = signedDistanceMeters(pts[i].latitude, pts[i].longitude, config.boundaryCoords);
//         dist[i] = sd;
//         side[i] = sd * refSign > 0 ? -1 : 1;
//       }

//       const runs = [];
//       let runStart = 0;
//       let curSide = side[0];
//       for (let i = 1; i < n; i++) {
//         if (side[i] !== curSide) {
//           runs.push({ side: curSide, start: runStart, end: i - 1 });
//           runStart = i;
//           curSide = side[i];
//         }
//       }
//       runs.push({ side: curSide, start: runStart, end: n - 1 });

//       let j = 0;
//       while (j < runs.length) {
//         if (runs[j].side === -1) {
//           let unloadingRunIdx = -1;
//           for (let k = j + 1; k < runs.length; k++) {
//             if (runs[k].side === 1) {
//               unloadingRunIdx = k;
//               break;
//             }
//           }

//           if (unloadingRunIdx !== -1) {
//             let startIdx = runs[j].start;
//             let maxLoadDist = -1;
//             for (let i = runs[j].start; i <= runs[j].end; i++) {
//               const ad = Math.abs(dist[i]);
//               if (ad > maxLoadDist) {
//                 maxLoadDist = ad;
//                 startIdx = i;
//               }
//             }

//             let endIdx = runs[unloadingRunIdx].start;
//             let maxUnloadDist = -1;
//             for (let i = runs[unloadingRunIdx].start; i <= runs[unloadingRunIdx].end; i++) {
//               const ad = Math.abs(dist[i]);
//               if (ad > maxUnloadDist) {
//                 maxUnloadDist = ad;
//                 endIdx = i;
//               }
//             }

//             if (endIdx > startIdx) {
//               let pathDist = 0;
//               for (let i = startIdx + 1; i <= endIdx; i++) {
//                 pathDist += haversineMeters(
//                   pts[i - 1].latitude,
//                   pts[i - 1].longitude,
//                   pts[i].latitude,
//                   pts[i].longitude
//                 );
//               }

//               let durationMin = (pts[endIdx].timeMs - pts[startIdx].timeMs) / 60000.0;
//               if (durationMin < 0) durationMin += 1440.0;

//               tripNo += 1;
//               const kmlFile = `${safeFileName(veh)}_BCTrip_${String(tripNo).padStart(3, '0')}.kml`;

//               const coordList = [];
//               for (let i = startIdx; i <= endIdx; i++) {
//                 coordList.push(`${pts[i].longitude},${pts[i].latitude},0`);
//               }

//               const placemarkXml = [
//                 `<Placemark><name>${xmlEscape(`${veh} Boundary Trip ${tripNo}`)}</name><styleUrl>#track</styleUrl><LineString><tessellate>1</tessellate><coordinates>${coordList.join(' ')}</coordinates></LineString></Placemark>`,
//                 `<Placemark><name>${xmlEscape(`${veh} Start (Row ${pts[startIdx]._excelRow})`)}</name><Point><coordinates>${pts[startIdx].longitude},${pts[startIdx].latitude},0</coordinates></Point></Placemark>`,
//                 `<Placemark><name>${xmlEscape(`${veh} End (Row ${pts[endIdx]._excelRow})`)}</name><Point><coordinates>${pts[endIdx].longitude},${pts[endIdx].latitude},0</coordinates></Point></Placemark>`,
//               ].join('\n');

//               generatedTrips.push({
//                 tripNo,
//                 vehicle: veh,
//                 startRow: pts[startIdx]._excelRow,
//                 startTime: formatDateTime(pts[startIdx].timeMs),
//                 startLat: pts[startIdx].latitude,
//                 startLon: pts[startIdx].longitude,
//                 startBoundaryDistM: Number(Math.abs(dist[startIdx]).toFixed(1)),
//                 startIo6: pts[startIdx].io6,
//                 startIo9: pts[startIdx].io9,
//                 endRow: pts[endIdx]._excelRow,
//                 endTime: formatDateTime(pts[endIdx].timeMs),
//                 endLat: pts[endIdx].latitude,
//                 endLon: pts[endIdx].longitude,
//                 endBoundaryDistM: Number(Math.abs(dist[endIdx]).toFixed(1)),
//                 endIo6: pts[endIdx].io6,
//                 endIo9: pts[endIdx].io9,
//                 pathDistM: Number(pathDist.toFixed(1)),
//                 leadKm: Number((pathDist / 1000.0).toFixed(2)),
//                 durationMin: Number(durationMin.toFixed(1)),
//                 kmlFile,
//                 placemarkXml,
//               });
//             }

//             j = unloadingRunIdx + 1;
//           } else {
//             j += 1;
//           }
//         } else {
//           j += 1;
//         }
//       }
//     }

//     const prefix = sourceLabel ? `${sourceLabel} • ` : '';
//     return {
//       trips: generatedTrips,
//       status: `${prefix}${generatedTrips.length} loaded trip(s) generated across ${new Set(generatedTrips.map((t) => t.vehicle)).size} eligible vehicle(s).`,
//     };
//   };

//   const handleFetchAndGenerateTripReport = async (e) => {
//     e.preventDefault();
//     setError('');
//     setStatusMsg('');

//     if (selectedIds.length === 0) {
//       setError(
//         isAdmin
//           ? 'Please select "All Trucks" or at least one truck/device.'
//           : `Please select at least 1 truck (maximum ${MAX_NON_ADMIN_VEHICLES} vehicles).`
//       );
//       return;
//     }

//     if (!isAdmin && selectedIds.length > MAX_NON_ADMIN_VEHICLES) {
//       setError(
//         `Non-admin users can process a maximum of ${MAX_NON_ADMIN_VEHICLES} vehicles at a time.`
//       );
//       return;
//     }

//     const windowError = validateDateWindow();
//     if (windowError) {
//       setError(windowError);
//       return;
//     }

//     setLoading(true);
//     startCountdown(selectedIds.length, startDate, endDate);

//     try {
//       const formattedStart = startDate && startDate.length === 16 ? `${startDate}:00` : startDate;
//       const formattedEnd = endDate && endDate.length === 16 ? `${endDate}:00` : endDate;
//       const deviceParam = isAllSelected ? 'all' : selectedIds.join(',');

//       setProgressText(
//         isAllSelected
//           ? `Fetching GPS records for all ${devices.length} trucks...`
//           : `Fetching GPS records for ${selectedIds.length} selected truck(s)...`
//       );

//       const response = await axios.get(
//         `${import.meta.env.VITE_API_URL}/api/download_custom_csv`,
//         {
//           params: {
//             deviceId: deviceParam,
//             ...(formattedStart ? { startDate: formattedStart } : {}),
//             ...(formattedEnd ? { endDate: formattedEnd } : {}),
//           },
//           timeout: 300000,
//         }
//       );

//       const jsonRows = Array.isArray(response.data) ? response.data : [];
//       if (jsonRows.length === 0) {
//         setError('No GPS records returned for selected trucks & date/time range.');
//         return;
//       }

//       setProgressText('Identifying boundary crossing trips...');
//       const normalized = normalizeRawRecords(jsonRows);
//       setRawRows(normalized);
//       setFileName(
//         isAllSelected
//           ? `Live_All_Trucks (${startDate.slice(0, 10)})`
//           : `Live_${selectedIds.length}_Trucks (${startDate.slice(0, 10)})`
//       );

//       const result = computeBoundaryTrips(
//         normalized,
//         `${jsonRows.length.toLocaleString()} live GPS records fetched`
//       );

//       if (result.error) {
//         setError(result.error);
//         return;
//       }

//       setTrips(result.trips);
//       setSelectedVehicleFilter('ALL');
//       setStatusMsg(result.status);
//     } catch (err) {
//       console.error('Trip report generation error:', err);
//       const serverMsg = err?.response?.data?.error;
//       setError(`Failed to generate trip report: ${serverMsg || err?.message || 'Unknown error'}`);
//     } finally {
//       stopCountdown();
//       setLoading(false);
//       setProgressText('');
//       setCountdownSec(0);
//       setInitialCountdownSec(0);
//     }
//   };

//   const handleRawFileUpload = (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;

//     setError('');
//     setStatusMsg('');
//     setFileName(file.name);

//     const reader = new FileReader();
//     reader.onload = (evt) => {
//       try {
//         const data = new Uint8Array(evt.target.result);
//         const workbook = XLSX.read(data, { type: 'array' });

//         const targetSheetName =
//           workbook.SheetNames.find((n) => n.toLowerCase().replace(/\s+/g, '') === 'rawdata') ||
//           workbook.SheetNames[0];

//         const sheet = workbook.Sheets[targetSheetName];
//         const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

//         if (!jsonRows.length) {
//           setError('Uploaded file has no GPS records.');
//           setRawRows([]);
//           return;
//         }

//         const sampleKeys = Object.keys(jsonRows[0]).map((k) => k.trim().toLowerCase());
//         const hasLat = sampleKeys.includes('latitude');
//         const hasLon = sampleKeys.includes('longitude');
//         const hasTime =
//           sampleKeys.includes('fixtime') ||
//           sampleKeys.includes('devicetime') ||
//           sampleKeys.includes('servertime') ||
//           sampleKeys.includes('timestamp');
//         const hasVeh =
//           sampleKeys.includes('device_name') ||
//           sampleKeys.includes('vehicle') ||
//           sampleKeys.includes('vehiclename') ||
//           sampleKeys.includes('name') ||
//           sampleKeys.includes('truck name');

//         if (!hasLat || !hasLon || !hasTime || !hasVeh) {
//           setError(
//             'Required headers: latitude, longitude, time (fixtime/devicetime), and vehicle/device_name.'
//           );
//           setRawRows([]);
//           return;
//         }

//         const normalized = normalizeRawRecords(jsonRows);
//         setRawRows(normalized);
//         setStatusMsg(
//           `Loaded ${normalized.length} GPS records from "${targetSheetName}". Click "Re-Run Loaded Data" to process.`
//         );
//       } catch (err) {
//         console.error(err);
//         setError('Failed to parse file. Please upload a valid CSV, XLSX, or XLS file.');
//       }
//     };
//     reader.readAsArrayBuffer(file);
//   };

//   const runBoundaryCrossingTrips = () => {
//     setError('');
//     setStatusMsg('');
//     setLoading(true);
//     setProgressText('Processing boundary trips from loaded GPS records...');

//     setTimeout(() => {
//       try {
//         const result = computeBoundaryTrips(rawRows, `Loaded ${rawRows.length} records`);
//         if (result.error) {
//           setError(result.error);
//           return;
//         }
//         setTrips(result.trips);
//         setSelectedVehicleFilter('ALL');
//         setStatusMsg(result.status);
//       } catch (err) {
//         console.error(err);
//         setError('Error while processing boundary trips.');
//       } finally {
//         setLoading(false);
//         setProgressText('');
//       }
//     }, 30);
//   };

//   const vehicleSummary = useMemo(() => {
//     const map = new Map();
//     for (const t of trips) {
//       if (!map.has(t.vehicle)) {
//         map.set(t.vehicle, { vehicle: t.vehicle, totalTrips: 0, totalDistM: 0 });
//       }
//       const entry = map.get(t.vehicle);
//       entry.totalTrips += 1;
//       entry.totalDistM += Number(t.pathDistM) || 0;
//     }
//     return Array.from(map.values()).map((v) => ({
//       vehicle: v.vehicle,
//       totalTrips: v.totalTrips,
//       avgLeadKm: v.totalTrips > 0 ? Number((v.totalDistM / v.totalTrips / 1000.0).toFixed(2)) : 0,
//     }));
//   }, [trips]);

//   const filteredTrips = useMemo(() => {
//     if (selectedVehicleFilter === 'ALL') return trips;
//     return trips.filter((t) => t.vehicle === selectedVehicleFilter);
//   }, [trips, selectedVehicleFilter]);

//   const downloadCombinedKml = () => {
//     if (!trips.length) return;
//     const boundaryLineCoords = config.boundaryCoords
//       .map(([lon, lat]) => `${lon},${lat},0`)
//       .join(' ');

//     const boundaryPlacemark = `<Placemark><name>${xmlEscape(config.boundaryName)}</name><styleUrl>#boundary</styleUrl><LineString><tessellate>1</tessellate><coordinates>${boundaryLineCoords}</coordinates></LineString></Placemark>`;
//     const body = trips.map((t) => t.placemarkXml).join('\n');

//     const kml = [
//       `<?xml version="1.0" encoding="UTF-8"?>`,
//       `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>`,
//       `<name>All_Boundary_Trips</name>`,
//       `<Style id="track"><LineStyle><color>ff00ffff</color><width>4</width></LineStyle></Style>`,
//       `<Style id="boundary"><LineStyle><color>ffff0000</color><width>4</width></LineStyle></Style>`,
//       boundaryPlacemark,
//       body,
//       `</Document></kml>`,
//     ].join('\n');

//     const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
//     const url = URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = `All_Boundary_Trips_${new Date().toISOString().slice(0, 10)}.kml`;
//     document.body.appendChild(a);
//     a.click();
//     document.body.removeChild(a);
//     setTimeout(() => URL.revokeObjectURL(url), 1000);
//   };

//   const exportCompiledExcel = () => {
//     if (!trips.length) return;

//     const detailRows = trips.map((t) => ({
//       Vehicle: t.vehicle,
//       'Trip No.': t.tripNo,
//       'Start Excel Row': t.startRow,
//       'Start Time': t.startTime,
//       'Start Latitude': t.startLat,
//       'Start Longitude': t.startLon,
//       'Start Boundary Distance (m)': t.startBoundaryDistM,
//       'Start IO6': t.startIo6,
//       'Start IO9': t.startIo9,
//       'End Excel Row': t.endRow,
//       'End Time': t.endTime,
//       'End Latitude': t.endLat,
//       'End Longitude': t.endLon,
//       'End Boundary Distance (m)': t.endBoundaryDistM,
//       'End IO6': t.endIo6,
//       'End IO9': t.endIo9,
//       'Path Distance (m)': t.pathDistM,
//       'Duration (min)': t.durationMin,
//       'KML File': t.kmlFile,
//     }));

//     const summaryRows = vehicleSummary.map((v) => ({
//       Vehicle: v.vehicle,
//       'Total Trips': v.totalTrips,
//       'Average Lead (km)': v.avgLeadKm,
//     }));

//     const configRows = [
//       {
//         Parameter: 'Loading Calibration Latitude',
//         Value: Number(config.loadingLat),
//       },
//       {
//         Parameter: 'Loading Calibration Longitude',
//         Value: Number(config.loadingLon),
//       },
//       {
//         Parameter: 'Boundary KML File',
//         Value: config.boundaryName,
//       },
//       {
//         Parameter: 'Boundary Coordinate Count',
//         Value: config.boundaryCoords.length,
//       },
//     ];

//     const wb = XLSX.utils.book_new();
//     const wsTrips = buildAutoFitSheet(detailRows, 12, 34);
//     const wsSummary = buildAutoFitSheet(summaryRows, 16, 30);
//     const wsConfig = buildAutoFitSheet(configRows, 20, 42);

//     XLSX.utils.book_append_sheet(wb, wsTrips, 'BoundaryTrips');
//     XLSX.utils.book_append_sheet(wb, wsSummary, 'VehicleSummary');
//     XLSX.utils.book_append_sheet(wb, wsConfig, 'Loading_config');
//     XLSX.writeFile(wb, `All_Truck_Boundary_Summary_${new Date().toISOString().slice(0, 10)}.xlsx`);
//   };

//   const overallAvgLeadKm = useMemo(() => {
//     if (!trips.length) return '0.00';
//     const sum = trips.reduce((acc, t) => acc + t.pathDistM, 0);
//     return (sum / trips.length / 1000.0).toFixed(2);
//   }, [trips]);

//   const progressPercent =
//     initialCountdownSec > 0
//       ? Math.max(
//           8,
//           Math.min(100, Math.round(((initialCountdownSec - countdownSec) / initialCountdownSec) * 100))
//         )
//       : 15;

//   const timerDisplay = countdownSec > 0 ? `${countdownSec}s` : 'Finishing...';

//   return (
//     <div className="p-4 sm:p-6 lg:p-8 bg-slate-100/90 min-h-screen text-slate-800 w-full max-w-full overflow-x-hidden">
//       <div className="max-w-7xl mx-auto space-y-6">
//         {/* Top Page Header */}
//         <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
//           <div>
//             <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold tracking-wider uppercase mb-2">
//               <Navigation className="w-3.5 h-3.5" />
//               <span>Boundary Crossing Trip Identification Engine</span>
//             </div>
//             <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
//               Trip Processor & Fleet Summary
//             </h1>
//             <p className="text-xs text-slate-500 mt-1">
//               Select trucks & IST time window to fetch GPS records, detect Loading → Unloading boundary crossings, and generate reports in one step.
//             </p>
//           </div>

//           {/* <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
//             <label className="cursor-pointer bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all">
//               <Upload size={14} className="text-blue-600 shrink-0" />
//               <span className="truncate max-w-[200px]">
//                 {fileName ? fileName : 'Upload Excel / CSV'}
//               </span>
//               <input
//                 type="file"
//                 accept=".csv,.xlsx,.xls"
//                 onChange={handleRawFileUpload}
//                 className="hidden"
//               />
//             </label>

//             {rawRows.length > 0 && (
//               <button
//                 type="button"
//                 disabled={loading}
//                 onClick={runBoundaryCrossingTrips}
//                 className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-400 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
//               >
//                 <Play size={14} />
//                 <span>Re-Run Loaded ({rawRows.length.toLocaleString()})</span>
//               </button>
//             )}
//           </div> */}
//         </div>

//         {/* Alerts */}
//         {error && (
//           <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm">
//             <div className="flex items-center gap-2.5">
//               <AlertCircle size={17} className="shrink-0 text-rose-600" />
//               <span>{error}</span>
//             </div>
//             <button
//               type="button"
//               onClick={() => setError('')}
//               className="p-1 rounded-lg hover:bg-rose-100 cursor-pointer"
//             >
//               <X size={15} />
//             </button>
//           </div>
//         )}

//         {statusMsg && (
//           <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm">
//             <div className="flex items-center gap-2.5">
//               <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
//               <span>{statusMsg}</span>
//             </div>
//             <button
//               type="button"
//               onClick={() => setStatusMsg('')}
//               className="p-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
//             >
//               <X size={15} />
//             </button>
//           </div>
//         )}

//         {/* Balanced 2-Column Workspace: Left = Report Selection, Right = Loading_config */}
//         <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
//           {/* Left Card (7 cols): Live Data Selection & Report Trigger */}
//           <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
//             <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
//               <div className="bg-blue-600/10 p-2.5 rounded-xl border border-blue-200">
//                 <Navigation className="text-blue-600" size={20} />
//               </div>
//               <div>
//                 <h2 className="text-base font-black text-slate-900">1. Select Fleet & Time Window</h2>
//                 <p className="text-xs text-slate-500">
//                   {isAdmin
//                     ? 'Choose "All Trucks" or specific vehicles and IST range to generate trips'
//                     : `Select up to ${MAX_NON_ADMIN_VEHICLES} trucks and max ${MAX_NON_ADMIN_HOURS}h window`}
//                 </p>
//               </div>
//             </div>

//             <form onSubmit={handleFetchAndGenerateTripReport} className="space-y-4">
//               {/* Multi-Select Device Dropdown */}
//               <div ref={dropdownRef} className="relative">
//                 <div className="flex items-center justify-between mb-1.5">
//                   <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
//                     {isAdmin
//                       ? `Trucks / Devices (${isAllSelected ? `All (${devices.length})` : `${selectedIds.length} Selected`})`
//                       : `Trucks / Devices (${selectedIds.length}/${MAX_NON_ADMIN_VEHICLES} Max)`}
//                   </label>
//                   {isAdmin && (
//                     <button
//                       type="button"
//                       onClick={handleToggleAll}
//                       className="text-[11px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
//                     >
//                       {isAllSelected ? 'Clear All' : 'Select All'}
//                     </button>
//                   )}
//                 </div>

//                 <div
//                   onClick={() => setDropdownOpen((o) => !o)}
//                   className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:border-blue-500 focus-within:border-blue-600 transition-all cursor-pointer flex flex-wrap items-center gap-1.5"
//                 >
//                   <Cpu size={16} className="text-slate-400 mr-1 shrink-0" />
//                   {selectedDevicesList.length === 0 ? (
//                     <span className="text-slate-400 font-semibold">
//                       {isAdmin
//                         ? 'Click to select "All" or specific trucks...'
//                         : `Click to select up to ${MAX_NON_ADMIN_VEHICLES} trucks...`}
//                     </span>
//                   ) : isAllSelected ? (
//                     <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5">
//                       <Layers size={13} />
//                       All Trucks ({devices.length})
//                       <X
//                         size={12}
//                         className="hover:text-rose-200"
//                         onClick={(e) => {
//                           e.stopPropagation();
//                           setSelectedIds([]);
//                         }}
//                       />
//                     </span>
//                   ) : (
//                     selectedDevicesList.map((dev) => (
//                       <span
//                         key={dev.traccar_id}
//                         onClick={(e) => {
//                           e.stopPropagation();
//                           toggleDevice(dev.traccar_id);
//                         }}
//                         className="bg-blue-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 hover:bg-blue-700"
//                       >
//                         {dev.name}
//                         <X size={12} />
//                       </span>
//                     ))
//                   )}
//                 </div>

//                 {dropdownOpen && (
//                   <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
//                     <div className="p-2.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
//                       <Search size={14} className="text-slate-400" />
//                       <input
//                         type="text"
//                         value={searchTerm}
//                         onChange={(e) => setSearchTerm(e.target.value)}
//                         placeholder="Search truck name or IMEI..."
//                         className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none"
//                         autoFocus
//                       />
//                       {searchTerm && (
//                         <button
//                           type="button"
//                           onClick={() => setSearchTerm('')}
//                           className="text-slate-400 hover:text-slate-600 cursor-pointer"
//                         >
//                           <X size={14} />
//                         </button>
//                       )}
//                     </div>

//                     {isAdmin && devices.length > 0 && (
//                       <div
//                         onClick={handleToggleAll}
//                         className={`px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer border-b border-slate-100 transition-colors ${
//                           isAllSelected
//                             ? 'bg-indigo-50 text-indigo-900 font-black'
//                             : 'bg-slate-50/70 hover:bg-indigo-50/50 text-slate-800 font-bold'
//                         }`}
//                       >
//                         <div className="flex items-center gap-2.5">
//                           {isAllSelected ? (
//                             <CheckSquare size={16} className="text-indigo-600 shrink-0" />
//                           ) : (
//                             <Square size={16} className="text-slate-400 shrink-0" />
//                           )}
//                           <div>
//                             <p className="font-bold">All Trucks / Fleet</p>
//                             <p className="text-[10px] text-slate-500">
//                               Process all {devices.length} devices into one trip report
//                             </p>
//                           </div>
//                         </div>
//                       </div>
//                     )}

//                     <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
//                       {filteredDevices.length === 0 ? (
//                         <div className="p-4 text-center text-xs text-slate-400">
//                           No matching trucks found
//                         </div>
//                       ) : (
//                         filteredDevices.map((d) => {
//                           const isChecked = selectedIds.includes(String(d.traccar_id));
//                           const isMaxReached =
//                             !isAdmin && !isChecked && selectedIds.length >= MAX_NON_ADMIN_VEHICLES;
//                           return (
//                             <div
//                               key={d.traccar_id}
//                               onClick={() => toggleDevice(d.traccar_id)}
//                               className={`px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
//                                 isChecked
//                                   ? 'bg-blue-50/70 text-blue-900 font-bold'
//                                   : isMaxReached
//                                   ? 'opacity-50 hover:bg-slate-50 text-slate-500'
//                                   : 'hover:bg-slate-50 text-slate-700'
//                               }`}
//                             >
//                               <div className="flex items-center gap-2.5">
//                                 {isChecked ? (
//                                   <CheckSquare size={16} className="text-blue-600 shrink-0" />
//                                 ) : (
//                                   <Square size={16} className="text-slate-400 shrink-0" />
//                                 )}
//                                 <div>
//                                   <p className="font-bold">{d.name}</p>
//                                   <p className="text-[10px] text-slate-400 font-mono">
//                                     IMEI: {d.imei}
//                                   </p>
//                                 </div>
//                               </div>
//                             </div>
//                           );
//                         })
//                       )}
//                     </div>
//                   </div>
//                 )}
//               </div>

//               {/* Start & End Date & Time */}
//               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                 <div>
//                   <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
//                     Start Date & Time (IST)
//                   </label>
//                   <div className="relative">
//                     <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
//                       <Calendar size={15} />
//                     </span>
//                     <input
//                       type="datetime-local"
//                       value={startDate}
//                       onChange={(e) => setStartDate(e.target.value)}
//                       required
//                       className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all"
//                     />
//                   </div>
//                 </div>

//                 <div>
//                   <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
//                     End Date & Time (IST)
//                   </label>
//                   <div className="relative">
//                     <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
//                       <Calendar size={15} />
//                     </span>
//                     <input
//                       type="datetime-local"
//                       value={endDate}
//                       onChange={(e) => setEndDate(e.target.value)}
//                       required
//                       className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all"
//                     />
//                   </div>
//                 </div>
//               </div>

//               {/* Countdown + IST Clock Box */}
//               {loading && (
//                 <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2">
//                   <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
//                     <span className="flex items-center gap-1.5 text-blue-700 font-mono">
//                       <Clock size={14} />
//                       Timer: {timerDisplay}
//                     </span>
//                     <span className="text-slate-800 font-mono bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
//                       {istClock}
//                     </span>
//                   </div>
//                   <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
//                     <div
//                       className="h-full bg-blue-600 transition-all duration-700 rounded-full"
//                       style={{ width: `${progressPercent}%` }}
//                     />
//                   </div>
//                   <p className="text-[11px] text-slate-600 font-medium">
//                     {progressText || 'Generating trip report...'}
//                   </p>
//                 </div>
//               )}

//               {/* Submit Button */}
//               <button
//                 type="submit"
//                 disabled={loading}
//                 className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
//               >
//                 {loading ? (
//                   <>
//                     <Loader2 size={16} className="animate-spin" />
//                     <span>{`Generating Report (${timerDisplay} • ${istClock})`}</span>
//                   </>
//                 ) : (
//                   <>
//                     <Play size={15} />
//                     <span>Generate Trip Report ({selectedIds.length} Trucks)</span>
//                   </>
//                 )}
//               </button>
//             </form>
//           </div>

//           {/* Right Card (5 cols): Saved Loading_config */}
//           <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
//             <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
//               <div className="flex items-center gap-3">
//                 <div className="bg-emerald-600/10 p-2.5 rounded-xl border border-emerald-200">
//                   <MapPin size={20} className="text-emerald-600" />
//                 </div>
//                 <div>
//                   <h2 className="text-base font-black text-slate-900">2. Loading_config</h2>
//                   <p className="text-xs text-slate-500">
//                     Calibration point & active KML boundary
//                   </p>
//                 </div>
//               </div>

//               <button
//                 type="button"
//                 onClick={resetConfig}
//                 className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
//                 title="Reset to default client coordinates"
//               >
//                 <RotateCcw size={12} /> Reset
//               </button>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
//               <div>
//                 <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
//                   Loading Latitude
//                 </label>
//                 <input
//                   type="number"
//                   step="any"
//                   value={config.loadingLat}
//                   onChange={(e) => setConfig((prev) => ({ ...prev, loadingLat: e.target.value }))}
//                   className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-blue-600"
//                 />
//               </div>
//               <div>
//                 <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
//                   Loading Longitude
//                 </label>
//                 <input
//                   type="number"
//                   step="any"
//                   value={config.loadingLon}
//                   onChange={(e) => setConfig((prev) => ({ ...prev, loadingLon: e.target.value }))}
//                   className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-blue-600"
//                 />
//               </div>
//             </div>

//             <div>
//               <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
//                 Active Boundary KML
//               </label>
//               <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
//                 <div className="min-w-0">
//                   <p className="text-xs font-mono font-bold text-slate-800 truncate">
//                     {config.boundaryName}
//                   </p>
//                   <p className="text-[11px] text-slate-500">
//                     {config.boundaryCoords.length} boundary coordinates loaded
//                   </p>
//                 </div>
//                 <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1.5 shrink-0 shadow-xs">
//                   <Upload size={12} /> Change KML
//                   <input
//                     type="file"
//                     accept=".kml"
//                     onChange={handleKmlBoundaryUpload}
//                     className="hidden"
//                   />
//                 </label>
//               </div>
//             </div>

//             <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-[11px] text-slate-600 leading-relaxed">
//               <span className="font-bold text-slate-800">Auto-Filter Active:</span> Vehicles starting with{' '}
//               <span className="font-mono font-bold">E, H, P</span> or containing{' '}
//               <span className="font-mono font-bold">"Camp"</span> are excluded automatically.
//             </div>
//           </div>
//         </div>

//         {/* KPI Summary Cards */}
//         <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 GPS Records
//               </p>
//               <p className="text-2xl font-black text-slate-900 mt-1">
//                 {rawRows.length.toLocaleString()}
//               </p>
//             </div>
//             <div className="bg-slate-100 p-3 rounded-xl text-slate-600">
//               <Database size={20} />
//             </div>
//           </div>

//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 Loaded Trips
//               </p>
//               <p className="text-2xl font-black text-blue-600 mt-1">{trips.length}</p>
//             </div>
//             <div className="bg-blue-50 p-3 rounded-xl text-blue-600">
//               <Route size={20} />
//             </div>
//           </div>

//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 Active Vehicles
//               </p>
//               <p className="text-2xl font-black text-emerald-600 mt-1">{vehicleSummary.length}</p>
//             </div>
//             <div className="bg-emerald-50 p-3 rounded-xl text-emerald-600">
//               <Truck size={20} />
//             </div>
//           </div>

//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 Average Lead
//               </p>
//               <p className="text-2xl font-black text-slate-900 mt-1">{overallAvgLeadKm} km</p>
//             </div>
//             <div className="bg-indigo-50 p-3 rounded-xl text-indigo-600">
//               <Gauge size={20} />
//             </div>
//           </div>
//         </div>

//         {/* Generated Trip Report Section */}
//         <div className="space-y-6">
//           {/* Action Bar + VehicleSummary */}
//           <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
//             <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
//               <div>
//                 <h3 className="text-base font-black text-slate-900">
//                   3. Vehicle Trip Summary ({vehicleSummary.length} Vehicles)
//                 </h3>
//                 <p className="text-xs text-slate-500">
//                   Click any vehicle row to filter its individual boundary trips below
//                 </p>
//               </div>

//               {trips.length > 0 && (
//                 <div className="flex flex-wrap items-center gap-2.5">
//                   <button
//                     type="button"
//                     onClick={downloadCombinedKml}
//                     className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
//                   >
//                     <Download size={14} />
//                     <span>Combined KML ({trips.length})</span>
//                   </button>
//                   <button
//                     type="button"
//                     onClick={exportCompiledExcel}
//                     className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
//                   >
//                     <FileSpreadsheet size={15} />
//                     <span>Compiled Excel (.xlsx)</span>
//                   </button>
//                 </div>
//               )}
//             </div>

//             {vehicleSummary.length === 0 ? (
//               <div className="text-center py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
//                 <p className="text-xs font-bold text-slate-500">No trip report generated yet</p>
//                 <p className="text-[11px] text-slate-400 mt-1">
//                   Select trucks & IST date/time above and click "Generate Trip Report".
//                 </p>
//               </div>
//             ) : (
//               <div className="overflow-x-auto max-h-80 rounded-xl border border-slate-200">
//                 <table className="w-full text-left text-xs text-slate-700">
//                   <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200 sticky top-0">
//                     <tr>
//                       <th className="px-4 py-3">Vehicle</th>
//                       <th className="px-4 py-3">Total Trips</th>
//                       <th className="px-4 py-3">Average Lead (km)</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-slate-100 font-mono">
//                     {vehicleSummary.map((v) => (
//                       <tr
//                         key={v.vehicle}
//                         onClick={() =>
//                           setSelectedVehicleFilter((prev) => (prev === v.vehicle ? 'ALL' : v.vehicle))
//                         }
//                         className={`cursor-pointer transition-colors ${
//                           selectedVehicleFilter === v.vehicle
//                             ? 'bg-blue-50 text-blue-900'
//                             : 'hover:bg-slate-50'
//                         }`}
//                       >
//                         <td className="px-4 py-3 font-sans font-bold text-slate-900">
//                           {v.vehicle}
//                         </td>
//                         <td className="px-4 py-3 font-bold text-blue-600">{v.totalTrips}</td>
//                         <td className="px-4 py-3 font-semibold">{v.avgLeadKm.toFixed(2)} km</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>

//           {/* BoundaryTrips Detail Table */}
//           <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
//             <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
//               <div>
//                 <h3 className="text-base font-black text-slate-900">
//                   4. BoundaryTrips Log ({filteredTrips.length})
//                 </h3>
//                 <p className="text-xs text-slate-500">
//                   Detailed loading-to-unloading boundary crossing records
//                 </p>
//               </div>

//               {vehicleSummary.length > 0 && (
//                 <div className="flex items-center gap-2">
//                   <Filter size={14} className="text-slate-400" />
//                   <select
//                     value={selectedVehicleFilter}
//                     onChange={(e) => setSelectedVehicleFilter(e.target.value)}
//                     className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
//                   >
//                     <option value="ALL">All Vehicles ({trips.length} trips)</option>
//                     {vehicleSummary.map((v) => (
//                       <option key={v.vehicle} value={v.vehicle}>
//                         {v.vehicle} ({v.totalTrips} trips)
//                       </option>
//                     ))}
//                   </select>
//                 </div>
//               )}
//             </div>

//             {filteredTrips.length === 0 ? (
//               <div className="text-center py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
//                 <p className="text-xs font-bold text-slate-500">No boundary trips to display</p>
//                 <p className="text-[11px] text-slate-400 mt-1">
//                   Generated trips will appear here automatically once processed.
//                 </p>
//               </div>
//             ) : (
//               <div className="overflow-x-auto max-h-[480px] rounded-xl border border-slate-200">
//                 <table className="w-full text-left text-xs text-slate-700">
//                   <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200 sticky top-0">
//                     <tr>
//                       <th className="px-3.5 py-3">Vehicle</th>
//                       <th className="px-3.5 py-3">Trip #</th>
//                       <th className="px-3.5 py-3">Start Time</th>
//                       <th className="px-3.5 py-3">Start Dist (m)</th>
//                       <th className="px-3.5 py-3">End Time</th>
//                       <th className="px-3.5 py-3">End Dist (m)</th>
//                       <th className="px-3.5 py-3">Path Dist (m)</th>
//                       <th className="px-3.5 py-3">Duration (min)</th>
//                       <th className="px-3.5 py-3">KML File</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-slate-100 font-mono">
//                     {filteredTrips.map((t) => (
//                       <tr key={t.tripNo} className="hover:bg-slate-50 transition-colors">
//                         <td className="px-3.5 py-2.5 font-sans font-bold text-slate-900 whitespace-nowrap">
//                           {t.vehicle}
//                         </td>
//                         <td className="px-3.5 py-2.5">{t.tripNo}</td>
//                         <td className="px-3.5 py-2.5 text-[11px] whitespace-nowrap">{t.startTime}</td>
//                         <td className="px-3.5 py-2.5">{t.startBoundaryDistM}</td>
//                         <td className="px-3.5 py-2.5 text-[11px] whitespace-nowrap">{t.endTime}</td>
//                         <td className="px-3.5 py-2.5">{t.endBoundaryDistM}</td>
//                         <td className="px-3.5 py-2.5 font-bold text-blue-700">{t.pathDistM}</td>
//                         <td className="px-3.5 py-2.5">{t.durationMin}</td>
//                         <td className="px-3.5 py-2.5 font-sans text-[11px] text-slate-600 whitespace-nowrap">
//                           {t.kmlFile}
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default GeneralTripProcessor;


import React, { useState, useEffect, useMemo, useRef } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import {
  Navigation,
  Upload,
  Play,
  AlertCircle,
  CheckCircle2,
  X,
  Cpu,
  Layers,
  Search,
  CheckSquare,
  Square,
  Calendar,
  Clock,
  Loader2,
  MapPin,
  RotateCcw,
  Database,
  Route,
  Truck,
  Gauge,
  Download,
  FileSpreadsheet,
  Filter,
} from 'lucide-react';

// const MAX_NON_ADMIN_VEHICLES = 3;
// const MAX_NON_ADMIN_HOURS = 8;
// const MAX_NON_ADMIN_MS = MAX_NON_ADMIN_HOURS * 60 * 60 * 1000;

// const TRIP_EARTH_RADIUS_M = 6371000.0;

// const TRIP_DEFAULT_LOADING_POINT = {
//   latitude: 22.32115,
//   longitude: 82.65352,
// };

// const TRIP_DEFAULT_BOUNDARY_COORDS = [
//   [82.64966264564997, 22.33467800191211],
//   [82.65059824486633, 22.32890906338424],
//   [82.65176767503674, 22.32642024405503],
//   [82.65382148420177, 22.32506115602197],
//   [82.65898019117137, 22.32320836577648],
//   [82.6623309419314, 22.32302331537531],
//   [82.66456515359265, 22.32296996816192],
//   [82.66699843699921, 22.32312008478754],
//   [82.66895500296896, 22.32278188479397],
//   [82.6723354107381, 22.32273379500245],
//   [82.67386992698972, 22.32265539251172],
// ];

// const TRIP_DISTANCE_SLABS = [
//   { label: '1 to 2 Km', min: 1, max: 2 },
//   { label: '2 to 3 Km', min: 2, max: 3 },
//   { label: '3 to 4 Km', min: 3, max: 4 },
//   { label: '4 to 5 Km', min: 4, max: 5 },
//   { label: '5 to 6 Km', min: 5, max: 6 },
//   { label: '6 to 7 Km', min: 6, max: 7 },
//   { label: '7 to 8 Km', min: 7, max: 8 },
//   { label: '8 to 9 Km', min: 8, max: 9 },
//   { label: '9 to 10 Km', min: 9, max: 10 },
//   { label: '10 to 11 Km', min: 10, max: 11 },
//   { label: '11 to 12 Km', min: 11, max: 12 },
//   { label: '12 to 13 Km', min: 12, max: 13 },
//   { label: '13 to 14 Km', min: 13, max: 14 },
//   { label: '14 to 15 Km', min: 14, max: 15 },
//   { label: 'More Than 15 Km', min: 15, max: Infinity },
// ];

// const TRIP_DESTINATIONS = [
//   'RVR TRS',
//   'TRS2 (Phoenix)',
//   'TRS (HTPS)',
//   'Siding (OKMR)',
//   'Siding (NK-1)',
//   'Siding NK-2',
//   'Not Specified',
// ];

// const STORAGE_KEY = 'boundary_trip_processor_config_v1';

// const getIsAdminUser = () => {
//   try {
//     const storedUser = JSON.parse(
//       localStorage.getItem('user') || localStorage.getItem('adminUser') || '{}'
//     );
//     const userRole = (storedUser.role || '').toLowerCase();
//     return (
//       userRole === 'admin' ||
//       storedUser.email === 'admin@trucktrak.com' ||
//       (storedUser.email || '').includes('admin') ||
//       Boolean(localStorage.getItem('adminToken'))
//     );
//   } catch {
//     return false;
//   }
// };

// const formatIstClock = (dateObj = new Date()) => {
//   return `${dateObj
//     .toLocaleTimeString('en-IN', {
//       timeZone: 'Asia/Kolkata',
//       hour: '2-digit',
//       minute: '2-digit',
//       second: '2-digit',
//       hour12: true,
//     })
//     .toUpperCase()} IST`;
// };

// const getCountdownStartSeconds = (truckCount, startVal, endVal) => {
//   let hoursSpan = 8;
//   if (startVal && endVal) {
//     const diffMs = new Date(endVal).getTime() - new Date(startVal).getTime();
//     if (!Number.isNaN(diffMs) && diffMs > 0) {
//       hoursSpan = Math.max(1, diffMs / (1000 * 60 * 60));
//     }
//   }
//   const complexityFactor = Math.min(hoursSpan / 8, 4);
//   const rawSec = 4 + truckCount * 0.08 * complexityFactor;
//   return Math.min(Math.max(Math.round(rawSec), 5), 60);
// };

// function tripFormatIst(ms) {
//   if (Number.isNaN(ms)) return '';
//   const parts = new Intl.DateTimeFormat('en-GB', {
//     timeZone: 'Asia/Kolkata',
//     year: 'numeric',
//     month: '2-digit',
//     day: '2-digit',
//     hour: '2-digit',
//     minute: '2-digit',
//     second: '2-digit',
//     hour12: false,
//   }).formatToParts(new Date(ms));

//   const get = (t) => parts.find((p) => p.type === t)?.value || '00';
//   return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
// }

// const tripHaversineM = (lat1, lon1, lat2, lon2) => {
//   const p = Math.PI / 180.0;
//   const a =
//     Math.sin(((lat2 - lat1) * p) / 2.0) ** 2 +
//     Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(((lon2 - lon1) * p) / 2.0) ** 2;
//   const clamped = Math.min(1.0, Math.max(0.0, a));
//   return TRIP_EARTH_RADIUS_M * 2.0 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1.0 - clamped));
// };

// const tripSignedDistM = (lat, lon, boundaryLonLat) => {
//   const deg2rad = Math.PI / 180.0;
//   const cosLat = Math.cos(lat * deg2rad);
//   const px = lon * cosLat * deg2rad * TRIP_EARTH_RADIUS_M;
//   const py = lat * deg2rad * TRIP_EARTH_RADIUS_M;

//   let best = 1e30;
//   let signedRes = 0.0;

//   for (let i = 0; i < boundaryLonLat.length - 1; i++) {
//     const lon1 = Number(boundaryLonLat[i][0]);
//     const lat1 = Number(boundaryLonLat[i][1]);
//     const lon2 = Number(boundaryLonLat[i + 1][0]);
//     const lat2 = Number(boundaryLonLat[i + 1][1]);

//     const ax = lon1 * cosLat * deg2rad * TRIP_EARTH_RADIUS_M;
//     const ay = lat1 * deg2rad * TRIP_EARTH_RADIUS_M;
//     const bx = lon2 * cosLat * deg2rad * TRIP_EARTH_RADIUS_M;
//     const by = lat2 * deg2rad * TRIP_EARTH_RADIUS_M;

//     const abx = bx - ax;
//     const aby = by - ay;
//     const denom = abx * abx + aby * aby + 0.0000001;
//     let t = ((px - ax) * abx + (py - ay) * aby) / denom;
//     if (t < 0) t = 0;
//     else if (t > 1) t = 1;

//     const projX = ax + t * abx;
//     const projY = ay + t * aby;
//     const d = Math.hypot(px - projX, py - projY);
//     const cross = abx * (py - ay) - aby * (px - ax);
//     const sd = cross < 0 ? -d : d;

//     if (d < best) {
//       best = d;
//       signedRes = sd;
//     }
//   }
//   return signedRes;
// };

// const tripIsExcluded = (name) => {
//   const s = String(name || '').trim().toLowerCase();
//   if (!s) return true;
//   return s.startsWith('e') || s.startsWith('h') || s.startsWith('p') || s.includes('camp');
// };
// const tripGetCategory = (name) => {
//   const s = String(name || '').trim().toUpperCase();
//   if (!s) return 'OTHER';
//   if (s.startsWith('TS')) return 'TS';
//   if (s.startsWith('EXCV') || s.startsWith('EXC') || s.startsWith('EX') || s.startsWith('E')) {
//     return 'EXC';
//   }
//   if (
//     s.startsWith('LOD') ||
//     s.startsWith('LOADER') ||
//     s.startsWith('PAYLOADER') ||
//     s.startsWith('PL') ||
//     s.startsWith('L') ||
//     s.startsWith('H') ||
//     s.startsWith('P')
//   ) {
//     return 'LOD';
//   }
//   if (s.startsWith('D') || s.startsWith('K')) return 'DK';
//   if (s.startsWith('V') || s.startsWith('VOLVO')) return 'V';
//   return 'OTHER';
// };

// // Also inside /api/trips/process:
// const isMachineDevice = (name) => {
//   const cat = tripGetCategory(name);
//   return cat === 'EXC' || cat === 'LOD';
// };
// const tripGetSlab = (km) => {
//   for (const s of TRIP_DISTANCE_SLABS) {
//     if (km >= s.min && km < s.max) return s.label;
//   }
//   return 'More Than 15 Km';
// };

// const safeFileName = (s) => String(s).replace(/[\\/:*?"<>|]/g, '_');

// const xmlEscape = (s) =>
//   String(s)
//     .replace(/&/g, '&amp;')
//     .replace(/</g, '&lt;')
//     .replace(/>/g, '&gt;')
//     .replace(/"/g, '&quot;');

// const parseKmlCoordinatesText = (xmlText) => {
//   const matches = [...String(xmlText).matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)];
//   if (!matches.length) return [];

//   const pts = [];
//   for (const m of matches) {
//     const tokens = (m[1] || '').trim().split(/\s+/);
//     for (const tok of tokens) {
//       if (!tok) continue;
//       const parts = tok.split(',');
//       if (parts.length >= 2) {
//         const lon = Number(parts[0]);
//         const lat = Number(parts[1]);
//         if (!Number.isNaN(lon) && !Number.isNaN(lat)) {
//           pts.push([lon, lat]);
//         }
//       }
//     }
//   }
//   return pts;
// };

// const parseTimestampMs = (val) => {
//   if (val === null || val === undefined || val === '') return NaN;

//   if (typeof val === 'number' && val > 20000 && val < 100000) {
//     const utcDays = Math.floor(val - 25569);
//     const utcValue = utcDays * 86400;
//     const fractionalDay = val - Math.floor(val) + 0.0000001;
//     let totalSeconds = Math.floor(86400 * fractionalDay);
//     const seconds = totalSeconds % 60;
//     totalSeconds -= seconds;
//     const hours = Math.floor(totalSeconds / 3600);
//     const minutes = Math.floor(totalSeconds / 60) % 60;
//     return (utcValue + hours * 3600 + minutes * 60 + seconds) * 1000;
//   }

//   const str = String(val).trim();
//   const dmyMatch = str.match(
//     /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/
//   );
//   if (dmyMatch) {
//     const day = Number(dmyMatch[1]);
//     const month = Number(dmyMatch[2]) - 1;
//     const year = Number(dmyMatch[3]);
//     const hour = Number(dmyMatch[4] || 0);
//     const min = Number(dmyMatch[5] || 0);
//     const sec = Number(dmyMatch[6] || 0);
//     return new Date(year, month, day, hour, min, sec).getTime();
//   }

//   const d = new Date(str).getTime();
//   return Number.isNaN(d) ? NaN : d;
// };

// const normalizeRawRecords = (jsonRows) => {
//   if (!Array.isArray(jsonRows) || !jsonRows.length) return [];
//   return jsonRows.map((row, idx) => {
//     const lowerMap = {};
//     Object.keys(row).forEach((k) => {
//       lowerMap[k.trim().toLowerCase()] = row[k];
//     });

//     const rawTime =
//       lowerMap.fixtime ??
//       lowerMap.devicetime ??
//       lowerMap.servertime ??
//       lowerMap.timestamp;

//     const vehName = String(
//       lowerMap.device_name ||
//         lowerMap.vehicle ||
//         lowerMap.vehiclename ||
//         lowerMap['truck name'] ||
//         lowerMap.name ||
//         ''
//     ).trim();

//     const rawIo6 = lowerMap.io6 ?? lowerMap.io_6;
//     const rawIo9 = lowerMap.io9 ?? lowerMap.io_9;

//     return {
//       _excelRow: idx + 2,
//       vehicle: vehName,
//       timeRaw: rawTime,
//       timeMs: parseTimestampMs(rawTime),
//       latitude: Number(lowerMap.latitude),
//       longitude: Number(lowerMap.longitude),
//       io6: rawIo6 !== undefined && rawIo6 !== null && rawIo6 !== '' ? Number(rawIo6) : null,
//       io9: rawIo9 !== undefined && rawIo9 !== null && rawIo9 !== '' ? Number(rawIo9) : null,
//     };
//   });
// };

// function findNearestMachine(lat, lon, startMs, endMs, machinesMap, radiusM = 150, minDwellSec = 15) {
//   let best = null;
//   let bestDwell = 0;

//   for (const [mName, mPts] of machinesMap.entries()) {
//     let dwell = 0;
//     for (let i = 0; i < mPts.length; i++) {
//       const pt = mPts[i];
//       if (pt.timeMs < startMs - 900000 || pt.timeMs > endMs + 900000) continue;
//       if (tripHaversineM(lat, lon, pt.latitude, pt.longitude) <= radiusM) {
//         const dt =
//           i + 1 < mPts.length ? Math.min(60000, Math.max(0, mPts[i + 1].timeMs - pt.timeMs)) : 15000;
//         dwell += dt;
//       }
//     }
//     if (dwell >= minDwellSec * 1000 && dwell > bestDwell) {
//       bestDwell = dwell;
//       best = mName;
//     }
//   }
//   if (best) return best;

//   let minDTimeWindow = Infinity;
//   for (const [mName, mPts] of machinesMap.entries()) {
//     for (const pt of mPts) {
//       if (Math.abs(pt.timeMs - startMs) <= 1800000) {
//         const d = tripHaversineM(lat, lon, pt.latitude, pt.longitude);
//         if (d < minDTimeWindow) {
//           minDTimeWindow = d;
//           best = mName;
//         }
//       }
//     }
//   }
//   if (best) return best;

//   let minDOverall = Infinity;
//   for (const [mName, mPts] of machinesMap.entries()) {
//     for (const pt of mPts) {
//       const d = tripHaversineM(lat, lon, pt.latitude, pt.longitude);
//       if (d < minDOverall) {
//         minDOverall = d;
//         best = mName;
//       }
//     }
//   }

//   return best || 'Not Specify';
// }

// function computeCurrentTripsClient(records, opts = {}) {
//   const refLat = Number(opts.loadingLat ?? TRIP_DEFAULT_LOADING_POINT.latitude);
//   const refLon = Number(opts.loadingLon ?? TRIP_DEFAULT_LOADING_POINT.longitude);
//   const minDist = Number(opts.minDistanceMeters ?? 300);
//   const boundaryCoords =
//     Array.isArray(opts.boundaryCoords) && opts.boundaryCoords.length >= 2
//       ? opts.boundaryCoords
//       : TRIP_DEFAULT_BOUNDARY_COORDS;
//   const allowAllEligible = Boolean(opts.allowAllEligible);

//   const refSign = tripSignedDistM(refLat, refLon, boundaryCoords);
//   const byVeh = new Map();

//   for (const r of records) {
//     if (!r.vehicle) continue;
//     if (!allowAllEligible && tripIsExcluded(r.vehicle)) continue;
//     if (Number.isNaN(r.latitude) || Number.isNaN(r.longitude) || Number.isNaN(r.timeMs)) continue;
//     if (!byVeh.has(r.vehicle)) byVeh.set(r.vehicle, []);
//     byVeh.get(r.vehicle).push(r);
//   }

//   const trips = [];
//   let tripNo = 0;

//   for (const [veh, rawPts] of byVeh.entries()) {
//     const pts = [...rawPts].sort((a, b) => a.timeMs - b.timeMs);
//     if (pts.length < 2) continue;

//     const side = new Array(pts.length);
//     const dist = new Array(pts.length);
//     for (let i = 0; i < pts.length; i++) {
//       const sd = tripSignedDistM(pts[i].latitude, pts[i].longitude, boundaryCoords);
//       dist[i] = sd;
//       side[i] = sd * refSign > 0 ? -1 : 1;
//     }

//     const runs = [];
//     let runStart = 0;
//     let curSide = side[0];
//     for (let i = 1; i < pts.length; i++) {
//       if (side[i] !== curSide) {
//         runs.push({ side: curSide, start: runStart, end: i - 1 });
//         runStart = i;
//         curSide = side[i];
//       }
//     }
//     runs.push({ side: curSide, start: runStart, end: pts.length - 1 });

//     let j = 0;
//     while (j < runs.length) {
//       if (runs[j].side === -1) {
//         let unloadIdx = -1;
//         for (let k = j + 1; k < runs.length; k++) {
//           if (runs[k].side === 1) {
//             unloadIdx = k;
//             break;
//           }
//         }
//         if (unloadIdx !== -1) {
//           let startIdx = runs[j].start;
//           let maxL = -1;
//           for (let i = runs[j].start; i <= runs[j].end; i++) {
//             const ad = Math.abs(dist[i]);
//             if (ad > maxL) {
//               maxL = ad;
//               startIdx = i;
//             }
//           }

//           let endIdx = runs[unloadIdx].start;
//           let maxU = -1;
//           for (let i = runs[unloadIdx].start; i <= runs[unloadIdx].end; i++) {
//             const ad = Math.abs(dist[i]);
//             if (ad > maxU) {
//               maxU = ad;
//               endIdx = i;
//             }
//           }

//           if (endIdx > startIdx) {
//             let pathDist = 0;
//             for (let i = startIdx + 1; i <= endIdx; i++) {
//               pathDist += tripHaversineM(
//                 pts[i - 1].latitude,
//                 pts[i - 1].longitude,
//                 pts[i].latitude,
//                 pts[i].longitude
//               );
//             }
//             if (pathDist >= minDist) {
//               tripNo += 1;
//               trips.push({
//                 tripNo,
//                 vehicle: veh,
//                 category: tripGetCategory(veh),
//                 machineName: 'Boundary',
//                 destination: 'Not Specified',
//                 startTime: tripFormatIst(pts[startIdx].timeMs),
//                 startLat: pts[startIdx].latitude,
//                 startLon: pts[startIdx].longitude,
//                 startBoundaryDistM: Number(Math.abs(dist[startIdx]).toFixed(1)),
//                 startIo6: pts[startIdx].io6,
//                 startIo9: pts[startIdx].io9,
//                 endTime: tripFormatIst(pts[endIdx].timeMs),
//                 endLat: pts[endIdx].latitude,
//                 endLon: pts[endIdx].longitude,
//                 endBoundaryDistM: Number(Math.abs(dist[endIdx]).toFixed(1)),
//                 endIo6: pts[endIdx].io6,
//                 endIo9: pts[endIdx].io9,
//                 pathDistM: Number(pathDist.toFixed(1)),
//                 leadKm: Number((pathDist / 1000.0).toFixed(2)),
//                 durationMin: Number(((pts[endIdx].timeMs - pts[startIdx].timeMs) / 60000.0).toFixed(1)),
//                 mode: 'fallback_current',
//               });
//             }
//           }
//           j = unloadIdx + 1;
//         } else {
//           j += 1;
//         }
//       } else {
//         j += 1;
//       }
//     }
//   }
//   return trips;
// }


// const enrichTripsForUiAndKml = (rawTrips, boundaryCoords) => {
//   return (rawTrips || []).map((t, idx) => {
//     const tripNo = t.tripNo ?? idx + 1;
//     const veh = t.vehicle;
//     const kmlFile = t.kmlFile || `${safeFileName(veh)}_Trip_${String(tripNo).padStart(3, '0')}.kml`;

//     const startBoundaryDistM =
//       t.startBoundaryDistM ??
//       (t.startLat && t.startLon
//         ? Number(Math.abs(tripSignedDistM(t.startLat, t.startLon, boundaryCoords)).toFixed(1))
//         : 0);

//     const endBoundaryDistM =
//       t.endBoundaryDistM ??
//       (t.endLat && t.endLon
//         ? Number(Math.abs(tripSignedDistM(t.endLat, t.endLon, boundaryCoords)).toFixed(1))
//         : 0);

//     const placemarkXml =
//       t.placemarkXml ||
//       [
//         `<Placemark><name>${xmlEscape(`${veh} Trip ${tripNo} (${t.machineName || 'Machine'})`)}</name><styleUrl>#track</styleUrl><LineString><tessellate>1</tessellate><coordinates>${t.startLon},${t.startLat},0 ${t.endLon},${t.endLat},0</coordinates></LineString></Placemark>`,
//         `<Placemark><name>${xmlEscape(`${veh} Start (${t.startTime})`)}</name><Point><coordinates>${t.startLon},${t.startLat},0</coordinates></Point></Placemark>`,
//         `<Placemark><name>${xmlEscape(`${veh} End (${t.endTime})`)}</name><Point><coordinates>${t.endLon},${t.endLat},0</coordinates></Point></Placemark>`,
//       ].join('\n');

//     return {
//       ...t,
//       tripNo,
//       category: t.category || tripGetCategory(veh),
//       machineName: t.machineName || 'Not Specify',
//       destination: t.destination || 'Not Specified',
//       startBoundaryDistM,
//       endBoundaryDistM,
//       leadKm: t.leadKm ?? Number(((Number(t.pathDistM) || 0) / 1000.0).toFixed(2)),
//       kmlFile,
//       placemarkXml,
//     };
//   });
// };

// const buildMatrixAoa = (firstCol, startDate, endDate, rowsArr, colsArr, getR, getC, subTrips) => {
//   const uniqueRows = Array.from(new Set(rowsArr.filter(Boolean))).sort((a, b) =>
//     a.localeCompare(b, undefined, { numeric: true })
//   );
//   const map = new Map();
//   for (const r of uniqueRows) {
//     map.set(r, new Map(colsArr.map((c) => [c, 0])));
//   }
//   for (const t of subTrips) {
//     const r = getR(t);
//     const c = getC(t);
//     if (map.has(r) && map.get(r).has(c)) {
//       map.get(r).set(c, map.get(r).get(c) + 1);
//     }
//   }

//   const row1 = new Array(Math.max(6, colsArr.length + 1)).fill('');
//   row1[0] = 'Period';
//   row1[1] = `Start Date with Time: ${startDate}`;
//   row1[5] = `End date with Time: ${endDate}`;

//   const aoa = [row1, [firstCol, ...colsArr]];
//   const totals = new Array(colsArr.length).fill(0);

//   for (const r of uniqueRows) {
//     const rm = map.get(r);
//     const vals = colsArr.map((c, idx) => {
//       const v = rm.get(c) || 0;
//       totals[idx] += v;
//       return v;
//     });
//     aoa.push([r, ...vals]);
//   }
//   aoa.push(['Total', ...totals]);
//   return aoa;
// };

// const GeneralTripProcessor = () => {
//   const isAdmin = getIsAdminUser();
//   const apiBaseUrl = import.meta.env.VITE_API_URL || 'https://knrkusmunda.tech';

//   const [config, setConfig] = useState(() => {
//     try {
//       const saved = localStorage.getItem(STORAGE_KEY);
//       if (saved) {
//         const parsed = JSON.parse(saved);
//         return {
//           loadingLat: parsed.loadingLat ?? TRIP_DEFAULT_LOADING_POINT.latitude,
//           loadingLon: parsed.loadingLon ?? TRIP_DEFAULT_LOADING_POINT.longitude,
//           boundaryName: parsed.boundaryName || 'Boundary line1.kml',
//           boundaryCoords:
//             Array.isArray(parsed.boundaryCoords) && parsed.boundaryCoords.length >= 2
//               ? parsed.boundaryCoords
//               : TRIP_DEFAULT_BOUNDARY_COORDS,
//         };
//       }
//     } catch {
//       // ignore storage errors
//     }
//     return {
//       loadingLat: TRIP_DEFAULT_LOADING_POINT.latitude,
//       loadingLon: TRIP_DEFAULT_LOADING_POINT.longitude,
//       boundaryName: 'Boundary line1.kml',
//       boundaryCoords: TRIP_DEFAULT_BOUNDARY_COORDS,
//     };
//   });

//   const [devices, setDevices] = useState([]);
//   const [selectedIds, setSelectedIds] = useState([]);
//   const [searchTerm, setSearchTerm] = useState('');
//   const [dropdownOpen, setDropdownOpen] = useState(false);
//   const [startDate, setStartDate] = useState('');
//   const [endDate, setEndDate] = useState('');

//   const [loading, setLoading] = useState(false);
//   const [progressText, setProgressText] = useState('');
//   const [countdownSec, setCountdownSec] = useState(0);
//   const [initialCountdownSec, setInitialCountdownSec] = useState(0);
//   const [istClock, setIstClock] = useState(() => formatIstClock());

//   const [rawRows, setRawRows] = useState([]);
//   const [totalFetchedRecords, setTotalFetchedRecords] = useState(0);
//   const [reportPeriod, setReportPeriod] = useState({ startDate: '', endDate: '' });
//   const [fileName, setFileName] = useState('');
//   const [trips, setTrips] = useState([]);
//   const [selectedVehicleFilter, setSelectedVehicleFilter] = useState('ALL');
//   const [error, setError] = useState('');
//   const [statusMsg, setStatusMsg] = useState('');

//   const dropdownRef = useRef(null);
//   const timerIntervalRef = useRef(null);

//   useEffect(() => {
//     const fetchDevices = async () => {
//       try {
//         const res = await axios.get(`${apiBaseUrl}/api/vehicles/live`);
//         setDevices(res.data || []);
//       } catch (err) {
//         console.error('Error fetching devices:', err);
//       }
//     };
//     fetchDevices();
//   }, [apiBaseUrl]);

//   useEffect(() => {
//     const handleClickOutside = (e) => {
//       if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
//         setDropdownOpen(false);
//       }
//     };
//     document.addEventListener('mousedown', handleClickOutside);
//     return () => document.removeEventListener('mousedown', handleClickOutside);
//   }, []);

//   useEffect(() => {
//     return () => {
//       if (timerIntervalRef.current) {
//         clearInterval(timerIntervalRef.current);
//       }
//     };
//   }, []);

//   useEffect(() => {
//     try {
//       localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
//     } catch (e) {
//       console.error(e);
//     }
//   }, [config]);

//   const startCountdown = (truckCount, startVal, endVal) => {
//     if (timerIntervalRef.current) {
//       clearInterval(timerIntervalRef.current);
//     }
//     const startFrom = getCountdownStartSeconds(truckCount, startVal, endVal);
//     setInitialCountdownSec(startFrom);
//     setCountdownSec(startFrom);
//     setIstClock(formatIstClock(new Date()));

//     timerIntervalRef.current = setInterval(() => {
//       setIstClock(formatIstClock(new Date()));
//       setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
//     }, 1000);
//   };

//   const stopCountdown = () => {
//     if (timerIntervalRef.current) {
//       clearInterval(timerIntervalRef.current);
//       timerIntervalRef.current = null;
//     }
//   };

//   const isAllSelected = isAdmin && devices.length > 0 && selectedIds.length === devices.length;

//   const toggleDevice = (id) => {
//     const strId = String(id);
//     setSelectedIds((prev) => {
//       if (prev.includes(strId)) {
//         return prev.filter((item) => item !== strId);
//       }
//       if (!isAdmin && prev.length >= MAX_NON_ADMIN_VEHICLES) {
//         setError(
//           `Non-admin users can select a maximum of ${MAX_NON_ADMIN_VEHICLES} vehicles at a time.`
//         );
//         return prev;
//       }
//       setError('');
//       return [...prev, strId];
//     });
//   };

//   const handleToggleAll = () => {
//     if (!isAdmin) {
//       setError(
//         `Select All is available for Admin only. Non-admin users can select up to ${MAX_NON_ADMIN_VEHICLES} vehicles.`
//       );
//       return;
//     }
//     setError('');
//     if (isAllSelected) {
//       setSelectedIds([]);
//     } else {
//       setSelectedIds(devices.map((d) => String(d.traccar_id)));
//     }
//   };

//   const validateDateWindow = () => {
//     if (!startDate || !endDate) {
//       return 'Please select both Start Date & Time and End Date & Time.';
//     }
//     const startMs = new Date(startDate).getTime();
//     const endMs = new Date(endDate).getTime();
//     if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
//       return 'Please enter valid Start and End Date & Time values.';
//     }
//     if (endMs <= startMs) {
//       return 'End Date & Time must be after Start Date & Time.';
//     }
//     if (!isAdmin && endMs - startMs > MAX_NON_ADMIN_MS) {
//       return `Non-admin users can process a maximum window of ${MAX_NON_ADMIN_HOURS} hours at a time.`;
//     }
//     return '';
//   };

//   const filteredDevices = devices.filter((d) => {
//     const q = searchTerm.toLowerCase();
//     return (
//       String(d.name || '').toLowerCase().includes(q) ||
//       String(d.imei || '').toLowerCase().includes(q)
//     );
//   });

//   const selectedDevicesList = devices.filter((d) =>
//     selectedIds.includes(String(d.traccar_id))
//   );

//   const handleKmlBoundaryUpload = (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;
//     setError('');

//     const reader = new FileReader();
//     reader.onload = (evt) => {
//       const pts = parseKmlCoordinatesText(evt.target.result);
//       if (pts.length < 2) {
//         setError('Could not read at least two boundary coordinates from KML.');
//         return;
//       }
//       setConfig((prev) => ({
//         ...prev,
//         boundaryName: file.name,
//         boundaryCoords: pts,
//       }));
//       setStatusMsg(`Loaded ${pts.length} boundary points from "${file.name}" and saved to Loading_config.`);
//     };
//     reader.readAsText(file);
//   };

//   const resetConfig = () => {
//     setConfig({
//       loadingLat: TRIP_DEFAULT_LOADING_POINT.latitude,
//       loadingLon: TRIP_DEFAULT_LOADING_POINT.longitude,
//       boundaryName: 'Boundary line1.kml',
//       boundaryCoords: TRIP_DEFAULT_BOUNDARY_COORDS,
//     });
//     setStatusMsg(
//       'Reset Loading_config to default client calibration point (22.32115, 82.65352) and Boundary line1.kml.'
//     );
//   };

//   const handleFetchAndGenerateTripReport = async (e) => {
//     e.preventDefault();
//     setError('');
//     setStatusMsg('');

//     if (selectedIds.length === 0) {
//       setError(
//         isAdmin
//           ? 'Please select "All Trucks" or at least one truck/device.'
//           : `Please select at least 1 truck (maximum ${MAX_NON_ADMIN_VEHICLES} vehicles).`
//       );
//       return;
//     }

//     if (!isAdmin && selectedIds.length > MAX_NON_ADMIN_VEHICLES) {
//       setError(
//         `Non-admin users can process a maximum of ${MAX_NON_ADMIN_VEHICLES} vehicles at a time.`
//       );
//       return;
//     }

//     const windowError = validateDateWindow();
//     if (windowError) {
//       setError(windowError);
//       return;
//     }

//     setLoading(true);
//     startCountdown(selectedIds.length, startDate, endDate);

//     try {
//       const formattedStart = startDate && startDate.length === 16 ? `${startDate}:00` : startDate;
//       const formattedEnd = endDate && endDate.length === 16 ? `${endDate}:00` : endDate;

//       setProgressText(
//         isAllSelected
//           ? `Processing trips for all ${devices.length} devices via /api/trips/process...`
//           : `Processing trips for ${selectedIds.length} selected truck(s) via /api/trips/process...`
//       );

//       const response = await axios.post(
//         `${apiBaseUrl}/api/trips/process`,
//         {
//           deviceIds: isAllSelected ? 'all' : selectedIds,
//           startDate: formattedStart,
//           endDate: formattedEnd,
//           loadingLat: Number(config.loadingLat),
//           loadingLon: Number(config.loadingLon),
//           boundaryCoords: config.boundaryCoords,
//         },
//         { timeout: 300000 }
//       );

//       const data = response.data || {};
//       if (!data.success) {
//         setError(data.error || 'Failed to generate trip report.');
//         return;
//       }

//       const rawApiTrips = Array.isArray(data.trips) ? data.trips : [];
//       const enriched = enrichTripsForUiAndKml(rawApiTrips, config.boundaryCoords);

//       setTrips(enriched);
//       setTotalFetchedRecords(Number(data.totalRecords || 0));
//       setReportPeriod({
//         startDate: data.startDate || formattedStart.replace('T', ' '),
//         endDate: data.endDate || formattedEnd.replace('T', ' '),
//       });
//       setFileName(
//         isAllSelected
//           ? `Live_All_Trucks (${startDate.slice(0, 10)})`
//           : `Live_${selectedIds.length}_Trucks (${startDate.slice(0, 10)})`
//       );
//       setSelectedVehicleFilter('ALL');
//       setStatusMsg(
//         `${Number(data.totalRecords || 0).toLocaleString()} GPS records processed • ${enriched.length} trip(s) generated across ${new Set(enriched.map((t) => t.vehicle)).size} vehicle(s).`
//       );
//     } catch (err) {
//       console.error('Trip report generation error:', err);
//       const serverMsg = err?.response?.data?.error;
//       setError(`Failed to generate trip report: ${serverMsg || err?.message || 'Unknown error'}`);
//     } finally {
//       stopCountdown();
//       setLoading(false);
//       setProgressText('');
//       setCountdownSec(0);
//       setInitialCountdownSec(0);
//     }
//   };

//   const handleRawFileUpload = (e) => {
//     const file = e.target.files?.[0];
//     if (!file) return;

//     setError('');
//     setStatusMsg('');
//     setFileName(file.name);

//     const reader = new FileReader();
//     reader.onload = (evt) => {
//       try {
//         const data = new Uint8Array(evt.target.result);
//         const workbook = XLSX.read(data, { type: 'array' });

//         const targetSheetName =
//           workbook.SheetNames.find((n) => n.toLowerCase().replace(/\s+/g, '') === 'rawdata') ||
//           workbook.SheetNames[0];

//         const sheet = workbook.Sheets[targetSheetName];
//         const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

//         if (!jsonRows.length) {
//           setError('Uploaded file has no GPS records.');
//           setRawRows([]);
//           return;
//         }

//         const sampleKeys = Object.keys(jsonRows[0]).map((k) => k.trim().toLowerCase());
//         const hasLat = sampleKeys.includes('latitude');
//         const hasLon = sampleKeys.includes('longitude');
//         const hasTime =
//           sampleKeys.includes('fixtime') ||
//           sampleKeys.includes('devicetime') ||
//           sampleKeys.includes('servertime') ||
//           sampleKeys.includes('timestamp');
//         const hasVeh =
//           sampleKeys.includes('device_name') ||
//           sampleKeys.includes('vehicle') ||
//           sampleKeys.includes('vehiclename') ||
//           sampleKeys.includes('name') ||
//           sampleKeys.includes('truck name');

//         if (!hasLat || !hasLon || !hasTime || !hasVeh) {
//           setError(
//             'Required headers: latitude, longitude, time (fixtime/devicetime), and vehicle/device_name.'
//           );
//           setRawRows([]);
//           return;
//         }

//         const normalized = normalizeRawRecords(jsonRows);
//         setRawRows(normalized);
//         setTotalFetchedRecords(normalized.length);
//         setStatusMsg(
//           `Loaded ${normalized.length} GPS records from "${targetSheetName}". Click "Re-Run Loaded Data" to process.`
//         );
//       } catch (err) {
//         console.error(err);
//         setError('Failed to parse file. Please upload a valid CSV, XLSX, or XLS file.');
//       }
//     };
//     reader.readAsArrayBuffer(file);
//   };

//   const runBoundaryCrossingTrips = () => {
//     setError('');
//     setStatusMsg('');
//     setLoading(true);
//     setProgressText('Processing smart trips from loaded GPS records...');

//     setTimeout(() => {
//       try {
//         const smartTrips = computeSmartTripsClient(rawRows, {
//           loadingLat: Number(config.loadingLat),
//           loadingLon: Number(config.loadingLon),
//           boundaryCoords: config.boundaryCoords,
//         });
//         const enriched = enrichTripsForUiAndKml(smartTrips, config.boundaryCoords);
//         setTrips(enriched);
//         setSelectedVehicleFilter('ALL');
//         setStatusMsg(
//           `Loaded ${rawRows.length} records • ${enriched.length} trip(s) generated across ${new Set(enriched.map((t) => t.vehicle)).size} vehicle(s).`
//         );
//       } catch (err) {
//         console.error(err);
//         setError('Error while processing smart trips.');
//       } finally {
//         setLoading(false);
//         setProgressText('');
//       }
//     }, 30);
//   };

//   const vehicleSummary = useMemo(() => {
//     const map = new Map();
//     for (const t of trips) {
//       if (!map.has(t.vehicle)) {
//         map.set(t.vehicle, { vehicle: t.vehicle, totalTrips: 0, totalDistM: 0 });
//       }
//       const entry = map.get(t.vehicle);
//       entry.totalTrips += 1;
//       entry.totalDistM += Number(t.pathDistM) || 0;
//     }
//     return Array.from(map.values()).map((v) => ({
//       vehicle: v.vehicle,
//       totalTrips: v.totalTrips,
//       avgLeadKm: v.totalTrips > 0 ? Number((v.totalDistM / v.totalTrips / 1000.0).toFixed(2)) : 0,
//     }));
//   }, [trips]);

//   const filteredTrips = useMemo(() => {
//     if (selectedVehicleFilter === 'ALL') return trips;
//     return trips.filter((t) => t.vehicle === selectedVehicleFilter);
//   }, [trips, selectedVehicleFilter]);

//   const downloadCombinedKml = () => {
//     if (!trips.length) return;
//     const boundaryLineCoords = config.boundaryCoords
//       .map(([lon, lat]) => `${lon},${lat},0`)
//       .join(' ');

//     const boundaryPlacemark = `<Placemark><name>${xmlEscape(config.boundaryName)}</name><styleUrl>#boundary</styleUrl><LineString><tessellate>1</tessellate><coordinates>${boundaryLineCoords}</coordinates></LineString></Placemark>`;
//     const body = trips.map((t) => t.placemarkXml).join('\n');

//     const kml = [
//       `<?xml version="1.0" encoding="UTF-8"?>`,
//       `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>`,
//       `<name>All_Boundary_Trips</name>`,
//       `<Style id="track"><LineStyle><color>ff00ffff</color><width>4</width></LineStyle></Style>`,
//       `<Style id="boundary"><LineStyle><color>ffff0000</color><width>4</width></LineStyle></Style>`,
//       boundaryPlacemark,
//       body,
//       `</Document></kml>`,
//     ].join('\n');

//     const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
//     const url = URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = `All_Boundary_Trips_${new Date().toISOString().slice(0, 10)}.kml`;
//     document.body.appendChild(a);
//     a.click();
//     document.body.removeChild(a);
//     setTimeout(() => URL.revokeObjectURL(url), 1000);
//   };

//   const exportCompiledExcel = () => {
//     if (!trips.length) return;

//     const pStart = reportPeriod.startDate || (startDate ? startDate.replace('T', ' ') : '');
//     const pEnd = reportPeriod.endDate || (endDate ? endDate.replace('T', ' ') : '');

//     const slabs = TRIP_DISTANCE_SLABS.map((s) => s.label);
//     const dkTrips = trips.filter((t) => (t.category || tripGetCategory(t.vehicle)) === 'DK');
//     const vTrips = trips.filter((t) => (t.category || tripGetCategory(t.vehicle)) === 'V');

//     const selectedDeviceNames = isAllSelected
//       ? devices.map((d) => String(d.name || '').trim())
//       : selectedDevicesList.map((d) => String(d.name || '').trim());

//     const activeDK = selectedDeviceNames.filter((n) => tripGetCategory(n) === 'DK');
//     const activeV = selectedDeviceNames.filter((n) => tripGetCategory(n) === 'V');
//     const activeExc = devices
//       .map((d) => String(d.name || '').trim())
//       .filter((n) => tripGetCategory(n) === 'EXCAVATOR');
//     const activeLoaders = devices
//       .map((d) => String(d.name || '').trim())
//       .filter((n) => tripGetCategory(n) === 'LOADER');

//     const wb = XLSX.utils.book_new();

//     const aoaDK = buildMatrixAoa(
//       'Truck No',
//       pStart,
//       pEnd,
//       [...activeDK, ...dkTrips.map((t) => t.vehicle)],
//       slabs,
//       (t) => t.vehicle,
//       (t) => tripGetSlab(Number(t.leadKm) || 0),
//       dkTrips
//     );
//     const aoaExc = buildMatrixAoa(
//       'Excavator',
//       pStart,
//       pEnd,
//       [...activeExc, ...dkTrips.map((t) => t.machineName)],
//       slabs,
//       (t) => t.machineName,
//       (t) => tripGetSlab(Number(t.leadKm) || 0),
//       dkTrips
//     );
//     const aoaV = buildMatrixAoa(
//       'Truck No',
//       pStart,
//       pEnd,
//       [...activeV, ...vTrips.map((t) => t.vehicle)],
//       slabs,
//       (t) => t.vehicle,
//       (t) => tripGetSlab(Number(t.leadKm) || 0),
//       vTrips
//     );
//     const aoaLoader = buildMatrixAoa(
//       'Loader',
//       pStart,
//       pEnd,
//       [...activeLoaders, ...vTrips.map((t) => t.machineName)],
//       TRIP_DESTINATIONS,
//       (t) => t.machineName,
//       (t) => t.destination || 'Not Specified',
//       vTrips
//     );
// const aoaTS = buildMatrixAoa(
//   'Truck No',
//   pStart,
//   pEnd,
//   [...activeTS, ...tsTrips.map((t) => t.vehicle)],
//   slabs,
//   (t) => t.vehicle,
//   (t) => tripGetSlab(Number(t.leadKm) || 0),
//   tsTrips
// );
//     const applyWidths = (ws, count) => {
//       ws['!cols'] = Array.from({ length: count }, (_, idx) => ({ wch: idx === 0 ? 18 : 16 }));
//       return ws;
//     };

//     XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaDK), slabs.length + 1), 'For D and K');
//     XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaExc), slabs.length + 1), 'Excavator Wise');
//     XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaV), slabs.length + 1), 'For V');
//     XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaLoader), TRIP_DESTINATIONS.length + 1), 'Loader Wise');
//     XLSX.utils.book_append_sheet(
//       wb,
//       applyWidths(XLSX.utils.aoa_to_sheet(aoaTS), slabs.length + 1),
//       'For TS'
//     );
//         XLSX.writeFile(wb, `Trip_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
//   };

//   const overallAvgLeadKm = useMemo(() => {
//     if (!trips.length) return '0.00';
//     const sum = trips.reduce((acc, t) => acc + (Number(t.pathDistM) || 0), 0);
//     return (sum / trips.length / 1000.0).toFixed(2);
//   }, [trips]);

//   const progressPercent =
//     initialCountdownSec > 0
//       ? Math.max(
//           8,
//           Math.min(100, Math.round(((initialCountdownSec - countdownSec) / initialCountdownSec) * 100))
//         )
//       : 15;

//   const timerDisplay = countdownSec > 0 ? `${countdownSec}s` : 'Finishing...';

//   return (
//     <div className="p-4 sm:p-6 lg:p-8 bg-slate-100/90 min-h-screen text-slate-800 w-full max-w-full overflow-x-hidden">
//       <div className="max-w-7xl mx-auto space-y-6">
//         {/* Top Page Header */}
//         <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
//           <div>
//             <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold tracking-wider uppercase mb-2">
//               <Navigation className="w-3.5 h-3.5" />
//               <span>Smart Trip Identification Engine</span>
//             </div>
//             <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
//               Trip Processor & Fleet Summary
//             </h1>
//             <p className="text-xs text-slate-500 mt-1">
//               Select trucks & IST time window to fetch GPS records, detect sensor/boundary trips with nearest Excavator/Loader mapping, and generate reports in one step.
//             </p>
//           </div>
//         </div>

//         {/* Alerts */}
//         {error && (
//           <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm">
//             <div className="flex items-center gap-2.5">
//               <AlertCircle size={17} className="shrink-0 text-rose-600" />
//               <span>{error}</span>
//             </div>
//             <button
//               type="button"
//               onClick={() => setError('')}
//               className="p-1 rounded-lg hover:bg-rose-100 cursor-pointer"
//             >
//               <X size={15} />
//             </button>
//           </div>
//         )}

//         {statusMsg && (
//           <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm">
//             <div className="flex items-center gap-2.5">
//               <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
//               <span>{statusMsg}</span>
//             </div>
//             <button
//               type="button"
//               onClick={() => setStatusMsg('')}
//               className="p-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
//             >
//               <X size={15} />
//             </button>
//           </div>
//         )}

//         {/* Balanced 2-Column Workspace: Left = Report Selection, Right = Loading_config */}
//         <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
//           {/* Left Card (7 cols): Live Data Selection & Report Trigger */}
//           <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
//             <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
//               <div className="bg-blue-600/10 p-2.5 rounded-xl border border-blue-200">
//                 <Navigation className="text-blue-600" size={20} />
//               </div>
//               <div>
//                 <h2 className="text-base font-black text-slate-900">1. Select Fleet & Time Window</h2>
//                 <p className="text-xs text-slate-500">
//                   {isAdmin
//                     ? 'Choose "All Trucks" or specific vehicles and IST range to generate trips'
//                     : `Select up to ${MAX_NON_ADMIN_VEHICLES} trucks and max ${MAX_NON_ADMIN_HOURS}h window`}
//                 </p>
//               </div>
//             </div>

//             <form onSubmit={handleFetchAndGenerateTripReport} className="space-y-4">
//               {/* Multi-Select Device Dropdown */}
//               <div ref={dropdownRef} className="relative">
//                 <div className="flex items-center justify-between mb-1.5">
//                   <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
//                     {isAdmin
//                       ? `Trucks / Devices (${isAllSelected ? `All (${devices.length})` : `${selectedIds.length} Selected`})`
//                       : `Trucks / Devices (${selectedIds.length}/${MAX_NON_ADMIN_VEHICLES} Max)`}
//                   </label>
//                   {isAdmin && (
//                     <button
//                       type="button"
//                       onClick={handleToggleAll}
//                       className="text-[11px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
//                     >
//                       {isAllSelected ? 'Clear All' : 'Select All'}
//                     </button>
//                   )}
//                 </div>

//                 <div
//                   onClick={() => setDropdownOpen((o) => !o)}
//                   className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:border-blue-500 focus-within:border-blue-600 transition-all cursor-pointer flex flex-wrap items-center gap-1.5"
//                 >
//                   <Cpu size={16} className="text-slate-400 mr-1 shrink-0" />
//                   {selectedDevicesList.length === 0 ? (
//                     <span className="text-slate-400 font-semibold">
//                       {isAdmin
//                         ? 'Click to select "All" or specific trucks...'
//                         : `Click to select up to ${MAX_NON_ADMIN_VEHICLES} trucks...`}
//                     </span>
//                   ) : isAllSelected ? (
//                     <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5">
//                       <Layers size={13} />
//                       All Trucks ({devices.length})
//                       <X
//                         size={12}
//                         className="hover:text-rose-200"
//                         onClick={(e) => {
//                           e.stopPropagation();
//                           setSelectedIds([]);
//                         }}
//                       />
//                     </span>
//                   ) : (
//                     selectedDevicesList.map((dev) => (
//                       <span
//                         key={dev.traccar_id}
//                         onClick={(e) => {
//                           e.stopPropagation();
//                           toggleDevice(dev.traccar_id);
//                         }}
//                         className="bg-blue-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 hover:bg-blue-700"
//                       >
//                         {dev.name}
//                         <X size={12} />
//                       </span>
//                     ))
//                   )}
//                 </div>

//                 {dropdownOpen && (
//                   <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
//                     <div className="p-2.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
//                       <Search size={14} className="text-slate-400" />
//                       <input
//                         type="text"
//                         value={searchTerm}
//                         onChange={(e) => setSearchTerm(e.target.value)}
//                         placeholder="Search truck name or IMEI..."
//                         className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none"
//                         autoFocus
//                       />
//                       {searchTerm && (
//                         <button
//                           type="button"
//                           onClick={() => setSearchTerm('')}
//                           className="text-slate-400 hover:text-slate-600 cursor-pointer"
//                         >
//                           <X size={14} />
//                         </button>
//                       )}
//                     </div>

//                     {isAdmin && devices.length > 0 && (
//                       <div
//                         onClick={handleToggleAll}
//                         className={`px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer border-b border-slate-100 transition-colors ${
//                           isAllSelected
//                             ? 'bg-indigo-50 text-indigo-900 font-black'
//                             : 'bg-slate-50/70 hover:bg-indigo-50/50 text-slate-800 font-bold'
//                         }`}
//                       >
//                         <div className="flex items-center gap-2.5">
//                           {isAllSelected ? (
//                             <CheckSquare size={16} className="text-indigo-600 shrink-0" />
//                           ) : (
//                             <Square size={16} className="text-slate-400 shrink-0" />
//                           )}
//                           <div>
//                             <p className="font-bold">All Trucks / Fleet</p>
//                             <p className="text-[10px] text-slate-500">
//                               Process all {devices.length} devices into one trip report
//                             </p>
//                           </div>
//                         </div>
//                       </div>
//                     )}

//                     <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
//                       {filteredDevices.length === 0 ? (
//                         <div className="p-4 text-center text-xs text-slate-400">
//                           No matching trucks found
//                         </div>
//                       ) : (
//                         filteredDevices.map((d) => {
//                           const isChecked = selectedIds.includes(String(d.traccar_id));
//                           const isMaxReached =
//                             !isAdmin && !isChecked && selectedIds.length >= MAX_NON_ADMIN_VEHICLES;
//                           return (
//                             <div
//                               key={d.traccar_id}
//                               onClick={() => toggleDevice(d.traccar_id)}
//                               className={`px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
//                                 isChecked
//                                   ? 'bg-blue-50/70 text-blue-900 font-bold'
//                                   : isMaxReached
//                                   ? 'opacity-50 hover:bg-slate-50 text-slate-500'
//                                   : 'hover:bg-slate-50 text-slate-700'
//                               }`}
//                             >
//                               <div className="flex items-center gap-2.5">
//                                 {isChecked ? (
//                                   <CheckSquare size={16} className="text-blue-600 shrink-0" />
//                                 ) : (
//                                   <Square size={16} className="text-slate-400 shrink-0" />
//                                 )}
//                                 <div>
//                                   <p className="font-bold">{d.name}</p>
//                                   <p className="text-[10px] text-slate-400 font-mono">
//                                     IMEI: {d.imei}
//                                   </p>
//                                 </div>
//                               </div>
//                             </div>
//                           );
//                         })
//                       )}
//                     </div>
//                   </div>
//                 )}
//               </div>

//               {/* Start & End Date & Time */}
//               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                 <div>
//                   <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
//                     Start Date & Time (IST)
//                   </label>
//                   <div className="relative">
//                     <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
//                       <Calendar size={15} />
//                     </span>
//                     <input
//                       type="datetime-local"
//                       value={startDate}
//                       onChange={(e) => setStartDate(e.target.value)}
//                       required
//                       className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all"
//                     />
//                   </div>
//                 </div>

//                 <div>
//                   <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
//                     End Date & Time (IST)
//                   </label>
//                   <div className="relative">
//                     <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
//                       <Calendar size={15} />
//                     </span>
//                     <input
//                       type="datetime-local"
//                       value={endDate}
//                       onChange={(e) => setEndDate(e.target.value)}
//                       required
//                       className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all"
//                     />
//                   </div>
//                 </div>
//               </div>

//               {/* Countdown + IST Clock Box */}
//               {loading && (
//                 <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2">
//                   <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
//                     <span className="flex items-center gap-1.5 text-blue-700 font-mono">
//                       <Clock size={14} />
//                       Timer: {timerDisplay}
//                     </span>
//                     <span className="text-slate-800 font-mono bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
//                       {istClock}
//                     </span>
//                   </div>
//                   <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
//                     <div
//                       className="h-full bg-blue-600 transition-all duration-700 rounded-full"
//                       style={{ width: `${progressPercent}%` }}
//                     />
//                   </div>
//                   <p className="text-[11px] text-slate-600 font-medium">
//                     {progressText || 'Generating trip report...'}
//                   </p>
//                 </div>
//               )}

//               {/* Submit Button */}
//               <button
//                 type="submit"
//                 disabled={loading}
//                 className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
//               >
//                 {loading ? (
//                   <>
//                     <Loader2 size={16} className="animate-spin" />
//                     <span>{`Generating Report (${timerDisplay} • ${istClock})`}</span>
//                   </>
//                 ) : (
//                   <>
//                     <Play size={15} />
//                     <span>Generate Trip Report ({selectedIds.length} Trucks)</span>
//                   </>
//                 )}
//               </button>
//             </form>
//           </div>

//           {/* Right Card (5 cols): Saved Loading_config */}
//           <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
//             <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
//               <div className="flex items-center gap-3">
//                 <div className="bg-emerald-600/10 p-2.5 rounded-xl border border-emerald-200">
//                   <MapPin size={20} className="text-emerald-600" />
//                 </div>
//                 <div>
//                   <h2 className="text-base font-black text-slate-900">2. Loading_config</h2>
//                   <p className="text-xs text-slate-500">
//                     Calibration point & active KML boundary (fallback)
//                   </p>
//                 </div>
//               </div>

//               <button
//                 type="button"
//                 onClick={resetConfig}
//                 className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
//                 title="Reset to default client coordinates"
//               >
//                 <RotateCcw size={12} /> Reset
//               </button>
//             </div>

//             <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
//               <div>
//                 <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
//                   Loading Latitude
//                 </label>
//                 <input
//                   type="number"
//                   step="any"
//                   value={config.loadingLat}
//                   onChange={(e) => setConfig((prev) => ({ ...prev, loadingLat: e.target.value }))}
//                   className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-blue-600"
//                 />
//               </div>
//               <div>
//                 <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
//                   Loading Longitude
//                 </label>
//                 <input
//                   type="number"
//                   step="any"
//                   value={config.loadingLon}
//                   onChange={(e) => setConfig((prev) => ({ ...prev, loadingLon: e.target.value }))}
//                   className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-blue-600"
//                 />
//               </div>
//             </div>

//             <div>
//               <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
//                 Active Boundary KML
//               </label>
//               <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
//                 <div className="min-w-0">
//                   <p className="text-xs font-mono font-bold text-slate-800 truncate">
//                     {config.boundaryName}
//                   </p>
//                   <p className="text-[11px] text-slate-500">
//                     {config.boundaryCoords.length} boundary coordinates loaded
//                   </p>
//                 </div>
//                 <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1.5 shrink-0 shadow-xs">
//                   <Upload size={12} /> Change KML
//                   <input
//                     type="file"
//                     accept=".kml"
//                     onChange={handleKmlBoundaryUpload}
//                     className="hidden"
//                   />
//                 </label>
//               </div>
//             </div>

//             <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-[11px] text-slate-600 leading-relaxed">
//               <span className="font-bold text-slate-800">Smart Logic Active:</span> Uses{' '}
//               <span className="font-mono font-bold">IO6/IO9</span> load-unload deltas with nearest{' '}
//               <span className="font-mono font-bold">Excavator/Loader</span> mapping, and automatically falls back to boundary crossing when sensor range is unavailable.
//             </div>
//           </div>
//         </div>

//         {/* KPI Summary Cards */}
//         <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 GPS Records
//               </p>
//               <p className="text-2xl font-black text-slate-900 mt-1">
//                 {totalFetchedRecords.toLocaleString()}
//               </p>
//             </div>
//             <div className="bg-slate-100 p-3 rounded-xl text-slate-600">
//               <Database size={20} />
//             </div>
//           </div>

//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 Loaded Trips
//               </p>
//               <p className="text-2xl font-black text-blue-600 mt-1">{trips.length}</p>
//             </div>
//             <div className="bg-blue-50 p-3 rounded-xl text-blue-600">
//               <Route size={20} />
//             </div>
//           </div>

//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 Active Vehicles
//               </p>
//               <p className="text-2xl font-black text-emerald-600 mt-1">{vehicleSummary.length}</p>
//             </div>
//             <div className="bg-emerald-50 p-3 rounded-xl text-emerald-600">
//               <Truck size={20} />
//             </div>
//           </div>

//           <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
//             <div>
//               <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
//                 Average Lead
//               </p>
//               <p className="text-2xl font-black text-slate-900 mt-1">{overallAvgLeadKm} km</p>
//             </div>
//             <div className="bg-indigo-50 p-3 rounded-xl text-indigo-600">
//               <Gauge size={20} />
//             </div>
//           </div>
//         </div>

//         {/* Generated Trip Report Section */}
//         <div className="space-y-6">
//           {/* Action Bar + VehicleSummary */}
//           <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
//             <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
//               <div>
//                 <h3 className="text-base font-black text-slate-900">
//                   3. Vehicle Trip Summary ({vehicleSummary.length} Vehicles)
//                 </h3>
//                 <p className="text-xs text-slate-500">
//                   Click any vehicle row to filter its individual trips below
//                 </p>
//               </div>

//               {trips.length > 0 && (
//                 <div className="flex flex-wrap items-center gap-2.5">
//                   <button
//                     type="button"
//                     onClick={downloadCombinedKml}
//                     className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
//                   >
//                     <Download size={14} />
//                     <span>Combined KML ({trips.length})</span>
//                   </button>
//                   <button
//                     type="button"
//                     onClick={exportCompiledExcel}
//                     className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
//                   >
//                     <FileSpreadsheet size={15} />
//                     <span>Compiled Excel (.xlsx)</span>
//                   </button>
//                 </div>
//               )}
//             </div>

//             {vehicleSummary.length === 0 ? (
//               <div className="text-center py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
//                 <p className="text-xs font-bold text-slate-500">No trip report generated yet</p>
//                 <p className="text-[11px] text-slate-400 mt-1">
//                   Select trucks & IST date/time above and click "Generate Trip Report".
//                 </p>
//               </div>
//             ) : (
//               <div className="overflow-x-auto max-h-80 rounded-xl border border-slate-200">
//                 <table className="w-full text-left text-xs text-slate-700">
//                   <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200 sticky top-0">
//                     <tr>
//                       <th className="px-4 py-3">Vehicle</th>
//                       <th className="px-4 py-3">Total Trips</th>
//                       <th className="px-4 py-3">Average Lead (km)</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-slate-100 font-mono">
//                     {vehicleSummary.map((v) => (
//                       <tr
//                         key={v.vehicle}
//                         onClick={() =>
//                           setSelectedVehicleFilter((prev) => (prev === v.vehicle ? 'ALL' : v.vehicle))
//                         }
//                         className={`cursor-pointer transition-colors ${
//                           selectedVehicleFilter === v.vehicle
//                             ? 'bg-blue-50 text-blue-900'
//                             : 'hover:bg-slate-50'
//                         }`}
//                       >
//                         <td className="px-4 py-3 font-sans font-bold text-slate-900">
//                           {v.vehicle}
//                         </td>
//                         <td className="px-4 py-3 font-bold text-blue-600">{v.totalTrips}</td>
//                         <td className="px-4 py-3 font-semibold">{v.avgLeadKm.toFixed(2)} km</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>

//           {/* Trip Detail Table */}
//           <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
//             <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
//               <div>
//                 <h3 className="text-base font-black text-slate-900">
//                   4. Detected Trips Log ({filteredTrips.length})
//                 </h3>
//                 <p className="text-xs text-slate-500">
//                   Detailed trip records with assigned Excavator / Loader and destination
//                 </p>
//               </div>

//               {vehicleSummary.length > 0 && (
//                 <div className="flex items-center gap-2">
//                   <Filter size={14} className="text-slate-400" />
//                   <select
//                     value={selectedVehicleFilter}
//                     onChange={(e) => setSelectedVehicleFilter(e.target.value)}
//                     className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
//                   >
//                     <option value="ALL">All Vehicles ({trips.length} trips)</option>
//                     {vehicleSummary.map((v) => (
//                       <option key={v.vehicle} value={v.vehicle}>
//                         {v.vehicle} ({v.totalTrips} trips)
//                       </option>
//                     ))}
//                   </select>
//                 </div>
//               )}
//             </div>

//             {filteredTrips.length === 0 ? (
//               <div className="text-center py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
//                 <p className="text-xs font-bold text-slate-500">No trips to display</p>
//                 <p className="text-[11px] text-slate-400 mt-1">
//                   Generated trips will appear here automatically once processed.
//                 </p>
//               </div>
//             ) : (
//               <div className="overflow-x-auto max-h-[480px] rounded-xl border border-slate-200">
//                 <table className="w-full text-left text-xs text-slate-700">
//                   <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200 sticky top-0">
//                     <tr>
//                       <th className="px-3.5 py-3">Vehicle</th>
//                       <th className="px-3.5 py-3">Trip #</th>
//                       <th className="px-3.5 py-3">Machine</th>
//                       <th className="px-3.5 py-3">Destination</th>
//                       <th className="px-3.5 py-3">Start Time</th>
//                       <th className="px-3.5 py-3">End Time</th>
//                       <th className="px-3.5 py-3">Path Dist (m)</th>
//                       <th className="px-3.5 py-3">Duration (min)</th>
//                       <th className="px-3.5 py-3">KML File</th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-slate-100 font-mono">
//                     {filteredTrips.map((t) => (
//                       <tr key={t.tripNo} className="hover:bg-slate-50 transition-colors">
//                         <td className="px-3.5 py-2.5 font-sans font-bold text-slate-900 whitespace-nowrap">
//                           {t.vehicle}
//                         </td>
//                         <td className="px-3.5 py-2.5">{t.tripNo}</td>
//                         <td className="px-3.5 py-2.5 font-sans font-bold text-emerald-700 whitespace-nowrap">
//                           {t.machineName}
//                         </td>
//                         <td className="px-3.5 py-2.5 font-sans text-slate-600 whitespace-nowrap">
//                           {t.destination}
//                         </td>
//                         <td className="px-3.5 py-2.5 text-[11px] whitespace-nowrap">{t.startTime}</td>
//                         <td className="px-3.5 py-2.5 text-[11px] whitespace-nowrap">{t.endTime}</td>
//                         <td className="px-3.5 py-2.5 font-bold text-blue-700">{t.pathDistM}</td>
//                         <td className="px-3.5 py-2.5">{t.durationMin}</td>
//                         <td className="px-3.5 py-2.5 font-sans text-[11px] text-slate-600 whitespace-nowrap">
//                           {t.kmlFile}
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             )}
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default GeneralTripProcessor;


















const MAX_NON_ADMIN_VEHICLES = 3;
const MAX_NON_ADMIN_HOURS = 8;
const MAX_NON_ADMIN_MS = MAX_NON_ADMIN_HOURS * 60 * 60 * 1000;

const TRIP_EARTH_RADIUS_M = 6371000.0;

const TRIP_DEFAULT_LOADING_POINT = {
  latitude: 22.32115,
  longitude: 82.65352,
};

const TRIP_DEFAULT_BOUNDARY_COORDS = [
  [82.64966264564997, 22.33467800191211],
  [82.65059824486633, 22.32890906338424],
  [82.65176767503674, 22.32642024405503],
  [82.65382148420177, 22.32506115602197],
  [82.65898019117137, 22.32320836577648],
  [82.6623309419314, 22.32302331537531],
  [82.66456515359265, 22.32296996816192],
  [82.66699843699921, 22.32312008478754],
  [82.66895500296896, 22.32278188479397],
  [82.6723354107381, 22.32273379500245],
  [82.67386992698972, 22.32265539251172],
];

const TRIP_DISTANCE_SLABS = [
  { label: '1 to 2 Km', min: 1, max: 2 },
  { label: '2 to 3 Km', min: 2, max: 3 },
  { label: '3 to 4 Km', min: 3, max: 4 },
  { label: '4 to 5 Km', min: 4, max: 5 },
  { label: '5 to 6 Km', min: 5, max: 6 },
  { label: '6 to 7 Km', min: 6, max: 7 },
  { label: '7 to 8 Km', min: 7, max: 8 },
  { label: '8 to 9 Km', min: 8, max: 9 },
  { label: '9 to 10 Km', min: 9, max: 10 },
  { label: '10 to 11 Km', min: 10, max: 11 },
  { label: '11 to 12 Km', min: 11, max: 12 },
  { label: '12 to 13 Km', min: 12, max: 13 },
  { label: '13 to 14 Km', min: 13, max: 14 },
  { label: '14 to 15 Km', min: 14, max: 15 },
  { label: 'More Than 15 Km', min: 15, max: Infinity },
];

const TRIP_DESTINATIONS = [
  'RVR TRS',
  'TRS2 (Phoenix)',
  'TRS (HTPS)',
  'Siding (OKMR)',
  'Siding (NK-1)',
  'Siding NK-2',
  'Not Specified',
];

const STORAGE_KEY = 'boundary_trip_processor_config_v1';

const getIsAdminUser = () => {
  try {
    const storedUser = JSON.parse(
      localStorage.getItem('user') || localStorage.getItem('adminUser') || '{}'
    );
    const userRole = (storedUser.role || '').toLowerCase();
    return (
      userRole === 'admin' ||
      storedUser.email === 'admin@trucktrak.com' ||
      (storedUser.email || '').includes('admin') ||
      Boolean(localStorage.getItem('adminToken'))
    );
  } catch {
    return false;
  }
};

const formatIstClock = (dateObj = new Date()) => {
  return `${dateObj
    .toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
    .toUpperCase()} IST`;
};

const getCountdownStartSeconds = (truckCount, startVal, endVal) => {
  let hoursSpan = 8;
  if (startVal && endVal) {
    const diffMs = new Date(endVal).getTime() - new Date(startVal).getTime();
    if (!Number.isNaN(diffMs) && diffMs > 0) {
      hoursSpan = Math.max(1, diffMs / (1000 * 60 * 60));
    }
  }
  const complexityFactor = Math.min(hoursSpan / 8, 4);
  const rawSec = 4 + truckCount * 0.08 * complexityFactor;
  return Math.min(Math.max(Math.round(rawSec), 5), 60);
};

function tripFormatIst(ms) {
  if (Number.isNaN(ms)) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(ms));

  const get = (t) => parts.find((p) => p.type === t)?.value || '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

const tripHaversineM = (lat1, lon1, lat2, lon2) => {
  const p = Math.PI / 180.0;
  const a =
    Math.sin(((lat2 - lat1) * p) / 2.0) ** 2 +
    Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(((lon2 - lon1) * p) / 2.0) ** 2;
  const clamped = Math.min(1.0, Math.max(0.0, a));
  return TRIP_EARTH_RADIUS_M * 2.0 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1.0 - clamped));
};

const tripSignedDistM = (lat, lon, boundaryLonLat) => {
  const deg2rad = Math.PI / 180.0;
  const cosLat = Math.cos(lat * deg2rad);
  const px = lon * cosLat * deg2rad * TRIP_EARTH_RADIUS_M;
  const py = lat * deg2rad * TRIP_EARTH_RADIUS_M;

  let best = 1e30;
  let signedRes = 0.0;

  for (let i = 0; i < boundaryLonLat.length - 1; i++) {
    const lon1 = Number(boundaryLonLat[i][0]);
    const lat1 = Number(boundaryLonLat[i][1]);
    const lon2 = Number(boundaryLonLat[i + 1][0]);
    const lat2 = Number(boundaryLonLat[i + 1][1]);

    const ax = lon1 * cosLat * deg2rad * TRIP_EARTH_RADIUS_M;
    const ay = lat1 * deg2rad * TRIP_EARTH_RADIUS_M;
    const bx = lon2 * cosLat * deg2rad * TRIP_EARTH_RADIUS_M;
    const by = lat2 * deg2rad * TRIP_EARTH_RADIUS_M;

    const abx = bx - ax;
    const aby = by - ay;
    const denom = abx * abx + aby * aby + 0.0000001;
    let t = ((px - ax) * abx + (py - ay) * aby) / denom;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;

    const projX = ax + t * abx;
    const projY = ay + t * aby;
    const d = Math.hypot(px - projX, py - projY);
    const cross = abx * (py - ay) - aby * (px - ax);
    const sd = cross < 0 ? -d : d;

    if (d < best) {
      best = d;
      signedRes = sd;
    }
  }
  return signedRes;
};

const tripGetCategory = (name) => {
  const s = String(name || '').trim().toUpperCase();
  if (!s) return 'OTHER';
  if (s.startsWith('TS')) return 'TS';
  if (s.startsWith('EXCV') || s.startsWith('EXC') || s.startsWith('EX') || s.startsWith('E')) {
    return 'EXC';
  }
  if (
    s.startsWith('LOD') ||
    s.startsWith('LOADER') ||
    s.startsWith('PAYLOADER') ||
    s.startsWith('PL') ||
    s.startsWith('L') ||
    s.startsWith('H') ||
    s.startsWith('P')
  ) {
    return 'LOD';
  }
  if (s.startsWith('D') || s.startsWith('K')) return 'DK';
  if (s.startsWith('V') || s.startsWith('VOLVO')) return 'V';
  return 'OTHER';
};

const tripIsExcluded = (name) => {
  const s = String(name || '').trim().toLowerCase();
  if (!s) return true;
  if (s.includes('camp')) return true;
  const cat = tripGetCategory(name);
  return cat === 'EXC' || cat === 'LOD' || cat === 'OTHER';
};

const isMachineDevice = (name) => {
  const cat = tripGetCategory(name);
  return cat === 'EXC' || cat === 'LOD';
};

const tripGetSlab = (km) => {
  const val = Number(km) || 0;
  if (val < 2) return '1 to 2 Km';
  for (const s of TRIP_DISTANCE_SLABS) {
    if (val >= s.min && val < s.max) return s.label;
  }
  return 'More Than 15 Km';
};

const safeFileName = (s) => String(s).replace(/[\\/:*?"<>|]/g, '_');

const xmlEscape = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const parseKmlCoordinatesText = (xmlText) => {
  const matches = [...String(xmlText).matchAll(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/gi)];
  if (!matches.length) return [];

  const pts = [];
  for (const m of matches) {
    const tokens = (m[1] || '').trim().split(/\s+/);
    for (const tok of tokens) {
      if (!tok) continue;
      const parts = tok.split(',');
      if (parts.length >= 2) {
        const lon = Number(parts[0]);
        const lat = Number(parts[1]);
        if (!Number.isNaN(lon) && !Number.isNaN(lat)) {
          pts.push([lon, lat]);
        }
      }
    }
  }
  return pts;
};

const parseTimestampMs = (val) => {
  if (val === null || val === undefined || val === '') return NaN;

  if (typeof val === 'number' && val > 20000 && val < 100000) {
    const utcDays = Math.floor(val - 25569);
    const utcValue = utcDays * 86400;
    const fractionalDay = val - Math.floor(val) + 0.0000001;
    let totalSeconds = Math.floor(86400 * fractionalDay);
    const seconds = totalSeconds % 60;
    totalSeconds -= seconds;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    return (utcValue + hours * 3600 + minutes * 60 + seconds) * 1000;
  }

  const str = String(val).trim();
  const dmyMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/
  );
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    const hour = Number(dmyMatch[4] || 0);
    const min = Number(dmyMatch[5] || 0);
    const sec = Number(dmyMatch[6] || 0);
    return new Date(year, month, day, hour, min, sec).getTime();
  }

  const d = new Date(str).getTime();
  return Number.isNaN(d) ? NaN : d;
};

const normalizeRawRecords = (jsonRows) => {
  if (!Array.isArray(jsonRows) || !jsonRows.length) return [];
  return jsonRows.map((row, idx) => {
    const lowerMap = {};
    Object.keys(row).forEach((k) => {
      lowerMap[k.trim().toLowerCase()] = row[k];
    });

    const rawTime =
      lowerMap.fixtime ??
      lowerMap.devicetime ??
      lowerMap.servertime ??
      lowerMap.timestamp;

    const vehName = String(
      lowerMap.device_name ||
        lowerMap.vehicle ||
        lowerMap.vehiclename ||
        lowerMap['truck name'] ||
        lowerMap.name ||
        ''
    ).trim();

    const rawIo6 = lowerMap.io6 ?? lowerMap.io_6;
    const rawIo9 = lowerMap.io9 ?? lowerMap.io_9;

    return {
      _excelRow: idx + 2,
      vehicle: vehName,
      timeRaw: rawTime,
      timeMs: parseTimestampMs(rawTime),
      latitude: Number(lowerMap.latitude),
      longitude: Number(lowerMap.longitude),
      io6: rawIo6 !== undefined && rawIo6 !== null && rawIo6 !== '' ? Number(rawIo6) : null,
      io9: rawIo9 !== undefined && rawIo9 !== null && rawIo9 !== '' ? Number(rawIo9) : null,
    };
  });
};

function computeSmartTripsClient(records, opts = {}) {
  const refLat = Number(opts.loadingLat ?? TRIP_DEFAULT_LOADING_POINT.latitude);
  const refLon = Number(opts.loadingLon ?? TRIP_DEFAULT_LOADING_POINT.longitude);
  const minDist = Number(opts.minDistanceMeters ?? 300);
  const boundaryCoords =
    Array.isArray(opts.boundaryCoords) && opts.boundaryCoords.length >= 2
      ? opts.boundaryCoords
      : TRIP_DEFAULT_BOUNDARY_COORDS;
  const allowAllEligible = Boolean(opts.allowAllEligible);

  const refSign = tripSignedDistM(refLat, refLon, boundaryCoords);
  const byVeh = new Map();

  for (const r of records) {
    if (!r.vehicle) continue;
    if (!allowAllEligible && tripIsExcluded(r.vehicle)) continue;
    if (Number.isNaN(r.latitude) || Number.isNaN(r.longitude) || Number.isNaN(r.timeMs)) continue;
    if (!byVeh.has(r.vehicle)) byVeh.set(r.vehicle, []);
    byVeh.get(r.vehicle).push(r);
  }

  const trips = [];
  let tripNo = 0;

  for (const [veh, rawPts] of byVeh.entries()) {
    const pts = [...rawPts].sort((a, b) => a.timeMs - b.timeMs);
    if (pts.length < 2) continue;

    const side = new Array(pts.length);
    const dist = new Array(pts.length);
    for (let i = 0; i < pts.length; i++) {
      const sd = tripSignedDistM(pts[i].latitude, pts[i].longitude, boundaryCoords);
      dist[i] = sd;
      side[i] = sd * refSign > 0 ? -1 : 1;
    }

    const runs = [];
    let runStart = 0;
    let curSide = side[0];
    for (let i = 1; i < pts.length; i++) {
      if (side[i] !== curSide) {
        runs.push({ side: curSide, start: runStart, end: i - 1 });
        runStart = i;
        curSide = side[i];
      }
    }
    runs.push({ side: curSide, start: runStart, end: pts.length - 1 });

    let j = 0;
    while (j < runs.length) {
      if (runs[j].side === -1) {
        let unloadIdx = -1;
        for (let k = j + 1; k < runs.length; k++) {
          if (runs[k].side === 1) {
            unloadIdx = k;
            break;
          }
        }
        if (unloadIdx !== -1) {
          let startIdx = runs[j].start;
          let maxL = -1;
          for (let i = runs[j].start; i <= runs[j].end; i++) {
            const ad = Math.abs(dist[i]);
            if (ad > maxL) {
              maxL = ad;
              startIdx = i;
            }
          }

          let endIdx = runs[unloadIdx].start;
          let maxU = -1;
          for (let i = runs[unloadIdx].start; i <= runs[unloadIdx].end; i++) {
            const ad = Math.abs(dist[i]);
            if (ad > maxU) {
              maxU = ad;
              endIdx = i;
            }
          }

          if (endIdx > startIdx) {
            let pathDist = 0;
            for (let i = startIdx + 1; i <= endIdx; i++) {
              pathDist += tripHaversineM(
                pts[i - 1].latitude,
                pts[i - 1].longitude,
                pts[i].latitude,
                pts[i].longitude
              );
            }
            if (pathDist >= minDist) {
              tripNo += 1;
              trips.push({
                tripNo,
                vehicle: veh,
                category: tripGetCategory(veh),
                machineName: 'Boundary',
                destination: 'Not Specified',
                startTime: tripFormatIst(pts[startIdx].timeMs),
                startLat: pts[startIdx].latitude,
                startLon: pts[startIdx].longitude,
                startBoundaryDistM: Number(Math.abs(dist[startIdx]).toFixed(1)),
                startIo6: pts[startIdx].io6,
                startIo9: pts[startIdx].io9,
                endTime: tripFormatIst(pts[endIdx].timeMs),
                endLat: pts[endIdx].latitude,
                endLon: pts[endIdx].longitude,
                endBoundaryDistM: Number(Math.abs(dist[endIdx]).toFixed(1)),
                endIo6: pts[endIdx].io6,
                endIo9: pts[endIdx].io9,
                pathDistM: Number(pathDist.toFixed(1)),
                leadKm: Number((pathDist / 1000.0).toFixed(2)),
                durationMin: Number(((pts[endIdx].timeMs - pts[startIdx].timeMs) / 60000.0).toFixed(1)),
                mode: 'fallback_current',
              });
            }
          }
          j = unloadIdx + 1;
        } else {
          j += 1;
        }
      } else {
        j += 1;
      }
    }
  }
  return trips;
}

const enrichTripsForUiAndKml = (rawTrips, boundaryCoords) => {
  return (rawTrips || []).map((t, idx) => {
    const tripNo = t.tripNo ?? idx + 1;
    const veh = t.vehicle;
    const kmlFile = t.kmlFile || `${safeFileName(veh)}_Trip_${String(tripNo).padStart(3, '0')}.kml`;

    const startBoundaryDistM =
      t.startBoundaryDistM ??
      (t.startLat && t.startLon
        ? Number(Math.abs(tripSignedDistM(t.startLat, t.startLon, boundaryCoords)).toFixed(1))
        : 0);

    const endBoundaryDistM =
      t.endBoundaryDistM ??
      (t.endLat && t.endLon
        ? Number(Math.abs(tripSignedDistM(t.endLat, t.endLon, boundaryCoords)).toFixed(1))
        : 0);

    const placemarkXml =
      t.placemarkXml ||
      [
        `<Placemark><name>${xmlEscape(`${veh} Trip ${tripNo} (${t.machineName || 'Machine'})`)}</name><styleUrl>#track</styleUrl><LineString><tessellate>1</tessellate><coordinates>${t.startLon},${t.startLat},0 ${t.endLon},${t.endLat},0</coordinates></LineString></Placemark>`,
        `<Placemark><name>${xmlEscape(`${veh} Start (${t.startTime})`)}</name><Point><coordinates>${t.startLon},${t.startLat},0</coordinates></Point></Placemark>`,
        `<Placemark><name>${xmlEscape(`${veh} End (${t.endTime})`)}</name><Point><coordinates>${t.endLon},${t.endLat},0</coordinates></Point></Placemark>`,
      ].join('\n');

    return {
      ...t,
      tripNo,
      category: t.category || tripGetCategory(veh),
      machineName: t.machineName || 'Not Specify',
      destination: t.destination || 'Not Specified',
      startBoundaryDistM,
      endBoundaryDistM,
      leadKm: t.leadKm ?? Number(((Number(t.pathDistM) || 0) / 1000.0).toFixed(2)),
      kmlFile,
      placemarkXml,
    };
  });
};

const buildMatrixAoa = (firstCol, startDate, endDate, rowsArr, colsArr, getR, getC, subTrips) => {
  const uniqueRows = Array.from(new Set(rowsArr.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true })
  );
  const map = new Map();
  for (const r of uniqueRows) {
    map.set(r, new Map(colsArr.map((c) => [c, 0])));
  }
  for (const t of subTrips) {
    const r = getR(t);
    const c = getC(t);
    if (map.has(r) && map.get(r).has(c)) {
      map.get(r).set(c, map.get(r).get(c) + 1);
    }
  }

  const row1 = new Array(Math.max(6, colsArr.length + 1)).fill('');
  row1[0] = 'Period';
  row1[1] = `Start Date with Time: ${startDate}`;
  row1[5] = `End date with Time: ${endDate}`;

  const aoa = [row1, [firstCol, ...colsArr]];
  const totals = new Array(colsArr.length).fill(0);

  for (const r of uniqueRows) {
    const rm = map.get(r);
    const vals = colsArr.map((c, idx) => {
      const v = rm.get(c) || 0;
      totals[idx] += v;
      return v;
    });
    aoa.push([r, ...vals]);
  }
  aoa.push(['Total', ...totals]);
  return aoa;
};

const GeneralTripProcessor = () => {
  const isAdmin = getIsAdminUser();
  const apiBaseUrl = import.meta.env.VITE_API_URL || 'https://knrkusmunda.tech';

  const [config, setConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          loadingLat: parsed.loadingLat ?? TRIP_DEFAULT_LOADING_POINT.latitude,
          loadingLon: parsed.loadingLon ?? TRIP_DEFAULT_LOADING_POINT.longitude,
          boundaryName: parsed.boundaryName || 'Boundary line1.kml',
          boundaryCoords:
            Array.isArray(parsed.boundaryCoords) && parsed.boundaryCoords.length >= 2
              ? parsed.boundaryCoords
              : TRIP_DEFAULT_BOUNDARY_COORDS,
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      loadingLat: TRIP_DEFAULT_LOADING_POINT.latitude,
      loadingLon: TRIP_DEFAULT_LOADING_POINT.longitude,
      boundaryName: 'Boundary line1.kml',
      boundaryCoords: TRIP_DEFAULT_BOUNDARY_COORDS,
    };
  });

  const [devices, setDevices] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [countdownSec, setCountdownSec] = useState(0);
  const [initialCountdownSec, setInitialCountdownSec] = useState(0);
  const [istClock, setIstClock] = useState(() => formatIstClock());

  const [rawRows, setRawRows] = useState([]);
  const [totalFetchedRecords, setTotalFetchedRecords] = useState(0);
  const [reportPeriod, setReportPeriod] = useState({ startDate: '', endDate: '' });
  const [fileName, setFileName] = useState('');
  const [trips, setTrips] = useState([]);
  const [selectedVehicleFilter, setSelectedVehicleFilter] = useState('ALL');
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const dropdownRef = useRef(null);
  const timerIntervalRef = useRef(null);

  useEffect(() => {
    const fetchDevices = async () => {
      try {
        const res = await axios.get(`${apiBaseUrl}/api/vehicles/live`);
        setDevices(res.data || []);
      } catch (err) {
        console.error('Error fetching devices:', err);
      }
    };
    fetchDevices();
  }, [apiBaseUrl]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (e) {
      console.error(e);
    }
  }, [config]);

  const startCountdown = (truckCount, startVal, endVal) => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    const startFrom = getCountdownStartSeconds(truckCount, startVal, endVal);
    setInitialCountdownSec(startFrom);
    setCountdownSec(startFrom);
    setIstClock(formatIstClock(new Date()));

    timerIntervalRef.current = setInterval(() => {
      setIstClock(formatIstClock(new Date()));
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
  };

  const stopCountdown = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  };

  const isAllSelected = isAdmin && devices.length > 0 && selectedIds.length === devices.length;

  const toggleDevice = (id) => {
    const strId = String(id);
    setSelectedIds((prev) => {
      if (prev.includes(strId)) {
        return prev.filter((item) => item !== strId);
      }
      if (!isAdmin && prev.length >= MAX_NON_ADMIN_VEHICLES) {
        setError(
          `Non-admin users can select a maximum of ${MAX_NON_ADMIN_VEHICLES} vehicles at a time.`
        );
        return prev;
      }
      setError('');
      return [...prev, strId];
    });
  };

  const handleToggleAll = () => {
    if (!isAdmin) {
      setError(
        `Select All is available for Admin only. Non-admin users can select up to ${MAX_NON_ADMIN_VEHICLES} vehicles.`
      );
      return;
    }
    setError('');
    if (isAllSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(devices.map((d) => String(d.traccar_id)));
    }
  };

  const validateDateWindow = () => {
    if (!startDate || !endDate) {
      return 'Please select both Start Date & Time and End Date & Time.';
    }
    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      return 'Please enter valid Start and End Date & Time values.';
    }
    if (endMs <= startMs) {
      return 'End Date & Time must be after Start Date & Time.';
    }
    if (!isAdmin && endMs - startMs > MAX_NON_ADMIN_MS) {
      return `Non-admin users can process a maximum window of ${MAX_NON_ADMIN_HOURS} hours at a time.`;
    }
    return '';
  };

  const filteredDevices = devices.filter((d) => {
    const q = searchTerm.toLowerCase();
    return (
      String(d.name || '').toLowerCase().includes(q) ||
      String(d.imei || '').toLowerCase().includes(q)
    );
  });

  const selectedDevicesList = devices.filter((d) =>
    selectedIds.includes(String(d.traccar_id))
  );

  const handleKmlBoundaryUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');

    const reader = new FileReader();
    reader.onload = (evt) => {
      const pts = parseKmlCoordinatesText(evt.target.result);
      if (pts.length < 2) {
        setError('Could not read at least two boundary coordinates from KML.');
        return;
      }
      setConfig((prev) => ({
        ...prev,
        boundaryName: file.name,
        boundaryCoords: pts,
      }));
      setStatusMsg(`Loaded ${pts.length} boundary points from "${file.name}" and saved to Loading_config.`);
    };
    reader.readAsText(file);
  };

  const resetConfig = () => {
    setConfig({
      loadingLat: TRIP_DEFAULT_LOADING_POINT.latitude,
      loadingLon: TRIP_DEFAULT_LOADING_POINT.longitude,
      boundaryName: 'Boundary line1.kml',
      boundaryCoords: TRIP_DEFAULT_BOUNDARY_COORDS,
    });
    setStatusMsg(
      'Reset Loading_config to default client calibration point (22.32115, 82.65352) and Boundary line1.kml.'
    );
  };

  const handleFetchAndGenerateTripReport = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');

    if (selectedIds.length === 0) {
      setError(
        isAdmin
          ? 'Please select "All Trucks" or at least one truck/device.'
          : `Please select at least 1 truck (maximum ${MAX_NON_ADMIN_VEHICLES} vehicles).`
      );
      return;
    }

    if (!isAdmin && selectedIds.length > MAX_NON_ADMIN_VEHICLES) {
      setError(
        `Non-admin users can process a maximum of ${MAX_NON_ADMIN_VEHICLES} vehicles at a time.`
      );
      return;
    }

    const windowError = validateDateWindow();
    if (windowError) {
      setError(windowError);
      return;
    }

    setLoading(true);
    startCountdown(selectedIds.length, startDate, endDate);

    try {
      const formattedStart = startDate && startDate.length === 16 ? `${startDate}:00` : startDate;
      const formattedEnd = endDate && endDate.length === 16 ? `${endDate}:00` : endDate;

      setProgressText(
        isAllSelected
          ? `Processing trips for all ${devices.length} devices via /api/trips/process...`
          : `Processing trips for ${selectedIds.length} selected truck(s) via /api/trips/process...`
      );

      const response = await axios.post(
        `${apiBaseUrl}/api/trips/process`,
        {
          deviceIds: isAllSelected ? 'all' : selectedIds,
          startDate: formattedStart,
          endDate: formattedEnd,
          loadingLat: Number(config.loadingLat),
          loadingLon: Number(config.loadingLon),
          boundaryCoords: config.boundaryCoords,
        },
        { timeout: 300000 }
      );

      const data = response.data || {};
      if (!data.success) {
        setError(data.error || 'Failed to generate trip report.');
        return;
      }

      const rawApiTrips = Array.isArray(data.trips) ? data.trips : [];
      const enriched = enrichTripsForUiAndKml(rawApiTrips, config.boundaryCoords);

      setTrips(enriched);
      setTotalFetchedRecords(Number(data.totalRecords || 0));
      setReportPeriod({
        startDate: data.startDate || formattedStart.replace('T', ' '),
        endDate: data.endDate || formattedEnd.replace('T', ' '),
      });
      setFileName(
        isAllSelected
          ? `Live_All_Trucks (${startDate.slice(0, 10)})`
          : `Live_${selectedIds.length}_Trucks (${startDate.slice(0, 10)})`
      );
      setSelectedVehicleFilter('ALL');
      setStatusMsg(
        `${Number(data.totalRecords || 0).toLocaleString()} GPS records processed • ${enriched.length} trip(s) generated across ${new Set(enriched.map((t) => t.vehicle)).size} vehicle(s).`
      );
    } catch (err) {
      console.error('Trip report generation error:', err);
      const serverMsg = err?.response?.data?.error;
      setError(`Failed to generate trip report: ${serverMsg || err?.message || 'Unknown error'}`);
    } finally {
      stopCountdown();
      setLoading(false);
      setProgressText('');
      setCountdownSec(0);
      setInitialCountdownSec(0);
    }
  };

  const handleRawFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setStatusMsg('');
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        const targetSheetName =
          workbook.SheetNames.find((n) => n.toLowerCase().replace(/\s+/g, '') === 'rawdata') ||
          workbook.SheetNames[0];

        const sheet = workbook.Sheets[targetSheetName];
        const jsonRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

        if (!jsonRows.length) {
          setError('Uploaded file has no GPS records.');
          setRawRows([]);
          return;
        }

        const sampleKeys = Object.keys(jsonRows[0]).map((k) => k.trim().toLowerCase());
        const hasLat = sampleKeys.includes('latitude');
        const hasLon = sampleKeys.includes('longitude');
        const hasTime =
          sampleKeys.includes('fixtime') ||
          sampleKeys.includes('devicetime') ||
          sampleKeys.includes('servertime') ||
          sampleKeys.includes('timestamp');
        const hasVeh =
          sampleKeys.includes('device_name') ||
          sampleKeys.includes('vehicle') ||
          sampleKeys.includes('vehiclename') ||
          sampleKeys.includes('name') ||
          sampleKeys.includes('truck name');

        if (!hasLat || !hasLon || !hasTime || !hasVeh) {
          setError(
            'Required headers: latitude, longitude, time (fixtime/devicetime), and vehicle/device_name.'
          );
          setRawRows([]);
          return;
        }

        const normalized = normalizeRawRecords(jsonRows);
        setRawRows(normalized);
        setTotalFetchedRecords(normalized.length);
        setStatusMsg(
          `Loaded ${normalized.length} GPS records from "${targetSheetName}". Click "Re-Run Loaded Data" to process.`
        );
      } catch (err) {
        console.error(err);
        setError('Failed to parse file. Please upload a valid CSV, XLSX, or XLS file.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const runBoundaryCrossingTrips = () => {
    setError('');
    setStatusMsg('');
    setLoading(true);
    setProgressText('Processing smart trips from loaded GPS records...');

    setTimeout(() => {
      try {
        const smartTrips = computeSmartTripsClient(rawRows, {
          loadingLat: Number(config.loadingLat),
          loadingLon: Number(config.loadingLon),
          boundaryCoords: config.boundaryCoords,
        });
        const enriched = enrichTripsForUiAndKml(smartTrips, config.boundaryCoords);
        setTrips(enriched);
        setSelectedVehicleFilter('ALL');
        setStatusMsg(
          `Loaded ${rawRows.length} records • ${enriched.length} trip(s) generated across ${new Set(enriched.map((t) => t.vehicle)).size} vehicle(s).`
        );
      } catch (err) {
        console.error(err);
        setError('Error while processing smart trips.');
      } finally {
        setLoading(false);
        setProgressText('');
      }
    }, 30);
  };

  const vehicleSummary = useMemo(() => {
    const map = new Map();
    for (const t of trips) {
      if (!map.has(t.vehicle)) {
        map.set(t.vehicle, { vehicle: t.vehicle, totalTrips: 0, totalDistM: 0 });
      }
      const entry = map.get(t.vehicle);
      entry.totalTrips += 1;
      entry.totalDistM += Number(t.pathDistM) || 0;
    }
    return Array.from(map.values()).map((v) => ({
      vehicle: v.vehicle,
      totalTrips: v.totalTrips,
      avgLeadKm: v.totalTrips > 0 ? Number((v.totalDistM / v.totalTrips / 1000.0).toFixed(2)) : 0,
    }));
  }, [trips]);

  const filteredTrips = useMemo(() => {
    if (selectedVehicleFilter === 'ALL') return trips;
    return trips.filter((t) => t.vehicle === selectedVehicleFilter);
  }, [trips, selectedVehicleFilter]);

  const downloadCombinedKml = () => {
    if (!trips.length) return;
    const boundaryLineCoords = config.boundaryCoords
      .map(([lon, lat]) => `${lon},${lat},0`)
      .join(' ');

    const boundaryPlacemark = `<Placemark><name>${xmlEscape(config.boundaryName)}</name><styleUrl>#boundary</styleUrl><LineString><tessellate>1</tessellate><coordinates>${boundaryLineCoords}</coordinates></LineString></Placemark>`;
    const body = trips.map((t) => t.placemarkXml).join('\n');

    const kml = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>`,
      `<name>All_Boundary_Trips</name>`,
      `<Style id="track"><LineStyle><color>ff00ffff</color><width>4</width></LineStyle></Style>`,
      `<Style id="boundary"><LineStyle><color>ffff0000</color><width>4</width></LineStyle></Style>`,
      boundaryPlacemark,
      body,
      `</Document></kml>`,
    ].join('\n');

    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `All_Boundary_Trips_${new Date().toISOString().slice(0, 10)}.kml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportCompiledExcel = () => {
    if (!trips.length) return;

    const pStart = reportPeriod.startDate || (startDate ? startDate.replace('T', ' ') : '');
    const pEnd = reportPeriod.endDate || (endDate ? endDate.replace('T', ' ') : '');

    const slabs = TRIP_DISTANCE_SLABS.map((s) => s.label);
    const dkTrips = trips.filter((t) => (t.category || tripGetCategory(t.vehicle)) === 'DK');
    const tsTrips = trips.filter((t) => (t.category || tripGetCategory(t.vehicle)) === 'TS');
    const dkAndTsTrips = [...dkTrips, ...tsTrips];
    const vTrips = trips.filter((t) => (t.category || tripGetCategory(t.vehicle)) === 'V');

    const selectedDeviceNames = isAllSelected
      ? devices.map((d) => String(d.name || '').trim())
      : selectedDevicesList.map((d) => String(d.name || '').trim());

    const activeDK = selectedDeviceNames.filter((n) => tripGetCategory(n) === 'DK');
    const activeTS = selectedDeviceNames.filter((n) => tripGetCategory(n) === 'TS');
    const activeV = selectedDeviceNames.filter((n) => tripGetCategory(n) === 'V');

    const allDeviceNames = devices.map((d) => String(d.name || '').trim());
    const activeExc = allDeviceNames.filter((n) => tripGetCategory(n) === 'EXC');
    const activeLoaders = allDeviceNames.filter((n) => tripGetCategory(n) === 'LOD');

    const wb = XLSX.utils.book_new();

    const aoaDK = buildMatrixAoa(
      'Truck No',
      pStart,
      pEnd,
      [...activeDK, ...dkTrips.map((t) => t.vehicle)],
      slabs,
      (t) => t.vehicle,
      (t) => tripGetSlab(Number(t.leadKm) || 0),
      dkTrips
    );
    const aoaExc = buildMatrixAoa(
      'Excavator',
      pStart,
      pEnd,
      [...activeExc, ...dkAndTsTrips.map((t) => t.machineName)],
      slabs,
      (t) => t.machineName,
      (t) => tripGetSlab(Number(t.leadKm) || 0),
      dkAndTsTrips
    );
    const aoaV = buildMatrixAoa(
      'Truck No',
      pStart,
      pEnd,
      [...activeV, ...vTrips.map((t) => t.vehicle)],
      slabs,
      (t) => t.vehicle,
      (t) => tripGetSlab(Number(t.leadKm) || 0),
      vTrips
    );
    const aoaLoader = buildMatrixAoa(
      'Loader',
      pStart,
      pEnd,
      [...activeLoaders, ...vTrips.map((t) => t.machineName)],
      TRIP_DESTINATIONS,
      (t) => t.machineName,
      (t) => t.destination || 'Not Specified',
      vTrips
    );
    const aoaTS = buildMatrixAoa(
      'Truck No',
      pStart,
      pEnd,
      [...activeTS, ...tsTrips.map((t) => t.vehicle)],
      slabs,
      (t) => t.vehicle,
      (t) => tripGetSlab(Number(t.leadKm) || 0),
      tsTrips
    );

    const applyWidths = (ws, count) => {
      ws['!cols'] = Array.from({ length: count }, (_, idx) => ({ wch: idx === 0 ? 18 : 16 }));
      return ws;
    };

    XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaDK), slabs.length + 1), 'For D and K');
    XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaExc), slabs.length + 1), 'Excavator Wise');
    XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaV), slabs.length + 1), 'For V');
    XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaLoader), TRIP_DESTINATIONS.length + 1), 'Loader Wise');
    XLSX.utils.book_append_sheet(wb, applyWidths(XLSX.utils.aoa_to_sheet(aoaTS), slabs.length + 1), 'For TS');

    XLSX.writeFile(wb, `Trip_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const overallAvgLeadKm = useMemo(() => {
    if (!trips.length) return '0.00';
    const sum = trips.reduce((acc, t) => acc + (Number(t.pathDistM) || 0), 0);
    return (sum / trips.length / 1000.0).toFixed(2);
  }, [trips]);

  const progressPercent =
    initialCountdownSec > 0
      ? Math.max(
          8,
          Math.min(100, Math.round(((initialCountdownSec - countdownSec) / initialCountdownSec) * 100))
        )
      : 15;

  const timerDisplay = countdownSec > 0 ? `${countdownSec}s` : 'Finishing...';

  return (
    <div className="p-4 sm:p-6 lg:p-8 bg-slate-100/90 min-h-screen text-slate-800 w-full max-w-full overflow-x-hidden">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Page Header */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold tracking-wider uppercase mb-2">
              <Navigation className="w-3.5 h-3.5" />
              <span>Smart Trip Identification Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Trip Processor & Fleet Summary
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Select trucks & IST time window to fetch GPS records, detect sensor/boundary trips with nearest Excavator/Loader mapping, and generate reports in one step.
            </p>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={17} className="shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError('')}
              className="p-1 rounded-lg hover:bg-rose-100 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3.5 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={17} className="shrink-0 text-emerald-600" />
              <span>{statusMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMsg('')}
              className="p-1 rounded-lg hover:bg-emerald-100 cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Balanced 2-Column Workspace: Left = Report Selection, Right = Loading_config */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Card (7 cols): Live Data Selection & Report Trigger */}
          <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
              <div className="bg-blue-600/10 p-2.5 rounded-xl border border-blue-200">
                <Navigation className="text-blue-600" size={20} />
              </div>
              <div>
                <h2 className="text-base font-black text-slate-900">1. Select Fleet & Time Window</h2>
                <p className="text-xs text-slate-500">
                  {isAdmin
                    ? 'Choose "All Trucks" or specific vehicles and IST range to generate trips'
                    : `Select up to ${MAX_NON_ADMIN_VEHICLES} trucks and max ${MAX_NON_ADMIN_HOURS}h window`}
                </p>
              </div>
            </div>

            <form onSubmit={handleFetchAndGenerateTripReport} className="space-y-4">
              {/* Multi-Select Device Dropdown */}
              <div ref={dropdownRef} className="relative">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600">
                    {isAdmin
                      ? `Trucks / Devices (${isAllSelected ? `All (${devices.length})` : `${selectedIds.length} Selected`})`
                      : `Trucks / Devices (${selectedIds.length}/${MAX_NON_ADMIN_VEHICLES} Max)`}
                  </label>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleToggleAll}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      {isAllSelected ? 'Clear All' : 'Select All'}
                    </button>
                  )}
                </div>

                <div
                  onClick={() => setDropdownOpen((o) => !o)}
                  className="w-full min-h-[46px] bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:border-blue-500 focus-within:border-blue-600 transition-all cursor-pointer flex flex-wrap items-center gap-1.5"
                >
                  <Cpu size={16} className="text-slate-400 mr-1 shrink-0" />
                  {selectedDevicesList.length === 0 ? (
                    <span className="text-slate-400 font-semibold">
                      {isAdmin
                        ? 'Click to select "All" or specific trucks...'
                        : `Click to select up to ${MAX_NON_ADMIN_VEHICLES} trucks...`}
                    </span>
                  ) : isAllSelected ? (
                    <span className="bg-indigo-600 text-white px-3 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5">
                      <Layers size={13} />
                      All Trucks ({devices.length})
                      <X
                        size={12}
                        className="hover:text-rose-200"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIds([]);
                        }}
                      />
                    </span>
                  ) : (
                    selectedDevicesList.map((dev) => (
                      <span
                        key={dev.traccar_id}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleDevice(dev.traccar_id);
                        }}
                        className="bg-blue-600 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 hover:bg-blue-700"
                      >
                        {dev.name}
                        <X size={12} />
                      </span>
                    ))
                  )}
                </div>

                {dropdownOpen && (
                  <div className="absolute z-30 mt-1.5 w-full bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
                    <div className="p-2.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                      <Search size={14} className="text-slate-400" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search truck name or IMEI..."
                        className="w-full bg-transparent text-xs font-semibold text-slate-800 outline-none"
                        autoFocus
                      />
                      {searchTerm && (
                        <button
                          type="button"
                          onClick={() => setSearchTerm('')}
                          className="text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>

                    {isAdmin && devices.length > 0 && (
                      <div
                        onClick={handleToggleAll}
                        className={`px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer border-b border-slate-100 transition-colors ${
                          isAllSelected
                            ? 'bg-indigo-50 text-indigo-900 font-black'
                            : 'bg-slate-50/70 hover:bg-indigo-50/50 text-slate-800 font-bold'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {isAllSelected ? (
                            <CheckSquare size={16} className="text-indigo-600 shrink-0" />
                          ) : (
                            <Square size={16} className="text-slate-400 shrink-0" />
                          )}
                          <div>
                            <p className="font-bold">All Trucks / Fleet</p>
                            <p className="text-[10px] text-slate-500">
                              Process all {devices.length} devices into one trip report
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                      {filteredDevices.length === 0 ? (
                        <div className="p-4 text-center text-xs text-slate-400">
                          No matching trucks found
                        </div>
                      ) : (
                        filteredDevices.map((d) => {
                          const isChecked = selectedIds.includes(String(d.traccar_id));
                          const isMaxReached =
                            !isAdmin && !isChecked && selectedIds.length >= MAX_NON_ADMIN_VEHICLES;
                          return (
                            <div
                              key={d.traccar_id}
                              onClick={() => toggleDevice(d.traccar_id)}
                              className={`px-3.5 py-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                                isChecked
                                  ? 'bg-blue-50/70 text-blue-900 font-bold'
                                  : isMaxReached
                                  ? 'opacity-50 hover:bg-slate-50 text-slate-500'
                                  : 'hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                {isChecked ? (
                                  <CheckSquare size={16} className="text-blue-600 shrink-0" />
                                ) : (
                                  <Square size={16} className="text-slate-400 shrink-0" />
                                )}
                                <div>
                                  <p className="font-bold">{d.name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono">
                                    IMEI: {d.imei}
                                  </p>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Start & End Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    Start Date & Time (IST)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Calendar size={15} />
                    </span>
                    <input
                      type="datetime-local"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5">
                    End Date & Time (IST)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Calendar size={15} />
                    </span>
                    <input
                      type="datetime-local"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-10 pr-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 transition-all"
                    />
                  </div>
                </div>
              </div>

              {/* Countdown + IST Clock Box */}
              {loading && (
                <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
                    <span className="flex items-center gap-1.5 text-blue-700 font-mono">
                      <Clock size={14} />
                      Timer: {timerDisplay}
                    </span>
                    <span className="text-slate-800 font-mono bg-white px-2.5 py-0.5 rounded-md border border-slate-200">
                      {istClock}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all duration-700 rounded-full"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-600 font-medium">
                    {progressText || 'Generating trip report...'}
                  </p>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{`Generating Report (${timerDisplay} • ${istClock})`}</span>
                  </>
                ) : (
                  <>
                    <Play size={15} />
                    <span>Generate Trip Report ({selectedIds.length} Trucks)</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Card (5 cols): Saved Loading_config */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-600/10 p-2.5 rounded-xl border border-emerald-200">
                  <MapPin size={20} className="text-emerald-600" />
                </div>
                <div>
                  <h2 className="text-base font-black text-slate-900">2. Loading_config</h2>
                  <p className="text-xs text-slate-500">
                    Calibration point & active KML boundary (fallback)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={resetConfig}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                title="Reset to default client coordinates"
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                  Loading Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={config.loadingLat}
                  onChange={(e) => setConfig((prev) => ({ ...prev, loadingLat: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                  Loading Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={config.loadingLon}
                  onChange={(e) => setConfig((prev) => ({ ...prev, loadingLon: e.target.value }))}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-mono font-bold text-slate-900 outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                Active Boundary KML
              </label>
              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-mono font-bold text-slate-800 truncate">
                    {config.boundaryName}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {config.boundaryCoords.length} boundary coordinates loaded
                  </p>
                </div>
                <label className="cursor-pointer px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1.5 shrink-0 shadow-xs">
                  <Upload size={12} /> Change KML
                  <input
                    type="file"
                    accept=".kml"
                    onChange={handleKmlBoundaryUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-[11px] text-slate-600 leading-relaxed">
              <span className="font-bold text-slate-800">Smart Logic Active:</span> Uses{' '}
              <span className="font-mono font-bold">IO6/IO9</span> load-unload deltas with nearest{' '}
              <span className="font-mono font-bold">Excavator/Loader</span> mapping, and automatically falls back to boundary crossing when sensor range is unavailable.
            </div>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                GPS Records
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {totalFetchedRecords.toLocaleString()}
              </p>
            </div>
            <div className="bg-slate-100 p-3 rounded-xl text-slate-600">
              <Database size={20} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Loaded Trips
              </p>
              <p className="text-2xl font-black text-blue-600 mt-1">{trips.length}</p>
            </div>
            <div className="bg-blue-50 p-3 rounded-xl text-blue-600">
              <Route size={20} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Active Vehicles
              </p>
              <p className="text-2xl font-black text-emerald-600 mt-1">{vehicleSummary.length}</p>
            </div>
            <div className="bg-emerald-50 p-3 rounded-xl text-emerald-600">
              <Truck size={20} />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Average Lead
              </p>
              <p className="text-2xl font-black text-slate-900 mt-1">{overallAvgLeadKm} km</p>
            </div>
            <div className="bg-indigo-50 p-3 rounded-xl text-indigo-600">
              <Gauge size={20} />
            </div>
          </div>
        </div>

        {/* Generated Trip Report Section */}
        <div className="space-y-6">
          {/* Action Bar + VehicleSummary */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  3. Vehicle Trip Summary ({vehicleSummary.length} Vehicles)
                </h3>
                <p className="text-xs text-slate-500">
                  Click any vehicle row to filter its individual trips below
                </p>
              </div>

              {trips.length > 0 && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={downloadCombinedKml}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
                  >
                    <Download size={14} />
                    <span>Combined KML ({trips.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={exportCompiledExcel}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
                  >
                    <FileSpreadsheet size={15} />
                    <span>Compiled Excel (.xlsx)</span>
                  </button>
                </div>
              )}
            </div>

            {vehicleSummary.length === 0 ? (
              <div className="text-center py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <p className="text-xs font-bold text-slate-500">No trip report generated yet</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Select trucks & IST date/time above and click "Generate Trip Report".
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-80 rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="px-4 py-3">Vehicle</th>
                      <th className="px-4 py-3">Total Trips</th>
                      <th className="px-4 py-3">Average Lead (km)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {vehicleSummary.map((v) => (
                      <tr
                        key={v.vehicle}
                        onClick={() =>
                          setSelectedVehicleFilter((prev) => (prev === v.vehicle ? 'ALL' : v.vehicle))
                        }
                        className={`cursor-pointer transition-colors ${
                          selectedVehicleFilter === v.vehicle
                            ? 'bg-blue-50 text-blue-900'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3 font-sans font-bold text-slate-900">
                          {v.vehicle}
                        </td>
                        <td className="px-4 py-3 font-bold text-blue-600">{v.totalTrips}</td>
                        <td className="px-4 py-3 font-semibold">{v.avgLeadKm.toFixed(2)} km</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Trip Detail Table */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  4. Detected Trips Log ({filteredTrips.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Detailed trip records with assigned Excavator / Loader and destination
                </p>
              </div>

              {vehicleSummary.length > 0 && (
                <div className="flex items-center gap-2">
                  <Filter size={14} className="text-slate-400" />
                  <select
                    value={selectedVehicleFilter}
                    onChange={(e) => setSelectedVehicleFilter(e.target.value)}
                    className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-600"
                  >
                    <option value="ALL">All Vehicles ({trips.length} trips)</option>
                    {vehicleSummary.map((v) => (
                      <option key={v.vehicle} value={v.vehicle}>
                        {v.vehicle} ({v.totalTrips} trips)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {filteredTrips.length === 0 ? (
              <div className="text-center py-10 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
                <p className="text-xs font-bold text-slate-500">No trips to display</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Generated trips will appear here automatically once processed.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[480px] rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-mono text-[10px] border-b border-slate-200 sticky top-0">
                    <tr>
                      <th className="px-3.5 py-3">Vehicle</th>
                      <th className="px-3.5 py-3">Trip #</th>
                      <th className="px-3.5 py-3">Machine</th>
                      <th className="px-3.5 py-3">Destination</th>
                      <th className="px-3.5 py-3">Start Time</th>
                      <th className="px-3.5 py-3">End Time</th>
                      <th className="px-3.5 py-3">Path Dist (m)</th>
                      <th className="px-3.5 py-3">Duration (min)</th>
                      <th className="px-3.5 py-3">KML File</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {filteredTrips.map((t) => (
                      <tr
                        key={`${t.vehicle}-${t.tripNo}-${t.startTime}`}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="px-3.5 py-2.5 font-sans font-bold text-slate-900 whitespace-nowrap">
                          {t.vehicle}
                        </td>
                        <td className="px-3.5 py-2.5">{t.tripNo}</td>
                        <td className="px-3.5 py-2.5 font-sans font-bold text-emerald-700 whitespace-nowrap">
                          {t.machineName}
                        </td>
                        <td className="px-3.5 py-2.5 font-sans text-slate-600 whitespace-nowrap">
                          {t.destination}
                        </td>
                        <td className="px-3.5 py-2.5 text-[11px] whitespace-nowrap">{t.startTime}</td>
                        <td className="px-3.5 py-2.5 text-[11px] whitespace-nowrap">{t.endTime}</td>
                        <td className="px-3.5 py-2.5 font-bold text-blue-700">{t.pathDistM}</td>
                        <td className="px-3.5 py-2.5">{t.durationMin}</td>
                        <td className="px-3.5 py-2.5 font-sans text-[11px] text-slate-600 whitespace-nowrap">
                          {t.kmlFile}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GeneralTripProcessor;