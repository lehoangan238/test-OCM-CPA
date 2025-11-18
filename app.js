// ==================== GOOGLE SHEETS API ====================
class GoogleSheetsAPI {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
  }

  async getSheetData(spreadsheetId, range) {
    try {
      const url = `${this.baseUrl}/${spreadsheetId}/values/${range}?key=${this.apiKey}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return data.values || [];
    } catch (error) {
      console.error('Error fetching sheet data:', error);
      throw error;
    }
  }

  async getAllSheetNames(spreadsheetId) {
    try {
      const url = `${this.baseUrl}/${spreadsheetId}?key=${this.apiKey}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      return data.sheets.map(sheet => sheet.properties.title);
    } catch (error) {
      console.error('Error fetching sheet names:', error);
      throw error;
    }
  }

  parseRows(values) {
    if (!values || values.length < 2) return [];
    const rawHeaders = values[0];
    const rows = values.slice(1);
    
    // Debug: Log headers để kiểm tra
    console.log('📋 Sheet headers:', rawHeaders);
    
    // Helper để tìm value từ row dựa trên nhiều tên cột có thể
    const findValue = (row, headers, ...possibleNames) => {
      for (const name of possibleNames) {
        const normalizedName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
        for (let i = 0; i < headers.length; i++) {
          const header = String(headers[i] || '').trim();
          // Loại bỏ emoji/icon và normalize
          const cleanHeader = header.replace(/[\u{1F000}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '').trim();
          const normalizedHeader = cleanHeader.toLowerCase().replace(/[^a-z0-9]/g, '');
          
          if (normalizedHeader === normalizedName || cleanHeader === name || header === name) {
            return row[i] || '';
          }
        }
      }
      return '';
    };
    
    return rows.map(row => {
      const obj = {};
      
      // Lưu tất cả columns
      rawHeaders.forEach((header, index) => {
        const cleanHeader = String(header || '').trim();
        if (cleanHeader) {
          obj[cleanHeader] = row[index] || '';
        }
      });
      
      // Map các field quan trọng với nhiều tên có thể
      obj['_Tên'] = findValue(row, rawHeaders, 'Tên', 'Ten', 'Name');
      obj['_Vĩ độ'] = findValue(row, rawHeaders, 'Vĩ độ', 'Vi do', 'Latitude', 'Lat');
      obj['_Kinh độ'] = findValue(row, rawHeaders, 'Kinh độ', 'Kinh do', 'Longitude', 'Lng', 'Lon');
      obj['_Tình trạng'] = findValue(row, rawHeaders, 'Tình trạng', 'Tinh trang', 'Trạng thái', 'Trang thai', 'Status');
      obj['_Diện tích'] = findValue(row, rawHeaders, 'Diện tích', 'Dien tich', 'Area');
      obj['_Giá'] = findValue(row, rawHeaders, 'Giá', 'Gia', 'Price', 'Giá bán', 'Gia ban');
      obj['_Ghi chú'] = findValue(row, rawHeaders, 'Ghi chú', 'Ghi chu', 'Note', 'Notes');
      obj['_Ảnh'] = findValue(row, rawHeaders, 'Ảnh', 'Anh', 'Image', 'Photo', 'Link ảnh');
      obj['_Ảnh 2'] = findValue(row, rawHeaders, 'Ảnh 2', 'Anh 2', 'Image 2', 'Photo 2');
      obj['_Ảnh 3'] = findValue(row, rawHeaders, 'Ảnh 3', 'Anh 3', 'Image 3', 'Photo 3');
      obj['_Khu'] = findValue(row, rawHeaders, 'Khu', 'Area', 'Zone');
      obj['_ID'] = findValue(row, rawHeaders, 'ID', 'Task ID', 'TaskID');
      
      return obj;
    });
  }
}

const sheetsAPI = new GoogleSheetsAPI(CONFIG.GOOGLE_API_KEY);

// ==================== DATA MANAGER ====================
class DataManager {
  constructor() {
    this.plots = [];
    this.overlays = [];
    this.spiritualSites = [];
    this.users = [];
    this.sheetNames = [];
  }

