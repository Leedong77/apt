import { useState } from "react";
import { GLOSSARY } from "../utils/glossary";
import "./HelpTip.css";

// 용어 옆의 물음표 도움말. term(용어 이름)을 받습니다.
function HelpTip({ term }) {
  const [open, setOpen] = useState(false);  // 설명 상자가 펼쳐져 있는지
  const item = GLOSSARY[term];

  return (
    <span className="help-tip">
      <button type="button" aria-label={item.title + " 설명 보기"} onClick={() => setOpen(!open)}>
        ?
      </button>

      {open && (
        <span className="help-box">
          <strong>{item.title}</strong>
          {item.text}
        </span>
      )}
    </span>
  );
}

export default HelpTip;