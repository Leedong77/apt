import { useEffect, useState } from "react";

// 데이터를 불러오는 동안의 세 가지 상태(기다리는 중, 실패, 받은 값)를 관리합니다.
// load: 데이터를 불러오는 함수
// deps: 이 값들 중 하나라도 바뀌면 다시 불러옵니다
export function useAsync(load, deps) {
  const [data, setData] = useState(null);        // 받은 값
  const [loading, setLoading] = useState(true);  // 기다리는 중인지
  const [error, setError] = useState("");        // 실패했을 때의 안내 문구
  const [retryCount, setRetryCount] = useState(0);  // "다시 시도"를 누른 횟수

  useEffect(() => {
    // 답이 오기 전에 조건이 또 바뀌면, 늦게 도착한 예전 답은 버려야 합니다
    let outdated = false;

    setLoading(true);
    setError("");

    load()
      .then((result) => {
        if (!outdated) {
          setData(result);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!outdated) {
          setError("데이터를 불러오지 못했습니다.");
          setLoading(false);
        }
      });

    // 조건이 바뀌어 다시 실행되기 직전에 불립니다: 지금 요청은 이제 예전 것이라고 표시합니다
    return () => {
      outdated = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, retryCount]);

  // 다시 시도: 횟수를 올리면 위의 useEffect가 다시 실행됩니다
  function retry() {
    setRetryCount(retryCount + 1);
  }

  return { data, loading, error, retry };
}