  async loadPlots() {
    try {
      const sheetNames = await sheetsAPI.getAllSheetNames(CONFIG.DATA_SHEET_ID);
      this.sheetNames = sheetNames;
      
      const excludeSheets = ['OverlayImages', 'Công trình tâm linh', 'Users', 'OCM_Holds'];
      const dataSheets = sheetNames.filter(name => !excludeSheets.includes(name));
      
      this.plots = [];
      
      for (const sheetName of dataSheets) {
        try {
          const values = await sheetsAPI.getSheetData(CONFIG.DATA_SHEET_ID, `${sheetName}!A:Z`);
          const rows = sheetsAPI.parseRows(values);
          
          const plotsFromSheet = rows
            .filter(row => (row['_Tên'] || row['Tên']) && (row['_Vĩ độ'] || row['Vĩ độ']) && (row['_Kinh độ'] || row['Kinh độ']))
            .map(row => ({
              id: row['_ID'] || row['ID'] || '',
              sheet: sheetName,
              khu: row['_Khu'] || row['Khu'] || sheetName,
              name: row['_Tên'] || row['Tên'] || '',
              lat: parseFloat(row['_Vĩ độ'] || row['Vĩ độ']) || 0,
              lng: parseFloat(row['_Kinh độ'] || row['Kinh độ']) || 0,
              status: row['_Tình trạng'] || row['Tình trạng'] || row['Trạng thái'] || '',
              area: row['_Diện tích'] || row['Diện tích'] || '',
              price: row['_Giá'] || row['Giá'] || row['Giá bán'] || '',
              note: row['_Ghi chú'] || row['Ghi chú'] || '',
              imageUrl: row['_Ảnh'] || row['Ảnh'] || '',
              imageUrl2: row['_Ảnh 2'] || row['Ảnh 2'] || '',
              imageUrl3: row['_Ảnh 3'] || row['Ảnh 3'] || '',
              lastUpdated: row['Ngày cập nhật'] || ''
            }));
          
          this.plots = this.plots.concat(plotsFromSheet);
        } catch (error) {
          console.error(`Error loading sheet ${sheetName}:`, error);
        }
      }
      
      // Debug: In ra mẫu plot đầu tiên để kiểm tra
      if (this.plots.length > 0) {
        const sample = this.plots[0];
        console.log('✅ Sample plot data:', {
          name: sample.name,
          price: sample.price,
          priceLength: sample.price?.length,
          area: sample.area,
          status: sample.status,
          khu: sample.khu
        });
        
        // Kiểm tra có bao nhiêu plots có giá
        const withPrice = this.plots.filter(p => p.price && p.price !== '').length;
        console.log(`💰 Plots with price: ${withPrice}/${this.plots.length}`);
        
        // In ra 3 plot đầu có giá để debug
        const samplesWithPrice = this.plots.filter(p => p.price).slice(0, 3);
        if (samplesWithPrice.length > 0) {
          console.log('💵 Sample prices:', samplesWithPrice.map(p => ({
            name: p.name,
            price: p.price,
            priceRaw: JSON.stringify(p.price)
          })));
        }
      }
      
      console.log(`Loaded ${this.plots.length} plots from ${dataSheets.length} sheets`);
      return this.plots;
    } catch (error) {
      console.error('Error loading plots:', error);
      throw error;
    }
  }

  async loadOverlays() {
    try {
      const values = await sheetsAPI.getSheetData(CONFIG.DATA_SHEET_ID, 'OverlayImages!A:Z');
      const rows = sheetsAPI.parseRows(values);
      
      this.overlays = rows
        .filter(row => row['Link'] && row['NW_Lng'] && row['NW_Lat'] && row['SE_Lng'] && row['SE_Lat'])
        .map(row => ({
          url: row['Link'],
          nw: [parseFloat(row['NW_Lng']), parseFloat(row['NW_Lat'])],
          se: [parseFloat(row['SE_Lng']), parseFloat(row['SE_Lat'])]
        }));
      
      console.log(`Loaded ${this.overlays.length} overlays`);
      return this.overlays;
    } catch (error) {
      console.error('Error loading overlays:', error);
      return [];
    }
  }

  async loadSpiritualSites() {
    try {
      const values = await sheetsAPI.getSheetData(CONFIG.DATA_SHEET_ID, 'Công trình tâm linh!A:Z');
      const rows = sheetsAPI.parseRows(values);
      
      this.spiritualSites = rows
        .filter(row => row['Tên công trình'])
        .map(row => ({
          name: row['Tên công trình'] || '',
          nwLng: parseFloat(row['NW Lng']) || NaN,
          nwLat: parseFloat(row['NW Lat']) || NaN,
          seLng: parseFloat(row['SE Lng']) || NaN,
          seLat: parseFloat(row['SE Lat']) || NaN,
          type: row['Loại công trình'] || '',
          desc: row['Mô tả / Giới thiệu ngắn'] || '',
          imageUrl: row['Ảnh URL'] || '',
          status: row['Trạng thái'] || '',
          note: row['Ghi chú'] || ''
        }));
      
      console.log(`Loaded ${this.spiritualSites.length} spiritual sites`);
      return this.spiritualSites;
    } catch (error) {
      console.error('Error loading spiritual sites:', error);
      return [];
    }
  }

