// 12-28：裏で動くCPUの画面（見えない iframe。CPU対戦の相手・自己対戦・CSシミュレーター・CPUと構築する・環境デッキどうし）は、
// 音・振動・画面の点けたまま・確認の窓・お知らせを、端末にいっさい出さない。どれも iframe の中から呼んでも、表の画面に出てしまう物
// （絵は iframe の外に出ないので、ここでは止めない。CpuHost.jsx が最初に呼ぶ）
const NONE = { vibrate: () => false, wakeLock: undefined };
export function muteBg(w = window) {
  try { if (!w.top || w.top === w) return false; } catch { return false; } // いちばん外の画面（?cpu=1 を直に開いた時）はそのまま
  Object.entries(NONE).forEach(([k, value]) => { try { Object.defineProperty(w.navigator, k, { value, configurable: true }); } catch { /* 変えられない端末 */ } });
  w.alert = () => {};
  w.confirm = () => false;
  w.prompt = () => null;
  ["AudioContext", "webkitAudioContext", "Audio", "Notification"].forEach((k) => { try { Object.defineProperty(w, k, { value: undefined, configurable: true, writable: true }); } catch { /* 変えられない端末 */ } });
  return true;
}
