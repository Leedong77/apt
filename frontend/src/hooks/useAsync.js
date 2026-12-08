import { useEffect, useState } from "react";

// 비동기 요청의 로딩·오류·결과 상태를 관리합니다.
// deps: 하나라도 바뀌면 다시 요청합니다 (문자열·숫자 같은 원시 값만 넣습니다)
//
// [로딩 여부를 판단하는 방법]
//   요청마다 요청 키(key)를 만들고, 마지막 응답에도 그 키를 같이 저장합니다.
//   현재 조건의 키와 응답의 키가 다르면 현재 조건의 응답이 아직 오지 않은 것, 즉 로딩 중입니다.
//   그래서 요청을 시작할 때 loading 상태를 따로 바꿀 필요가 없습니다.
//   (effect 안에서 동기적으로 setState하면 렌더가 한 번 더 일어나 React가 권장하지 않습니다)
export function useAsync(load, deps) {
  const [retryCount, setRetryCount] = useState(0);

  // 현재 조건의 요청 키. deps나 재시도 횟수가 바뀌면 키도 바뀝니다
  const key = JSON.stringify([...deps, retryCount]);

  const [result, setResult] = useState({ key: null, data: null, error: "" });

  useEffect(() => {
    // 응답 전에 조건이 또 바뀌면, 늦게 도착한 이전 응답은 버려야 합니다
    let outdated = false;

    load()
      .then((data) => {
        if (!outdated) {
          setResult({ key: key, data: data, error: "" });
        }
      })
      .catch(() => {
        if (!outdated) {
          // 실패해도 이전에 받은 값은 유지합니다
          setResult((prev) => ({ key: key, data: prev.data, error: "데이터를 불러오지 못했습니다." }));
        }
      });

    // cleanup: 진행 중인 요청을 무효로 표시합니다
    return () => {
      outdated = true;
    };
    // load는 렌더마다 새로 만들어지는 함수라 deps에 넣지 않습니다. 조건은 key에 모두 들어 있습니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = result.key === key;

  // 재시도: 횟수를 올리면 키가 바뀌어 위 effect가 다시 실행됩니다
  function retry() {
    setRetryCount((count) => count + 1);
  }

  return {
    data: result.data,                    // 새 응답을 기다리는 동안에는 이전 값
    loading: !current,
    error: current ? result.error : "",   // 현재 조건의 요청이 실패했을 때만
    retry: retry
  };
}