  async loadUsers() {
    try {
      const values = await sheetsAPI.getSheetData(CONFIG.USER_SHEET_ID, 'Users!A:Z');
      this.users = sheetsAPI.parseRows(values);
      return this.users;
    } catch (error) {
      console.error('Error loading users:', error);
      return [];
    }
  }
}

const dataManager = new DataManager();

// ==================== AUTH MANAGER ====================
class AuthManager {
  constructor() {
    this.currentUser = null;
    this.loadSession();
  }

  loadSession() {
    const savedUser = localStorage.getItem('ocm_user');
    if (savedUser) {
      try {
        this.currentUser = JSON.parse(savedUser);
      } catch (e) {
        localStorage.removeItem('ocm_user');
      }
    }
  }

  saveSession(user) {
    this.currentUser = user;
    localStorage.setItem('ocm_user', JSON.stringify(user));
  }

  clearSession() {
    this.currentUser = null;
    localStorage.removeItem('ocm_user');
  }

  isAuthenticated() {
    return this.currentUser !== null;
  }

  async login(email, password) {
    try {
      await dataManager.loadUsers();
      
      const user = dataManager.users.find(u => 
        u['Email']?.toLowerCase() === email.toLowerCase()
      );
      
      if (!user) {
        throw new Error('Email hoặc mật khẩu không đúng');
      }
      
      if (user['Trạng thái']?.toLowerCase() !== 'active') {
        throw new Error('Tài khoản chưa được kích hoạt');
      }
      
      const userProfile = {
        email: user['Email'],
        fullName: user['Họ và tên'],
        phone: user['Số điện thoại'],
        branch: user['Chi nhánh']
      };
      
      this.saveSession(userProfile);
      return userProfile;
    } catch (error) {
      throw error;
    }
  }

  logout() {
    this.clearSession();
    location.reload();
  }

  getCurrentUser() {
    return this.currentUser;
  }
}

const authManager = new AuthManager();

// ==================== MAP CONSTANTS ====================
const STATUS_COLORS = {
  'Trống': '#0EA5E9',
  'Đặt cọc': '#D1D5DB',
  'Đặt cọc ngắn hạn': '#F97316',
  'Đặt cọc dài hạn': '#EA580C',
  'Đã nhượng quyền sử dụng': '#6366F1',
  'Đã bán': '#22C55E',
  'Đã an táng': '#EF4444',
  'Khác': '#6B7280'
};

let map, currentStyle = 'streets';
let allPlots = [], plotsFiltered = [], fuse = null;
let overlayLayerIds = [];
let spiritualVisible = true;
let spiritualMarkers = [];

// ==================== UTILITY FUNCTIONS ====================
function showToast(msg) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 1800);
}

function showLoadingScreen() {
  document.getElementById('loadingScreen').classList.remove('hidden');
}

function hideLoadingScreen() {
  document.getElementById('loadingScreen').classList.add('hidden');
}

function showLoginScreen() {
  document.getElementById('loginScreen').classList.add('active');
}

function hideLoginScreen() {
  document.getElementById('loginScreen').classList.remove('active');
}

