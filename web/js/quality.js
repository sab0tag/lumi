// Три графічні профілі. auto обирає сам і знижується, якщо кадр не встигає.
export const PROFILES = {
  low: { label: 'Низька', lite: true, detail: 0, view: 0.7, dpr: 0.8, msaa: 0, shadow: 1024, shadowEvery: 2, leafShadow: false, ao: false, rays: false, bloom: false, reflect: 0, grass: 0.45, leaves: 0.5, fur: 0, motes: 0.5 },
  medium: { label: 'Середня', detail: 0.8, view: 1, dpr: 1, msaa: 2, shadow: 1536, shadowEvery: 2, leafShadow: true, ao: false, rays: true, bloom: true, reflect: 384, reflectEvery: 2, grass: 0.75, leaves: 0.75, fur: 5, motes: 0.8 },
  high: { label: 'Висока', detail: 1.3, view: 1.25, dpr: 1.5, msaa: 4, shadow: 2048, shadowEvery: 1, leafShadow: true, ao: true, rays: true, bloom: true, reflect: 512, reflectEvery: 1, grass: 1, leaves: 1, fur: 11, motes: 1 },
  // телефон: чіткіша картинка, ніж у low, але ті самі дешеві матеріали й спрощені моделі
  mobile: { label: 'Телефон', lite: true, detail: 0, view: 0.7, dpr: 1.35, msaa: 0, shadow: 1024, shadowEvery: 2, leafShadow: false, ao: false, rays: false, bloom: false, reflect: 0, grass: 0.45, leaves: 0.6, fur: 4, motes: 0.5 },
};
const KEY = 'lumi.quality';
export function readChoice() { try { const v = localStorage.getItem(KEY); return PROFILES[v] ? v : 'auto'; } catch { return 'auto'; } }
export function saveChoice(v) { try { localStorage.setItem(KEY, v); } catch { /* сховище недоступне */ } }
/** Стартовий профіль за назвою відеокарти; далі працює вимір кадру. */
export function guess(gpu, touch) {
  if (/swiftshader|llvmpipe|software/i.test(gpu)) return 'low'; if (touch) return 'mobile'; // телефон: власний профіль; далі кадр міряють Adaptive/main.js і знижують роздільність за P95
  return /RTX|RX [5-9]\d{3}|Radeon Pro|Apple M|GTX 1[06]\d0|Arc/i.test(gpu) ? 'high' : 'medium';
}
