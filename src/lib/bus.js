/* 작은 알림판: React 밖(차트·자료 코드)에서 React 화면에 알리는 용도 */
export function emitter(){
  const fns = new Set();
  return { on(f){ fns.add(f); return () => fns.delete(f); }, emit(...a){ fns.forEach(f => f(...a)); } };
}
// 토스트 (원본 toast 함수와 같은 이름)
export const toastBus = emitter();
export function toast(msg){ toastBus.emit(msg); }
// 주가 칸 갱신: { kind: 'refresh' | 'live', codes, old }
export const quoteBus = emitter();
// 로그인 상태가 바뀜
export const authBus = emitter();
// 대화창 열기: ('login') | ('me')
export const dlgBus = emitter();
