import { Link } from "react-router-dom";
import { fetchComplexSummariesByIds } from "../api/tradeApi";
import { useAsync } from "../hooks/useAsync";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoriteContext";
import FavoriteButton from "../components/FavoriteButton";
import { Loading, LoadError } from "../components/StatusMessage";
import { formatPrice } from "../utils/format";

// 관심 단지 목록 화면
function FavoritesPage() {
  const { user, checked } = useAuth();
  const { favorites, ready, error: favoritesError, retry: retryFavorites } = useFavorites();

  // 창구에 찜한 단지들의 요약만 요청합니다. 찜 목록이 바뀌면 다시 요청합니다
  const { data: summaries, error, retry } = useAsync(
    () => fetchComplexSummariesByIds(favorites),
    [favorites.join(",")]
  );

  // 서버에 로그인 상태를 아직 묻는 중이면 기다립니다 ("로그인하세요"가 잠깐 보였다 사라지지 않게)
  if (!checked) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <Loading />
      </div>
    );
  }

  // 로그인하지 않았으면 안내만 보여줍니다
  if (!user) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <p>로그인 후 이용할 수 있습니다. <Link to="/login">로그인하기</Link></p>
      </div>
    );
  }

  // 찜 목록을 받아오지 못했을 때
  if (favoritesError) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <LoadError message={favoritesError} onRetry={retryFavorites} />
      </div>
    );
  }

  // 단지 정보를 받아오지 못했을 때
  if (error) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <LoadError message={error} onRetry={retry} />
      </div>
    );
  }

  // 아직 받는 중일 때 (찜 목록이나 단지 정보)
  if (!ready || !summaries) {
    return (
      <div className="container">
        <h1>관심 단지</h1>
        <Loading />
      </div>
    );
  }

  // 방금 찜에서 뺀 단지는 새 답이 오기 전에도 바로 사라지게 한 번 더 거릅니다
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
                {/* umdName에는 서버가 구 이름을 붙여서 보내줍니다 (예: 성남시 분당구 정자동) */}
                <td>{s.complex.umdName}</td>
                <td className="price">{s.lastSale ? formatPrice(s.lastSale.dealAmount) : "-"}</td>
                <td className="price">{s.lastJeonse ? formatPrice(s.lastJeonse.deposit) : "-"}</td>
                {/* 지도 카드와 같은 하트입니다. 채워진 하트를 누르면 관심 단지에서 빠집니다 */}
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