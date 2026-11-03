// 한 번에 보여줄 페이지 번호 개수
const WINDOW_SIZE = 5;

// 페이지 번호 버튼
// page: 현재 페이지, totalPages: 전체 페이지 수, onChange: 페이지를 바꾸는 함수
function Pagination({ page, totalPages, onChange }) {
  // 현재 페이지가 가운데쯤 오도록, 보여줄 번호의 시작과 끝을 정합니다
  let start = Math.max(1, page - Math.floor(WINDOW_SIZE / 2));
  const end = Math.min(totalPages, start + WINDOW_SIZE - 1);
  // 끝에 닿아서 5개가 안 되면 시작을 앞으로 당깁니다
  start = Math.max(1, end - WINDOW_SIZE + 1);

  const pages = [];
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  return (
    <div className="pagination">
      <button disabled={page === 1} onClick={() => onChange(1)}>
        처음
      </button>
      <button disabled={page === 1} onClick={() => onChange(page - 1)}>
        이전
      </button>

      {pages.map((p) => (
        <button key={p} className={p === page ? "active" : ""} onClick={() => onChange(p)}>
          {p}
        </button>
      ))}

      <button disabled={page === totalPages} onClick={() => onChange(page + 1)}>
        다음
      </button>
      <button disabled={page === totalPages} onClick={() => onChange(totalPages)}>
        끝
      </button>
    </div>
  );
}

export default Pagination;