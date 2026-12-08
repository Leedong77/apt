import { Link } from "react-router-dom";

function NotFoundPage() {
  return (
    <div className="container">
      <h1>페이지를 찾을 수 없습니다.</h1>
      <p>없는 페이지입니다.</p>
      <p>
        <Link to="/">지도로 가기</Link>, <Link to="/list">목록으로 가기</Link>
      </p>
    </div>
  );
}

export default NotFoundPage;