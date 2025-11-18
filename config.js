// ==================== CẤU HÌNH ỨNG DỤNG ====================
const CONFIG = {
  // Google Sheets API Key
  GOOGLE_API_KEY: 'AIzaSyDHc2qEu3Si12lfEYQ566K25OveVm94PTE',
  
  // ID các Google Sheet
  DATA_SHEET_ID: '19f0I1AAdSlhvymE84SV3-VANL_xI1Fw2P28g4ywq270',
  USER_SHEET_ID: '1WL07PfLoWZi_evPlZ5qyBG1MRb32nC-v3B8tXfcGYak',
  
  // MapTiler API Key
  MAPTILER_KEY: 'QHhOxu37VJmLMETu5lwM',
  
  // Map Styles
  STYLES: {
    streets: 'https://api.maptiler.com/maps/streets-v2/style.json?key=QHhOxu37VJmLMETu5lwM',
    satellite: 'https://api.maptiler.com/maps/hybrid/style.json?key=QHhOxu37VJmLMETu5lwM'
  },
  
  // Vị trí trung tâm bản đồ
  CENTER: [106.6521, 11.1836],
  ZOOM: 18,
  
  // Các chi nhánh
  BRANCHES: [
    'Kinh doanh BQT',
    'CN TDM',
    'CN TPHCM',
    'CN TPHCM 2',
    'MKO'
  ]
};

// ⚠️ LƯU Ý BẢO MẬT:
// 1. API Key này đang public - nên hạn chế HTTP referrer trong Google Cloud Console
// 2. Vào: https://console.cloud.google.com/apis/credentials
// 3. Chọn API key > Application restrictions > HTTP referrers
// 4. Thêm domain của bạn: https://yourdomain.com/*
// 5. API restrictions > Restrict key > chọn "Google Sheets API"
