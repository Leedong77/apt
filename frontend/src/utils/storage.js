// localStorage 래퍼
// 시크릿 모드처럼 저장이 막힌 환경에서는 localStorage 접근이 예외를 던집니다
// 잡지 않으면 로그인이나 찜 동작이 중간에 멈추므로 여기서 모두 처리합니다

export function readJson(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    if (saved === null) {
      return fallback;
    }
    return JSON.parse(saved);
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장에 실패해도 새로고침 전까지는 정상 동작합니다
  }
}

export function removeSaved(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // 삭제에 실패해도 화면은 계속 동작합니다
  }
}

// JSON이 아닌 문자열 값을 읽습니다 (예: 면적 단위 "sqm")
export function readText(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : saved;
  } catch {
    return fallback;
  }
}

export function writeText(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장에 실패해도 화면은 계속 동작합니다
  }
}