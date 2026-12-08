import { Component } from "react";

// 렌더링 중 예외가 나도 화면 전체가 비지 않게 하는 에러 바운더리
// 에러 바운더리는 클래스 컴포넌트로만 만들 수 있습니다
class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("화면을 그리다 오류가 났습니다:", error, info);
  }

  render() {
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

    return this.props.children;
  }
}

export default ErrorBoundary;