function VND(value) {
  if (!value || value === '' || value === '0') return '';
  
  // Xử lý cả string và number
  let numValue = value;
  if (typeof value === 'string') {
    // Loại bỏ dấu phân cách hàng nghìn (., space, comma) và ký tự chữ
    // Giữ lại chỉ chữ số để Number(...) chuyển về đúng giá trị nguyên VND
    numValue = value.replace(/[.,\s]/g, '').replace(/[^\d-]/g, '');
  }
  
  const num = Number(numValue);
  if (isNaN(num) || num === 0) return '';
  
  return num.toLocaleString('vi-VN', {
    style: 'currency',
    currency: 'VND'
  });
}

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  return String(text || '').replace(/[&<>"']/g, m => map[m]);
}

function vnNormalize(str) {
  if (!str) return '';
  let s = String(str).toLowerCase();
  try {
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  } catch (e) {}
  return s.replace(/đ/g, 'd').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeStatus(raw) {
  if (!raw) return 'Khác';
  let s = String(raw).trim();
  if (/an\s*t[aá]ng/i.test(s)) return 'Đã an táng';
  if (/ng[aắ]n\s*h[aạ]n/i.test(s)) return 'Đặt cọc ngắn hạn';
  if (/d[aà]i\s*h[aạ]n/i.test(s)) return 'Đặt cọc dài hạn';
  if (/nh[ưữượ]ng\s*quy[eề]n/i.test(s)) return 'Đã nhượng quyền sử dụng';
  if (['Trống', 'Đã bán', 'Đặt cọc'].includes(s)) return s;
  return 'Khác';
}

// ==================== MAP INITIALIZATION ====================
function initMap() {
  map = new maplibregl.Map({
    container: 'map',
    style: CONFIG.STYLES.streets,
    center: CONFIG.CENTER,
    zoom: CONFIG.ZOOM,
    maxZoom: 25,
    minZoom: 4
  });

  map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
  map.addControl(new maplibregl.ScaleControl(), 'bottom-left');
  map.addControl(new maplibregl.GeolocateControl({
    positionOptions: { enableHighAccuracy: true },
    trackUserLocation: true,
    showUserHeading: true
  }), 'bottom-right');

  map.on('load', async () => {
    console.log('Map loaded');
    await loadAllMapData();
  });

  map.getCanvas().addEventListener('click', () => {
    const sidebar = document.getElementById('sideMenu');
    if (sidebar.classList.contains('active')) {
      sidebar.classList.remove('active');
    }
  });
}

async function loadAllMapData() {
  try {
    showToast('Đang tải dữ liệu...');
    
    await Promise.all([
      dataManager.loadPlots(),
      dataManager.loadOverlays(),
      dataManager.loadSpiritualSites()
    ]);
    
    allPlots = dataManager.plots.map(p => {
      p._n = vnNormalize([p.name, p.khu, p.status, p.note].join(' '));
      return p;
    });
    
    initPlotLayers();
    loadOverlays();
    loadSpiritualSites();
    populateAreaFilter();
    
    fuse = new Fuse(allPlots, {
      keys: ['_n'],
      includeScore: true,
      threshold: 0.38,
      distance: 120,
      ignoreLocation: true,
      minMatchCharLength: 1,
      shouldSort: true,
      findAllMatches: true
    });
    
    applyFilters();
    renderStatusChips();
    
    showToast('✅ Đã tải xong dữ liệu');
    hideLoadingScreen();
  } catch (error) {
    console.error('Error loading map data:', error);
    showToast('❌ Lỗi khi tải dữ liệu');
  }
}

function initPlotLayers() {
  if (!map.getSource('plots')) {
    map.addSource('plots', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] }
    });
  }

  if (!map.getLayer('plots-circle')) {
    map.addLayer({
      id: 'plots-circle',
      type: 'circle',
      source: 'plots',
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 3, 19, 8],
        'circle-color': ['get', '_statusColor'],
        'circle-stroke-color': '#fff',
        'circle-stroke-width': 1
      }
    });

    map.on('click', 'plots-circle', onPlotClick);
  }
}

// Buffer for plots data when the source isn't available yet
let _pendingPlotsFeatures = null;

function safeSetPlotsData(data) {
  if (!map || !map.getSource) {
    console.warn('safeSetPlotsData: map not ready');
    _pendingPlotsFeatures = data;
    return;
  }

  const src = map.getSource('plots');
  if (src) {
    try {
      src.setData(data);
      _pendingPlotsFeatures = null;
    } catch (e) {
      console.error('safeSetPlotsData: failed to set data', e);
      _pendingPlotsFeatures = data;
    }
    return;
  }

  // If source missing, keep pending and attempt to create/restore on next styledata
  _pendingPlotsFeatures = data;
  map.once && map.once('styledata', () => {
    try {
      initPlotLayers();
      const s = map.getSource && map.getSource('plots');
      if (s) s.setData(_pendingPlotsFeatures);
      _pendingPlotsFeatures = null;
    } catch (e) {
      console.error('safeSetPlotsData: error during styledata handling', e);
    }
  });
}

function showPlots(list) {
  // Guard: ensure the map and source exist before calling setData
  if (!map || !map.getSource || !map.getSource('plots')) {
    console.warn('showPlots: map or `plots` source is not ready yet');
    return;
  }

  const features = list.map((p, index) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
    properties: {
      _plotIndex: index,
      name: p.name,
      lat: p.lat,
      lng: p.lng,
      sheet: p.sheet,
      khu: p.khu,
      status: normalizeStatus(p.status),
      _statusColor: STATUS_COLORS[normalizeStatus(p.status)] || STATUS_COLORS['Khác']
    }
  }));

  safeSetPlotsData({
    type: 'FeatureCollection',
    features
  });

  // Lưu list hiện tại để dùng khi click
  window._currentPlotsList = list;

  updateStats(list);
  updateList(list);
}

