import { useEffect, useState } from "react";

// 데이터를 불러오는 동안의 세 가지 상태(기다리는 중, 실패, 받은 값)를 관리합니다.
// load: 데이터를 불러오는 함수
// deps: 이 값들 중 하나라도 바뀌면 다시 불러옵니다 (글자나 숫자 같은 단순한 값만 넣습니다)
//
// [기다리는 중인지 아는 방법]
//   요청마다 이름표(key)를 붙이고, 마지막으로 받은 답에도 그 이름표를 같이 적어 둡니다.
//   지금 조건의 이름표와 받은 답의 이름표가 다르면 "아직 지금 조건의 답이 안 왔다" = 기다리는 중입니다.
//   이렇게 하면 요청을 시작할 때 "기다리는 중"으로 따로 바꿔 줄 필요가 없습니다.
//   (useEffect 안에서 곧바로 상태를 바꾸면 화면을 한 번 더 그리게 되어 React가 권하지 않습니다)
export function useAsync(load, deps) {
  const [retryCount, setRetryCount] = useState(0);  // "다시 시도"를 누른 횟수

  // 지금 조건의 이름표. 조건이나 다시 시도 횟수가 바뀌면 이름표도 바뀝니다
  const key = JSON.stringify([...deps, retryCount]);

  // 마지막으로 받은 답: 어느 이름표의 답인지, 받은 값, 실패했을 때의 안내 문구
  const [result, setResult] = useState({ key: null, data: null, error: "" });

  useEffect(() => {
    // 답이 오기 전에 조건이 또 바뀌면, 늦게 도착한 예전 답은 버려야 합니다
    let outdated = false;

    load()
      .then((data) => {
        if (!outdated) {
          setResult({ key: key, data: data, error: "" });
        }
      })
      .catch(() => {
        if (!outdated) {
          // 실패해도 전에 받아 둔 값은 남겨 둡니다
          setResult((prev) => ({ key: key, data: prev.data, error: "데이터를 불러오지 못했습니다." }));
        }
      });

    // 조건이 바뀌어 다시 실행되기 직전에 불립니다: 지금 요청은 이제 예전 것이라고 표시합니다
    return () => {
      outdated = true;
    };
    // load는 화면이 그려질 때마다 새로 만들어지는 함수라서 넣지 않습니다. 조건은 key에 다 들어 있습니다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // 지금 조건의 답이 왔는지
  const current = result.key === key;

  // 다시 시도: 횟수를 올리면 이름표가 바뀌어 위의 useEffect가 다시 실행됩니다
  function retry() {
    setRetryCount((count) => count + 1);
  }

  return {
    data: result.data,                    // 받은 값 (새 답을 기다리는 동안에는 예전 값)
    loading: !current,                    // 기다리는 중인지
    error: current ? result.error : "",   // 지금 조건의 요청이 실패했을 때의 안내 문구
    retry: retry
  };
}
