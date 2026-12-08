import "./StatusMessage.css";

export function Loading() {
  return <div className="status">불러오는 중입니다.</div>;
}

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