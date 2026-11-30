export type GameMode = 'relay' | 'owner' | 'rider';

export type GamePhase =
  | 'title'
  | 'owner_order'
  | 'owner_cook'
  | 'owner_pack'
  | 'owner_handover'
  | 'transition_to_rider'
  | 'rider_delivering'
  | 'completed'
  | 'failed';

export type OrderItem = {
  id: string;
  storeName: string;
  dishName: string;
  customerAddress: string;
  distanceMeters: number;
  targetHearts: number;
  accentHex: string;
};

export type OwnerStation = 'none' | 'pos' | 'stove' | 'pack' | 'counter';

export type HudSnapshot = {
  mode: GameMode;
  phase: GamePhase;
  order: OrderItem;
  elapsedSec: number;
  hearts: number; // 0..10 integer hearts remaining
  warmthPct: number; // 0..100 internal warmth gauge
  safetyPct: number; // 0..100
  speedKmh: number;
  distanceRemaining: number;
  totalDistance: number;
  activeStation: OwnerStation;
  cookProgress: number; // 0..100
  cookHeatCursor: number; // 0..100
  packProgress: number; // 0..100
  carryingFood: boolean;
  feedbackBanner: string | null;
  feedbackTone: 'mint' | 'amber' | 'danger';
  cameraPreset: 'standard' | 'close';
  safeBumpCount: number;
  hazardHits: number;
};

export type DeliveryReport = {
  success: boolean;
  failReason?: string;
  mode: GameMode;
  order: OrderItem;
  finalHearts: number; // 0..10
  finalSafety: number;
  elapsedSec: number;
  cookQualityScore: number; // 0..100
  safeBumpCount: number;
  hazardHits: number;
  grade: 'S' | 'A' | 'B' | 'C';
  missionMessage: string;
};

export const ORDERS: OrderItem[] = [
  {
    id: 'ord-jjigae',
    storeName: '배민 김치찌개 본점',
    dishName: '보글보글 묵은지 김치찌개 정식',
    customerAddress: '송파구 방이동 푸른아파트 102동 1층',
    distanceMeters: 420,
    targetHearts: 8,
    accentHex: '#FF7A2F',
  },
  {
    id: 'ord-chicken',
    storeName: '행복 바삭치킨',
    dishName: '갓 튀긴 마늘간장 순살치킨 세트',
    customerAddress: '강남구 역삼로 한빛빌라 현관 앞',
    distanceMeters: 460,
    targetHearts: 8,
    accentHex: '#F59E0B',
  },
  {
    id: 'ord-tteok',
    storeName: '우리동네 배민분식',
    dishName: '매콤달콤 가래떡볶이 & 모둠튀김',
    customerAddress: '마포구 연남동 햇살오피스텔 로비',
    distanceMeters: 390,
    targetHearts: 8,
    accentHex: '#EF4444',
  },
];
