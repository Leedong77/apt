// 브라우저에 값을 안전하게 저장하고 읽는 함수
// 시크릿 모드처럼 저장이 막혀 있는 경우에는 저장·읽기가 오류를 냅니다
// 그 오류를 잡지 않으면 로그인이나 찜 같은 동작이 중간에 멈추므로, 여기서 전부 받아줍니다

// 저장된 값을 읽어 돌려줍니다. 값이 없거나 깨져서 읽을 수 없으면 fallback을 돌려줍니다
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

// 값을 저장합니다. 저장이 막혀 있으면 조용히 넘어갑니다 (화면은 계속 동작합니다)
export function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장이 안 돼도 이번 접속 동안은 정상 동작합니다. 새로고침하면 유지되지 않을 뿐입니다
  }
}

// 저장된 값을 지웁니다
export function removeSaved(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // 지울 수 없어도 화면은 계속 동작합니다
  }
}

// 글자 그대로 저장된 값을 읽습니다 (예: 면적 단위 "sqm")
export function readText(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved === null ? fallback : saved;
  } catch {
    return fallback;
  }
}

// 글자 그대로 저장합니다
export function writeText(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장이 안 돼도 화면은 계속 동작합니다
  }
}