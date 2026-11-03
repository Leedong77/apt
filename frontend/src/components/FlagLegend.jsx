import { FLAGS } from "../utils/flags";

// 표시 설명 목록. keys(설명할 표시 이름 배열)를 받습니다.
function FlagLegend({ keys }) {
  return (
    <ul className="legend">
      {keys.map((key) => (
        <li key={key}>
          <span className={"badge badge-" + key}>{FLAGS[key].label}</span>
          {FLAGS[key].help}
        </li>
      ))}
    </ul>
  );
}

export default FlagLegend;