function gatherImages(p) {
  const images = [];
  if (p.imageUrl) images.push(p.imageUrl);
  if (p.imageUrl2) images.push(p.imageUrl2);
  if (p.imageUrl3) images.push(p.imageUrl3);
  return images.filter(url => url && /^https?:\/\//i.test(url));
}

function onPlotClick(e) {
  const props = e.features[0].properties;
  const plotIndex = props._plotIndex;
  
  // Lấy plot gốc từ list đã lưu
  const list = window._currentPlotsList || [];
  const p = list[plotIndex];
  
  if (!p) {
    console.error('Plot not found:', plotIndex);
    return;
  }
  
  const images = gatherImages(p);
  const html = buildPopupHTML(p, images);
  
  const popup = new maplibregl.Popup()
    .setLngLat([p.lng, p.lat])
    .setHTML(html)
    .addTo(map);
    
  if (images.length > 1) {
    setTimeout(() => initCarousel(`carousel-${Date.now()}`), 100);
  }
}

function buildPopupHTML(p, images) {
  const lat = Number(p.lat), lng = Number(p.lng);
  const normalizedStatus = normalizeStatus(p.status);
  const color = STATUS_COLORS[normalizedStatus] || '#333';
  const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const carouselId = `carousel-${Date.now()}`;
  
  let imageHTML = '';
  if (images.length > 0) {
    imageHTML = `
      <div class="popup-photo" id="${carouselId}">
        <div class="carousel">
          <div class="carousel-track">
            ${images.map(url => `
              <div class="carousel-item">
                <img src="${url}" alt="Ảnh lô mộ">
              </div>
            `).join('')}
          </div>
        </div>
        ${images.length > 1 ? `
          <button class="nav prev" onclick="moveCarousel('${carouselId}', -1)">‹</button>
          <button class="nav next" onclick="moveCarousel('${carouselId}', 1)">›</button>
          <div class="dots">
            ${images.map((_, i) => `<span class="dot ${i === 0 ? 'active' : ''}"></span>`).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }
  
  return `
    <div class="popup-card">
      <div class="popup-title">${escapeHtml(p.name)}</div>
      <div class="popup-sub">${escapeHtml(p.sheet || p.khu)}</div>
      ${imageHTML}
      <div>🏷️ Trạng thái: <b style="color:${color}">${escapeHtml(normalizedStatus)}</b></div>
      ${p.area ? `<div>📐 Diện tích: <b>${escapeHtml(p.area)} m²</b></div>` : ''}
      ${p.price ? `<div>💵 Giá: <b style="color:#34C759">${VND(p.price)}</b></div>` : ''}
      ${p.note ? `<div style="margin-top:4px">📝 ${escapeHtml(p.note)}</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
        <a target="_blank" href="${navUrl}" style="background:var(--primary);color:#fff;padding:6px 12px;border-radius:8px;text-decoration:none;font-size:13px">🚗 Dẫn đường</a>
        <button onclick="showQRFor(${lat},${lng})" style="background:#fff;color:#333;border:1px solid #ddd;padding:6px 12px;border-radius:8px;cursor:pointer;font-size:13px">📱 QR</button>
      </div>
    </div>
  `;
}

window.initCarousel = function(id) {
  const carousel = document.getElementById(id);
  if (!carousel) return;
  carousel.dataset.index = '0';
};

window.moveCarousel = function(id, direction) {
  const carousel = document.getElementById(id);
  if (!carousel) return;
  
  const track = carousel.querySelector('.carousel-track');
  const items = track.querySelectorAll('.carousel-item');
  const dots = carousel.querySelectorAll('.dot');
  
  let index = parseInt(carousel.dataset.index || '0');
  index = (index + direction + items.length) % items.length;
  carousel.dataset.index = index;
  
  track.style.transform = `translateX(-${index * 100}%)`;
  
  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === index);
  });
};

function loadOverlays() {
  overlayLayerIds.forEach(id => {
    if (map.getLayer(id)) map.removeLayer(id);
    const srcId = id.replace('layer', 'img');
    if (map.getSource(srcId)) map.removeSource(srcId);
  });
  overlayLayerIds = [];

  const overlays = dataManager.overlays;
  const beforeId = map.getLayer('plots-circle') ? 'plots-circle' : undefined;

  overlays.forEach((img, i) => {
    const srcId = `img-${i}`;
    const layerId = `layer-${i}`;

    if (!map.getSource(srcId)) {
      map.addSource(srcId, {
        type: 'image',
        url: img.url,
        coordinates: [
          img.nw,
          [img.se[0], img.nw[1]],
          img.se,
          [img.nw[0], img.se[1]]
        ]
      });
    }

    if (!map.getLayer(layerId)) {
      map.addLayer({
        id: layerId,
        type: 'raster',
        source: srcId,
        paint: { 'raster-opacity': 1 }
      }, beforeId);
    }

    overlayLayerIds.push(layerId);
  });

  const show = document.getElementById('layer-overlays')?.classList.contains('active') ?? true;
  overlayLayerIds.forEach(id => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none');
    }
  });
  
  if (overlays.length > 0) {
    console.log(`Loaded ${overlays.length} overlay images`);
  }
}

function loadSpiritualSites() {
  spiritualMarkers.forEach(marker => marker.remove());
  spiritualMarkers = [];
  
  dataManager.spiritualSites.forEach(site => {
    if (!isFinite(site.nwLng) || !isFinite(site.nwLat) || 
        !isFinite(site.seLng) || !isFinite(site.seLat)) return;
    
    const centerLng = (site.nwLng + site.seLng) / 2;
    const centerLat = (site.nwLat + site.seLat) / 2;
    
    const el = document.createElement('div');
    el.style.width = '48px';
    el.style.height = '48px';
    el.style.borderRadius = '50%';
    el.style.border = '3px solid #fff';
    el.style.boxShadow = '0 2px 8px rgba(0,0,0,.3)';
    el.style.cursor = 'pointer';
    el.style.backgroundImage = site.imageUrl ? `url(${site.imageUrl})` : 'linear-gradient(135deg, #667eea, #764ba2)';
    el.style.backgroundSize = 'cover';
    el.style.backgroundPosition = 'center';
    
    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([centerLng, centerLat])
      .setPopup(new maplibregl.Popup({ offset: 25 }).setHTML(buildSpiritualPopupHTML(site, centerLat, centerLng)))
      .addTo(map);
    
    spiritualMarkers.push(marker);
  });
  
  if (dataManager.spiritualSites.length > 0) {
    console.log(`Loaded ${dataManager.spiritualSites.length} spiritual sites`);
  }
}

function buildSpiritualPopupHTML(site, lat, lng) {
  const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  
  return `
    <div class="popup-card">
      <div class="popup-title">${escapeHtml(site.name)}</div>
      <div class="popup-sub">${escapeHtml(site.type)}${site.status ? ' – ' + site.status : ''}</div>
      ${site.imageUrl ? `<div class="popup-photo"><img src="${site.imageUrl}"></div>` : ''}
      ${site.desc ? `<div style="margin:8px 0">${escapeHtml(site.desc)}</div>` : ''}
      ${site.note ? `<div style="font-size:12px;color:#666">${escapeHtml(site.note)}</div>` : ''}
      <div style="display:flex;gap:8px;margin-top:8px">
        <a target="_blank" href="${navUrl}" style="background:var(--primary);color:#fff;padding:6px 12px;border-radius:8px;text-decoration:none">🚗 Dẫn đường</a>
        <button onclick="showQRFor(${lat},${lng})" style="background:#fff;color:#333;border:1px solid #ddd;padding:6px 12px;border-radius:8px;cursor:pointer">📱 QR</button>
      </div>
    </div>
  `;
}

function toggleSpiritualSites() {
  spiritualVisible = !spiritualVisible;
  spiritualMarkers.forEach(marker => {
    marker.getElement().style.display = spiritualVisible ? 'block' : 'none';
  });
  showToast(spiritualVisible ? '🕍 Đã bật Công trình tâm linh' : '🕍 Đã tắt Công trình tâm linh');
}

function populateAreaFilter() {
  const areaList = document.getElementById('areaList');
  if (!areaList) return;
  
  const excludeSheets = ['OverlayImages', 'Công trình tâm linh', 'Users', 'OCM_Holds'];
  const areas = dataManager.sheetNames.filter(name => !excludeSheets.includes(name));
  
  const allBtn = areaList.querySelector('[data-area="__ALL__"]');
  areaList.innerHTML = '';
  if (allBtn) areaList.appendChild(allBtn);
  
  areas.forEach(area => {
    const chip = document.createElement('div');
    chip.className = 'filter-chip area-chip';
    chip.dataset.area = area;
    chip.textContent = area;
    chip.onclick = () => {
      document.querySelectorAll('.area-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      applyFilters();
    };
    areaList.appendChild(chip);
  });
}

function renderStatusChips() {
  const wrap = document.getElementById('statusChips');
  if (!wrap) return;

  const statuses = Object.keys(STATUS_COLORS);
  wrap.innerHTML = statuses.map(s => {
    const color = STATUS_COLORS[s];
    return `
      <div class="filter-chip active" data-status="${s}" style="border:1px solid rgba(0,0,0,.03)">
        <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${color};margin-right:6px;vertical-align:middle"></span>
        ${s}
      </div>
    `;
  }).join('');

  wrap.querySelectorAll('.filter-chip[data-status]').forEach(chip => {
    chip.onclick = () => {
      chip.classList.toggle('active');
      applyFilters();
    };
  });
}

function updateStats(list) {
  document.getElementById('totalCount').textContent = list.length;
  document.getElementById('availableCount').textContent = list.filter(p => normalizeStatus(p.status) === 'Trống').length;
  document.getElementById('soldCount').textContent = list.filter(p => normalizeStatus(p.status) === 'Đã bán').length;
  document.getElementById('reservedCount').textContent = list.filter(p => normalizeStatus(p.status) === 'Đặt cọc').length;
}

function updateList(list) {
  const box = document.getElementById('propertyList');
  box.innerHTML = list.slice(0, 50).map(p => `
    <div class="property-card" onclick="map.flyTo({center:[${p.lng},${p.lat}],zoom:19})">
      <img class="thumb" src="${p.imageUrl || 'https://dummyimage.com/160x120/eee/aaa&text=No+Image'}" alt="">
      <div class="prop-body">
        <div class="property-name">${escapeHtml(p.name)}</div>
        <div class="property-details">${escapeHtml(p.khu || p.sheet)} – <b style="color:${STATUS_COLORS[normalizeStatus(p.status)]}">${normalizeStatus(p.status)}</b></div>
        ${p.price ? `<div class="property-price">${VND(p.price)}</div>` : ''}
      </div>
    </div>
  `).join('');
  
  if (list.length > 50) {
    box.innerHTML += `<div style="text-align:center;padding:16px;color:#666">Hiển thị 50/${list.length} lô mộ</div>`;
  }
}

function applyFilters() {
  const activeStatuses = Array.from(document.querySelectorAll('.filter-chip[data-status].active'))
    .map(c => c.dataset.status);
  const currentArea = document.querySelector('.area-chip.active')?.dataset.area || '__ALL__';

  plotsFiltered = allPlots.filter(p => {
    const s = normalizeStatus(p.status);
    const byStatus = activeStatuses.length ? activeStatuses.includes(s) : true;
    const byArea = (currentArea === '__ALL__' || p.sheet === currentArea || p.khu === currentArea);
    return byStatus && byArea;
  });

  showPlots(plotsFiltered);
}

function toggleFilters() {
  const panel = document.getElementById('filterPanel');
  const overlay = document.getElementById('filterOverlay');
  const isActive = panel.classList.contains('active');

  if (isActive) {
    panel.classList.remove('active');
    overlay.classList.remove('active');
    setTimeout(() => overlay.style.display = 'none', 250);
  } else {
    overlay.style.display = 'block';
    setTimeout(() => {
      overlay.classList.add('active');
      panel.classList.add('active');
    }, 10);
  }
}

function hideFilterPanel() {
  const panel = document.getElementById('filterPanel');
  const overlay = document.getElementById('filterOverlay');
  panel.classList.remove('active');
  overlay.classList.remove('active');
  setTimeout(() => overlay.style.display = 'none', 250);
}

function toggleLayerSatellite() {
  const chip = document.getElementById('layer-satellite');
  const toSatellite = currentStyle !== 'satellite';
  currentStyle = toSatellite ? 'satellite' : 'streets';

  if (chip) chip.classList.toggle('active', toSatellite);

  const center = map.getCenter();
  const zoom = map.getZoom();
  const bearing = map.getBearing();
  const pitch = map.getPitch();

  map.setStyle(CONFIG.STYLES[currentStyle]);

  map.once('styledata', () => {
    initPlotLayers();
    showPlots(plotsFiltered.length ? plotsFiltered : allPlots);
    loadOverlays();
    loadSpiritualSites();
    map.jumpTo({ center, zoom, bearing, pitch });
  });

  showToast(toSatellite ? "🛰️ Chế độ vệ tinh" : "🗺️ Chế độ bản đồ");
}

function centerMap() {
  map.flyTo({ center: CONFIG.CENTER, zoom: CONFIG.ZOOM });
}

function refreshAll() {
  showToast('Đang làm mới...');
  loadAllMapData();
}

const searchInput = document.getElementById('searchInput');
const suggestEl = document.getElementById('suggestList');

function smartSearch(q, max = 12) {
  const nq = vnNormalize(q);
  if (!nq) return [];
  const pool = plotsFiltered.length ? plotsFiltered : allPlots;
  if (fuse) return fuse.search(nq, { limit: max }).map(r => r.item);
  return pool.slice(0, max);
}

searchInput.addEventListener('input', () => {
  const q = searchInput.value.trim();
  if (!q) { suggestEl.classList.remove('show'); return; }
  const items = smartSearch(q, 12);
  if (!items.length) { suggestEl.classList.remove('show'); return; }
  suggestEl.innerHTML = items.map((p, i) => `
    <div class="suggest-item" data-idx="${i}">
      <div class="dot" style="background:${STATUS_COLORS[normalizeStatus(p.status)] || '#bbb'}"></div>
      <div>
        <div class="suggest-title">${escapeHtml(p.name)}</div>
        <div class="suggest-sub">${escapeHtml(p.khu || p.sheet)} • ${escapeHtml(normalizeStatus(p.status))}${p.price ? ' • ' + VND(p.price) : ''}</div>
      </div>
    </div>
  `).join('');
  suggestEl._data = items;
  suggestEl.classList.add('show');
});

suggestEl.addEventListener('click', (e) => {
  const item = e.target.closest('.suggest-item');
  if (!item) return;
  const idx = Number(item.getAttribute('data-idx'));
  const list = suggestEl._data || [];
  const p = list[idx];
  if (p) {
    map.flyTo({ center: [p.lng, p.lat], zoom: 19 });
    const images = gatherImages(p);
    const html = buildPopupHTML(p, images);
    new maplibregl.Popup().setLngLat([p.lng, p.lat]).setHTML(html).addTo(map);
    if (images.length > 1) setTimeout(() => initCarousel(`carousel-${Date.now()}`), 100);
  }
  suggestEl.classList.remove('show');
});

document.addEventListener('click', (e) => {
  const wrap = document.querySelector('.gm-search-wrap');
  if (wrap && !wrap.contains(e.target)) suggestEl.classList.remove('show');
});

function showQRFor(lat, lng) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  const qrUrl = `https://quickchart.io/qr?text=${encodeURIComponent(url)}&size=240&margin=1`;
  document.getElementById('qrImg').src = qrUrl;
  document.getElementById('qrUrlText').textContent = url;
  document.getElementById('qrOpenBtn').href = url;
  document.getElementById('qrOverlay').classList.add('active');
}

function hideQR() {
  document.getElementById('qrOverlay').classList.remove('active');
}

function copyQRLink() {
  const url = document.getElementById('qrUrlText').textContent;
  navigator.clipboard.writeText(url).then(() => showToast('📋 Đã copy link'));
}

function toggleProfile(force) {
  const panel = document.getElementById('profilePanel');
  const overlay = document.getElementById('profileOverlay');
  const open = typeof force === 'boolean' ? force : !panel.classList.contains('active');
  if (open) {
    populateProfile();
    panel.style.display = 'block';
    requestAnimationFrame(() => {
      panel.classList.add('active');
      overlay.classList.add('active');
    });
  } else {
    panel.classList.remove('active');
    overlay.classList.remove('active');
    setTimeout(() => {
      if (!panel.classList.contains('active')) panel.style.display = 'none';
    }, 180);
  }
}

function populateProfile() {
  const user = authManager.getCurrentUser();
  if (!user) return;
  document.getElementById('profName').textContent = user.fullName || 'Người dùng';
  document.getElementById('profEmail').textContent = user.email || '—';
  document.getElementById('profBranch').textContent = user.branch || '';
  document.getElementById('profBranchFull').textContent = user.branch || '—';
  const avatar = document.getElementById('profAvatar');
  const initials = (user.fullName || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  avatar.textContent = initials;
}

function copyUserEmail() {
  const user = authManager.getCurrentUser();
  if (user?.email) {
    navigator.clipboard.writeText(user.email).then(() => showToast('📋 Đã copy email'));
  }
}

function logout() {
  authManager.logout();
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  const submitBtn = e.target.querySelector('button[type="submit"]');
  errorEl.classList.remove('show');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Đang đăng nhập...';
  try {
    await authManager.login(email, password);
    hideLoginScreen();
    initMap();
  } catch (error) {
    errorEl.textContent = error.message;
    errorEl.classList.add('show');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Đăng nhập';
  }
});

document.getElementById('btnMenu').onclick = () => {
  document.getElementById('sideMenu').classList.toggle('active');
};

document.getElementById('btnAccount').onclick = () => {
  toggleProfile();
};

window.addEventListener('DOMContentLoaded', () => {
  if (CONFIG.GOOGLE_API_KEY === 'YOUR_API_KEY_HERE') {
    alert('Vui lòng cấu hình Google API Key trong file config.js');
    return;
  }
  if (authManager.isAuthenticated()) {
    hideLoginScreen();
    initMap();
  } else {
    hideLoadingScreen();
    showLoginScreen();
  }
});

window.toggleFilters = toggleFilters;
window.toggleLayerSatellite = toggleLayerSatellite;
window.toggleSpiritualSites = toggleSpiritualSites;
window.centerMap = centerMap;
window.refreshAll = refreshAll;
window.showQRFor = showQRFor;
window.hideQR = hideQR;
window.copyQRLink = copyQRLink;
window.toggleProfile = toggleProfile;
window.copyUserEmail = copyUserEmail;
window.logout = logout;
window.hideFilterPanel = hideFilterPanel;