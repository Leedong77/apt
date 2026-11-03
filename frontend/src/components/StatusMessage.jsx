import "./StatusMessage.css";

// 데이터를 기다리는 동안 보여주는 안내
export function Loading() {
  return <div className="status">불러오는 중입니다.</div>;
}

// 불러오기에 실패했을 때 보여주는 안내. onRetry: "다시 시도"를 눌렀을 때 실행할 함수
export function LoadError({ message, onRetry }) {
  return (
    <div className="status">
      <p>
        <strong>{message}</strong>
      </p>
      <button type="button" onClick={onRetry}>다시 시도</button>
    </div>
  );
}