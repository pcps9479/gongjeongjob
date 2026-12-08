/**
 * 정산 요청 문구 복사 — 웹에서는 Clipboard API, 막히면 execCommand 로 한 번 더 시도한다.
 * 둘 다 안 되면 false 를 돌려주고 화면의 미리보기 문구를 직접 선택해 복사하게 안내한다.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 권한·보안 컨텍스트 문제 → 아래 fallback
  }
  try {
    if (typeof document !== 'undefined' && document.body) {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.focus();
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    }
  } catch {
    // 복사 실패
  }
  return false;
}
