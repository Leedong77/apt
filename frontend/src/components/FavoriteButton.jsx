import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoriteContext";
import "./FavoriteButton.css";

// 관심 단지 찜 버튼
// complexId: 단지 번호, compact: true면 글자 없이 하트만 보여줍니다
function FavoriteButton({ complexId, compact = false }) {
  const { user, checked } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const navigate = useNavigate();

  const on = isFavorite(complexId);

  function handleClick() {
    // 서버에 로그인 상태를 아직 묻는 중이면 무시합니다 (화면이 열리고 아주 잠깐입니다)
    if (!checked) {
      return;
    }
    // 로그인하지 않았으면 로그인 화면으로 보냅니다
    if (!user) {
      alert("로그인 후 이용할 수 있습니다.");
      navigate("/login");
      return;
    }
    toggleFavorite(complexId);
  }

  // 하트만 있는 작은 모양
  if (compact) {
    return (
      <button
        type="button"
        className={"favorite-icon" + (on ? " on" : "")}
        aria-label={on ? "관심 단지에서 빼기" : "관심 단지에 추가"}
        onClick={handleClick}
      >
        {on ? "♥" : "♡"}
      </button>
    );
  }

  return (
    <button type="button" className={"favorite-button" + (on ? " on" : "")} onClick={handleClick}>
      {on ? "★ 관심 단지" : "☆ 관심 단지 추가"}
    </button>
  );
}

export default FavoriteButton;