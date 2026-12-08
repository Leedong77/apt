import { Link } from "react-router-dom";
import { fetchComplexSummariesByIds } from "../api/tradeApi";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoriteContext";
import FavoriteButton from "../components/FavoriteButton";
import { Loading, LoadError } from "../components/StatusMessage";
import { formatPrice } from "../utils/format";

function FavoritesPage() {
  const { user, checked } = useAuth();
  const { favorites, ready, error: favoritesError, retry: retryFavorites } = useFavorites();

  const { data: summaries, error, retry } = useAsync(
    () => fetchComplexSummariesByIds(favorites),
    [favorites.join(",")]
  );

  // 로그인 상태를 조회하는 중이면 기다립니다 ("로그인하세요"가 잠깐 보였다 사라지지 않도록)
  if (!checked) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <Loading />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <p>로그인 후 이용할 수 있습니다. <Link to="/login">로그인하기</Link></p>
      </div>
    );
  }

  if (favoritesError) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <LoadError message={favoritesError} onRetry={retryFavorites} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <LoadError message={error} onRetry={retry} />
      </div>
    );
  }

  if (!ready || !summaries) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <Loading />
      </div>
    );
  }

  // 방금 찜에서 뺀 단지는 새 응답이 오기 전에도 바로 사라지도록 한 번 더 거릅니다
  const rows = summaries.filter((s) => favorites.includes(s.complex.id));

  return (
    <div className="container">
      <h1>관심 단지</h1>

      {rows.length === 0 && (
        <p>
          찜한 단지가 없습니다. <Link to="/">지도</Link>에서 하트를 눌러 추가하세요.
        </p>
      )}

      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>단지명</th>
              <th>지역</th>
              <th className="price">최근 매매</th>
              <th className="price">최근 전세</th>
              <th className="cell-action">관심</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.complex.id}>
                <td><Link to={`/complex/${s.complex.id}`}>{s.complex.aptName}</Link></td>
                {/* umdName은 서버가 구 이름을 붙여서 보냅니다 (예: 성남시 분당구 정자동) */}
                <td>{s.complex.umdName}</td>
                <td className="price">{s.lastSale ? formatPrice(s.lastSale.dealAmount) : "-"}</td>
                <td className="price">{s.lastJeonse ? formatPrice(s.lastJeonse.deposit) : "-"}</td>
                <td className="cell-action">
                  <FavoriteButton complexId={s.complex.id} compact />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default FavoritesPage;