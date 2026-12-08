import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useFavorites } from "../contexts/FavoriteContext";
import "./FavoriteButton.css";

// compact: true면 텍스트 없이 하트만 보여줍니다
function FavoriteButton({ complexId, compact = false }) {
  const { user, checked } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const navigate = useNavigate();

  const on = isFavorite(complexId);

  function handleClick() {
    // 로그인 상태를 조회하는 중이면 무시합니다 (앱 시작 직후 잠깐)
    if (!checked) {
      return;
    }
    if (!user) {
      alert("로그인 후 이용할 수 있습니다.");
      navigate("/login");
      return;
    }
    toggleFavorite(complexId);
  }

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