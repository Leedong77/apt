import { Component } from "react";

// 화면을 그리다가 예상하지 못한 오류가 나도, 화면 전체가 하얗게 되지 않게 받아주는 안전망
// 이 기능은 React에서 "클래스" 방식으로만 만들 수 있어서, 다른 컴포넌트와 생김새가 다릅니다
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };  // 안쪽 화면에서 오류가 났는지
  }

  // 안쪽 화면에서 오류가 나면 React가 이 함수를 불러 줍니다
  static getDerivedStateFromError() {
    return { failed: true };
  }

  // 어떤 오류였는지는 숨기지 않고 개발자 도구(F12)에 남깁니다
  componentDidCatch(error, info) {
    console.error("화면을 그리다 오류가 났습니다:", error, info);
  }

  render() {
    // 오류가 났으면 하얀 화면 대신 안내를 보여줍니다
    if (this.state.failed) {
      return (
        <div className="container">
          <h1>화면을 표시하지 못했습니다.</h1>
          <p>새로고침하거나 다른 메뉴로 이동해 주세요.</p>
          <p>
            <button type="button" className="search-button" onClick={() => window.location.reload()}>
              새로고침
            </button>
          </p>
        </div>
      );
    }

    // 오류가 없으면 안쪽 화면을 그대로 보여줍니다
    return this.props.children;
  }
}

export default ErrorBoundary;