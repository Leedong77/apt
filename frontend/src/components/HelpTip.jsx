import { useState } from "react";
import { GLOSSARY } from "../utils/glossary";
import "./HelpTip.css";

function HelpTip({ term }) {
  const [open, setOpen] = useState(false);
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